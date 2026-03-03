const { app, BrowserWindow, ipcMain } = require('electron');
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const pty = require('node-pty');
const os = require('os');
const si = require('systeminformation');
const simpleGit = require('simple-git');

let mainWindow;
let ptyProcess;

function getPtyCwd() {
  if (!ptyProcess) return process.env.HOME || os.homedir();
  try {
    // macOS: use lsof to get the cwd of the shell process
    const output = execSync(`lsof -a -d cwd -p ${ptyProcess.pid} -Fn 2>/dev/null`, { encoding: 'utf-8' });
    const match = output.match(/\nn(.+)/);
    if (match) return match[1];
  } catch {}
  return process.env.HOME || os.homedir();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#000000',
    title: 'LCARS Terminal',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile('renderer/index.html');
}

function createPty() {
  const shell = process.env.SHELL || (os.platform() === 'win32' ? 'powershell.exe' : 'zsh');

  ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd: process.env.HOME || os.homedir(),
    env: { ...process.env },
  });

  ptyProcess.onData((data) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('pty:data', data);
    }
  });
}

app.whenReady().then(() => {
  createWindow();
  createPty();

  // === PTY IPC ===

  ipcMain.on('pty:write', (_event, data) => {
    ptyProcess.write(data);
  });

  ipcMain.on('pty:resize', (_event, { cols, rows }) => {
    try {
      ptyProcess.resize(cols, rows);
    } catch (e) {
      console.error('PTY resize error:', e);
    }
  });

  // === Theme IPC ===

  ipcMain.handle('theme:list', () => {
    const themesDir = path.join(__dirname, 'themes');
    const files = fs.readdirSync(themesDir).filter(f => f.endsWith('.json'));
    return files.map(f => {
      const data = JSON.parse(fs.readFileSync(path.join(themesDir, f), 'utf-8'));
      return { file: f, ...data };
    });
  });

  // === System Metrics IPC ===

  ipcMain.handle('metrics:get', async () => {
    const [cpu, mem] = await Promise.all([
      si.currentLoad(),
      si.mem(),
    ]);
    return {
      cpuPercent: Math.round(cpu.currentLoad),
      memUsedGb: (mem.used / 1073741824).toFixed(1),
      memTotalGb: (mem.total / 1073741824).toFixed(1),
      memPercent: Math.round((mem.used / mem.total) * 100),
    };
  });

  // === Git IPC ===

  ipcMain.handle('git:status', async () => {
    try {
      const cwd = getPtyCwd();
      const git = simpleGit(cwd);
      const isRepo = await git.checkIsRepo();
      if (!isRepo) {
        return { branch: 'N/A', modified: 0, staged: 0, untracked: 0, isRepo: false, project: '' };
      }
      const status = await git.status();
      // Get project name from remote URL or directory name
      let project = '';
      try {
        const remotes = await git.getRemotes(true);
        const origin = remotes.find(r => r.name === 'origin');
        if (origin && origin.refs && origin.refs.fetch) {
          const match = origin.refs.fetch.match(/\/([^/]+?)(?:\.git)?$/);
          if (match) project = match[1];
        }
      } catch {}
      if (!project) {
        const root = await git.revparse(['--show-toplevel']);
        project = path.basename(root.trim());
      }
      return {
        branch: status.current || 'NONE',
        modified: status.modified.length,
        staged: status.staged.length,
        untracked: status.not_added.length,
        isRepo: true,
        project: project,
      };
    } catch {
      return { branch: 'N/A', modified: 0, staged: 0, untracked: 0, isRepo: false, project: '' };
    }
  });

  ipcMain.handle('git:commit', async (_event, message) => {
    try {
      const git = simpleGit(getPtyCwd());
      await git.add('-A');
      await git.commit(message);
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle('git:push', async () => {
    try {
      const git = simpleGit(getPtyCwd());
      await git.push();
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  });

  // === Process Monitor IPC ===

  ipcMain.handle('processes:get', async () => {
    const procs = await si.processes();
    const top = procs.list
      .sort((a, b) => b.cpu - a.cpu)
      .slice(0, 4)
      .map(p => ({ name: p.name, cpu: p.cpu.toFixed(1) }));
    return top;
  });

  // === Claude Status IPC ===

  ipcMain.handle('claude:status', async () => {
    const procs = await si.processes();
    const ownPid = process.pid;

    // Look for an active Claude Code CLI process specifically:
    // - The process name should be 'claude' or 'node' running claude
    // - Must be using CPU (actively working, not a stale background process)
    // - Exclude our own Electron process tree
    const claudeProcs = procs.list.filter(p => {
      if (p.pid === ownPid || p.parentPid === ownPid) return false;

      const name = (p.name || '').toLowerCase();
      const cmd = (p.command || '').toLowerCase();

      // Match the actual Claude Code CLI process
      const isClaudeProcess =
        name === 'claude' ||
        (cmd.includes('/claude') && !cmd.includes('electron')) ||
        (cmd.includes('claude-code') && !cmd.includes('electron'));

      if (!isClaudeProcess) return false;

      // Only count as active if it's using some CPU (not idle/stale)
      return p.cpu > 0.1;
    });

    return { active: claudeProcs.length > 0 };
  });

  // === Directory IPC ===

  ipcMain.handle('directory:get', async () => {
    const cwd = getPtyCwd();
    try {
      const entries = fs.readdirSync(cwd);
      return { path: cwd, fileCount: entries.length };
    } catch {
      return { path: cwd, fileCount: 0 };
    }
  });
});

app.on('window-all-closed', () => {
  if (ptyProcess) ptyProcess.kill();
  app.quit();
});

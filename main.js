const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const pty = require('node-pty');
const os = require('os');
const si = require('systeminformation');
const simpleGit = require('simple-git');

// Map each BrowserWindow ID to its PTY process
const windows = new Map();

function getPtyCwd(ptyProcess) {
  if (!ptyProcess) return process.env.HOME || os.homedir();
  try {
    const output = execSync(`lsof -a -d cwd -p ${ptyProcess.pid} -Fn 2>/dev/null`, { encoding: 'utf-8' });
    const match = output.match(/\nn(.+)/);
    if (match) return match[1];
  } catch {}
  return process.env.HOME || os.homedir();
}

function getPtyForEvent(event) {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return null;
  return windows.get(win.id) || null;
}

function createWindow() {
  const win = new BrowserWindow({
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

  // Create a dedicated PTY for this window
  const shell = process.env.SHELL || (os.platform() === 'win32' ? 'powershell.exe' : 'zsh');
  const ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd: process.env.HOME || os.homedir(),
    env: { ...process.env },
  });

  ptyProcess.onData((data) => {
    if (!win.isDestroyed()) {
      win.webContents.send('pty:data', data);
    }
  });

  windows.set(win.id, ptyProcess);

  win.on('closed', () => {
    ptyProcess.kill();
    windows.delete(win.id);
  });

  win.loadFile('renderer/index.html');
  return win;
}

app.whenReady().then(() => {
  const template = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'File',
      submenu: [
        { label: 'New Window', accelerator: 'CmdOrCtrl+N', click: () => createWindow() },
        { role: 'close' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'front' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));

  createWindow();

  // === PTY IPC ===

  ipcMain.on('pty:write', (event, data) => {
    const p = getPtyForEvent(event);
    if (p) p.write(data);
  });

  ipcMain.on('pty:resize', (event, { cols, rows }) => {
    const p = getPtyForEvent(event);
    if (!p) return;
    try { p.resize(cols, rows); } catch (e) {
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

  ipcMain.handle('theme:save', (event, { file, theme }) => {
    const themePath = path.join(__dirname, 'themes', file);
    fs.writeFileSync(themePath, JSON.stringify(theme, null, 2) + '\n');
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

  ipcMain.handle('git:status', async (event) => {
    try {
      const p = getPtyForEvent(event);
      const cwd = getPtyCwd(p);
      const git = simpleGit(cwd);
      const isRepo = await git.checkIsRepo();
      if (!isRepo) {
        return { branch: 'N/A', modified: 0, staged: 0, untracked: 0, isRepo: false, project: '' };
      }
      const status = await git.status();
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

  ipcMain.handle('git:commit', async (event, message) => {
    try {
      const p = getPtyForEvent(event);
      const git = simpleGit(getPtyCwd(p));
      await git.add('-A');
      await git.commit(message);
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle('git:push', async (event) => {
    try {
      const p = getPtyForEvent(event);
      const git = simpleGit(getPtyCwd(p));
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
    const claudeProcs = procs.list.filter(p => {
      if (p.pid === ownPid || p.parentPid === ownPid) return false;
      const name = (p.name || '').toLowerCase();
      const cmd = (p.command || '').toLowerCase();
      const isClaudeProcess =
        name === 'claude' ||
        (cmd.includes('/claude') && !cmd.includes('electron')) ||
        (cmd.includes('claude-code') && !cmd.includes('electron'));
      if (!isClaudeProcess) return false;
      return p.cpu > 0.1;
    });
    return { active: claudeProcs.length > 0 };
  });

  // === Directory IPC ===

  ipcMain.handle('directory:get', async (event) => {
    const p = getPtyForEvent(event);
    const cwd = getPtyCwd(p);
    try {
      const entries = fs.readdirSync(cwd);
      return { path: cwd, fileCount: entries.length };
    } catch {
      return { path: cwd, fileCount: 0 };
    }
  });

  // === New Window (Cmd+N / Ctrl+N) ===

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  app.quit();
});

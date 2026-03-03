# LCARS Terminal — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use subagent-driven-development to implement this plan task-by-task.

**Goal:** Build a standalone Electron terminal emulator wrapped in a faithful LCARS (Star Trek: TNG) interface with functional data panels, color themes, and sound effects.

**Architecture:** Electron main process spawns a PTY via node-pty, renderer hosts xterm.js inside an LCARS CSS layout. IPC bridge connects them. System metrics, git status, and process data flow from main to renderer on staggered timers.

**Tech Stack:** Electron, xterm.js (@xterm/xterm), node-pty, systeminformation, simple-git, Web Audio API, plain HTML/CSS/JS.

**Design Doc:** `docs/plans/2026-03-02-lcars-terminal-design.md`

---

## Phase 1: Project Scaffold & Working Terminal

**Commit message:** `feat: working Electron terminal with xterm.js and node-pty`

### [ ] Task 1.1: Initialize project and install dependencies

**Files:**
- Create: `package.json`
- Create: `.gitignore`

**Done When:**
- [ ] `package.json` exists with all dependencies
- [ ] `node_modules/` is populated
- [ ] `npx electron --version` runs without error
- [ ] `.gitignore` excludes `node_modules/` and `dist/`

**Step 1: Initialize npm project**

```bash
cd "/Users/alexlanders/Sites/App Factory/LCARS terminal"
npm init -y
```

**Step 2: Edit package.json**

Set the `main` field to `main.js` and add a `start` script:

```json
{
  "name": "lcars-terminal",
  "version": "1.0.0",
  "description": "LCARS-styled terminal emulator inspired by Star Trek: TNG",
  "main": "main.js",
  "scripts": {
    "start": "electron .",
    "rebuild": "electron-rebuild"
  }
}
```

**Step 3: Install dependencies**

```bash
npm install electron --save-dev
npm install @xterm/xterm @xterm/addon-fit node-pty systeminformation simple-git
npm install @electron/rebuild --save-dev
```

**Step 4: Rebuild node-pty for Electron**

```bash
npx electron-rebuild
```

**Step 5: Create .gitignore**

```
node_modules/
dist/
.DS_Store
```

**Step 6: Init git and commit**

```bash
git init
git add package.json package-lock.json .gitignore
git commit -m "chore: initialize project with dependencies"
```

---

### [ ] Task 1.2: Create Electron main process with PTY

**Files:**
- Create: `main.js`
- Create: `preload.js`

**Done When:**
- [ ] `main.js` creates a BrowserWindow and spawns a PTY
- [ ] `preload.js` exposes IPC methods via contextBridge
- [ ] IPC channels `pty:data`, `pty:write`, `pty:resize` are wired

**Step 1: Create main.js**

```javascript
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const pty = require('node-pty');
const os = require('os');

let mainWindow;
let ptyProcess;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: '#000000',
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

  ipcMain.on('pty:write', (_event, data) => {
    ptyProcess.write(data);
  });

  ipcMain.on('pty:resize', (_event, { cols, rows }) => {
    ptyProcess.resize(cols, rows);
  });
});

app.on('window-all-closed', () => {
  if (ptyProcess) ptyProcess.kill();
  app.quit();
});
```

**Step 2: Create preload.js**

```javascript
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lcarsAPI', {
  // Terminal PTY
  onPtyData: (callback) => ipcRenderer.on('pty:data', (_event, data) => callback(data)),
  writePty: (data) => ipcRenderer.send('pty:write', data),
  resizePty: (cols, rows) => ipcRenderer.send('pty:resize', { cols, rows }),
});
```

---

### [ ] Task 1.3: Create renderer with xterm.js connected to PTY

**Files:**
- Create: `renderer/index.html`
- Create: `renderer/js/app.js`
- Create: `renderer/js/terminal.js`
- Create: `renderer/css/terminal.css`

**Done When:**
- [ ] `npm start` launches a window with a working terminal
- [ ] Typing commands produces output
- [ ] Terminal resizes when window resizes
- [ ] Window background is black

**Step 1: Create renderer/index.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>LCARS Terminal</title>
  <link rel="stylesheet" href="css/terminal.css">
</head>
<body>
  <div id="terminal-container"></div>
  <script src="js/app.js" type="module"></script>
</body>
</html>
```

**Step 2: Create renderer/css/terminal.css**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}

#terminal-container {
  width: 100%;
  height: 100%;
}
```

**Step 3: Create renderer/js/terminal.js**

Note: In Electron renderer with `nodeIntegration: false`, we need to load xterm from `node_modules` via a bundler or use a script tag. For simplicity, we'll reference the node_modules path directly and use a basic import approach. Since we set `type="module"` on the script, we need to handle this carefully.

Actually, the simplest approach for Electron without a bundler: use `require` is not available, so we'll create a simple script that references the files. Since we're in Electron with context isolation, we'll copy xterm files to the renderer directory or use a file:// protocol. The cleanest no-bundler approach: load xterm CSS via link tag and use a dynamic import with the node_modules path.

For simplicity, we'll set up a basic build step that copies xterm assets, OR we configure Electron to serve node_modules. Let's go with configuring the protocol:

Update `main.js` — add after `mainWindow.loadFile(...)`:

```javascript
// No changes needed — file:// protocol can access node_modules
// xterm CSS will be linked via relative path from renderer/
```

Actually the cleanest approach: we'll reference xterm from node_modules using relative paths in our HTML since Electron's file:// protocol allows this.

Update `renderer/index.html` head to include xterm CSS:

```html
<link rel="stylesheet" href="../node_modules/@xterm/xterm/css/xterm.css">
```

Create `renderer/js/terminal.js`:

```javascript
// We need to load xterm — in Electron without a bundler,
// we use a dynamic import workaround or require().
// Since contextIsolation is on but we can still load scripts,
// we'll use the global require that's available in the renderer
// for node_modules shipped with the app.

// This file will be imported by app.js

export function initTerminal(container) {
  // These are loaded via script tags in index.html
  const { Terminal } = window.Terminal;
  const { FitAddon } = window.FitAddon;

  const fitAddon = new FitAddon();

  const terminal = new Terminal({
    cursorBlink: true,
    fontSize: 14,
    fontFamily: "'Menlo', 'Monaco', 'Courier New', monospace",
    theme: {
      background: '#000000',
      foreground: '#ffffff',
      cursor: '#ff9966',
    },
  });

  terminal.loadAddon(fitAddon);
  terminal.open(container);
  fitAddon.fit();

  // Connect to PTY via IPC
  window.lcarsAPI.onPtyData((data) => {
    terminal.write(data);
  });

  terminal.onData((data) => {
    window.lcarsAPI.writePty(data);
  });

  terminal.onResize(({ cols, rows }) => {
    window.lcarsAPI.resizePty(cols, rows);
  });

  // Refit on window resize
  window.addEventListener('resize', () => {
    fitAddon.fit();
  });

  return { terminal, fitAddon };
}
```

Update `renderer/index.html` to load xterm via script tags (no-bundler approach):

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>LCARS Terminal</title>
  <link rel="stylesheet" href="../node_modules/@xterm/xterm/css/xterm.css">
  <link rel="stylesheet" href="css/terminal.css">
</head>
<body>
  <div id="terminal-container"></div>
  <script src="../node_modules/@xterm/xterm/lib/xterm.js"></script>
  <script src="../node_modules/@xterm/addon-fit/lib/addon-fit.js"></script>
  <script>
    // Expose for our modules
    window.Terminal = { Terminal: Terminal };
    window.FitAddon = { FitAddon: FitAddon };
  </script>
  <script src="js/terminal.js" type="module"></script>
  <script src="js/app.js" type="module"></script>
</body>
</html>
```

**Step 4: Create renderer/js/app.js**

```javascript
import { initTerminal } from './terminal.js';

document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('terminal-container');
  initTerminal(container);
});
```

**Step 5: Test it**

```bash
npm start
```

Expect: A black window with a working zsh terminal. Type `ls` and see output. Resize the window and the terminal refits.

---

**Phase 1 Complete:** Commit all files and verify before proceeding to Phase 2.

```bash
git add -A
git commit -m "feat: working Electron terminal with xterm.js and node-pty"
```

---

## Phase 2: LCARS Layout & CSS

**Commit message:** `feat: LCARS visual chrome with elbows, bars, and panel layout`

### [ ] Task 2.1: Set up Antonio font

**Files:**
- Create: `renderer/fonts/Antonio/` (download font files)
- Modify: `renderer/css/terminal.css` (add @font-face)

**Done When:**
- [ ] Antonio font files exist in `renderer/fonts/Antonio/`
- [ ] `@font-face` rule loads the font
- [ ] Text renders in Antonio when the app starts

**Step 1: Download Antonio font**

Download Antonio from Google Fonts (OFL license). Use the google-webfonts-helper at `https://gwfh.mranftl.com/` to get woff2 files for weights 400 and 700, OR download the TTF from Google Fonts directly.

Place files in `renderer/fonts/Antonio/`:
- `antonio-regular.woff2`
- `antonio-bold.woff2`

**Step 2: Add @font-face to CSS**

Add to `renderer/css/terminal.css` (or create a new `renderer/css/lcars.css`):

```css
@font-face {
  font-family: 'Antonio';
  src: url('../fonts/Antonio/antonio-regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'Antonio';
  src: url('../fonts/Antonio/antonio-bold.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}
```

---

### [ ] Task 2.2: Build LCARS HTML structure

**Files:**
- Modify: `renderer/index.html`

**Done When:**
- [ ] HTML contains the full LCARS layout structure
- [ ] All panel regions have IDs for JS targeting
- [ ] Terminal container is nested inside the LCARS frame

**Step 1: Replace the body content in `renderer/index.html`**

```html
<body>
  <div id="lcars-frame">
    <!-- Top header bar -->
    <header id="lcars-header">
      <div id="elbow-top" class="lcars-elbow lcars-elbow-top"></div>
      <div id="header-bar" class="lcars-bar lcars-bar-top">
        <div id="header-title" class="lcars-title">LCARS TERMINAL v1.0</div>
        <div id="header-controls">
          <button id="btn-audio" class="lcars-button">AUDIO OFF</button>
          <button id="btn-theme" class="lcars-button">THEME</button>
        </div>
      </div>
    </header>

    <!-- Main content area -->
    <div id="lcars-main">
      <!-- Left sidebar -->
      <aside id="lcars-sidebar">
        <div id="sidebar-bar" class="lcars-bar lcars-bar-vertical"></div>
        <div id="sidebar-panels">
          <!-- Git panel -->
          <div id="panel-git" class="lcars-panel">
            <div class="lcars-panel-label">SUBSPACE CHANNEL</div>
            <div id="git-branch" class="lcars-readout">---</div>
            <div id="git-status" class="lcars-readout">---</div>
            <div id="git-actions" class="lcars-panel-actions">
              <button id="btn-commit" class="lcars-button lcars-button-sm">COMMIT</button>
              <button id="btn-push" class="lcars-button lcars-button-sm">TRANSMIT</button>
            </div>
          </div>
          <!-- Process panel -->
          <div id="panel-processes" class="lcars-panel">
            <div class="lcars-panel-label">ACTIVE PROCESSES</div>
            <div id="process-list" class="lcars-readout">---</div>
          </div>
        </div>
      </aside>

      <!-- Terminal area -->
      <div id="lcars-content">
        <div id="content-top-bar" class="lcars-bar lcars-bar-horizontal">
          <div id="stardate" class="lcars-readout">STARDATE ---</div>
        </div>
        <div id="terminal-container"></div>
        <div id="content-bottom-bar" class="lcars-bar lcars-bar-horizontal">
          <div id="metrics-cpu" class="lcars-metric">
            <span class="lcars-metric-label">PROCESSING CORE</span>
            <div class="lcars-metric-bar"><div class="lcars-metric-fill" id="cpu-fill"></div></div>
            <span class="lcars-metric-value" id="cpu-value">--%</span>
          </div>
          <div id="metrics-mem" class="lcars-metric">
            <span class="lcars-metric-label">PRIMARY MEMORY</span>
            <div class="lcars-metric-bar"><div class="lcars-metric-fill" id="mem-fill"></div></div>
            <span class="lcars-metric-value" id="mem-value">--G</span>
          </div>
          <div id="claude-status" class="lcars-readout">NEURAL INTERFACE: STANDBY</div>
          <div id="dir-readout" class="lcars-readout">CURRENT SYSTEM PATH: ---</div>
        </div>
      </div>
    </div>

    <!-- Bottom bar -->
    <footer id="lcars-footer">
      <div id="elbow-bottom" class="lcars-elbow lcars-elbow-bottom"></div>
      <div id="footer-bar" class="lcars-bar lcars-bar-bottom"></div>
    </footer>
  </div>

  <!-- Commit modal -->
  <div id="commit-modal" class="lcars-modal" hidden>
    <div class="lcars-modal-content">
      <div class="lcars-modal-header">COMMIT TO SUBSPACE CHANNEL</div>
      <textarea id="commit-message" class="lcars-input" placeholder="Enter commit message..." rows="3"></textarea>
      <div class="lcars-modal-actions">
        <button id="btn-commit-engage" class="lcars-button">ENGAGE</button>
        <button id="btn-commit-cancel" class="lcars-button">CANCEL</button>
      </div>
    </div>
  </div>

  <!-- Script tags from Task 1.3 remain -->
</body>
```

---

### [ ] Task 2.3: Write LCARS CSS

**Files:**
- Create: `renderer/css/lcars.css`
- Create: `renderer/css/theme.css`
- Modify: `renderer/css/terminal.css`

**Done When:**
- [ ] LCARS elbows render with quarter-circle curves
- [ ] Sidebar, header, footer bars are visible with correct colors
- [ ] Panel text renders in Antonio ALL CAPS
- [ ] Terminal area fills remaining space
- [ ] Layout is responsive to window resize
- [ ] The app visually looks like an LCARS interface

**Step 1: Create `renderer/css/theme.css` with CSS custom properties**

```css
:root {
  /* LCARS Operations theme (default) */
  --lcars-elbow-primary: #FF9966;
  --lcars-elbow-secondary: #CC99CC;
  --lcars-bar-top: #FFCC66;
  --lcars-bar-bottom: #9999FF;
  --lcars-panel-text: #99CCFF;
  --lcars-alert: #CC6666;
  --lcars-bg: #000000;
  --lcars-text: #FF9966;
  --lcars-button-bg: #CC99CC;
  --lcars-button-text: #000000;
  --lcars-terminal-fg: #FFFFFF;
  --lcars-terminal-bg: #000000;

  /* Sizing */
  --lcars-sidebar-width: 200px;
  --lcars-header-height: 60px;
  --lcars-footer-height: 60px;
  --lcars-bar-thickness: 40px;
  --lcars-elbow-radius: 40px;
  --lcars-gap: 4px;
  --lcars-button-radius: 16px;
}
```

**Step 2: Create `renderer/css/lcars.css` — the core layout**

This is the big file. Key techniques:
- CSS Grid for the overall layout
- `border-radius` on specific corners for elbows
- Pill-shaped elements via large `border-radius`
- Gap between elements for the LCARS cutout look

```css
/* ===== LCARS Core Layout ===== */

#lcars-frame {
  width: 100vw;
  height: 100vh;
  display: grid;
  grid-template-rows: var(--lcars-header-height) 1fr var(--lcars-footer-height);
  grid-template-columns: 1fr;
  background: var(--lcars-bg);
  overflow: hidden;
  font-family: 'Antonio', 'Helvetica Neue', sans-serif;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--lcars-panel-text);
}

/* ===== Header ===== */

#lcars-header {
  display: flex;
  gap: var(--lcars-gap);
}

.lcars-elbow-top {
  width: var(--lcars-sidebar-width);
  min-width: var(--lcars-sidebar-width);
  height: 100%;
  background: var(--lcars-elbow-primary);
  border-bottom-left-radius: 0;
  border-bottom-right-radius: var(--lcars-elbow-radius);
  border-top-left-radius: 0;
  border-top-right-radius: 0;
}

.lcars-bar-top {
  flex: 1;
  background: var(--lcars-bar-top);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
  border-radius: 0 0 var(--lcars-button-radius) 0;
}

#header-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--lcars-bg);
  letter-spacing: 0.2em;
}

#header-controls {
  display: flex;
  gap: 8px;
}

/* ===== Main Area ===== */

#lcars-main {
  display: flex;
  gap: var(--lcars-gap);
  overflow: hidden;
}

/* ===== Sidebar ===== */

#lcars-sidebar {
  width: var(--lcars-sidebar-width);
  min-width: var(--lcars-sidebar-width);
  display: flex;
  gap: var(--lcars-gap);
}

#sidebar-bar {
  width: var(--lcars-bar-thickness);
  background: var(--lcars-elbow-primary);
}

#sidebar-panels {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--lcars-gap);
  padding: 8px 0;
  overflow-y: auto;
}

/* ===== Panels ===== */

.lcars-panel {
  padding: 8px 10px;
}

.lcars-panel-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--lcars-bar-top);
  margin-bottom: 6px;
  letter-spacing: 0.15em;
}

.lcars-readout {
  font-size: 13px;
  color: var(--lcars-panel-text);
  margin-bottom: 4px;
  font-variant-numeric: tabular-nums;
}

.lcars-panel-actions {
  display: flex;
  gap: 4px;
  margin-top: 8px;
}

/* ===== Content Area ===== */

#lcars-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--lcars-gap);
  overflow: hidden;
}

#content-top-bar {
  height: 30px;
  min-height: 30px;
  background: var(--lcars-elbow-secondary);
  display: flex;
  align-items: center;
  padding: 0 16px;
  border-radius: var(--lcars-button-radius);
}

#content-top-bar .lcars-readout {
  color: var(--lcars-bg);
  font-weight: 700;
  font-size: 14px;
  margin: 0;
}

#terminal-container {
  flex: 1;
  overflow: hidden;
  background: var(--lcars-terminal-bg);
  padding: 4px;
}

#content-bottom-bar {
  min-height: 40px;
  background: var(--lcars-bar-bottom);
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 0 16px;
  border-radius: var(--lcars-button-radius);
}

/* ===== Metrics ===== */

.lcars-metric {
  display: flex;
  align-items: center;
  gap: 8px;
}

.lcars-metric-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--lcars-bg);
  white-space: nowrap;
}

.lcars-metric-bar {
  width: 80px;
  height: 10px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 5px;
  overflow: hidden;
}

.lcars-metric-fill {
  height: 100%;
  background: var(--lcars-bg);
  border-radius: 5px;
  transition: width 0.5s ease;
  width: 0%;
}

.lcars-metric-value {
  font-size: 13px;
  font-weight: 700;
  color: var(--lcars-bg);
  min-width: 40px;
  font-variant-numeric: tabular-nums;
}

#content-bottom-bar .lcars-readout {
  font-size: 11px;
  color: var(--lcars-bg);
  margin: 0;
}

/* ===== Footer ===== */

#lcars-footer {
  display: flex;
  gap: var(--lcars-gap);
}

.lcars-elbow-bottom {
  width: var(--lcars-sidebar-width);
  min-width: var(--lcars-sidebar-width);
  height: 100%;
  background: var(--lcars-elbow-primary);
  border-top-right-radius: var(--lcars-elbow-radius);
}

.lcars-bar-bottom {
  flex: 1;
  background: var(--lcars-bar-bottom);
  border-radius: 0 0 0 var(--lcars-button-radius);
}

/* ===== Buttons ===== */

.lcars-button {
  background: var(--lcars-button-bg);
  color: var(--lcars-button-text);
  border: none;
  padding: 6px 18px;
  border-radius: var(--lcars-button-radius);
  font-family: 'Antonio', sans-serif;
  font-size: 13px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  cursor: pointer;
  transition: filter 0.15s;
}

.lcars-button:hover {
  filter: brightness(1.2);
}

.lcars-button-sm {
  padding: 4px 12px;
  font-size: 11px;
}

/* ===== Commit Modal ===== */

.lcars-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.lcars-modal[hidden] {
  display: none;
}

.lcars-modal-content {
  background: var(--lcars-bg);
  border: 3px solid var(--lcars-elbow-primary);
  border-radius: var(--lcars-elbow-radius);
  padding: 24px 32px;
  min-width: 450px;
}

.lcars-modal-header {
  font-size: 18px;
  font-weight: 700;
  color: var(--lcars-bar-top);
  margin-bottom: 16px;
}

.lcars-input {
  width: 100%;
  background: #111;
  color: var(--lcars-panel-text);
  border: 2px solid var(--lcars-elbow-secondary);
  border-radius: 8px;
  padding: 10px;
  font-family: 'Antonio', sans-serif;
  font-size: 14px;
  resize: none;
  outline: none;
}

.lcars-input:focus {
  border-color: var(--lcars-bar-top);
}

.lcars-modal-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
  justify-content: flex-end;
}
```

**Step 3: Update `renderer/index.html` to link all CSS**

Add to `<head>`:

```html
<link rel="stylesheet" href="css/theme.css">
<link rel="stylesheet" href="css/lcars.css">
<link rel="stylesheet" href="css/terminal.css">
```

**Step 4: Update `renderer/css/terminal.css`**

Remove the full-screen sizing (now handled by lcars.css) and keep only the font-face and xterm overrides:

```css
@font-face {
  font-family: 'Antonio';
  src: url('../fonts/Antonio/antonio-regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'Antonio';
  src: url('../fonts/Antonio/antonio-bold.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}

* { margin: 0; padding: 0; box-sizing: border-box; }

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}

/* xterm.js overrides */
.xterm {
  height: 100%;
}

.xterm-viewport {
  overflow-y: auto !important;
}
```

**Step 5: Test**

```bash
npm start
```

Expect: The LCARS frame renders around the terminal. Colored elbows at top-left and bottom-left, header bar with title, sidebar with panel placeholders, terminal filling the center, bottom bar with metric placeholders.

---

**Phase 2 Complete:** Commit and verify before proceeding.

```bash
git add -A
git commit -m "feat: LCARS visual chrome with elbows, bars, and panel layout"
```

---

## Phase 3: Theme System

**Commit message:** `feat: color theme system with 4 presets and cycle button`

### [ ] Task 3.1: Create theme preset JSON files

**Files:**
- Create: `themes/operations.json`
- Create: `themes/sciences.json`
- Create: `themes/engineering.json`
- Create: `themes/medical.json`

**Done When:**
- [ ] All 4 theme JSON files exist with distinct color palettes

**Step 1: Create theme files**

`themes/operations.json`:
```json
{
  "name": "Operations",
  "elbowPrimary": "#FF9966",
  "elbowSecondary": "#CC99CC",
  "barTop": "#FFCC66",
  "barBottom": "#9999FF",
  "panelText": "#99CCFF",
  "alertColor": "#CC6666",
  "buttonBg": "#CC99CC",
  "buttonText": "#000000",
  "text": "#FF9966",
  "terminalForeground": "#FFFFFF",
  "terminalBackground": "#000000"
}
```

`themes/sciences.json`:
```json
{
  "name": "Sciences",
  "elbowPrimary": "#9999FF",
  "elbowSecondary": "#66CCCC",
  "barTop": "#99CCFF",
  "barBottom": "#6699CC",
  "panelText": "#CCDDFF",
  "alertColor": "#CC6666",
  "buttonBg": "#66CCCC",
  "buttonText": "#000000",
  "text": "#99CCFF",
  "terminalForeground": "#CCDDFF",
  "terminalBackground": "#000000"
}
```

`themes/engineering.json`:
```json
{
  "name": "Engineering",
  "elbowPrimary": "#FF9966",
  "elbowSecondary": "#CC6666",
  "barTop": "#FFCC33",
  "barBottom": "#FF6633",
  "panelText": "#FFCC99",
  "alertColor": "#FF3333",
  "buttonBg": "#CC6666",
  "buttonText": "#000000",
  "text": "#FF9966",
  "terminalForeground": "#FFCC99",
  "terminalBackground": "#000000"
}
```

`themes/medical.json`:
```json
{
  "name": "Medical",
  "elbowPrimary": "#99CCFF",
  "elbowSecondary": "#66CC99",
  "barTop": "#CCCCFF",
  "barBottom": "#66CC99",
  "panelText": "#CCFFEE",
  "alertColor": "#CC6666",
  "buttonBg": "#66CC99",
  "buttonText": "#000000",
  "text": "#99CCFF",
  "terminalForeground": "#CCFFEE",
  "terminalBackground": "#000000"
}
```

---

<!-- PARALLEL BLOCK START -->
### [P] Task 3.2: Build theme.js loader and CSS property injection

**Files:**
- Create: `renderer/js/theme.js`
- Modify: `preload.js` (add theme IPC)
- Modify: `main.js` (add theme loading)

**Done When:**
- [ ] Themes load from JSON and apply to CSS custom properties
- [ ] Theme cycle button switches between presets
- [ ] Current theme persists (stored in localStorage)

**Step 1: Add theme IPC to main.js**

Add to `main.js` after the PTY IPC handlers:

```javascript
const fs = require('fs');

ipcMain.handle('theme:list', () => {
  const themesDir = path.join(__dirname, 'themes');
  const files = fs.readdirSync(themesDir).filter(f => f.endsWith('.json'));
  return files.map(f => {
    const data = JSON.parse(fs.readFileSync(path.join(themesDir, f), 'utf-8'));
    return { file: f, ...data };
  });
});
```

**Step 2: Add to preload.js**

```javascript
// Theme
getThemes: () => ipcRenderer.invoke('theme:list'),
```

**Step 3: Create renderer/js/theme.js**

```javascript
const CSS_VAR_MAP = {
  elbowPrimary: '--lcars-elbow-primary',
  elbowSecondary: '--lcars-elbow-secondary',
  barTop: '--lcars-bar-top',
  barBottom: '--lcars-bar-bottom',
  panelText: '--lcars-panel-text',
  alertColor: '--lcars-alert',
  buttonBg: '--lcars-button-bg',
  buttonText: '--lcars-button-text',
  text: '--lcars-text',
  terminalForeground: '--lcars-terminal-fg',
  terminalBackground: '--lcars-terminal-bg',
};

let themes = [];
let currentIndex = 0;

export async function initThemes() {
  themes = await window.lcarsAPI.getThemes();

  // Restore last used theme
  const saved = localStorage.getItem('lcars-theme');
  if (saved) {
    const idx = themes.findIndex(t => t.name === saved);
    if (idx >= 0) currentIndex = idx;
  }

  applyTheme(themes[currentIndex]);

  document.getElementById('btn-theme').addEventListener('click', cycleTheme);
}

export function cycleTheme() {
  currentIndex = (currentIndex + 1) % themes.length;
  applyTheme(themes[currentIndex]);
}

function applyTheme(theme) {
  const root = document.documentElement;
  for (const [key, cssVar] of Object.entries(CSS_VAR_MAP)) {
    if (theme[key]) {
      root.style.setProperty(cssVar, theme[key]);
    }
  }
  localStorage.setItem('lcars-theme', theme.name);

  // Update xterm theme if terminal exists
  window.dispatchEvent(new CustomEvent('lcars:theme-changed', { detail: theme }));
}
```

**Step 4: Update renderer/js/terminal.js — listen for theme changes**

Add after creating the terminal:

```javascript
window.addEventListener('lcars:theme-changed', (e) => {
  const theme = e.detail;
  terminal.options.theme = {
    background: theme.terminalBackground || '#000000',
    foreground: theme.terminalForeground || '#ffffff',
    cursor: theme.elbowPrimary || '#ff9966',
  };
});
```

**Step 5: Update renderer/js/app.js — initialize themes**

```javascript
import { initTerminal } from './terminal.js';
import { initThemes } from './theme.js';

document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('terminal-container');
  initTerminal(container);
  await initThemes();
});
```

<!-- PARALLEL BLOCK END -->

---

**Phase 3 Complete:** Commit and verify.

```bash
git add -A
git commit -m "feat: color theme system with 4 presets and cycle button"
```

---

## Phase 4: Functional Panels

**Commit message:** `feat: live data panels with system metrics, git, stardate, and process monitor`

### [ ] Task 4.1: Add system metrics IPC and stardate clock

**Files:**
- Modify: `main.js` (add metrics IPC)
- Modify: `preload.js` (expose metrics)
- Create: `renderer/js/panels.js`

**Done When:**
- [ ] CPU and memory update every 3 seconds with animated bars
- [ ] Stardate clock ticks every second
- [ ] Values display in Trek-style labels

**Step 1: Add metrics IPC to main.js**

```javascript
const si = require('systeminformation');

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
```

**Step 2: Add to preload.js**

```javascript
getMetrics: () => ipcRenderer.invoke('metrics:get'),
```

**Step 3: Create renderer/js/panels.js**

```javascript
// ===== Stardate Clock =====

function toStardate(date) {
  const year = date.getFullYear();
  const start = new Date(year, 0, 1);
  const diff = date - start;
  const dayOfYear = Math.floor(diff / 86400000);
  const fraction = (dayOfYear / 365.25).toFixed(1);
  // TNG era stardate: year prefix + day fraction
  const prefix = year - 1947; // rough TNG stardate offset
  return `${prefix}${fraction.replace('0.', '.')}`;
}

function updateStardate() {
  const now = new Date();
  const stardate = toStardate(now);
  const realTime = now.toLocaleTimeString('en-US', { hour12: false });
  const el = document.getElementById('stardate');
  if (el) {
    el.textContent = `STARDATE ${stardate}  •  ${realTime}`;
  }
}

// ===== System Metrics =====

async function updateMetrics() {
  try {
    const m = await window.lcarsAPI.getMetrics();
    document.getElementById('cpu-fill').style.width = `${m.cpuPercent}%`;
    document.getElementById('cpu-value').textContent = `${m.cpuPercent}%`;
    document.getElementById('mem-fill').style.width = `${m.memPercent}%`;
    document.getElementById('mem-value').textContent = `${m.memUsedGb}G / ${m.memTotalGb}G`;
  } catch (e) {
    console.error('Metrics update failed:', e);
  }
}

// ===== Init =====

export function initPanels() {
  // Stardate: every 1s
  updateStardate();
  setInterval(updateStardate, 1000);

  // Metrics: every 3s
  updateMetrics();
  setInterval(updateMetrics, 3000);
}
```

---

### [ ] Task 4.2: Add git status, Claude status, process monitor, and directory readout

**Files:**
- Modify: `main.js` (add git, process, Claude, directory IPC)
- Modify: `preload.js` (expose new channels)
- Modify: `renderer/js/panels.js` (add update functions)

**Done When:**
- [ ] Git branch and file counts display and refresh every 10s
- [ ] Process list shows top 3 processes by CPU
- [ ] Claude status detects running `claude` process
- [ ] Directory readout shows cwd and file count
- [ ] All panels update on staggered intervals

**Step 1: Add IPC handlers to main.js**

```javascript
const simpleGit = require('simple-git');

ipcMain.handle('git:status', async () => {
  try {
    const git = simpleGit(ptyProcess.process ? undefined : os.homedir());
    const status = await git.status();
    return {
      branch: status.current || 'NONE',
      modified: status.modified.length,
      staged: status.staged.length,
      untracked: status.not_added.length,
      isRepo: true,
    };
  } catch {
    return { branch: 'N/A', modified: 0, staged: 0, untracked: 0, isRepo: false };
  }
});

ipcMain.handle('git:commit', async (_event, message) => {
  try {
    const git = simpleGit();
    await git.add('-A');
    await git.commit(message);
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

ipcMain.handle('git:push', async () => {
  try {
    const git = simpleGit();
    await git.push();
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

ipcMain.handle('processes:get', async () => {
  const procs = await si.processes();
  const top = procs.list
    .sort((a, b) => b.cpu - a.cpu)
    .slice(0, 4)
    .map(p => ({ name: p.name, cpu: p.cpu.toFixed(1) }));
  return top;
});

ipcMain.handle('claude:status', async () => {
  const procs = await si.processes();
  const claude = procs.list.find(p =>
    p.name.toLowerCase().includes('claude') ||
    p.command?.toLowerCase().includes('claude')
  );
  return { active: !!claude };
});

ipcMain.handle('directory:get', async () => {
  const cwd = ptyProcess ? process.env.HOME : os.homedir();
  try {
    const entries = fs.readdirSync(cwd);
    return { path: cwd, fileCount: entries.length };
  } catch {
    return { path: cwd, fileCount: 0 };
  }
});
```

**Step 2: Add to preload.js**

```javascript
// Git
getGitStatus: () => ipcRenderer.invoke('git:status'),
gitCommit: (message) => ipcRenderer.invoke('git:commit', message),
gitPush: () => ipcRenderer.invoke('git:push'),

// System
getProcesses: () => ipcRenderer.invoke('processes:get'),
getClaudeStatus: () => ipcRenderer.invoke('claude:status'),
getDirectory: () => ipcRenderer.invoke('directory:get'),
```

**Step 3: Add update functions to renderer/js/panels.js**

```javascript
// ===== Git Status =====

async function updateGitStatus() {
  try {
    const g = await window.lcarsAPI.getGitStatus();
    document.getElementById('git-branch').textContent = g.isRepo
      ? `ACTIVE SUBSPACE CHANNEL: ${g.branch}`
      : 'NO SUBSPACE CHANNEL DETECTED';
    document.getElementById('git-status').textContent = g.isRepo
      ? `MODIFIED: ${g.modified} | STAGED: ${g.staged} | UNTRACKED: ${g.untracked}`
      : '---';
  } catch (e) {
    console.error('Git status update failed:', e);
  }
}

// ===== Process Monitor =====

async function updateProcesses() {
  try {
    const procs = await window.lcarsAPI.getProcesses();
    const el = document.getElementById('process-list');
    el.innerHTML = procs.map(p =>
      `<div class="lcars-readout">${p.name.toUpperCase().slice(0, 20)} — ${p.cpu}%</div>`
    ).join('');
  } catch (e) {
    console.error('Process update failed:', e);
  }
}

// ===== Claude Status =====

async function updateClaudeStatus() {
  try {
    const c = await window.lcarsAPI.getClaudeStatus();
    const el = document.getElementById('claude-status');
    if (c.active) {
      el.textContent = 'NEURAL INTERFACE: ACTIVE';
      el.classList.add('lcars-pulse');
    } else {
      el.textContent = 'NEURAL INTERFACE: STANDBY';
      el.classList.remove('lcars-pulse');
    }
  } catch (e) {
    console.error('Claude status update failed:', e);
  }
}

// ===== Directory Readout =====

async function updateDirectory() {
  try {
    const d = await window.lcarsAPI.getDirectory();
    document.getElementById('dir-readout').textContent =
      `CURRENT SYSTEM PATH: ${d.path} (${d.fileCount} OBJECTS)`;
  } catch (e) {
    console.error('Directory update failed:', e);
  }
}

// Add to initPanels():
// Git: every 10s
updateGitStatus();
setInterval(updateGitStatus, 10000);

// Processes: every 5s
updateProcesses();
setInterval(updateProcesses, 5000);

// Claude: every 2s
updateClaudeStatus();
setInterval(updateClaudeStatus, 2000);

// Directory: every 10s
updateDirectory();
setInterval(updateDirectory, 10000);
```

**Step 4: Add pulse animation to lcars.css**

```css
.lcars-pulse {
  animation: lcars-pulse 1.5s ease-in-out infinite;
}

@keyframes lcars-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
```

---

**Phase 4 Complete:** Commit and verify.

```bash
git add -A
git commit -m "feat: live data panels with system metrics, git, stardate, and process monitor"
```

---

## Phase 5: Git Interactive Features

**Commit message:** `feat: git commit and push from LCARS panels`

### [ ] Task 5.1: Wire commit modal and push button

**Files:**
- Create: `renderer/js/git-actions.js`
- Modify: `renderer/js/app.js`

**Done When:**
- [ ] Clicking COMMIT opens the modal
- [ ] Typing a message and clicking ENGAGE commits all changes
- [ ] Success/failure shows in the panel
- [ ] Clicking TRANSMIT pushes and shows status
- [ ] CANCEL closes the modal

**Step 1: Create renderer/js/git-actions.js**

```javascript
export function initGitActions() {
  const modal = document.getElementById('commit-modal');
  const msgInput = document.getElementById('commit-message');
  const btnCommit = document.getElementById('btn-commit');
  const btnPush = document.getElementById('btn-push');
  const btnEngage = document.getElementById('btn-commit-engage');
  const btnCancel = document.getElementById('btn-commit-cancel');
  const gitStatus = document.getElementById('git-status');

  btnCommit.addEventListener('click', () => {
    modal.hidden = false;
    msgInput.value = '';
    msgInput.focus();
  });

  btnCancel.addEventListener('click', () => {
    modal.hidden = true;
  });

  btnEngage.addEventListener('click', async () => {
    const message = msgInput.value.trim();
    if (!message) return;

    gitStatus.textContent = 'COMMITTING TO SUBSPACE...';
    const result = await window.lcarsAPI.gitCommit(message);
    modal.hidden = true;

    if (result.success) {
      gitStatus.textContent = 'COMMIT SUCCESSFUL';
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
    } else {
      gitStatus.textContent = `COMMIT FAILED: ${result.error}`;
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'error' }));
    }
  });

  btnPush.addEventListener('click', async () => {
    gitStatus.textContent = 'TRANSMISSION IN PROGRESS...';
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'transmit' }));
    const result = await window.lcarsAPI.gitPush();

    if (result.success) {
      gitStatus.textContent = 'TRANSMISSION COMPLETE';
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
    } else {
      gitStatus.textContent = `TRANSMISSION FAILED: ${result.error}`;
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'error' }));
    }
  });

  // Close modal on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) {
      modal.hidden = true;
    }
  });
}
```

**Step 2: Import in app.js**

```javascript
import { initGitActions } from './git-actions.js';
// Add to DOMContentLoaded: initGitActions();
```

---

**Phase 5 Complete:** Commit and verify.

```bash
git add -A
git commit -m "feat: git commit and push from LCARS panels"
```

---

## Phase 6: Audio System

**Commit message:** `feat: LCARS sound effects with toggle`

### [ ] Task 6.1: Create audio manager

**Files:**
- Create: `renderer/js/audio.js`
- Create: `renderer/sounds/` (placeholder sound files)

**Done When:**
- [ ] Audio manager loads sound files
- [ ] Sounds play on UI events
- [ ] Toggle button enables/disables all audio
- [ ] Sound state persists in localStorage

**Step 1: Generate placeholder sound files**

We'll generate simple beep/chirp sounds programmatically using Web Audio API oscillators as placeholders. Users can replace these with fan-made LCARS sounds later from sources like trekcore.com or wincustomize.com.

Create `renderer/js/audio.js`:

```javascript
const AudioContext = window.AudioContext || window.webkitAudioContext;

let audioCtx = null;
let enabled = false;

// Sound definitions using oscillator synthesis (placeholder)
const SOUNDS = {
  beep: { freq: 1200, duration: 0.08, type: 'sine' },
  chirp: { freq: 1800, duration: 0.12, type: 'sine', freqEnd: 2400 },
  error: { freq: 300, duration: 0.3, type: 'square' },
  hover: { freq: 1500, duration: 0.04, type: 'sine' },
  startup: { freq: 800, duration: 0.5, type: 'sine', freqEnd: 1600 },
  transmit: { freq: 600, duration: 0.25, type: 'sawtooth', freqEnd: 1200 },
  whoosh: { freq: 200, duration: 0.15, type: 'sine', freqEnd: 800 },
  bosun: { freq: 1000, duration: 0.3, type: 'sine', freqEnd: 1500 },
  processingChirp: { freq: 2000, duration: 0.06, type: 'sine' },
};

function getContext() {
  if (!audioCtx) audioCtx = new AudioContext();
  return audioCtx;
}

export function playSound(name) {
  if (!enabled) return;
  const def = SOUNDS[name];
  if (!def) return;

  const ctx = getContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = def.type;
  osc.frequency.setValueAtTime(def.freq, ctx.currentTime);
  if (def.freqEnd) {
    osc.frequency.linearRampToValueAtTime(def.freqEnd, ctx.currentTime + def.duration);
  }

  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + def.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + def.duration);
}

export function initAudio() {
  enabled = localStorage.getItem('lcars-audio') === 'true';
  updateButton();

  document.getElementById('btn-audio').addEventListener('click', () => {
    enabled = !enabled;
    localStorage.setItem('lcars-audio', enabled);
    updateButton();
    if (enabled) playSound('beep');
  });

  // Listen for sound events from other modules
  window.addEventListener('lcars:sound', (e) => {
    playSound(e.detail);
  });

  // Button hover sounds
  document.querySelectorAll('.lcars-button').forEach(btn => {
    btn.addEventListener('mouseenter', () => playSound('hover'));
    btn.addEventListener('click', () => playSound('beep'));
  });
}

function updateButton() {
  const btn = document.getElementById('btn-audio');
  btn.textContent = enabled ? 'AUDIO ON' : 'AUDIO OFF';
}
```

**Step 2: Import in app.js**

```javascript
import { initAudio } from './audio.js';
// Add to DOMContentLoaded: initAudio();
```

---

**Phase 6 Complete:** Commit and verify.

```bash
git add -A
git commit -m "feat: LCARS sound effects with toggle"
```

---

## Phase 7: Startup Sequence

**Commit message:** `feat: LCARS startup boot sequence animation`

### [ ] Task 7.1: Build boot animation and text scroll

**Files:**
- Create: `renderer/js/startup.js`
- Modify: `renderer/css/lcars.css` (add animation classes)
- Modify: `renderer/js/app.js` (run startup before panels)

**Done When:**
- [ ] On launch, screen is black for 500ms
- [ ] LCARS frame elements animate in sequentially (~2s)
- [ ] Boot text scrolls in the terminal area
- [ ] After boot, terminal clears and shell prompt appears
- [ ] Panels initialize after boot completes

**Step 1: Add CSS animation classes to lcars.css**

```css
/* ===== Startup Animations ===== */

.lcars-hidden {
  opacity: 0;
}

.lcars-animate-in {
  animation: lcarsSlideIn 0.3s ease-out forwards;
}

@keyframes lcarsSlideIn {
  from { opacity: 0; transform: scaleX(0); transform-origin: left; }
  to { opacity: 1; transform: scaleX(1); }
}

.lcars-animate-fade {
  animation: lcarsFadeIn 0.4s ease-out forwards;
}

@keyframes lcarsFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

#boot-text {
  position: absolute;
  inset: 0;
  padding: 20px;
  font-family: 'Antonio', monospace;
  font-size: 16px;
  color: #99CCFF;
  z-index: 10;
  background: #000;
  white-space: pre-line;
  overflow: hidden;
}
```

**Step 2: Create renderer/js/startup.js**

```javascript
import { playSound } from './audio.js';

const BOOT_LINES = [
  'LCARS TERMINAL v1.0 — UNITED FEDERATION OF PLANETS',
  'INITIALIZING PRIMARY SYSTEMS...',
  'NEURAL GEL PACK INTERFACE... ONLINE',
  'SUBSPACE COMM RELAY... ONLINE',
  'LIBRARY COMPUTER ACCESS... ONLINE',
  'LOADING THEME CONFIGURATION... COMPLETE',
  'SYSTEM READY.',
  '',
  'WELCOME ABOARD.',
];

export function runStartupSequence() {
  return new Promise((resolve) => {
    // Hide all LCARS elements initially
    const elements = [
      document.getElementById('elbow-top'),
      document.getElementById('header-bar'),
      document.getElementById('sidebar-bar'),
      document.getElementById('sidebar-panels'),
      document.getElementById('content-top-bar'),
      document.getElementById('content-bottom-bar'),
      document.getElementById('elbow-bottom'),
      document.getElementById('footer-bar'),
    ];

    elements.forEach(el => {
      if (el) el.classList.add('lcars-hidden');
    });

    // Hide terminal, show boot text
    const termContainer = document.getElementById('terminal-container');
    const bootText = document.createElement('div');
    bootText.id = 'boot-text';
    termContainer.parentNode.insertBefore(bootText, termContainer);
    termContainer.style.display = 'none';

    playSound('startup');

    // Phase 1: Animate frame in (500ms delay, then stagger)
    setTimeout(() => {
      let delay = 0;
      elements.forEach((el) => {
        if (!el) return;
        setTimeout(() => {
          el.classList.remove('lcars-hidden');
          el.classList.add('lcars-animate-in');
          playSound('processingChirp');
        }, delay);
        delay += 200;
      });

      // Phase 2: Boot text (starts after frame animation)
      const textStart = delay + 200;
      BOOT_LINES.forEach((line, i) => {
        setTimeout(() => {
          bootText.textContent += line + '\n';
          if (line.includes('ONLINE') || line.includes('COMPLETE')) {
            playSound('processingChirp');
          }
        }, textStart + i * 300);
      });

      // Phase 3: Clear boot text, show terminal
      const totalTime = textStart + BOOT_LINES.length * 300 + 500;
      setTimeout(() => {
        bootText.remove();
        termContainer.style.display = '';
        playSound('beep');
        resolve();
      }, totalTime);
    }, 500);
  });
}
```

**Step 3: Update renderer/js/app.js to run startup first**

```javascript
import { initTerminal } from './terminal.js';
import { initThemes } from './theme.js';
import { initPanels } from './panels.js';
import { initAudio } from './audio.js';
import { initGitActions } from './git-actions.js';
import { runStartupSequence } from './startup.js';

document.addEventListener('DOMContentLoaded', async () => {
  const container = document.getElementById('terminal-container');
  initAudio();
  await initThemes();

  // Run startup animation
  await runStartupSequence();

  // Now initialize terminal and panels
  const { fitAddon } = initTerminal(container);
  setTimeout(() => fitAddon.fit(), 100);
  initPanels();
  initGitActions();
});
```

---

**Phase 7 Complete:** Commit and verify.

```bash
git add -A
git commit -m "feat: LCARS startup boot sequence animation"
```

---

## Phase 8: Polish & Packaging

**Commit message:** `chore: final polish and packaging setup`

### [ ] Task 8.1: Add CRT scanline overlay and final CSS tweaks

**Files:**
- Modify: `renderer/css/lcars.css`

**Done When:**
- [ ] Optional subtle scanline effect on terminal
- [ ] All panel text uses consistent sizing
- [ ] Window has proper Electron title bar config (frameless optional)

**Step 1: Add scanline overlay to lcars.css**

```css
#terminal-container::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 2px,
    rgba(0, 0, 0, 0.03) 2px,
    rgba(0, 0, 0, 0.03) 4px
  );
  pointer-events: none;
  z-index: 1;
}

#terminal-container {
  position: relative;
}
```

---

### [P] Task 8.2: Set up Electron packaging

**Files:**
- Modify: `package.json`

**Done When:**
- [ ] `npm run package` produces a runnable `.app` on macOS

**Step 1: Install electron-builder**

```bash
npm install electron-builder --save-dev
```

**Step 2: Add build config to package.json**

```json
{
  "build": {
    "appId": "com.lcars.terminal",
    "productName": "LCARS Terminal",
    "mac": {
      "category": "public.app-category.developer-tools",
      "target": "dmg"
    },
    "files": [
      "main.js",
      "preload.js",
      "renderer/**/*",
      "themes/**/*",
      "node_modules/**/*"
    ]
  },
  "scripts": {
    "start": "electron .",
    "rebuild": "electron-rebuild",
    "package": "electron-builder --mac"
  }
}
```

---

**Phase 8 Complete:** Final commit.

```bash
git add -A
git commit -m "chore: final polish and packaging setup"
```

---

## Summary

| Phase | Deliverable | Tasks |
|-------|------------|-------|
| 1 | Working Electron terminal | 3 |
| 2 | LCARS visual layout | 3 |
| 3 | Theme system | 2 |
| 4 | Functional panels | 2 |
| 5 | Git interactive features | 1 |
| 6 | Audio system | 1 |
| 7 | Startup sequence | 1 |
| 8 | Polish & packaging | 2 |
| **Total** | | **15 tasks** |

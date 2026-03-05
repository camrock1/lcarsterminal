const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lcarsAPI', {
  // Terminal PTY
  onPtyData: (callback) => ipcRenderer.on('pty:data', (_event, data) => callback(data)),
  writePty: (data) => ipcRenderer.send('pty:write', data),
  resizePty: (cols, rows) => ipcRenderer.send('pty:resize', { cols, rows }),

  // Themes
  getThemes: () => ipcRenderer.invoke('theme:list'),
  saveTheme: (file, theme) => ipcRenderer.invoke('theme:save', { file, theme }),

  // System metrics
  getMetrics: () => ipcRenderer.invoke('metrics:get'),

  // Git
  getGitStatus: () => ipcRenderer.invoke('git:status'),
  gitCommit: (message) => ipcRenderer.invoke('git:commit', message),
  gitPush: () => ipcRenderer.invoke('git:push'),

  // Processes
  getProcesses: () => ipcRenderer.invoke('processes:get'),

  // Claude status
  getClaudeStatus: () => ipcRenderer.invoke('claude:status'),

  // Directory
  getDirectory: () => ipcRenderer.invoke('directory:get'),
});

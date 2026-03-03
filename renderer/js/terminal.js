function initTerminal(container) {
  var fitAddon = new FitAddon.FitAddon();

  var terminal = new Terminal({
    cursorBlink: true,
    fontSize: 16,
    fontFamily: "'Fira Code', monospace",
    theme: {
      background: '#000000',
      foreground: '#FF9900',
      cursor: '#FF9900',
    },
  });

  terminal.loadAddon(fitAddon);
  terminal.open(container);
  fitAddon.fit();

  // Connect to PTY via IPC
  window.lcarsAPI.onPtyData(function(data) {
    terminal.write(data);
  });

  terminal.onData(function(data) {
    window.lcarsAPI.writePty(data);
  });

  terminal.onResize(function(size) {
    window.lcarsAPI.resizePty(size.cols, size.rows);
  });

  // Refit on window resize
  window.addEventListener('resize', function() {
    fitAddon.fit();
  });

  // Listen for theme changes
  window.addEventListener('lcars:theme-changed', function(e) {
    var theme = e.detail;
    terminal.options.theme = {
      background: theme.terminalBackground || '#000000',
      foreground: theme.terminalForeground || '#FF9900',
      cursor: theme.terminalForeground || '#FF9900',
    };
  });

  return { terminal: terminal, fitAddon: fitAddon };
}

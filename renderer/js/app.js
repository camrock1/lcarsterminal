document.addEventListener('DOMContentLoaded', async function() {
  var container = document.getElementById('terminal-container');

  // Init activity log and audio first
  initActivityLog();
  initAudio();

  // Load themes
  await initThemes();

  // Run startup animation
  await runStartupSequence();

  // Init terminal
  var result = initTerminal(container);
  window.lcarsTerminal = result.terminal;
  window.lcarsFitAddon = result.fitAddon;

  // Give terminal a moment to mount, then fit and trigger prompt
  setTimeout(function() {
    result.fitAddon.fit();
    window.lcarsAPI.writePty('');
    var dims = result.fitAddon.proposeDimensions();
    if (dims) {
      window.lcarsAPI.resizePty(dims.cols, dims.rows);
    }
  }, 150);

  // Init panels, git actions, and radial control
  initPanels();
  initGitActions();
});

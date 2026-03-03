var BOOT_LINES = [
  'LCARS Terminal v1.0 — United Federation of Planets',
  'Initializing primary systems...',
  'Neural gel pack interface... Online',
  'Subspace comm relay... Online',
  'Library computer access... Online',
  'Loading theme configuration... Complete',
  'System ready.',
  '',
  'Welcome aboard.',
];

function runStartupSequence() {
  return new Promise(function(resolve) {
    var elements = [
      document.getElementById('top-wrap'),
      document.getElementById('gap'),
      document.getElementById('bottom-bar'),
    ];

    elements.forEach(function(el) {
      if (el) el.classList.add('lcars-hidden');
    });

    var rightFrame = document.querySelector('.right-frame');
    var termContainer = document.getElementById('terminal-container');
    var bootText = document.createElement('div');
    bootText.id = 'boot-text';

    if (rightFrame) {
      rightFrame.insertBefore(bootText, termContainer);
    }
    if (termContainer) termContainer.style.display = 'none';

    playSound('startup');

    setTimeout(function() {
      var delay = 0;
      elements.forEach(function(el) {
        if (!el) return;
        setTimeout(function() {
          el.classList.remove('lcars-hidden');
          el.classList.add('lcars-animate-in');
          playSound('beep');
        }, delay);
        delay += 250;
      });

      var textStart = delay + 150;
      BOOT_LINES.forEach(function(line, i) {
        setTimeout(function() {
          bootText.textContent += line + '\n';
          if (line.includes('Online') || line.includes('Complete')) {
            playSound('chirp');
          }
        }, textStart + i * 250);
      });

      var totalTime = textStart + BOOT_LINES.length * 250 + 400;
      setTimeout(function() {
        bootText.remove();
        if (termContainer) termContainer.style.display = '';
        playSound('beep');
        lcarsLog('BOOT SEQUENCE COMPLETE — ALL SYSTEMS NOMINAL');
        resolve();
      }, totalTime);
    }, 500);
  });
}

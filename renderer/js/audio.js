var audioEnabled = false;

// Map sound names to audio element IDs
var SOUND_MAP = {
  beep:     'audio1',
  chirp:    'audio2',
  error:    'audio3',
  startup:  'audio4',
  hover:    'audio1',
  transmit: 'audio2',
};

function playSound(name) {
  if (!audioEnabled) return;
  var audioId = SOUND_MAP[name] || 'audio1';
  var audio = document.getElementById(audioId);
  if (!audio) return;
  audio.currentTime = 0;
  audio.play().catch(function() {});
}

function initAudio() {
  audioEnabled = localStorage.getItem('lcars-audio') === 'true';
  updateAudioButton();

  document.getElementById('btn-audio').addEventListener('click', function() {
    audioEnabled = !audioEnabled;
    localStorage.setItem('lcars-audio', String(audioEnabled));
    updateAudioButton();
    lcarsLog('AUDIO SUBSYSTEM — ' + (audioEnabled ? 'ENABLED' : 'DISABLED'));
    if (audioEnabled) playSound('beep');
  });

  window.addEventListener('lcars:sound', function(e) {
    playSound(e.detail);
  });

  // Hover sounds on nav buttons
  document.querySelectorAll('.top-nav button, .sidebar-btn, .modal-btn').forEach(function(btn) {
    btn.addEventListener('mouseenter', function() { playSound('hover'); });
  });
}

function updateAudioButton() {
  var btn = document.getElementById('btn-audio');
  btn.textContent = audioEnabled ? 'AUDIO ON' : 'AUDIO OFF';
}

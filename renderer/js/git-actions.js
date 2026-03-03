function initGitActions() {
  var modal = document.getElementById('commit-modal');
  var msgInput = document.getElementById('commit-message');
  var btnGitStatus = document.getElementById('btn-git-status');
  var btnCommit = document.getElementById('btn-commit');
  var btnPush = document.getElementById('btn-push');
  var btnEngage = document.getElementById('btn-commit-engage');
  var btnCancel = document.getElementById('btn-commit-cancel');
  var gitStatus = document.getElementById('git-status');

  btnGitStatus.addEventListener('click', function() {
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'beep' }));
    updateGitStatus();
  });

  btnCommit.addEventListener('click', function() {
    modal.hidden = false;
    msgInput.value = '';
    msgInput.focus();
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'beep' }));
  });

  btnCancel.addEventListener('click', function() {
    modal.hidden = true;
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'beep' }));
  });

  btnEngage.addEventListener('click', async function() {
    var message = msgInput.value.trim();
    if (!message) return;

    gitStatus.textContent = 'Committing...';
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'transmit' }));

    var result = await window.lcarsAPI.gitCommit(message);
    modal.hidden = true;

    if (result.success) {
      gitStatus.textContent = 'Commit successful';
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
    } else {
      gitStatus.textContent = 'Commit failed';
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'error' }));
    }
  });

  btnPush.addEventListener('click', async function() {
    gitStatus.textContent = 'Transmitting...';
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'transmit' }));

    var result = await window.lcarsAPI.gitPush();

    if (result.success) {
      gitStatus.textContent = 'Transmission complete';
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
    } else {
      gitStatus.textContent = 'Transmission failed';
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'error' }));
    }
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && !modal.hidden) {
      modal.hidden = true;
    }
  });
}

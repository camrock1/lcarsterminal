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
    lcarsLog('MANUAL GIT STATUS REQUEST — POLLING SUBSPACE LINK');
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

    lcarsLog('COMMITTING TO SUBSPACE CHANNEL — "' + message.substring(0, 40) + '"');
    var result = await window.lcarsAPI.gitCommit(message);
    modal.hidden = true;

    if (result.success) {
      gitStatus.textContent = 'Commit successful';
      lcarsLog('COMMIT SUCCESSFUL — DATA STORED');
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
    } else {
      gitStatus.textContent = 'Commit failed';
      lcarsLog('COMMIT FAILED — ' + (result.error || 'UNKNOWN ERROR').toUpperCase());
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'error' }));
    }
  });

  btnPush.addEventListener('click', async function() {
    gitStatus.textContent = 'Transmitting...';
    lcarsLog('INITIATING SUBSPACE TRANSMISSION — PUSH IN PROGRESS');
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'transmit' }));

    var result = await window.lcarsAPI.gitPush();

    if (result.success) {
      gitStatus.textContent = 'Transmission complete';
      lcarsLog('SUBSPACE TRANSMISSION COMPLETE');
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
    } else {
      gitStatus.textContent = 'Transmission failed';
      lcarsLog('TRANSMISSION FAILED — ' + (result.error || 'UNKNOWN ERROR').toUpperCase());
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'error' }));
    }
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && !modal.hidden) {
      modal.hidden = true;
    }
  });
}

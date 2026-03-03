// ===== Stardate Clock =====

function toStardate(date) {
  var year = date.getFullYear();
  var start = new Date(year, 0, 1);
  var diff = date - start;
  var dayOfYear = Math.floor(diff / 86400000);
  var fraction = (dayOfYear / 365.25).toFixed(1);
  var prefix = year - 1947;
  return prefix + fraction.substring(1);
}

function updateStardate() {
  var now = new Date();
  var stardate = toStardate(now);
  var realTime = now.toLocaleTimeString('en-US', { hour12: false });
  var el = document.getElementById('stardate');
  if (el) {
    el.textContent = 'Stardate ' + stardate + '  \u2022  ' + realTime;
  }
}

// ===== System Metrics =====

async function updateMetrics() {
  try {
    var m = await window.lcarsAPI.getMetrics();
    document.getElementById('cpu-fill').style.width = m.cpuPercent + '%';
    document.getElementById('cpu-value').textContent = m.cpuPercent + '%';
    document.getElementById('mem-fill').style.width = m.memPercent + '%';
    document.getElementById('mem-value').textContent = m.memUsedGb + 'G / ' + m.memTotalGb + 'G';
    lcarsLog('SYS METRICS — CPU ' + m.cpuPercent + '% / MEM ' + m.memUsedGb + 'G OF ' + m.memTotalGb + 'G');
  } catch (e) {
    console.error('Metrics update failed:', e);
  }
}

// ===== Git Status =====

async function updateGitStatus() {
  try {
    var g = await window.lcarsAPI.getGitStatus();
    var linkEl = document.getElementById('git-link');
    var statusEl = document.getElementById('git-status');
    if (g.isRepo) {
      linkEl.textContent = 'SUBSPACE LINK ESTABLISHED TO ' + g.project.toUpperCase() + ':' + g.branch.toUpperCase();
      statusEl.textContent = 'Mod: ' + g.modified + ' | Stg: ' + g.staged + ' | New: ' + g.untracked;
      lcarsLog('GIT STATUS — ' + g.project.toUpperCase() + ':' + g.branch.toUpperCase() + ' MOD:' + g.modified + ' STG:' + g.staged + ' NEW:' + g.untracked);
    } else {
      linkEl.textContent = 'NO SUBSPACE LINK';
      statusEl.textContent = '---';
      lcarsLog('GIT STATUS — NO REPOSITORY DETECTED');
    }
  } catch (e) {
    console.error('Git status failed:', e);
  }
}

// ===== Process Monitor =====

async function updateProcesses() {
  try {
    var procs = await window.lcarsAPI.getProcesses();
    var el = document.getElementById('process-list');
    if (procs.length === 0) {
      el.textContent = 'No active processes';
      return;
    }
    el.innerHTML = procs.map(function(p) {
      var name = p.name.substring(0, 20);
      return '<div class="lcars-readout-sm">' + name + ' \u2014 ' + p.cpu + '%</div>';
    }).join('');
    var topProc = procs[0];
    lcarsLog('PROC SCAN — TOP: ' + topProc.name.toUpperCase() + ' AT ' + topProc.cpu + '% CPU');
  } catch (e) {
    console.error('Process update failed:', e);
  }
}

// ===== Claude Status =====

async function updateClaudeStatus() {
  try {
    var c = await window.lcarsAPI.getClaudeStatus();
    var el = document.getElementById('claude-status');
    if (c.active) {
      el.textContent = 'Neural Interface: Active';
      el.classList.add('lcars-pulse');
      lcarsLog('NEURAL NET — ACTIVE PROCESS DETECTED');
    } else {
      el.textContent = 'Neural Interface: Standby';
      el.classList.remove('lcars-pulse');
    }
  } catch (e) {
    console.error('Claude status failed:', e);
  }
}

// ===== Directory Readout =====

async function updateDirectory() {
  try {
    var d = await window.lcarsAPI.getDirectory();
    var shortPath = d.path.replace(/^\/Users\/[^/]+/, '~');
    document.getElementById('dir-readout').textContent =
      'PATH: ' + shortPath + ' (' + d.fileCount + ' obj)';
    lcarsLog('DIR SCAN — ' + shortPath + ' — ' + d.fileCount + ' OBJECTS');
  } catch (e) {
    console.error('Directory update failed:', e);
  }
}

// ===== Init =====

function initPanels() {
  updateStardate();
  setInterval(updateStardate, 1000);

  updateMetrics();
  setInterval(updateMetrics, 3000);

  updateGitStatus();
  setInterval(updateGitStatus, 10000);

  updateProcesses();
  setInterval(updateProcesses, 5000);

  updateClaudeStatus();
  setInterval(updateClaudeStatus, 2000);

  updateDirectory();
  setInterval(updateDirectory, 10000);
}

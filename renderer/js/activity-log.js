var LOG_MAX_ENTRIES = 20;
var logContainer = null;

function initActivityLog() {
  logContainer = document.getElementById('activity-log');
}

function lcarsLog(message) {
  if (!logContainer) return;

  var entry = document.createElement('div');
  entry.className = 'activity-log-entry';

  var now = new Date();
  var ts = String(now.getHours()).padStart(2, '0') + ':' +
           String(now.getMinutes()).padStart(2, '0') + ':' +
           String(now.getSeconds()).padStart(2, '0');

  entry.textContent = ts + ' ' + message;
  if (Math.random() < 0.3) {
    entry.style.color = 'white';
  }
  logContainer.appendChild(entry);

  // Trim old entries
  while (logContainer.children.length > LOG_MAX_ENTRIES) {
    logContainer.removeChild(logContainer.firstChild);
  }

  // Auto-scroll to newest entry
  logContainer.scrollTop = logContainer.scrollHeight;
}

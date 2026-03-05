// All CSS variables that themes can override
var ALL_THEME_VARS = [
  '--african-violet', '--bluey', '--butterscotch', '--gold', '--golden-orange',
  '--ice', '--orange', '--red', '--sunflower', '--almond-creme', '--moonlit-violet',
  '--left-frame-top-color', '--left-frame-color',
  '--corner-color-top', '--corner-color-bottom',
  '--panel-1-color', '--panel-4-color', '--panel-5-color',
  '--panel-6-color', '--panel-7-color', '--panel-8-color', '--panel-10-color',
  '--banner-color', '--data-cascade-color', '--font-color',
  '--bar-1-color', '--bar-2-color', '--bar-3-color', '--bar-4-color', '--bar-5-color',
  '--bar-6-color', '--bar-7-color', '--bar-8-color', '--bar-9-color', '--bar-10-color',
  '--nav-1-color', '--nav-2-color', '--nav-3-color', '--nav-4-color',
  '--terminal-fg', '--terminal-bg',
];

// Maps JSON key names to CSS variable names
var CSS_VAR_MAP = {
  africanViolet:    '--african-violet',
  bluey:            '--bluey',
  butterscotch:     '--butterscotch',
  gold:             '--gold',
  goldenOrange:     '--golden-orange',
  ice:              '--ice',
  orange:           '--orange',
  red:              '--red',
  sunflower:        '--sunflower',
  almondCreme:      '--almond-creme',
  moonlitViolet:    '--moonlit-violet',
  leftFrameTopColor:  '--left-frame-top-color',
  leftFrameColor:     '--left-frame-color',
  cornerColorTop:     '--corner-color-top',
  cornerColorBottom:  '--corner-color-bottom',
  panel1Color:  '--panel-1-color',
  panel4Color:  '--panel-4-color',
  panel5Color:  '--panel-5-color',
  panel6Color:  '--panel-6-color',
  panel7Color:  '--panel-7-color',
  panel8Color:  '--panel-8-color',
  panel10Color: '--panel-10-color',
  bannerColor:      '--banner-color',
  dataCascadeColor: '--data-cascade-color',
  fontColor:        '--font-color',
  bar1Color:  '--bar-1-color',
  bar2Color:  '--bar-2-color',
  bar3Color:  '--bar-3-color',
  bar4Color:  '--bar-4-color',
  bar5Color:  '--bar-5-color',
  bar6Color:  '--bar-6-color',
  bar7Color:  '--bar-7-color',
  bar8Color:  '--bar-8-color',
  bar9Color:  '--bar-9-color',
  bar10Color: '--bar-10-color',
  nav1Color:  '--nav-1-color',
  nav2Color:  '--nav-2-color',
  nav3Color:  '--nav-3-color',
  nav4Color:  '--nav-4-color',
  terminalForeground: '--terminal-fg',
  terminalBackground: '--terminal-bg',
};

// Reverse map: CSS variable name → JSON key
var REVERSE_VAR_MAP = {};
for (var k in CSS_VAR_MAP) {
  REVERSE_VAR_MAP[CSS_VAR_MAP[k]] = k;
}

var themes = [];
var currentThemeIndex = 0;
var editMode = false;

async function initThemes() {
  themes = await window.lcarsAPI.getThemes();

  var saved = localStorage.getItem('lcars-theme');
  if (saved) {
    var idx = themes.findIndex(function(t) { return t.name === saved; });
    if (idx >= 0) currentThemeIndex = idx;
  }

  applyTheme(themes[currentThemeIndex]);

  // --- Long-press detection on THEME button ---
  var btnTheme = document.getElementById('btn-theme');
  var pressTimer = null;
  var longPressed = false;

  btnTheme.addEventListener('mousedown', function() {
    longPressed = false;
    pressTimer = setTimeout(function() {
      longPressed = true;
      toggleEditMode();
    }, 500);
  });

  btnTheme.addEventListener('mouseup', function() {
    clearTimeout(pressTimer);
    if (!longPressed && !editMode) {
      currentThemeIndex = (currentThemeIndex + 1) % themes.length;
      applyTheme(themes[currentThemeIndex]);
      lcarsLog('THEME LOADED — ' + themes[currentThemeIndex].name.toUpperCase());
      window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
    }
  });

  btnTheme.addEventListener('mouseleave', function() {
    clearTimeout(pressTimer);
  });

  // --- Clickable corner overlays for elbow pseudo-elements ---
  var cornerTop = document.createElement('div');
  cornerTop.setAttribute('data-css-var', '--corner-color-top');
  cornerTop.className = 'corner-edit-overlay corner-edit-top';
  document.querySelector('.right-frame-top').appendChild(cornerTop);

  var cornerBottom = document.createElement('div');
  cornerBottom.setAttribute('data-css-var', '--corner-color-bottom');
  cornerBottom.className = 'corner-edit-overlay corner-edit-bottom';
  document.querySelector('.right-frame').appendChild(cornerBottom);

  // --- Edit mode click handler (delegated) ---
  document.body.addEventListener('click', function(e) {
    if (!editMode) return;
    var target = e.target.closest('[data-css-var]');
    if (!target) return;
    // Don't cycle on the THEME button itself — it controls edit mode
    if (target.id === 'btn-theme') return;

    e.preventDefault();
    e.stopPropagation();
    cycleColor(target);
  }, true);
}

function toggleEditMode() {
  editMode = !editMode;
  document.body.classList.toggle('lcars-edit-mode', editMode);

  var btnTheme = document.getElementById('btn-theme');
  btnTheme.classList.toggle('lcars-pulse', editMode);

  if (editMode) {
    lcarsLog('EDIT MODE ENGAGED');
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'deny' }));
  } else {
    lcarsLog('EDIT MODE DISENGAGED');
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
  }
}

// Keys that should never appear in the cycling palette
var PALETTE_SKIP = { name: 1, file: 1, terminalBackground: 1 };

function buildPalette() {
  var theme = themes[currentThemeIndex];
  var seen = {};
  var palette = [];
  for (var key in theme) {
    if (PALETTE_SKIP[key]) continue;
    var val = theme[key];
    if (typeof val === 'string' && val.charAt(0) === '#') {
      var upper = val.toUpperCase();
      if (!seen[upper]) {
        seen[upper] = true;
        palette.push(upper);
      }
    }
  }
  return palette;
}

function rgbToHex(rgb) {
  var match = rgb.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (!match) return rgb.toUpperCase();
  return '#' + [match[1], match[2], match[3]].map(function(x) {
    return parseInt(x, 10).toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

function cycleColor(el) {
  var cssVar = el.getAttribute('data-css-var');
  var palette = buildPalette();
  if (palette.length === 0) return;

  // Get the current resolved color for this element's CSS var
  var computed = getComputedStyle(document.documentElement);
  var currentRaw = computed.getPropertyValue(cssVar).trim();
  var current = currentRaw.startsWith('#') ? currentRaw.toUpperCase() : rgbToHex(currentRaw);

  // Find current index in palette, advance to next
  var idx = palette.indexOf(current);
  var next = palette[(idx + 1) % palette.length];

  // Apply to the root
  document.documentElement.style.setProperty(cssVar, next);

  // Update the in-memory theme object
  var jsonKey = REVERSE_VAR_MAP[cssVar];
  if (jsonKey) {
    themes[currentThemeIndex][jsonKey] = next;
    saveCurrentTheme();
  }

  window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
}

function saveCurrentTheme() {
  var theme = themes[currentThemeIndex];
  if (!theme.file) return;

  // Build a clean object without the 'file' property (added at load time)
  var toSave = {};
  for (var key in theme) {
    if (key !== 'file') {
      toSave[key] = theme[key];
    }
  }
  window.lcarsAPI.saveTheme(theme.file, toSave);
}

function applyTheme(theme) {
  var root = document.documentElement;

  // Clear all theme variables so stylesheet defaults take over
  ALL_THEME_VARS.forEach(function(v) {
    root.style.removeProperty(v);
  });

  // Apply theme overrides
  for (var key in CSS_VAR_MAP) {
    if (theme[key]) {
      root.style.setProperty(CSS_VAR_MAP[key], theme[key]);
    }
  }

  localStorage.setItem('lcars-theme', theme.name);
  window.dispatchEvent(new CustomEvent('lcars:theme-changed', { detail: theme }));
}

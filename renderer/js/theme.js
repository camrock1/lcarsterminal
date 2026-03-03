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

var themes = [];
var currentThemeIndex = 0;

async function initThemes() {
  themes = await window.lcarsAPI.getThemes();

  var saved = localStorage.getItem('lcars-theme');
  if (saved) {
    var idx = themes.findIndex(function(t) { return t.name === saved; });
    if (idx >= 0) currentThemeIndex = idx;
  }

  applyTheme(themes[currentThemeIndex]);

  document.getElementById('btn-theme').addEventListener('click', function() {
    currentThemeIndex = (currentThemeIndex + 1) % themes.length;
    applyTheme(themes[currentThemeIndex]);
    lcarsLog('THEME LOADED — ' + themes[currentThemeIndex].name.toUpperCase());
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
  });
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

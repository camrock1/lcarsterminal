var CSS_VAR_MAP = {
  africanViolet:  '--african-violet',
  bluey:          '--bluey',
  red:            '--red',
  butterscotch:   '--butterscotch',
  orange:         '--orange',
  goldenOrange:   '--golden-orange',
  gold:           '--gold',
  sunflower:      '--sunflower',
  ice:            '--ice',
  almondCreme:    '--almond-creme',
  moonlitViolet:  '--moonlit-violet',
  terminalForeground: '--terminal-fg',
  terminalBackground: '--terminal-bg',
  // Structural overrides (optional per theme)
  leftFrameTopColor:  '--left-frame-top-color',
  leftFrameColor:     '--left-frame-color',
  cornerColorTop:     '--corner-color-top',
  cornerColorBottom:  '--corner-color-bottom',
  bannerColor:        '--banner-color',
  dataCascadeColor:   '--data-cascade-color',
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
    window.dispatchEvent(new CustomEvent('lcars:sound', { detail: 'chirp' }));
  });
}

function applyTheme(theme) {
  var root = document.documentElement;
  for (var key in CSS_VAR_MAP) {
    if (theme[key]) {
      root.style.setProperty(CSS_VAR_MAP[key], theme[key]);
    }
  }
  localStorage.setItem('lcars-theme', theme.name);
  window.dispatchEvent(new CustomEvent('lcars:theme-changed', { detail: theme }));
}

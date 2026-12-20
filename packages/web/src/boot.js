// Runs before the page paints, so the saved theme shows at once with no flash.
// Only known values are applied; anything else in storage is ignored.
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('codesolver.settings') || '{}');
    var themes = ['system', 'light', 'dark', 'yellow', 'red', 'contrast'];
    var root = document.documentElement;
    root.dataset.theme = themes.indexOf(s.theme) >= 0 ? s.theme : 'system';
    var scale = Number(s.textScale);
    if (scale >= 1 && scale <= 2) root.style.setProperty('--text-scale', String(scale));
  } catch (e) { /* storage blocked or broken: defaults apply */ }
})();

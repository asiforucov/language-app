(function () {
  var root = document.documentElement;
  try {
    var prefs = JSON.parse(localStorage.getItem('narenglish:ui') || '{}');
    var mode = prefs.theme || 'system';
    var dark =
      mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.size = prefs.size || 'm';
    if (prefs.calm) root.dataset.calm = 'true';
  } catch (error) {
    root.dataset.theme = 'light';
    root.dataset.size = 'm';
  }
})();

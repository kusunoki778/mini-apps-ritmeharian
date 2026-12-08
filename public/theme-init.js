(function () {
  try {
    var saved = localStorage.getItem('nadi-theme');
    var dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = saved === 'light' || saved === 'dark' ? saved : dark ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#12100E' : '#F6F2EB');
  } catch (error) {
    document.documentElement.dataset.theme = 'light';
  }
})();

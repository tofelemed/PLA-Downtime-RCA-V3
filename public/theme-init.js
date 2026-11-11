/*
 * Traverse Day / Night before the first frame (skill §1 and §13 rule 24). A classic blocking script in <head>,
 * so it runs before any stylesheet or React: <html data-theme> is right on the first paint. The stored choice
 * lives under "proact.theme"; the old names are rewritten once ("dark" → "night", "light" → "day"); nothing
 * stored means Day. Printing uses Day (printed pages keep the light colours) and returns to the chosen theme.
 */
(function () {
  var KEY = 'proact.theme';
  var LEGACY = { dark: 'night', light: 'day' };
  var root = document.documentElement;

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme === 'night' ? 'dark' : 'light';
  }

  var stored = null;
  try {
    stored = window.localStorage.getItem(KEY);
    if (stored && LEGACY[stored]) {
      stored = LEGACY[stored];
      window.localStorage.setItem(KEY, stored);
    }
  } catch (error) {
    stored = null; // storage blocked (private mode, policy): Day
  }
  apply(stored === 'night' ? 'night' : 'day');

  var chosen = null;
  window.addEventListener('beforeprint', function () {
    chosen = root.getAttribute('data-theme');
    apply('day');
  });
  window.addEventListener('afterprint', function () {
    if (chosen) apply(chosen);
    chosen = null;
  });
})();

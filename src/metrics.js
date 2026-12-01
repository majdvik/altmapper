/* AltMapper — anonymous page counting.
   No cookies, no identifiers, nothing about the CSV or the store.
   Counts only fire once per page per browser session, and are skipped
   entirely when the browser sends Do Not Track.
   Storage: abacus.jasoncameron.dev, a free counter service (public JSON). */
(function () {
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;

  var BASE = 'https://abacus.jasoncameron.dev/hit/altmapper/';
  var seen = {};
  try { seen = JSON.parse(sessionStorage.getItem('am_seen') || '{}') || {}; } catch (e) { seen = {}; }

  function save() {
    try { sessionStorage.setItem('am_seen', JSON.stringify(seen)); } catch (e) {}
  }

  function hit(key) {
    try {
      fetch(BASE + key, { mode: 'cors', keepalive: true, cache: 'no-store' }).catch(function () {});
    } catch (e) {}
  }

  var path = location.pathname.replace(/index\.html$/, '');
  var slug = path.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '');
  slug = slug.replace(/^altmapper-?/, '') || 'home';

  if (!seen[path]) {
    seen[path] = 1;
    hit('views');
    hit('pv-' + slug);
    save();
  }

  window.amHit = function (name) {
    var k = 'e-' + name;
    if (seen[k]) return;
    seen[k] = 1;
    save();
    hit(name);
  };
})();

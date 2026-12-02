/* Service worker pro Domov: offline režim a instalace na plochu.
   Vlastní soubory: nejdřív síť, vždy ověřená u serveru (ať se nová verze projeví hned), bez sítě z mezipaměti.
   Písmo z Google Fonts a knihovna Supabase z jsDelivr (pevná verze): nejdřív mezipaměť.
   API Supabase, GitHubu a Googlu se nikdy neukládají. */
const CACHE = 'domov-v7';
const SHELL = ['./', 'index.html', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  'apple-touch-icon.png', 'favicon-32.png',
  'css/app.css', 'css/mobile.css',
  'js/main.js', 'js/config.js', 'js/util.js', 'js/model.js', 'js/store.js', 'js/ui.js', 'js/sync.js', 'js/records.js',
  'js/gist.js', 'js/google.js', 'js/ingredients.js', 'js/icons.js', 'js/refresh.js', 'js/changelog.js', 'CHANGELOG.md',
  'js/views/home.js', 'js/views/shop.js', 'js/views/calendar.js', 'js/views/tasks.js', 'js/views/recipes.js',
  'js/views/stores.js', 'js/views/settings.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    e.respondWith(
      /* no-cache: ověřit u serveru, ať se po obnovení vždy načte nejnovější verze (ne stará z mezipaměti prohlížeče) */
      (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req, { cache: 'no-cache' }))
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
    );
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res;
      }))
    );
  }
});

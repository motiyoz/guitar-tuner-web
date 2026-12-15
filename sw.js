// Service worker: רשת קודם (כדי שעדכונים יגיעו מיד), מטמון כגיבוי לעבודה בלי אינטרנט
const CACHE = 'tuner-v12';
const SHELL = ['./', 'index.html', 'css/style.css', 'fonts/fonts.css', 'js/data.js', 'js/audio.js', 'audio/narration.js', 'js/tutorials.js', 'js/app.js', 'js/strum.js', 'js/picking.js', 'js/drums.js', 'js/prog.js', 'js/review.js', 'js/tunelog.js', 'js/finder.js', 'js/recorder.js', 'js/backup.js', 'js/chordai.js', 'js/aichords.js', 'js/homeui.js', 'js/songs.js', 'js/rhythm.js', 'js/neck.js', 'js/scales.js', 'js/fretgame.js', 'js/plan.js', 'js/stats.js', 'js/boot.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // סרטונים: מהמטמון אם יש, אחרת מהרשת (בלי לשמור בקשות חלקיות)
  if (url.pathname.endsWith('.mp4')) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && (url.origin === location.origin || false)) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});

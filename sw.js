const CACHE_PREFIX = `saisiyat-quest:${self.registration.scope}:`;
const CACHE = CACHE_PREFIX + 'v3';
const VIDEO = new URL('assets/intro.mp4', self.registration.scope).href;
const FILES = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'manifest.webmanifest',
  'assets/sound-clear.mp3',
].map(file => new URL(file, self.registration.scope).href);
FILES.push(VIDEO);
const SITE_URLS = new Set(FILES);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !SITE_URLS.has(request.url)) return;

  const range = request.headers.get('range');
  if (!range) {
    event.respondWith(caches.open(CACHE)
      .then(cache => cache.match(request))
      .then(cached => cached || fetch(request)));
    return;
  }

  // Browsers request byte ranges when playing or seeking within an MP4.
  const bounds = /^bytes=(\d*)-(\d*)$/i.exec(range);
  if (request.url === VIDEO && bounds && (bounds[1] || bounds[2])) {
    event.respondWith(cachedVideoRange(request, bounds[1], bounds[2]));
  }
});

async function cachedVideoRange(request, first, last) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(VIDEO);
  if (!cached) return fetch(request);

  const video = await cached.blob();
  const start = first ? Number(first) : Math.max(0, video.size - Number(last));
  const end = first && last ? Math.min(Number(last), video.size - 1) : video.size - 1;
  const headers = new Headers({ 'Accept-Ranges': 'bytes' });
  if (start >= video.size || start > end) {
    headers.set('Content-Range', `bytes */${video.size}`);
    return new Response(null, { status: 416, headers });
  }

  const slice = video.slice(start, end + 1);
  headers.set('Content-Type', cached.headers.get('Content-Type') || 'video/mp4');
  headers.set('Content-Length', String(slice.size));
  headers.set('Content-Range', `bytes ${start}-${end}/${video.size}`);
  return new Response(slice, { status: 206, headers });
}

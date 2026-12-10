const CACHE_PREFIX = `saisiyat-quest:${self.registration.scope}:`;
const RELEASE = '35';
const CACHE = CACHE_PREFIX + 'v' + RELEASE;
const HOME = new URL(self.registration.scope);
const INDEX = new URL('index.html', HOME);
const MEDIA_TYPES = new Map([
  [new URL(`assets/intro.mp4?v=${RELEASE}`, self.registration.scope).href, 'video/mp4'],
  [new URL('assets/bell-bamboo.mp3', self.registration.scope).href, 'audio/mpeg'],
  [new URL(`assets/bell-metal.mp3?v=${RELEASE}`, self.registration.scope).href, 'audio/mpeg'],
  [new URL('assets/answer-correct.mp3', HOME).href, 'audio/mpeg'],
  [new URL(`assets/quest-loop.wav?v=${RELEASE}`, HOME).href, 'audio/wav'],
  [new URL(`assets/voice-opening-with-greeting.mp3?v=${RELEASE}`, HOME).href, 'audio/mpeg'],
  [new URL('assets/reward-loop.wav', HOME).href, 'audio/wav'],
]);
for (const name of ['home-greeting', 'reward-sequence', 'thanks', 'farewell']) {
  MEDIA_TYPES.set(new URL(`assets/voice-${name}.mp3?v=${RELEASE}`, HOME).href, 'audio/mpeg');
}
for (const name of ['practice', 'material', 'demo', 'mirror', 'thunder', 'hangers', 'tubes', 'culture',
  'feedback-bamboo', 'feedback-metal', 'feedback-mirror', 'feedback-thunder',
  'feedback-hangers', 'feedback-tubes', 'feedback-culture', 'feedback-recap']) {
  MEDIA_TYPES.set(new URL(`assets/voice-${name}.mp3`, HOME).href, 'audio/mpeg');
}
const FILES = [
  './',
  'index.html',
  `style.css?v=${RELEASE}`,
  `app.js?v=${RELEASE}`,
  `quest-lines.js?v=${RELEASE}`,
  'manifest.webmanifest',
  'assets/pastay-bells.jpg',
  'assets/school-relay-race.jpg',
  'assets/bell-bamboo.jpg',
  'assets/bell-bamboo-parts.jpg',
  'assets/bell-metal.jpg',
  'assets/bell-thunder-guide.png',
  'assets/bell-weaving.jpg',
  'assets/fonts/BpmfIansui-Regular.ttf',
].map(file => new URL(file, self.registration.scope).href);
FILES.push(...MEDIA_TYPES.keys());
const SITE_URLS = new Set(FILES);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(activate());
});

async function activate() {
  const keys = await caches.keys();
  await Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
    .map(key => caches.delete(key)));
  await self.clients.claim();
  for (const client of await self.clients.matchAll({ type: 'window' })) {
    client.postMessage({ type: 'quest-release', version: RELEASE });
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') {
    const url = new URL(request.url);
    if (url.origin === HOME.origin && (url.pathname === HOME.pathname || url.pathname === INDEX.pathname)) {
      event.respondWith(loadPage(request));
      return;
    }
  }
  if (!SITE_URLS.has(request.url)) return;

  const range = request.headers.get('range');
  if (!range) {
    event.respondWith(caches.open(CACHE)
      .then(cache => cache.match(request))
      .then(cached => cached || fetch(request)));
    return;
  }

  // Media players can request byte ranges even for short audio clips.
  const bounds = /^bytes=(\d*)-(\d*)$/i.exec(range);
  const mediaType = MEDIA_TYPES.get(request.url);
  if (mediaType && bounds && (bounds[1] || bounds[2])) {
    event.respondWith(cachedMediaRange(request, mediaType, bounds[1], bounds[2]));
  }
});

async function loadPage(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  let response;
  try {
    response = await fetch(request.url, { cache: 'no-cache', signal: controller.signal });
    if (response.ok) return response;
  } catch {
    // Use the precached page when the network is unavailable or too slow.
  } finally {
    clearTimeout(timer);
  }
  const cache = await caches.open(CACHE);
  return await cache.match(HOME.href) || response || Response.error();
}

async function cachedMediaRange(request, mediaType, first, last) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request.url);
  if (!cached) return fetch(request);

  const media = await cached.blob();
  const start = first ? Number(first) : Math.max(0, media.size - Number(last));
  const end = first && last ? Math.min(Number(last), media.size - 1) : media.size - 1;
  const headers = new Headers({ 'Accept-Ranges': 'bytes' });
  if (start >= media.size || start > end) {
    headers.set('Content-Range', `bytes */${media.size}`);
    return new Response(null, { status: 416, headers });
  }

  const slice = media.slice(start, end + 1);
  headers.set('Content-Type', cached.headers.get('Content-Type') || mediaType);
  headers.set('Content-Length', String(slice.size));
  headers.set('Content-Range', `bytes ${start}-${end}/${media.size}`);
  return new Response(slice, { status: 206, headers });
}

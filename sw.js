// Service worker: mở nhanh + chạy offline + luôn nhận bản mới.
//
// KHI SỬA CODE: tăng VERSION dưới đây VÀ số ?v=... của style.css / app.js trong index.html (cùng một số).
//  - index.html (nhẹ): hỏi mạng trước để biết có bản mới không; mạng chậm > 3 giây hoặc mất mạng thì dùng bản đã lưu.
//  - style.css?v=N, app.js?v=N, icon: lấy thẳng từ bộ nhớ máy (mở tức thì). Bản mới có số v khác nên tự tải lại.
const VERSION = 19;
const CACHE = `planwise-v${VERSION}`;
const ASSETS = [
  './',
  './index.html',
  `./style.css?v=${VERSION}`,
  `./app.js?v=${VERSION}`,
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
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
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  // File có phiên bản (?v=) và icon: bộ nhớ máy trước
  if (url.searchParams.has('v') || url.pathname.includes('/icons/')) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
    return;
  }

  // Trang HTML và các file khác: mạng trước (tối đa 3 giây), không được thì dùng bản đã lưu
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([
        fetch(req, { cache: 'no-cache' }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
      ]);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true })) ||
        (req.mode === 'navigate' ? await cache.match('./index.html') : undefined) ||
        Response.error();
    }
  })());
});

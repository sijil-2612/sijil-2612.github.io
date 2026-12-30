/* keeps the page on the device: it opens without internet, and a new version waits until the person accepts it */
const V = 'sijil-186bb5e883ea',
  SHELL = ['./', 'app.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'],
  READ = 'sijil-read-1';

self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(
  u,
  { cache: 'reload' }
))))));

self.addEventListener('activate', e => e.waitUntil(caches
  .keys()
  .then(K => Promise.all(K.filter(k => k.startsWith('sijil-') && k !== V && k !== READ).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting() });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/privacy.html')) return;
  if (/\/(read|font)-[^/]+$/.test(u.pathname))
    return e.respondWith(caches.open(READ).then(async c => {
      const h = await c.match(e.request);
      if (h) return h;
      const r = await fetch(e.request);
      if (r.ok) await c.put(e.request, r.clone());
      return r
    }));
  const page = e.request.mode === 'navigate';
  e.respondWith(caches.open(V).then(async c => {
    const r = (await c.match(page ? './' : e.request, { ignoreSearch: true })) || await fetch(e.request);
    return page ? guard(r) : r
  }));
});

/* the host cannot send these, so the page adds them itself from the second visit on: nobody can show it inside another page, and it asks for no camera, microphone or place */
function guard(r) {
  if (!r.ok || !/^text\/html/.test(r.headers.get('Content-Type') || '')) return r; const h = new Headers(r.headers);
  h.set('Content-Security-Policy', "frame-ancestors 'none'");
  h.set('X-Frame-Options', 'DENY');
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'no-referrer');
  h.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), midi=(), display-capture=()'
  );
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

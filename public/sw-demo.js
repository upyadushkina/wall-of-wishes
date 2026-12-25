// Only /demo is controlled. No API, visitor draft, admin or event feed is cached.
// Bump the version when changing demo files.
const version = 'tanits-demo-v1';
const paths = [
  '/demo/','/css/style.css','/assets/logos/hosq.png',
  ...['demo','config','common','layout','paint','qr','scene'].map(f=>`/js/${f}.js`),
  ...['star','ornament','rainbow'].map(f=>`/assets/decorations/${f}.svg`),
  ...['lexend-latin','noto-sans-armenian-armenian','unbounded-latin','unbounded-cyrillic'].map(f=>`/assets/fonts/${f}.woff2`),
];
self.addEventListener('install',event=>event.waitUntil(
  caches.open(version).then(cache=>cache.addAll(paths)).then(()=>self.skipWaiting())
));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const key of await caches.keys()) if (key.startsWith('tanits-demo-') && key !== version) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url = new URL(event.request.url);
  if (url.origin !== location.origin || event.request.method !== 'GET') return;
  const path = url.pathname === '/demo' ? '/demo/' : url.pathname;
  if (paths.includes(path)) event.respondWith(caches.open(version).then(cache=>cache.match(path)));
});

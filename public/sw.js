// Guarda só a casca do app (sem dados) pra abrir sem sinal dentro do mercado.
const VERSAO = 'ta-caro-7';
const CASCA = ['/', '/estilo.css', '/app.js', '/tela.js', '/calculo.js', '/nova.js', '/foto.js', '/archivo.woff2', '/manifest.webmanifest', '/icones/192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(CASCA)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  // Rede primeiro, com 3 s de limite; sem sinal, usa a cópia.
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const rede = fetch(e.request).then((r) => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    rede.catch(() => {});
    const copia = await cache.match(e.request, { ignoreSearch: true }) ?? (e.request.mode === 'navigate' ? await cache.match('/') : null);
    if (!copia) return rede;
    return Promise.race([rede, new Promise((ok) => setTimeout(() => ok(copia), 3000))]).catch(() => copia);
  })());
});

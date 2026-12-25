const shell = 'pronunciacio-shell-v17';
const packets = 'pronunciacio-packets-v1';
const root = new URL('./', self.location);
const assets = [
  './', './index.html', './estils.css', './banc.js', './app.js', './textos.js', './dades.js',
  './manifest.webmanifest', './paisatges.js', './icones/sonamillor.svg',
  './icones/sonamillor-192.png', './icones/sonamillor-512.png', './icones/sonamillor-maskable-512.png',
  './imatges/penyiscola.webp', './imatges/morella.webp', './imatges/calp.webp', './imatges/personatges.webp', './imatges/logotip.webp',
  './lletra/fredoka.woff2', './lletra/noto-base.woff2', './lletra/noto-afi.woff2',
  './imatges/benidorm.webp', './imatges/boca.webp', './imatges/orella.webp', './imatges/bafarada.webp', './imatges/cadena.webp', './imatges/palmeres.webp', './imatges/mapa.webp', './imatges/pista.webp', './imatges/cotxe.webp', './imatges/gat.webp', './imatges/h1.webp', './imatges/h2.webp', './imatges/h3.webp', './imatges/h4.webp', './imatges/corona.webp', './imatges/medalla.webp', './imatges/crono.webp',
  './contingut/llicons.json', './contingut/repetir.json',
  './estudi/', './estudi/estudi.css', './estudi/estudi.js', './estudi/captura.js', './estudi/magatzem.js', './estudi/so.js'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(shell).then(cache => cache.addAll(assets.map(url => new Request(url,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => /^(pronunciacio-shell|pronunciacio-packets)-/.test(name) &&
      ![shell, packets].includes(name)).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
const audioPath = /^audio\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:mp3|wav|ogg|m4a|webm)$/;
self.addEventListener('message', event => {
  const { type, id, files } = event.data ?? {};
  const port = event.ports[0];
  if (!port || !/^[a-z0-9_-]+$/.test(id ?? '')) return;
  event.waitUntil((async () => {
    const cache = await caches.open(packets);
    const marker = new URL('paquet-local/' + id, root);
    if (type === 'has') return Boolean(await cache.match(marker));
    if (type !== 'download' || !Array.isArray(files)) return false;
    const urls = files.map(file => new URL(file, root));
    if (urls.some(url => !url.href.startsWith(root.href) || !audioPath.test(url.href.slice(root.href.length)))) return false;
    await cache.addAll([...new Set(urls.map(url => url.href))]);
    await cache.put(marker, new Response('ok'));
    return true;
  })().then(ok => port.postMessage(ok), () => port.postMessage(false)));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(root.href)) return;
  const location = req.url.slice(root.href.length);
  if (req.mode === 'navigate') {
    event.respondWith(caches.open(shell).then(cache => cache.match(location.startsWith('estudi/') ? new URL('./estudi/', root) : root)).then(res => res ?? fetch(req)));
  } else if (audioPath.test(location)) {
    event.respondWith((async () => {
      const cached = await (await caches.open(packets)).match(req);
      if (!cached) return fetch(req);
      const range = req.headers.get('range');
      if (!range) return cached;
      const bytes = await cached.arrayBuffer();
      const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
      let start = Number(parts?.[1] || 0);
      let end = parts?.[2] ? Math.min(Number(parts[2]), bytes.byteLength - 1) : bytes.byteLength - 1;
      if (parts && !parts[1] && parts[2]) {
        start = Math.max(0, bytes.byteLength - Number(parts[2]));
        end = bytes.byteLength - 1;
      }
      if (!parts || (!parts[1] && !parts[2]) || start > end) {
        return new Response(null, {status:416, headers:{'Content-Range': 'bytes */' + bytes.byteLength}});
      }
      return new Response(bytes.slice(start, end + 1), {status:206, headers:{
        'Content-Range': 'bytes ' + start + '-' + end + '/' + bytes.byteLength,
        'Content-Length': end - start + 1,
        'Content-Type': cached.headers.get('Content-Type') || 'application/octet-stream',
        'Accept-Ranges':'bytes'
      }});
    })());
  } else if (assets.some(asset => new URL(asset, root).href === req.url)) {
    event.respondWith(caches.open(shell).then(cache => cache.match(req)).then(res => res ?? fetch(req)));
  }
});

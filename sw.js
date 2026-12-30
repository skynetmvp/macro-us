// Réseau d'abord, dernière version connue si la connexion manque ou traîne.
const C = "macro-us-7";
const FILES = ["./", "doigt.js", "vue.js", "dca.js", "agenda.js", "maths.js", "prev.js", "dash.js", "cape.js", "anim.js", "data.json", "prev.json", "cape.json", "manifest.webmanifest", "icon-180.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => Promise.allSettled(FILES.map(f => c.add(new Request(f, { cache: "no-cache" })))))); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("macro-us-") && x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const key = u.origin + u.pathname;
  const net = fetch(e.request.url, { cache: "no-cache" }).then(async r => { // no-cache : une nouvelle version s'affiche dès l'ouverture suivante
    if (r.ok) { const c = await caches.open(C); await c.put(key, r.clone()); }
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const old = await caches.match(key);
    if (!old) return net;
    const wait = new Promise(ok => setTimeout(ok, 2500, old));
    return Promise.race([net.then(r => r.ok ? r : old, () => old), wait]);
  })());
});

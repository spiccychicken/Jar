const CACHE = "jar-shell-v30";
const FONT_CACHE = "jar-fonts-v1";
const SHELL = ["/Jar/", "/Jar/index.html", "/Jar/manifest.json", "/Jar/Jar%20icon%20192.png", "/Jar/Jar%20icon%20512.png"];
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(SHELL.map((u) => c.add(u).catch(() => null)));
    try {
      const cssUrl = "https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@500;700;800;900&display=swap";
      const res = await fetch(cssUrl);
      if (res.ok) {
        const fc = await caches.open(FONT_CACHE);
        const text = await res.clone().text();
        await fc.put(cssUrl, res);
        const urls = [...text.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]);
        await Promise.all(urls.map((u) => fc.add(u).catch(() => null)));
      }
    } catch (err) {}
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.map((k) => (k === CACHE || k === FONT_CACHE) ? null : caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const isFont = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (isFont) {
    e.respondWith(caches.open(FONT_CACHE).then(async (c) => {
      const hit = await c.match(e.request, { ignoreSearch: false });
      if (hit) return hit;
      try {
        const res = await fetch(e.request);
        if (res.ok || res.type === "opaque") c.put(e.request, res.clone());
        return res;
      } catch (err) {
        return new Response("", { status: 200, headers: { "Content-Type": "text/css" } });
      }
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put("/Jar/index.html", copy));
      return res;
    }).catch(async () => (await caches.match("/Jar/index.html")) || (await caches.match("/Jar/"))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => {
    const network = fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => hit);
    return hit || network;
  }));
});

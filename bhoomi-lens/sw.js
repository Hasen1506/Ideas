/* Offline support and the Android share target.
 *
 * The shell is refreshed from the network first, so a new release shows on the
 * next open. Data and photos never change under one release, so they are served
 * from the phone once seen. VERSION is replaced at deploy time. */
const VERSION = "dev";
const SHELL = "bhoomi-shell-" + VERSION, DATA = "bhoomi-data-" + VERSION;
const CORE = ["./", "index.html", "app/app.css", "app/main.js", "app/lib/util.js", "app/lib/data.js", "app/lib/sound.js", "app/lib/quote.js",
  "app/views/parts.js", "app/views/next.js", "app/views/place.js", "app/views/quote.js", "app/views/table.js", "app/views/saved.js", "app/views/promises.js", "app/views/replay.js", "app/views/tested.js", "app/views/fresh.js", "app/views/map.js", "app/lib/case.js", "app/lib/decide.js", "app/lib/lang.js", "app/lib/watch.js", "app/lib/spots.js", "app/lib/share.js", "app/lib/basemap.js", "app/views/visit.js", "app/views/report.js", "app/map.css", "app/quote.css",
  "app/fonts/anek-latin.woff2", "app/fonts/anek-latin-ext.woff2", "app/icon.svg", "data/next/places.json", "data/next/projects.json", "data/next/ground.json",
  "data/next/fresh.json", "data/next/tested.json", "data/next/news.json", "data/next/units.json"];
/* Bigger files follow once the app is open, so the first visit stays light. */
const LATER = ["data/next/base/over.json", "data/next/replay.json", "data/next/towns.json", "data/next/land.json", "data/next/cells.json", "data/streets/index.json", "vendor/maplibre/maplibre-gl.mjs", "vendor/maplibre/maplibre-gl-worker.mjs", "vendor/maplibre/maplibre-gl.css"];
const KEEP = 400; // photos and street files held at once

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith("bhoomi-") && n !== SHELL && n !== DATA).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
  caches.open(DATA).then((c) => LATER.reduce((p, f) => p.then(() => c.add(f)).catch(() => {}), Promise.resolve()));
});

async function shared(request) {
  const form = await request.formData().catch(() => null);
  const text = form ? ["title", "text", "url"].map((k) => form.get(k)).filter((v) => typeof v === "string" && v).join(" ").slice(0, 2000) : "";
  const c = await caches.open(SHELL);
  await c.put("shared-message", new Response(text));
  return Response.redirect(new URL("./#quote-shared", self.registration.scope).href, 303);
}
async function first(request) { // phone first
  const c = await caches.open(DATA), hit = (await c.match(request)) || (await caches.match(request));
  if (hit) return hit;
  const r = await fetch(request);
  if (r.ok) {
    const copy = r.clone(); // kept aside, so a slow save never holds back the screen
    c.put(request, copy).then(() => c.keys()).then((keys) => keys.length > KEEP && c.delete(keys[0])).catch(() => {});
  }
  return r;
}
async function fresh(request) { // network first
  try {
    const r = await fetch(request);
    if (r.ok) (await caches.open(SHELL)).put(request, r.clone());
    return r;
  } catch (err) {
    const hit = (await caches.match(request)) || (request.mode === "navigate" && (await caches.match("index.html")));
    if (hit) return hit;
    throw err;
  }
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  const path = u.pathname.slice(scope.pathname.length);
  if (e.request.method === "POST" && path === "share") { e.respondWith(shared(e.request)); return; }
  if (e.request.method !== "GET") return;
  if (/^(data\/(next|streets)|vendor|app\/fonts)\//.test(path)) e.respondWith(first(e.request));
  else if (/^(app\/|index\.html$|$)/.test(path)) e.respondWith(fresh(e.request));
});

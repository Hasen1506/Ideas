/* The map with every outside host blocked: roads and names must draw from the
 * app's own files, and every control must work on a small phone. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = http.createServer(async (req, res) => {
  const name = decodeURIComponent(new URL(req.url, "http://x").pathname), file = path.resolve(root, "." + (name === "/" ? "/index.html" : name));
  try {
    if (!file.startsWith(root + path.sep)) throw 0;
    const body = await fs.readFile(file);
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const absent = await fs.access(path.join(root, "app/lib/decide.js")).then(() => false, () => true); // the verdicts are optional
const errors = [], missing = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, permissions: ["geolocation"], geolocation: { latitude: 25.61, longitude: 85.14 } });
  await ctx.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() === 404) missing.push(r.url()); });
  const still = () => page.waitForFunction(() => { const m = document.querySelector("#map")?.map; return m && m.loaded() && !m.isMoving(); }, null, { timeout: 40000 })
    .then(() => page.evaluate(() => new Promise((r) => { const { map } = document.querySelector("#map"); map.once("idle", r); map.triggerRepaint(); })));
  const go = async (at, zoom) => { await page.evaluate(([at, zoom]) => document.querySelector("#map").map.jumpTo({ center: at, zoom }), [at, zoom]); await page.waitForTimeout(300); await still(); };
  const drawn = (...layers) => page.evaluate((layers) => document.querySelector("#map").map.queryRenderedFeatures({ layers }).map((f) => f.properties.n || f.properties.c), layers);
  const where = () => page.evaluate(() => { const m = document.querySelector("#map").map, c = m.getCenter(); return [c.lng, c.lat, m.getZoom()]; });

  await page.goto(url + "#map"); await still();
  assert.ok((await drawn("cities")).includes("Delhi"), "city names on the first view");
  await go([80.2, 13.05], 10);
  for (const c of [0, 1, 2, 3, 4]) assert.ok((await drawn(`base-road${c}`)).length, `road class ${c} at Chennai`);
  assert.ok((await drawn("big")).includes("Chennai")); assert.ok((await drawn("small")).length > 5, "suburb names");
  assert.ok((await drawn("cells")).length > 20);
  assert.match(await page.locator("#dates").innerText(), /Roofs: to 2023.*Streets: Dec 2026/);
  await go([77.83, 12.73], 13);
  assert.ok((await drawn("stop")).length, "a station at Hosur"); assert.match(await page.locator("#streets").innerText(), /^Streets: Dec 2026/);

  await go([80, 20], 4);
  const LAYERS = { cells: ["cells"], rank: ["rank", "rankn", "rankz"], proj: ["projl", "projp"], ind: ["ind"], sites: ["sites"] };
  for (const [k, ids] of Object.entries(LAYERS)) for (let i = 0; i < 2; i++) {
    const b = page.locator(`[data-l="${k}"]`), was = await b.getAttribute("aria-pressed");
    await b.click(); await page.waitForFunction(([k, was]) => document.querySelector(`[data-l="${k}"]`).getAttribute("aria-pressed") !== was, [k, was]);
    await page.waitForTimeout(300); await still();
    const on = was !== "true", there = await page.evaluate((ids) => { const m = document.querySelector("#map").map; return ids.filter((l) => m.getLayer(l) && m.getLayoutProperty(l, "visibility") !== "none"); }, ids);
    assert.equal(there.length, on ? ids.length : 0, `${k} ${on ? "on" : "off"}`);
    if (on) assert.ok((await page.evaluate((ids) => document.querySelector("#map").map.queryRenderedFeatures({ layers: ids }).length, ids)) > 0, `${k} draws`);
  }

  await page.locator("#town").fill("hosur"); await page.locator("#townHits button").first().click(); await still();
  let [x, y, z] = await where();
  assert.ok(Math.hypot(x - 77.83, y - 12.73) < 0.05 && z > 10, "search moves the map");
  await page.locator("#here").click(); await page.waitForTimeout(400); await still(); [x, y] = await where();
  assert.ok(Math.hypot(x - 85.14, y - 25.61) < 0.02, "my location moves the map");

  const place = await page.evaluate(async () => (await (await fetch("data/next/places.json")).json()).places.find((p) => p.r.most === 1));
  await go([place.x, place.y], 10); await page.touchscreen.tap(160, 288);
  assert.equal(await page.locator("#card h3").innerText(), place.n); await page.locator("#card .shut").click();
  const bad = await page.evaluate(() => [...document.querySelectorAll(".view-map button, .view-map input")].filter((b) => { const r = b.getBoundingClientRect(); return r.width && !b.closest(".maplibregl-ctrl-attrib") && (r.height < 43.5 || r.width < 43.5); }).map((b) => b.outerHTML.slice(0, 80)));
  assert.deepEqual(bad, [], "every target is at least 44 px");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), "the page fits the phone");

  await page.evaluate(() => localStorage.setItem("bhoomi.brief", JSON.stringify({ near: { n: "Madurai", x: 78.12, y: 9.92 } })));
  await page.reload(); await still(); [x, y, z] = await where();
  assert.ok(z > 7 && await page.evaluate(() => document.querySelector("#map").map.getBounds().contains([78.12, 9.92])), "opens with the home town in view");
  assert.deepEqual(errors, []); assert.deepEqual(missing.filter((m) => !/favicon/.test(m) && !(absent && /decide\.js/.test(m))), []);
  console.log("Map checks passed");
} finally { await browser.close(); server.close(); }

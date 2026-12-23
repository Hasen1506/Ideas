/* The new app on a small phone, with every outside host blocked: each screen
 * must open, fit the width, and let a buyer get from a place to an answer. */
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
const errors = [], missing = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() === 404) missing.push(r.url()); });
  const open = async (hash) => { await page.goto(url + hash); await page.locator("#app .view h1").first().waitFor({ state: "attached", timeout: 15000 }); };
  const fits = async (name) => {
    const bad = await page.evaluate(() => {
      const w = document.documentElement.clientWidth, out = document.documentElement.scrollWidth > w ? ["page is wider than the phone"] : [];
      for (const b of document.querySelectorAll("button, select, input:not([type=range]):not([type=checkbox]), nav a, a.btn, a.go2, summary")) {
        const r = b.getBoundingClientRect(); if (r.width && r.height && r.height < 43.5 && !b.closest(".maplibregl-map")) out.push(`${b.tagName} "${b.textContent.trim().slice(0, 30)}" is ${Math.round(r.height)} px tall`);
      }
      return out;
    });
    assert.deepEqual(bad, [], name);
  };
  for (const h of ["", "#promises", "#replay", "#quote", "#saved", "#tested", "#fresh"]) { await open(h); await fits(h || "next"); }

  await open("#next");
  await page.locator("#near").fill("hosur"); await page.locator("#hits button").first().click();
  assert.match(await page.locator("#self").innerText(), /Hosur itself/); assert.match(await page.locator("#lensNote").innerText(), /km of Hosur/);
  await page.locator(".place").first().click();
  await page.locator(".view-place h1").waitFor(); await fits("place");
  await page.locator("#save").click();
  await page.goto(url + "#saved"); await page.locator(".compare").waitFor(); await fits("saved with a place");

  await open("#quote");
  await page.locator("#price").fill("45 lakh"); await page.locator("#area").fill("1200 sqft"); await page.locator("#place").fill("ஓசூர்");
  await page.locator("#placeHits button").first().click(); await page.locator("#check").click(); await page.locator("#result h2").waitFor();
  await page.locator(".paste summary").click(); await page.locator("#msg").fill("DTCP plot at Guduvanchery 1200 sqft 45 lakhs"); await page.locator("#readMsg").click();
  assert.equal(await page.locator("#result").count(), 0, "a pasted message must not be judged against the last village");
  assert.match(await page.locator("#found").innerText(), /Found the price, plot size and place/);
  await page.locator("#placeHits button").first().click(); await page.locator("#check").click();
  await page.locator("#result h2").waitFor(); await fits("quote answer");
  await page.locator("#price").fill("90 lakh"); assert.equal(await page.locator("#result").count(), 0, "an edited quote must drop the old verdict");
  await page.locator("#check").click(); await page.locator("#result h2").waitFor();
  assert.match(await page.locator("#result h2").innerText(), /times the official rate/);
  assert.match(await page.locator("#answer").innerText(), /Nobody can show you the fair price yet/);
  await page.locator("#table").click(); await page.locator(".theirs p").first().waitFor();
  for (let i = 0; i < 6; i++) await page.locator('[data-m="later"]').click();
  assert.match(await page.locator("dialog h2").innerText(), /6 of 6 still open/);

  await open("#replay");
  for (let i = 0; i < 8; i++) { await page.locator('.four [data-i="0"]').click(); await page.locator("#on").click(); }
  assert.match(await page.locator("h1").innerText(), /The ranking got \d/);

  await open("#map"); await page.locator("#map canvas").waitFor({ timeout: 20000 });
  assert.match(await page.locator("#dates").innerText(), /June 2023/);
  for (const l of ["proj", "ind", "sites"]) { // each layer turns on, and none of them throws
    const b = page.locator(`[data-l="${l}"]`); await b.click(); await page.waitForTimeout(400); assert.equal(await b.getAttribute("aria-pressed"), "true", l);
  }
  assert.ok(await page.locator("#pkey").isVisible(), "the project colours are explained");
  await page.goto(url + "#pt=13.08,80.26"); await page.waitForURL(/atlas\.html#pt=/, { timeout: 15000 });
  assert.deepEqual(errors, []); assert.deepEqual(missing.filter((m) => !/favicon/.test(m)), []);
  console.log("New app browser checks passed");
} finally { await browser.close(); server.close(); }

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

  await open("#next"); // three questions, a short list, and an answer for one place
  await page.locator("#show").click(); assert.match(await page.locator("#need").innerText(), /how much you have/);
  await page.locator('[data-sum="2500000"]').click(); await page.locator('[data-use="home"]').click();
  await page.locator("#near").fill("jaipur"); await page.locator("#hits button").first().click(); await fits("questions");
  await page.locator("#show").click(); await page.locator(".picks .pick").first().waitFor(); await fits("short list");
  assert.match(await page.locator(".briefbar").innerText(), /25 lakh/); assert.match(await page.locator(".pick").first().innerText(), /km from Jaipur|At Jaipur/);
  await page.locator(".pick").first().click(); await page.locator(".view-place h1").waitFor(); await fits("place");
  assert.equal(await page.locator(".rules li").count(), 7);
  for (const f of await page.locator(".fold > summary").all()) await f.click(); await fits("place, all open");
  const limit = await page.locator("#verdict").innerText(); await page.locator('[data-plot="600"]').click(); assert.notEqual(await page.locator("#verdict").innerText(), limit, "a smaller plot raises the limit");
  await page.locator('[data-lang="hi"]').click(); assert.match(await page.locator("#verdict").innerText(), /जाकर देखें|अभी रुकें|छोड़ दें/); await page.locator('[data-lang="en"]').click();
  await page.locator("#save").click(); const id = (await page.evaluate(() => location.hash)).slice(7);
  await open("#visit-" + id); await fits("visit"); await page.locator("#v0").check(); assert.match(await page.locator("#prog").innerText(), /^1 of/);
  await page.locator("#px").fill("45 lakh for 1200"); await page.locator("#hear button").first().click(); assert.match(await page.locator("#heardList").innerText(), /3,750/);
  await open("#report-" + id); await fits("report"); assert.match(await page.locator(".report").innerText(), /3,750/); await page.locator("#pic").click(); await page.locator("#shot img").waitFor();
  await page.evaluate((q) => { localStorage.setItem("bhoomi.places", JSON.stringify([q, "bhamboli-pune"])); localStorage.setItem("bhoomi.looked", JSON.stringify({ prev: null, cur: "2026-01-01" })); }, id);
  await open("#saved"); await page.locator(".vs").waitFor(); await fits("saved and compared"); assert.match(await page.locator("#app").innerText(), /new since you last looked|Nothing new/);

  await open("#quote");
  await page.locator("#price").fill("45 lakh"); await page.locator("#area").fill("1200 sqft"); await page.locator("#place").fill("ஓசூர்");
  await page.locator("#placeHits button").first().click(); await page.locator("#check").click(); await page.locator("#result h2").waitFor();
  await page.locator("#msg").fill("DTCP plot at Guduvanchery 1200 sqft 45 lakhs");
  await page.locator(".sum", { hasText: "Guduvanchery" }).waitFor();
  assert.match(await page.locator("#found").innerText(), /Read: ₹45 lakh and 1200 sq ft/);
  await fits("quote answer");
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
  assert.match(await page.locator("#dates").innerText(), /Roofs: to 2023/);
  for (const l of ["proj", "ind", "sites"]) { // each layer turns on, and none of them throws
    const b = page.locator(`[data-l="${l}"]`); await b.click(); await page.waitForTimeout(400); assert.equal(await b.getAttribute("aria-pressed"), "true", l);
  }
  assert.ok(await page.locator("#pkey").isVisible(), "the project colours are explained");
  await page.goto(url + "#pt=13.08,80.26"); await page.waitForURL(/atlas\.html#pt=/, { timeout: 15000 });
  assert.deepEqual(errors, []); assert.deepEqual(missing.filter((m) => !/favicon/.test(m)), []);
  console.log("New app browser checks passed");
} finally { await browser.close(); server.close(); }

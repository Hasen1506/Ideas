/* Two buyers at the quote screen on a 360 by 720 phone: Meena beside a broker
 * near Chennai, Imran in Patna. Every outside host is blocked. */
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
let hold = null; // set to a promise to keep the village list from finishing
const server = http.createServer(async (req, res) => {
  const name = decodeURIComponent(new URL(req.url, "http://x").pathname), file = path.resolve(root, "." + (name === "/" ? "/index.html" : name));
  try {
    if (!file.startsWith(root + path.sep)) throw 0;
    const body = await fs.readFile(file);
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    if (hold && name.endsWith("streets/index.json")) { res.write(body.subarray(0, 150000)); await hold; res.end(body.subarray(150000)); } else res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ["--no-sandbox"] });
const errors = [];
const MEENA = "Hi mam plot 1200 sqft guduvanchery near bus stand 62 lakhs final. CMDA approved. 2 parties ready, token today.";
try {
  const start = async (width = 360) => {
    const ctx = await browser.newContext({ viewport: { width, height: 720 }, isMobile: true, hasTouch: true });
    await ctx.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());
    const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url + "#quote"); await page.locator("#msg").waitFor();
    return page;
  };
  const text = (page, s) => page.locator(s).innerText();
  const fits = async (page, name) => assert.deepEqual(await page.evaluate(() => {
    const w = document.documentElement.clientWidth, out = document.documentElement.scrollWidth > w ? ["page is wider than the phone"] : [];
    for (const b of document.querySelectorAll("#app button, #app select, #app input, #app textarea, #app a.btn")) { const r = b.getBoundingClientRect(); if (r.width && (r.height < 43.5 || r.right > w + 1)) out.push(`${b.tagName} "${b.textContent.trim().slice(0, 30)}" ${Math.round(r.height)} px tall, right edge ${Math.round(r.right)}`); }
    for (const p of document.querySelectorAll("#answer p, #answer li, #answer dd, #answer label")) if (p.getBoundingClientRect().width && parseFloat(getComputedStyle(p).fontSize) < 15) out.push(`small text: ${p.textContent.slice(0, 30)}`);
    return out;
  }), [], name);

  // Meena, while only the first part of the village list has arrived
  let release; hold = new Promise((r) => { release = r; });
  let page = await start();
  assert.ok((await page.locator("#msg").boundingBox()).y < 200, "pasting is the first thing on the screen");
  await page.locator("#msg").fill(MEENA);
  assert.match(await text(page, ".sayit"), /No token today\. Show me two sale deeds from this road\./); assert.match(await text(page, ".figure"), /₹5,167[\s\S]*₹22\.51 lakh a cent/);
  await page.locator("#result h2").waitFor();
  assert.match(await text(page, "#result h2"), /3\.4 times the official rate/); assert.match(await text(page, ".sum"), /Guduvanchery, Chengalpattu/); assert.match(await text(page, "#compare"), /Still checking/);
  release(); hold = null;
  await page.locator('[data-act="others"]').waitFor();
  assert.match(await text(page, "#compare"), /It means[\s\S]*It does not mean[\s\S]*a gap that is common among sellers, on the smaller side/);
  assert.ok((await page.locator("#result").boundingBox()).y < 90, "the answer is what she is looking at");
  assert.match(await text(page, "#replies"), /Token today[\s\S]*Other buyers waiting[\s\S]*Final price[\s\S]*CMDA approved[\s\S]*approval number/);
  assert.match(await text(page, "#detail"), /124 of 124[\s\S]*from ₹1,000 to ₹3,200[\s\S]*126 streets are on record here\. 2 are left out/); assert.match(await page.locator("#detail svg").textContent(), /124 official street rates/);
  await fits(page, "Meena's answer");
  await page.locator("#newPrice").fill("58"); await page.locator("#changed button").click();
  assert.match(await text(page, "#moved"), /₹4 lakh less, down 6\.5%[\s\S]*₹58 lakh[\s\S]*₹5,167[\s\S]*₹4,833[\s\S]*did not move/);
  await page.locator("#newPrice").fill("40 lakh"); await page.locator("#changed button").click();
  assert.match(await text(page, "#moved"), /It moved in the range[\s\S]*first price was ₹62 lakh/);
  await page.locator('[data-act="others"]').click(); await page.locator(".pickone").nth(1).click(); await page.locator("#result h2").waitFor();
  assert.match(await text(page, ".sum"), /Tiruvallur/);

  // Imran
  page = await start();
  await page.locator("#msg").fill("2 katha plot near Danapur, Patna. 18 lakh final"); await page.locator(".unitask").waitFor();
  assert.match(await text(page, ".sum"), /Danapur, Patna, Bihar/); assert.match(await text(page, ".figure"), /₹661[\s\S]*₹9 lakh a katha/);
  assert.match(await text(page, ".unitask"), /In Patna one katha is often 1,361 sq ft\. Ask the seller which size they use/);
  assert.match(await text(page, "#compare"), /Minimum Value Register/); assert.match(await page.locator("#compare a.btn").getAttribute("href"), /^https:\/\/bhumijankari\.bihar\.gov\.in\//);
  await fits(page, "Imran's answer");
  await page.locator('[data-act="size"]').nth(1).click(); assert.match(await text(page, ".figure"), /₹517/);
  await page.locator("#other").fill("200"); await page.locator("#rateForm button").click(); assert.match(await text(page, "#result h2"), /2\.6 times the official rate/);
  await page.locator("#table").click(); assert.match(await page.locator(".theirs p").first().innerText(), /₹200 a sq ft/); await page.locator("#shut").click();
  await page.locator("#keep").click(); assert.match(await text(page, "#kept"), /Saved/);

  // A slip, a shared name, a state to choose, and a screen 320 px wide
  page = await start(320);
  await page.locator("#msg").fill("18 lakh for 2 sqft in Patna"); assert.match(await text(page, ".top"), /₹9,00,000 a sq ft looks wrong/);
  await page.locator(".pickone").first().waitFor(); await fits(page, "a slip"); await page.locator(".pickone", { hasText: "2 katha" }).click(); assert.match(await text(page, ".figure"), /₹661/);
  await page.locator("#msg").fill(""); await page.locator("#msg").fill("Nallur 1200 sqft 12 lakh"); await page.locator("#compare .pickone").nth(1).waitFor();
  assert.match(await text(page, "#compare"), /Which one is it\?/); await fits(page, "a shared name"); await page.locator("#compare .pickone").first().click(); await page.locator("#result h2").waitFor(); await fits(page, "at 320 px");
  await page.locator("#msg").fill(""); await page.locator("#msg").fill("5 marla plot 35 lakh final"); await page.locator("#askState").selectOption("Punjab"); assert.match(await text(page, ".figure"), /₹2,571/); await fits(page, "a state to choose");
  assert.deepEqual(errors, []);
  console.log("Quote screen browser checks passed");
} finally { await browser.close(); server.close(); }

/* Checks for the new app: the arithmetic, the search, and that every number on
 * screen still agrees with the raw files it was built from. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { money, perSqft, fees, rank, verdict, parseMessage, ASKED, AREA } from "../app/lib/quote.js";
import { askedRange } from "../scripts/asked_range.mjs";
import { queryKeys, score, sound } from "../app/lib/sound.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const places = read("data/next/places.json"), projects = read("data/next/projects.json"), ground = read("data/next/ground.json");

test("prices are read the way brokers write them", () => {
  assert.equal(money("45 lakh"), 45e5); assert.equal(money("45L"), 45e5); assert.equal(money("1.2 cr"), 1.2e7);
  assert.equal(money("₹4,200"), 4200); assert.equal(money(""), null); assert.equal(money("call me"), null);
  assert.equal(perSqft(45e5, "total", 1200), 3750);
  assert.ok(Math.abs(perSqft(5e5, "cent") - 5e5 / 435.6) < 1e-9);
  assert.equal(perSqft(100, "total", 0), null);
  assert.equal(AREA.ground, 2400);
});
test("fees are charged on the higher of price and official value", () => {
  const a = fees(45e5, 30e5), b = fees(20e5, 30e5);
  assert.equal(a.on, 45e5); assert.equal(a.onOfficial, false); assert.ok(Math.abs(a.total - 4.95e5) < 1e-6);
  assert.equal(b.on, 30e5); assert.equal(b.onOfficial, true);
});
test("the verdict never calls a price fair", () => {
  assert.equal(verdict(900, 1000).code, "below"); assert.equal(verdict(1000, 1000).code, "at");
  assert.equal(verdict(2000, 1000).asked, "low"); assert.equal(verdict(5000, 1000).asked, "mid"); assert.equal(verdict(9000, 1000).asked, "high");
  assert.equal(verdict(5000, 0).code, "no-rate"); assert.deepEqual(rank([1, 2, 3], 2), { below: 1, of: 3 });
});
test("a pasted broker message fills price, size and place", () => {
  const m = parseMessage("DTCP plots at Guduvanchery, 1200 sqft, 45 lakhs only. Call now");
  assert.equal(m.price, 45e5); assert.equal(m.area, 1200); assert.equal(m.unit, "total"); assert.match(m.place, /^Guduvanchery/);
  const n = parseMessage("30x40 plot near Hosur Rs 2,800 per sqft");
  assert.equal(n.area, 1200); assert.equal(n.unit, "sqft"); assert.equal(n.price, 2800);
});
test("Tamil and English spellings of a place meet", () => {
  for (const [a, b] of [["Sithalapakkam", "சித்தாலப்பாக்கம்"], ["Hosur", "ஓசூர்"], ["Guduvanchery", "கூடுவாஞ்சேரி"], ["Tambaram", "தாம்பரம்"], ["Oragadam", "ஒரகடம்"], ["Madurai", "மதுரை"]])
    assert.ok(score(queryKeys(a), sound(b)) > 0.4, `${a} should find ${b}: ${sound(a)} / ${sound(b)}`);
  assert.equal(score(queryKeys("Tambaram"), sound("மதுரை")), 0);
});
test("street files hold exactly the official registers", () => {
  if (!fs.existsSync(path.join(ROOT, "data/streets/manifest.json"))) execFileSync("node", [path.join(ROOT, "scripts/build_streets.mjs")]);
  const m = read("data/streets/manifest.json"), idx = read("data/streets/index.json");
  assert.equal(idx.villages.length, m.total.villages);
  let n = 0, res = 0;
  const seen = new Map(idx.villages.map((v) => [`${v[0]}|${v[1]}`, v]));
  for (const sro of Object.keys(m.files)) {
    const { villages } = read(`data/streets/${sro}.json`);
    for (const [id, rows] of Object.entries(villages)) {
      n += rows.length;
      for (const r of rows) { assert.ok(r[1] > 0, `${sro} ${id} has a street with no rate`); if (r[2] === "R") res++; }
      assert.ok(seen.has(`${sro}|${id}`), `${sro}|${id} is missing from the index`);
    }
  }
  assert.equal(n, m.total.streets); assert.equal(res, m.total.residential);
  assert.ok(m.total.residential > 200000);
});
test("the asking price range on screen is what the raw rows say", () => assert.deepEqual(askedRange(), ASKED));
test("every ranked place has its photos, detail file and a full year series", () => {
  const ids = new Set();
  assert.ok(places.places.length > 200);
  for (const p of places.places) {
    assert.ok(!ids.has(p.id), `${p.id} appears twice`); ids.add(p.id);
    assert.equal(p.b.length, places.years.length);
    p.b.forEach((v, i) => assert.ok(!i || v >= p.b[i - 1], `${p.id} loses roofs`));
    assert.ok(p.p >= 0 && p.p <= 1 && p.x > 68 && p.x < 98 && p.y > 6 && p.y < 38);
    for (const f of [p.img.a, p.img.b, `data/next/p/${p.id}.json`]) assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is missing`);
    assert.ok(p.img.da < "2019" && p.img.db >= "2026", `${p.id} photo dates`);
  }
  const by = [...places.places].sort((a, b) => a.r.most - b.r.most);
  by.forEach((p, i) => assert.ok(!i || p.g <= by[i - 1].g, "the ranking is new roofs since 2020, largest first"));
});
test("projects carry a state on the ground, a date and a source", () => {
  assert.equal(projects.length, 186);
  for (const p of projects) {
    assert.ok(["open", "part", "build", "paper", "stuck", "dropped"].includes(p.s));
    assert.match(p.asof, /^2026-\d\d-\d\d$/); assert.match(p.u, /^https?:\/\//); assert.ok(p.line.length); assert.ok(ground[p.id].st.length);
  }
  const g = Object.values(ground).filter((x) => x.near != null), beat = (ss) => projects.filter((p) => ss.includes(p.s) && ground[p.id].near > ground[p.id].ring).length;
  assert.equal(g.length, 51); assert.equal(beat(["open", "part"]), 22); assert.equal(beat(["build"]), 6); assert.equal(beat(["paper", "stuck", "dropped"]), 3); // quoted on the Promises screen
});
test("replay rounds have one clear winner and all their photos", () => {
  const { rounds } = read("data/next/replay.json");
  assert.equal(rounds.length, 8);
  for (const r of rounds) {
    const add = r.o.map((o) => o.y[2] - o.y[1]).sort((a, b) => b - a);
    assert.ok(add[0] >= 80 && add[0] >= 1.7 * Math.max(add[1], 1), `${r.state}: ${add}`);
    for (const o of r.o) for (const f of [o.a, o.b]) if (f) assert.ok(fs.existsSync(path.join(ROOT, f)));
  }
});
test("nothing private or promised reaches the public files", () => {
  const all = fs.readdirSync(path.join(ROOT, "app/views")).map((f) => fs.readFileSync(path.join(ROOT, "app/views", f), "utf8")).join("\n");
  assert.doesNotMatch(all, /guaranteed|assured return|will rise|buy now|best investment/i);
  assert.doesNotMatch(all, /\/api\//, "the app must work without a server");
});

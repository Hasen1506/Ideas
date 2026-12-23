/* Checks for the new app: the arithmetic, the search, and that every number on
 * screen still agrees with the raw files it was built from. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { money, perSqft, fees, rank, verdict, parseMessage, plotSize, ASKED, AREA } from "../app/lib/quote.js";
import { caseOf } from "../app/lib/case.js";
import { km } from "../app/lib/util.js";
import { askedRange } from "../scripts/asked_range.mjs";
import { queryKeys, score, sound } from "../app/lib/sound.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const places = read("data/next/places.json"), projects = read("data/next/projects.json"), ground = read("data/next/ground.json");

test("prices are read the way brokers write them", () => {
  assert.equal(money("45 lakh"), 45e5); assert.equal(money("45L"), 45e5); assert.equal(money("1.2 cr"), 1.2e7);
  assert.equal(money("₹4,200"), 4200); assert.equal(money("1 crore 20 lakh"), 1.2e7); assert.equal(money(".5 cr"), 5e6); assert.equal(money("45 lkh"), 45e5); assert.equal(money("45 லட்சம்"), 45e5); assert.equal(money("45 to 50 lakhs"), 45e5);
  for (const bad of ["", "call me", "-5 lakh", "0", "12 xyz"]) assert.equal(money(bad), null, bad); // half a price is worse than none
  assert.deepEqual(plotSize("1200 sqft"), { size: 1200, unit: "sqft" }); assert.deepEqual(plotSize("30x40"), { size: 1200, unit: "sqft" }); assert.equal(plotSize("big"), null);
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
  const c = parseMessage("3 cents plot Coimbatore Saravanampatti price 12 lakh/cent");
  assert.equal(c.unit, "cent"); assert.equal(c.areaUnit, "cent"); assert.equal(c.place, "Coimbatore Saravanampatti");
  assert.equal(parseMessage("2 acres land near Hosur 45 lakhs per acre").unit, "acre");
  assert.deepEqual(parseMessage("600 to 2400 sqft plots in Oragadam @ 3750").sizes, [600, 2400]);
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
  for (const lens of ["most", "start"]) {
    const by = places.places.filter((p) => p.r[lens]).sort((a, b) => a.r[lens] - b.r[lens]);
    assert.ok(by.length >= 50); if (lens === "most") by.forEach((p, i) => assert.ok(!i || p.o <= by[i - 1].o, "strongest tested odds first"));
  }
});
test("the six answers match the evidence, and four of them alone set the odds", () => {
  const near = (p) => projects.map((q) => ({ q, d: Math.min(...q.line.map((c) => km([p.x, p.y], c)), 9999) })).filter((o) => o.d <= 15).sort((a, b) => a.d - b.d);
  let unknown = 0;
  for (const p of places.places) {
    const x = read(`data/next/p/${p.id}.json`), c = caseOf(p, x, near(p), places.years);
    assert.equal(c.q.length, 6); assert.equal(c.against, p.no, `${p.id} list and page disagree`);
    assert.equal(x.case.four.length, 4); assert.ok(Math.abs(x.case.g2 - p.g) <= 1);
    if (!x.rates) { assert.equal(c.q[2].state, "unknown", `${p.id} has no rate, so its price must read as not known`); unknown++; }
    for (const q of c.q) assert.doesNotMatch(q.head + q.text, /undefined|NaN|null/, p.id);
    for (const s of [...c.clash, c.against, ...c.change]) assert.doesNotMatch(s, /undefined|NaN|null/, p.id);
  }
  assert.ok(unknown > 200);
});
test("projects carry a state on the ground, a date and a source", () => {
  assert.equal(projects.length, 186);
  for (const p of projects) {
    assert.ok(["open", "part", "build", "paper", "stuck", "dropped"].includes(p.s));
    assert.match(p.asof, /^2026-\d\d-\d\d$/); assert.match(p.u, /^https?:\/\//); assert.ok(p.line.length); assert.ok(ground[p.id].st.length);
  }
  const g = Object.values(ground).filter((x) => x.near != null), beat = (ss) => projects.filter((p) => ss.includes(p.s) && ground[p.id].near > ground[p.id].ring).length;
  assert.equal(g.length, 51); assert.equal(beat(["open", "part"]), 23); assert.equal(beat(["build"]), 6); assert.equal(beat(["paper", "stuck", "dropped"]), 3); // quoted on the Promises screen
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

test("registered sales: bad rows are refused, few rows give no answer, a forecast needs years of them", async () => {
  const { badRow, summarise, canForecast } = await import("../app/lib/sales.js");
  const { caseOf } = await import("../app/lib/case.js");
  const row = (o) => ({ d: "2026-09-01", v: "alandur-1", a: 1200, r: 4800000, k: "house", s: "test", ...o });
  assert.equal(badRow(row()), "");
  assert.equal(badRow(row({ a: 0 })), "area");
  assert.equal(badRow(row({ d: "2026-13-40" })), "date");
  assert.equal(summarise([row(), row()], "house", "2026-12-23").ok, false);
  const five = [3, 4, 5, 6, 20].map((n) => row({ r: n * 1200000 }));
  const s = summarise(five, "house", "2026-12-23");
  assert.equal(s.mid, 5000);
  assert.equal(canForecast(five, "house"), false);
  const many = Array.from({ length: 8 }, (_, q) => Array.from({ length: 30 }, () => row({ d: `${2025 + (q >> 2)}-${String((q % 4) * 3 + 1).padStart(2, "0")}-10` }))).flat();
  assert.equal(canForecast(many, "house"), true);
  const D = JSON.parse(fs.readFileSync(new URL("../data/next/places.json", import.meta.url))), p = D.places[0];
  const x = JSON.parse(fs.readFileSync(new URL(`../data/next/p/${p.id}.json`, import.meta.url)));
  assert.match(caseOf(p, { ...x, sales: s }, [], D.years).q.find((q) => q.id === "price").head, /5 registered sales/);
});

test("every place carries mapped industry, access and a checked register entry", () => {
  const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/next/${f}`, import.meta.url)));
  const D = read("places.json"), R = read("rera.json");
  for (const p of D.places) {
    const m = read(`p/${p.id}.json`).map;
    assert.ok(m && m.ind.n >= 0 && m.hw >= 0 && m.stn.length === 3, p.id);
  }
  // the housing ministry prints these totals under its own table
  const sum = Object.values(R.states).reduce((a, s) => a + s.b, 0);
  assert.equal(sum, 152793 - 3); // less Andaman and Nicobar, which has no ranked place
});

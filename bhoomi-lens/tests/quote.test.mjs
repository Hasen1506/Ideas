/* The quote check: reading a message, finding the place, local units, and what
 * it says back. Every example message here is made up. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseMessage, plotSize, unitSize, perSqft, newPrice, odd, slips, position, pressure, sayLine, phrases, findState, villageIndex, officialRate, plain, ASKED, AREA, LOCAL, QUARTERS } from "../app/lib/quote.js";
import { spell } from "../app/lib/sound.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const units = read("data/next/units.json"), streets = read("data/streets/index.json");
const book = villageIndex((v) => [v.english, spell(v.name)].filter(Boolean));
for (const r of streets.villages) book.add({ id: r[1], name: r[2], english: r[3], district: streets.districts[r[4]], streets: r[5], key: r[12], officeName: streets.offices[r[0]] });
const find = (text) => { const st = findState(text, units); return { st, hit: book.match(text, st) }; };
const MEENA = "Hi mam plot 1200 sqft guduvanchery near bus stand 62 lakhs final. CMDA approved. 2 parties ready, token today.";
const IMRAN = "2 katha plot near Danapur, Patna. 18 lakh final";

test("Meena's message gives the village, not the bus stand", () => {
  const m = parseMessage(MEENA), { st, hit } = find(MEENA);
  assert.equal(m.price, 62e5); assert.equal(m.area, 1200); assert.equal(m.place, undefined);
  assert.equal(st.state, "Tamil Nadu"); assert.equal(hit.v.name, "கூடுவாஞ்சேரி"); assert.equal(hit.v.district, "Chengalpattu"); assert.ok(hit.clear);
  assert.ok(hit.others.some((v) => v.district === "Tiruvallur"), "the smaller one of the same name stays on offer");
  assert.ok(!phrases(MEENA).some((p) => /bus|stand|ready|token|part/i.test(p.name)));
});
test("a landmark or plain talk is never a place", () => {
  for (const t of ["plot near bus stand 45 lakhs", "1200 sqft near railway station, school and temple, clear title", "good morning sir corner site ready for registration loan available"]) assert.equal(find(t).hit, null, t);
});
test("names in many spellings reach the right village", () => {
  for (const [t, name, district] of [["Urapakkam 1500 sqft", /ஊரப்பாக்கம்/, "Chengalpattu"], ["Porur 1 ground CMDA", /போரூர்/, "Kancheepuram"], ["3 cents Coimbatore Saravanampatti", /சரவணம்பட்டி/, "Coimbatore"], ["Kolathur 1200 sqft 90L", /கொளத்தூர்/, "Chennai"], ["கூடுவாஞ்சேரி மனை 1200 சதுர அடி 62 லட்சம்", /கூடுவாஞ்சேரி/, "Chengalpattu"], ["perungudi 2400 sqft", /பெருங்குடி/, "Chennai"]]) {
    const { hit } = find(t); assert.ok(hit?.clear, t); assert.match(hit.v.name, name, t); assert.equal(hit.v.district, district, t);
  }
});
test("two places of one name are asked about, not guessed", () => {
  const { hit } = find("Nallur 1200 sqft 12 lakh"); assert.equal(hit.clear, false); assert.ok(hit.others.length >= 2);
  const a = find("Avadi 600 sqft 30 lakh").hit; assert.equal(a.v, null); assert.match(a.town, /avadi/i); assert.ok(a.others.length > 2);
  assert.ok(findState("Aurangabad 1200 sqft 20 lakh", units).options.length === 2);
});
test("the state is worked out from towns, districts, planning bodies and units", () => {
  for (const [t, state, district] of [[IMRAN, "Bihar", "Patna"], ["200 gaj plot sector 45 Gurgaon 1.2 crore", "Haryana", "Gurugram"], ["5 marla Kharar Mohali 35 lakh", "Punjab", "Sas Nagar"], ["1 bigha land Jaipur 60 lakh", "Rajasthan", "Jaipur"], ["hmda approved shadnagar 200 sq yards", "Telangana", "Ranga Reddy"], ["1 guntha hinjewadi pune 25 lakh", "Maharashtra", "Pune"]]) {
    const st = findState(t, units); assert.equal(st.state, state, t); assert.equal(st.district, district, t); assert.ok(st.outside && st.sure, t);
  }
  assert.deepEqual(findState("4 dismil plot 12 lakh", units), { state: "", outside: true, sure: true });
  for (const t of ["Hosur 1200 sqft", "Salem 5 cents", "Vellore Katpadi 24 lakhs"]) assert.equal(findState(t, units).state, "Tamil Nadu", t);
});
test("local units are read, and their size is never assumed in silence", () => {
  for (const [t, size, unit] of [["2 katha", 2, "katha"], ["1.5 kattha plot", 1.5, "katha"], ["3 cottah", 3, "katha"], ["4 dismil", 4, "decimal"], ["2 bigha", 2, "bigha"], ["200 gaj", 200, "gaj"], ["5 marla", 5, "marla"], ["1 kanal 5 marla", 1.25, "kanal"], ["2 katha 10 dhur", 2.5, "katha"], ["2 gunta", 2, "guntha"], ["36 ankanams", 36, "ankanam"], ["150 vaar", 150, "var"], ["1 hectare", 1, "hectare"], ["10 biswa", 10, "biswa"], ["2 कट्ठा", 2, "katha"]]) assert.deepEqual(plotSize(t), { size, unit }, t);
  const patna = unitSize("katha", "Bihar", "Patna", units);
  assert.equal(patna.ft, 1361.25); assert.equal(patna.sure, "usual"); assert.match(patna.src[0], /biharbhumi\.bihar\.gov\.in/); assert.ok(patna.alt.length);
  assert.equal(unitSize("katha", "West Bengal", "", units).ft, 720); assert.equal(unitSize("katha", "Bihar", "Muzaffarpur", units).ft, 1901.25);
  assert.equal(unitSize("bigha", "Madhya Pradesh", "", units).ft, null); assert.equal(unitSize("katha", "", "", units).sure, "ask");
  assert.ok(Math.abs(perSqft(18e5, "total", 2 * patna.ft) - 661.2) < 0.1); assert.equal(perSqft(9e5, "katha", 0, patna.ft), 9e5 / 1361.25); assert.equal(perSqft(9e5, "katha", 0), null);
  assert.equal(parseMessage("plot 9 lakh per katha").unit, "katha"); assert.equal(parseMessage("28000 per gaj, 200 gaj").price, 28000);
});
test("every unit and rate site has a source, a size in reach, and an official address", () => {
  assert.match(units.checked, /^2026-\d\d-\d\d$/);
  for (const [name, s] of Object.entries(units.states)) {
    if (s.site) assert.match(new URL(s.site).protocol + new URL(s.site).hostname, /^https:.*\.(gov|nic)\.in$/, name);
    for (const [u, x] of Object.entries(s.units)) {
      assert.ok(LOCAL.includes(u), `${name} ${u}`); assert.ok(units.sources[x.src], `${name} ${u} source`); assert.ok(["set", "usual", "ask"].includes(x.sure));
      assert.equal(x.ft === null, x.sure === "ask"); for (const v of [x.ft, ...(x.alt || [])].filter(Boolean)) assert.ok(v >= 36 && v <= 27225, `${name} ${u} ${v}`);
      for (const [d, own] of Object.entries(x.d || {})) { assert.ok(units.towns[name][d] !== undefined, `${d} is not a district of ${name}`); assert.ok(units.sources[own[1]]); }
    }
  }
  const towns = read("data/next/towns.json").places, has = new Set(Object.entries(units.towns).flatMap(([s, ds]) => Object.entries(ds).flatMap(([d, l]) => l.split("|").map((n) => `${n}|${d}|${s}`))));
  assert.equal(has.size, new Set(towns.map((t) => `${t.n}|${t.d}|${t.s}`)).size, "units.json lists the same towns as towns.json");
});
test("a changed price is read on the scale of the first one", () => {
  assert.equal(newPrice("58", 62e5), 58e5); assert.equal(newPrice("58.5 lakhs", 62e5), 58.5e5); assert.equal(newPrice("90", 1.2e7), 90e5); assert.equal(newPrice("1.1", 1.2e7), 1.1e7);
  assert.equal(newPrice("4900", 5200), 4900); assert.equal(newPrice("5800000", 62e5), 58e5); assert.equal(newPrice("soon", 62e5), null);
});
test("an absurd figure is questioned and the likely slip offered", () => {
  assert.equal(odd(900000), "high"); assert.equal(odd(0.04), "low"); assert.equal(odd(5167), ""); assert.equal(odd(12), "");
  const sizes = { sqft: 1, katha: 1361.25, decimal: 435.6 };
  const [first] = slips({ price: 18e5, unit: "total", size: 2, areaUnit: "sqft", sizes }, ["katha", "decimal"]);
  assert.equal(first.areaUnit, "katha"); assert.ok(Math.abs(first.ask - 661.2) < 0.1);
  assert.ok(slips({ price: 45e10, unit: "total", size: 1200, areaUnit: "sqft", sizes }, []).some((f) => Math.round(f.price) === 45e5), "lakh typed twice");
  assert.ok(slips({ price: 45, unit: "total", size: 1200, areaUnit: "sqft", sizes }, []).some((f) => f.price === 45e5), "lakh left out");
});
test("the place in the range follows the measured quarters", () => {
  assert.equal(position(1.2).q, 0); assert.equal(position(3.4).q, 1); assert.equal(position(5).q, 2); assert.equal(position(9).q, 3);
  assert.equal(position(ASKED.mid).at, 0.5); assert.ok(position(100).at <= 1);
});
test("pressure lines are answered, and a real approval number is not nagged", () => {
  const ids = (t) => pressure(t).map((p) => p.id);
  assert.deepEqual(ids(MEENA), ["token", "parties", "final", "cmda"]);
  assert.deepEqual(ids("last plot left, price going up tomorrow"), ["last", "rising"]);
  assert.deepEqual(ids("DTCP approval no 123/2019, 1200 sqft"), []); assert.deepEqual(ids("RERA registered call number 9840012345"), ["rera"]);
  assert.deepEqual(ids("approved 1200 sqft plot"), ["approved"]); assert.deepEqual(ids("bank loan approved"), ["loan"]);
  assert.equal(parseMessage("token 2 lakh, plot 62 lakhs 1200 sqft").price, 62e5); assert.equal(parseMessage("24 lakhs token 1 lakh today").price, 24e5);
  assert.match(sayLine(["token"]).en, /^No token today\. Show me two sale deeds/); assert.doesNotMatch(sayLine([]).en, /token/i);
});
test("nothing here calls a price fair or tells the buyer what to offer", () => {
  const all = JSON.stringify([QUARTERS, sayLine([]), sayLine(["token"]), pressure(MEENA + " last plot. price going up. assured returns. bank loan. rera")]) + fs.readFileSync(path.join(ROOT, "app/views/quote.js"), "utf8").replace(/Nobody can show you the fair price yet/g, "");
  assert.doesNotMatch(all, /fair price|good price|good deal|you should offer|offer them|bargain/i); assert.doesNotMatch(all, /\u2014/);
  assert.equal(officialRate("Bihar", "Patna", "Danapur"), null); assert.equal(AREA.cent, 435.6); assert.equal(plain("Guduvanchery"), plain("Guduvancheri"));
});

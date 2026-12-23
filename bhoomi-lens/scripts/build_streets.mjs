#!/usr/bin/env node
/* Turn the raw Tamil Nadu street registers (data/tn_gv/*.json) into small
 * static files the public site can serve without a server:
 *
 *   data/streets/index.json     one row per village, with its search key
 *   data/streets/<sro>.json     every street row for one sub-registrar office
 *   data/streets/manifest.json  counts and checksums the tests compare
 *
 * The raw registers stay the only source of truth. This runs at deploy time,
 * so its output is not committed.
 *
 *   node scripts/build_streets.mjs [outDir]
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { sound, spell } from "../app/lib/sound.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RAW = path.join(ROOT, "data/tn_gv");
const OUT = path.resolve(process.argv[2] || path.join(ROOT, "data/streets"));
const M2 = 10.7639104167;

/* Register classes grouped the way a buyer thinks of them. */
export function kindOf(cls) {
  if (/அங்கீகாரம்ற்ற/.test(cls)) return "U"; // new house sites, layout not approved
  if (/வீட்டுமனை/.test(cls)) return "L"; // new house sites
  if (/குடியிருப்புப்பகுதி|Residential/i.test(cls) && !/நஞ்சை|புஞ்சை/.test(cls)) return "R";
  if (/வணிகப்பகுதி|Commercial/i.test(cls)) return "C";
  if (/கலப்புவகை/.test(cls)) return "M";
  if (/தொழிற்பேட்டை|Industrial/i.test(cls)) return "I";
  if (/புறம்போக்கு|அரசு|Government|Poramboke|Wasteland/i.test(cls)) return "G";
  return "O";
}

const norm = (s) => String(s).toLowerCase().replace(/[\s.\-,()&/]+/g, "");
const med = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const rate = (row) => {
  const v = Number(row[1]);
  if (!Number.isFinite(v) || v <= 0) return null;
  if (row[2] === "ft2") return v;
  if (row[2] === "m2") return Math.round((v / M2) * 100) / 100;
  return null; // acre and hectare rows are farm land, not house sites
};

function readVillages(file, rev) {
  const out = new Map();
  if (!fs.existsSync(file)) return out;
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const [sid, sro] of Object.entries(raw.sros || {})) {
    const d = ((sro.revs || {})[rev] || {}).d || {};
    for (const [vid, v] of Object.entries(d)) out.set(`${sid}|${vid}`, { sro: sro.name, name: v.n, rows: v.rows || [], classes: raw.classes });
  }
  return out;
}

/* English names and map points exist only for villages matched earlier. */
function matched() {
  const text = fs.readFileSync(path.join(ROOT, "data/tn_pilot.js"), "utf8");
  const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  const m = new Map();
  for (const v of json.villages) m.set(`${v.d}|${v.sro}|${v.ta}`, v);
  return m;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const known = matched();
const files = fs.readdirSync(RAW).filter((f) => /^[A-Z].*\.json$/.test(f)).sort();
const sros = {}, index = [];
const total = { districts: files.length, villages: 0, streets: 0, residential: 0, noRate: 0, otherUnit: 0, dated: 0 };

for (const file of files) {
  const district = file.replace(".json", "");
  const now = readVillages(path.join(RAW, file), "2024");
  const y17 = readVillages(path.join(RAW, "2017", file), "2017");
  const y23 = readVillages(path.join(RAW, "2023", file), "2023");
  for (const [key, v] of now) {
    if (!v.rows.length) continue;
    const [sid, vid] = key.split("|");
    const old17 = new Map((y17.get(key)?.rows || []).map((r) => [norm(r[0]), rate(r)]));
    const old23 = new Map((y23.get(key)?.rows || []).map((r) => [norm(r[0]), rate(r)]));
    const rows = [], res = [], g17 = [], g23 = [];
    let added = 0;
    for (const r of v.rows) {
      const cls = r[3] == null ? "" : v.classes[r[3]] || "";
      const kind = kindOf(cls), p = rate(r);
      if (p == null) { total[r[1] == null ? "noRate" : "otherUnit"]++; continue; }
      total.streets++;
      if (kind === "R") { total.residential++; res.push(p); }
      const n = norm(r[0]), a = old17.get(n), b = old23.get(n);
      if (a) g17.push(p / a);
      if (b) g23.push(p / b);
      const fresh = y23.has(key) && !old23.has(n) ? 1 : 0;
      if (r[4]) { total.dated++; if (fresh) added++; }
      // name, rate, kind, date the rate took effect, not in the 2023 register, 2017 rate, 2023 rate
      rows.push([String(r[0]).trim(), p, kind, r[4] || 0, fresh, a || 0, b || 0]);
    }
    if (!rows.length) continue;
    total.villages++;
    const hit = known.get(`${district}|${v.sro.trim()}|${v.name.trim()}`);
    const en = hit ? hit.v.replace(/\s*\((CT|OG|TP|M|RF|NV|MC?)\)\s*/g, " ").trim() : "";
    (sros[sid] ||= { name: v.sro.trim(), district, villages: {} }).villages[vid] = rows;
    index.push([
      sid, vid, v.name.trim(), en, files.indexOf(file), rows.length, med(res) || 0,
      hit ? hit.lat : 0, hit ? hit.lon : 0,
      g17.length >= 3 ? Math.round((med(g17) - 1) * 100) : null,
      g23.length >= 3 ? Math.round((med(g23) - 1) * 100) : null,
      added,
    ]);
  }
}

const write = (name, obj) => {
  const s = JSON.stringify(obj);
  fs.writeFileSync(path.join(OUT, name), s);
  return crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);
};
const sums = {};
for (const [sid, s] of Object.entries(sros)) sums[sid] = write(`${sid}.json`, s);
index.sort((a, b) => b[5] - a[5]);
write("index.json", {
  districts: files.map((f) => f.replace(".json", "")),
  offices: Object.fromEntries(Object.entries(sros).map(([k, s]) => [k, s.name])),
  fields: ["office", "id", "name", "english", "district", "streets", "median", "lat", "lon", "sameStreets2017", "sameStreets2023", "addedSince2024"],
  villages: index.map((v) => [...v, sound(v[2]) + (v[3] ? " / " + sound(v[3]) : "")]),
});
write("manifest.json", { source: "data/tn_gv", total, files: sums });
console.log(JSON.stringify(total), "offices", Object.keys(sros).length);
void spell;

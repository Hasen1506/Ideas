#!/usr/bin/env node
/* How far asking prices sit above the official street rate in Tamil Nadu.
 *
 * data/evidence.js holds typical asking prices by locality. Each is divided by
 * the median official street rate of the nearest village, if one lies within
 * maxKm. The quartiles are the ASKED numbers in app/lib/quote.js. These are
 * asking prices, so they describe what is asked and not what is paid. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function askedRange({ maxKm = 5, minSites = 1 } = {}) {
  const box = {}; box.window = box; vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "data/evidence.js"), "utf8"), box);
  const { villages } = JSON.parse(fs.readFileSync(path.join(ROOT, "data/streets/index.json"), "utf8"));
  const pts = villages.filter((v) => v[7] && v[6]), ratios = [];
  for (const e of box.BL_EVIDENCE.localities) {
    if (e.state !== "Tamil Nadu" || !(e.typ > 0) || (e.n_sites || 0) < minSites) continue;
    let best = null, near = maxKm;
    for (const v of pts) {
      const d = Math.hypot((e.lon - v[8]) * Math.cos((e.lat * Math.PI) / 180) * 111.32, (e.lat - v[7]) * 110.574);
      if (d < near) { near = d; best = v; }
    }
    if (best) ratios.push(e.typ / best[6]);
  }
  ratios.sort((a, b) => a - b);
  const q = (p) => { const i = (ratios.length - 1) * p, lo = Math.floor(i); return ratios[lo] + (ratios[Math.min(lo + 1, ratios.length - 1)] - ratios[lo]) * (i - lo); };
  const r1 = (x) => Math.round(x * 10) / 10;
  return { places: ratios.length, low: r1(q(0.25)), mid: r1(q(0.5)), high: r1(q(0.75)) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const minSites of [1, 2, 3]) console.log({ minSites, ...askedRange({ minSites }) }, askedRange({ minSites, maxKm: 2.5 }));

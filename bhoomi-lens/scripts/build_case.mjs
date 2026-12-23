#!/usr/bin/env node
/* Puts each place's six answers and its strongest counter-argument into the
 * list file, so the first screen can show them without opening 300 files. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { caseOf, landRisks } from "../app/lib/case.js";
import { km } from "../app/lib/util.js";
const N = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "data/next");
const read = (f) => JSON.parse(fs.readFileSync(path.join(N, f), "utf8"));
const D = read("places.json"), projects = read("projects.json"), tally = {};
export const nearTo = (p) => projects.map((q) => ({ q, d: Math.min(...q.line.map((c) => km([p.x, p.y], c)), 9999) })).filter((o) => o.d <= 15).sort((a, b) => a.d - b.d);
/* Collected outside this repo; each file is optional. SINCE is a tested estimate
 * of change after June 2023, NEAR the closest mapped station, hospital and bank. */
const extra = (f) => { try { return read(f); } catch { return {}; } };
const SINCE = extra("since.json"), NEAR = extra("daily.json"), FLOOD = extra("flood.json"), LIMITS = extra("limits.json");
/* Nine in ten hotspots with an asking price ask more than this. */
const ASKS = D.places.map((p) => (read(`p/${p.id}.json`).ask || [])[0]?.r).filter(Boolean).sort((a, b) => a - b), LOW = ASKS[Math.floor(ASKS.length / 10)];
const HELD = Object.fromEntries(D.places.map((p) => [p.id, (read(`p/${p.id}.json`).ask || []).filter((a) => a.km <= 5)[0]]));
D.asks = [ASKS.length, LOW, ASKS[ASKS.length >> 1]];

/* The few numbers a verdict needs, so the list never opens 300 files. */
function facts(p, x) {
  const c = x.case, near = nearTo(p), made = near.filter((o) => ["open", "part", "build"].includes(o.q.s)), hope = near.filter((o) => !made.includes(o)), ask = (x.ask || []).filter((a) => a.km <= 5)[0];
  const paper = hope.find((o) => o.q.s !== "dropped") || hope[0];
  const slow = made.find((o) => /stalled/i.test(o.q.status)); // open or being built overall, with a part that is not
  const beside = ask ? null : D.places.filter((o) => o.id !== p.id && HELD[o.id]).map((o) => [HELD[o.id].r, HELD[o.id].n, Math.round(km([p.x, p.y], [o.x, o.y]) * 10) / 10]).sort((a, b) => a[2] - b[2])[0];
  return {
    sz: c.size, op: c.open, g1: c.g1, risk: landRisks(c, x.map), ev: c.ever, four: c.four,
    pr: [made.length, hope.length, paper ? paper.q.n : "", paper ? paper.q.s : "", slow ? slow.q.n : ""],
    ind: x.map ? x.map.ind.ac : 0, lay: x.rera ? x.rera.layouts : null, reg: x.rera ? x.rera.b : null,
    rate: x.rates ? [x.rates.m, x.rates.v, x.rates.id] : null, ask: ask ? [ask.r, ask.n, ask.km] : null, nask: beside && beside[2] <= 25 ? beside : null,
    cz: caseOf(p, x, near, D.years).q[1].state !== "unknown", low: LOW, fl: FLOOD[p.id] || 0, ck: LIMITS[p.id] || [],
    since: SINCE[p.id] || null, near: NEAR[p.id] || null,
  };
}
for (const p of D.places) {
  const c = caseOf(p, read(`p/${p.id}.json`), nearTo(p), D.years);
  p.k = facts(p, read(`p/${p.id}.json`));
  p.m = c.q.map((q) => ({ good: "g", warn: "w", bad: "b", unknown: "u", none: "n" })[q.state]).join("");
  p.no = c.against;
  for (const q of c.q) { const k = `${q.id}: ${q.head.replace(/^\d+/, "N")}`; tally[k] = (tally[k] || 0) + 1; }
  tally["against: " + c.against.replace(/[\d,.]+/g, "N").slice(0, 60)] = (tally["against: " + c.against.replace(/[\d,.]+/g, "N").slice(0, 60)] || 0) + 1;
  tally["disagreements " + c.clash.length] = (tally["disagreements " + c.clash.length] || 0) + 1;
}
D.promised = [projects.filter((q) => ["paper", "stuck", "dropped"].includes(q.s)).length, projects.length];
fs.writeFileSync(path.join(N, "places.json"), JSON.stringify(D));
if (process.argv.includes("--tally")) console.log(Object.entries(tally).sort().map((e) => e.join("  ")).join("\n"));

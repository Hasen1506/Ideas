#!/usr/bin/env node
/* data/projects.js -> data/next/projects.json
 *
 * Keeps what is recorded (dates, status, source) and sorts every project by one
 * question: what stands on the ground today? The old file's credibility scores
 * and price notes are assumptions, so they are left out.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.window = globalThis;
createRequire(import.meta.url)(path.join(ROOT, "data/projects.js"));

/* Read by hand from each status line where the rule below gets it wrong. */
const FIXED = {
  dholera_airport: "build", ramayapatnam_port: "build", jpmia_rohat: "build", jagiroad_tata_osat: "part",
  bhopal_metro: "part", agra_metro: "part", kanpur_metro: "part", kolkata_purple_line: "part", kolkata_orange_line: "part",
  sagar_island_port: "stuck", ludhiana_ajmer_ec: "build", bengaluru_prr_bbc: "build", thane_ring_metro: "build", mohali_semicon_it: "open",
};
export function stateOf(p) {
  if (FIXED[p.id]) return FIXED[p.id];
  const ev = (p.events || []).map((e) => e.kind), s = p.status;
  if (p.cancelled || /^scrapped|shelved|scrapped the/i.test(s)) return "dropped";
  if (p.stage >= 4) return "open";
  if (p.stage === 3) {
    if (/^(terminal work has been )?stalled/i.test(s)) return "stuck";
    return ev.includes("partial_open") || ev.includes("opened") || /partly open|is open|are open|opened/i.test(s) ? "part" : "build";
  }
  const bad = /stuck|stalled|limbo|on hold|reject|returned|shelved|deferred|scrapped|halted|dropped|court|terminated/i;
  return bad.test(s) || ev.includes("land_acq_halted") || ev.includes("court_stay") ? "stuck" : "paper";
}
const TYPE = { airport: "Airport", expressway: "Highway", ring: "Ring road", metro: "Metro or rapid rail", hsr: "Bullet train", industrial: "Industry", finance: "Business city", port: "Port or logistics", city: "New town", freight: "Freight line" };
/* The input list calls some later news "opened": an anniversary, an auction, a
 * new plot scheme. Something opens once, and the note must say so. */
const NOT_AN_OPENING = /years? of ops|e-auction|industrial scheme|investment update/i;
const honest = (ev) => ev.map((e) => (e.k === "Opened" && NOT_AN_OPENING.test(e.n) ? { ...e, k: "Update" } : e));
const KIND = { opened: "Opened", partial_open: "Partly opened", delayed: "Delayed", scrapped: "Dropped", land_acq_halted: "Land buying stopped", approved: "Approved", tendered: "Contract stage", announced: "Announced", revived: "Restarted", court_stay: "Stopped by a court", tender_cancelled: "Contract cancelled" };
/* Confirmed after the October snapshot. */
const LATER = {
  parandur_chennai: { asof: "2026-12-22", events: [{ d: "2026-12", k: "Dropped", n: "The Union government confirmed in a written Rajya Sabha reply that the state has dropped Parandur and will look for another site.", u: "https://newstodaynet.com/2026/12/22/tn-officially-scraps-parandur-airport-project/" }] },
};
const line = (p) => (p.pt ? [p.pt] : Array.isArray(p.path) ? p.path : p.ring && Number.isFinite(p.ring.lat)
  ? Array.from({ length: 25 }, (_, i) => [p.ring.lon + (p.ring.rdeg / Math.cos((p.ring.lat * Math.PI) / 180)) * Math.cos((i * Math.PI) / 12), p.ring.lat + p.ring.rdeg * Math.sin((i * Math.PI) / 12)]) : [])
  .map(([x, y]) => [Math.round(x * 1e3) / 1e3, Math.round(y * 1e3) / 1e3]);
const clean = (s) => String(s || "").replace(/\bRs\.? ?/g, "₹").replace(/\bcr\b/g, "crore").trim();

const out = window.BL_PROJECTS.map((p) => {
  const more = LATER[p.id];
  return {
    id: p.id, n: p.n, t: p.t, type: TYPE[p.t] || "Project", s: stateOf(p), ann: p.ann, eta: p.eta,
    asof: more?.asof || p.asof, status: clean(p.status), u: p.src || "", u2: p.src2 || "", line: line(p),
    ev: honest([...(p.events || []).map((e) => ({ d: e.date, k: KIND[e.kind] || e.kind, n: clean(e.note).replace(/\s*\(input list\)/, ""), u: e.src || "" })), ...(more?.events || [])].sort((a, b) => (a.d < b.d ? 1 : -1))),
  };
});
fs.mkdirSync(path.join(ROOT, "data/next"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "data/next/projects.json"), JSON.stringify(out));
const n = {}; for (const p of out) n[p.s] = (n[p.s] || 0) + 1;
console.log(out.length, n);

#!/usr/bin/env node
/* Puts each place's six answers and its strongest counter-argument into the
 * list file, so the first screen can show them without opening 300 files. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { caseOf } from "../app/lib/case.js";
import { km } from "../app/lib/util.js";
const N = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "data/next");
const read = (f) => JSON.parse(fs.readFileSync(path.join(N, f), "utf8"));
const D = read("places.json"), projects = read("projects.json"), tally = {};
export const nearTo = (p) => projects.map((q) => ({ q, d: Math.min(...q.line.map((c) => km([p.x, p.y], c)), 9999) })).filter((o) => o.d <= 15).sort((a, b) => a.d - b.d);
for (const p of D.places) {
  const c = caseOf(p, read(`p/${p.id}.json`), nearTo(p), D.years);
  p.m = c.q.map((q) => ({ good: "g", warn: "w", bad: "b", unknown: "u", none: "n" })[q.state]).join("");
  p.no = c.against;
  for (const q of c.q) { const k = `${q.id}: ${q.head.replace(/^\d+/, "N")}`; tally[k] = (tally[k] || 0) + 1; }
  tally["against: " + c.against.replace(/[\d,.]+/g, "N").slice(0, 60)] = (tally["against: " + c.against.replace(/[\d,.]+/g, "N").slice(0, 60)] || 0) + 1;
  tally["disagreements " + c.clash.length] = (tally["disagreements " + c.clash.length] || 0) + 1;
}
D.promised = [projects.filter((q) => ["paper", "stuck", "dropped"].includes(q.s)).length, projects.length];
fs.writeFileSync(path.join(N, "places.json"), JSON.stringify(D));
if (process.argv.includes("--tally")) console.log(Object.entries(tally).sort().map((e) => e.join("  ")).join("\n"));

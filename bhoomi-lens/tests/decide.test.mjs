/* The rules behind Go and look, Wait and Skip, and the arithmetic of a limit. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decide, ceiling, byFit, RULES } from "../app/lib/decide.js";
import { shortlist } from "../app/views/next.js";
import { spots } from "../app/lib/spots.js";
import { newsFor } from "../app/lib/watch.js";
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/next/${f}`, import.meta.url)));
const D = read("places.json"), brief = { budget: 25e5, use: "home", plot: 1200, near: null, reach: 0 };
const base = { n: "Test", s: "Bihar", g: 100, p: 0.85, k: { sz: 90, op: 50, risk: [], ev: 0, pr: [0, 0, "", ""], ind: 0, lay: null, rate: null, ask: null, since: ["middle", ""] } };
const make = (o = {}, k = {}) => ({ ...base, ...o, k: { ...base.k, ...k } });

test("a clean place is go, one doubt is wait, one serious fault is skip", () => {
  assert.equal(decide(make(), brief).v, "go");
  assert.equal(decide(make({ g: 10 }), brief).v, "wait");
  assert.equal(decide(make({}, { since: ["weaker", ""] }), brief).v, "wait");
  assert.equal(decide(make({ p: 0.4 }), brief).v, "skip");
  assert.equal(decide(make({}, { ev: RULES.water }), brief).v, "skip");
  assert.equal(decide(make({}, { risk: ["a", "b"] }), brief).v, "skip");
});
test("what is not known never counts against or for", () => {
  const d = decide(make({}, { since: null }), brief);
  assert.equal(d.v, "go"); assert.deepEqual(d.unknown.map((c) => c.id).sort(), ["money", "since"]);
});
test("the purpose changes the answer", () => {
  const sheds = make({}, { sz: 400 });
  assert.equal(decide(sheds, brief).v, "skip"); assert.equal(decide(sheds, { ...brief, use: "shop" }).v, "go");
  assert.equal(decide(make({}, { lay: 20 }), { ...brief, use: "hold" }).v, "wait");
});
test("a limit is the budget after duty, over the plot", () => {
  assert.equal(Math.round(ceiling(brief, "Tamil Nadu")), Math.round(25e5 / 1.11 / 1200));
  assert.equal(Math.round(ceiling(brief, "Bihar")), Math.round(25e5 / 1200));
  assert.equal(decide(make({}, { ask: [2000, "X", 1] }), brief).v, "go");
  assert.equal(decide(make({}, { ask: [3000, "X", 1] }), brief).v, "wait");
  assert.equal(decide(make({}, { ask: [9000, "X", 1] }), brief).v, "skip");
});
test("every listed place gets an answer, and no sentence is broken", () => {
  for (const use of ["home", "hold", "shop"]) for (const p of D.places) {
    const d = decide(p, { ...brief, use });
    assert.equal(d.checks.length, 7);
    for (const c of d.checks) { assert.ok(!/undefined|NaN|null/.test(c.text + c.fix), p.id + c.text); if (c.ok === false) assert.ok(c.fix, c.id); }
  }
});
test("the short list keeps to the reach, best first", () => {
  const b = { ...brief, near: { n: "Chennai", x: 80.27, y: 13.08, s: "Tamil Nadu" }, reach: 100 }, l = shortlist(D.places, b);
  assert.ok(l.all.length && l.all.every((o) => o.k <= l.reach));
  assert.deepEqual([...l.all].sort(byFit).map((o) => o.p.id), l.all.map((o) => o.p.id));
});
test("walking spots fall inside the square and apart from each other", () => {
  for (const p of D.places.slice(0, 40)) for (const s of spots(p, read(`p/${p.id}.json`).grid)) assert.ok(Math.abs(s.y - p.y) < 0.028 && Math.abs(s.x - p.x) < 0.034, p.id);
});
test("news is only what is dated after the last visit", () => {
  const q = { id: "a", n: "Road", ev: [{ d: "2026-10", k: "Delayed" }, { d: "2026-12", k: "Opened" }] }, near = () => [{ q }], news = { items: [["a", "2026-12-20", "H", "https://x"], ["a", "2026-11-01", "Old", "https://x"]] };
  assert.deepEqual(newsFor({}, [], news, near, "2026-11-15").map((n) => n.h), ["H", "Road: opened"]);
});

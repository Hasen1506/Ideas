/* The rules behind Go and look, Wait and Skip, and the arithmetic of a limit. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decide, ceiling, byFit, whyFirst, RULES } from "../app/lib/decide.js";
import { shortlist } from "../app/views/next.js";
import { spots } from "../app/lib/spots.js";
import { newsFor } from "../app/lib/watch.js";
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../data/next/${f}`, import.meta.url)));
const D = read("places.json"), brief = { budget: 25e5, use: "home", plot: 1200, near: null, reach: 0 };
const base = { n: "Test", s: "Bihar", g: 100, p: 0.85, k: { sz: 90, op: 50, risk: [], ev: 0, pr: [0, 0, "", ""], ind: 0, lay: null, rate: null, ask: null, ck: [], fl: 0, low: 1000, cz: true, since: ["middle", ""] } };
const make = (o = {}, k = {}) => ({ ...base, ...o, k: { ...base.k, ...k } });

test("a clean place is go, one doubt is wait, one serious fault is skip", () => {
  assert.equal(decide(make(), brief).v, "go");
  assert.equal(decide(make({ g: 10 }), brief).v, "wait");
  assert.equal(decide(make({}, { since: ["weaker", ""], fl: 40, ck: ["x"] }), brief).v, "go", "an estimate or a small modelled flood never decides");
  assert.equal(decide(make({}, { fl: 100 }), brief).v, "wait", "mostly inside a modelled flood is never go, and never skip");
  assert.equal(decide(make({ p: 0.4 }), brief).v, "skip");
  assert.equal(decide(make({}, { ev: RULES.water }), brief).v, "skip");
  assert.equal(decide(make({}, { risk: ["a", "b"] }), brief).v, "skip");
});
test("what is not known never counts against or for", () => {
  const d = decide(make({}, { since: null }), brief);
  assert.equal(d.v, "go"); assert.deepEqual(d.unknown.map((c) => c.id).sort(), ["money", "since"]);
});
test("a known price that fits comes before no price, and a tiny budget is not a go", () => {
  const known = make({ n: "K", p: 0.8 }, { ask: [1500, "X", 1] }), blind = make({ n: "B", p: 0.9 }), o = (p) => ({ p, d: decide(p, brief) });
  assert.ok(byFit(o(known), o(blind)) < 0); assert.match(whyFirst(o(known), o(blind)), /price is known/);
  assert.equal(decide(blind, { ...brief, budget: 10e5 }).v, "wait");
});
test("a stuck project makes an investor wait, not a family building a home", () => {
  const p = make({}, { pr: [0, 1, "Metro", "stuck"] });
  assert.equal(decide(p, brief).v, "go"); assert.equal(decide(p, { ...brief, use: "hold" }).v, "wait");
});
test("a project that is partly stalled, or one stuck among several, never gets a tick", () => {
  const of = (pr) => decide(make({}, { pr }), brief).checks.find((c) => c.id === "promise").ok;
  assert.equal(of([3, 0, "", "", "Ring road"]), null); assert.equal(of([2, 1, "Metro", "stuck", ""]), null); assert.equal(of([2, 0, "", "", ""]), true);
});
test("a price far above the official rate, or for less than the plot, is a question", () => {
  const money = (k) => decide(make({}, k), brief).checks.find((c) => c.id === "money");
  assert.equal(money({ ask: [1700, "X", 1], rate: [150, "X"] }).ok, null); assert.match(money({ ask: [1700, "X", 1], rate: [150, "X"] }).text, /11 times the official rate/);
  assert.equal(money({ ask: [2100, "X", 1] }).ok, null); assert.equal(money({ ask: [1700, "X", 1], rate: [900, "X"] }).ok, true);
  assert.equal(money({ nask: [6000, "Y", 9] }).ok, false, "the nearest known price is far out of reach");
});
test("the purpose changes the answer", () => {
  const sheds = make({}, { sz: 400 });
  assert.equal(decide(sheds, brief).v, "skip"); assert.equal(decide(sheds, { ...brief, use: "shop" }).v, "go");
  assert.equal(decide(make({}, { lay: 20 }), { ...brief, use: "hold" }).v, "wait");
});
test("a budget keeps 12% aside, and a small shortfall is room to bargain", () => {
  assert.equal(Math.round(ceiling(brief)), Math.round((25e5 * 0.88) / 1200));
  assert.equal(decide(make({}, { ask: [1700, "X", 1] }), brief).v, "go");
  assert.equal(decide(make({}, { ask: [2100, "X", 1] }), brief).v, "go", "87% of the plot");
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

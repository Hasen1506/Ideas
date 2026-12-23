/* Go and look, wait, or skip, for one place and one person. No DOM.
 *
 * Each check is a rule anyone can read. It passes, fails, or stays open: open
 * means we can't tell, or there is something to look at that should not decide
 * on its own. A failed "stop" check means skip, any other failed check means
 * wait. "Go and look" is about a visit. It never means buy. */
import { n0, rupee } from "./util.js";
import { store } from "./data.js";
import { FAST } from "./case.js";

export const USE = { home: "Build a home", hold: "Buy and hold", shop: "Shop or godown" };
export const VERDICT = { go: "Go and look", wait: "Wait", skip: "Skip" };
export const RULES = { pace: FAST, odds: [0.7, 0.5], water: 15, risks: 2, sheds: [170, 300], endless: 85, layouts: 15, small: 600, near: 0.8, flood: 50, gap: 7.2 };
/* The river flood model's terms are unsettled for paid use, so it goes with one switch. */
export const FLOOD = true;

/* Held back from the budget for stamp duty, registration and a lawyer. It is our
 * allowance, not any state's rate: no current table could be confirmed. */
export const ASIDE = 0.12;
/* What the budget stretches to, a sq ft. It says nothing about a fair price. */
export const ceiling = (brief) => (brief && brief.budget ? (brief.budget * (1 - ASIDE)) / (brief.plot || 1200) : null);
export const getBrief = () => store.get("brief", null);
export const setBrief = (b) => { store.set("brief", b); store.set("near", b.near); };

const KIND = (sz) => (sz >= RULES.sheds[1] ? "large sheds" : sz >= RULES.sheds[0] ? "a mix of sheds and houses" : "houses and small buildings");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
export const floodText = (p) => (FLOOD && p.k.fl >= 10 ? `A global river model puts about ${p.k.fl}% of the area under water in a 1-in-100-year flood. It leaves out small streams, drains, the sea and flood walls.` : "");

export function decide(p, brief) {
  const k = p.k, b = brief || {}, use = b.use || "home", plot = b.plot || 1200, out = [];
  if (!k) return null;
  /* say picks the sentence in other languages: 0 good, 1 bad, 2 open. */
  const add = (id, ok, stop, text, fix = "", say = ok ? 0 : ok === false ? 1 : 2) => out.push({ id, ok, stop: ok === false && stop, text, fix: ok === false ? fix : "", say });
  const hits = Math.round(p.p * 100);

  const fast = p.g >= RULES.pace;
  add("pace", fast, false, `${fast ? "" : "Only "}${n0(p.g)} acres of new roof from 2020 to 2023. India's fastest 5% add ${FAST} or more.`, `New roofs reach ${FAST} acres in three years.`);
  add("odds", p.p >= RULES.odds[0], p.p < RULES.odds[1], `Of places that looked like this in 2020, ${p.p >= RULES.odds[0] ? "" : "only "}${hits} in 100 kept building fast.`, "A newer reading shows building has kept up.");
  const since = k.since && k.since[0];
  add("since", null, false, since ? `Satellite images up to March 2026 suggest building ${since === "stronger" ? "is still stronger here than" : since === "weaker" ? "has been weaker here than" : "went on at about the same pace as"} at the other hotspots. This is a rough estimate, so it decides nothing.` : "We have no clear reading of building since 2023.", "", { stronger: 0, middle: 0, weaker: 1 }[since] ?? 2);

  /* The river model never means skip and never means safe. Over half the area is
   * enough to ask for the plot's own flood record before the trip. */
  const wet = k.ev >= RULES.water, bad = k.risk.length >= RULES.risks || wet, look = [...k.risk, ...k.ck], deep = FLOOD && k.fl >= RULES.flood;
  add("land", bad || deep ? false : look.length || floodText(p) ? null : true, bad, bad ? `${cap(k.risk.slice(0, 2).join(", and "))}.` : deep ? floodText(p) : look.length ? `Something to check: ${lower(look[0])}.` : floodText(p) || "Nothing in the land itself stands out: little water, slope or forest.", bad ? "A survey shows your plot is clear of it." : "Neighbours and the local office say where the water stood, and it was not on this plot.");
  if (deep && !bad) out[out.length - 1].flood = true;

  const [made, hope, hn, hs, slow] = k.pr, paper = hope > made, state = hs === "dropped" ? "dropped" : hs === "stuck" ? "stuck" : "still on paper";
  add("promise", paper ? (use === "home" ? null : false) : hope || slow ? null : true, false, paper ? `${hn} is ${state}. ${use === "home" ? "Pay nothing extra for it." : "Prices may lean on it."}` : hope ? `${n0(made)} of ${n0(made + hope)} big projects near here are open or being built. ${hn} is ${state}.` : slow ? `Part of ${slow} has stalled. Ask which part is near this plot, and pay nothing extra for it.` : made ? "The big projects near here are open or being built." : "The growth does not hang on any big project.", `Work starts at ${hn}.`);
  Object.assign(out[out.length - 1], { hn: hope ? hn : slow || "", hs: hope ? hs : "slow" });

  if (use === "home") add("use", k.sz >= RULES.sheds[1] ? false : k.sz >= RULES.sheds[0] ? null : true, true, k.sz >= RULES.sheds[1] ? "The new roofs are mostly large sheds, so homes may come much later." : k.sz >= RULES.sheds[0] ? "The new roofs are a mix of sheds and houses. See which streets families live in." : `The new roofs are mostly ${KIND(k.sz)}.`, "You find a street where families already live.");
  else if (use === "shop") { const ok = k.sz >= RULES.sheds[0] || k.ind >= 250; add("use", ok, false, k.sz >= RULES.sheds[0] ? `The new roofs are ${KIND(k.sz)}, so business is already here.` : ok ? `${n0(k.ind)} acres of industrial land lie within 5 km.` : "The new roofs are mostly houses, and little industry is mapped nearby.", "You count enough shops and trucks on a visit."); }
  else {
    const sheds = k.sz >= RULES.sheds[1], flood = k.lay >= RULES.layouts, endless = k.op >= RULES.endless;
    add("use", sheds || flood || endless ? false : k.lay == null ? null : true, false, sheds ? "The new roofs are mostly factories and warehouses. House plots beside them may take years to be wanted." : flood ? `${n0(k.lay)} plot layouts were registered nearby in 14 weeks. You would sell against all of them.` : endless ? `${k.op}% of the land is still open, so yours need not get scarce.` : k.lay == null ? `We can't see how many new plots are coming in ${p.s}.` : "New plots are not flooding the area, as far as the register shows.", sheds ? "Families start renting and building nearby." : "Empty plots around you start selling out.");
  }

  const top = ceiling(b), ask = k.ask && k.ask[0], floor = k.rate && k.rate[0], stretch = top ? `Your budget stretches to ${rupee(top)}` : "";
  const near = k.nask && k.nask[2] <= 15 ? k.nask : null, size = (price) => Math.round((top * plot) / price / 10) * 10;
  if (!top) add("money", null, false, "Set your budget to check this.");
  else if (!ask && !floor) {
    const thin = top < k.low, far = near && size(near[0]) < plot / 2;
    add("money", thin || far ? false : null, false, near && (far || size(near[0]) < plot) ? `We hold no price here. In ${near[1]}, ${Math.round(near[2])} km away, sellers ask about ${rupee(near[0])} a sq ft. ${stretch}, so ask the price before you travel.` : thin ? `We hold no price here. ${stretch} a sq ft, and nine in ten hotspots with a known asking price ask more than that.` : `We hold no price here, so ask three people before you travel far. ${stretch} a sq ft.`, `Someone local confirms plots at ${rupee(top)} a sq ft or less.`);
    if (near && (far || size(near[0]) < plot)) out[out.length - 1].m = { kind: "near", price: near[0], at: near[1], km: Math.round(near[2]) };
  } else {
    /* Full marks only when the known price buys the whole plot and is not far out of line with the official rate. */
    const price = ask || floor, buys = size(price), share = buys / plot, times = ask && floor ? Math.round(ask / floor) : 0, steep = ask && floor && ask / floor > RULES.gap;
    const src = ask ? `Sellers in ${k.ask[1]}${k.ask[2] >= 1 ? `, ${Math.round(k.ask[2])} km away,` : ""} ask about ${rupee(ask)} a sq ft` : `The official rate in ${k.rate[1]} is ${rupee(floor)} a sq ft, and sellers usually ask more`;
    const gap = steep ? ` That is ${times} times the official rate of ${rupee(floor)} in ${k.rate[1]}, so ask for two sale deeds before you talk price.` : "";
    add("money", share < RULES.near || (!ask && share < 1) ? false : share < 1 || !ask || steep ? null : true, buys < RULES.small, `${src}.${share >= 1 ? ` ${stretch}.` : share >= RULES.near && ask ? ` That buys about ${n0(buys)} sq ft, not ${n0(plot)}.` : ` Your money would buy about ${n0(buys)} sq ft, not ${n0(plot)}.`}${gap}`, `You find ${n0(plot)} sq ft at ${rupee(top)} a sq ft, or settle for a smaller plot.`);
    out[out.length - 1].m = { kind: ask ? "ask" : "rate", price, at: ask ? k.ask[1] : k.rate[1], buys: share < 1 ? buys : 0, times: steep ? times : 0 };
  }

  const fails = out.filter((c) => c.ok === false), v = fails.some((c) => c.stop) ? "skip" : fails.length ? "wait" : "go";
  const worst = fails.find((c) => c.stop) || fails.find((c) => c.flood) || fails.find((c) => ["money", "use"].includes(c.id)) || fails[0];
  const good = out.filter((c) => c.ok === true), best = good.find((c) => c.id === "use" && use !== "hold") || good.find((c) => c.id === "odds") || good[0];
  return { v, checks: out, bad: fails, good, unknown: out.filter((c) => c.ok === null), worst, best, top, priced: !!ask };
}
/* The reason that sets this place apart, for a list where a shared reason says nothing. */
export const proOf = (p, d, use) => `${n0(p.g)} acres of new roof from 2020 to 2023${use === "shop" && p.k.ind >= 250 ? `, with ${n0(p.k.ind)} acres of industrial land close by` : `, ${p.k.sz >= RULES.sheds[0] && p.k.sz < RULES.sheds[1] ? "" : "mostly "}${KIND(p.k.sz)}`}.${p.p >= RULES.odds[0] ? ` ${Math.round(p.p * 100)} in 100 places like it kept building fast.` : ""}`;
/* The one thing to hold against it, the same on the card, the page and the report. */
export const conOf = (p, d) => d.worst || d.unknown.find((c) => c.id === "money" && c.m && (c.m.times || c.m.buys)) || d.unknown.find((c) => c.id === "land") || d.unknown.find((c) => c.id === "use" && c.say === 2 && p.k.sz >= RULES.sheds[0]) || d.unknown.find((c) => c.id === "promise") || null;
export const verdictOf = (p) => decide(p, getBrief())?.v;

export const ORDER = { go: 0, wait: 1, skip: 2 };
const band = (p) => Math.floor(p.p * 20); // odds five points apart are a tie
/* Why one place comes before another, first difference wins. */
const STEPS = [
  ["answer", (o) => ORDER[o.d.v]], ["fails", (o) => o.d.bad.length],
  ["priced", (o) => (o.d.checks.find((c) => c.id === "money").ok === true ? 0 : 1)],
  ["odds", (o) => -band(o.p)], ["open", (o) => o.d.unknown.length], ["acres", (o) => -o.p.g],
];
export const byFit = (a, b) => { for (const [, f] of STEPS) { const x = f(a) - f(b); if (x) return x; } return 0; };
export function whyFirst(a, b) {
  const step = STEPS.find(([, f]) => f(a) !== f(b)), A = a.p.n, B = b.p.n;
  return { answer: `${A} is first because no check failed, while ${B} has one that did.`, fails: `${A} is first because fewer checks failed.`, priced: `${A} is first because its asking price is known and fits. For ${B} we hold none.`,
    odds: `${A} is first because ${Math.round(a.p.p * 100)} in 100 places like it kept building fast, against ${Math.round(b.p.p * 100)} for ${B}.`,
    open: `${A} and ${B} score about the same. ${A} has fewer open questions.` }[step?.[0]] || `${A} and ${B} score about the same on everything we check. Go to the one that is easier to reach.`;
}

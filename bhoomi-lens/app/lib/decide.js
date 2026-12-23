/* Go and look, wait, or skip, for one place and one person. No DOM.
 *
 * Each check is a rule anyone can read, passes on evidence held in the app, and
 * says what would change it. A failed "stop" check means skip, any other failed
 * check means wait, and a check with nothing to go on stays unknown and counts
 * for neither. "Go and look" is about a visit. It never means buy. */
import { n0, rupee } from "./util.js";
import { store } from "./data.js";
import { FAST } from "./case.js";

export const USE = { home: "Build a home", hold: "Buy and hold", shop: "Shop or godown" };
export const VERDICT = { go: "Go and look", wait: "Wait", skip: "Skip" };
export const RULES = { pace: FAST, odds: [0.7, 0.5], water: 15, risks: 2, sheds: [170, 300], endless: 85, layouts: 15, small: 600, reach: 5 };

/* What a buyer pays above the price, as a share, where the state's own rate is known. */
export const DUTY = { "Tamil Nadu": 0.11 };
/* The most you can pay a sq ft, so price, duty and fee together fit the money. */
export const ceiling = (brief, state) => (brief && brief.budget ? brief.budget / (1 + (DUTY[state] || 0)) / (brief.plot || 1200) : null);
export const getBrief = () => store.get("brief", null);
export const setBrief = (b) => { store.set("brief", b); store.set("near", b.near); };

const KIND = (sz) => (sz >= RULES.sheds[1] ? "large sheds" : sz >= RULES.sheds[0] ? "a mix of sheds and houses" : "houses and small buildings");

export function decide(p, brief) {
  const k = p.k, b = brief || {}, use = b.use || "home", plot = b.plot || 1200, out = [];
  if (!k) return null;
  const add = (id, ok, stop, yes, no, fix) => out.push({ id, ok, stop: ok === false && stop, text: ok === false ? no : yes, fix: ok === false ? fix : "" });
  const hits = Math.round(p.p * 100);

  add("pace", p.g >= RULES.pace, false, `${n0(p.g)} acres of new roof in three years. India's fastest 5% add ${FAST} or more.`, `Only ${n0(p.g)} acres of new roof in three years. India's fastest 5% add ${FAST} or more.`, `New roofs reach ${FAST} acres in three years.`);
  add("odds", p.p >= RULES.odds[0], p.p < RULES.odds[1], `Of places that looked like this in 2020, ${hits} in 100 kept building fast.`, `Of places that looked like this in 2020, only ${hits} in 100 kept building fast.`, "A newer reading shows building has kept up.");
  if (k.since) add("since", k.since[0] !== "weaker", false, k.since[0] === "stronger" ? "Satellite images up to March 2026 suggest building is still stronger here than at most hotspots. This is an estimate." : "Satellite images up to March 2026 suggest building went on at about the usual pace for hotspots. This is an estimate.", "Satellite images up to March 2026 suggest less new building here than at most hotspots. This is an estimate.", "New photos, or your own visit, show building has picked up.");
  else add("since", null, false, "No clear reading of building since 2023.");
  const wet = k.ev >= RULES.water;
  add("land", k.risk.length < RULES.risks && !wet, true, k.risk.length ? `One thing to check: ${k.risk[0]}.` : "Nothing in the land itself stands out: little water, slope or forest.", `${cap(k.risk.slice(0, 2).join(", and "))}.`, "A survey shows your plot is clear of it.");
  const [made, hope, hn, hs] = k.pr;
  add("promise", hope ? hope <= made : true, false, !made && !hope ? "The growth does not hang on any big project." : hope ? `${n0(made)} of ${n0(made + hope)} big projects near here are open or being built.` : "The big projects near here are open or being built.", `${hn} is ${hs === "dropped" ? "dropped" : hs === "stuck" ? "stuck" : "still on paper"}, and prices may lean on it.`, `Work starts at ${hn}.`);

  if (use === "home") add("use", k.sz < RULES.sheds[0], k.sz >= RULES.sheds[1], `The new roofs are mostly ${KIND(k.sz)}.`, `The new roofs are ${k.sz >= RULES.sheds[1] ? "mostly " : ""}${KIND(k.sz)}, so homes may come much later.`, "You find a street where families already live.");
  else if (use === "shop") add("use", k.sz >= RULES.sheds[0] || k.ind >= 250, false, k.sz >= RULES.sheds[0] ? `The new roofs are ${KIND(k.sz)}, so business is already here.` : `${n0(k.ind)} acres of industrial land lie within 5 km.`, "The new roofs are mostly houses, and little industry is mapped nearby.", "You count enough shops and trucks on a visit.");
  else add("use", k.lay >= RULES.layouts || k.op >= RULES.endless ? false : k.lay == null ? null : true, false, k.lay == null ? `We can't see how many new plots are coming in ${p.s}.` : "New plots are not flooding the area, as far as the register shows.", k.lay >= RULES.layouts ? `${n0(k.lay)} plot layouts were registered nearby in 14 weeks. You would sell against all of them.` : `${k.op}% of the land is still open, so yours need not get scarce.`, "Empty plots around you start selling out.");

  const top = ceiling(b, p.s), ask = k.ask && k.ask[0], floor = k.rate && k.rate[0], price = ask || floor;
  if (!top) add("money", null, false, "Tell us your budget to check this.");
  else if (!price) add("money", null, false, `We hold no price here. Your money covers ${n0(plot)} sq ft only up to ${rupee(top)} a sq ft.`);
  else {
    const fits = Math.round((top * plot) / price / 10) * 10, src = ask ? `Sellers in ${k.ask[1]} ask about ${rupee(ask)} a sq ft` : `The official rate in ${k.rate[1]} is ${rupee(floor)} a sq ft, and sellers ask more`;
    add("money", ask ? price <= top : price <= top ? null : false, fits < RULES.small, ask ? `${src}. Your money covers ${n0(plot)} sq ft up to ${rupee(top)}.` : `${src}. Your limit is ${rupee(top)}.`, `${src}. Your money would cover about ${n0(fits)} sq ft, not ${n0(plot)}.`, `You find ${n0(plot)} sq ft at ${rupee(top)} a sq ft or less, or settle for a smaller plot.`);
  }
  const bad = out.filter((c) => c.ok === false), v = bad.some((c) => c.stop) ? "skip" : bad.length ? "wait" : "go";
  const worst = bad.find((c) => c.stop) || bad.find((c) => ["money", "use"].includes(c.id)) || bad[0];
  const good = out.filter((c) => c.ok === true), best = good.find((c) => c.id === "use" && use !== "hold") || good.find((c) => c.id === "odds") || good[0];
  return { v, checks: out, bad, good, unknown: out.filter((c) => c.ok === null), worst, best, top };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/* The reason that sets this place apart, for a list where a shared reason says nothing. */
export const proOf = (p, d, use) => `${n0(p.g)} acres of new roof in three years${use === "shop" && p.k.ind >= 250 ? `, with ${n0(p.k.ind)} acres of industrial land close by` : `, ${p.k.sz >= RULES.sheds[0] ? "" : "mostly "}${KIND(p.k.sz)}`}. ${Math.round(p.p * 100)} in 100 places like it kept building fast.`;
export const verdictOf = (p) => decide(p, getBrief())?.v;
export const ORDER = { go: 0, wait: 1, skip: 2 };
/* Verdict first, then fewer open doubts, then the tested odds, then acres. */
export const byFit = (a, b) => ORDER[a.d.v] - ORDER[b.d.v] || a.d.bad.length - b.d.bad.length || Math.round((b.p.p - a.p.p) * 100) || b.p.g - a.p.g;

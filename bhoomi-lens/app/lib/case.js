/* The case for and against one place, as six questions. No DOM.
 *
 * Each answer is good, warn, bad or unknown, with the evidence behind it. Only
 * the four supports in FOUR moved the odds when tested on the past. Everything
 * else is context and carries no weight. The answers are never added into one
 * score: where they disagree is the useful part. */
import { n0, plural, rupee, big, day } from "./util.js";

export const FOUR = ["Open land left", "Dry ground", "Big city within 45 km", "Fast neighbours"];
/* How often a fast builder in 2020 was still one in 2023, by number of supports. */
export const ODDS4 = { n: [19, 79, 231, 166, 205], hit: [0.32, 0.57, 0.75, 0.83, 0.89] };
/* Years from announcement to opening, for the projects on record that did open. */
/* Acres of new roof in three years that put a square in the top 5% of India. */
export const FAST = 31;
const CUT = "2023-06";
export const TOOK = { airport: [12, 6], expressway: [15, 7], metro: [5, 11], industrial: [7, 12] };

const list = (a) => a.join(", ").replace(/, ([^,]*)$/, " and $1");

/* What the land itself might do to a buyer. Two of these, or standing water, is a reason to skip. */
export const landRisks = (c, map = {}) => [c.ever >= 5 && `${c.ever}% of the square has been under water at some time since 1984, counting rivers and lakes`, c.steep >= 20 && `${c.steep}% is steep`, c.trees >= 30 && `${c.trees}% is under trees, which may be forest land`, c.open < 20 && "there is hardly any open land left to build on", map.guard && map.guard[0] <= 2 && `${map.guard[1]}${map.guard[2] ? `, ${map.guard[2]},` : ""} is ${map.guard[0]} km away, so ask if building is restricted`].filter(Boolean);

export function caseOf(p, x, near, years) {
  const c = x.case, last = p.b.length - 1, z = years[last], q = [];
  const made = near.filter((o) => ["open", "part", "build"].includes(o.q.s)), hope = near.filter((o) => !made.includes(o));
  const map = x.map || {}, inds = x.industry || [], working = inds.filter((i) => /operat|commission|production|inaugurat|open/i.test(i.s) && !/not |yet to|under construction/i.test(i.s));

  // 1. Growth
  const fast = c.g2 >= FAST, pace = c.g2 / Math.max(c.g1, 1), speed = pace > 1.2 ? "Speeding up" : pace < 0.8 ? "Slowing" : "Steady";
  q.push({ id: "growth", ask: "Is building speeding up?", state: !fast ? "warn" : speed === "Slowing" ? "none" : "good", head: fast ? speed : "Not a fast builder",
    text: `${n0(c.g2)} acres of new roof from 2020 to ${z}, against ${n0(c.g1)} in the three years before. Around it, out to 7 km, roofs grew ${c.ring}%${c.from_ && c.from_[1] <= 90 ? `, with ${c.from_[1]}% of that to the ${c.from_[0]}` : c.from_ ? `, mostly to the ${c.from_[0]}` : ", on every side"}. ${fast ? "In our test, speeding up or slowing did not tell which places kept growing." : `A fast builder adds ${FAST} acres or more.`}`, on: `${z}` });

  // 2. Cause
  const kind = c.size == null ? "" : c.size >= 300 ? "Mostly large sheds" : c.size >= 170 ? "A mix of sheds and houses" : "Mostly houses and small buildings";
  /* Only things close by that stood, or had a contract, while the roofs went up. */
  const early = (o) => { const opens = o.q.ev.filter((e) => /pened/.test(e.k)).map((e) => e.d).sort(); return (o.q.s === "open" && !opens.length) || opens[0] <= CUT || o.q.ev.some((e) => e.k === "Contract stage" && e.d <= CUT); };
  const about = made.filter((o) => o.d <= 5 && early(o)), plants = working.filter((i) => i.km <= 5), ind = map.ind && map.ind.ac >= 250 ? map.ind : null;
  const causes = [about.length && plural(about.length, "big project that stood or had a contract by mid-2023", "big projects that stood or had contracts by mid-2023"), plants.length && plural(plants.length, "working factory or office", "working factories or offices"), ind && `${n0(ind.ac)} acres of industrial land on the map`].filter(Boolean);
  q.push({ id: "cause", ask: "What could be behind it?", state: causes.length ? "none" : "unknown", head: causes.length ? `${plural(causes.length, "possible cause")} within 5 km` : "No cause on record",
    text: `${kind ? `${kind}: a new roof here averages ${n0(c.size)} sq m. ` : ""}${causes.length ? `Nearby, not proven: ${list(causes)}.` : "Nothing on our lists that stood by mid-2023 within 5 km explains it. Ask what brought people here."}${ind && ind.top.length && ind.top[0][1] >= ind.ac / 4 ? ` That includes ${ind.top[0][0]}, ${n0(ind.top[0][1])} acres.` : ""}`, on: kind ? `Roofs ${z}, projects Oct 2026, industrial land Dec 2026` : "Dec 2026" });

  // 3. Price
  const rate = x.rates && x.rates.g != null ? x.rates.g : null, ask = x.ask && x.ask[0];
  const roofs = Math.round((p.b[last] / Math.max(p.b[1], 1) - 1) * 100);
  if (x.sales && x.sales.ok) q.push({ id: "price", ask: "Is it already in the price?", state: "none", head: `${n0(x.sales.n)} registered sales nearby`,
    text: `The middle sale was ${rupee(x.sales.mid)} a sq ft, and half fell between ${rupee(x.sales.low)} and ${rupee(x.sales.high)}. Registered amounts can be lower than what was paid.`, on: `${day(x.sales.from)} to ${day(x.sales.to)}` });
  else q.push({ id: "price", ask: "Is it already in the price?", state: rate == null ? "unknown" : rate >= 80 ? "warn" : "none", head: rate == null ? "Not known" : rate >= 80 ? "The official rate has jumped" : "Only a hint",
    text: `${rate == null ? `No official rate has been read for ${p.s === "Tamil Nadu" ? "a village this close" : p.s}. ` : `Official street rates in ${x.rates.v} changed ${rate}% from 2017 to 2024, while roofs grew ${roofs}%. Across Tamil Nadu these rates have not followed building, so read little into it. `}${ask ? `Sellers ask about ${rupee(ask.r)} a sq ft in ${ask.n}, ${ask.km < 1 ? "here" : `${Math.round(ask.km)} km away`}. ${rate != null && x.rates.m ? `That is about ${Math.round((ask.r / x.rates.m) * 10) / 10} times the typical official rate. ` : ""}It is an asking price, not a sale.` : "We hold no asking price nearby."}`, on: rate == null ? "" : "2024 register" });

  // 4. Supply
  const lay = x.rera ? x.rera.layouts : null, tight = c.open < 35;
  q.push({ id: "supply", ask: "How much more can be built?", state: lay >= 15 || c.open >= 85 ? "warn" : lay == null ? "unknown" : "good", head: lay >= 15 ? "Many plots coming" : tight ? `Little open land left${lay == null ? ", new plots unknown" : ""}` : c.open >= 85 ? "Almost endless land" : `Some room left${lay == null ? ", new plots unknown" : ""}`,
    text: `${c.open}% of the square is open land and ${c.built}% is built.${lay == null ? ` Plot layouts have not been read for ${p.s}, so new supply is unknown.` : ` ${lay ? plural(lay, "plot layout") : "No plot layouts"} registered within 5 km in the 14 weeks we could read in 2025.`}${c.open >= 85 ? " With this much land around, sellers have plenty of rivals." : ""}`, on: "Land 2021" });

  // 5. Delivery
  const stuck = hope.filter((o) => o.q.s === "stuck"), late = near.filter((o) => !["open", "stuck"].includes(o.q.s) && o.q.ev.some((e) => e.k === "Delayed")), old = hope[0], took = old && TOOK[old.q.t];
  q.push({ id: "delivery", ask: "Will the promises arrive?", state: !near.length ? "none" : hope.length > made.length ? "bad" : hope.length || late.length ? "warn" : "good",
    head: !near.length ? "No big promises here" : hope.length ? `${n0(hope.length)} of ${n0(near.length)} not on the ground` : late.length ? "On the ground, but late" : "On the ground",
    text: !near.length ? "None of the 186 big projects is within 15 km, so the growth does not hang on one." : `${made.length ? `${plural(made.length, "project")} within 15 km ${made.length === 1 ? "is" : "are"} open or being built. ` : ""}${stuck.length ? `${list(stuck.map((o) => o.q.n))} ${stuck.length === 1 ? "is" : "are"} stuck. ` : ""}${late.length ? `${late.length} of ${near.length} ${late.length === 1 ? "has" : "have"} slipped before. ` : ""}${old ? `${old.q.n} was announced in ${old.q.ann}${took ? `. Ones of this kind that did open took about ${took[1]} years` : ""}.` : ""}`, on: near.length ? "24 Oct 2026" : "" });

  // 6. What could break it
  const risk = landRisks(c, map);
  const risky = risk.join(". ").replace(/^./, (s) => s.toUpperCase()).replace(/\. ./g, (s) => s.toUpperCase());
  q.push({ id: "break", ask: "What could break it?", state: c.ever >= 15 || risk.length > 1 ? "bad" : risk.length ? "warn" : "good", head: risk.length ? (c.ever >= 5 ? "Water has stood here" : "Check the land") : "Nothing in the land itself",
    text: `${risk.length ? `${risky}. ` : `Only ${c.ever}% has ever been under water since 1984, and ${c.steep}% is steep. `}Court cases, title and land type are not in our records.`, on: "1984 to 2021" });

  /* Where the signals pull apart. */
  const by = Object.fromEntries(q.map((o) => [o.id, o])), clash = [];
  if (rate != null && rate < 40 && roofs > 60) clash.push(`Roofs grew ${roofs}% but the official rate only ${rate}%. Either the register is behind, or buyers are not paying more. Two recent sale deeds would tell you which.`);
  if (rate >= 80 && speed === "Slowing") clash.push(`The official rate rose ${rate}% while building slowed. Some of the rise may already be spent.`);
  if (fast && !causes.length) clash.push("Building is strong but nothing on record explains it. That can be plain town growth, or plots built to sell.");
  const paper = hope.find((o) => o.q.s !== "dropped") || hope[0];
  if (hope.length && fast) clash.push(`Building is ${speed === "Speeding up" ? "speeding up" : speed === "Slowing" ? "still fast" : "steady"} but ${paper.q.n} is ${paper.q.s === "dropped" ? "dropped" : paper.q.s === "stuck" ? "stuck" : "still on paper"}. Some of this building may be a bet on it. Ask what the area has without it.`);
  if (c.size >= 300 && c.open >= 60) clash.push("The new roofs are mostly factories and warehouses. They bring jobs, but house plots beside them may take years to be wanted.");
  if (lay >= 15 && fast) clash.push(`Building is fast, and so is supply: ${n0(lay)} plot layouts in 14 weeks. You would be selling against all of them.`);

  /* The strongest reason not to buy here, worst first. */
  const against = c.ever >= 15 ? `${c.ever}% of this square has been under water, counting rivers and lakes. A cheap plot may be cheap for that reason.`
    : risk.length > 1 ? `${risky}. Land like this can be hard to build on, or to sell.`
    : lay >= 15 ? `${n0(lay)} plot layouts were registered nearby in just 14 weeks. Too many plots can hold prices down for years.`
    : hope.length > made.length ? `More of the projects near here are on paper or stuck than on the ground.`
    : speed === "Slowing" && fast ? `The pace has dropped, from ${n0(c.g1)} acres in three years to ${n0(c.g2)}. That did not mean a stop in our test, but ask why.`
    : !causes.length ? "Nothing on record shows what is driving it. Growth without a known cause can stop without a warning."
    : c.open >= 85 ? "There is open land in every direction. New plots can keep coming, so yours need not get scarce."
    : c.built >= 40 ? `${c.built}% of the square is already built. The cheap stage has probably passed.`
    : tight ? "Most of the open land is gone. Whoever bought early holds it, and will ask for the full price."
    : rate >= 80 ? "The official rate has already jumped, so sellers know what they have."
    : c.size >= 300 ? "The new roofs are mostly factories and warehouses. Homes may come much later, if at all."
    : late.length ? `${late[0].q.n} has slipped before. A price that leans on its opening date can wait with it.`
    : pace < 1.2 ? `Building is steady, not speeding up. If the last three years repeat, that is ${n0(c.g2)} acres, not a boom.`
    : c.trees >= 25 ? `${c.trees}% of the square is under trees. Some of it may be forest or protected land.`
    : "We hold no sale prices, so you could be right about the place and still pay too much.";

  const change = [
    `New photos that show no new roofs since ${z}.`,
    hope.length ? (hope[0].q.s === "dropped" ? `${hope[0].q.n} being revived, with land bought and work started.` : `Work starting at ${hope[0].q.n}, or the project being dropped for good.`) : made.find((o) => o.q.s !== "open") ? `${made.find((o) => o.q.s !== "open").q.n} stopping, or slipping again.` : "A big employer or road being announced, with work on the ground.",
    rate == null ? "Two registered sale deeds from this year, next to what brokers ask." : `Sale deeds from this year well below, or well above, ${rupee(x.rates.m)} a sq ft.`,
  ];
  return { q, clash: clash.slice(0, 3), against, change, four: c.four, n4: c.four ? c.four.reduce((a, b) => a + b, 0) : null };
}
export const MARK = { good: "+", warn: "!", bad: "\u2212", unknown: "?", none: "\u00b7" };
void big;

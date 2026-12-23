/* The arithmetic behind the quote check. No DOM, so it runs in the tests. */
export const AREA = { sqft: 1, cent: 435.6, ground: 2400, sqm: 10.7639104167, sqyd: 9, acre: 43560 };
export const AREA_NAME = { sqft: "sq ft", cent: "cent", ground: "ground", sqm: "sq m", sqyd: "sq yard", acre: "acre" };

const tidy = (text) => String(text ?? "").toLowerCase().replace(/(\d),(?=\d)/g, "$1").replace(/இலட்ச\S*|லட்ச\S*/g, " lakh ").replace(/கோடி\S*/g, " crore ").replace(/ஆயிர\S*/g, " thousand ").replace(/ரூபாய்|ரூ\.?/g, " rs ");
const SIZE = [[1e7, /^(?:crores?|crs?)$/], [1e5, /^(?:lakhs?|lacs?|lkhs?|lks?|l)$/], [1e3, /^(?:thousands?|k)$/]];
const FILLER = /\b(?:rs|inr|rupees?|only|approx|about|around|nego(?:tiable)?|final|total|price|cost|per|each|and|to|sq|ft|feet|sqft|sft|psf|cents?|ground|plot|the|whole|for|a)\b|[₹./\-–~=:@+()\s]/g;

/* "45 lakh", "45L", "1 crore 20 lakh", ".5 cr", "₹4,200", "45 லட்சம்". Returns
 * null for anything it can't read in full, because half a price is worse than
 * none. For "45 to 50 lakhs" it takes the lower figure. */
export function money(text) {
  const t = tidy(text);
  if (/^\s*-/.test(t)) return null;
  const parts = [...t.matchAll(/(\d*\.?\d+)\s*([a-z]+)?/g)].map((m) => {
    const u = SIZE.find(([, re]) => re.test(m[2] || ""));
    return { v: Number(m[1]), u: u ? u[0] : 1, raw: u ? m[0] : m[1], at: m.index };
  });
  if (!parts.length) return null;
  const left = parts.reduce((s, p) => s.replace(p.raw, " "), t).replace(FILLER, "");
  if (/[^\s]/.test(left)) return null;
  let total = parts[0].v * parts[0].u;
  if (parts.length === 2 && parts[0].u === 1 && parts[1].u > 1) total = parts[0].v * parts[1].u; // "45 to 50 lakhs"
  else for (let i = 1; i < parts.length; i++) { if (parts[i].u < parts[i - 1].u && parts[i - 1].u > 1) total += parts[i].v * parts[i].u; else if (!/to|-|–/.test(t)) return null; else break; }
  return total > 0 ? total : null;
}

const UNITS = [
  ["sqft", /(\d+(?:\.\d+)?)\s*(?:sq\.?\s*f(?:ee)?t\.?|sft|sqft|sq\s*feet|square f(?:ee)?t|சதுர ?அடி|சதுரடி)/],
  ["cent", /(\d+(?:\.\d+)?)\s*(?:cents?|சென்ட்)/],
  ["ground", /(\d+(?:\.\d+)?)\s*(?:grounds?|கிரவுண்ட்)/],
  ["acre", /(\d+(?:\.\d+)?)\s*(?:acres?|ஏக்கர்)/],
  ["sqyd", /(\d+(?:\.\d+)?)\s*(?:sq\.?\s*y(?:ar)?ds?|gaj|gajam|square yards?)/],
  ["sqm", /(\d+(?:\.\d+)?)\s*(?:sq\.?\s*m(?:t|tr|eter|etre)?s?\b|square met)/],
];
/* "1200", "1200 sqft", "30x40", "3 cents". unit is null when none was written. */
export function plotSize(text) {
  const low = tidy(text), side = low.match(/(\d{2,3})\s*[x×*]\s*(\d{2,3})(?!\d)/);
  if (side) return { size: side[1] * side[2], unit: "sqft" };
  for (const [unit, re] of UNITS) { const m = low.match(re); if (m) return { size: Number(m[1]), unit }; }
  const only = low.match(/^\s*(\d+(?:\.\d+)?)\s*$/);
  return only && Number(only[1]) > 0 ? { size: Number(only[1]), unit: null } : null;
}

/* Price per sq ft from whatever the broker said. unit is "total" or an AREA key. */
export function perSqft(price, unit, areaSqft) {
  if (!(price > 0)) return null;
  if (unit === "total") return areaSqft > 0 ? price / areaSqft : null;
  return AREA[unit] ? price / AREA[unit] : null;
}

/* Tamil Nadu sale deed: 7% stamp duty and 4% registration fee, charged on the
 * higher of the price paid and the official value. */
export const TN_FEES = { stamp: 0.07, registration: 0.04 };
export function fees(priceTotal, officialTotal, rule = TN_FEES) {
  const on = Math.max(priceTotal || 0, officialTotal || 0);
  return { on, onOfficial: officialTotal > priceTotal, stamp: on * rule.stamp, registration: on * rule.registration, total: on * (rule.stamp + rule.registration) };
}

/* Where a price sits among the village's official street rates. */
export function rank(rates, value) {
  let below = 0;
  for (const r of rates) if (r < value) below++;
  return { below, of: rates.length };
}

/* How sellers' asking prices compared with the official rate of the nearest
 * village, in the Tamil Nadu localities where the repo holds one within 5 km.
 * This says what is asked, not what is fair. scripts/asked_range.mjs works it
 * out and tests/next.test.mjs fails if these numbers drift from it. */
export const ASKED = { places: 427, low: 2.5, mid: 4.2, high: 7.2 };

export function verdict(ask, official) {
  if (!(ask > 0)) return { code: "none" };
  if (!(official > 0)) return { code: "no-rate", ask };
  const ratio = ask / official;
  if (ratio < 0.98) return { code: "below", ask, official, ratio };
  if (ratio < 1.05) return { code: "at", ask, official, ratio };
  return { code: "above", ask, official, ratio, asked: ratio < ASKED.low ? "low" : ratio > ASKED.high ? "high" : "mid" };
}

/* Read a broker's message. Everything happens on the phone; nothing is sent. */
export function parseMessage(text) {
  const t = String(text || "").replace(/\s+/g, " ");
  const low = tidy(t);
  const out = {};
  const range = low.match(/(\d{3,})\s*(?:to|-|–)\s*(\d{3,})\s*(?:sq|sft)/), sized = range ? null : plotSize(low);
  if (range) out.sizes = [Number(range[1]), Number(range[2])];
  if (sized && sized.unit) { out.area = sized.size; out.areaUnit = sized.unit; }
  const per = low.match(/(?:rs\.?|₹|inr)?\s*(\d+(?:\.\d+)?)\s*(k|l|lakhs?|lacs?)?\s*(?:\/-)?\s*(?:\/|per|a)\s*(sq\.?\s*f(?:ee)?t|sft|sqft|cent|ground|acre|sq\.?\s*yard|gaj|sq\.?\s*m)/)
    || low.match(/(?:rs\.?|₹|@)?\s*(\d+(?:\.\d+)?)\s*(k)?\s*(psf)/) || low.match(/@\s*(?:rs\.?|₹)?\s*(\d{3,5})(?!\d)()()/);
  if (per) {
    out.price = money(per[1] + (per[2] || ""));
    out.unit = /acre/.test(per[3]) ? "acre" : /cent/.test(per[3]) ? "cent" : /ground/.test(per[3]) ? "ground" : /yard|gaj/.test(per[3]) ? "sqyd" : /m$/.test(per[3]) ? "sqm" : "sqft";
  } else {
    const tot = low.match(/\d*\.?\d+\s*(?:crores?|crs?\b)(?:\s*(?:and\s*)?\d+(?:\.\d+)?\s*(?:lakhs?|lacs?|l\b))?|(?:\d+(?:\.\d+)?\s*(?:to|-|–)\s*)?\d*\.?\d+\s*(?:lakhs?|lacs?|lkhs?|lks?\b|l\b)/) || low.match(/(?:rs\.?|₹|price\s*:?)\s*(\d{5,})/);
    if (tot) { out.price = money(tot[1] || tot[0]); out.unit = "total"; }
  }
  // A place is most often after "at", "in" or "near", or before "plot(s)".
  const at = t.match(/\b(?:at|in|near|@|location\s*:?|place\s*:?)\s+([A-Za-z][A-Za-z .]{3,28}?)(?=[,.;:!\n|(@]|\s+@|\s+(?:for|near|on|with|only|dtcp|cmda|price|rs|₹|\d)|$)/i);
  if (at) out.place = at[1].trim();
  else { // "Coimbatore plot ..." or "3 cents plot Coimbatore Saravanampatti price ..."
    const by = t.match(/\bplots?\s+(?!for\b|size\b|area\b|price\b|rs\b)([A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{3,})?)/) || t.match(/^([A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{3,})?)\s+plots?\b/);
    if (by && !/^(dtcp|cmda|rera|approved|residential|villa|premium|corner|new)/i.test(by[1])) out.place = by[1];
  }
  return out;
}

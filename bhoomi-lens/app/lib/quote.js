/* The arithmetic behind the quote check. No DOM, so it runs in the tests. */
export const AREA = { sqft: 1, cent: 435.6, ground: 2400, sqm: 10.7639104167, sqyd: 9, acre: 43560 };
export const AREA_NAME = { sqft: "sq ft", cent: "cent", ground: "ground", sqm: "sq m", sqyd: "sq yard", acre: "acre" };

/* "45 lakh", "45L", "1.2 cr", "₹4,200", "5400000" */
export function money(text) {
  const m = String(text ?? "").toLowerCase().replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|lac|l\b|k\b|thousand)?/);
  if (!m) return null;
  const u = m[2] || "";
  const mul = /^cr/.test(u) ? 1e7 : /^l/.test(u) ? 1e5 : /^(k|thousand)/.test(u) ? 1e3 : 1;
  const v = Number(m[1]) * mul;
  return v > 0 ? v : null;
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

/* How sellers' asking prices compared with the village's typical official rate,
 * in the 140 Tamil Nadu places where the repo holds a dated asking price and an
 * official rate within 5 km. Asking prices, so this says what is asked, not what
 * is fair. tests/next.test.mjs recomputes it from the raw rows. */
export const ASKED = { places: 140, low: 2.5, mid: 4, high: 7.8 };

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
  const low = t.toLowerCase().replace(/(\d),(?=\d)/g, "$1");
  const out = {};
  const U = [
    ["sqft", /(\d+(?:\.\d+)?)\s*(?:sq\.?\s*f(?:ee)?t\.?|sft|sqft|sq\s*feet|square f(?:ee)?t|சதுர ?அடி|சதுரடி)/],
    ["cent", /(\d+(?:\.\d+)?)\s*(?:cents?|சென்ட்)/],
    ["ground", /(\d+(?:\.\d+)?)\s*(?:grounds?|கிரவுண்ட்)/],
    ["sqyd", /(\d+(?:\.\d+)?)\s*(?:sq\.?\s*y(?:ar)?ds?|gaj|gajam|square yards?)/],
    ["sqm", /(\d+(?:\.\d+)?)\s*(?:sq\.?\s*m(?:t|tr|eter|etre)?s?\b|square met)/],
  ];
  const side = low.match(/(\d{2,3})\s*[x×*]\s*(\d{2,3})(?!\d)/);
  for (const [u, re] of U) { const m = low.match(re); if (m) { out.area = Number(m[1]); out.areaUnit = u; break; } }
  if (!out.area && side) { out.area = side[1] * side[2]; out.areaUnit = "sqft"; }
  const per = low.match(/(?:rs\.?|₹|inr)?\s*(\d+(?:\.\d+)?)\s*(k|l|lakhs?|lacs?)?\s*(?:\/-)?\s*(?:\/|per|a)\s*(sq\.?\s*f(?:ee)?t|sft|sqft|cent|ground|sq\.?\s*yard|gaj|sq\.?\s*m)/);
  if (per) {
    out.price = money(per[1] + (per[2] || ""));
    out.unit = /cent/.test(per[3]) ? "cent" : /ground/.test(per[3]) ? "ground" : /yard|gaj/.test(per[3]) ? "sqyd" : /m$/.test(per[3]) ? "sqm" : "sqft";
  } else {
    const tot = low.match(/(\d+(?:\.\d+)?)\s*(crores?|cr\b|lakhs?|lacs?|lac\b|l\b)/) || low.match(/(?:rs\.?|₹|price\s*:?)\s*(\d{5,})/);
    if (tot) { out.price = money(tot[1] + (tot[2] || "")); out.unit = "total"; }
  }
  // A place is most often after "at", "in" or "near", or before "plot(s)".
  const at = t.match(/\b(?:at|in|near|@|location\s*:?|place\s*:?)\s+([A-Za-z][A-Za-z .]{3,28}?)(?=[,.;:!\n|(]|\s+(?:for|near|on|with|only|dtcp|cmda|price|rs|₹|\d)|$)/i);
  if (at) out.place = at[1].trim();
  return out;
}

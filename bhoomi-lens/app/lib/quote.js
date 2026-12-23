/* The arithmetic and the reading behind the quote check. No DOM, so it runs in the tests. */
import { queryKeys, words } from "./sound.js";

/* Units with one size wherever they are used. The rest are in LOCAL below. */
export const AREA = { sqft: 1, cent: 435.6, ground: 2400, sqm: 10.7639104167, sqyd: 9, acre: 43560, decimal: 435.6, gaj: 9, var: 9, guntha: 1089, hectare: 107639.104167 };
/* Units whose size depends on the state, and often on the district. Their
 * sizes and sources are in data/next/units.json. */
export const LOCAL = ["katha", "dhur", "bigha", "biswa", "kanal", "marla", "ankanam", "lessa", "chatak", "nali"];
export const AREA_NAME = { sqft: "sq ft", cent: "cent", ground: "ground", sqm: "sq m", sqyd: "sq yard", acre: "acre", decimal: "decimal", gaj: "gaj", var: "vaar", guntha: "guntha", hectare: "hectare", katha: "katha", dhur: "dhur", bigha: "bigha", biswa: "biswa", kanal: "kanal", marla: "marla", ankanam: "ankanam", lessa: "lessa", chatak: "chatak", nali: "nali" };
const aOr = (w) => (/^[aeiou]/.test(w) ? "an " : "a ") + w;
export const oneOf = (unit) => aOr(AREA_NAME[unit]);
export const count = (n, unit) => `${n} ${AREA_NAME[unit]}${n !== 1 && ["cent", "ground", "sqyd", "acre", "decimal", "hectare"].includes(unit) ? "s" : ""}`;

const tidy = (text) => String(text ?? "").toLowerCase().replace(/(\d),(?=\d)/g, "$1").replace(/இலட்ச\S*|லட்ச\S*|लाख/g, " lakh ").replace(/கோடி\S*|करोड़|करोड़|करोड/g, " crore ").replace(/ஆயிர\S*|हज़ार|हज़ार|हजार/g, " thousand ").replace(/ரூபாய்|ரூ\.?|रुपये|रुपए|रु\.?/g, " rs ");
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

const UNIT_WORDS = {
  sqft: "sq\\.?\\s*f(?:ee)?t\\.?|sft|square f(?:ee|oo)?t|சதுர ?அடி|சதுரடி|वर्ग ?फ(?:ी|ि|ु|़ी)ट",
  cent: "cents?|சென்ட்", ground: "grounds?|கிரவுண்ட்", acre: "acres?|ஏக்கர்|एकड़|एकड",
  sqyd: "sq\\.?\\s*y(?:ar)?ds?|square yards?|वर्ग ?गज", sqm: "sq\\.?\\s*m(?:t|tr|eter|etre)?s?|square met(?:er|re)s?",
  gaj: "gajams?|gajalu|gaj|gaz|गज", var: "vaars?|vars?|waar", decimal: "dismils?|dismals?|dismill?|disimils?|decimals?|decimils?|sh?atak|डिसमिल|डेसिमल",
  guntha: "gunthas?|guntas?|gunth|गुंठा|गुंठे", hectare: "hectares?|हेक्टेयर",
  katha: "kath+as?|katt+h?as?|kat+has?|cott?ahs?|कट्ठा|कठ्ठा|काठा|কাঠা", dhur: "dhurs?|धुर|धूर", bigha: "big+has?|beeghas?|vighas?|बीघा|बिगहा|বিঘা|વીઘા",
  biswa: "bisw?as?|biswas|बिस्वा", kanal: "kanals?|कनाल", marla: "marlas?|मरला", ankanam: "ankanams?|ankanas?", lessa: "less?as?|lechas?", chatak: "chh?at+aks?", nali: "nal+is?|नाली",
};
const END = "(?![a-z])", ANY = Object.values(UNIT_WORDS).join("|");
const UNITS = Object.entries(UNIT_WORDS).map(([unit, w]) => [unit, new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${w})${END}`), new RegExp(`^(?:${w})$`)]);
const unitOf = (word) => UNITS.find(([, , re]) => re.test(word.trim()))?.[0];
/* Second parts people add: "1 katha 10 dhur", "2 kanal 5 marla". */
const PART = { dhur: ["katha", 20], marla: ["kanal", 20], biswa: ["bigha", 20], cent: ["acre", 100], guntha: ["acre", 40], decimal: ["acre", 100] };

/* "1200", "1200 sqft", "30x40", "3 cents", "2 katha". unit is null when none was written. */
export function plotSize(text) {
  const low = tidy(text), side = low.match(/(\d{2,3})\s*[x×*]\s*(\d{2,3})(?!\d)/);
  if (side) return { size: side[1] * side[2], unit: "sqft" };
  const all = UNITS.map(([unit, re]) => { const m = low.match(re); return m && { size: Number(m[1]), unit, at: m.index, end: m.index + m[0].length }; }).filter((m) => m && m.size > 0).sort((a, b) => a.at - b.at);
  const first = all.find((m) => m.unit === "sqft") || all[0];
  if (first) {
    const more = all.find((m) => PART[m.unit]?.[0] === first.unit && m.at >= first.end && m.at - first.end < 6);
    return { size: more ? first.size + more.size / PART[more.unit][1] : first.size, unit: first.unit };
  }
  const only = low.match(/^\s*(\d+(?:\.\d+)?)\s*$/);
  return only && Number(only[1]) > 0 ? { size: Number(only[1]), unit: null } : null;
}

/* What one unit measures in one place. sure is "set" (one size), "usual" (a
 * common size the buyer has to confirm) or "ask" (no size we can stand behind). */
export function unitSize(unit, state, district, data) {
  if (AREA[unit]) return { ft: AREA[unit], sure: "set" };
  const s = data?.states?.[state]?.units?.[unit];
  if (!s) return { ft: null, sure: "ask", alt: [], note: state ? `We found no reliable size for ${oneOf(unit)} in ${state}.` : `The size of ${oneOf(unit)} depends on the state.`, src: null };
  const own = s.d?.[district], ft = own ? own[0] : s.ft, src = data.sources[own ? own[1] : s.src];
  const alt = [...new Set([s.ft, ...(s.alt || [])])].filter((v) => v && v !== ft);
  return { ft, sure: s.sure, alt, note: s.note || "", src, at: own ? district : s.at || state };
}

/* Price per sq ft from whatever the broker said. unit is "total" or a unit;
 * a unit that differs by state needs its size passed in. */
export function perSqft(price, unit, areaSqft, unitFt = AREA[unit]) {
  if (!(price > 0)) return null;
  if (unit === "total") return areaSqft > 0 ? price / areaSqft : null;
  return unitFt > 0 ? price / unitFt : null;
}

/* "58" after a first price of 62 lakh means 58 lakh. The scale that lands
 * nearest the old price wins, and the screen shows how it was read. */
export function newPrice(text, was) {
  const v = money(text);
  if (!v || !(was > 0) || !/^\s*(?:₹|rs\.?)?\s*[\d,.]+\s*$/i.test(String(text)) || v >= was / 20) return v;
  return [1, 1e3, 1e5, 1e7].map((k) => v * k).sort((a, b) => Math.abs(Math.log(a / was)) - Math.abs(Math.log(b / was)))[0];
}

/* A very wide band, only to catch a slip. Farm land can be a few rupees a sq ft
 * and the dearest city plots tens of thousands. It is not a view on any price. */
export const SANE = { low: 5, high: 60000 };
export const odd = (ask) => (!(ask > 0) ? "" : ask < SANE.low ? "low" : ask > SANE.high ? "high" : "");
/* The slips that would explain an odd figure: a wrong unit, or lakh typed twice
 * or left out. Each fix is a patch to the quote. sizes maps unit to sq ft. */
export function slips({ price, unit, size, areaUnit, sizes }, units) {
  const out = [], add = (patch, ask) => { if (ask >= 50 && ask <= 30000 && out.length < 3) out.push({ ...patch, ask }); };
  const ft = size * sizes[areaUnit];
  if (unit === "total" && size > 0) for (const u of units) if (u !== areaUnit && sizes[u] > 0) add({ areaUnit: u }, price / (size * sizes[u]));
  if (unit !== "total" && ft > 0) add({ unit: "total" }, price / ft);
  for (const k of [1e-5, 1e5, 1e-3, 1e3]) add({ price: price * k }, perSqft(price * k, unit, ft, sizes[unit]));
  return out;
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

/* Where a ratio sits in the range of asking prices: which quarter, and how far
 * along a bar of four equal quarters. It describes what is asked, no more. */
export const QUARTERS = ["a smaller gap than three in four sellers ask", "a gap that is common among sellers, on the smaller side", "a gap that is common among sellers, on the bigger side", "a bigger gap than three in four sellers ask"];
export function position(ratio, r = ASKED) {
  const cut = [1, r.low, r.mid, r.high, r.high * 2], q = ratio < r.low ? 0 : ratio < r.mid ? 1 : ratio <= r.high ? 2 : 3;
  const along = Math.min(1, Math.max(0, (ratio - cut[q]) / (cut[q + 1] - cut[q])));
  return { q, at: (q + along) / 4, text: QUARTERS[q] };
}

/* Official rates outside Tamil Nadu can slot in here: return { perSqft, label,
 * date, url } for a place whose rate in force is on file. None is yet. */
export function officialRate(state, district, place) { // eslint-disable-line no-unused-vars
  return null;
}

/* Lines brokers use to hurry a buyer, and what to say back. */
const NUMBERED = /(?:cmda|dtcp|rera|approv\w*|lp|ppd)[^,;\n]{0,24}?(?:\b[\w]*\d+[\w.-]*\/[\w/.-]+|\b(?:no|number|id)\b[\s.:#-]*[a-z]*\d{3,9}(?!\d)|\b[a-z]{1,4}\/[\w/.-]*\d)/;
const PRESS = [
  ["token", /\btoken|\badvance\b|டோக்கன்|அட்வான்ஸ்|टोकन|बयाना/, "Token today", "Pay nothing until you hold copies of the deed and the encumbrance certificate, and you have read them at home."],
  ["parties", /(?:\d+|two|three|many|other|more|another)\s*(?:part(?:y|ies)|buyers?|customers?|clients?)\b|part(?:y|ies)\s+(?:is |are )?(?:ready|waiting|coming)/, "Other buyers waiting", "You can't check this, so don't let it set your pace. Ask for the papers all the same."],
  ["final", /\bfinal\b|\bfixed (?:price|rate)|non.?nego|no (?:bargain|nego)|last price|\bfirm\b|फाइनल/, "Final price", "It is final only for today. Ask what the last two plots on this road were registered for."],
  ["last", /last (?:\w+ )?(?:plot|unit|site|piece)|only (?:\d+|one|two|few) (?:\w+ )?(?:plots?|units?|sites?|left)|few (?:plots?|units?) left|limited (?:plots?|units?|offer)/, "Last plot", "Ask to see the approved layout plan with the sold plots marked, and their deed numbers."],
  ["rising", /(?:price|rate|cost)s?\b[^.\n]{0,24}(?:going up|go up|increas|hike|rais|rise|double)|(?:increas|hike|going up)[^.\n]{0,24}(?:tomorrow|next|soon|monday|week|month)|offer (?:ends|till|valid|only)/, "Price going up", "Ask for the new price list with its date in writing. A real increase will still be there after you check the papers."],
  ["growth", /assured|guarant|appreciat|double in|good (?:returns?|investment)|high returns?/, "It will grow", "Nobody can know that. Ask them to write the promise down and sign it."],
  ["loan", /bank loan|loan (?:available|approved|facility|eligible)|approved by (?:sbi|hdfc|bank)/, "Bank loan available", "A lender checks for its own risk, not yours. Have your own lawyer read the papers."],
];
const APPROVER = [
  ["cmda", /\bcmda\b/, "CMDA approved", "Ask for the approval number and check it on the CMDA site yourself.", "https://www.cmdachennai.gov.in/"],
  ["dtcp", /\bdtcp\b/, "DTCP approved", "Ask for the approval number and the approved plan, and check that your plot number is on it."],
  ["rera", /\brera\b/, "RERA registered", "Ask for the RERA number and look it up on your state's RERA site yourself."],
  ["approved", /\bapproved\b/, "Approved", "Ask who approved it, and for the approval number and the plan."],
];
export function pressure(text) {
  const low = tidy(text), out = PRESS.filter((p) => p[1].test(low)).map(([id, , said, reply]) => ({ id, said, reply }));
  if (!NUMBERED.test(low)) {
    const named = APPROVER.slice(0, 3).filter((p) => p[1].test(low));
    for (const [id, , said, reply, url] of named.length ? named : APPROVER.slice(3).filter((p) => p[1].test(low.replace(/(?:loan|bank|sbi|hdfc)\s+approved|approved\s+by\s+(?:sbi|hdfc|\w*\s*bank)/g, "")))) out.push({ id, said, reply, ...(url ? { url } : {}) });
  }
  return out;
}
/* The one thing to say aloud. */
export function sayLine(ids = []) {
  const token = ids.includes("token");
  return {
    en: token ? "No token today. Show me two sale deeds from this road." : "First show me two sale deeds from this road.",
    ta: token ? "இன்று டோக்கன் இல்லை. இந்தச் சாலையில் பதிவான இரண்டு கிரயப் பத்திரங்களைக் காட்டுங்கள்." : "முதலில் இந்தச் சாலையில் பதிவான இரண்டு கிரயப் பத்திரங்களைக் காட்டுங்கள்.",
    hi: token ? "आज टोकन नहीं। इसी सड़क की दो रजिस्ट्री दिखाइए।" : "पहले इसी सड़क की दो रजिस्ट्री दिखाइए।",
  };
}

/* Words that name a landmark, never the place itself. */
const LANDMARK = /\b(?:bus|stand|stop|railway|station|metro|school|college|hospital|temple|church|mosque|kovil|market|airport|highway|toll|gate|bank|hotel|mall|tank|lake|river|bridge|junction|signal|petrol|bunk|office|park|main road|road|street)\b/i;
const PER = new RegExp(`(?:rs\\.?|₹|inr)?\\s*(\\d+(?:\\.\\d+)?)\\s*(k|l|lakhs?|lacs?|crores?|cr|thousand)?\\s*(?:\\/-)?\\s*(?:\\/|per\\s|each\\s|a\\s)\\s*(${ANY})${END}`);
const TOTAL = /\d*\.?\d+\s*(?:crores?|crs?\b)(?:\s*(?:and\s*)?\d+(?:\.\d+)?\s*(?:lakhs?|lacs?|l\b))?|(?:\d+(?:\.\d+)?\s*(?:to|-|–)\s*)?\d*\.?\d+\s*(?:lakhs?|lacs?|lkhs?|lks?\b|l\b)/g;

/* Read a broker's message. Everything happens on the phone; nothing is sent. */
export function parseMessage(text) {
  const t = String(text || "").replace(/\s+/g, " ");
  const low = tidy(t);
  const out = {};
  const range = low.match(/(\d{3,})\s*(?:to|-|–)\s*(\d{3,})\s*(?:sq|sft)/), sized = range ? null : plotSize(low);
  if (range) out.sizes = [Number(range[1]), Number(range[2])];
  if (sized && sized.unit) { out.area = sized.size; out.areaUnit = sized.unit; }
  const per = low.match(PER) || low.match(/(?:rs\.?|₹|@)?\s*(\d+(?:\.\d+)?)\s*(k)?\s*(psf)/) || low.match(/@\s*(?:rs\.?|₹)?\s*(\d{3,5})(?!\d)()()/);
  if (per) {
    out.price = money(per[1] + (per[2] || ""));
    out.unit = unitOf(per[3] || "") || "sqft";
  } else {
    const all = [...low.matchAll(TOTAL)].filter((m) => !/(?:token|advance|loan|emi|booking)\W*(?:\w+\W+){0,2}$/.test(low.slice(0, m.index)) && !/^\W*(?:as\s+)?(?:token|advance|loan)(?!\W*(?:\w+\W+)?\d)/.test(low.slice(m.index + m[0].length)));
    const tot = all[0] || low.match(/(?:rs\.?|₹|price\s*:?)\s*(\d{5,})/);
    if (tot) { out.price = money(tot[1] || tot[0]); out.unit = "total"; }
  }
  // A place is most often after "at", "in" or "near", or before "plot(s)".
  const at = [...t.matchAll(/\b(?:at|in|near|@|location\s*:?|place\s*:?)\s+([A-Za-z][A-Za-z .]{3,28}?)(?=[,.;:!\n|(@]|\s+@|\s+(?:for|near|on|with|only|dtcp|cmda|price|rs|₹|\d)|$)/gi)].find((m) => !LANDMARK.test(m[1]));
  if (at) out.place = at[1].trim();
  else { // "Coimbatore plot ..." or "3 cents plot Coimbatore Saravanampatti price ..."
    const by = t.match(/\bplots?\s+(?!for\b|size\b|area\b|price\b|rs\b)([A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{3,})?)/) || t.match(/^([A-Z][a-z]{3,}(?:\s+[A-Z][a-z]{3,})?)\s+plots?\b/);
    if (by && !/^(dtcp|cmda|rera|approved|residential|villa|premium|corner|new)/i.test(by[1])) out.place = by[1];
  }
  out.said = pressure(text);
  return out;
}

/* ---- Finding the place ----
 * Every word and pair of words in the message is tried against the known names.
 * A landmark or an ordinary word is never offered as a place. */
const STOP = new Set(("a an and are as at be by for from has have i in is it its me my no not of on only or our so that the there this to up us was we will with you your very near nearby opp opposite behind beside next close towards along off within inside just km kms mins min minutes minute meters metres mtr feet foot ft " +
  "hi hello hai dear mam maam madam sir bro ji anna akka good morning evening thanks thank please pls plz kindly call contact whatsapp msg message number details detail info interested serious genuine owner owners direct broker brokers agent party parties buyer buyers seller customer ready waiting urgent immediate sale sell selling buy buying purchase available availability offer today tomorrow tonight now token advance booking book final last fixed price prices rate rates cost total whole per each lakh lakhs lac lacs crore crores cr rs inr rupees nego negotiable slightly less more going hike increase " +
  "plot plots land lands site sites house houses home villa villas flat flats property layout project phase sector block ward corner road roads street facing face east west north south eastern western northern southern main cross wide width tar black top size sq sqft sft area dimension dimensions gated community compound wall security water eb electricity current connection drainage park clear title patta chitta ec documents document papers legal approved approval cmda dtcp rera hmda bda bmrda residential commercial agricultural agri farm industrial semi furnished new old big small best prime location place spot investment appreciation returns loan bank facility emi walkable distance drive " +
  "bus stand stop railway station metro train school schools college colleges hospital hospitals temple church mosque kovil market airport highway bypass toll gate hotel mall tank lake river bridge junction signal petrol bunk office company companies factory it hub university stadium ring outer inner omr ecr gst nh sh " +
  "one two three four five six seven eight nine ten first second third all any both full half free extra also but if then after before month week day year years time date send photo photos video map google hai ka ki ke ko se me mein par aur bas abhi chahiye zameen jameen dukan paas pas wala wali").split(" "));
const STREETY = new Set(["nagar", "colony", "street", "road", "avenue", "garden", "gardens", "layout", "enclave", "city", "salai", "theru", "cross", "extension", "towers", "phase"]);
/* Spellings meet halfway: "Guduvanchery" and "Guduvancheri", "Thirupur" and "Tiruppur". */
export const plain = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "").replace(/zh/g, "l").replace(/ck/g, "k").replace(/([bcdgkpst])h/g, "$1").replace(/ee|ie/g, "i").replace(/oo|ou/g, "u").replace(/w/g, "v").replace(/y/g, "i").replace(/(.)\1+/g, "$1");
export function alike(a, b) {
  const x = plain(a), y = plain(b), n = x.length, m = y.length;
  if (!n || !m) return 0;
  let row = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) { const r = [i]; for (let j = 1; j <= m; j++) r[j] = Math.min(row[j] + 1, r[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); row = r; }
  return 1 - row[m] / Math.max(n, m);
}
const joined = (keys) => keys.filter((k) => !/^[=~#]/.test(k)).join("");

/* Runs of ordinary words, one to three long, that could be a name. */
export function phrases(text) {
  const units = new RegExp(`\\d[\\d.,]*\\s*(?:${ANY}|lakhs?|lacs?|crores?|cr|l|k)?${END}`, "gi");
  const out = [], seen = new Set();
  for (const part of String(text || "").replace(/(\d),(?=\d)/g, "$1").replace(units, " | ").replace(/இ?லட்ச\S*|கோடி\S*|ஆயிர\S*|சதுர\S*|அடி|சென்ட்|கிரவுண்ட்|ஏக்கர்|மனை\S*|விலை|விற்பனை\S*|ரூபாய்|டோக்கன்|அருகில்|लाख|करोड़?/g, " | ").split(/[|,.;:!?()[\]{}*_"“”/\\\n@&+\-–]+/)) {
    const ws = part.split(/\s+/).filter(Boolean), run = [];
    let near = false;
    const flush = () => {
      for (let i = 0; i < run.length; i++) for (let n = Math.min(3, run.length - i); n > 0; n--) {
        const t = run.slice(i, i + n), after = (run[i + n] || run.after || "").toLowerCase();
        if (n < 2 && STREETY.has(after)) continue;
        if (STREETY.has(t[0].toLowerCase())) continue;
        const name = t.join(" "), key = joined(queryKeys(name));
        if (!key || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase()); out.push({ name, n, near, key, tamil: /[\u0b80-\u0bff]/.test(name) });
      }
      run.length = 0; run.after = "";
    };
    for (const w of ws) {
      const low = w.toLowerCase().replace(/[^a-z\u0900-\u0dff']/g, "");
      if (!low || low.length < 3 || STOP.has(low) || unitOf(low)) {
        run.after = low; flush();
        near = /^(?:near|nearby|opp|opposite|behind|beside|next|close|towards|from)$/.test(low) || (near && /^(?:to|the|by)$/.test(low));
      } else run.push(w);
    }
    flush();
  }
  return out;
}

/* Towns, districts and states of the whole country, from units.json. */
let table = null;
function country(data) {
  if (table?.data === data) return table.by;
  const by = new Map(), put = (name, o) => { const k = plain(name); if (k.length > 2) by.set(k, [...(by.get(k) || []), o]); };
  for (const [s, ds] of Object.entries(data.towns)) {
    put(s, { s, w: 3 });
    for (const [d, names] of Object.entries(ds)) { put(d, { s, d, w: 2 }); for (const n of names.split("|")) put(n, { s, d, n, w: 1.5 }); }
  }
  for (const [k, v] of Object.entries(data.also)) for (const o of by.get(plain(v)) || []) put(k, o);
  table = { data, by };
  return by;
}
/* Planning bodies that belong to one state. */
const BODY = { hmda: "Telangana", hsvp: "Haryana", gmada: "Punjab", puda: "Punjab", cidco: "Maharashtra", pmrda: "Maharashtra", mhada: "Maharashtra", crda: "Andhra Pradesh", apcrda: "Andhra Pradesh", vmrda: "Andhra Pradesh", bmrda: "Karnataka", bbmp: "Karnataka", hidco: "West Bengal", kmda: "West Bengal", muda: "Karnataka" };
const INITIALS = { UP: "Uttar Pradesh", MP: "Madhya Pradesh", AP: "Andhra Pradesh", HP: "Himachal Pradesh", WB: "West Bengal", TN: "Tamil Nadu", UK: "Uttarakhand" };

/* Which state is it, and which town there? Returns { state, district, town }
 * when one state is clear, { options } when the same name exists in several,
 * and { state: "" , outside } when only the unit gives it away. sure is false
 * when a Tamil Nadu village of that name should be looked for first. */
export function findState(text, data) {
  const by = country(data), votes = new Map(), hits = [];
  for (const p of phrases(text)) {
    let found = by.get(plain(p.name));
    if (!found && plain(p.name).length >= 7) { const near = [...by.keys()].filter((k) => Math.abs(k.length - plain(p.name).length) < 2 && k[0] === plain(p.name)[0] && alike(k, p.name) >= 0.87); if (near.length === 1) found = by.get(near[0]); }
    for (const f of found || []) hits.push({ ...f, w: f.w - (p.near ? 0.1 : 0) + (p.n - 1) * 0.1, said: p.name });
  }
  if (/[a-z]/.test(text)) for (const m of String(text).matchAll(/\b[A-Z]{2}\b/g)) if (INITIALS[m[0]]) hits.push({ s: INITIALS[m[0]], w: 3, said: m[0] });
  for (const w of words(text)) if (BODY[w]) hits.push({ s: BODY[w], w: 2.1, said: w });
  const kinds = {};
  for (const h of hits) { const k = h.s + (h.n ? "n" : h.d ? "d" : "s"); if (!(kinds[k] > h.w)) kinds[k] = h.w; }
  for (const [k, w] of Object.entries(kinds)) votes.set(k.slice(0, -1), (votes.get(k.slice(0, -1)) || 0) + w);
  const low = tidy(text), units = LOCAL.concat("decimal", "gaj", "var", "guntha").filter((u) => new RegExp(`(?:\\d\\s*|\\/|per\\s+|a\\s+|\\s)(?:${UNIT_WORDS[u]})${END}`).test(low));
  const local = units.filter((u) => LOCAL.includes(u));
  for (const s of votes.keys()) if (local.length && s !== "Tamil Nadu") votes.set(s, votes.get(s) + (local.some((u) => data.states[s]?.units?.[u]) ? 1 : 0));
  const home = "Tamil Nadu", tn = (votes.get(home) || 0) + (/\bcmda\b/.test(low) ? 3 : 0) + (/[\u0b80-\u0bff]/.test(text) ? 3 : 0) + (/\bpatta\b|\d\s*grounds?\b/.test(low) ? 1 : 0);
  const rest = [...votes].filter(([s]) => s !== home).sort((a, b) => b[1] - a[1]);
  if (!rest.length || (tn >= rest[0][1] && !local.length)) return local.length || (units.includes("decimal") && !tn) ? { state: "", outside: true, sure: true } : { state: home, sure: tn > 0, tn: hits.filter((h) => h.s === home) };
  const best = rest.filter(([, w]) => w > rest[0][1] - 0.3).map(([s]) => s);
  const of = (s) => {
    const mine = hits.filter((h) => h.s === s).sort((a, b) => b.w - a.w), dist = mine.find((h) => h.d && !h.n)?.d;
    const town = mine.filter((h) => h.n && plain(h.n) !== plain(dist)).sort((a, b) => (b.d === dist) - (a.d === dist))[0] || mine.find((h) => h.n && (!dist || h.d === dist));
    return { state: s, district: town?.d || dist || "", town: town?.n || "" };
  };
  if (best.length > 1) return { options: best.slice(0, 5).map(of), sure: rest[0][1] >= 1.9 };
  return { ...of(best[0]), outside: true, sure: rest[0][1] >= 1.8 };
}

/* An index that grows as village rows arrive. rows need key, name, district,
 * officeName and streets; latin(row) gives the Latin spellings, asked for only
 * when the sound matches. */
export function villageIndex(latin) {
  const by = new Map(), first = new Map(), offices = new Map();
  const put = (m, k, v) => { if (!k) return; const a = m.get(k); if (!a) m.set(k, [v]); else if (a[a.length - 1] !== v) a.push(v); };
  const base = (n) => n.replace(/[\s_-]*(?:\b[A-Za-z]\b|\d+|\(.*)$/, "").trim();
  return {
    size: 0,
    add(v) {
      this.size++;
      for (const k of v.key.split(" / ")) {
        const parts = k.split(" ").filter((x, i) => !i || x.length > 1);
        put(by, joined(parts), v); if (parts.length > 1) put(first, parts[0], v);
      }
      if (v.officeName) { let o = offices.get(v.officeName); if (!o) offices.set(v.officeName, (o = { key: queryKeys(v.officeName).join(""), rows: [] })); o.rows.push(v); }
    },
    match(text, hint = {}) {
      const zone = /\bcmda\b/i.test(text) ? ["Chennai", "Chengalpattu", "Kancheepuram", "Tiruvallur", "Ranipet"] : null;
      const tn = hint.tn || [], dists = tn.filter((h) => h.d && !h.n), towns = tn.filter((h) => h.n), all = phrases(text);
      const inDist = (v) => dists.some((h) => alike(h.d, v.district) > 0.75);
      let best = [];
      for (const p of all) {
        if (dists.some((h) => plain(h.said) === plain(p.name)) && all.some((o) => !o.name.includes(p.name) && !p.name.includes(o.name) && (by.get(o.key) || []).some(inDist))) continue; // "Coimbatore" beside a village name only says where
        const town = towns.filter((h) => plain(h.said) === plain(p.name)), home = (v) => town.some((h) => alike(h.d, v.district) > 0.75);
        for (const [rows, w] of [[by.get(p.key), 1], [p.n === 1 ? first.get(p.key) : null, 0.72]]) for (const v of rows || []) {
          if (dists.length && !inDist(v)) continue;
          if (w < 1 && p.key.length < 4 && !home(v)) continue;
          const here = v.name.replace(/\s/g, "");
          const sim = p.tamil ? (here.startsWith(p.name.replace(/\s/g, "")) ? 1 : 0.6) : Math.max(...latin(v).map((n) => alike(p.name, w < 1 ? n.split(" ")[0] : base(n))));
          if (sim < (p.key.length > 4 ? 0.5 : p.key.length === 4 ? 0.6 : 0.75) || (town.length && !home(v) && sim < 0.9)) continue;
          best.push({ v, sim, said: p.name, key: p.key, s: w + sim * 0.4 + p.n * 0.15 - (p.near ? 0.2 : 0) + (home(v) ? 0.1 : 0) + (zone ? (zone.includes(v.district) ? 0.3 : -0.3) : 0) });
        }
      }
      best.sort((a, b) => b.s - a.s || b.v.streets - a.v.streets);
      if (best.some((b) => b.sim >= 0.95)) best = best.filter((b) => b.sim >= 0.9 || b.said !== best.find((x) => x.sim >= 0.95).said);
      const seen = new Set();
      best = best.filter((b) => !seen.has(b.v) && seen.add(b.v) && b.s > best[0].s - 0.18);
      if (!best.length) {
        for (const p of all) for (const o of offices.values()) if (p.key.length > 2 && o.key === p.key && (p.tamil || Math.max(...latin({ name: o.rows[0].officeName }).map((n) => alike(p.name, n))) >= 0.6) && (!dists.length || o.rows.some(inDist))) return { v: null, town: p.name, others: o.rows.slice(0, 6), clear: false };
        return null;
      }
      best.sort((a, b) => b.v.streets - a.v.streets);
      const [top, two] = best, parts = best.filter((b) => b.v.district === top.v.district && b.key === top.key && base(b.v.name) === base(top.v.name)).length > 1;
      return { v: top.v, others: best.slice(1, 6).map((b) => b.v), parts, clear: !two || top.v.streets >= two.v.streets * 6 || best.every((b) => b === top || top.v.streets >= b.v.streets * 6 || (parts && b.v.district === top.v.district && base(b.v.name) === base(top.v.name))) };
    },
  };
}

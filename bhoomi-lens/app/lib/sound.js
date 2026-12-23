/* Cross-script search keys.
 *
 * The street registers are written in Tamil, English, or a mix of both, and
 * buyers type names the way a broker says them. sound() reduces either script
 * to the same consonant skeleton, so "Chitlapakkam", "Sittalapakkam" and
 * "சிட்லப்பாக்கம்" all meet at "STLPKM".
 *
 * Pure functions, shared by the browser and the build script.
 */
const TA = {
  "க": "K", "ங": "N", "ச": "S", "ஜ": "S", "ஸ": "S", "ஷ": "S", "ஶ": "S", "ஞ": "N",
  "ட": "T", "ண": "N", "த": "T", "ந": "N", "ன": "N", "ப": "P", "ம": "M", "ய": "",
  "ர": "R", "ற": "R", "ல": "L", "ள": "L", "ழ": "L", "வ": "V", "ஹ": "",
};
const TA_VOWEL = /[அ-ஔ]/;
const PULLI = "்";

/* Words brokers and registers swap freely. */
const SAME = new Map(Object.entries({
  street: "#ST", st: "#ST", str: "#ST", theru: "#ST", "தெரு": "#ST", "தெ": "#ST", "ஸ்ட்ரீட்": "#ST",
  road: "#RD", rd: "#RD", salai: "#RD", "ரோடு": "#RD", "சாலை": "#RD",
  main: "#MN", "மெயின்": "#MN", "பிரதான": "#MN",
  cross: "#CR", "குறுக்கு": "#CR", "குறுக்குத்தெரு": "#CR", "கிராஸ்": "#CR",
  avenue: "#AV", ave: "#AV", "அவென்யூ": "#AV", "அவின்யூ": "#AV",
  garden: "#GD", gardens: "#GD", "கார்டன்": "#GD",
  extension: "#EX", extn: "#EX", ext: "#EX", "விரிவு": "#EX", "விரிவாக்கம்": "#EX",
  phase: "#PH", "பேஸ்": "#PH",
}));

function tamilWord(word) {
  let out = "";
  const w = word.replace(/ற்ற/g, "ட").replace(/ன்ற/g, "ந்ற");
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    if (i === 0 && TA_VOWEL.test(c)) out += "A";
    else if (c in TA) out += TA[c];
    else if (/[0-9]/.test(c)) out += c;
  }
  return out;
}

function latinWord(word) {
  let w = word;
  const start = /^h?[aeiou]/.test(w) ? "A" : "";
  w = w
    .replace(/n[dt]h?r/g, "nr")
    .replace(/zh/g, "l")
    .replace(/ks|x/g, "ks")
    .replace(/tch|ch|sh|j|z/g, "s")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/ck|[cqg]/g, "k")
    .replace(/ph|f|b/g, "p")
    .replace(/[td]h?/g, "t")
    .replace(/w/g, "v")
    .replace(/[aeiouyh']/g, "");
  return start + w.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

const squash = (s) => s.replace(/TR/g, "T").replace(/([A-Z])\1+/g, "$1");

export function words(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFC")
    .replace(/(\d+)\s*(st|nd|rd|th|வது|வதுத்|ஆவது)(?=$|[^a-z\u0b80-\u0bff])/g, "$1")
    .split(/[^a-z0-9\u0b80-\u0bff']+/)
    .filter(Boolean);
}

export function keyOf(word) {
  const same = SAME.get(word);
  if (same) return same;
  if (/^\d+$/.test(word)) return "=" + word;
  const k = squash(/[\u0b80-\u0bff]/.test(word) ? tamilWord(word) : latinWord(word));
  return k || "~" + word;
}

export const sound = (text) => words(text).map(keyOf).join(" ");

/* Score a query against a prepared key string. 0 means no match. */
export function score(queryKeys, key) {
  if (!queryKeys.length) return 0;
  const have = key.split(" ");
  let total = 0;
  for (const q of queryKeys) {
    let best = 0;
    for (let i = 0; i < have.length; i++) {
      const h = have[i];
      let s = 0;
      if (h === q) s = 1;
      else if (q[0] !== "=" && q[0] !== "#" && h.startsWith(q) && q.length > 1) s = 0.55 + 0.4 * (q.length / h.length);
      else if (q.length > 3 && h.length > 3 && q.startsWith(h)) s = 0.5;
      if (s && i === 0) s += 0.08;
      if (s > best) best = s;
    }
    if (!best) {
      // Generic words ("street", "road") never sink an otherwise good match.
      if (q[0] === "#") continue;
      return 0;
    }
    total += q[0] === "#" ? best * 0.2 : best;
  }
  return total / queryKeys.length - have.length * 0.004;
}

export const queryKeys = (text) => words(text).map(keyOf);

/* Rough Latin spelling for Tamil names that have no recorded English form. */
const LV = { "ா": "a", "ி": "i", "ீ": "i", "ு": "u", "ூ": "oo", "ெ": "e", "ே": "e", "ை": "ai", "ொ": "o", "ோ": "o", "ௌ": "au" };
const LI = { "அ": "A", "ஆ": "A", "இ": "I", "ஈ": "E", "உ": "U", "ஊ": "Oo", "எ": "E", "ஏ": "E", "ஐ": "Ai", "ஒ": "O", "ஓ": "O", "ஔ": "Au" };
const LC = { "க": "k", "ங": "n", "ச": "s", "ஜ": "j", "ஸ": "s", "ஷ": "sh", "ஶ": "s", "ஞ": "n", "ட": "d", "ண": "n", "த": "th", "ந": "n", "ன": "n", "ப": "p", "ம": "m", "ய": "y", "ர": "r", "ற": "r", "ல": "l", "ள": "l", "ழ": "zh", "வ": "v", "ஹ": "h" };
export function spell(text) {
  return String(text || "").replace(/[\u0b80-\u0bff]+/g, (w) => {
    let out = "";
    w = w.replace(/ற்ற/g, "ட்ட").replace(/ஃப/g, "ப");
    for (let i = 0; i < w.length; i++) {
      const c = w[i], n = w[i + 1], prev = w[i - 1];
      if (LI[c]) { out += LI[c].toLowerCase(); continue; }
      if (!LC[c]) continue;
      let k = LC[c];
      const doubled = n === PULLI && w[i + 2] === c;
      const afterNasal = prev === PULLI && /[ஙஞணநனம]/.test(w[i - 2] || "");
      const first = i === 0;
      if (c === "க") k = doubled || first || (prev === PULLI && !afterNasal) ? "k" : "g";
      if (c === "ட") k = doubled || (prev === PULLI && !afterNasal) ? "t" : "d";
      if (c === "ச") k = doubled || (prev === PULLI && !afterNasal) ? "ch" : afterNasal ? "j" : "s";
      if (c === "ப") k = afterNasal ? "b" : "p";
      if (c === "த") k = afterNasal ? "dh" : "th";
      if (c === "ற" && afterNasal) k = "dr";
      if (doubled) { out += c === "ச" || c === "த" ? "" : k; i += 1; continue; }
      out += k;
      if (n === PULLI) i += 1;
      else if (LV[n]) { out += LV[n]; i += 1; }
      else out += "a";
    }
    return out.charAt(0).toUpperCase() + out.slice(1);
  });
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => MAP[c]);

/* Tagged template that escapes every value unless it came from html`` itself. */
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(s);
const put = (v) => (v == null || v === false ? "" : Array.isArray(v) ? v.map(put).join("") : v instanceof Safe ? v.s : esc(v));
export const html = (parts, ...vals) => new Safe(parts.reduce((out, p, i) => out + p + (i < vals.length ? put(vals[i]) : ""), ""));

export const n0 = (v) => Math.round(v).toLocaleString("en-IN");
export const rupee = (v) => "₹" + n0(v);
export function big(v) {
  const t = (x) => String(Math.round(x * 100) / 100);
  if (v >= 1e7) return `₹${t(v / 1e7)} crore`;
  if (v >= 1e5) return `₹${t(v / 1e5)} lakh`;
  return rupee(v);
}
export const times = (r) => (r >= 10 ? Math.round(r) : Math.round(r * 10) / 10);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function day(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y) return "";
  return [d || "", m ? MONTHS[m - 1] : "", y].filter(Boolean).join(" ");
}

export function safeUrl(u) {
  try {
    const x = new URL(String(u || ""));
    return x.protocol === "https:" || x.protocol === "http:" ? x.href : "";
  } catch { return ""; }
}
export const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

export function km(a, b) {
  const r = Math.PI / 180, dy = (b[1] - a[1]) * r, dx = (b[0] - a[0]) * r;
  const h = Math.sin(dy / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dx / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
export const plural = (n, one, many = one + "s") => `${n0(n)} ${n === 1 ? one : many}`;

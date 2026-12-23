/* The one door through which registered sales enter the app. No page code.
 *
 * A row is {d, v, a, r, k, s}; docs/WHERE_NEXT.md says what each field means.
 * Nothing ships with the app yet, so the price question answers "Not known".
 * To switch it on, a build step puts summarise() for the villages near a place
 * into that place's file as `sales`, and lib/case.js does the rest. */
const KIND = ["house", "farm", "shop", "flat"];
export const NEED = { rows: 5, days: 540, quarters: 8, perQuarter: 30 };

export function badRow(r) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.d || "") || Number.isNaN(Date.parse(r.d))) return "date";
  if (!r.v) return "village";
  if (!(r.a >= 100 && r.a <= 5e7)) return "area";
  if (!(r.r > 0)) return "amount";
  if (!KIND.includes(r.k)) return "kind";
  if (!r.s) return "source";
  return "";
}

/* Middle price of recent sales of one kind, or the reason there is none. */
export function summarise(rows, kind, today) {
  const cut = Date.parse(today) - NEED.days * 864e5;
  const ok = rows.filter((r) => !badRow(r) && r.k === kind && Date.parse(r.d) >= cut && Date.parse(r.d) <= Date.parse(today));
  if (ok.length < NEED.rows) return { ok: false, n: ok.length, why: `Only ${ok.length} usable sales in 18 months. It takes ${NEED.rows}.` };
  const p = ok.map((r) => r.r / r.a).sort((a, b) => a - b), at = (q) => p[Math.min(p.length - 1, Math.floor(q * p.length))], d = ok.map((r) => r.d).sort();
  return { ok: true, n: ok.length, mid: at(0.5), low: at(0.25), high: at(0.75), from: d[0], to: d.at(-1) };
}

/* A forecast stays off until a district has enough sales to test one. */
export function canForecast(rows, kind) {
  const q = new Map();
  for (const r of rows) if (!badRow(r) && r.k === kind) { const k = r.d.slice(0, 4) + Math.ceil(+r.d.slice(5, 7) / 3); q.set(k, (q.get(k) || 0) + 1); }
  return [...q.values()].filter((n) => n >= NEED.perQuarter).length >= NEED.quarters;
}

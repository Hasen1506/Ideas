/* What is new at a saved place since it was last opened here. No DOM. */
import { store } from "./data.js";
const today = () => new Date().toISOString().slice(0, 10);

/* Remembers the day of the visit before this one, so "since you last looked"
 * still means that when the screen is opened twice in a day. */
export function lastLook() {
  const l = store.get("looked", null), now = today();
  if (!l) { store.set("looked", { prev: null, cur: now }); return null; }
  if (l.cur !== now) { store.set("looked", { prev: l.cur, cur: now }); return l.cur; }
  return l.prev;
}
export const peekLook = () => { const l = store.get("looked", null); return l && (l.cur !== today() ? l.cur : l.prev); };
/* Months count as new only once they are over, because "2026-10" may be before the visit. */
const after = (d, since) => (d.length === 7 ? d + "-28" : d) > since;

export function newsFor(p, projects, news, near, since) {
  const out = [];
  for (const o of near(p, projects)) {
    for (const e of o.q.ev) if (after(e.d, since)) out.push({ d: e.d, h: `${o.q.n}: ${e.k.toLowerCase()}`, u: e.u, sure: true });
    for (const n of news.items.filter((n) => n[0] === o.q.id && after(n[1], since))) out.push({ d: n[1], h: n[2], u: n[3], sure: false });
  }
  return out.sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 3);
}
/* A verdict that differs from the one shown on the last visit. */
export function verdictMoved(id, v) {
  const m = store.get("verdicts", {}), was = m[id];
  if (was !== v) store.set("verdicts", { ...m, [id]: v });
  return was && was !== v ? was : null;
}

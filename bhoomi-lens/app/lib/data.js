/* Every file the app reads, fetched once, on demand. Paths are relative so the
 * same build works on GitHub Pages, a preview host or a laptop. */
const seen = new Map();
export function load(path) {
  if (!seen.has(path)) {
    const p = fetch(path).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    });
    p.catch(() => seen.delete(path)); // a dropped connection can be retried
    seen.set(path, p);
  }
  return seen.get(path);
}
export const next = (name) => load(`data/next/${name}.json`);
export const streets = (name) => load(`data/streets/${name}.json`);

const mem = new Map();
export const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem("bhoomi." + key); return v == null ? mem.get(key) ?? fallback : JSON.parse(v); }
    catch { return mem.get(key) ?? fallback; }
  },
  set(key, value) {
    mem.set(key, value);
    try { localStorage.setItem("bhoomi." + key, JSON.stringify(value)); return true; } catch { return false; }
  },
};

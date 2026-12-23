/* Where to walk inside a 6 km square, read from the grid of when each 50 m
 * patch first filled with roofs. No DOM. */
const BLOCK = 8; // patches, so 400 m
export function spots(p, grid) {
  if (!grid) return [];
  const n = grid.n, at = (r, c) => grid.s.charCodeAt(r * n + c) - 48, all = [];
  for (let r = 0; r + BLOCK <= n; r += 4) for (let c = 0; c + BLOCK <= n; c += 4) {
    let fresh = 0, old = 0, empty = 0;
    for (let i = 0; i < BLOCK; i++) for (let j = 0; j < BLOCK; j++) { const v = at(r + i, c + j); if (v === 4) fresh++; else if (v === 1) old++; else if (!v) empty++; }
    all.push({ r: r + BLOCK / 2, c: c + BLOCK / 2, fresh, old, empty });
  }
  const step = 6 / n, put = (b, kind) => {
    const north = (n / 2 - b.r) * step, east = (b.c - n / 2) * step;
    return { kind, fx: b.c / n, fy: b.r / n, y: +(p.y + north / 110.6).toFixed(5), x: +(p.x + east / (111.3 * Math.cos((p.y * Math.PI) / 180))).toFixed(5), share: Math.round((b[kind] / (BLOCK * BLOCK)) * 100) };
  };
  const out = [], far = (b) => out.every((o) => Math.hypot(o.b.r - b.r, o.b.c - b.c) * step >= 1);
  for (const [kind, want, least] of [["fresh", 2, 10], ["old", 1, 16]]) {
    let k = 0;
    for (const b of [...all].sort((x, y) => y[kind] - x[kind])) { if (k >= want || b[kind] < least) break; if (far(b)) { out.push({ b, s: put(b, kind) }); k++; } }
  }
  return out.map((o) => o.s);
}
export const mapsAt = (s) => `https://www.google.com/maps/search/?api=1&query=${s.y},${s.x}`;

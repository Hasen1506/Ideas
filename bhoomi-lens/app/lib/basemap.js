/* The map that lives inside the app. Roads, rail, water and names come from
 * data/next/base/, cut by scripts/where_next/basemap.py, so it draws with no
 * outside service. Close up, a live street map is laid over it when it answers.
 *
 * There is no `glyphs` address in the style, so MapLibre draws every letter on
 * the phone from the app's own font. The family is called "Anek Semibold" in
 * map.css because MapLibre reads the weight out of the family's name. */
const DIR = "data/next/base/", FONT = ["Anek Semibold"];
const INK = "#261a63", SOFT = "#57508a", LAND = "#f1f6ef", OUT = "#dde8dc", SEA = "#cbdccd", WATER = "#b4cfc9", STATE = "#8fa693";
export const LIVE_FROM = 11;

let over;
export const overview = () => over ||= fetch(DIR + "over.json").then((r) => { if (!r.ok) throw new Error(`base map: ${r.status}`); return r.json(); }).catch((e) => { over = null; throw e; });
const unpack = (text) => new Response(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();

const held = new Map(); // MapLibre asks for the same big tile once per piece it cuts from it
function tile(key) {
  if (held.has(key)) return held.get(key);
  const p = overview().then(async (o) => {
    const [z, x, y] = key.split("/");
    const text = z < 8 ? o.tiles[key] : o.detail.includes(`${x}-${y}`) ? await fetch(`${DIR}8-${x}-${y}.json`).then((r) => { if (!r.ok) throw new Error(`base map: ${r.status}`); return r.json(); }) : null;
    return text ? unpack(text) : new ArrayBuffer(0);
  });
  p.catch(() => held.delete(key));
  held.set(key, p);
  if (held.size > 16) held.delete(held.keys().next().value);
  return p;
}
export const register = (ml) => ml.addProtocol("base", async ({ url }) => ({ data: (await tile(url.slice(7))).slice(0) }));

const by = (...stops) => ["interpolate", ["exponential", 1.5], ["zoom"], ...stops];
const ROAD = [ // colour, and width by zoom
  ["#8078b3", by(3, 0.7, 6, 1.5, 9, 2.6, 12, 5, 15, 13)],
  ["#a39cc8", by(4, 0.4, 6, 1, 9, 2.1, 12, 4.4, 15, 12)],
  ["#bab4d6", by(7, 0.6, 9, 1.5, 12, 3.6, 15, 11)],
  ["#c8c3df", by(8, 0.6, 10, 1.3, 12, 3, 15, 10)],
  ["#d5d1e6", by(8.5, 0.4, 10, 0.9, 12, 2.3, 15, 9)],
  ["#bab4d6", by(10, 0.4, 12, 1.6, 15, 6)], // slip roads
];
const HALO = { "text-halo-color": LAND, "text-halo-width": 1.6 };
const label = (id, source, layer, more) => ({ id, type: "symbol", source, "source-layer": layer, ...more,
  layout: { "text-font": FONT, "text-size": 13, "text-max-width": 7, "text-padding": 4, ...more.layout }, paint: { "text-color": INK, ...HALO, ...more.paint } });

function rail(id, source, filter, more = {}) {
  return [{ id, type: "line", source, ...more, filter, paint: { "line-color": "#6f7f78", "line-width": by(4, 0.5, 9, 1, 15, 2.4) } },
    { id: id + "t", type: "line", source, ...more, filter, minzoom: 12, paint: { "line-color": "#6f7f78", "line-width": by(12, 4, 15, 8), "line-dasharray": [0.25, 3] } }];
}
/* The same layers are drawn from the overview up to zoom 8 and from the detail
 * tiles past it. */
function ground(s, zoom) {
  const at = (id, layer, type, more) => ({ id: `${s}-${id}`, type, source: s, "source-layer": layer, ...zoom, ...more });
  const only = (k) => ["==", ["get", "k"], k];
  return [
    at("sea", "land", "fill", { filter: only("sea"), paint: { "fill-color": SEA, "fill-antialias": false } }),
    at("out", "land", "fill", { filter: only("out"), paint: { "fill-color": OUT } }),
    at("in", "land", "fill", { filter: only("in"), paint: { "fill-color": LAND } }),
    at("river", "river", "line", { layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": WATER, "line-width": ["interpolate", ["linear"], ["zoom"], 3, ["case", ["==", ["get", "b"], 1], 0.7, 0], 5, ["case", ["==", ["get", "b"], 1], 1.1, 0.3], 8, ["case", ["==", ["get", "b"], 1], 1.8, 0.7], 13, ["case", ["==", ["get", "b"], 1], 4, 2]] } }),
    at("water", "water", "fill", { paint: { "fill-color": WATER } }),
  ];
}
const roads = (s, zoom) => [
  ...rail(`${s}-rail`, s, ["==", ["get", "c"], 6], { "source-layer": "road", ...zoom }),
  { id: `${s}-metro`, type: "line", source: s, "source-layer": "road", ...zoom, filter: ["==", ["get", "c"], 7], paint: { "line-color": SOFT, "line-width": by(9, 0.8, 15, 3), "line-dasharray": [3, 1.5] } },
  ...ROAD.map(([color, width], c) => ({ id: `${s}-road${c}`, type: "line", source: s, "source-layer": "road", minzoom: 4.5, ...zoom, filter: ["==", ["get", "c"], c], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": width } })).reverse(),
];
const borders = [
  { id: "states", type: "line", source: "over", "source-layer": "state", filter: ["==", ["get", "k"], "s"], paint: { "line-color": STATE, "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.6, 7, 1.3], "line-dasharray": [4, 2], "line-opacity": ["interpolate", ["linear"], ["zoom"], 9.5, 1, 11, 0] } }, // our outline is rounded to about 1 km, so it bows out up close
  { id: "border", type: "line", source: "over", "source-layer": "state", filter: ["==", ["get", "k"], "n"], paint: { "line-color": STATE, "line-width": 1.8 } },
];
const shield = (id, source, layer, field, more = {}) => label(id, source, layer, { minzoom: 8, ...more, layout: { "symbol-placement": "line", "symbol-spacing": 260, "text-field": field, "text-rotation-alignment": "viewport", "text-size": 13, "text-padding": 12 }, paint: { "text-color": SOFT, "text-halo-width": 2.4 } });
/* Names sit lowest first: MapLibre gives room to the top layer first. */
const SHOWN = ["<=", ["get", "z"], ["zoom"]], N = ["get", "n"];
const ROOM = { "text-variable-anchor": ["center", "bottom", "top", "left", "right"], "text-radial-offset": 1 }; // a name steps aside for a ranked place
const names = [
  label("river-name", "base", "river", { minzoom: 9, filter: ["has", "n"], layout: { "symbol-placement": "line", "symbol-spacing": 400, "text-field": N }, paint: { "text-color": "#3f6f6b" } }),
  shield("road-no", "base", "road", ["concat", "NH ", ["get", "r"]], { filter: ["has", "r"] }),
  { id: "stop", type: "circle", source: "base", "source-layer": "stop", minzoom: 10.5, paint: { "circle-radius": by(10, 2, 14, 5), "circle-color": LAND, "circle-stroke-color": SOFT, "circle-stroke-width": 1.5 } },
  label("stop-name", "base", "stop", { minzoom: 12.5, layout: { "text-field": ["case", ["any", ["in", "etro", N], ["in", "tation", N]], N, ["concat", N, ["case", ["==", ["get", "m"], 1], " metro", " station"]]], "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 0.6 }, paint: { "text-color": SOFT } }),
  label("small", "base", "name", { minzoom: 8, filter: ["all", [">=", ["get", "c"], 2], SHOWN], layout: { "text-field": N, "symbol-sort-key": ["get", "o"], "text-padding": 8, "text-size": ["interpolate", ["linear"], ["zoom"], 8, ["case", ["==", ["get", "c"], 2], 13.5, 13], 13, ["case", ["==", ["get", "c"], 2], 17, 14]] }, paint: { "text-color": ["case", ["==", ["get", "c"], 2], INK, SOFT] } }),
  label("towns", "over", "name", { minzoom: 5, maxzoom: 8, filter: ["all", [">=", ["get", "c"], 1], SHOWN], layout: { "text-field": N, "symbol-sort-key": ["get", "o"], "text-padding": 8, "text-size": 13 } }),
  label("cities", "over", "name", { filter: ["all", ["==", ["get", "c"], 0], SHOWN], maxzoom: 8, layout: { ...ROOM, "text-field": N, "symbol-sort-key": ["get", "o"], "text-size": ["interpolate", ["linear"], ["zoom"], 3, 13, 8, 17] } }),
  label("big", "base", "name", { minzoom: 8, filter: ["<=", ["get", "c"], 1], layout: { ...ROOM, "text-field": N, "symbol-sort-key": ["get", "o"], "text-size": ["interpolate", ["linear"], ["zoom"], 8, ["case", ["==", ["get", "c"], 0], 17, 15], 13, 22] } }),
];
export const FIRST_NAME = "river-name", FIRST_ROAD = "over-rail"; // where the app's own layers slot in

export const style = {
  version: 8,
  sources: {
    over: { type: "vector", tiles: ["base://{z}/{x}/{y}"], minzoom: 2, maxzoom: 5, attribution: "© OpenStreetMap, Overture" },
    base: { type: "vector", tiles: ["base://{z}/{x}/{y}"], minzoom: 8, maxzoom: 8 },
  },
  layers: [{ id: "bg", type: "background", paint: { "background-color": SEA } },
    ...ground("over", {}), ...ground("base", { minzoom: 8 }), ...borders,
    ...roads("over", { maxzoom: 8 }), ...roads("base", { minzoom: 8 }), ...names],
};

/* The live street map (OpenFreeMap), in the same colours, only close up. Its
 * country borders are left out for the reason given in basemap.py. */
const LIVE = "https://tiles.openfreemap.org/planet";
const kind = (...c) => ["match", ["get", "class"], c, true, false];
function liveLayers() {
  const at = (id, layer, type, more) => ({ id: "live-" + id, type, source: "live", "source-layer": layer, minzoom: LIVE_FROM, ...more });
  const CLASS = [["motorway"], ["trunk"], ["primary"], ["secondary"], ["tertiary"]];
  const round = { "line-cap": "round", "line-join": "round" }, name = ["coalesce", ["get", "name:en"], ["get", "name:latin"], ["get", "name"]];
  return [
    [at("green", "landcover", "fill", { filter: kind("wood", "grass"), paint: { "fill-color": "#dcebd8", "fill-opacity": 0.7 } }),
      at("river", "waterway", "line", { layout: round, paint: { "line-color": WATER, "line-width": by(11, 0.8, 15, 3) } }),
      at("water", "water", "fill", { paint: { "fill-color": ["case", kind("ocean"), SEA, WATER] } }),
      at("house", "building", "fill", { minzoom: 14, paint: { "fill-color": "#e6e5ee" } })],
    [at("lane", "transportation", "line", { filter: kind("minor", "service", "track"), layout: round, paint: { "line-color": "#dedbea", "line-width": by(11, 0.4, 13, 1.3, 15, 5) } }),
      ...rail("live-rail", "live", kind("rail"), { "source-layer": "transportation", minzoom: LIVE_FROM }),
      ...CLASS.map((c, i) => at("road" + i, "transportation", "line", { filter: kind(...c), layout: round, paint: { "line-color": ROAD[i][0], "line-width": ROAD[i][1] } })).reverse()],
    [label("live-street", "live", "transportation_name", { minzoom: 13, layout: { "symbol-placement": "line", "text-field": name, "symbol-spacing": 300 }, paint: { "text-color": SOFT } }),
      label("live-place", "live", "place", { minzoom: LIVE_FROM, filter: kind("village", "suburb", "neighbourhood", "quarter", "hamlet"), layout: { "text-field": name, "symbol-sort-key": ["get", "rank"], "text-padding": 10, "text-size": 14 }, paint: { "text-color": SOFT } })],
  ];
}

/* Lay the live map over ours once the reader is close enough, and take it away
 * again if it stops answering. `say` hears the date of the streets in view. */
export function goLive(m, say) {
  let wait = 0, shown = null;
  const set = (on) => {
    if (on === shown) return;
    shown = on;
    for (const l of m.getStyle().layers) if (l.source === "base" && l.type === "line") m.setLayerZoomRange(l.id, l.minzoom, on ? 13.5 : 24); // our roads are a few metres off, which would show as a ghost
    say(on ? m.liveDate : "");
  };
  const look = () => {
    if (m.getZoom() < LIVE_FROM) { set(false); return; }
    if (m.getSource("live")) { if (!m.liveDown && m.isSourceLoaded("live")) set(true); return; }
    if (Date.now() < wait) return;
    wait = Date.now() + 20000;
    fetch(LIVE).then((r) => r.ok ? r.json() : Promise.reject()).then((t) => {
      if (m._removed || m.getSource("live")) return;
      const d = String(t.tiles).match(/(20\d\d)(\d\d)(\d\d)_/);
      m.liveDate = d ? d.slice(1).join("-") : "now";
      m.addSource("live", { type: "vector", tiles: t.tiles, minzoom: LIVE_FROM, maxzoom: t.maxzoom, attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a>' });
      const [a, b, c] = liveLayers();
      a.forEach((l) => m.addLayer(l, m.getLayer("cells") ? "cells" : FIRST_ROAD)); b.forEach((l) => m.addLayer(l, FIRST_NAME)); c.forEach((l) => m.addLayer(l, "small"));
    }).catch(() => {}); // no answer: our own map is already showing
  };
  m.on("error", (e) => { if (e.sourceId === "live") { m.liveDown = true; set(false); } else console.warn(e.error || e); });
  m.on("sourcedata", (e) => { if (e.sourceId === "live" && e.tile) m.liveDown = false; });
  m.on("moveend", look); m.on("idle", look); look();
}

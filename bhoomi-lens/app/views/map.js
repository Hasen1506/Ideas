import { $, html, raw, n0, day } from "../lib/util.js";
import { next } from "../lib/data.js";
import { tag, icon } from "./parts.js";
import { growth, whereabouts } from "./next.js";

const ONLINE = "https://tiles.openfreemap.org/styles/positron";
const COLOR = { open: "#261a63", part: "#261a63", build: "#6b5fc0", paper: "#ffffff", stuck: "#c81e4a", dropped: "#c81e4a" };

const plain = (land) => ({
  version: 8,
  sources: { land: { type: "geojson", data: land } },
  layers: [
    { id: "sea", type: "background", paint: { "background-color": "#cbdccd" } },
    { id: "land", type: "fill", source: "land", paint: { "fill-color": "#f1f6ef" } },
    { id: "states", type: "line", source: "land", paint: { "line-color": "#8fa693", "line-width": 1.2 } },
  ],
});
/* A street map when the tile service answers in time, our own outline when not. */
async function base(land) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 3500);
  try {
    const r = await fetch(ONLINE, { signal: ctl.signal });
    if (!r.ok) throw 0;
    const style = await r.json(); // the tile address carries the day that copy of the map was built
    const src = Object.values(style.sources || {}).find((s) => s.type === "vector" && s.url);
    const tj = src ? await fetch(src.url, { signal: ctl.signal }).then((q) => q.json()).catch(() => null) : null;
    const d = JSON.stringify([tj?.tiles, src]).match(/(20\d\d)(\d\d)(\d\d)[_/]/);
    return { style, online: true, built: d ? `${d[1]}-${d[2]}-${d[3]}` : "" };
  } catch { return { style: plain(land), online: false }; } finally { clearTimeout(t); }
}

let seen = null; // the map opens again where it was left

export async function mapView(el) {
  el.innerHTML = html`<h1 class="vh">Map of building and projects</h1><div id="map"><p class="pad" style="padding-top:26px">Drawing the map...</p></div>
    <div class="maptop"><div class="row" role="group" aria-label="Show on the map"><button class="btn" data-l="cells" aria-pressed="true">New roofs</button><button class="btn" data-l="rank" aria-pressed="true">Top places</button><button class="btn" data-l="proj" aria-pressed="false">Projects</button><button class="btn" data-l="ind" aria-pressed="false">Industry</button><button class="btn" data-l="sites" aria-pressed="false">New sites</button></div><p class="dates" id="dates">Roofs: to June 2023. Projects: Oct 2026. Industry, sites: Dec 2026.</p><ul class="mapkey" id="pkey" hidden><li><i style="background:#261a63"></i>Open</li><li><i style="background:#6b5fc0"></i>Being built</li><li><i style="background:#fff"></i>Nothing built</li><li><i style="background:#c81e4a"></i>Stuck or dropped</li></ul></div>
    <div class="mapcard" id="card" hidden></div>`.s;
  el.addEventListener("shown", () => start(el).catch((e) => {
    console.error(e);
    const net = /fetch|import|load|json: \d/i.test(e.message);
    $("#map", el).innerHTML = net ? html`<div class="pad stack" style="padding-top:150px"><h2>The map did not load</h2><p>The connection may have dropped. The lists hold the same places.</p><div class="row"><a class="btn go" href="#next">Places</a><a class="btn" href="#promises">Projects</a></div></div>`.s : html`<div class="pad stack" style="padding-top:90px"><h2>The map can't draw on this phone</h2><p>It needs a graphics feature that is switched off here. The lists hold the same places.</p><div class="row"><a class="btn go" href="#next">Places</a><a class="btn" href="#promises">Projects</a></div></div>`.s;
  }), { once: true });
}

async function start(el) {
  const [ml, land, cells, projects, D] = await Promise.all([import("../../vendor/maplibre/maplibre-gl.mjs"), next("land"), next("cells"), next("projects"), next("places")]);
  if (!document.querySelector("link[data-ml]")) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "vendor/maplibre/maplibre-gl.css"; l.dataset.ml = 1; document.head.append(l); }
  const { style, online, built } = await base(land);
  $("#dates", el).textContent += online ? ` Streets: ${built ? `built ${day(built)}` : "live, date not given"}.` : " Streets: not loaded, so this is a plain outline.";
  const box = $("#map", el); if (!box?.isConnected) return;
  box.innerHTML = "";
  const m = new ml.Map({ container: box, style, ...(seen || { bounds: [[68, 7], [97.4, 36]], fitBoundsOptions: { padding: { top: 120, bottom: 20, left: 6, right: 6 } } }), attributionControl: { compact: true, customAttribution: "Google Open Buildings, CC BY 4.0" }, dragRotate: false, maxZoom: 15 });
  m.touchZoomRotate.disableRotation();
  m.on("moveend", () => { seen = { center: m.getCenter(), zoom: m.getZoom() }; });
  addEventListener("hashchange", () => m.remove(), { once: true });
  m.addControl(new ml.NavigationControl({ showCompass: false }), "bottom-right");
  const add = () => {
    if (m.getSource("cells")) return;
    m.addSource("cells", { type: "geojson", data: { type: "FeatureCollection", features: cells.c.map((c) => ({ type: "Feature", properties: { a: c[2], b: c[3], g: c[3] - c[2] }, geometry: { type: "Point", coordinates: [c[0], c[1]] } })) } });
    m.addLayer({ id: "cells", type: "circle", source: "cells", paint: {
      "circle-color": "#c81e4a", "circle-opacity": ["interpolate", ["linear"], ["get", "g"], cells.min, 0.25, cells.min * 5, 0.85],
      "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], 3, ["interpolate", ["linear"], ["get", "g"], cells.min, 0.7, cells.min * 6, 2.2], 7, ["interpolate", ["linear"], ["get", "g"], cells.min, 1.8, cells.min * 6, 4.5], 11, ["interpolate", ["linear"], ["get", "g"], cells.min, 8, cells.min * 6, 18], 15, 120] } });
    m.addSource("proj", { type: "geojson", data: { type: "FeatureCollection", features: projects.map((p) => ({ type: "Feature", properties: { id: p.id, c: COLOR[p.s], dash: p.s === "paper" || p.s === "stuck" || p.s === "dropped" }, geometry: p.line.length > 1 ? { type: "LineString", coordinates: p.line } : { type: "Point", coordinates: p.line[0] } })) } });
    m.addLayer({ id: "projl", type: "line", source: "proj", filter: ["==", ["geometry-type"], "LineString"], layout: { "line-cap": "round", visibility: "none" }, paint: { "line-color": ["case", ["==", ["get", "c"], "#ffffff"], "#261a63", ["get", "c"]], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.2, 8, 3], "line-dasharray": ["case", ["get", "dash"], ["literal", [1, 2]], ["literal", [1, 0]]] } });
    m.addLayer({ id: "projp", type: "circle", source: "proj", filter: ["==", ["geometry-type"], "Point"], layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 3, 7, 6, 12, 9], "circle-color": ["get", "c"], "circle-stroke-color": "#261a63", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 3, 1.2, 8, 2] } });
    m.addSource("rank", { type: "geojson", data: { type: "FeatureCollection", features: D.places.filter((p) => p.r.most <= 100 || p.r.start).map((p) => ({ type: "Feature", properties: { pid: p.id }, geometry: { type: "Point", coordinates: [p.x, p.y] } })) } });
    m.addLayer({ id: "rank", type: "circle", source: "rank", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 3.4, 7, 8, 12, 14], "circle-color": "#f4b91a", "circle-stroke-color": "#261a63", "circle-stroke-width": 1.6 } });
  };
  /* Industrial land and building sites load only when asked for. */
  const extra = async (k) => {
    if (m.getSource(k)) return;
    const rows = (await next("mapped"))[k === "ind" ? "industry" : "sites"];
    if (m.getSource(k)) return;
    m.addSource(k, { type: "geojson", data: { type: "FeatureCollection", features: rows.map((r) => ({ type: "Feature", properties: { k, a: r[2], n: r[3] }, geometry: { type: "Point", coordinates: [r[0], r[1]] } })) } });
    m.addLayer({ id: k, type: "circle", source: k, paint: { "circle-color": k === "ind" ? "#0d6e5c" : "#f0762b", "circle-opacity": 0.8, 
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, ["interpolate", ["linear"], ["get", "a"], 4, 1, 2000, 3], 9, ["interpolate", ["linear"], ["get", "a"], 4, 4, 2000, 16]] } }, m.getLayer("rank") ? "rank" : undefined);
  };
  if (m.isStyleLoaded()) add(); m.on("load", add); m.on("styledata", () => m.isStyleLoaded() && add());
  if (!online) for (const [n, x, y, z] of land.cities) {
    const s = document.createElement("span"); s.className = "city"; s.textContent = n; s.dataset.z = z; if (n === "Bengaluru") s.classList.add("rt");
    new ml.Marker({ element: s, anchor: n === "Bengaluru" ? "right" : "left", offset: [n === "Bengaluru" ? -5 : 7, 0] }).setLngLat([x, y]).addTo(m);
  }
  if (!online) { // nearby town names, drawn only when zoomed in
    let pins = [];
    m.on("moveend", async () => {
      pins.forEach((k) => k.remove()); pins = [];
      if (m.getZoom() < 7.5) return;
      const b = m.getBounds(), T = (await next("towns")).places.filter((t) => b.contains([t.x, t.y])).sort((p, q) => q.b.at(-1) - p.b.at(-1)).slice(0, 14);
      for (const t of T) { const s = document.createElement("span"); s.className = "city town"; s.textContent = t.n; pins.push(new ml.Marker({ element: s, anchor: "left", offset: [7, 0] }).setLngLat([t.x, t.y]).addTo(m)); }
    });
  }
  const zoomed = () => box.querySelectorAll(".city:not(.town)").forEach((c) => { c.hidden = m.getZoom() < +c.dataset.z || m.getZoom() >= 7.5; });
  m.on("zoom", zoomed); zoomed();

  const card = $("#card", el);
  m.on("click", (e) => {
    const r = 12, q = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
    const hit = m.queryRenderedFeatures(q, { layers: ["rank", "projp", "projl", "sites", "ind", "cells"].filter((l) => m.getLayer(l) && m.getLayoutProperty(l, "visibility") !== "none") });
    const k = hit.find((h) => h.layer.id === "rank"), pl = k && D.places.find((x) => x.id === k.properties.pid);
    const p = hit.find((h) => h.properties.id), g = !p && !pl && hit.find((h) => h.properties.k), c = hit.filter((h) => h.layer.id === "cells").sort((a, b) => b.properties.g - a.properties.g)[0];
    if (!p && !c && !pl && !g) { card.hidden = true; return; }
    const spot = pl ? [pl.x, pl.y] : g || (!p && c) ? (g || c).geometry.coordinates : [e.lngLat.lng, e.lngLat.lat], at = spot.map(Number);
    const near = D.places.map((x) => [Math.hypot((x.x - at[0]) * Math.cos(at[1] * Math.PI / 180), x.y - at[1]) * 111, x]).sort((a, b) => a[0] - b[0])[0];
    const pr = p && projects.find((x) => x.id === p.properties.id);
    card.innerHTML = html`<button class="shut" aria-label="Close">${icon("close")}</button>${pl ? html`<h3>${pl.n}</h3><p class="small">${whereabouts(pl)}. Roofs ${growth(pl)} from 2016 to 2023.</p>${pr ? html`<p class="small">${tag(pr.s)} ${pr.n}, also here.</p>` : ""}` : pr ? html`<div class="row">${tag(pr.s)}<span class="small soft">as of ${day(pr.asof)}</span></div><h3>${pr.n}</h3><p class="small">${pr.status}</p>` : g ? html`<h3>${g.properties.n || (g.properties.k === "ind" ? "Industrial land" : "Building site")}</h3><p class="small">${n0(g.properties.a)} acres ${g.properties.k === "ind" ? "marked as industrial on OpenStreetMap. Volunteers draw it, so some areas are missing." : "marked as a building site on OpenStreetMap since 2024. It may be finished or stalled by now."}</p>` : html`<h3>${n0(c.properties.g)} acres of new roof</h3><p class="small">In this 1.25 km square, roofs went from ${n0(c.properties.a)} acres in 2016 to ${n0(c.properties.b)} in 2023.</p>`}
      ${pl ? html`<a class="link" href="#place-${pl.id}">See photos and what is behind it</a>` : near && near[0] < 12 ? html`<a class="link" href="#place-${near[1].id}">Open ${near[1].n}, ${Math.round(near[0]) || "under 1"} km away</a>` : html`<a class="link" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query=${at[1].toFixed(5)},${at[0].toFixed(5)}">Open this spot in Google Maps</a>`}`.s;
    card.hidden = false; $(".shut", card).onclick = () => { card.hidden = true; };
  });
  el.querySelector(".maptop").onclick = async (e) => {
    const b = e.target.closest("[data-l]"); if (!b) return;
    const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); if (b.dataset.l === "proj") $("#pkey", el).hidden = !on;
    if (on && (b.dataset.l === "ind" || b.dataset.l === "sites")) try { await extra(b.dataset.l); } catch { b.setAttribute("aria-pressed", false); return; }
    for (const l of { cells: ["cells"], rank: ["rank"], proj: ["projl", "projp"], ind: ["ind"], sites: ["sites"] }[b.dataset.l]) m.setLayoutProperty(l, "visibility", on ? "visible" : "none");
  };
  void raw;
}

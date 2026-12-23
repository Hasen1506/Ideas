import { $, html, raw, n0, day } from "../lib/util.js";
import { next, store } from "../lib/data.js";
import { tag, icon } from "./parts.js";
import { growth, whereabouts, findTowns } from "./next.js";
import { style, register, overview, goLive, FIRST_NAME, FIRST_ROAD } from "../lib/basemap.js";

const COLOR = { open: "#261a63", part: "#261a63", build: "#6b5fc0", paper: "#ffffff", stuck: "#c81e4a", dropped: "#c81e4a" };
const INDIA = { bounds: [[68, 7], [97.4, 36]], fitBoundsOptions: { padding: { top: 130, bottom: 20, left: 6, right: 6 } } };

/* Each verdict has its own shape as well as its own colour. */
const MARK = {
  go: ["Go and look", '<circle cx="12" cy="12" r="10" fill="#0d6e5c"/><path d="M7 12.5l3.6 3.6L17 9" fill="none" stroke="#fff" stroke-width="2.6"/>'],
  wait: ["Wait", '<path d="M3 3h18v18H3z" fill="#f4b91a"/><path d="M9.3 7.5v9M14.7 7.5v9" stroke-width="2.6"/>'],
  skip: ["Skip", '<path d="M12 1.5L22.5 12 12 22.5 1.5 12z" fill="#8d84c4"/><path d="M8.6 8.6l6.8 6.8M15.4 8.6l-6.8 6.8" stroke="#fff" stroke-width="2.4"/>'],
  none: ["", '<circle cx="12" cy="12" r="10" fill="#f4b91a"/>'],
};
const mark = (k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" stroke="#261a63" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MARK[k][1]}</svg>`;
const picture = (k) => new Promise((ok, no) => {
  const i = new Image(72, 72); i.onload = () => ok(i); i.onerror = no;
  i.src = "data:image/svg+xml," + encodeURIComponent(mark(k).replace('width="24" height="24"', 'width="72" height="72"'));
});
const link = (href) => document.querySelector(`link[href="${href}"]`) ? null : new Promise((ok) => {
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; l.onload = l.onerror = ok; document.head.append(l);
});
const AIM = raw('<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/></svg>');

let seen = null; // the map opens again where it was left

export async function mapView(el) {
  await Promise.all([link("app/map.css"), link("vendor/maplibre/maplibre-gl.css")]);
  el.innerHTML = html`<h1 class="vh">Map of building and projects</h1><div id="map"><p class="pad" style="padding-top:150px">Drawing the map...</p></div>
    <div class="maptop"><div class="find"><input id="town" type="search" placeholder="Find a town" aria-label="Find a town on the map" autocomplete="off" enterkeyhint="search"><button class="btn" id="here" aria-label="My location">${AIM}</button><ul class="hits" id="townHits" hidden></ul></div>
    <div class="row" role="group" aria-label="Show on the map"><button class="btn" data-l="cells" aria-pressed="true">New roofs</button><button class="btn" data-l="rank" aria-pressed="true">Top places</button><button class="btn" data-l="proj" aria-pressed="false">Projects</button><button class="btn" data-l="ind" aria-pressed="false">Industry</button><button class="btn" data-l="sites" aria-pressed="false">New sites</button></div><ul class="mapkey" id="vkey" aria-label="Top places" hidden>${["go", "wait", "skip"].map((k) => html`<li>${raw(mark(k))}${MARK[k][0]}</li>`)}</ul><ul class="mapkey" id="pkey" aria-label="Projects" hidden><li><i style="background:#261a63"></i>Open</li><li><i style="background:#6b5fc0"></i>Being built</li><li><i style="background:#fff"></i>Nothing built</li><li><i style="background:#c81e4a"></i>Stuck, dropped</li></ul><p class="dates" id="dates">Roofs: to 2023. <span id="extraDates"></span><span id="streets">Streets: Dec 2026.</span></p><p class="dates" id="say" role="status" hidden></p></div>
    <div class="mapcard" id="card" hidden></div>`.s;
  el.addEventListener("shown", () => start(el).catch((e) => {
    console.error(e);
    const net = /fetch|import|load|json: \d/i.test(e.message);
    $("#map", el).innerHTML = net ? html`<div class="pad stack" style="padding-top:150px"><h2>The map did not load</h2><p>The connection may have dropped. The lists hold the same places.</p><div class="row"><a class="btn go" href="#next">Places</a><a class="btn" href="#promises">Projects</a></div></div>`.s : html`<div class="pad stack" style="padding-top:90px"><h2>The map can't draw on this phone</h2><p>It needs a graphics feature that is switched off here. The lists hold the same places.</p><div class="row"><a class="btn go" href="#next">Places</a><a class="btn" href="#promises">Projects</a></div></div>`.s;
  }), { once: true });
}

async function start(el) {
  const [ml, cells, projects, D, V, base] = await Promise.all([import("../../vendor/maplibre/maplibre-gl.mjs"), next("cells"), next("projects"), next("places"), import("../lib/decide.js").catch(() => null), overview()]);
  const verdict = (p) => { try { const v = V?.verdictOf?.(p); return MARK[v] ? v : "none"; } catch { return "none"; } };
  const top = D.places; // every place the list can name, or a "go" from the list is missing here
  $("#vkey", el).hidden = !top.some((p) => verdict(p) !== "none");
  const marks = await Promise.all(Object.keys(MARK).map(async (k) => [k, await picture(k)]));
  const box = $("#map", el); if (!box?.isConnected) return;
  box.innerHTML = "";
  register(ml);
  const home = store.get("brief", null)?.near || store.get("near", null), from = home ? `${home.x},${home.y}` : "";
  const view = seen?.from === from ? { center: seen.center, zoom: seen.zoom } : home ? { center: [home.x, home.y], zoom: 9.5 } : INDIA;
  const m = new ml.Map({ container: box, style, ...view, attributionControl: { compact: true, customAttribution: "Roofs: Google, CC BY 4.0" }, dragRotate: false, maxZoom: 15, zoomLevelsToOverscale: 3 });
  m.touchZoomRotate.disableRotation();
  m.on("moveend", () => { seen = { center: m.getCenter(), zoom: m.getZoom(), from }; });
  if (home && seen?.from !== from) { // wide enough to show the nearest places worth a visit, not only the town
    const go = D.places.filter((p) => verdict(p) === "go").map((p) => [Math.hypot((p.x - home.x) * Math.cos(home.y * Math.PI / 180), p.y - home.y) * 111, p]).sort((a, b) => a[0] - b[0]).slice(0, 2).filter((o) => o[0] < 120);
    if (go.length) { const xs = [home.x, ...go.map((o) => o[1].x)], ys = [home.y, ...go.map((o) => o[1].y)]; m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 70, maxZoom: 9.5, animate: false }); }
  }
  addEventListener("hashchange", () => m.remove(), { once: true });
  m.addControl(new ml.NavigationControl({ showCompass: false }), "bottom-right");
  box.map = m; // the browser test reads what is drawn
  const spot = (at, n = "") => m.getSource("spot").setData({ type: "Feature", properties: { n }, geometry: { type: "Point", coordinates: at } });
  m.once("style.load", () => {
    for (const [k, img] of marks) m.addImage(k, img, { pixelRatio: 3 });
    m.addSource("cells", { type: "geojson", data: { type: "FeatureCollection", features: cells.c.map((c) => ({ type: "Feature", properties: { a: c[2], b: c[3], g: c[3] - c[2] }, geometry: { type: "Point", coordinates: [c[0], c[1]] } })) } });
    m.addLayer({ id: "cells", type: "circle", source: "cells", paint: {
      "circle-color": "#c81e4a", "circle-opacity": ["interpolate", ["linear"], ["get", "g"], cells.min, 0.25, cells.min * 5, 0.85],
      "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], 3, ["interpolate", ["linear"], ["get", "g"], cells.min, 0.7, cells.min * 6, 2.2], 7, ["interpolate", ["linear"], ["get", "g"], cells.min, 1.8, cells.min * 6, 4.5], 11, ["interpolate", ["linear"], ["get", "g"], cells.min, 8, cells.min * 6, 18], 15, 120] } }, FIRST_ROAD); // under the roads, so both can be read
    m.addSource("proj", { type: "geojson", data: { type: "FeatureCollection", features: projects.map((p) => ({ type: "Feature", properties: { id: p.id, c: COLOR[p.s], dash: p.s === "paper" || p.s === "stuck" || p.s === "dropped" }, geometry: p.line.length > 1 ? { type: "LineString", coordinates: p.line } : { type: "Point", coordinates: p.line[0] } })) } });
    m.addLayer({ id: "projl", type: "line", source: "proj", filter: ["==", ["geometry-type"], "LineString"], layout: { "line-cap": "round", visibility: "none" }, paint: { "line-color": ["case", ["==", ["get", "c"], "#ffffff"], "#261a63", ["get", "c"]], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.2, 8, 3], "line-dasharray": ["case", ["get", "dash"], ["literal", [1, 2]], ["literal", [1, 0]]] } }, FIRST_NAME);
    m.addLayer({ id: "projp", type: "circle", source: "proj", filter: ["==", ["geometry-type"], "Point"], layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 3, 7, 6, 12, 9], "circle-color": ["get", "c"], "circle-stroke-color": "#261a63", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 3, 1.2, 8, 2] } }, FIRST_NAME);
    m.addSource("rank", { type: "geojson", data: { type: "FeatureCollection", features: top.map((p) => ({ type: "Feature", properties: { pid: p.id, n: p.n, v: verdict(p) }, geometry: { type: "Point", coordinates: [p.x, p.y] } })) } });
    /* Far out the marks lie under the city names. From zoom 6 they come first and names make way for them. */
    const pin = { "icon-image": ["get", "v"], "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.36, 7, 0.75, 12, 1.15], "icon-allow-overlap": true, "symbol-sort-key": ["match", ["get", "v"], "go", 3, "wait", 2, 1] };
    m.addLayer({ id: "rank", type: "symbol", source: "rank", maxzoom: 6, layout: { ...pin, "icon-ignore-placement": true } }, FIRST_NAME);
    m.addLayer({ id: "rankn", type: "symbol", source: "rank", minzoom: 9, layout: { "text-field": ["get", "n"], "text-font": ["Anek Semibold"], "text-size": 15, "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 1, "text-max-width": 8 }, paint: { "text-color": "#261a63", "text-halo-color": "#f1f6ef", "text-halo-width": 2.2 } });
    m.addLayer({ id: "rankz", type: "symbol", source: "rank", minzoom: 6, layout: pin });
    m.addSource("spot", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    m.addLayer({ id: "spot", type: "circle", source: "spot", paint: { "circle-radius": 9, "circle-color": "#f1f6ef", "circle-opacity": 0.35, "circle-stroke-color": "#261a63", "circle-stroke-width": 3 } }, FIRST_NAME);
    if (home) spot([home.x, home.y], home.n);
    goLive(m, (d) => { $("#streets", el).textContent = d ? `Streets: ${d === "now" ? "live, date not given" : `live, ${day(d)}`}.` : `Streets: ${day(base.date.slice(0, 7))}.`; });
  });
  finder(el, m, spot);
  /* Industrial land and building sites load only when asked for. */
  const extra = async (k) => {
    if (m.getSource(k)) return;
    const rows = (await next("mapped"))[k === "ind" ? "industry" : "sites"];
    if (m.getSource(k)) return;
    m.addSource(k, { type: "geojson", data: { type: "FeatureCollection", features: rows.map((r) => ({ type: "Feature", properties: { k, a: r[2], n: r[3] }, geometry: { type: "Point", coordinates: [r[0], r[1]] } })) } });
    m.addLayer({ id: k, type: "circle", source: k, paint: { "circle-color": k === "ind" ? "#0d6e5c" : "#f0762b", "circle-opacity": 0.8,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, ["interpolate", ["linear"], ["get", "a"], 4, 1, 2000, 3], 9, ["interpolate", ["linear"], ["get", "a"], 4, 4, 2000, 16]] } }, FIRST_NAME);
  };

  const card = $("#card", el);
  m.on("click", (e) => {
    const r = 12, q = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
    const hit = m.queryRenderedFeatures(q, { layers: ["rank", "rankz", "rankn", "projp", "projl", "sites", "ind", "cells"].filter((l) => m.getLayer(l) && m.getLayoutProperty(l, "visibility") !== "none") });
    const k = hit.find((h) => h.properties.pid), pl = k && D.places.find((x) => x.id === k.properties.pid);
    const p = hit.find((h) => h.properties.id), g = !p && !pl && hit.find((h) => h.properties.k), c = hit.filter((h) => h.layer.id === "cells").sort((a, b) => b.properties.g - a.properties.g)[0];
    if (!p && !c && !pl && !g) { card.hidden = true; return; }
    const spot = pl ? [pl.x, pl.y] : g || (!p && c) ? (g || c).geometry.coordinates : [e.lngLat.lng, e.lngLat.lat], at = spot.map(Number);
    const near = D.places.map((x) => [Math.hypot((x.x - at[0]) * Math.cos(at[1] * Math.PI / 180), x.y - at[1]) * 111, x]).sort((a, b) => a[0] - b[0])[0];
    const pr = p && projects.find((x) => x.id === p.properties.id);
    card.innerHTML = html`<button class="shut" aria-label="Close">${icon("close")}</button>${pl ? html`${verdict(pl) !== "none" ? html`<p class="verdict">${raw(mark(verdict(pl)))}${MARK[verdict(pl)][0]}</p>` : ""}<h3>${pl.n}</h3><p class="small">${whereabouts(pl)}. Roofs ${growth(pl)} from 2016 to 2023.</p>${pr ? html`<p class="small">${tag(pr.s)} ${pr.n}, also here.</p>` : ""}` : pr ? html`<div class="row">${tag(pr.s)}<span class="small soft">as of ${day(pr.asof)}</span></div><h3>${pr.n}</h3><p class="small">${pr.status}</p>` : g ? html`<h3>${g.properties.n || (g.properties.k === "ind" ? "Industrial land" : "Building site")}</h3><p class="small">${n0(g.properties.a)} acres ${g.properties.k === "ind" ? "marked as industrial on OpenStreetMap. Volunteers draw it, so some areas are missing." : "marked as a building site on OpenStreetMap since 2024. It may be finished or stalled by now."}</p>` : html`<h3>${n0(c.properties.g)} acres of new roof</h3><p class="small">In this 1.25 km square, roofs went from ${n0(c.properties.a)} acres in 2016 to ${n0(c.properties.b)} in 2023.</p>`}
      ${pl ? html`<a class="link" href="#place-${pl.id}">See photos and what is behind it</a>` : near && near[0] < 12 ? html`<a class="link" href="#place-${near[1].id}">Open ${near[1].n}, ${Math.round(near[0]) || "under 1"} km away</a>` : html`<a class="link" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query=${at[1].toFixed(5)},${at[0].toFixed(5)}">Open this spot in Google Maps</a>`}`.s;
    card.hidden = false; $(".shut", card).onclick = () => { card.hidden = true; };
  });
  el.querySelector(".maptop").onclick = async (e) => {
    const b = e.target.closest("[data-l]"); if (!b) return;
    const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); if (b.dataset.l === "proj") $("#pkey", el).hidden = !on;
    if (b.dataset.l === "rank") $("#vkey", el).hidden = !on || !top.some((p) => verdict(p) !== "none");
    if (!m.getSource("rank")) { b.setAttribute("aria-pressed", !on); return; } // still drawing
    if (on && (b.dataset.l === "ind" || b.dataset.l === "sites")) try { await extra(b.dataset.l); } catch { b.setAttribute("aria-pressed", false); return; }
    const lit = (k) => el.querySelector(`[data-l="${k}"]`).getAttribute("aria-pressed") === "true";
    $("#extraDates", el).textContent = [lit("proj") && "Projects: Oct 2026.", (lit("ind") || lit("sites")) && "Industry, sites: Dec 2026."].filter(Boolean).join(" ") + " ";
    for (const l of { cells: ["cells"], rank: ["rank", "rankn", "rankz"], proj: ["projl", "projp"], ind: ["ind"], sites: ["sites"] }[b.dataset.l]) m.setLayoutProperty(l, "visibility", on ? "visible" : "none");
  };
}

/* Search and "My location". Both end the same way: the map goes there and rings the spot. */
function finder(el, m, spot) {
  const input = $("#town", el), hits = $("#townHits", el), say = $("#say", el), here = $("#here", el);
  const tell = (t) => { say.textContent = t; say.hidden = !t; };
  const go = (at, zoom, n) => { spot(at, n); m.flyTo({ center: at, zoom, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1200 }); };
  let found = [], turn = 0;
  const pick = (t) => { if (!t) return; input.value = t.n; hits.hidden = true; input.blur(); tell(""); go([t.x, t.y], 11, t.n); };
  input.oninput = async () => {
    const mine = ++turn, list = input.value.trim().length > 1 ? await findTowns(input.value, 5).catch(() => null) : [];
    if (mine !== turn) return;
    found = list || [];
    hits.hidden = input.value.trim().length < 2;
    hits.innerHTML = (found.length ? html`${found.map((t, i) => html`<li><button data-i="${i}"><b>${t.n}</b><br><span class="small soft">${t.d === t.n ? "" : `${t.d}, `}${t.s}</span></button></li>`)}` : html`<li><p class="small">${list ? "No town by that name. Try the nearest bigger town." : "The town list did not load. Try again."}</p></li>`).s;
  };
  input.onkeydown = (e) => { if (e.key === "Enter") pick(found[0]); if (e.key === "Escape") hits.hidden = true; };
  hits.onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) pick(found[+b.dataset.i]); };
  m.on("dragstart", () => { hits.hidden = true; tell(""); });
  here.onclick = () => {
    if (!navigator.geolocation) { tell("This phone does not share its location here. Search for your town instead."); return; }
    here.setAttribute("aria-busy", true); tell("");
    navigator.geolocation.getCurrentPosition((p) => { here.removeAttribute("aria-busy"); go([p.coords.longitude, p.coords.latitude], 12, "You are here"); },
      (e) => { here.removeAttribute("aria-busy"); tell(e.code === 1 ? "Location is switched off for this page. Search for your town instead." : "Your phone could not find its location. Search for your town instead."); },
      { timeout: 10000, maximumAge: 60000 });
  };
}

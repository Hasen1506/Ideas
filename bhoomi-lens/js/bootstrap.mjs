// MapLibre 6 is an ES module; expose its namespace to the existing app scripts.
import * as maplibregl from "../vendor/maplibre/maplibre-gl.mjs";
window.maplibregl = maplibregl;
// Ask for the street map first. When the tile service is down the map starts on a
// plain background instead of waiting behind the loading screen for ever.
const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6000);
window.BL_STYLE = await fetch("https://tiles.openfreemap.org/styles/dark", { signal: ctl.signal })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null);
clearTimeout(timer);
await import("./app.js");

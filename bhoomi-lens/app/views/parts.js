import { html, raw, esc, safeUrl, host, day } from "../lib/util.js";

const PATHS = {
  next: "M3 19l6-7 4 4 8-10M15 6h6v6",
  map: "M9 4L3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5L9 4zM9 4v13M15 6.5v13",
  replay: "M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5M12 8v4.5l3 2",
  quote: "M6 3h12v18H6zM6 7h5M6 11h8M6 15h5",
  saved: "M6 3h12v18l-6-4.5L6 21z",
  back: "M15 5l-7 7 7 7",
  table: "M3 9h18M5 9v10M19 9v10M8 5h8",
  out: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  close: "M6 6l12 12M18 6L6 18",
};
export const icon = (k) => raw(`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[k]}"/></svg>`);

export const source = (url, label) => {
  const u = safeUrl(url);
  return u ? html`<a class="src" href="${u}" target="_blank" rel="noopener noreferrer">${label || host(u)}</a>` : "";
};

/* What stands on the ground, in the same five words everywhere. */
export const STATE = {
  open: ["Open", "open"], part: ["Partly open", "open"], build: ["Being built", "build"],
  paper: ["Nothing built yet", "paper"], stuck: ["Stuck", "stop"], dropped: ["Dropped", "stop"],
};
export const tag = (s) => html`<span class="tag ${STATE[s][1]}">${STATE[s][0]}</span>`;

/* Built-up area by year. The part added since the first year is kumkum. */
export function spark(b) {
  const max = Math.max(...b, 0.01);
  return html`<span class="spark" aria-hidden="true">${b.map((v) => raw(`<i class="new" style="height:${Math.max(4, (v / max) * 100).toFixed(0)}%;--n:${(Math.max(0, (v - b[0]) / v) * 100).toFixed(0)}%"></i>`))}</span>`;
}

export function wipe(img, name, eager) {
  return html`<figure class="wipe" data-wipe>
    <img src="${img.a}" alt="${name} from space, ${day(img.da)}" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')} width="640" height="640">
    <img class="after" src="${img.b}" alt="${name} from space, ${day(img.db)}" ${raw(eager ? "" : 'loading="lazy"')} width="640" height="640">
    <input type="range" min="0" max="100" value="50" aria-label="Slide between ${day(img.da)} and ${day(img.db)}">
    <span class="line"></span>
    <span class="stamp l">${day(img.da)}</span><span class="stamp r">${day(img.db)}</span>
  </figure>`;
}
export function bindWipes(root) {
  for (const w of root.querySelectorAll("[data-wipe]")) {
    const input = w.querySelector("input");
    input.addEventListener("input", () => { w.classList.remove("tease"); w.style.setProperty("--x", input.value + "%"); });
  }
}

export const CREDIT = "Photos: Copernicus Sentinel data, processed by ESA and Element 84. Building measurements: Google Open Buildings 2.5D Temporal, CC BY 4.0. Land cover: ESA WorldCover 2020 and 2021, CC BY 4.0. Water: European Commission JRC and Google. Height: Copernicus DEM. River flood model: World Bank Group, GAR Atlas, Rudari et al. 2015. Names, roads, water, stations, services, industrial land and building sites: Overture Maps and OpenStreetMap contributors, ODbL. Live streets: OpenFreeMap and OpenMapTiles.";
export { esc };

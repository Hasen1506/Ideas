import { $, html } from "./lib/util.js";
import { icon } from "./views/parts.js";
import { t } from "./lib/lang.js";

const TABS = [["next", "Find", "Find a place"], ["map", "Map", "Map"], ["quote", "Quote", "Check a quote"], ["saved", "Saved", "Saved"]];
const VIEWS = {
  next: () => import("./views/next.js").then((m) => m.nextView),
  place: () => import("./views/place.js").then((m) => m.placeView),
  map: () => import("./views/map.js").then((m) => m.mapView),
  replay: () => import("./views/replay.js").then((m) => m.replayView),
  quote: () => import("./views/quote.js").then((m) => m.quoteView),
  visit: () => import("./views/visit.js").then((m) => m.visitView),
  report: () => import("./views/report.js").then((m) => m.reportView),
  saved: () => import("./views/saved.js").then((m) => m.savedView),
  promises: () => import("./views/promises.js").then((m) => m.promisesView),
  fresh: () => import("./views/fresh.js").then((m) => m.freshView),
  tested: () => import("./views/tested.js").then((m) => m.testedView),
};
const HOME = { place: "next", visit: "next", report: "next", replay: "next", promises: "next", tested: "next", fresh: "next" };
const app = $("#app");
let turn = 0, leave = null;
const scrolls = new Map();

$("#tabs").innerHTML = html`${TABS.map(([id]) => html`<li><a href="#${id}">${icon(id)}<span>${t("t" + id)}</span></a></li>`)}`.s;
addEventListener("langset", () => { for (const a of $("#tabs").querySelectorAll("a")) a.querySelector("span").textContent = t("t" + a.hash.slice(1)); });

/* Routes are plain names (#quote, #place-hosur) so a link survives being
 * pasted into any chat app. */
async function go() {
  const hash = location.hash.slice(1) || "next";
  if (/(^|&)(l|y|h|s|d|pt)=/.test(hash)) { location.replace("atlas.html#" + hash); return; } // links shared from the first version
  const [, name, arg] = hash.match(/^([a-z]+)(?:-(.+))?$/) || [, "next"];
  const id = VIEWS[name] ? name : "next", mine = ++turn;
  if (leave) { scrolls.set(leave, scrollY); }
  for (const a of $("#tabs").querySelectorAll("a")) {
    if (a.hash === "#" + (HOME[id] || id)) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  /* On a weak signal the old screen must not stay up and catch the next tap. */
  const slow = leave !== null && setTimeout(() => { if (mine === turn) { app.innerHTML = `<div class="pad" style="padding-top:34px"><p class="lead soft" role="status">Opening...</p></div>`; scrollTo(0, 0); } }, 180);
  try {
    const view = await VIEWS[id]();
    if (mine !== turn) return;
    app.onclick = null;
    const root = document.createElement("div");
    root.className = "view view-" + id;
    await view(root, arg);
    if (mine !== turn) return;
    clearTimeout(slow);
    app.replaceChildren(root);
    const back = $(".back", root);
    if (back && leave !== null) { back.setAttribute("aria-label", "Back"); back.onclick = (e) => { e.preventDefault(); history.back(); }; }
    root.dispatchEvent(new CustomEvent("shown"));
    const h1 = $("h1", root);
    document.title = id === "next" ? "Bhoomi Lens" : `${h1?.textContent || "Bhoomi Lens"} | Bhoomi Lens`;
    if (leave !== null && h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    scrollTo(0, id === "next" || id === "place" ? scrolls.get(hash) || 0 : 0);
  } catch (e) {
    clearTimeout(slow);
    if (mine !== turn) return;
    console.error(e);
    app.innerHTML = html`<div class="pad stack" style="padding-top:34px"><h1>This page did not load</h1><p class="lead">The connection may have dropped. Nothing you saved is lost.</p><button class="btn go" id="retry">Try again</button></div>`.s;
    $("#retry").onclick = go;
  }
  leave = hash;
}
addEventListener("hashchange", go);
go().then(() => setTimeout(() => { for (const v of ["quote", "place", "saved"]) VIEWS[v]().catch(() => {}); }, 1200)); // ready before the first tap

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {}); // the app works without it
}

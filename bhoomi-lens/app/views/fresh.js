import { html, day } from "../lib/util.js";
import { next } from "../lib/data.js";
import { source } from "./parts.js";

/* The newest date in every layer, oldest first where it matters most. */
export async function freshView(el) {
  const F = await next("fresh");
  el.innerHTML = html`<div class="pad" style="padding-top:14px"><a class="link" href="#next">Find a place</a>
      <h1>How new is each layer?</h1>
      <p class="lead" style="margin-top:12px">Roof measurements stop in 2023. Open land and water stop in 2021. Everything else is newer.</p></div>
    <ol class="layers pad" style="padding-top:14px">${F.layers.map((l) => html`<li class="${["roofs", "cover", "water"].includes(l.id) ? "old" : ""}"><time>${l.on ? day(l.on) : "Live"}</time><div><h3>${l.n}</h3><p style="margin-top:4px">${l.t} ${l.u ? source(l.u) : ""}</p></div></li>`)}</ol>
    <section class="pad stack" style="border-top:1.5px solid var(--ink)"><h2>What this means for you</h2>
      <p>A place can have slowed, or a new one started, since 2023. The 2026 photo is the quickest check, and standing there is the best one.</p>
      <p class="small soft">All of it was last read on ${day(F.read)}. Only the street map and the weekly headlines on your saved places update by themselves after that.</p>
      <p>The first Bhoomi Lens map is still here, with its state scenarios, farm land and project simulator. Its prices and forecasts are assumptions, not measurements. <a href="atlas.html">Open the old map</a></p></section>`.s;
}

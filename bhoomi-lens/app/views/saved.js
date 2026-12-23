import { $, html, raw, rupee, big, times, day, n0 } from "../lib/util.js";
import { store, next } from "../lib/data.js";
import { loadQuote } from "./quote.js";
import { spark } from "./parts.js";
import { growth, tenths, added3, strip } from "./next.js";

export async function savedView(el) {
  const ids = store.get("places", []), quotes = store.get("quotes", []);
  const all = ids.length ? [...(await next("places")).places, ...(await next("towns").catch(() => ({ places: [] }))).places] : [];
  const places = ids.map((id) => all.find((p) => p.id === id)).filter(Boolean), gone = ids.length - places.length;
  el.innerHTML = html`
    <div class="pad" style="padding-top:26px"><h1>Saved</h1>
      <p class="lead soft" style="margin-top:12px">${places.length || quotes.length ? "Kept on this phone only." : "Save a place or a quote and it waits here, on this phone only."}</p></div>
    ${places.length ? html`<section class="pad"><h2>Places, side by side</h2>
      <div class="scroll" style="margin-top:12px"><table class="compare"><thead><tr><th></th>${places.map((p) => html`<th scope="col"><a href="#place-${p.id}">${p.n}</a></th>`)}</tr></thead><tbody>
        <tr><th scope="row">Roofs, 2016 to 2023</th>${places.map((p) => html`<td>${spark(p.b)}<span class="num">${growth(p)}</span></td>`)}</tr>
        <tr><th scope="row">New roofs, 2020 to 2023</th>${places.map((p) => html`<td class="num">${n0(added3(p))} acres</td>`)}</tr>
        <tr><th scope="row">Similar places that kept building fast</th>${places.map((p) => html`<td class="num">${p.p == null ? "Not worked out" : `${tenths(p.p)} in 10`}</td>`)}</tr>
        <tr><th scope="row">Six questions</th>${places.map((p) => html`<td>${p.m ? strip(p.m) : "Not worked out"}</td>`)}</tr>
        <tr><th scope="row">Strongest case against</th>${places.map((p) => html`<td class="small">${p.no || "Not worked out"}</td>`)}</tr>
        <tr><th scope="row">Projects within 15 km</th>${places.map((p) => html`<td>${!p.ev ? "Not worked out" : p.ev.projects ? `${p.ev.projects} on record` : "None on record"}</td>`)}</tr>
        <tr><th scope="row"></th>${places.map((p) => html`<td><button class="link" data-drop="${p.id}">Remove</button></td>`)}</tr>
      </tbody></table></div></section>` : ""}
    ${gone ? html`<p class="pad small" style="padding-top:14px">${gone === 1 ? "One saved place is" : `${gone} saved places are`} no longer on our list. <button class="link" id="tidy">Clear ${gone === 1 ? "it" : "them"}</button></p>` : ""}
    ${quotes.length ? html`<section class="pad"><h2>Quotes</h2><ul class="quotes">${quotes.map((q, i) => html`<li><button data-open="${i}"><b>${q.street ? q.street + ", " : ""}${q.place}</b><br><span class="num">${rupee(q.ask)} a sq ft, ${times(q.ratio)} times official${q.area ? `, ${big(q.ask * q.area)}` : ""}</span><br><span class="small soft">Checked ${day(String(q.at).slice(0, 10))}</span></button><button class="link" data-del="${i}" aria-label="Remove the quote for ${q.place}">Remove</button></li>`)}</ul></section>` : ""}
    ${!places.length && !quotes.length ? html`<div class="pad row" style="padding-block:22px"><a class="btn go" href="#next">See where India is building</a><a class="btn" href="#quote">Check a quote</a></div>` : ""}
    <section class="pad stack"><h2>Older tools</h2>
      <p>The first Bhoomi Lens map is still here: the state-by-state scenarios, the area drawing tool, the screener, farm land and the project simulator. Its prices and forecasts are assumptions, not measurements.</p>
      <a class="btn wide" href="atlas.html">Open the scenario map</a></section>`.s;
  el.onclick = (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.id === "tidy") store.set("places", places.map((p) => p.id));
    else if (t.dataset.drop) store.set("places", ids.filter((x) => x !== t.dataset.drop));
    else if (t.dataset.del) store.set("quotes", quotes.filter((_, i) => i !== +t.dataset.del));
    else if (t.dataset.open) { loadQuote(quotes[+t.dataset.open].q); location.hash = "#quote"; return; }
    else return;
    savedView(el);
  };
  void raw; void $;
}

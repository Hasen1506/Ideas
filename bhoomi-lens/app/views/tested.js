import { html, raw, n0 } from "../lib/util.js";
import { next } from "../lib/data.js";
import { CREDIT } from "./parts.js";

export async function testedView(el) {
  const T = await next("tested");
  const max = Math.max(...T.rows.map((r) => r.hit));
  el.innerHTML = html`<div class="pad" style="padding-top:26px"><a class="link" href="#next">Where next</a><h1>Does the ranking work?</h1>
      <p class="lead" style="margin-top:12px">${T.finding}</p></div>
    <section class="pad stack" style="margin-top:22px;border-top:1.5px solid var(--ink)"><h2>How often each method was right</h2>
      <p>We stood in 2020, using only maps up to that year, and picked ${n0(T.picks)} places. A pick was right if the place turned out among the fastest ${T.top}% of builders in India by 2023, which took ${n0(T.acres)} acres of new roof or more.</p>
      <ul class="race">${T.rows.map((r) => html`<li class="${r.us ? "best" : ""}"><div class="row" style="justify-content:space-between"><b>${r.name}</b><b class="num">${Math.round(r.hit * 100)}%</b></div><span class="track"><i style="width:${((r.hit / max) * 100).toFixed(0)}%"></i></span></li>`)}</ul>
      <p class="small soft">${T.note}</p></section>
    ${T.sections.map((s) => html`<section class="pad stack"><h2>${s.h}</h2>${s.p.map((p) => html`<p>${p}</p>`)}${s.table ? html`<div class="scroll"><table class="compare"><thead><tr>${s.table[0].map((c) => html`<th>${c}</th>`)}</tr></thead><tbody>${s.table.slice(1).map((r) => html`<tr>${r.map((c, i) => (i ? html`<td class="num">${c}</td>` : html`<th scope="row">${c}</th>`))}</tr>`)}</tbody></table></div>` : ""}</section>`)}
    <p class="credit pad">${CREDIT}</p>`.s;
  void raw;
}

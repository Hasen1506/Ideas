import { html, raw, n0 } from "../lib/util.js";
import { next } from "../lib/data.js";
import { CREDIT } from "./parts.js";
import { RULES } from "../lib/decide.js";

export async function testedView(el) {
  const T = await next("tested");
  const max = Math.max(...T.rows.map((r) => r.hit));
  el.innerHTML = html`<div class="pad" style="padding-top:26px"><a class="link" href="#next">Find a place</a><h1>Why trust this?</h1>
      <p class="lead" style="margin-top:12px">We stood in 2020 with older maps only and let the rules choose. Then we looked at what really got built by 2023.</p></div>
    <section class="pad stack"><h2>Go, wait or skip, on the past</h2>
      <ul class="race">${T.verdict.map((r) => html`<li class="${r.v === "go" ? "best" : ""}"><div class="row" style="justify-content:space-between"><b>${r.n}</b><b class="num">${r.hit} in 100</b></div><span class="track"><i style="width:${r.hit}%"></i></span><span class="small soft">kept building fast, of ${n0(r.of)} places</span></li>`)}</ul>
      <p>This tests the two growth checks, on states the odds had not learned from. The land, project, purpose and price checks have no past to be tested on, so they are plain caution. And all of this is about building, not price: in Tamil Nadu, places that built more did not see official rates rise more.</p></section>
    <section class="pad stack"><h2>The seven checks</h2><ol class="dots">
      <li><b>Pace.</b> ${RULES.pace} acres of new roof or more in three years. That is India's fastest 5%.</li>
      <li><b>Odds.</b> At least ${RULES.odds[0] * 100} in 100 places like it kept building fast. Under ${RULES.odds[1] * 100} means skip.</li>
      <li><b>Since 2023.</b> Shown, but it decides nothing. It is our own estimate from satellite images. Checked on 2021 to 2023, places it called strong were truly in the top third 61 times in 100.</li>
      <li><b>Land.</b> Water, steep ground, forest or a military area. Two worries, or ${RULES.water}% ever under water, means skip. One worry, or a hit on the river flood model, is shown for you to check.</li>
      <li><b>Promises.</b> At least half the big projects near it are open or being built. To build a home, this is shown but decides nothing.</li>
      <li><b>Your purpose.</b> For a home, roofs averaging over ${RULES.sheds[1]} sq m mean sheds, so skip. A mix is shown but decides nothing. For a shop or godown, sheds or ${n0(250)} acres of industry nearby. To hold, no flood of new plots and not mostly sheds.</li>
      <li><b>Your money.</b> The asking price we hold passes when it buys the whole plot and is no more than ${RULES.gap} times the official rate, where we hold one. It stays open down to ${RULES.near * 100}% of the plot, and fails below that. If it can't buy even ${RULES.small} sq ft, skip. With no price held, it fails if your budget is below what nine in ten hotspots ask, or would buy less than half the plot at the nearest price we hold within 15 km.</li></ol>
      <p>One failed check means wait. The ones marked skip mean skip. What we can't see decides nothing, but a place with a known price that fits comes before one without. Odds within five points count as a tie. After that come fewer open questions, then acres.</p></section>
    <section class="pad"><h2>Could you do better?</h2><a class="go2" href="#replay" style="margin-top:6px"><span><b>Play 2020 again</b>See four places as they looked then, choose one, and find out.</span></a></section>
    <section class="pad stack"><h2>The odds behind it</h2><p>${T.finding}</p></section>
    <section class="pad stack" style="margin-top:22px;border-top:1.5px solid var(--ink)"><h2>How often each method was right</h2>
      <p>We stood in 2020, using only maps up to that year, and picked ${n0(T.picks)} places. A pick was right if the place turned out among the fastest ${T.top}% of builders in India by 2023, which took ${n0(T.acres)} acres of new roof or more.</p>
      <ul class="race">${T.rows.map((r) => html`<li class="${r.us ? "best" : ""}"><div class="row" style="justify-content:space-between"><b>${r.name}</b><b class="num">${Math.round(r.hit * 100)}%</b></div><span class="track"><i style="width:${((r.hit / max) * 100).toFixed(0)}%"></i></span></li>`)}</ul>
      <p class="small soft">${T.note}</p></section>
    ${T.sections.map((s) => html`<section class="pad stack"><h2>${s.h}</h2>${s.p.map((p) => html`<p>${p}</p>`)}${s.table ? html`<div class="scroll"><table class="compare"><thead><tr>${s.table[0].map((c) => html`<th>${c}</th>`)}</tr></thead><tbody>${s.table.slice(1).map((r) => html`<tr>${r.map((c, i) => (i ? html`<td class="num">${c}</td>` : html`<th scope="row">${c}</th>`))}</tr>`)}</tbody></table></div>` : ""}</section>`)}
    <p class="credit pad">${CREDIT}</p>`.s;
  void raw;
}

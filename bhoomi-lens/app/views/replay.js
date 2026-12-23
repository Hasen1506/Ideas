import { $, html, raw, day, n0 } from "../lib/util.js";
import { next, store } from "../lib/data.js";
import { CREDIT, wipe, bindWipes } from "./parts.js";

/* Eight real rounds. In each, four places from one state as they stood in 2020,
 * all already building. One pulled well ahead by 2023. States and places were
 * drawn at random; a draw was kept when the winner added 80 acres or more and
 * at least 1.8 times the runner-up, so every round has a clear answer. */
let g = store.get("replay", { i: 0, you: 0, model: 0, picks: [] });
const fresh = () => ({ i: 0, you: 0, model: 0, picks: [] });

export async function replayView(el) {
  const { rounds } = await next("replay");
  if (g.i > rounds.length || g.n !== rounds.length) g = { ...fresh(), n: rounds.length };
  const save = () => store.set("replay", g);
  const ask = () => {
    const r = rounds[g.i];
    el.innerHTML = html`<div class="pad" style="padding-top:26px"><p class="small soft num">Round ${g.i + 1} of ${rounds.length}. You ${g.you}, ranking ${g.model}</p>
      <h1>It is 2020. Which one builds most?</h1><p class="lead soft" style="margin-top:10px">Four places in ${r.state}, each 6 km across. Look for new roads, bare plots and scattered roofs.</p></div>
      <ul class="four pad">${r.o.map((o, i) => html`<li><button data-i="${i}"><img src="${o.a}" alt="Option ${i + 1} from space" width="420" height="420"><span><b>Pick ${i + 1}</b><span class="small">Photo from ${day(o.da)}</span></span></button></li>`)}</ul>`.s;
    el.querySelector(".four").onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) { reveal(+b.dataset.i); } };
  };
  const reveal = (pick) => {
    const r = rounds[g.i], best = r.o.reduce((m, o, i) => (o.y[2] - o.y[1] > r.o[m].y[2] - r.o[m].y[1] ? i : m), 0);
    const won = pick === best, mod = r.pick === best;
    if (won) g.you++; if (mod) g.model++;
    g.picks.push(pick); g.i++; save();
    const max = Math.max(...r.o.map((o) => o.y[2] - o.y[1]));
    el.innerHTML = html`<div class="pad" style="padding-top:26px"><p class="small soft num">You ${g.you}, ranking ${g.model}</p>
      <h1>${won ? "Yes. You saw it coming." : `It was ${r.o[best].n}.`}</h1>
      <p class="lead soft" style="margin-top:10px">New roofs from 2020 to 2023, in acres.</p></div>
      <ul class="pad race">${r.o.map((o, i) => { const a = Math.max(0, o.y[2] - o.y[1]); return html`<li class="${i === best ? "best" : ""}"><div class="row" style="justify-content:space-between"><b>${i + 1}. ${o.n}, ${o.d}</b><b class="num">${n0(a)}</b></div><span class="track"><i style="width:${((a / max) * 100).toFixed(0)}%"></i></span><span class="small">${[i === pick && "Your pick", i === r.pick && "The ranking's pick"].filter(Boolean).join(". ") || raw("&nbsp;")}</span></li>`; })}</ul>
      <div style="margin-top:14px">${wipe({ a: r.o[best].a, b: r.o[best].b, da: r.when, db: r.then }, r.o[best].n, true)}</div>
      <div class="pad stack" style="padding-block:18px 26px">${r.why ? html`<p>${r.why}</p>` : ""}<button class="btn go wide" id="on">${g.i < rounds.length ? "Next round" : "See how you did"}</button></div>`.s;
    bindWipes(el); $("#on", el).onclick = () => { (g.i < rounds.length ? ask : end)(); scrollTo(0, 0); const h = $("h1", el); h.tabIndex = -1; h.focus({ preventScroll: true }); };
    scrollTo(0, 0); $("h1", el).tabIndex = -1; $("h1", el).focus({ preventScroll: true });
  };
  const end = () => {
    const n = rounds.length;
    el.innerHTML = html`<div class="pad stack" style="padding-block:26px"><h1>You got ${g.you} of ${n}. The ranking got ${g.model}.</h1>
      <p class="lead">Guessing blind would get about ${Math.round(n / 4)}.</p>
      <p>${g.you >= g.model ? "Your eye did at least as well as the ranking this time." : "The ranking had one advantage: it knew how many roofs each place had added since 2017."} These rounds were chosen to have one clear winner, so real choices are harder. Over 1,211 rounds built the same way the simplest ranking, most new roofs lately, picks the winner 77 times in 100.</p>
      <p>What carries over: scattered roofs with new roads between them tend to fill in. Dense places have no room, and empty ones need a reason first.</p>
      <a class="btn go wide" href="#next">Look at today's places</a><button class="btn wide" id="again">Play again</button><p class="credit">${CREDIT}</p></div>`.s;
    $("#again", el).onclick = () => { g = { ...fresh(), n }; save(); ask(); };
  };
  if (g.i >= rounds.length) end(); else ask();
}

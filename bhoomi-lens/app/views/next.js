import { $, html, raw, day, n0 } from "../lib/util.js";
import { next, store } from "../lib/data.js";
import { spark, wipe, bindWipes, CREDIT, icon } from "./parts.js";

let state = { region: store.get("region", ""), lens: store.get("lens", "most"), more: 1 };
export const tenths = (p) => Math.max(1, Math.min(9, Math.round(p * 10)));
export const added = (p) => p.b[p.b.length - 1] - p.b[0];
export const growth = (p) => { const r = added(p) / Math.max(p.b[0], 1); return r >= 1.5 ? `${Math.round((r + 1) * 10) / 10} times` : `up ${Math.round(r * 100)}%`; };

export function evidence(p) {
  const e = p.ev, d = (k, label) => html`<span class="${k}"><i></i>${label}</span>`;
  return html`<div class="ev" aria-label="Evidence held for this place">
    ${d("yes", "Buildings")}
    ${e.projects ? d("yes", `Projects ${e.projects}`) : d("no", "No projects")}
    ${e.rera == null ? d("gap", "RERA not read") : e.rera ? d("yes", "RERA") : d("no", "No RERA")}</div>`;
}

export async function nextView(el) {
  const D = await next("places");
  const states = D.states;
  if (state.region && !states.some((s) => s.n === state.region)) state.region = "";
  el.innerHTML = html`<div id="hero"></div>
    <div class="pad picker">
      <div class="sel"><label class="vh" for="region">Region</label><select id="region"><option value="">All of India</option>${states.map((s) => html`<option ${raw(s.n === state.region ? "selected" : "")}>${s.n}</option>`)}</select></div>
      <div class="lenses" role="group" aria-label="Show places by"><button data-lens="most">Most new building</button><button data-lens="start">Just starting</button><button data-lens="gap">Promised, not built</button></div>
      <p class="small soft" id="lensNote"></p>
    </div>
    <ol class="places pad" id="places"></ol>
    <div class="pad" id="moreBox"></div>
    <section class="pad stack"><h2>Could you have picked these in 2020?</h2><p>See four places as they looked then, choose the one that would build most, and find out.</p><a class="btn go" href="#replay">${icon("replay")} Try the 2020 replay</a></section>
    <section class="pad stack"><h2>What this can and can't tell you</h2>
      <p>It measures roofs from space and tests its own ranking against what happened next. It does not know land prices. Fast building can also mean too many plots for sale.</p>
      <a class="link" href="#tested">How the ranking was tested</a>
      <p class="credit">${CREDIT}</p></section>`.s;

  const draw = () => {
    const inR = D.places.filter((p) => !state.region || p.s === state.region);
    const list = state.lens === "gap" ? [] : inR.filter((p) => p.r[state.lens]).sort((a, b) => a.r[state.lens] - b.r[state.lens]);
    const top = list[0] || inR[0] || D.places[0];
    const span = `${D.years[0]} and ${D.years[D.years.length - 1]}`;
    $("#hero", el).innerHTML = html`${top.img ? wipe(top.img, top.n, true) : ""}
      <a class="pad heroText" href="#place-${top.id}"><h1>${top.n} is filling in</h1>
      <p class="lead">Roofs inside this 6 km square ${growth(top).startsWith("up") ? `grew ${growth(top).slice(3)}` : `grew to ${growth(top)} their area`} between ${span}. <u>See what is behind it</u></p></a>`.s;
    bindWipes($("#hero", el));
    for (const b of el.querySelectorAll("[data-lens]")) b.setAttribute("aria-pressed", b.dataset.lens === state.lens);
    $("#lensNote", el).textContent = { most: `Ranked by where fast building is most likely to have continued to 2026.`, start: "Still mostly open land, but building has sped up. More uncertain than the first list.", gap: "" }[state.lens];
    const show = list.slice(1, 1 + state.more * 12);
    $("#places", el).innerHTML = html`${show.map((p) => html`<li><a class="place" href="#place-${p.id}">
      ${p.img ? html`<img src="${p.img.b}" alt="" loading="lazy" width="92" height="92">` : html`<span class="noimg"></span>`}
      <div><h3>${p.n}${p.l ? html`<span class="local">${p.l}</span>` : ""}</h3><p class="small soft">${p.d === p.n ? "" : p.d + ", "}${p.s}</p>
      <div class="reading">${spark(p.b)}<span class="small"><b>${growth(p)}</b> since ${D.years[0]}</span></div>${evidence(p)}</div></a></li>`)}`.s;
    $("#moreBox", el).innerHTML = (list.length > show.length + 1 ? html`<button class="btn wide" id="more">Show more places</button>` : list.length ? "" : html`<p class="unknown">No place in ${state.region} passes this test yet. ${state.lens === "start" ? "Try Most new building." : ""}</p>`).toString();
    const more = $("#more", el); if (more) more.onclick = () => { state.more++; draw(); };
  };
  $("#region", el).onchange = (e) => { state.region = e.target.value; state.more = 1; store.set("region", state.region); draw(); };
  el.querySelector(".lenses").onclick = (e) => {
    const l = e.target.closest("[data-lens]")?.dataset.lens; if (!l) return;
    if (l === "gap") { location.hash = "#promises"; return; }
    state.lens = l; state.more = 1; store.set("lens", l); draw();
  };
  draw(); void day; void n0;
}

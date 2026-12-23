import { $, html, raw, day, plural, esc } from "../lib/util.js";
import { next, store } from "../lib/data.js";
import { tag, source, STATE } from "./parts.js";

const ORDER = ["stuck", "paper", "build", "part", "open"];
const GROUP = { stuck: "Stuck or dropped", paper: "Announced, nothing built", build: "Being built", part: "Partly open", open: "Open" };
let state = { g: "stuck", t: "" };

export async function promisesView(el) {
  const list = await next("projects");
  const now = new Date().getFullYear();
  const types = [...new Set(list.map((p) => p.type))].sort();
  const inG = (p) => (state.g === "stuck" ? p.s === "stuck" || p.s === "dropped" : p.s === state.g);
  const n = Object.fromEntries(ORDER.map((g) => { const keep = state.g; state.g = g; const c = list.filter(inG).length; state.g = keep; return [g, c]; }));
  const draw = () => {
    const rows = list.filter((p) => inG(p) && (!state.t || p.type === state.t)).sort((a, b) => a.ann - b.ann);
    $("#list", el).innerHTML = html`${rows.map((p) => {
      const age = now - p.ann, first = p.status.split(/(?<=[.;])\s/)[0];
      return html`<li id="p-${p.id}"><div class="years"><b class="num">${age}</b><span>${age === 1 ? "year" : "years"} since announced</span></div>
        <div><h3>${p.n}</h3><p class="small soft">${p.type}, announced ${p.ann}</p>
        <p style="margin-top:6px">${p.status}</p>
        <div class="row small" style="margin-top:8px">${tag(p.s)}<span class="soft">as of ${day(p.asof)}</span>${source(p.u)}</div>
        ${p.ev.length > 1 ? html`<details><summary class="link">What happened, by date</summary><ul class="events">${p.ev.map((e) => html`<li><time>${day(e.d)}</time><div><b>${e.k}.</b> ${e.n} ${source(e.u)}</div></li>`)}</ul></details>` : ""}</div></li>`;
    })}${rows.length ? "" : html`<li style="display:block">None of that kind here.</li>`}`.s;
    $("#count", el).textContent = `${plural(rows.length, "project")}, longest wait first`;
    for (const b of el.querySelectorAll("[data-g]")) b.setAttribute("aria-pressed", b.dataset.g === state.g);
  };
  el.innerHTML = html`<div class="pad" style="padding-top:26px"><a class="link" href="#next">Where next</a>
      <h1>Promised is not built</h1>
      <p class="lead soft" style="margin-top:12px">${list.length} big projects across India, sorted by what stands on the ground. A plot sold on a project's name is worth checking here first.</p></div>
    <div class="pad stack" style="padding-block:20px 6px">
      <div class="bars">${ORDER.map((g) => html`<button data-g="${g}" class="g-${g}" style="--w:${((n[g] / Math.max(...Object.values(n))) * 100).toFixed(0)}%"><span>${GROUP[g]}</span><b class="num">${n[g]}</b></button>`)}</div>
      <div class="field"><label for="ptype">Kind of project</label><div class="sel"><select id="ptype"><option value="">All kinds</option>${types.map((t) => html`<option ${raw(state.t === t ? "selected" : "")}>${t}</option>`)}</select></div></div>
      <p class="small soft" id="count" role="status"></p></div>
    <ul class="promises pad" id="list"></ul>
    <p class="credit pad">Status lines were read from the linked sources up to the date shown. Check the source before you act on one.</p>`.s;
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) { state.g = b.dataset.g; draw(); } });
  $("#ptype", el).onchange = (e) => { state.t = e.target.value; draw(); };
  draw(); void STATE; void store; void esc;
}

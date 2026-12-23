import { $, html, raw, day, plural, n0 } from "../lib/util.js";
import { next, store } from "../lib/data.js";
import { tag, source, CREDIT } from "./parts.js";

const ORDER = ["paper", "stuck", "build", "part", "open"];
const GROUP = { stuck: "Stuck or dropped", paper: "Announced, nothing built", build: "Being built", part: "Partly open", open: "Open" };
const has = (g, p) => (g === "stuck" ? p.s === "stuck" || p.s === "dropped" : p.s === g);
const state = { g: "paper", t: "", st: store.get("region", "") };

/* Did roofs follow the promise? Within 5 km of the site against the ring 10 to 20 km out. */
const sign = (v) => (v < 0 ? `\u2212${-v}%` : `+${v}%`), say = (v) => (v < 0 ? `down ${-v}%` : `up ${v}%`);
export function followed(g) {
  if (!g || g.near == null) return "";
  const max = Math.max(g.near, g.ring, 1), bar = (v) => raw(`<i style="width:${Math.max(0, (v / max) * 100).toFixed(0)}%"></i>`);
  const gap = g.near - g.ring;
  return html`<div class="pair" role="img" aria-label="Roof area since 2016: ${say(g.near)} within 5 km, ${say(g.ring)} from 10 to 20 km out"><div><span>Within 5 km</span>${bar(g.near)}<b class="num">${sign(g.near)}</b></div><div><span>10 to 20 km</span>${bar(g.ring)}<b class="num">${sign(g.ring)}</b></div></div>
    <p class="small soft">${g.near < 0 ? "Since 2016, roofs near this site have gone down. Land cleared for the project can do that." : gap <= -5 ? "Since 2016, roofs have grown more slowly near this site than farther out." : gap >= 5 ? "Since 2016, roofs have grown faster near this site than farther out." : "Since 2016, roofs near this site have grown about as fast as farther out."}</p>`;
}

export async function promisesView(el) {
  const [list, ground] = await Promise.all([next("projects"), next("ground")]);
  const now = new Date().getFullYear(), stOf = (p) => ground[p.id]?.st || [];
  const types = [...new Set(list.map((p) => p.type))].sort(), states = [...new Set(list.flatMap(stOf))].sort();
  if (!states.includes(state.st)) state.st = "";
  const base = () => list.filter((p) => (!state.t || p.type === state.t) && (!state.st || stOf(p).includes(state.st)));
  let shown = 8;
  const draw = () => {
    const b = base(), n = Object.fromEntries(ORDER.map((g) => [g, b.filter((p) => has(g, p)).length])), max = Math.max(...Object.values(n), 1);
    $("#bars", el).innerHTML = html`${ORDER.map((g) => html`<button data-g="${g}" class="g-${g}" aria-pressed="${g === state.g}" style="--w:${n[g] ? `max(10px, ${((n[g] / max) * 100).toFixed(0)}%)` : "4px"}"><span>${GROUP[g]}</span><b class="num">${n[g]}</b></button>`)}`.s;
    const all = b.filter((p) => has(state.g, p)).sort((x, y) => x.ann - y.ann), rows = all.slice(0, shown);
    $("#list", el).innerHTML = html`${rows.map((p) => {
      const age = now - p.ann;
      return html`<li id="p-${p.id}"><div class="years"><b class="num">${age}</b><span>${age === 1 ? "year" : "years"} since announced</span></div>
        <div><h3>${p.n}</h3><p class="small soft">${p.type}, announced ${p.ann}</p>
        <p style="margin-top:6px">${p.status}</p>${followed(ground[p.id])}
        <div class="row small" style="margin-top:8px">${tag(p.s)}<span class="soft">as of ${day(p.asof)}</span>${source(p.u)}</div>
        ${p.ev.length > 1 ? html`<details><summary class="link">What happened, by date</summary><ul class="events">${p.ev.map((e) => html`<li><time>${day(e.d)}</time><div><b>${e.k}.</b> ${e.n} ${source(e.u)}</div></li>`)}</ul></details>` : ""}</div></li>`;
    })}${all.length ? "" : html`<li style="display:block">None on record here.</li>`}`.s;
    $("#more", el).hidden = all.length <= rows.length; $("#more", el).textContent = `Show ${all.length - rows.length} more`;
    $("#count", el).textContent = `${GROUP[state.g]}: ${plural(all.length, "project")}, longest wait first`;
  };
  el.innerHTML = html`<div class="pad" style="padding-top:14px"><a class="link" href="#next">Find a place</a>
      <h1>Promised is not built</h1>
      <p class="lead soft" style="margin-top:12px">${n0(list.length)} big projects across India, sorted by what stands on the ground.</p></div>
    <div class="pad stack" style="padding-block:18px 6px">
      <div class="two"><div class="field"><label for="pst">State</label><div class="sel"><select id="pst"><option value="">All of India</option>${states.map((t) => html`<option ${raw(state.st === t ? "selected" : "")}>${t}</option>`)}</select></div></div>
      <div class="field"><label for="ptype">Kind</label><div class="sel"><select id="ptype"><option value="">All kinds</option>${types.map((t) => html`<option ${raw(state.t === t ? "selected" : "")}>${t}</option>`)}</select></div></div></div>
      <div class="bars" id="bars" role="group" aria-label="Show projects that are"></div></div>
    <section class="pad stack"><h2>Did building follow?</h2>
      <p>We measured roofs near 51 single-site projects announced by 2020. Around open ones, roofs grew faster than farther out at 23 of 29. Around ones still being built, at 6 of 13. Around ones on paper or stuck, at 3 of 9.</p>
      <p class="small soft">So an announcement alone has not brought building. These are small groups, and a busy place can attract a project as easily as a project makes a place busy.</p></section>
    <p class="pad" id="count" role="status" style="font-weight:700"></p>
    <ul class="promises pad" id="list"></ul><div class="pad"><button class="btn wide" id="more" hidden></button></div>
    <p class="credit pad">Status lines were read from the linked sources up to the date shown. Check the source before you act on one. ${CREDIT}</p>`.s;
  $("#bars", el).onclick = (e) => { const b = e.target.closest("[data-g]"); if (b) { state.g = b.dataset.g; shown = 8; draw(); $(`[data-g="${state.g}"]`, el).focus({ preventScroll: true }); $("#count", el).scrollIntoView({ block: "start" }); } };
  $("#ptype", el).onchange = (e) => { state.t = e.target.value; shown = 8; draw(); };
  $("#pst", el).onchange = (e) => { state.st = e.target.value; shown = 8; draw(); };
  $("#more", el).onclick = () => { const n = shown; shown += 12; draw(); const li = $("#list", el).children[n]; if (li) { li.tabIndex = -1; li.focus({ preventScroll: true }); } };
  draw();
}

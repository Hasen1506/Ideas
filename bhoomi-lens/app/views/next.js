import { $, html, raw, n0, km, plural } from "../lib/util.js";
import { next, store } from "../lib/data.js";
import { queryKeys, score, sound } from "../lib/sound.js";
import { spark, wipe, bindWipes, CREDIT, icon } from "./parts.js";

const state = { region: store.get("region", ""), near: store.get("near", null), lens: store.get("lens", "most"), more: 1 };
export const tenths = (p) => Math.max(1, Math.min(9, Math.round(p * 10)));
export const growth = (p) => {
  const a = p.b[0], z = p.b[p.b.length - 1], r = (z - a) / Math.max(a, 1);
  return r >= 1.5 ? `${Math.round((r + 1) * 10) / 10} times` : `up ${Math.round(r * 100)}%`;
};
export const whereabouts = (p) => (p.c && p.c[1] >= 3 ? `${p.c[1]} km ${p.c[2]} of ${p.c[0]}` : `${p.d === p.n ? "" : p.d + ", "}${p.s}`);

/* Names people still use that the map data spells another way. */
const ALSO = { ooty: "Udagamandalam", saravanampatti: "Coimbatore", trichy: "Tiruchirappalli", tuticorin: "Thoothukudi", tanjore: "Thanjavur", kovai: "Coimbatore", poonamallee: "Poonthamalli", bangalore: "Bengaluru", calcutta: "Kolkata", bombay: "Mumbai", madras: "Chennai", gurgaon: "Gurugram", vizag: "Visakhapatnam", trivandrum: "Thiruvananthapuram", cochin: "Kochi", calicut: "Kozhikode", mangalore: "Mangaluru", mysore: "Mysuru", pondicherry: "Puducherry", allahabad: "Prayagraj", baroda: "Vadodara", poona: "Pune" };
let towns;
export async function findTowns(text, limit = 6) {
  if (!towns) towns = (await next("towns")).places.map((t) => ({ t, key: sound(t.n), size: t.b[t.b.length - 1] }));
  const q = ALSO[text.trim().toLowerCase()] || text, keys = queryKeys(q), low = q.trim().toLowerCase(), hits = [];
  if (!keys.length) return [];
  for (const o of towns) {
    let s = score(keys, o.key);
    const n = o.t.n.toLowerCase();
    if (n === low) s += 1; else if (n.startsWith(low)) s += 0.6;
    if (s > 0.6 && !(low.length > 4 && s < 1.05 && Math.abs(n.length - low.length) > 4)) hits.push([s + Math.min(o.size, 3000) / 6000, o.t]);
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, limit).map((h) => h[1]);
}

export const added3 = (p) => p.g ?? p.b[p.b.length - 1] - p.b[p.b.length - 4];
const SAY = { g: ["for", "+"], w: ["caution", "!"], b: ["against", "\u2212"], u: ["not known", "?"], n: ["does not apply", "\u00b7"] };
/* The six answers as a strip, always in the same order. */
export function strip(m) {
  const n = {}; for (const k of m) n[k] = (n[k] || 0) + 1;
  return html`<span class="strip" role="img" aria-label="Six questions: ${Object.entries(n).map(([k, v]) => `${v} ${SAY[k][0]}`).join(", ")}">${[...m].map((k) => html`<i class="${k}">${SAY[k][1]}</i>`)}</span>`;
}
export const placeRow = (p, years, extra = "", rank = 0) => html`<li><a class="place" href="#place-${p.id}">
  ${p.img ? html`<span class="thumb"><img src="${p.img.b.replace("-b.", "-t.")}" alt="" loading="lazy" width="92" height="92">${rank ? html`<b class="rank num">${rank}</b>` : ""}</span>` : html`<span class="noimg"></span>`}
  <div><h3>${p.n}${p.l ? html`<span class="local">${p.l}</span>` : ""}</h3><p class="small soft">${extra || whereabouts(p)}</p>
  <div class="reading">${spark(p.b)}<span class="small"><b class="num">+${n0(added3(p))}</b> acres since 2020</span></div>
  ${p.m ? html`<div class="row small" style="margin-top:7px">${strip(p.m)}<span><b>${tenths(p.p)} in 10</b> odds</span></div><p class="small con">${p.no}</p>` : ""}</div></a></li>`;

const REACH = [30, 60, 120];
export async function nextView(el) {
  const [D, projects] = await Promise.all([next("places"), next("projects")]);
  const states = D.states, waiting = projects.filter((p) => ["paper", "stuck", "dropped"].includes(p.s)).length, z = D.years[D.years.length - 1];
  if (state.region && !states.some((s) => s.n === state.region)) state.region = "";
  if (!["most", "start"].includes(state.lens)) state.lens = "most";
  el.innerHTML = html`<div class="mast"><a class="brand" href="#next">Bhoomi Lens</a><a class="small" href="#fresh">How new is this?</a></div>
    <div class="pad picker" style="padding-top:2px">
      <h1>Where is India building next?</h1>
      <div class="find"><label class="vh" for="near">Near a town</label><input id="near" autocomplete="off" placeholder="Your town, like Hosur" value="${state.near ? `Near ${state.near.n}` : ""}"><button class="clear" id="clear" aria-label="Clear the town" ${raw(state.near ? "" : "hidden")}>${icon("close")}</button><ul class="hits" id="hits"></ul></div>
      <div class="sel"><label class="vh" for="region">State</label><select id="region"><option value="">All of India</option>${states.map((s) => html`<option ${raw(s.n === state.region ? "selected" : "")}>${s.n}</option>`)}</select></div>
      <div class="lenses" role="group" aria-label="Show places by"><button data-lens="most">Strongest signs</button><button data-lens="start">Still small</button></div>
    </div>
    <div id="self"></div>
    <div id="hero"></div>
    <section class="pad" style="padding-bottom:0"><h2 id="listHead"></h2><p class="small soft" id="lensNote" role="status" style="margin-top:8px"></p>
      <p class="small soft" style="margin-top:8px">Marks, in order: growth, cause, price, supply, promises, land. <b>+</b> for, <b>!</b> caution, <b>\u2212</b> against, <b>?</b> not known.</p></section>
    <ol class="places pad" id="places"></ol>
    <div class="pad" id="moreBox"></div>
    <section class="pad" style="margin-top:22px;border-top:1.5px solid var(--ink)"><h2>Before you believe it</h2><div style="margin-top:8px">
      <a class="go2" href="#promises"><span><b>Promised is not built</b>${n0(waiting)} of ${n0(projects.length)} big projects have nothing on the ground, are stuck or were dropped.</span>${icon("back")}</a>
      <a class="go2" href="#replay"><span><b>Could you have picked them in 2020?</b>See four places as they looked then, choose one, and find out.</span>${icon("back")}</a>
      <a class="go2" href="#tested"><span><b>Does this ranking work?</b>15 signals tried, 4 kept, and where it failed.</span>${icon("back")}</a></div></section>
    <section class="pad stack"><h2>What this can't tell you</h2>
      <p>It does not know land prices, and nobody can promise you a gain. Fast building can also mean too many plots for sale. Use it to decide where to go and look, not what to pay.</p>
      <p class="credit">${CREDIT}</p></section>`.s;

  const draw = () => {
    let pool = D.places.filter((p) => !state.region || p.s === state.region), zone = state.region ? `In ${state.region}. ` : "", band = 0;
    const away = new Map();
    if (state.near) {
      for (const p of D.places) away.set(p, km([state.near.x, state.near.y], [p.x, p.y]));
      band = REACH.find((r) => D.places.filter((p) => away.get(p) <= r).length >= 3) || 0;
      pool = band ? D.places.filter((p) => away.get(p) <= band) : [...D.places].sort((a, b) => away.get(a) - away.get(b)).slice(0, 3);
      zone = band ? `Within ${band} km of ${state.near.n}. ` : `Nothing we rank is within 120 km of ${state.near.n}, so these are the nearest. `;
    }
    const list = pool.filter((p) => p.r[state.lens]).sort((a, b) => a.r[state.lens] - b.r[state.lens]), top = list[0];
    $("#self", el).innerHTML = state.near ? html`<div class="pad"><a class="go2 self" href="#place-${state.near.id}"><span><b>${state.near.n} itself</b>${state.near.b ? `Roofs ${growth(state.near)} from 2016 to ${z}, ${n0(added3(state.near))} acres of it since 2020.` : "See its own roof record."}</span>${icon("back")}</a></div>`.s : "";
    $("#hero", el).innerHTML = top ? html`${wipe(top.img, top.n, true)}
      <a class="pad heroText" href="#place-${top.id}"><h2>${top.n}</h2>
      <p>${state.near ? `${Math.round(away.get(top))} km from ${state.near.n}` : whereabouts(top)}${whereabouts(top).endsWith(top.s) ? "" : `, ${top.s}`}. ${n0(added3(top))} acres of new roof from 2020 to ${z}. Places like it kept building fast <b>${tenths(top.p)} times in 10</b>.</p>
      <p class="row" style="margin-top:8px">${strip(top.m)}<span class="small con">${top.no}</span></p>
      <p style="margin-top:8px"><u>See the case for and against</u></p></a>`.s : "";
    bindWipes($("#hero", el));
    for (const b of el.querySelectorAll("[data-lens]")) b.setAttribute("aria-pressed", b.dataset.lens === state.lens);
    $("#listHead", el).textContent = state.lens === "most" ? "Strongest signs, not tips to buy" : "Still small, growing every year";
    const weak = top && top.p < 0.5 ? "None of these is among India's fast builders. They are the least slow here. " : "";
    $("#lensNote", el).textContent = zone + weak + (state.lens === "most"
      ? `Ranked by new roofs from 2020 to June ${z}, and by four things that helped when we tested on the past. Odds are about building, not price.`
      : `Under 450 acres of roof in 2020 and within 45 km of a big city. When we tested this rule on the past, 52 of 60 kept building fast.`);
    const show = list.slice(1, 1 + state.more * 10);
    $("#places", el).innerHTML = html`${show.map((p, i) => placeRow(p, D.years, state.near ? `${Math.round(away.get(p))} km from ${state.near.n}, ${p.s}` : "", i + 2))}`.s;
    $("#moreBox", el).innerHTML = (list.length > show.length + 1 ? html`<button class="btn wide" id="more">Show more places</button>`
      : list.length ? "" : html`<p class="unknown">Not enough evidence here for this list. ${state.lens === "start" ? "Try Strongest signs." : ""}</p>`).toString();
    const more = $("#more", el); if (more) more.onclick = () => { state.more++; draw(); $(`#places li:nth-child(${show.length + 1}) a`, el)?.focus({ preventScroll: true }); };
  };
  const region = $("#region", el), near = $("#near", el), hits = $("#hits", el), clear = $("#clear", el);
  let found = [], turn = 0;
  const setNear = (t) => {
    turn++; found = [];
    state.near = t ? { id: t.id, n: t.n, x: t.x, y: t.y, b: t.b } : null; state.more = 1; store.set("near", state.near);
    near.value = t ? `Near ${t.n}` : ""; clear.hidden = !t; hits.innerHTML = "";
    if (t) { state.region = region.value = ""; store.set("region", ""); }
    draw();
  };
  region.onchange = () => { const r = region.value; setNear(null); state.region = region.value = r; store.set("region", r); draw(); };
  clear.onclick = () => { setNear(null); near.focus(); };
  near.onfocus = () => { if (state.near) near.select(); };
  near.oninput = async () => {
    const mine = ++turn, text = near.value.replace(/^near /i, "");
    if (!text.trim() && state.near) { setNear(null); return; }
    if (text.trim().length < 2) { hits.innerHTML = ""; return; }
    try { found = await findTowns(text); } catch { hits.innerHTML = `<li class="small" style="padding-block:10px">The town list did not load. Check your connection and type again.</li>`; return; }
    if (mine !== turn) return;
    hits.innerHTML = (found.length ? html`${found.map((t, i) => html`<li><button type="button" data-i="${i}"><span><b>${t.n}</b> ${t.l ? html`<span class="local">${t.l}</span>` : ""}<br><span class="small soft">${t.d}, ${t.s}</span></span></button></li>`)}` : html`<li class="small" style="padding-block:10px">No town by that name in our list. Try the nearest bigger one.</li>`).s;
  };
  near.onkeydown = (e) => {
    if (e.key === "Enter" && found[0]) { e.preventDefault(); setNear(found[0]); near.blur(); }
    if (e.key === "ArrowDown") { const b = $("button", hits); if (b) { e.preventDefault(); b.focus(); } }
  };
  hits.onkeydown = (e) => {
    const all = [...hits.querySelectorAll("button")], i = all.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); all[Math.min(i + 1, all.length - 1)]?.focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); (i <= 0 ? near : all[i - 1]).focus(); }
    if (e.key === "Escape") { hits.innerHTML = ""; near.focus(); }
  };
  hits.onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) setNear(found[+b.dataset.i]); };
  el.querySelector(".lenses").onclick = (e) => {
    const l = e.target.closest("[data-lens]")?.dataset.lens; if (!l) return;
    state.lens = l; state.more = 1; store.set("lens", l); draw();
  };
  draw();
}

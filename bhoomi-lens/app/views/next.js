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
const ALSO = { trichy: "Tiruchirappalli", tuticorin: "Thoothukudi", tanjore: "Thanjavur", kovai: "Coimbatore", poonamallee: "Poonthamalli", bangalore: "Bengaluru", calcutta: "Kolkata", bombay: "Mumbai", madras: "Chennai", gurgaon: "Gurugram", vizag: "Visakhapatnam", trivandrum: "Thiruvananthapuram", cochin: "Kochi", calicut: "Kozhikode", mangalore: "Mangaluru", mysore: "Mysuru", pondicherry: "Puducherry", allahabad: "Prayagraj", baroda: "Vadodara", poona: "Pune" };
let towns;
export async function findTowns(text, limit = 6) {
  if (!towns) towns = (await next("towns")).places.map((t) => ({ t, key: sound(t.n), size: t.b[t.b.length - 1] }));
  const q = ALSO[text.trim().toLowerCase()] || text, keys = queryKeys(q), low = q.trim().toLowerCase(), hits = [];
  if (!keys.length) return [];
  for (const o of towns) {
    let s = score(keys, o.key);
    const n = o.t.n.toLowerCase();
    if (n === low) s += 1; else if (n.startsWith(low)) s += 0.6;
    if (s > 0.45) hits.push([s + Math.min(o.size, 3000) / 6000, o.t]);
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, limit).map((h) => h[1]);
}

export function evidence(p) {
  const e = p.ev, d = (k, label) => html`<span class="${k}"><i></i>${label}</span>`;
  return html`<div class="ev">
    ${d("yes", "Buildings")}
    ${e.projects ? d("yes", plural(e.projects, "project")) : d("no", "No projects")}
    ${e.rera == null ? d("gap", "RERA not read") : e.rera ? d("yes", "RERA") : d("no", "No RERA")}</div>`;
}

export const placeRow = (p, years, extra = "") => html`<li><a class="place" href="#place-${p.id}">
  ${p.img ? html`<img src="${p.img.b}" alt="" loading="lazy" width="92" height="92">` : html`<span class="noimg"></span>`}
  <div><h3>${p.n}${p.l ? html`<span class="local">${p.l}</span>` : ""}</h3><p class="small soft">${extra || whereabouts(p)}</p>
  <div class="reading">${spark(p.b)}<span class="small"><b>${growth(p)}</b> since ${years[0]}</span></div>${evidence(p)}</div></a></li>`;

const REACH = 120;
export async function nextView(el) {
  const [D, projects] = await Promise.all([next("places"), next("projects")]);
  const states = D.states, waiting = projects.filter((p) => ["paper", "stuck", "dropped"].includes(p.s)).length;
  if (state.region && !states.some((s) => s.n === state.region)) state.region = "";
  if (state.lens === "gap") state.lens = "most";
  el.innerHTML = html`<div class="mast"><a class="brand" href="#next">Bhoomi Lens</a><a class="small" href="#fresh">How new is this?</a></div>
    <div id="hero"></div>
    <div class="pad picker">
      <div class="sel"><label class="vh" for="region">State</label><select id="region"><option value="">All of India</option>${states.map((s) => html`<option ${raw(s.n === state.region ? "selected" : "")}>${s.n}</option>`)}</select></div>
      <div class="find"><label class="vh" for="near">Near a town</label><input id="near" autocomplete="off" placeholder="Or near a town, like Hosur" value="${state.near ? `Near ${state.near.n}` : ""}"><button class="clear" id="clear" aria-label="Clear the town" ${raw(state.near ? "" : "hidden")}>${icon("close")}</button><ul class="hits" id="hits"></ul></div>
      <div class="lenses" role="group" aria-label="Show places by"><button data-lens="most">Building most</button><button data-lens="start">Just starting</button></div>
      <p class="small soft" id="lensNote" role="status"></p>
    </div>
    <ol class="places pad" id="places"></ol>
    <div class="pad" id="moreBox"></div>
    <section class="pad" style="margin-top:22px;border-top:1.5px solid var(--ink)"><h2>Before you believe it</h2><div style="margin-top:8px">
      <a class="go2" href="#promises"><span><b>Promised is not built</b>${n0(waiting)} of ${n0(projects.length)} big projects have nothing on the ground, are stuck or were dropped.</span>${icon("back")}</a>
      <a class="go2" href="#replay"><span><b>Could you have picked them in 2020?</b>See four places as they looked then, choose one, and find out.</span>${icon("back")}</a>
      <a class="go2" href="#fresh"><span><b>How new is each layer?</b>Roof growth stops in 2023. Photos, projects and rates run to 2026.</span>${icon("back")}</a>
      <a class="go2" href="#tested"><span><b>Does this ranking work?</b>How it did on years it had not seen, and where it failed.</span>${icon("back")}</a></div></section>
    <section class="pad stack"><h2>What this can't tell you</h2>
      <p>It does not know land prices, and nobody can promise you a gain. Fast building can also mean too many plots for sale. Use it to decide where to go and look, not what to pay.</p>
      <p class="credit">${CREDIT}</p></section>`.s;

  const draw = () => {
    let inR = D.places.filter((p) => !state.region || p.s === state.region), far = false;
    if (state.near) {
      const d = new Map(D.places.map((p) => [p, km([state.near.x, state.near.y], [p.x, p.y])]));
      inR = D.places.filter((p) => d.get(p) <= REACH);
      if (inR.length < 3) { far = true; inR = [...D.places].sort((a, b) => d.get(a) - d.get(b)).slice(0, 6); }
      for (const p of inR) p.away = d.get(p);
    }
    const list = inR.filter((p) => p.r[state.lens]).sort((a, b) => a.r[state.lens] - b.r[state.lens]);
    const top = list[0] || inR[0] || D.places[0], z = D.years[D.years.length - 1], g = growth(top);
    $("#hero", el).innerHTML = html`${top.img ? wipe(top.img, top.n, true) : ""}
      <a class="pad heroText" href="#place-${top.id}"><h1>${top.n} is ${state.lens === "start" ? "waking up" : "filling in"}</h1>
      <p class="lead">${whereabouts(top)}. Roofs in this 6 km square ${g.startsWith("up") ? `grew ${g.slice(3)}` : `reached ${g} their area`} from ${D.years[0]} to ${z}. <u>See what is behind it</u></p></a>
      <p class="pad small soft" style="padding-top:10px">The roof record ends on 30 June ${z}. The 2026 photo and dated filings show what came after.</p>`.s;
    bindWipes($("#hero", el));
    for (const b of el.querySelectorAll("[data-lens]")) b.setAttribute("aria-pressed", b.dataset.lens === state.lens);
    const zone = state.near ? (far ? `Nothing ranked within ${REACH} km of ${state.near.n}, so these are the nearest.` : `${plural(inR.length, "place")} within ${REACH} km of ${state.near.n}.`) : "";
    $("#lensNote", el).textContent = [zone, state.lens === "most" ? `Most new roof area from 2020 to ${z}. When we tested this rule on the past, about 8 in 10 of its top places kept building fast.` : `Small in 2020, within 45 km of a big city, and growing every year since. When we tested this rule on the past, about ${D.test.start} in 10 kept building fast.`].filter(Boolean).join(" ");
    const show = list.slice(1, 1 + state.more * 12);
    $("#places", el).innerHTML = html`${show.map((p) => placeRow(p, D.years, state.near ? `${Math.round(p.away)} km from ${state.near.n}, ${p.s}` : ""))}`.s;
    $("#moreBox", el).innerHTML = (list.length > show.length + 1 ? html`<button class="btn wide" id="more">Show more places</button>`
      : list.length ? "" : html`<p class="unknown">Not enough evidence here for this list. ${state.lens === "start" ? "Try Building most." : ""}</p>`).toString();
    const more = $("#more", el); if (more) more.onclick = () => { state.more++; draw(); };
  };
  const region = $("#region", el), near = $("#near", el), hits = $("#hits", el), clear = $("#clear", el);
  const setNear = (t) => {
    state.near = t ? { id: t.id, n: t.n, x: t.x, y: t.y } : null; state.more = 1; store.set("near", state.near);
    near.value = t ? `Near ${t.n}` : ""; clear.hidden = !t; hits.innerHTML = "";
    if (t) { state.region = region.value = ""; store.set("region", ""); }
    draw();
  };
  region.onchange = () => { state.region = region.value; store.set("region", state.region); setNear(null); };
  clear.onclick = () => { setNear(null); near.focus(); };
  near.onfocus = () => { if (state.near) near.select(); };
  let found = [], turn = 0;
  near.oninput = async () => {
    const mine = ++turn, text = near.value.replace(/^near /i, "");
    if (text.trim().length < 2) { hits.innerHTML = ""; return; }
    try { found = await findTowns(text); } catch { hits.innerHTML = `<li class="small" style="padding-block:10px">The town list did not load. Check your connection and type again.</li>`; return; }
    if (mine !== turn) return;
    hits.innerHTML = (found.length ? html`${found.map((t, i) => html`<li><button type="button" data-i="${i}"><span><b>${t.n}</b> ${t.l ? html`<span class="local">${t.l}</span>` : ""}<br><span class="small soft">${t.d}, ${t.s}</span></span></button></li>`)}` : html`<li class="small" style="padding-block:10px">No town by that name. Try the nearest bigger one.</li>`).s;
  };
  near.onkeydown = (e) => { if (e.key === "Enter" && found[0]) { e.preventDefault(); setNear(found[0]); near.blur(); } };
  hits.onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) setNear(found[+b.dataset.i]); };
  el.querySelector(".lenses").onclick = (e) => {
    const l = e.target.closest("[data-lens]")?.dataset.lens; if (!l) return;
    state.lens = l; state.more = 1; store.set("lens", l); draw();
  };
  draw();
}

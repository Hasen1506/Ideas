import { $, html, raw, n0, km, plural, big, rupee } from "../lib/util.js";
import { next, store } from "../lib/data.js";
import { queryKeys, score, sound } from "../lib/sound.js";
import { money } from "../lib/quote.js";
import { spark, wipe, bindWipes, CREDIT, icon } from "./parts.js";
import { decide, byFit, whyFirst, ceiling, proOf, conOf, getBrief, setBrief } from "../lib/decide.js";
import { t, say, pro, lang, setLang, LANGS, inWords } from "../lib/lang.js";
import { peekLook } from "../lib/watch.js";

export const tenths = (p) => Math.max(1, Math.min(9, Math.round(p * 10)));
export const growth = (p) => {
  const a = p.b[0], z = p.b[p.b.length - 1], r = (z - a) / Math.max(a, 1);
  return r >= 1.5 ? `${Math.round((r + 1) * 10) / 10} times` : `up ${Math.round(r * 100)}%`;
};
export const whereabouts = (p) => (p.c && p.c[1] >= 3 ? `${p.c[1]} km ${p.c[2]} of ${p.c[0]}` : `${p.d === p.n ? "" : p.d + ", "}${p.s}`);

/* Names people still use that the map data spells another way. */
const ALSO = { ooty: "Udagamandalam", saravanampatti: "Coimbatore", trichy: "Tiruchirappalli", tuticorin: "Thoothukudi", tanjore: "Thanjavur", kovai: "Coimbatore", poonamallee: "Poonthamalli", bangalore: "Bengaluru", calcutta: "Kolkata", bombay: "Mumbai", madras: "Chennai", gurgaon: "Gurugram", vizag: "Visakhapatnam", trivandrum: "Thiruvananthapuram", cochin: "Kochi", calicut: "Kozhikode", mangalore: "Mangaluru", mysore: "Mysuru", pondicherry: "Puducherry", allahabad: "Prayagraj", baroda: "Vadodara", poona: "Pune" };
/* A Tamil Nadu village too small for the town list, from the land register. */
async function findVillage(text, limit) {
  const m = await import("./quote.js"), rows = await m.villages().catch(() => []);
  return m.findVillages(rows.filter((v) => v.lat), text, limit).map((v) => ({ id: "", n: m.nameOf(v), l: v.name, d: v.district, s: "Tamil Nadu", x: v.lon, y: v.lat }));
}
let towns;
export async function findTowns(text, limit = 6) {
  if (!towns) towns = (await next("towns")).places.map((t) => ({ t, key: sound(t.n), size: t.b[t.b.length - 1] }));
  const q = ALSO[text.trim().toLowerCase()] || text, keys = queryKeys(q), low = q.trim().toLowerCase(), hits = [];
  if (!keys.length) return [];
  for (const o of towns) {
    let s = score(keys, o.key);
    const n = o.t.n.toLowerCase();
    if (n === low || o.t.l === text.trim()) s += 1; else if (n.startsWith(low)) s += 0.6;
    if (s > 0.6 && !(low.length > 4 && s < 1.05 && Math.abs(n.length - low.length) > 4)) hits.push([s + Math.min(o.size, 3000) / 6000, o.t]);
  }
  hits.sort((a, b) => b[0] - a[0]);
  if (!hits.length) return findVillage(text, limit);
  const sure = hits[0] && hits[0][0] > 1.5; // an exact name needs no soundalikes beside it
  return hits.filter((h) => !sure || h[0] > 1.2).slice(0, limit).map((h) => h[1]);
}

export const added3 = (p) => p.g ?? p.b[p.b.length - 1] - p.b[p.b.length - 4];
/* A city that is already full reads as no growth, which is not the same as dead. */
export const isFull = (p) => p.b[p.b.length - 1] >= 1500 && added3(p) < 31;
export const flag = (v, big_) => html`<span class="flag ${v}${big_ ? " big" : ""}">${t(v)}</span>`;
/* What the budget comes to, in the units people there use. Always with t("notfair"). */
export const limitText = (top, state) => {
  const l = lang(), cent = state === "Tamil Nadu" ? inWords(big(top * 435.6)) : "";
  if (l === "ta") return cent ? `ஒரு சென்டுக்கு ${cent} (ஒரு சதுர அடிக்கு ${rupee(top)})` : `ஒரு சதுர அடிக்கு ${rupee(top)}`;
  if (l === "hi") return `${rupee(top)} प्रति वर्ग फ़ुट`;
  return `${rupee(top)} a sq ft${cent ? `, or ${cent} a cent` : ""}`;
};
export const stretch = (top, state, plot) => html`<b>${t("stretch", { x: limitText(top, state) })}</b> <span class="small">${t("notfair", { n: n0(plot) })}</span>`;

const REACH = [30, 100, 0];
const USES = ["home", "hold", "shop"];
const SUMS = [1e6, 2.5e6, 5e6, 1e7];
export const langBar = () => html`<div class="langs" role="group" aria-label="Language">${Object.entries(LANGS).map(([k, l]) => html`<button type="button" data-lang="${k}" lang="${k}" aria-pressed="${lang() === k}">${l}</button>`)}</div>`;
export const onLang = (el, redraw) => { for (const b of el.querySelectorAll("[data-lang]")) b.onclick = () => { setLang(b.dataset.lang); redraw(); }; };

/* A town box with suggestions, used wherever a place is asked for. */
export function townBox(el, onPick) {
  const near = $("#near", el), hits = $("#hits", el), clear = $("#clear", el);
  let found = [], turn = 0;
  const pick = (o) => { turn++; found = []; near.value = o ? o.n : ""; clear.hidden = !o; hits.innerHTML = ""; onPick(o ? { id: o.id, n: o.n, l: o.l, x: o.x, y: o.y, s: o.s, b: o.b } : null); };
  clear.onclick = () => { pick(null); near.focus(); };
  near.onfocus = () => near.select();
  near.oninput = async () => {
    const mine = ++turn, text = near.value;
    if (text.trim().length < 2) { hits.innerHTML = ""; if (!text.trim()) pick(null); return; }
    hits.innerHTML = `<li class="small" style="padding-block:10px">Looking...</li>`;
    try { found = await findTowns(text); } catch { hits.innerHTML = `<li class="small" style="padding-block:10px">The town list did not load. Check your connection and type again.</li>`; return; }
    if (mine !== turn) return;
    hits.innerHTML = (found.length ? html`${found.map((o, i) => html`<li><button type="button" data-i="${i}"><span><b>${o.n}</b> ${o.l ? html`<span class="local">${o.l}</span>` : ""}<br><span class="small soft">${o.d}, ${o.s}</span></span></button></li>`)}` : html`<li class="small" style="padding-block:10px">No town by that name in our list. Try the nearest bigger one.</li>`).s;
  };
  near.onkeydown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); if (found[0]) { pick(found[0]); near.blur(); } }
    if (e.key === "ArrowDown") { const b = $("button", hits); if (b) { e.preventDefault(); b.focus(); } }
  };
  hits.onkeydown = (e) => {
    const all = [...hits.querySelectorAll("button")], i = all.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); all[Math.min(i + 1, all.length - 1)]?.focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); (i <= 0 ? near : all[i - 1]).focus(); }
    if (e.key === "Escape") { hits.innerHTML = ""; near.focus(); }
  };
  hits.onclick = (e) => { const b = e.target.closest("[data-i]"); if (b) pick(found[+b.dataset.i]); };
}

/* Places inside the person's reach, judged for them, best first. */
export function shortlist(places, brief, strict) {
  let reach = brief.near ? brief.reach || 0 : 0, all = places.map((p) => ({ p, d: decide(p, brief), k: brief.near ? km([brief.near.x, brief.near.y], [p.x, p.y]) : null }));
  const asked = reach;
  if (reach && !strict) while (reach < 400 && all.filter((o) => o.k <= reach && o.d.v !== "skip").length < 2) reach = reach < 60 ? 60 : reach < 100 ? 100 : reach + 100;
  if (reach) all = all.filter((o) => o.k <= reach);
  return { all: all.sort(byFit), reach, asked };
}

const start = (el, D, brief) => {
  const show = D.places.find((p) => p.id === "gaur-city-noida") || D.places[0];
  const b = { budget: 0, use: "", near: store.get("near", null), reach: 100, plot: 1200, ...(brief || {}) };
  el.innerHTML = html`<div class="mast"><a class="brand" href="#next">Bhoomi Lens</a>${langBar()}</div>
    ${wipe(show.img, show.n, true)}<p class="pad small soft" style="padding-block:7px 0">${show.n}, ${whereabouts(show)}. Slide it.</p>
    <div class="pad ask"><h1>${t("title")}</h1><p class="lead">${t("lead", { n: D.places.length })}</p>
      <fieldset><legend>${t("q1")}</legend><p class="small soft" id="q1note" hidden>${t("q1home")}</p><div class="chips">${SUMS.map((s) => html`<button type="button" class="chip" data-sum="${s}">${inWords(big(s))}</button>`)}</div>
        <label class="vh" for="sum">${t("other")}</label><input id="sum" inputmode="text" autocomplete="off" placeholder="${t("other")}, ${inWords("18 lakh")}" value="${b.budget && !SUMS.includes(b.budget) ? big(b.budget).replace("₹", "") : ""}"></fieldset>
      <fieldset><legend>${t("q2")}</legend><div class="chips three">${USES.map((u) => html`<button type="button" class="chip" data-use="${u}">${t(u)}</button>`)}</div></fieldset>
      <fieldset><legend>${t("q3")}</legend><div class="find"><label class="vh" for="near">${t("q3")}</label><input id="near" autocomplete="off" placeholder="${t("town")}" value="${b.near ? b.near.n : ""}"><button type="button" class="clear" id="clear" aria-label="Clear the town" ${raw(b.near ? "" : "hidden")}>${icon("close")}</button><ul class="hits" id="hits"></ul></div>
        <div class="chips three" id="reach">${REACH.map((r) => html`<button type="button" class="chip" data-reach="${r}">${r ? t("within", { k: r }) : t("any")}</button>`)}</div></fieldset>
      <button class="btn go wide" id="show">${t("show")}</button><p class="small bad" id="need" role="alert"></p></div>
    <section class="pad" style="margin-top:22px;border-top:1.5px solid var(--ink)"><h2>Or start here</h2><div style="margin-top:8px">
      <a class="go2" href="#quote"><span><b>A broker has quoted you a price</b>Paste the message and get one thing to say back.</span>${icon("back")}</a>
      <a class="go2" href="#replay"><span><b>Could you have picked them in 2020?</b>See four places as they looked then, choose one, and find out.</span>${icon("back")}</a>
      <a class="go2" href="#tested"><span><b>Why trust this?</b>How often it was right on the past, and where it failed.</span>${icon("back")}</a></div></section>
    <p class="credit pad">${CREDIT}</p>`.s;
  const paint = () => {
    for (const c of el.querySelectorAll(".chip")) c.setAttribute("aria-pressed", c.dataset.sum ? +c.dataset.sum === b.budget : c.dataset.use ? c.dataset.use === b.use : +c.dataset.reach === b.reach);
    $("#q1note", el).hidden = b.use !== "home"; $("#reach", el).hidden = !b.near; $("#show", el).classList.toggle("ready", !!(b.budget && b.use));
  };
  paint(); bindWipes(el);
  el.querySelector(".ask").addEventListener("click", (e) => {
    const c = e.target.closest(".chip"); if (!c) return;
    if (c.dataset.sum) { b.budget = +c.dataset.sum; $("#sum", el).value = ""; } else if (c.dataset.use) b.use = c.dataset.use; else b.reach = +c.dataset.reach;
    $("#need", el).textContent = ""; paint();
  });
  $("#sum", el).oninput = (e) => { let v = money(e.target.value); if (v && v < 1000) v *= 1e5; b.budget = v || 0; paint(); };
  townBox(el, (o) => { b.near = o; paint(); });
  onLang(el, () => { start(el, D, b); });
  $("#show", el).onclick = async () => {
    const typed = $("#near", el).value.trim();
    if (typed && !b.near && b.budget && b.use) { // typed in full but not tapped: take it when the name matches exactly
      const hit = (await findTowns(typed, 1).catch(() => []))[0], full = (ALSO[typed.toLowerCase()] || typed).toLowerCase();
      if (hit && (hit.n.toLowerCase() === full || hit.l === typed)) b.near = { id: hit.id, n: hit.n, l: hit.l, x: hit.x, y: hit.y, s: hit.s, b: hit.b };
    }
    const miss = !b.budget ? ["need1", "[data-sum]"] : !b.use ? ["need2", "[data-use]"] : typed && !b.near ? ["need3", "#near"] : null;
    if (miss) { $("#need", el).textContent = t(miss[0]); $(miss[1], el).focus(); return; }
    if (!b.near) b.reach = 0;
    setBrief(b); el.className = "view view-next"; more = 3; results(el, D, b); scrollTo(0, 0); $("h1", el).focus({ preventScroll: true });
  };
};

const nameNear = (near) => (lang() === "ta" && /[\u0B80-\u0BFF]/.test(near.l || "") || lang() === "hi" && /[\u0900-\u097F]/.test(near.l || "") ? near.l : near.n);
const away = (o, brief) => (o.k != null ? `${o.k < 1.5 ? (lang() === "en" ? `At ${brief.near.n}` : nameNear(brief.near)) : t("from", { k: Math.round(o.k), t: nameNear(brief.near) })}${o.p.s !== brief.near.s ? `, ${o.p.s}` : ""}` : `${whereabouts(o.p)}${whereabouts(o.p).endsWith(o.p.s) ? "" : `, ${o.p.s}`}`);
export function pickCard(o, brief, i) {
  const { p, d } = o, use = brief.use || "home", en = lang() === "en", price = d.checks.find((c) => c.id === "money"), con = conOf(p, d);
  return html`<li><a class="pick" href="#place-${p.id}"><span class="shot"><img src="${p.img.b}" alt="${p.n} from space" ${raw(i ? 'loading="lazy"' : 'fetchpriority="high"')} width="640" height="640">${flag(d.v)}</span>
    <h2>${p.n}${p.l ? html` <span class="local">${p.l}</span>` : ""}</h2><p class="small soft">${away(o, brief)}</p>
    <p class="fr"><b>${t("why")}</b> ${en ? proOf(p, d, use) : pro(p)}</p>
    <p class="fr con"><b>${t("but")}</b> ${con ? say(con, use, p) : en ? p.no : t("promise")}</p>
    ${price === con ? "" : html`<p class="fr"><b>${t("price")}</b> ${price.m ? say(price, use, p) : t("noprice")}</p>`}
    ${en ? html`<u class="more">${plural(d.good.length, "check")} passed, ${d.bad.length} failed, ${d.unknown.length} open</u>` : ""}</a></li>`;
}
export const placeRow = (p, years, extra = "", v = "") => html`<li><a class="place" href="#place-${p.id}">
  ${p.img ? html`<span class="thumb"><img src="${p.img.b.replace("-b.", "-t.")}" alt="" loading="lazy" width="92" height="92"></span>` : html`<span class="noimg"></span>`}
  <div><h3>${p.n}${p.l ? html`<span class="local">${p.l}</span>` : ""}</h3><p class="small soft">${extra || whereabouts(p)}</p>
  ${v ? html`<p class="small" style="margin-top:5px">${flag(v.v)} ${v.why}</p>` : html`<div class="reading">${spark(p.b)}<span class="small"><b class="num">+${n0(added3(p))}</b> acres since 2020</span></div>`}</div></a></li>`;

/* Small changes to the brief that would put somewhere on the visit list. */
function whatIf(D, brief) {
  const now = brief.reach || 0, tries = [
    (brief.plot || 1200) > 600 && [t("if1"), { plot: 600 }],
    brief.near && now && now < 200 && [t("if2"), { reach: 200 }],
    [t("if3", { a: inWords(big(brief.budget * 2)), b: inWords(big(brief.budget)) }), { budget: brief.budget * 2 }],
    brief.use !== "hold" && [t("if4"), { use: "hold" }],
    brief.near && [t("if5"), { reach: 0 }],
  ].filter(Boolean);
  return tries.map(([say_, ch]) => { const b = { ...brief, ...ch }, go = shortlist(D.places, b, true).all.filter((o) => o.d.v === "go").sort((x, y) => (x.k ?? 0) - (y.k ?? 0)); return { say: say_, b, go }; }).filter((o) => o.go.length).slice(0, 3);
}

let more = 3;
function results(el, D, brief) {
  const { all, reach, asked } = shortlist(D.places, brief), use = brief.use, by = (v) => all.filter((o) => o.d.v === v), go = by("go"), wait = by("wait"), skip = by("skip").sort((a, b) => (a.k ?? 0) - (b.k ?? 0));
  const top = [...go, ...wait].slice(0, more), rest = go.length + wait.length - top.length, saved = store.get("places", []).length, look = peekLook();
  const zone = brief.near && reach ? t("zone", { k: reach, t: nameNear(brief.near) }) : t("india");
  const self = brief.near && !D.places.some((p) => km([p.x, p.y], [brief.near.x, brief.near.y]) < 3.5) ? brief.near : null;
  const ifs = go.length ? [] : whatIf(D, brief), lead = top.length > 1 && lang() === "en" ? whyFirst(top[0], top[1]) : "";
  el.innerHTML = html`<div class="mast"><a class="brand" href="#next">Bhoomi Lens</a>${langBar()}</div>
    <div class="pad"><button class="briefbar" id="change"><span><b>${inWords(big(brief.budget))}</b> ${t(use)}${brief.near ? `, ${nameNear(brief.near)}` : ""}</span><u>${t("change")}</u></button>
      <h1 tabindex="-1" style="margin-top:16px">${go.length > 3 ? t("start3") : go.length ? t("some", { n: lang() === "en" ? plural(go.length, "place") : n0(go.length) }) : t("none")}</h1>
      <p class="lead" style="margin-top:10px">${t("counted", { n: n0(all.length), z: zone, g: n0(go.length), w: n0(wait.length), s: n0(skip.length) })}${reach > asked && asked ? ` ${t("further", { k: asked })}` : ""}</p>
      <p class="note" style="margin-top:12px;padding:11px 14px">${stretch(ceiling(brief), brief.near ? brief.near.s : "", brief.plot || 1200)}</p>
      ${saved ? html`<a class="go2 self" href="#saved" style="margin:14px 0 0"><span><b>${t("yours", { n: saved })}</b>${t(look ? "yoursnew" : "yourscmp")}</span>${icon("back")}</a>` : ""}</div>
    ${ifs.length ? html`<div class="pad" style="padding-top:18px"><h2>${t("change2")}</h2>${ifs.map((o, i) => html`<button class="go2" data-if="${i}"><span><b>${o.say}</b>${t(o.go[0].k != null ? "ifn" : "ifo", { n: lang() === "en" ? plural(o.go.length, "place") : o.go.length, p: o.go[0].p.n, k: Math.round(o.go[0].k || 0) })}</span>${icon("back")}</button>`)}<h2 style="margin-top:22px">${t("closest")}</h2></div>` : ""}
    <ol class="picks pad">${top.map((o, i) => pickCard(o, brief, i))}</ol>
    <div class="pad stack">${rest > 0 ? html`<button class="btn wide" id="more">${t("more", { n: Math.min(rest, 5) })}</button>` : ""}
      ${lead ? html`<p class="small soft">${lead} <a href="#tested">How the order is worked out</a></p>` : ""}</div>
    ${skip.length ? html`<section class="pad" style="margin-top:20px;border-top:1.5px solid var(--ink)"><h2>${t("butskip")}</h2><p class="small soft" style="margin-top:6px">${skip.length > 4 && lang() === "en" ? `Four of the ${n0(skip.length)}. ` : ""}${t("offered")}</p><ol class="places">${skip.slice(0, 4).map((o) => placeRow(o.p, D.years, away(o, brief), { v: "skip", why: say(o.d.worst, use, o.p) }))}</ol></section>` : ""}
    ${self ? html`<section class="pad"><a class="go2 self" href="#place-${self.id}"><span><b>${self.n} itself</b>${self.b && isFull(self) ? "Already so built up that new roofs hardly show. Look around it instead." : self.b ? `${n0(Math.max(0, added3(self)))} acres of new roof from 2020 to 2023.` : "See its own roof record."}</span>${icon("back")}</a></section>` : ""}
    <section class="pad stack"><h2>${t("cant")}</h2>
      <p>${t("cant2")} ${t("promise")}</p>
      <a class="go2" href="#promises"><span><b>${t("pnb")}</b>${t("pnb2", { a: D.promised[0], b: D.promised[1] })}</span>${icon("back")}</a>
      <a class="go2" href="#fresh"><span><b>${t("new")}</b>${t("new2")}</span>${icon("back")}</a>
      <p class="credit">${CREDIT}</p></section>`.s;
  $("#change", el).onclick = () => { start(el, D, brief); scrollTo(0, 0); };
  onLang(el, () => results(el, D, brief));
  for (const b of el.querySelectorAll("[data-if]")) b.onclick = () => { const n = ifs[+b.dataset.if].b; setBrief(n); results(el, D, n); scrollTo(0, 0); $("h1", el).focus({ preventScroll: true }); };
  const m = $("#more", el); if (m) m.onclick = () => { const at = top.length; more += 5; const y = scrollY; results(el, D, brief); scrollTo(0, y); $(`.picks li:nth-child(${at + 1}) a`, el)?.focus({ preventScroll: true }); };
}

export async function nextView(el, arg) {
  const D = await next("places"), brief = getBrief();
  document.documentElement.lang = lang();
  if (brief && brief.budget && brief.use && arg !== "ask") results(el, D, brief); else start(el, D, brief);
}

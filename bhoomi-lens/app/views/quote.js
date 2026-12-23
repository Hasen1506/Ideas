import { $, html, raw, esc, rupee, big, times, n0, day, plural } from "../lib/util.js";
import { streets, store, next } from "../lib/data.js";
import { queryKeys, score, spell, sound } from "../lib/sound.js";
import { AREA, AREA_NAME, LOCAL, oneOf, count, plotSize, money, newPrice, perSqft, fees, rank, verdict, position, parseMessage, unitSize, odd, slips, sayLine, findState, officialRate, villageIndex, ASKED } from "../lib/quote.js";
import { icon, source } from "./parts.js";
import { openTable } from "./table.js";
import { decide, getBrief, conOf } from "../lib/decide.js";
import { km } from "../lib/util.js";

const HOME = "Tamil Nadu";
const fresh = () => ({ price: "", unit: "total", area: "", areaUnit: "sqft", village: null, street: null, place: "", other: "", otherUnit: "sqft", outside: false, state: "", district: "", town: "", sizes: {}, said: [], first: null, was: null, okay: "" });
let q = { ...fresh(), ...store.get("quote", {}) };
const save = () => store.set("quote", q);

const KIND = { R: "House site area", C: "Shops area", M: "Mixed use area", I: "Industrial area", L: "New layout", U: "New layout, not approved", G: "Government land", O: "Other" };
/* Towns people know by a spelling the registers never give. */
const KNOWN = { "ஓசூர்": "Hosur", "ஒசூர்": "Hosur", "கூடுவாஞ்சேரி": "Guduvanchery", "பூந்தமல்லி": "Poonamallee", "திருச்சிராப்பள்ளி": "Tiruchirappalli", "தூத்துக்குடி": "Thoothukudi", "ஸ்ரீபெரும்புதூர்": "Sriperumbudur", "தாம்பரம்": "Tambaram", "போரூர்": "Porur", "மடிப்பாக்கம் -1": "Madipakkam 1" };
export const nameOf = (v) => KNOWN[v.name.trim()] || v.english || spell(v.name);
const latin = (v) => [KNOWN[v.name.trim()], v.english, spell(v.name)].filter(Boolean);

/* Village names arrive largest village first, and are usable as they arrive:
 * on a weak signal the full list takes many seconds, the first thousand few. */
const book = { rows: [], index: villageIndex(latin), done: false, failed: false, going: null, ears: new Set(), stop: null };
const tell = () => { for (const f of [...book.ears]) f(); };
function openBook() {
  if (book.done || book.going) return book.going || Promise.resolve();
  book.failed = false; book.stop = new AbortController();
  const add = (rows, d) => { for (const r of rows) {
    const v = { office: r[0], id: r[1], name: r[2], english: r[3], district: d.districts[r[4]], streets: r[5], median: r[6], lat: r[7], lon: r[8], since17: r[9], since23: r[10], added: r[11], key: r[12], officeName: d.offices[r[0]] };
    book.rows.push(v); book.index.add(v);
  } };
  book.going = (async () => {
    const res = await fetch("data/streets/index.json", { signal: book.stop.signal });
    if (!res.ok) throw new Error(res.status);
    if (!res.body?.getReader) { const d = await res.json(); book.rows = []; book.index = villageIndex(latin); add(d.villages, d); return; }
    const read = res.body.getReader(), dec = new TextDecoder();
    let buf = "", d = null;
    book.rows = []; book.index = villageIndex(latin);
    for (;;) {
      const { done, value } = await read.read();
      buf += dec.decode(value || new Uint8Array(), { stream: !done });
      if (!d) { const at = buf.indexOf('"villages":['); if (at > 0) { d = JSON.parse(buf.slice(0, at) + '"villages":[]}'); buf = buf.slice(at + 12); } }
      if (d) {
        const end = done ? buf.lastIndexOf("]]") + 1 : buf.lastIndexOf('"],[') + 2;
        if (end > 1) { add(JSON.parse("[" + buf.slice(0, end).replace(/^,/, "") + "]"), d); buf = buf.slice(end); tell(); }
      }
      if (done) { if (!d) throw new Error("no villages"); return; }
    }
  })().then(() => { book.done = true; book.going = null; tell(); }, (e) => { book.going = null; if (e.name !== "AbortError") { book.failed = true; tell(); } throw e; });
  book.going.catch(() => {});
  return book.going;
}
export async function villages() { await openBook(); return book.rows; }

/* Unit sizes, states and town names. Small, so it comes first. */
let facts = null;
const openFacts = () => next("units").then((d) => { facts = d; return d; });

export function findVillages(list, text, limit = 8) {
  const keys = queryKeys(text);
  if (!keys.length) return [];
  const hits = [];
  for (const v of list) {
    let s = 0;
    for (const k of v.key.split(" / ")) s = Math.max(s, score(keys, k));
    if (s > 0.4) hits.push([s + Math.min(v.streets, 400) / 4000 + (nameOf(v).toLowerCase() === text.trim().toLowerCase() ? 1 : 0), v]);
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, limit).map((h) => h[1]);
}

const where1 = () => (q.outside ? q.state : HOME);
const sizeOf = (unit) => { const s = unitSize(unit, where1(), q.district, facts); return q.sizes[unit] ? { ...s, ft: q.sizes[unit], told: true } : s; };
const ftOf = (unit) => (unit === "total" ? 0 : sizeOf(unit).ft || 0);
/* The numbers behind the screen. each is the price of one local unit: a cent in
 * Tamil Nadu, and elsewhere the unit the person typed. */
function asks() {
  const s = plotSize(q.area), au = s?.unit || q.areaUnit, size = s?.size || 0, area = size * ftOf(au), price = money(q.price);
  const ask = perSqft(price, q.unit, area, ftOf(q.unit));
  const mine = !q.outside ? "cent" : [q.unit, au].find((u) => u !== "total" && u !== "sqft" && AREA_NAME[u]) || "";
  const each = !price || !mine ? 0 : q.unit === mine ? price : q.unit === "total" && au === mine && size ? price / size : ask && ftOf(mine) ? ask * ftOf(mine) : 0;
  const total = q.unit === "total" ? price : ask && area ? ask * area : au === q.unit && size ? price * size : 0;
  return { size, au, area, price, ask, mine, each, total };
}
const perUnit = (rate) => { const { mine } = asks(); return mine && ftOf(mine) && rate ? `${big(rate * ftOf(mine))} ${oneOf(mine)}` : ""; };

/* A message shared from another app waits in the cache until this screen reads it. */
async function sharedText() {
  try {
    const hit = await caches.match("shared-message"), text = hit ? await hit.text() : "";
    for (const n of await caches.keys()) await (await caches.open(n)).delete("shared-message");
    return text;
  } catch { return ""; }
}
/* This screen's own style sheet, for a page that does not link it yet. */
function dress() {
  if (document.querySelector('link[href$="app/quote.css"]')) return null;
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "app/quote.css";
  document.head.append(l);
  return new Promise((r) => { l.onload = l.onerror = r; setTimeout(r, 3000); });
}

let turn = 0, hunt = null; // hunt: how the search for the place in a message is going
export async function quoteView(el, arg) {
  turn++; hunt = null; book.ears.clear();
  const css = dress(), known = openFacts().catch(() => null);
  if (!q.outside) known.then(() => { if (!q.outside) openBook(); }); // the small file first: it says whether the big one is needed
  await css;
  if (arg === "shared") {
    const text = await sharedText();
    if (text) q = fresh();
    form(el);
    if (text) { $("#msg", el).value = text; read(el, text); }
    return;
  }
  form(el);
  known.then(() => { if ($("#answer .top", el)) refresh(el); states(el); note(el); });
  if (arg) {
    const mine = turn, find = () => {
      const v = book.rows.find((x) => `${x.office}-${x.id}` === arg);
      if (mine !== turn || !(v || book.done)) return;
      book.ears.delete(find);
      if (v) { q.village = pick(v); q.street = null; q.outside = false; save(); where(el); if ($("#answer .top", el)) refresh(el); }
    };
    book.ears.add(find); find();
  }
}
const pick = (v) => ({ office: v.office, id: v.id, name: v.name, english: v.english, district: v.district, median: v.median, streets: v.streets, since17: v.since17, since23: v.since23, officeName: v.officeName, x: v.lon, y: v.lat });

const stale = (el) => { turn++; hunt = null; const a = $("#answer", el); if (a) a.innerHTML = ""; };
const STEADY = [["total", "whole plot"], ["sqft", "1 sq ft"], ["cent", "1 cent"], ["ground", "1 ground"], ["acre", "1 acre"], ["sqyd", "1 sq yard"], ["sqm", "1 sq m"]];
function unitList(now) {
  const own = Object.keys(facts?.states?.[where1()]?.units || {}), local = q.outside ? (own.length || q.state ? own : LOCAL) : [];
  const base = q.outside ? ["sqft", "sqyd", "gaj", "sqm", "decimal", "guntha", "cent", "acre", "hectare", ...(where1() === "Gujarat" ? ["var"] : [])] : STEADY.slice(1).map((x) => x[0]);
  return [...new Set([...local, ...base, ...(now && now !== "total" ? [now] : [])])];
}
function form(el) {
  el.innerHTML = html`
    <div class="pad quotehead"><h1>What did they quote you?</h1></div>
    <div class="pad pastebox">
      <label for="msg">Paste the broker's message</label>
      <textarea id="msg" rows="3" placeholder="DTCP plots at Guduvanchery, 1200 sqft, 45 lakhs"></textarea>
      <div class="pastego">${navigator.clipboard?.readText ? html`<button class="btn" type="button" id="paste">Paste</button>` : ""}<button class="btn go" type="button" id="readMsg">Check this message</button></div>
      <p class="small soft">Read on your phone. Nothing is sent.</p>
      <p class="small" id="found" role="status"></p>
    </div>
    <form class="pad stack typed" id="quoteForm" novalidate>
      <h2>Or type it in</h2>
      <div class="two">
        <div class="field"><label for="price">Price</label><input id="price" inputmode="text" autocomplete="off" placeholder="45 lakh" value="${q.price}"></div>
        <div class="field"><label for="unit">For</label><div class="sel"><select id="unit"></select></div></div>
        <div class="field"><label for="area">Plot size</label><input id="area" inputmode="decimal" autocomplete="off" placeholder="1200" value="${q.area}"></div>
        <div class="field"><label for="areaUnit">In</label><div class="sel"><select id="areaUnit"></select></div></div>
      </div>
      <p class="small soft" id="unitNote" aria-live="polite"></p>
      <div id="where"></div>
      <button class="btn go wide" id="check">Check this quote</button>
      <p class="small" id="formErr" role="alert"></p>
      <p class="small soft">Tamil Nadu rates come from the 2024 register, with changes dated up to 24 Oct 2026.</p>
    </form>
    <div id="answer"></div>`.s;
  states(el);
  const sync = () => {
    const was = JSON.stringify([q.price, q.unit, q.area, q.areaUnit]);
    q.price = $("#price", el).value; q.unit = $("#unit", el).value; q.area = $("#area", el).value; q.areaUnit = $("#areaUnit", el).value;
    const typed = plotSize(q.area); if (typed?.unit && typed.unit !== q.areaUnit) { q.areaUnit = typed.unit; states(el); }
    if (JSON.stringify([q.price, q.unit, q.area, q.areaUnit]) !== was) { q.first = q.was = null; q.said = []; stale(el); }
    note(el); save();
  };
  for (const id of ["price", "unit", "area", "areaUnit"]) $("#" + id, el).addEventListener("input", sync);
  sync(); where(el);

  const msg = $("#msg", el);
  $("#readMsg", el).onclick = () => { if (msg.value.trim()) read(el, msg.value); else { $("#found", el).textContent = "Paste or type the message first."; msg.focus(); } };
  // Phone keyboards paste without a paste event, so a long jump in the text counts as one.
  let len = 0;
  msg.addEventListener("input", () => { const jump = msg.value.length - len; len = msg.value.length; if (jump >= 15) read(el, msg.value); });
  if ($("#paste", el)) $("#paste", el).onclick = async () => {
    try { const t = await navigator.clipboard.readText(); if (!t.trim()) throw 0; msg.value = t.slice(0, 2000); len = msg.value.length; read(el, msg.value); }
    catch { msg.focus(); $("#found", el).textContent = "The phone did not hand over a copied message. Press and hold in the box, then choose Paste."; }
  };
  $("#quoteForm", el).onsubmit = (e) => {
    e.preventDefault(); sync();
    const { price, size } = asks(), err = $("#formErr", el);
    err.textContent = !price ? "Enter the price first, like 45 lakh or 4200." : q.unit === "total" && !size ? "Enter the plot size, so the price can be worked out per sq ft." : "";
    if (err.textContent) return;
    if (!q.outside && !q.village && q.place.trim()) locate(el, q.place); else hunt = null;
    show(el, true);
  };
  const { price, size } = asks();
  if (price && (q.unit !== "total" || size) && (q.village || q.outside)) show(el);
}
function states(el) { // the unit lists follow the state
  const u = $("#unit", el), a = $("#areaUnit", el); if (!u) return;
  u.innerHTML = html`<option value="total">whole plot</option>${unitList(q.unit).map((k) => html`<option value="${k}">1 ${AREA_NAME[k]}</option>`)}`.s; u.value = q.unit;
  a.innerHTML = html`${unitList(q.areaUnit).map((k) => html`<option value="${k}">${AREA_NAME[k]}</option>`)}`.s; a.value = q.areaUnit;
}
function note(el) {
  const { ask, area, price, each, mine } = asks(), box = $("#unitNote", el); if (!box) return;
  box.textContent = !q.price ? "" : !price ? "That price isn't clear. Write it like 45 lakh, 1.2 crore or 4200."
    : ask ? `${big(price)} for ${q.unit === "total" ? "the whole plot" : "each " + AREA_NAME[q.unit]}. That is ${rupee(ask)} a sq ft${each && mine !== "sqft" ? `, or ${big(each)} ${oneOf(mine)}` : ""}${area && q.areaUnit !== "sqft" ? `, on ${n0(area)} sq ft` : ""}.`
    : each ? `That is ${big(each)} ${oneOf(mine)}.` : "";
}
const list = (a) => a.join(", ").replace(/, ([^,]*)$/, " and $1");

/* From a pasted message straight to the answer. What needs no download shows at
 * once; the place and its rates fill in as they arrive. */
function read(el, text) {
  const m = parseMessage(text);
  q = fresh(); // nothing from the last plot may carry over
  if (m.price) { q.price = m.price >= 1e5 ? big(m.price).replace("₹", "") : n0(m.price); q.unit = m.unit; }
  if (m.area) { q.area = String(m.area); q.areaUnit = m.areaUnit; }
  q.said = m.said;
  q.outside = [m.areaUnit, m.unit].some((u) => LOCAL.includes(u)); // no one sells by the katha in Tamil Nadu
  save(); form(el);
  $("#msg", el).value = text;
  const found = $("#found", el), { size, au } = asks();
  const got = [m.price && `${big(m.price)}${m.unit === "total" ? "" : ` ${oneOf(m.unit)}`}`, size && count(size, au)].filter(Boolean);
  const need = [!m.price && "the price", !size && (m.unit === "total" || !m.price) && "the plot size"].filter(Boolean);
  found.textContent = `${got.length ? `Read: ${list(got)}.` : ""}${need.length ? ` ${got.length ? "Not found" : "This message does not clearly say"}: ${list(need)}. Type ${need.length > 1 ? "them" : "it"} below.` : ""}${m.sizes ? ` Sizes run from ${n0(m.sizes[0])} to ${n0(m.sizes[1])} sq ft, so type yours.` : ""}`.trim();
  locate(el, text);
  if (!need.length) show(el, true);
  else setTimeout(() => $(m.price ? "#area" : "#price", el)?.focus({ preventScroll: false }), 0);
}

/* Find the place in a message, or in what was typed as the place. */
async function locate(el, text) {
  const mine = ++turn, mineStill = () => mine === turn;
  hunt = { state: "looking", text };
  if (!facts) await openFacts().catch(() => null);
  if (!mineStill()) return;
  const st = facts ? findState(text, facts) : { state: HOME, sure: false };
  const abroad = () => {
    book.stop?.abort(); // the Tamil Nadu names are of no use here
    if (st.options) hunt = { state: "states", options: st.options };
    else { goOutside(st); hunt = q.state ? { state: "switched" } : null; }
    save(); states(el); note(el); where(el); refresh(el);
  };
  if ((st.outside || st.options) && st.sure) return abroad();
  if (q.outside) { if (st.tn?.length) q.outside = false; else return abroad(); }
  openBook()?.catch(() => {});
  const look = () => {
    if (!mineStill()) return book.ears.delete(look);
    const hit = book.index.match(text, st);
    if (book.done || book.failed) book.ears.delete(look);
    if (hit?.v && (hit.clear || !book.done)) {
      const first = q.village?.id !== hit.v.id;
      hunt = { state: "found", others: hit.others, parts: hit.parts, done: book.done };
      if (first) { q.village = pick(hit.v); q.street = null; save(); where(el); }
      if (first || book.done) refresh(el);
    } else if (book.done || book.failed) {
      if (!hit && (st.outside || st.options) && book.done) return abroad();
      q.village = null; save();
      hunt = hit ? { state: "ask", options: [hit.v, ...hit.others].filter(Boolean), town: hit.town } : { state: book.done ? "none" : "failed", text };
      where(el); refresh(el);
    } else { hunt = { state: "looking", text }; progress(el); }
  };
  book.ears.add(look); look();
}
const goOutside = (st) => { q.outside = true; q.village = null; q.street = null; q.state = st.state; q.district = st.district || ""; q.town = st.town || st.district || ""; };
const progress = (el) => { const p = $("#progress", el); if (p) p.textContent = `Loading village names, ${n0(book.rows.length)} so far. The largest places come first.`; };

/* The form above may grow or shrink while the answer is being read. */
function where(el) {
  const a = $("#answer .top", el), y = a?.getBoundingClientRect().top;
  drawWhere(el);
  if (a?.isConnected && scrollY > 0) scrollBy(0, a.getBoundingClientRect().top - y);
}
function drawWhere(el) {
  const box = $("#where", el); if (!box) return;
  if (q.outside) {
    const all = Object.keys(facts?.states || {}).filter((s) => s !== HOME).sort();
    box.innerHTML = html`<div class="two"><div class="field"><label for="state">State</label><div class="sel"><select id="state"><option value="">Choose</option>${all.map((s) => html`<option ${raw(s === q.state ? "selected" : "")}>${s}</option>`)}</select></div></div>
      <div class="field"><label for="town">Town, if you like</label><input id="town" autocomplete="off" value="${q.town}" placeholder="Patna"></div></div>
      <button class="link" type="button" id="inTN">The plot is in Tamil Nadu</button>`.s;
    $("#state", box).onchange = (e) => { q.state = e.target.value; q.district = ""; q.sizes = {}; hunt = null; save(); states(el); note(el); if ($("#answer .top", el)) refresh(el); };
    $("#town", box).onchange = (e) => {
      q.town = e.target.value.trim(); q.district = "";
      const st = facts && q.state && q.town ? findState(`${q.town}, ${q.state}`, facts) : null;
      if (st?.state === q.state) q.district = st.district;
      save(); note(el); if ($("#answer .top", el)) refresh(el);
    };
    $("#inTN", box).onclick = () => { Object.assign(q, { outside: false, state: "", district: "", town: "", sizes: {} }); save(); openBook(); stale(el); states(el); where(el); };
    return;
  }
  if (q.village) {
    const v = q.village;
    box.innerHTML = html`<div class="chosen"><div><b>${nameOf(v)}</b> <span class="soft">${v.name}</span><br><span class="small">${v.district} district, ${plural(v.streets, "street")} on record</span></div><button type="button" class="link" id="change">Change</button></div>
      <div class="field"><label for="street">Street or layout, if you know it</label><input id="street" autocomplete="off" value="${q.street ? q.street.label : ""}" placeholder="Gandhi Nagar 2nd street"></div><ul class="hits" id="streetHits"></ul>`.s;
    $("#change", box).onclick = () => { q.village = null; q.street = null; q.place = ""; save(); stale(el); where(el); $("#place", el).focus(); };
    streetSearch(el, box, v);
    return;
  }
  box.innerHTML = html`<div class="field"><label for="place">Village or town</label><input id="place" autocomplete="off" placeholder="Type it as it sounds" value="${q.place || ""}"></div><ul class="hits" id="placeHits"></ul><button class="link" type="button" id="outTN">The plot is in another state</button>`.s;
  $("#outTN", box).onclick = () => { q.outside = true; hunt = null; save(); states(el); where(el); if ($("#answer .top", el)) refresh(el); };
  const inp = $("#place", box), hits = $("#placeHits", box);
  let found = [], away = [];
  const line = (t) => html`<li class="small" style="padding-block:10px">${t}</li>`;
  const run = () => {
    if (!inp.isConnected && inp !== $("#place", el)) return book.ears.delete(run);
    q.place = inp.value; save();
    if (inp.value.trim().length < 2) { hits.innerHTML = ""; return; }
    if (!book.done && !book.going) openBook();
    found = findVillages(book.rows, inp.value, 7);
    const st = facts && inp.value.trim().length > 3 ? findState(inp.value, facts) : null;
    away = (st?.options || (st?.outside && st.state ? [st] : [])).filter((s) => s.town || s.district).slice(0, 3);
    hits.innerHTML = html`${found.map((v, i) => html`<li><button type="button" data-v="${i}"><span><b>${nameOf(v)}</b> <span class="soft">${v.name}</span><br><span class="small soft">${v.district}, ${v.officeName} office</span></span><span class="small num">${plural(v.streets, "street")}</span></button></li>`)}${away.map((s, i) => html`<li><button type="button" data-s="${i}"><span><b>${s.town || s.district}</b><br><span class="small soft">${s.district}, ${s.state}</span></span><span class="small">Other state</span></button></li>`)}${
      book.failed ? line("The village list did not load. Check your connection and type again.") : !book.done ? line(`Loading village names, ${n0(book.rows.length)} so far.`) : !found.length && !away.length ? line("No match yet. Try the revenue village name on the patta, or a nearby bigger village.") : ""}`.s;
  };
  book.ears.add(run); inp.oninput = () => { stale(el); book.ears.add(run); run(); };
  if (q.place) run();
  hits.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    book.ears.delete(run); turn++; hunt = null;
    if (b.dataset.s) { goOutside(away[+b.dataset.s]); states(el); note(el); }
    else { q.village = pick(found[+b.dataset.v]); q.street = null; }
    save(); where(el); if ($("#answer .top", el)) refresh(el);
  };
}

async function streetSearch(el, box, v) {
  const inp = $("#street", box), hits = $("#streetHits", box);
  let rows = null, keys;
  inp.oninput = async () => {
    q.street = null; save(); stale(el);
    try { rows ??= (await streets(v.office)).villages[v.id]; } catch { hits.innerHTML = `<li class="small" style="padding-block:10px">The street list did not load. Check your connection and type again.</li>`; return; }
    keys ??= rows.map((r) => sound(r[0]));
    const k = queryKeys(inp.value);
    const found = k.length ? rows.map((r, i) => [score(k, keys[i]), i]).filter((x) => x[0] > 0.35).sort((a, b) => b[0] - a[0]).slice(0, 7) : [];
    hits.innerHTML = (found.length || !k.length ? html`${found.map(([, i]) => html`<li><button type="button" data-i="${i}"><span><b>${rows[i][0]}</b><br><span class="small soft">${KIND[rows[i][2]]}</span></span><span class="num">${rupee(rows[i][1])}</span></button></li>`)}` : html`<li class="small" style="padding-block:10px">No street by that name here. The check will use the whole village instead.</li>`).s;
  };
  hits.onclick = (e) => {
    const b = e.target.closest("[data-i]"); if (!b) return;
    const r = rows[b.dataset.i];
    q.street = { label: r[0], rate: r[1], kind: r[2], from: r[3] || "", y17: r[5], y23: r[6] };
    inp.value = r[0]; hits.innerHTML = ""; save();
  };
}

/* The levelling staff: official rate is ground level, the quote is a height. */
function staff({ ask, official, rates, label }) {
  const W = 340, H = 330, L = 66, B = 292, top = 18;
  const max = Math.max(ask, official, Math.min(rates.at(-1) || 0, 3 * Math.max(ask, official))) * 1.12; // the text says so when a bar is cut
  const y = (v) => B - (Math.min(v, max) / max) * (B - top);
  const step = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000].find((s) => max / s <= 7) || 50000;
  const ticks = []; for (let v = 0; v <= max; v += step) ticks.push(v);
  const n = Math.min(rates.length, 90), pickRate = (i) => rates[Math.floor((i / Math.max(1, n - 1)) * (rates.length - 1))];
  const bw = (W - L - 22) / Math.max(n, 1);
  const bars = Array.from({ length: n }, (_, i) => { const r = pickRate(i); return `<rect x="${(L + 14 + i * bw).toFixed(1)}" y="${y(r).toFixed(1)}" width="${Math.max(1, bw - (bw > 4 ? 1.4 : 0.5)).toFixed(1)}" height="${(B - y(r)).toFixed(1)}" fill="${r <= ask ? "#8d84c4" : "#c3bfe0"}"/>`; }).join("");
  const blocks = ticks.slice(0, -1).map((v, i) => { const a = y(v + step), h = y(v) - a; return `<rect x="42" y="${a}" width="9" height="${h / 2}" fill="${i % 2 ? "#c81e4a" : "#261a63"}"/><rect x="51" y="${a + h / 2}" width="9" height="${h / 2}" fill="${i % 2 ? "#c81e4a" : "#261a63"}"/>`; }).join("");
  const yq = y(ask), yo = y(official), close = Math.abs(yq - yo) < 30;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Quote ${rupee(ask)} a sq ft against the official rate ${rupee(official)} a sq ft" style="width:100%;font-family:inherit">
    <rect x="42" y="${top - 6}" width="18" height="${B - top + 6}" fill="#f1f6ef" stroke="#261a63" stroke-width="1.5"/>${blocks}
    ${ticks.map((v) => `<text x="36" y="${y(v) + 4.5}" text-anchor="end" font-size="13" font-weight="600" fill="#57508a">${n0(v)}</text>`).join("")}
    ${bars}
    <line x1="${L}" x2="${W}" y1="${B}" y2="${B}" stroke="#261a63" stroke-width="2"/>
    <text x="${W}" y="${B + 18}" text-anchor="end" font-size="13" font-weight="600" fill="#57508a">${rates.length ? `${n0(rates.length)} official street rates here, low to high` : "Official rate only"}</text>
    <line x1="${L}" x2="${W}" y1="${yo}" y2="${yo}" stroke="#261a63" stroke-width="3"/>
    <text x="${L + 6}" y="${yo + (close && yq <= yo ? 17 : -7)}" font-size="15" font-weight="800" fill="#261a63" paint-order="stroke" stroke="#dfeae0" stroke-width="5">${esc(label)} ${rupee(official)}</text>
    <line x1="42" x2="${W}" y1="${yq}" y2="${yq}" stroke="#f4b91a" stroke-width="7"/>
    <text x="${L + 6}" y="${yq + (close && yq > yo ? 22 : -10)}" font-size="17" font-weight="800" fill="#261a63" paint-order="stroke" stroke="#dfeae0" stroke-width="5">Your quote ${rupee(ask)}</text>
  </svg>`;
}

const spot = () => (q.outside ? [...new Set([q.town, q.district, q.state])].filter(Boolean).join(", ") || "Another state" : q.village ? `${nameOf(q.village)}, ${q.village.district}` : "");
const goTo = (node) => node?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });

/* The answer. show() lays it out from what is on the phone already, and
 * refresh() fills in each part again as the place and its rates arrive. */
function show(el, go) {
  const box = $("#answer", el);
  box.innerHTML = html`
    <section class="pad stack answer" id="result" tabindex="-1"><div class="top stack"></div><div id="compare" class="stack"></div></section>
    <section class="pad stack changed"><form id="changed" novalidate><div class="field"><label for="newPrice">They changed the price</label></div>
      <div class="newrow field"><input id="newPrice" inputmode="decimal" autocomplete="off" aria-label="New price" placeholder="New price"><button class="btn go">Compare</button></div></form><div id="moved" class="stack" role="status"></div></section>
    <div id="replies"></div>
    <div id="detail"></div>
    <section class="pad stack">
      <h2>Put it on the table</h2>
      <p>Lay the phone flat between you. The broker reads each question from their side${q.outside ? "" : ", in Tamil"}, and you see what a good answer looks like from yours.</p>
      <button class="btn go wide" id="table">${icon("table")} Start with question 1</button>
      <button class="btn wide" id="keep">Save this quote</button>
      <p class="small soft" id="kept" role="status"></p>
    </section>`.s;
  box.onclick = (e) => press(el, e);
  $("#changed", box).onsubmit = (e) => { e.preventDefault(); reprice(el); };
  refresh(el);
  if (go) { const go2 = () => { const r = $("#result", el); r.focus({ preventScroll: true }); r.scrollIntoView(); }; if (el.isConnected) go2(); else el.addEventListener("shown", () => setTimeout(go2, 0), { once: true }); }
}

function reprice(el) {
  const inp = $("#newPrice", el), out = $("#moved", el), was = asks(), v = newPrice(inp.value, was.price);
  if (!v) { out.innerHTML = `<p class="small bad">Write the new price like 58 lakh or 4900.</p>`; return; }
  const old = q.price; q.first ||= { price: was.price, ask: was.ask, total: was.total };
  q.price = v >= 1e5 ? big(v).replace("₹", "") : n0(v); q.was = { price: was.price, ask: was.ask, total: was.total, each: was.each };
  if (odd(asks().ask) && !odd(was.ask)) { q.price = old; out.innerHTML = html`<p class="small bad">${big(v)} would be ${rupee(perSqft(v, q.unit, was.area, ftOf(q.unit)))} a sq ft. Check the new price.</p>`.s; return; }
  save(); $("#price", el).value = q.price; note(el); inp.value = ""; inp.blur(); refresh(el);
}
let base = 0; // the village's typical official rate, for the position in the range
function moved(el) {
  const out = $("#moved", el); if (!out || !q.was) return;
  const now = asks(), w = q.was, less = now.price < w.price, by = Math.abs(now.price - w.price), pct = Math.round((by / w.price) * 1000) / 10;
  const a = base ? position(w.ask / base) : null, b = base ? position(now.ask / base) : null;
  out.innerHTML = html`<p><b>${now.price === w.price ? "The price is the same." : `${big(by)} ${less ? "less" : "more"}${q.unit === "total" ? "" : ` ${oneOf(q.unit)}`}, ${less ? "down" : "up"} ${pct}%.`}</b> Read as ${big(now.price)}${q.unit === "total" ? " for the whole plot" : ` ${oneOf(q.unit)}`}.</p>
    <dl class="oldnew"><div><dt>Before</dt><dd>${w.ask ? html`${rupee(w.ask)} <small>a sq ft</small>` : html`${big(w.each)} <small>${oneOf(now.mine)}</small>`}</dd></div><div><dt>Now</dt><dd>${now.ask ? html`${rupee(now.ask)} <small>a sq ft</small>` : html`${big(now.each)} <small>${oneOf(now.mine)}</small>`}</dd></div></dl>
    ${now.price < w.price ? html`<div class="sayit"><p class="small">Say this now</p><p class="line">If it can drop ${big(by)} in a minute, it can wait. Two sale deeds first, then we talk price.</p>${q.outside ? (facts?.states?.[q.state]?.hi ? html`<p class="local2" lang="hi">दाम अभी घट सकता है, तो रुक भी सकता है। पहले दो रजिस्ट्री दिखाइए, फिर दाम की बात।</p>` : "") : html`<p class="local2" lang="ta">விலை உடனே குறைகிறது என்றால், அவசரம் இல்லை. முதலில் இரண்டு கிரயப் பத்திரம் காட்டுங்கள், பிறகு விலை பேசலாம்.</p>`}</div>` : ""}
    ${b && now.ask >= base * 0.98 ? html`<p>${a.q === b.q ? `This did not move it to another part of the range. At ${times(now.ask / base)} times, it is still ${b.text}.` : `It moved in the range. It was ${a.text}. Now, at ${times(now.ask / base)} times, it is ${b.text}.`}</p>` : ""}
    ${q.first && q.first.price !== w.price ? html`<p class="small">Their first price was ${big(q.first.price)}.</p>` : ""}`.s;
}

const signature = () => JSON.stringify([q.price, q.unit, q.area, q.areaUnit]);
function refresh(el) {
  const top = $("#answer .top", el); if (!top) return;
  const a = asks(), say = sayLine(q.said.map((s) => s.id)), hindi = q.outside && facts?.states?.[q.state]?.hi;
  const strange = odd(a.ask) && q.okay !== signature();
  top.innerHTML = html`
    <div class="sum"><p><b>${big(a.price)}</b> ${q.unit === "total" ? "for" : `${oneOf(q.unit)}${a.size ? "," : ""}`} ${a.size ? count(q.areaUnit === "sqft" ? n0(a.size) : a.size, a.au) : ""}<br><span class="small">${spot() || "Place not known yet"}${hunt?.state === "switched" ? ". Set from the message." : ""}</span></p><button type="button" class="link" data-act="edit">Change</button></div>
    ${strange ? slipBox(a) : html`<div class="sayit"><p class="small">Say this</p><p class="line">${say.en}</p>${q.outside ? (hindi ? html`<p class="local2" lang="hi">${say.hi}</p>` : "") : html`<p class="local2" lang="ta">${say.ta}</p>`}</div>
    ${strange ? "" : html`<div id="known"></div><div id="hot"></div>`}
    ${!a.ask && !a.each ? "" : html`<p class="figure"><b class="num">${a.ask ? rupee(a.ask) : big(a.each)}</b> <span>${a.ask ? "a sq ft" : oneOf(a.mine)}</span>${a.ask && a.each && a.mine !== "sqft" ? html`<span class="also num">${big(a.each)} ${oneOf(a.mine)}</span>` : ""}</p>`}
    ${q.was ? "" : html`<button type="button" class="link jump" data-act="moved">They changed the price</button>`}
    ${unitBox(a)}`}`.s;
  replies(el); hotspot(el);
  for (const id of ["#compare", "#detail"]) if (strange) $(id, el).innerHTML = "";
  if (strange) { base = 0; return; }
  if (q.outside) elsewhere(el, a); else if (q.village) home(el, a); else { base = 0; $("#detail", el).innerHTML = payTN(a, 0).s; ask(el); }
  moved(el);
}

/* A figure no plot should have. Ask, and offer the slip that would explain it. */
function slipBox(a) {
  const units = q.outside ? ["katha", "bigha", "marla", "kanal", "decimal", "guntha", "gaj", "acre"] : ["cent", "ground", "acre", "sqft"], sizes = {};
  for (const u of [...units, a.au, q.unit]) if (u !== "total") sizes[u] = ftOf(u);
  const fixes = slips({ price: a.price, unit: q.unit, size: a.size, areaUnit: a.au, sizes }, units);
  return html`<div class="unknown stack"><p class="line">${rupee(a.ask)} a sq ft looks wrong.</p>
    <p>That is far ${odd(a.ask) === "high" ? "above" : "below"} any plot price this app expects to see. One figure may be in the wrong unit, or lakh may be ${odd(a.ask) === "high" ? "counted twice" : "missing"}.</p>
    ${fixes.length ? html`<p><b>Did you mean one of these?</b></p>${fixes.map((f) => html`<button type="button" class="btn wide pickone" data-act="fix" data-fix="${JSON.stringify({ price: f.price, unit: f.unit, areaUnit: f.areaUnit })}"><b>${f.areaUnit ? count(a.size, f.areaUnit) : f.price ? big(f.price) : "Price for the whole plot"}</b><span>${rupee(f.ask)} a sq ft</span></button>`)}` : ""}
    <button type="button" class="btn wide" data-act="edit">Change the figures</button><button type="button" class="link" data-act="okay">The figures are right</button></div>`;
}

/* A local unit that differs by place: show the size used, and ask. */
function unitBox(a) {
  const unit = [a.au, q.unit].find((u) => LOCAL.includes(u)); if (!unit || !facts || (q.outside && !q.state)) return "";
  const s = sizeOf(unit), name = AREA_NAME[unit], ft = (v) => `${n0(v)} sq ft`, options = [...new Set([s.ft, ...s.alt])].filter(Boolean);
  if (s.sure === "set" && !s.told) return html`<p class="small">One ${name} is ${ft(s.ft)} in ${s.at}. ${s.src ? source(...s.src) : ""}</p>`;
  if (s.told) return html`<p class="small">Using ${ft(s.ft)} for one ${name}, as you chose. <button type="button" class="link" data-act="unsize" data-unit="${unit}">Change the size</button></p>`;
  return html`<div class="note stack unitask"><p>${s.ft ? html`<b>In ${s.at} one ${name} is often ${ft(s.ft)}.</b> Ask the seller which size they use.` : html`<b>How big is one ${name} here?</b> Ask the seller for the size in sq ft.`}${s.note ? ` ${s.note}` : ""}</p>
    ${options.length ? html`<div class="sizes">${options.map((v) => html`<button type="button" class="btn" data-act="size" data-unit="${unit}" data-ft="${v}">${ft(v)}</button>`)}</div>` : ""}
    <div class="newrow field"><input id="ownsize" inputmode="decimal" aria-label="Size of one ${name} in sq ft" placeholder="Other size in sq ft"><button type="button" class="btn" data-act="own" data-unit="${unit}">Use it</button></div>
    ${s.src ? html`<p class="small">Source: ${source(...s.src)}</p>` : ""}</div>`;
}

/* If the plot sits in or beside a place we judge, that comes before any price. */
async function hotspot(el) {
  const box = $("#hot", el), mine = turn; if (!box) return;
  let at = q.village && q.village.x ? [q.village.x, q.village.y] : null;
  if (!at && q.outside && q.town) { const m = await import("./next.js"), hit = (await m.findTowns(q.town, 6).catch(() => [])).find((t) => t.s === q.state); if (hit) at = [hit.x, hit.y]; }
  if (!at) { box.innerHTML = ""; return; }
  const D = await next("places").catch(() => null); if (!D || mine !== turn && !box.isConnected) return;
  const [k, p] = D.places.map((o) => [km(at, [o.x, o.y]), o]).sort((a, b) => a[0] - b[0])[0];
  if (k > 4.5) { box.innerHTML = ""; return; }
  const d = decide(p, getBrief()), con = conOf(p, d);
  box.innerHTML = html`<div class="hot ${d.v}"><p><span class="flag ${d.v}">${{ go: "Go and look", wait: "Wait", skip: "Skip" }[d.v]}</span> <b>${k < 1.5 ? `Our answer for ${p.n}` : `Our answer for ${p.n}, ${Math.round(k)} km from there`}</b></p><p>${con ? con.text : p.no}</p><a class="link" href="#place-${p.id}">See why</a></div>`.s;
}

function replies(el) {
  $("#replies", el).innerHTML = q.said.length ? html`<section class="pad"><h2>What they said, and your answer</h2><dl class="replies">${q.said.map((s) => html`<div><dt>${s.said}</dt><dd>${s.reply} ${s.url ? source(s.url, "Open the site") : ""}</dd></div>`)}</dl></section>`.s : "";
}

/* While the place is not settled, this part asks one thing or says what loads. */
function ask(el) {
  const box = $("#compare", el), h = hunt, wide = (label, sub, act, i) => html`<button type="button" class="btn wide pickone" data-act="${act}" data-i="${i}"><b>${label}</b><span>${sub}</span></button>`;
  const other = html`<div class="row"><button type="button" class="link" data-act="place">Type another place</button><button type="button" class="link" data-act="away">It is in another state</button></div>`;
  box.innerHTML = (h?.state === "ask" ? html`<p class="line">${h.town ? `${h.town} is registered as smaller villages. Which one?` : "Which one is it?"}</p>${h.options.map((v, i) => wide(nameOf(v), `${v.name}, ${v.district} district${h.options.some((o) => o !== v && o.district === v.district && nameOf(o) === nameOf(v)) ? `, ${v.officeName} office` : ""}, ${plural(v.streets, "street")}`, "village", i))}${other}`
    : h?.state === "states" ? html`<p class="line">Which state is it in?</p>${h.options.map((s, i) => wide(s.town || s.district || s.state, [s.district, s.state].filter(Boolean).join(", "), "state", i))}${other}`
    : h?.state === "looking" ? html`<p><b>Looking for the official rate.</b> <span id="progress" role="status">Loading village names, ${n0(book.rows.length)} so far. The largest places come first.</span></p>`
    : h?.state === "failed" ? html`<p><b>The village names did not load.</b> The price and the lines here still hold. Check your connection.</p><button type="button" class="btn wide" data-act="again">Try again</button>`
    : html`<p><b>${h?.state === "none" ? "No known village or town in that message." : "Which village or town is it?"}</b> With it, this shows the official rate to compare.</p><button type="button" class="btn go wide" data-act="place">Type the village or town</button><button type="button" class="btn wide" data-act="away">It is in another state</button>`).s;
}

/* What the gap means, what it does not, and where it falls among asking prices. */
function rangeBar(ratio, own) {
  const p = position(ratio);
  return html`<div class="range"><p><b>Where it falls among asking prices.</b> ${own ? "Against this village's typical rate, it is" : "It is"} ${times(ratio)} times, which is ${p.text}.</p>
    <div class="quarters" role="img" aria-label="Quarter ${p.q + 1} of 4, from the smallest gaps to the largest" style="--at:${(p.at * 100).toFixed(1)}%"><i></i><i></i><i></i><i></i><u></u></div>
    <div class="cuts num" aria-hidden="true"><span>${ASKED.low}</span><span>${ASKED.mid}</span><span>${ASKED.high} times</span></div>
    <p class="small soft">Each box holds a quarter of the ${ASKED.places} Tamil Nadu places we could compare. These are prices sellers asked, not prices paid.</p></div>`;
}
const HOWMANY = { R: "house plot", L: "new layout" };
async function home(el, a) {
  const mine = turn, v = q.village, box = $("#compare", el), detail = $("#detail", el);
  if (!$("#result h2", box.parentNode)) box.innerHTML = html`<p role="status"><b>${nameOf(v)}, ${v.district} district.</b> Loading its street rates.</p>`.s;
  let rows;
  try { rows = (await streets(v.office)).villages[v.id]; }
  catch { if (mine === turn) box.innerHTML = html`<p role="alert"><b>The street rates did not load.</b> The price and the lines here still hold. Check your connection.</p><button type="button" class="btn wide" data-act="again">Try again</button>`.s; return; }
  if (q.village?.id !== v.id || !box.isConnected && !el.contains(box)) return;
  const kind = ["R", "L"].find((k) => rows.some((r) => r[2] === k)), used = kind ? rows.filter((r) => r[2] === kind) : rows, left = rows.length - used.length;
  const rates = used.map((r) => r[1]).sort((x, y) => x - y), typical = v.median || rates[rates.length >> 1], official = q.street ? q.street.rate : typical;
  base = typical;
  const g = verdict(a.ask, official), pos = rank(rates, a.ask), last = rates.at(-1), cut = rates.filter((r) => r > 3 * Math.max(a.ask, official)).length;
  const others = hunt?.state === "found" ? hunt.others.filter((o) => o.id !== v.id || o.office !== v.office) : [];
  if (!a.ask) { box.innerHTML = `<p>Enter the plot size to compare it with the official rate.</p>`; return; }
  const head = g.code === "below" ? "This is below the official rate. Ask why before anything else." : g.code === "at" ? "This is about the official rate." : `This quote is ${times(g.ratio)} times the official rate.`;
  const gap = g.code === "above" && !q.street ? position(a.ask / typical).q : null;
  const low = rates[0], under = last < a.ask, kn = $("#known", el);
  if (kn) kn.innerHTML = html`<p class="note"><b>${rates.length > 1 && under ? `Every ${HOWMANY[kind] || ""} street here is officially ${low === last ? rupee(last) : `${rupee(low)} to ${rupee(last)}`} a sq ft.` : `The ${q.street ? "official rate for this street" : "typical official rate here"} is ${rupee(official)} a sq ft.`}</b> They quoted ${rupee(a.ask)}. ${under || a.ask > official ? "Ask what makes this plot worth more." : ""}</p>${others.length ? html`<p class="small samename">${hunt.parts ? "The register splits this place into parts, and this is the largest." : `Is this ${nameOf(v)} in ${v.district} district? If not, every figure below is wrong.`} <button type="button" class="link" data-act="others">Choose a different one</button></p>` : ""}`.s;
  box.innerHTML = html`<h2>${head}</h2>
    ${gap == null ? "" : html`<p><b>${gap === 0 ? "Other sellers ask for bigger gaps, but asking prices are not sale prices. It is no reason to say yes." : gap === 3 ? "That is a bigger gap than most sellers ask." : "Many sellers ask for a gap like this. That says what sellers want, not what buyers paid."}</b></p>`}
    <p>${q.street ? `The official rate for ${q.street.label}` : `The typical official rate in ${nameOf(v)}`} is <b class="num">${rupee(official)} a sq ft</b>, or ${perUnit(official)}.</p>
    ${others.length ? "" : hunt?.state === "found" && !hunt.done ? html`<p class="small soft">Still checking for another place with this name.</p>` : ""}
    <ul class="dots means">${g.code === "below" ? html`<li>You would still pay stamp duty on the higher official value.</li><li>A price this low can point to a dispute, a wrong land type or a plot that can't be registered.</li>`
      : html`<li><b>It means</b> the seller asks ${g.code === "at" ? "about" : `${times(g.ratio)} times`} the value the government sets for stamp duty.</li><li><b>It does not mean</b> the price is right or wrong. ${g.code === "at" ? "Most sellers in Tamil Nadu ask far more than this, so ask why it is low." : "Sellers in Tamil Nadu usually ask more than the official rate, and it can lag behind the market."}</li>`}</ul>
    ${a.ask / typical >= 0.98 ? rangeBar(a.ask / typical, !!q.street) : ""}
    ${a.ask / official > 20 || a.ask / official < 0.1 ? html`<p class="note"><b>This gap is unusually large.</b> Check the price, the size and the unit once more. <button type="button" class="link" data-act="edit">Change the figures</button></p>` : ""}`.s;
  const moved17 = q.street?.y17 ? Math.round((q.street.rate / q.street.y17 - 1) * 100) : null;
  detail.innerHTML = html`<section class="pad stack"><h2>Street by street</h2>
      ${raw(staff({ ask: a.ask, official, rates, label: q.street ? "This street" : "Typical street" }))}
      ${rates.length > 1 ? html`<p><b class="num">${n0(pos.below)} of ${n0(pos.of)}</b> ${HOWMANY[kind] || ""} streets have an official rate below your quote. ${rates[0] === last ? `All of them are at ${rupee(last)} a sq ft.` : `They run from ${rupee(rates[0])} to ${rupee(last)} a sq ft.`}${cut ? ` ${plural(cut, "bar")} ${cut > 1 ? "are" : "is"} cut short at the top of the chart.` : ""}</p>` : ""}
      ${left ? html`<p class="small soft">${plural(rows.length, "street")} ${rows.length > 1 ? "are" : "is"} on record here. ${left} ${left > 1 ? "are" : "is"} left out because ${left > 1 ? "they are" : "it is"} registered as ${[...new Set(rows.filter((r) => !used.includes(r)).map((r) => ({ R: "house sites", C: "shops", M: "mixed use", I: "industrial", L: "new layouts", U: "layouts not approved", G: "government land" }[r[2]] || "other land")))].join(", ").replace(/, ([^,]*)$/, " or $1")}.</p>` : ""}
      ${q.street ? html`<p class="small soft">${q.street.label}: ${KIND[q.street.kind].toLowerCase()}${q.street.from ? `, in force from ${day(q.street.from)}` : ", 2024 register"}${moved17 != null ? `. It was ${rupee(q.street.y17)} in 2017, so it has ${moved17 >= 0 ? "risen" : "fallen"} ${Math.abs(moved17)}%` : ""}.</p>` : html`<button type="button" class="btn wide" data-act="street">Add the street for its own rate</button>`}</section>${payTN(a, official)}`.s;
  if (q.was) moved(el);
}
const unknownBox = () => html`<div class="unknown stack"><h2>Nobody can show you the fair price yet</h2>
  <p>This app has no recent registered sales for this place. Asking prices are not sale prices, so this check stops here.</p>
  <p><b>What would settle it:</b> two sale deeds from the last year, for plots on the same road. The broker can get the numbers, and you can check them on the registration site.</p></div>`;
function payTN(a, official) {
  const f = a.area && a.total ? fees(a.total, official * a.area) : null;
  return html`<section class="pad stack">${unknownBox()}
    ${f ? html`<h3>What you would pay on top, about</h3><p class="small">Worked out at 7% and 4%, the rates Tamil Nadu has long charged. We could not confirm them for today, so check before you pay.</p><dl class="figures"><div><dt>Stamp duty, 7%</dt><dd>${big(f.stamp)}</dd></div><div><dt>Registration, 4%</dt><dd>${big(f.registration)}</dd></div></dl>
      <p>Together ${big(f.total)}, charged on ${f.onOfficial ? "the official value because it is higher than the price" : official ? "the price, because it is higher than the official value" : "the price, or on the official value if that is higher"}. All in, ${big(a.total + f.total)}. A woman buying a plot worth up to ₹10 lakh pays 3% registration instead of 4%.</p>` : ""}</section>`;
}

/* Outside Tamil Nadu: what the rate is called, where to look, and what still holds. */
function elsewhere(el, a) {
  const s = facts?.states?.[q.state], box = $("#compare", el), filed = q.state ? officialRate(q.state, q.district, q.town) : null;
  const typed = perSqft(money(q.other), q.otherUnit, 0, ftOf(q.otherUnit)) || 0, official = filed?.perSqft || typed, g = verdict(a.ask, official);
  base = 0;
  if (!q.state) {
    if (hunt?.state === "states") { ask(el); $("#detail", el).innerHTML = ""; return; }
    if (hunt?.state === "looking") { box.innerHTML = `<p role="status"><b>Working out where this is.</b> Loading town names and unit sizes.</p>`; return; }
    box.innerHTML = html`<div class="field"><label for="askState">Which state is the plot in?</label><div class="sel"><select id="askState"><option value="">Choose the state</option>${Object.keys(facts?.states || {}).filter((x) => x !== HOME).sort().map((x) => html`<option>${x}</option>`)}</select></div></div><p class="small">Unit sizes and the official rate depend on it.</p>`.s;
    $("#askState", box).onchange = (e) => { q.state = e.target.value; hunt = null; save(); states(el); note(el); where(el); refresh(el); };
    $("#detail", el).innerHTML = "";
    return;
  }
  const name = s?.rate || "", called = name ? html`${q.state} calls its official rate the <b>${name}</b>.` : html`Most states publish an official land rate for stamp duty.`;
  box.innerHTML = html`${hunt?.state === "switched" ? html`<p class="small"><b>Set to ${q.state}.</b> The message names ${q.town || q.district || q.state}. <button type="button" class="link" data-act="place">It is in Tamil Nadu</button></p>` : ""}${official && a.ask ? html`<h2>${g.code === "below" ? "This is below the official rate. Ask why before anything else." : g.code === "at" ? "This is about the official rate." : `This quote is ${times(g.ratio)} times the official rate.`}</h2>
      <ul class="dots means">${g.code === "below" ? html`<li>You would usually still pay stamp duty on the higher official value.</li><li>A price this low can point to a dispute, a wrong land type or a plot that can't be registered.</li>` : ""}<li><b>It means</b> the seller asks ${times(g.ratio)} times the value ${filed ? `on file (${filed.label}, ${day(filed.date)})` : "you typed"}, ${rupee(official)} a sq ft.</li><li><b>It does not mean</b> the price is right or wrong. We have no range of asking prices for ${q.state}.</li></ul>` : ""}
    <div class="lookup stack"><p>${called} ${s?.site ? "Look up this road on the official site, then type the rate here." : s?.by ? "Each district publishes its own list on its official site." : "We have not confirmed its web address, so ask at the sub-registrar office."}</p>
    ${s?.site ? html`<a class="btn wide" href="${s.site}" target="_blank" rel="noopener noreferrer">${icon("out")} Open the official site</a>` : ""}
    <form id="rateForm" class="stack" novalidate><div class="two"><div class="field"><label for="other">Official rate</label><input id="other" inputmode="decimal" autocomplete="off" value="${q.other}" placeholder="2100"></div><div class="field"><label for="otherUnit">₹ for</label><div class="sel"><select id="otherUnit">${unitList(q.otherUnit).map((k) => html`<option value="${k}" ${raw(q.otherUnit === k ? "selected" : "")}>1 ${AREA_NAME[k]}</option>`)}</select></div></div></div>
    <button class="btn wide">Compare with this rate</button><p class="small bad" id="rateErr" role="alert"></p></form></div>`.s;
  $("#rateForm", box).onsubmit = (e) => {
    e.preventDefault(); q.other = $("#other", box).value; q.otherUnit = $("#otherUnit", box).value; save();
    if (!money(q.other)) $("#rateErr", box).textContent = "Type the rate from the site first, like 2100."; else if (!ftOf(q.otherUnit)) $("#rateErr", box).textContent = `Choose the size of one ${AREA_NAME[q.otherUnit]} first.`; else { refresh(el); goTo($("#compare", el)); }
  };
  $("#detail", el).innerHTML = html`<section class="pad stack">${unknownBox()}<h3>What you would pay on top</h3><p>Stamp duty and registration fees are extra, and the rates differ by state. They are usually charged on the higher of your price and the official value. Ask the sub-registrar office for today's percentages, and whether a woman buyer pays less.</p></section>`.s;
}

function press(el, e) {
  const b = e.target.closest("button"); if (!b) return;
  const act = b.dataset.act, i = +b.dataset.i, box = $("#answer", el);
  const chosen = () => { save(); states(el); note(el); where(el); refresh(el); goTo($("#result", el)); };
  if (act === "edit") { goTo($("#quoteForm", el)); $("#price", el).focus({ preventScroll: true }); }
  else if (act === "place") { if (q.outside) { q.outside = false; openBook(); where(el); } q.village = null; where(el); goTo($("#where", el)); $("#place", el).focus({ preventScroll: true }); }
  else if (act === "moved") { $("#newPrice", box).focus({ preventScroll: true }); goTo($("#changed", box)); }
  else if (act === "street") { goTo($("#where", el)); $("#street", el).focus({ preventScroll: true }); }
  else if (act === "away") { goOutside({ state: "" }); hunt = null; chosen(); }
  else if (act === "again") { turn++; if (q.village) refresh(el); else { locate(el, hunt?.text || q.place); refresh(el); } }
  else if (act === "others") { hunt = { state: "ask", options: [q.village, ...hunt.others] }; const v = q.village; q.village = null; $("#detail", el).innerHTML = ""; ask(el); q.village = v; goTo($("#compare", el)); }
  else if (act === "village") { q.village = pick(hunt.options[i]); q.street = null; hunt = null; chosen(); }
  else if (act === "state") { goOutside(hunt.options[i]); if (q.state === HOME) q.outside = false; hunt = null; chosen(); }
  else if (act === "size") { q.sizes = { ...q.sizes, [b.dataset.unit]: +b.dataset.ft }; save(); note(el); refresh(el); }
  else if (act === "own") { const v = Number($("#ownsize", box).value.replace(/,/g, "")); if (v > 1) { q.sizes = { ...q.sizes, [b.dataset.unit]: v }; save(); note(el); refresh(el); } else $("#ownsize", box).focus(); }
  else if (act === "unsize") { const { [b.dataset.unit]: _, ...rest } = q.sizes; q.sizes = rest; save(); note(el); refresh(el); }
  else if (act === "okay") { q.okay = signature(); save(); refresh(el); }
  else if (act === "fix") {
    const f = JSON.parse(b.dataset.fix);
    if (f.price) q.price = f.price >= 1e5 ? big(f.price).replace("₹", "") : n0(f.price);
    if (f.unit) q.unit = f.unit;
    if (f.areaUnit) { q.area = String(asks().size); q.areaUnit = f.areaUnit; }
    $("#price", el).value = q.price; $("#area", el).value = q.area; chosen();
  }
  else if (b.id === "table") { const a = asks(), official = rateNow(); openTable({ ask: a.ask, each: a.each && a.mine ? `${big(a.each)} ${oneOf(a.mine)}` : "", official, ratio: official && a.ask ? a.ask / official : 0, code: verdict(a.ask, official).code, street: q.street, village: q.outside ? null : q.village, outside: q.outside, place: spot() }); }
  else if (b.id === "keep") {
    const a = asks(), official = rateNow(), all = store.get("quotes", []);
    all.unshift({ at: new Date().toISOString(), ask: a.ask, official: official || null, area: a.area, ratio: official && a.ask ? a.ask / official : null, place: spot().split(",")[0] || "Place not set", street: q.street?.label || "", q: { ...q } });
    const ok = store.set("quotes", all.slice(0, 30));
    $("#kept", box).textContent = ok ? "Saved on this phone. Find it under Saved." : "Kept until you close this page. This browser is not letting the app store it.";
  }
}
const rateNow = () => (q.outside ? officialRate(q.state, q.district, q.town)?.perSqft || perSqft(money(q.other), q.otherUnit, 0, ftOf(q.otherUnit)) || 0 : q.street ? q.street.rate : q.village?.median || base || 0);
export const loadQuote = (saved) => { q = { ...fresh(), ...saved }; save(); };

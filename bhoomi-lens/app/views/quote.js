import { $, $$, html, raw, esc, rupee, big, times, n0, day, plural } from "../lib/util.js";
import { streets, store } from "../lib/data.js";
import { queryKeys, score, spell, sound } from "../lib/sound.js";
import { AREA, AREA_NAME, plotSize, money, perSqft, fees, rank, verdict, parseMessage, ASKED } from "../lib/quote.js";
import { icon } from "./parts.js";
import { openTable } from "./table.js";

const fresh = () => ({ price: "", unit: "total", area: "", areaUnit: "sqft", otherUnit: "sqft", village: null, street: null, place: "", other: "", outside: false });
let q = { ...fresh(), ...store.get("quote", {}) };
const save = () => store.set("quote", q);

const KIND = { R: "House site area", C: "Shops area", M: "Mixed use area", I: "Industrial area", L: "New layout", U: "New layout, not approved", G: "Government land", O: "Other" };
/* Towns people know by a spelling the registers never give. */
const KNOWN = { "ஓசூர்": "Hosur", "கூடுவாஞ்சேரி": "Guduvanchery", "பூந்தமல்லி": "Poonamallee", "திருச்சிராப்பள்ளி": "Tiruchirappalli", "தூத்துக்குடி": "Thoothukudi", "ஸ்ரீபெரும்புதூர்": "Sriperumbudur" };
export const nameOf = (v) => KNOWN[v.name.trim()] || v.english || spell(v.name);

let index;
export async function villages() {
  if (index) return index;
  const d = await streets("index");
  index = d.villages.map((r) => ({
    office: r[0], id: r[1], name: r[2], english: r[3], district: d.districts[r[4]], streets: r[5], median: r[6], lat: r[7], lon: r[8],
    since17: r[9], since23: r[10], added: r[11], key: r[12], officeName: d.offices[r[0]],
  }));
  return index;
}

export function findVillages(list, text, limit = 8) {
  const keys = queryKeys(text);
  if (!keys.length) return [];
  const hits = [];
  for (const v of list) {
    let s = 0;
    for (const k of v.key.split(" / ")) s = Math.max(s, score(keys, k));
    if (nameOf(v).toLowerCase() === text.trim().toLowerCase()) s += 1;
    if (s > 0.4) hits.push([s + Math.min(v.streets, 400) / 4000, v]);
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, limit).map((h) => h[1]);
}

const asks = () => {
  const s = plotSize(q.area), area = s ? s.size * AREA[s.unit || q.areaUnit] : 0;
  const price = money(q.price);
  return { area: area > 0 ? area : 0, price, ask: perSqft(price, q.unit, area) };
};

/* A message shared from another app waits in the cache until this screen reads it. */
async function sharedText() {
  try {
    const hit = await caches.match("shared-message"), text = hit ? await hit.text() : "";
    for (const n of await caches.keys()) await (await caches.open(n)).delete("shared-message");
    return text;
  } catch { return ""; }
}

export async function quoteView(el, arg) {
  if (arg === "shared") {
    const text = await sharedText();
    if (text) q = fresh();
    form(el);
    if (text) { $(".paste", el).open = true; $("#msg", el).value = text; $("#readMsg", el).click(); }
    return;
  }
  if (arg) {
    const v = (await villages()).find((x) => `${x.office}-${x.id}` === arg);
    if (v) { q.village = pick(v); q.street = null; q.outside = false; save(); }
  }
  form(el);
}
const elsewhere = () => perSqft(money(q.other), q.otherUnit || "sqft") || 0;
const pick = (v) => ({ office: v.office, id: v.id, name: v.name, english: v.english, district: v.district, median: v.median, streets: v.streets, since17: v.since17, since23: v.since23, officeName: v.officeName });

const stale = (el) => { const a = $("#answer", el); if (a) a.innerHTML = ""; };
function form(el, quiet) {
  el.innerHTML = html`
    <div class="pad" style="padding-top:26px">
      <h1>What did they quote you?</h1>
      <p class="lead soft" style="margin-top:12px">See the government's own rate for that street, how far the quote sits above it, and what to ask next.</p>
      <p class="small soft" style="margin-top:8px">Rates: Tamil Nadu's 2024 register, with changes dated up to 24 Oct 2026.</p>
    </div>
    <form class="pad stack" id="quoteForm" style="padding-block:22px 8px" novalidate>
      <details class="paste"><summary class="link">Paste the broker's message</summary>
        <label class="vh" for="msg">Broker's message</label>
        <textarea id="msg" rows="4" placeholder="DTCP plots at Guduvanchery, 1200 sqft, 45 lakhs"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn" type="button" id="readMsg">Fill the form from it</button><span class="small soft">Read on your phone, not sent anywhere.</span></div><p class="small" id="found" role="status" style="font-weight:700;margin-top:6px"></p>
      </details>
      <div class="two">
        <div class="field"><label for="price">Price</label><input id="price" inputmode="text" autocomplete="off" placeholder="45 lakh" value="${q.price}"></div>
        <div class="field"><label for="unit">For</label><div class="sel"><select id="unit">${[["total", "whole plot"], ["sqft", "1 sq ft"], ["cent", "1 cent"], ["ground", "1 ground"], ["acre", "1 acre"], ["sqyd", "1 sq yard"], ["sqm", "1 sq m"]].map(([k, l]) => html`<option value="${k}" ${raw(q.unit === k ? "selected" : "")}>${l}</option>`)}</select></div></div>
        <div class="field"><label for="area">Plot size</label><input id="area" inputmode="decimal" autocomplete="off" placeholder="1200" value="${q.area}"></div>
        <div class="field"><label for="areaUnit">In</label><div class="sel"><select id="areaUnit">${Object.entries(AREA_NAME).map(([k, l]) => html`<option value="${k}" ${raw(q.areaUnit === k ? "selected" : "")}>${l}</option>`)}</select></div></div>
      </div>
      <p class="small soft" id="unitNote" aria-live="polite"></p>
      <div id="where"></div>
      <button class="btn go wide" id="check">Check this quote</button>
      <p class="small" id="formErr" role="alert"></p>
    </form>
    <div id="answer"></div>`.s;

  const sync = () => {
    const was = JSON.stringify([q.price, q.unit, q.area, q.areaUnit]);
    q.price = $("#price", el).value; q.unit = $("#unit", el).value; q.area = $("#area", el).value; q.areaUnit = $("#areaUnit", el).value;
    const typed = plotSize(q.area); if (typed?.unit && typed.unit !== q.areaUnit) { q.areaUnit = typed.unit; $("#areaUnit", el).value = typed.unit; }
    if (JSON.stringify([q.price, q.unit, q.area, q.areaUnit]) !== was) stale(el);
    const { ask, area, price } = asks();
    $("#unitNote", el).textContent = price && ask ? `${big(price)} for ${{ total: "the whole plot", sqft: "each sq ft", cent: "each cent", ground: "each ground", acre: "each acre", sqyd: "each sq yard", sqm: "each sq m" }[q.unit]}. That is ${rupee(ask)} a sq ft${area && q.areaUnit !== "sqft" ? `, on ${n0(area)} sq ft` : ""}.` : q.price && !price ? "That price isn't clear. Write it like 45 lakh, 1.2 crore or 4200." : "";
    save();
  };
  for (const id of ["price", "unit", "area", "areaUnit"]) $("#" + id, el).addEventListener("input", sync);
  sync();
  where(el);
  $("#readMsg", el).onclick = async () => {
    const text = $("#msg", el).value, m = parseMessage(text);
    q = fresh(); // nothing from the last plot may carry over
    if (m.price) { q.price = m.price >= 1e5 ? big(m.price).replace("₹", "") : n0(m.price); q.unit = m.unit; }
    if (m.area) { q.area = String(m.area); q.areaUnit = m.areaUnit; }
    if (m.place) { q.place = m.place; q.village = null; q.street = null; }
    save(); form(el, true);
    $(".paste", el).open = true; $("#msg", el).value = text;
    const need = [!m.price && "the price", !m.area && (m.unit === "total" || !m.price) && "the plot size", !m.place && "the place"].filter(Boolean);
    const got = [m.price && "price", m.area && "plot size", m.place && "place"].filter(Boolean);
    $("#found", el).textContent = got.length ? `Found the ${got.join(", ").replace(/, ([^,]*)$/, " and $1")}. Please check ${got.length > 1 ? "them" : "it"}.${need.length ? ` Still needed: ${need.join(", ").replace(/, ([^,]*)$/, " and $1")}.` : ""}${m.sizes ? ` Sizes run from ${n0(m.sizes[0])} to ${n0(m.sizes[1])} sq ft, so type yours.` : ""}` : "No price, size or place was clear in that message. Please type them in.";
  };
  $("#quoteForm", el).onsubmit = (e) => {
    e.preventDefault(); sync();
    const { price, ask } = asks(), err = $("#formErr", el);
    err.textContent = !price ? "Enter the price first, like 45 lakh or 4200." : ask && ask < 10 ? `${rupee(ask)} a sq ft is too low to be right. Check the price and the plot size.` : ask > 1e6 ? `${rupee(ask)} a sq ft is too high to be right. Check the price and the plot size.` : !ask ? "Enter the plot size, so the price can be worked out per sq ft." : !q.village && !(q.outside && elsewhere()) ? (q.outside ? "Enter the official rate from your state's site." : "Choose the village or town from the list.") : "";
    if (!err.textContent) answer(el);
  };
  const { ask } = asks();
  if (!quiet && ask >= 10 && (q.village || (q.outside && elsewhere()))) answer(el, true);
}

async function where(el) {
  const box = $("#where", el);
  if (q.outside) {
    box.innerHTML = html`<div class="two"><div class="field"><label for="other">Official rate there</label><input id="other" value="${q.other}" placeholder="2100"></div><div class="field"><label for="otherUnit">₹ for</label><div class="sel"><select id="otherUnit">${[["sqft", "1 sq ft"], ["sqm", "1 sq m"], ["sqyd", "1 sq yard"]].map(([k, l]) => html`<option value="${k}" ${raw(q.otherUnit === k ? "selected" : "")}>${l}</option>`)}</select></div></div></div><div>
      <p class="small soft" style="margin-top:6px">Look it up on your state's registration site. It is called the circle rate, ready reckoner rate, guidance value or jantri.</p></div>
      <button class="link" type="button" id="inTN">The plot is in Tamil Nadu</button>`.s;
    $("#other", box).oninput = (e) => { q.other = e.target.value; save(); stale(el); };
    $("#otherUnit", box).onchange = (e) => { q.otherUnit = e.target.value; save(); stale(el); };
    $("#inTN", box).onclick = () => { q.outside = false; save(); where(el); };
    return;
  }
  if (q.village) {
    const v = q.village;
    box.innerHTML = html`<div class="chosen"><div><b>${nameOf(v)}</b> <span class="soft">${v.name}</span><br><span class="small">${v.district} district, ${plural(v.streets, "street")} on record</span></div><button type="button" class="link" id="change">Change</button></div>
      <div class="field"><label for="street">Street or layout, if you know it</label><input id="street" autocomplete="off" value="${q.street ? q.street.label : ""}" placeholder="Gandhi Nagar 2nd street"></div><ul class="hits" id="streetHits"></ul>`.s;
    $("#change", box).onclick = () => { q.village = null; q.street = null; save(); stale(el); where(el); };
    const rows = (await streets(v.office)).villages[v.id];
    const keys = rows.map((r) => sound(r[0]));
    const inp = $("#street", box), hits = $("#streetHits", box);
    inp.oninput = () => {
      q.street = null; save(); stale(el);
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
    return;
  }
  box.innerHTML = html`<div class="field"><label for="place">Village or town in Tamil Nadu</label><input id="place" autocomplete="off" placeholder="Type it as it sounds" value="${q.place || ""}"></div><ul class="hits" id="placeHits"></ul><button class="link" type="button" id="outTN">The plot is in another state</button>`.s;
  $("#outTN", box).onclick = () => { q.outside = true; save(); where(el); };
  const inp = $("#place", box), hits = $("#placeHits", box);
  let list = null;
  const run = async () => {
    q.place = inp.value; save();
    if (inp.value.trim().length < 2) { hits.innerHTML = ""; return; }
    if (!list) {
      hits.innerHTML = `<li class="small" style="padding-block:10px">Loading village names...</li>`;
      try { list = await villages(); } catch { hits.innerHTML = `<li class="small" style="padding-block:10px">The village list did not load. Check your connection and type again.</li>`; return; }
    }
    const found = findVillages(list, inp.value);
    hits.innerHTML = (found.length ? html`${found.map((v) => html`<li><button type="button" data-v="${v.office}|${v.id}"><span><b>${nameOf(v)}</b> <span class="soft">${v.name}</span><br><span class="small soft">${v.district}, ${v.officeName} office</span></span><span class="small num">${plural(v.streets, "street")}</span></button></li>`)}` : html`<li class="small" style="padding-block:10px">No match yet. Try the revenue village name on the patta, or a nearby bigger village.</li>`).s;
  };
  inp.oninput = run;
  if (q.place) run();
  hits.onclick = (e) => {
    const b = e.target.closest("[data-v]"); if (!b) return;
    const v = list.find((x) => `${x.office}|${x.id}` === b.dataset.v);
    q.village = pick(v); q.street = null; save(); where(el);
  };
}

/* The levelling staff: official rate is ground level, the quote is a height. */
function staff({ ask, official, rates, label }) {
  const W = 340, H = 330, L = 66, B = 292, top = 18;
  const max = Math.max(ask, official, rates.length ? rates[Math.floor(rates.length * 0.98)] : 0) * 1.12;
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
    <text x="${W}" y="${B + 18}" text-anchor="end" font-size="13" font-weight="600" fill="#57508a">${rates.length ? `${n0(rates.length)} official street rates here, low to high` : "Type of evidence: official rate only"}</text>
    <line x1="${L}" x2="${W}" y1="${yo}" y2="${yo}" stroke="#261a63" stroke-width="3"/>
    <text x="${L + 6}" y="${yo + (close && yq <= yo ? 17 : -7)}" font-size="15" font-weight="800" fill="#261a63" paint-order="stroke" stroke="#dfeae0" stroke-width="5">${esc(label)} ${rupee(official)}</text>
    <line x1="42" x2="${W}" y1="${yq}" y2="${yq}" stroke="#f4b91a" stroke-width="7"/>
    <text x="${L + 6}" y="${yq + (close && yq > yo ? 22 : -10)}" font-size="17" font-weight="800" fill="#261a63" paint-order="stroke" stroke="#dfeae0" stroke-width="5">Your quote ${rupee(ask)}</text>
  </svg>`;
}

async function answer(el, quiet) {
  const box = $("#answer", el), { ask, area } = asks();
  let rates = [], official, label;
  if (q.outside) { official = elsewhere(); label = "Official rate"; }
  else {
    try {
      const rows = (await streets(q.village.office)).villages[q.village.id];
      rates = rows.filter((r) => r[2] === "R" || r[2] === "L").map((r) => r[1]).sort((a, b) => a - b);
      if (!rates.length) rates = rows.map((r) => r[1]).sort((a, b) => a - b);
    } catch { box.innerHTML = `<p class="pad" role="alert">The street rates did not load. Check your connection and try again.</p>`; return; }
    official = q.street ? q.street.rate : q.village.median || rates[rates.length >> 1];
    label = q.street ? "This street" : "Typical street";
  }
  const v = verdict(ask, official), pos = rank(rates, ask), total = ask * area;
  const f = area ? fees(total, official * area) : null;
  const where = q.outside ? "there" : `in ${nameOf(q.village)}`;
  const head = v.code === "below" ? "This is below the official rate. Ask why before anything else."
    : v.code === "at" ? "This is about the official rate."
    : `This quote is ${times(v.ratio)} times the official rate.`;
  const sense = v.code === "below" ? "You would still pay duty on the higher official value. A price this low can point to a dispute, a wrong land type or a plot that can't be registered."
    : v.code === "at" ? `Sellers in Tamil Nadu usually ask far more than this, so check why it is low.`
    : q.outside ? "The gap alone doesn't make it unfair. Official rates often lag behind the market."
    : v.asked === "low" ? `That is at the low end of what sellers ask. In ${ASKED.places} places we could compare, half asked between ${ASKED.low} and ${ASKED.high} times.`
    : v.asked === "high" ? `That is higher than most asking prices. In ${ASKED.places} places we could compare, half asked between ${ASKED.low} and ${ASKED.high} times.`
    : `That is a common gap for an asking price. In ${ASKED.places} places we could compare, half asked between ${ASKED.low} and ${ASKED.high} times.`;
  const moved = q.street && q.street.y17 ? Math.round((q.street.rate / q.street.y17 - 1) * 100) : null;
  box.innerHTML = html`
    <section class="pad stack" id="result" tabindex="-1" style="margin-top:14px;border-top:1.5px solid var(--ink)">
      <h2 style="font-size:31px">${head}</h2>
      <p>${sense}</p>
      ${raw(staff({ ask, official, rates, label }))}
      ${rates.length > 1 ? html`<p><b class="num">${n0(pos.below)} of ${n0(pos.of)}</b> streets ${where} have an official rate below your quote.</p>` : ""}
      ${!q.outside && !q.street && rates.length > 3 ? html`<p class="note">Rates here run from ${rupee(rates[Math.floor(rates.length * 0.1)])} to ${rupee(rates[Math.floor(rates.length * 0.9)])} a sq ft from street to street. Add the street name above for the exact one.</p>` : ""}
      ${q.street ? html`<p class="small soft">${q.street.label}: ${KIND[q.street.kind].toLowerCase()}${q.street.from ? `, in force from ${day(q.street.from)}` : ", 2024 register"}${moved != null ? `. It was ${rupee(q.street.y17)} in 2017, so it has ${moved >= 0 ? "risen" : "fallen"} ${Math.abs(moved)}%` : ""}.</p>` : ""}
    </section>
    <section class="pad stack">
      <div class="unknown stack"><h2>Nobody can show you the fair price yet</h2>
        <p>There are no recent registered sales in this app, for this village or any other. Asking prices are not sale prices, so this check stops at the gap.</p>
        <p><b>What would settle it:</b> two sale deeds from the last year, for plots on the same road. The broker can get the numbers, and you can check them on the registration site.</p></div>
      ${f ? html`<h3>What you would pay on top</h3>
        ${q.outside ? html`<p>Stamp duty and registration fees differ by state. They are charged on the higher of your price and the official value, which here is ${big(f.on)}.</p>` : html`<dl class="figures"><div><dt>Stamp duty, 7%</dt><dd>${big(f.stamp)}</dd></div><div><dt>Registration, 4%</dt><dd>${big(f.registration)}</dd></div></dl>
        <p>Together ${big(f.total)}, charged on ${f.onOfficial ? "the official value because it is higher than the price" : "the price, because it is higher than the official value"}. All in, ${big(total + f.total)}. A woman buying a plot worth up to ₹10 lakh pays 3% registration instead of 4%.</p>`}` : ""}
    </section>
    <section class="pad stack">
      <h2>Put it on the table</h2>
      <p>Lay the phone flat between you. The broker reads each question from their side${q.outside ? "" : ", in Tamil"}, and you see what a good answer looks like from yours.</p>
      <button class="btn go wide" id="table">${icon("table")} Start with question 1</button>
      <button class="btn wide" id="keep">Save this quote</button>
      <p class="small soft" id="kept" role="status"></p>
    </section>`.s;
  $("#table", box).onclick = () => openTable({ ask, official, ratio: v.ratio, code: v.code, street: q.street, village: q.outside ? null : q.village, outside: q.outside });
  $("#keep", box).onclick = () => {
    const all = store.get("quotes", []);
    all.unshift({ at: new Date().toISOString(), ask, official, area, ratio: v.ratio, place: q.outside ? "Another state" : nameOf(q.village), street: q.street?.label || "", q: { ...q } });
    const ok = store.set("quotes", all.slice(0, 30));
    $("#kept", box).textContent = ok ? "Saved on this phone. Find it under Saved." : "Kept until you close this page. This browser is not letting the app store it.";
  };
  if (!quiet) { $("#result", box).focus({ preventScroll: true }); $("#result", box).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
}
export const loadQuote = (saved) => { q = { ...fresh(), ...saved }; save(); };

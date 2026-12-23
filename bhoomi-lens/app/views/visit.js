import { $, html, raw, n0, big, rupee, km, day } from "../lib/util.js";
import { next, load, store } from "../lib/data.js";
import { icon } from "./parts.js";
import { decide, getBrief } from "../lib/decide.js";
import { spots, mapsAt } from "../lib/spots.js";
import { money } from "../lib/quote.js";
import { t as T, lang } from "../lib/lang.js";
import { flag } from "./next.js";

/* What each state calls the paper that says who owns the land. */
const PAPER = { "Tamil Nadu": "patta and chitta", Maharashtra: "7/12 extract", Gujarat: "7/12 and 8A", Karnataka: "RTC, also called pahani", Telangana: "pahani and pattadar passbook", "Andhra Pradesh": "1-B and adangal", "Uttar Pradesh": "khatauni", Uttarakhand: "khatauni", Bihar: "jamabandi and latest rent receipt", Jharkhand: "khatian", Rajasthan: "jamabandi", Haryana: "jamabandi", Punjab: "jamabandi, also called fard", "Himachal Pradesh": "jamabandi", "Madhya Pradesh": "khasra and B-1", Chhattisgarh: "khasra and B-1", "West Bengal": "khatian, also called parcha", Odisha: "record of rights", Kerala: "thandaper and possession certificate", Assam: "jamabandi" };

export function planFor(p, x, d, brief, near) {
  const use = brief.use || "home", s = spots(p, x && x.grid), fresh = s.filter((o) => o.kind === "fresh"), old = s.find((o) => o.kind === "old"), paper = PAPER[p.s] || "land record", hope = near.find((o) => ["paper", "stuck", "dropped"].includes(o.q.s)), going = near.find((o) => ["build", "part"].includes(o.q.s));
  return [
    { id: "before", h: "Before you leave", li: [
      `Ask the seller to send the survey number, the ${paper}, and the layout approval number. No papers, no trip.`,
      "Check the approval number and the RERA number on the government's own sites, not on a photo of them.",
      d.top ? `Write down your limit: ${rupee(d.top)} a sq ft${p.s === "Tamil Nadu" ? ` (${big(d.top * 435.6)} a cent)` : ""}. Carry no cash and no cheque.` : "Decide the most you will pay before you go. Carry no cash and no cheque.",
    ] },
    { id: "walk", h: "Walk these spots", spots: s, li: [
      fresh.length ? "In the newest streets, marked yellow, photograph ten houses. Count how many have curtains, water tanks and a parked bike. Empty shells mean plots built to sell." : "Find the newest streets and count how many houses are lived in.",
      old ? "At the old centre, look at what a finished street here is like: shops, drains, water, buses." : "Look for a street finished ten years ago, and see what it is like now.",
      d.checks.find((c) => c.id === "land").ok === false || p.k.risk.length ? `Look at the lowest ground. Our record says: ${p.k.risk[0]}. Ask where the water stood in the last heavy rain.` : "Look at the lowest ground, and ask where water stood in the last heavy rain.",
    ] },
    { id: "ask", h: "Ask three people, not the broker", li: [
      use === "shop" ? "A shopkeeper: what did rent cost two years ago, and what is it now? Who are your customers?" : "A shopkeeper: who moved here in the last two years, and what work do they do?",
      hope ? `Someone who has lived here ten years: when was work last seen on ${hope.q.n}? Our record says ${hope.q.s === "dropped" ? "it was dropped" : hope.q.s === "stuck" ? "it is stuck" : "nothing is built"}.` : going ? `Someone who has lived here ten years: is work on ${going.q.n} moving, and what has it changed?` : "Someone who has lived here ten years: what brought people here? If the answer is only \"a project is coming\", be careful.",
      "A family in a new house: what did you pay a sq ft, and what do you wish you had known?",
    ] },
    { id: "dark", h: "Come back at 9 at night", li: ["Count lit windows, open shops and buses. A place people live in is not dark.", "Check phone signal, street lights and the last stretch of road."] },
    { id: "money", h: "Before any money", li: [
      "Two sale deeds registered this year on the same road. They are the only proof of price.",
      "An encumbrance certificate for 30 years, read by your own lawyer.",
      "A survey stone at every corner, measured with you there.",
    ] },
  ];
}

export const pins = (p, sp) => html`<figure class="pins"><img src="${p.img.b}" alt="${p.n} from space, ${day(p.img.db)}, with places to walk marked" width="640" height="640">${sp.map((s, k) => raw(`<b class="${s.kind}" style="left:${(s.fx * 100).toFixed(1)}%;top:${(s.fy * 100).toFixed(1)}%">${k + 1}</b>`))}</figure>`;

export async function visitView(el, id) {
  const D = await next("places"), p = D.places.find((q) => q.id === id);
  if (!p) { el.innerHTML = `<div class="pad stack" style="padding-top:34px"><h1>That place is not in the list</h1><a class="btn go" href="#next">Back to all places</a></div>`; return; }
  const [x, projects] = await Promise.all([load(`data/next/p/${p.id}.json`).catch(() => null), next("projects").catch(() => [])]);
  const near = projects.map((q) => ({ q, d: Math.min(...q.line.map((c) => km([p.x, p.y], c)), 9999) })).filter((o) => o.d <= 15).sort((a, b) => a.d - b.d);
  const brief = getBrief() || { use: "home", plot: 1200 }, d = decide(p, brief), plan = planFor(p, x, d, brief, near), sp = plan[1].spots;
  const key = "visit." + p.id, mine = () => ({ done: [], heard: [], ...store.get(key, {}) }), total = plan.reduce((n, g) => n + g.li.length, 0);
  let i = 0;
  el.innerHTML = html`<div class="bar"><a class="back" href="#place-${p.id}" aria-label="Back to ${p.n}">${icon("back")}</a><span class="brand">${p.n}</span>${flag(d.v)}</div>
    <div class="pad"><h1>A day in ${p.n}</h1><p class="lead" style="margin-top:10px">Tick as you go. Ticks and prices stay on this phone, and this page opens without signal once you have seen it.</p>${lang() !== "en" ? html`<p class="small soft">${T("deeper")}</p>` : ""}
      <p class="prog" id="prog" role="status"></p></div>
    ${plan.map((g) => html`<section class="pad"><h2>${g.h}</h2>
      ${g.spots && sp.length ? html`${pins(p, sp)}
        <ul class="spots">${sp.map((s, k) => html`<li><a class="go2" href="${mapsAt(s)}" target="_blank" rel="noopener noreferrer"><span><b>${k + 1}. ${s.kind === "fresh" ? "Newest building" : "The old centre"}</b>${s.kind === "fresh" ? "Roofs that appeared between 2020 and 2023." : "Built up before 2016."} Open in Google Maps.</span>${icon("out")}</a></li>`)}</ul>` : ""}
      <ul class="checks">${g.li.map((c) => { const k = i++; return html`<li><input type="checkbox" id="v${k}" data-k="${k}"><label for="v${k}">${c}</label></li>`; })}</ul>
      ${g.id === "ask" ? html`<div class="heard"><h3>Prices you hear</h3><p class="small soft">Type each one as you hear it, like 1800 or 45 lakh for 1200. Three from different people tell you more than any website.</p><form id="hear" class="newrow"><label class="vh" for="px">Price a sq ft</label><input id="px" inputmode="text" autocomplete="off" placeholder="1800 a sq ft"><button class="btn go">Add</button></form><p class="small bad" id="hearErr" role="alert"></p><div id="heardList"></div></div>` : ""}</section>`)}
    <section class="pad stack"><h2>Afterwards</h2><p>Put what you found beside the record, and show it to someone who will tell you no.</p><a class="btn go wide" href="#report-${p.id}">Make the report</a></section>`.s;
  const paint = () => {
    const m = mine(); $("#prog", el).textContent = `${m.done.length} of ${total} done`;
    for (const c of el.querySelectorAll("[data-k]")) c.checked = m.done.includes(+c.dataset.k);
    const h = m.heard.map((o) => o.r).sort((a, b) => a - b), mid = h.length ? h[h.length >> 1] : 0, off = p.k.rate && p.k.rate[0];
    $("#heardList", el).innerHTML = h.length ? html`<ul class="hearing">${m.heard.map((o, k) => html`<li><b class="num">${rupee(o.r)}</b><span class="small soft">a sq ft, ${day(o.at)}</span><button class="link" data-gone="${k}" aria-label="Remove ${rupee(o.r)}">Remove</button></li>`)}</ul>
      <p><b>${h.length < 3 ? `${3 - h.length} more to go. ` : `The middle one is ${rupee(mid)} a sq ft. `}</b>${d.top ? (mid <= d.top ? `That is inside your limit of ${rupee(d.top)}.` : `That is above your limit of ${rupee(d.top)}. It would buy about ${n0(Math.round((d.top * (brief.plot || 1200)) / mid / 10) * 10)} sq ft.`) : ""}${off ? ` It is ${Math.round((mid / off) * 10) / 10} times the typical official rate.` : ""}</p><p class="small soft">These are what people told you, not registered sales.</p>`.s : "";
  };
  el.addEventListener("change", (e) => { const c = e.target.closest("[data-k]"); if (!c) return; const m = mine(), k = +c.dataset.k; m.done = c.checked ? [...new Set([...m.done, k])] : m.done.filter((v) => v !== k); m.of = total; store.set(key, m); paint(); });
  $("#hear", el).onsubmit = (e) => {
    e.preventDefault(); const text = $("#px", el).value, two = text.match(/^(.+?)\s+(?:for|\/)\s+(\d[\d,]*)/i), r = two && +two[2].replace(/,/g, "") >= 100 ? money(two[1]) / +two[2].replace(/,/g, "") : money(text);
    if (!r || r < 20 || r > 200000) { $("#hearErr", el).textContent = r > 200000 ? "Add the plot size too, like 45 lakh for 1200." : "Type a price a sq ft, like 1800."; return; }
    $("#hearErr", el).textContent = ""; $("#px", el).value = ""; const m = mine(); m.heard = [...m.heard, { r: Math.round(r), at: new Date().toISOString().slice(0, 10) }].slice(-9); store.set(key, m); paint();
  };
  $("#heardList", el).onclick = (e) => { const b = e.target.closest("[data-gone]"); if (!b) return; const m = mine(); m.heard.splice(+b.dataset.gone, 1); store.set(key, m); paint(); };
  paint();
}

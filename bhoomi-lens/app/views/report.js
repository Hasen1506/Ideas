import { $, html, raw, big, rupee, km, day } from "../lib/util.js";
import { next, load, store } from "../lib/data.js";
import { icon, tag } from "./parts.js";
import { decide, getBrief, DUTY, USE } from "../lib/decide.js";
import { words, send, whatsapp, copy, picture } from "../lib/share.js";
import { flag, whereabouts, limitText } from "./next.js";
import { planFor, pins } from "./visit.js";
import { caseOf } from "../lib/case.js";
import { yearChart } from "./place.js";

/* Two printed pages about one place, for a spouse, a parent or a lawyer. */
export async function reportView(el, id) {
  const D = await next("places"), p = D.places.find((q) => q.id === id);
  if (!p) { el.innerHTML = `<div class="pad stack" style="padding-top:34px"><h1>That place is not in the list</h1><a class="btn go" href="#next">Back to all places</a></div>`; return; }
  const [x, projects] = await Promise.all([load(`data/next/p/${p.id}.json`).catch(() => null), next("projects").catch(() => [])]);
  const near = projects.map((q) => ({ q, d: Math.min(...q.line.map((c) => km([p.x, p.y], c)), 9999) })).filter((o) => o.d <= 15).sort((a, b) => a.d - b.d);
  const brief = { use: "home", plot: 1200, ...(getBrief() || {}) }, d = decide(p, brief), cs = x && x.case ? caseOf(p, x, near, D.years) : null, plan = planFor(p, x, d, brief, near);
  const visit = store.get("visit." + p.id, {}), heard = (visit.heard || []).map((h) => h.r).sort((a, b) => a - b), where = `${whereabouts(p)}${whereabouts(p).endsWith(p.s) ? "" : `, ${p.s}`}`;
  const text = words(p, d, brief, where), duty = DUTY[p.s], plot = brief.plot || 1200, pay = d.top ? d.top * plot : 0;
  el.innerHTML = html`<div class="bar noprint"><a class="back" href="#place-${p.id}" aria-label="Back to ${p.n}">${icon("back")}</a><span class="brand">Report</span></div>
    <div class="pad stack noprint" style="padding-bottom:20px"><h1>Send ${p.n} to someone</h1><p class="lead">Two pages: the answer, the reasons on both sides, the money and what to check.</p>
      <button class="btn go wide" id="pic">Send as a picture</button><div class="acts two2"><a class="btn" id="wa" href="${whatsapp(text)}" target="_blank" rel="noopener noreferrer">WhatsApp text</a><button class="btn" id="pdf">Print or PDF</button></div>
      <p class="small soft" id="sent" role="status">Nothing leaves your phone until you send it.</p><div id="shot"></div></div>
    <article class="report">
      <header><p class="small"><b>Bhoomi Lens</b> place report, ${day(new Date().toISOString().slice(0, 10))}</p><h2>${p.n}${p.l ? html` <span class="local">${p.l}</span>` : ""}</h2><p>${where}</p></header>
      <div class="rv">${flag(d.v, true)}<p>${{ go: "Worth a day of your time. This is not advice to buy.", wait: "Something has to change first.", skip: "Spend the day somewhere else." }[d.v]}</p></div>
      <p class="small soft">${brief.budget ? `Judged for ${big(brief.budget)} in all, to ${USE[brief.use].toLowerCase()}.` : `Judged for someone who wants to ${USE[brief.use].toLowerCase()}, with no budget given.`}</p>
      <div class="rp"><figure><img src="${p.img.a}" alt="${p.n} from space" width="640" height="640"><figcaption>${day(p.img.da)}</figcaption></figure><figure><img src="${p.img.b}" alt="${p.n} from space" width="640" height="640"><figcaption>${day(p.img.db)}</figcaption></figure></div>
      <h3>What we checked</h3><table class="rt"><tbody>${d.checks.map((c) => html`<tr><th scope="row">${c.ok === false ? (c.stop ? "Stop" : "Failed") : c.ok ? "Passed" : "Not known"}</th><td>${c.text}</td></tr>`)}</tbody></table>
      <h3>The strongest case against</h3><p>${cs ? cs.against : p.no}</p>
      ${d.bad.length ? html`<h3>What would change our answer</h3><ul class="dots">${d.bad.map((c) => html`<li>${c.fix}</li>`)}</ul>` : ""}
      <h3>Acres under roofs, inside a 6 km square</h3><div class="rc">${raw(yearChart(p.b, D.years))}</div>
      ${pay ? html`<h3>The money</h3><table class="rt"><tbody><tr><th scope="row">In hand</th><td>${big(brief.budget)}</td></tr>${duty ? html`<tr><th scope="row">Duty and fee</th><td>${big(brief.budget - pay)}, which is ${Math.round(duty * 100)}% of the price in ${p.s}</td></tr>` : ""}<tr><th scope="row">For the plot</th><td>${duty ? big(pay) : `${big(pay)}, less stamp duty and registration, which differ by state`}</td></tr><tr><th scope="row">Limit</th><td>${limitText(d.top, p.s, plot)}</td></tr>${p.k.rate ? html`<tr><th scope="row">Official rate</th><td>${rupee(p.k.rate[0])} a sq ft on a typical street in ${p.k.rate[1]}, 2024 register</td></tr>` : ""}${heard.length ? html`<tr><th scope="row">Heard on site</th><td>${heard.map((h) => rupee(h)).join(", ")} a sq ft, told by people there</td></tr>` : ""}</tbody></table>` : ""}
      ${near.length ? html`<h3>Big projects within 15 km</h3><ul class="rl">${near.slice(0, 4).map((o) => html`<li>${tag(o.q.s)} ${o.q.n}, ${o.d < 1 ? "here" : `${Math.round(o.d)} km`}, as of ${day(o.q.asof)}</li>`)}</ul>` : ""}
      <h3>To check on the ground</h3>${plan[1].spots.length ? html`<div class="rc">${pins(p, plan[1].spots)}</div><p class="small">${plan[1].spots.map((s, k) => `${k + 1}: ${s.kind === "fresh" ? "newest building" : "old centre"}, ${s.y}, ${s.x}`).join(". ")}.</p>` : ""}<ul class="dots">${[plan[1].li[0], plan[2].li[1], plan[3].li[0], ...plan[4].li].map((l) => html`<li>${l}</li>`)}</ul>
      <h3>What this report does not know</h3><p>Who owns any plot, court cases, land type, or what plots have really sold for. It does not replace a lawyer. Nobody can promise you a gain.</p>
      <p class="small soft">Roofs: Google Open Buildings, 2016 to 2023. Photos: Copernicus Sentinel-2. Land: ESA WorldCover 2021 and JRC water 1984 to 2021. Projects: public pages, read Oct 2026. Roads and names: OpenStreetMap contributors, Dec 2026. The rules were tested on 2020: where they said go, 86 in 100 places kept building fast, and where they said skip, 46.</p>
    </article>`.s;
  const note = (s) => { $("#sent", el).textContent = s; };
  $("#pdf", el).onclick = () => { try { print(); } catch { note("This screen can't print. Use the picture instead."); } };
  $("#wa", el).onclick = async (e) => { if (navigator.share) { e.preventDefault(); if (await send(text) === "no") open(whatsapp(text), "_blank", "noopener"); } else copy(text).then((ok) => ok && note("The words are copied too, in case WhatsApp doesn't open.")); };
  $("#pic", el).onclick = async () => {
    note("Drawing the picture...");
    try {
      const im = [...el.querySelectorAll(".rp img")].map((i) => i.src), f = await picture(p, d, brief.use, where, im), how = await send(text, f);
      const u = URL.createObjectURL(f);
      $("#shot", el).innerHTML = html`<img src="${u}" alt="Picture of the report for ${p.n}" style="width:100%;border:1.5px solid var(--ink)"><a class="btn wide" download="${p.id}.png" href="${u}" style="margin-top:10px">Save the picture</a>`.s;
      note(how === "sent" ? "Sent." : "Press and hold the picture to share or save it.");
    } catch (e) { console.error(e); note("The picture could not be drawn. Try the text instead."); }
  };

}

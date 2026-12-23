import { $, html, rupee, big, times, day, n0, km, plural } from "../lib/util.js";
import { store, next } from "../lib/data.js";
import { loadQuote } from "./quote.js";
import { icon, source } from "./parts.js";
import { added3, flag, whereabouts, isFull } from "./next.js";
import { decide, getBrief, byFit, whyFirst, VERDICT } from "../lib/decide.js";
import { lastLook, newsFor, verdictMoved } from "../lib/watch.js";

const nearTo = (p, projects) => projects.map((q) => ({ q, d: Math.min(...q.line.map((c) => km([p.x, p.y], c)), 9999) })).filter((o) => o.d <= 15).sort((a, b) => a.d - b.d);
/* The two or three facts a comparison turns on, each as short text per place. */
const FACTS = [
  ["Answer", (p, d) => VERDICT[d.v]], ["New roofs, 2020 to 2023", (p) => `${n0(added3(p))} acres`], ["Places like it that kept building fast", (p) => `${Math.round(p.p * 100)} in 100`],
  ["Since 2023, from photos", (p) => ({ stronger: "More than most", middle: "Middling", weaker: "Less than most" }[p.k.since?.[0]] || "Not known")],
  ["What is being built", (p) => (p.k.sz >= 300 ? "Large sheds" : p.k.sz >= 170 ? "Sheds and houses" : "Houses")], ["Open land left", (p) => `${p.k.op}%`],
  ["Price we hold", (p) => (p.k.ask ? `Asking ${rupee(p.k.ask[0])} a sq ft` : p.k.rate ? `Official ${rupee(p.k.rate[0])}` : "None")],
  ["Land worries", (p) => { const w = [...p.k.risk, ...(p.k.fl >= 10 ? [`River flood model covers ${p.k.fl}%`] : []), ...p.k.ck]; return w.length ? w.slice(0, 2).join(". ").replace(/ of the square/g, "") : "None on record"; }], ["Big projects near", (p) => (p.k.pr[0] + p.k.pr[1] ? `${p.k.pr[0]} moving, ${p.k.pr[1]} not${p.k.pr[4] ? ", one partly stalled" : ""}` : "None")],
  ["Something on record behind it", (p) => (p.k.cz ? "Yes" : "No")], ["Nearest railway station", (p) => (p.k.near && p.k.near[0] != null ? `${p.k.near[0]} km` : "Not mapped")], ["Nearest hospital", (p) => (p.k.near && p.k.near[1] != null ? `${p.k.near[1]} km` : "Not mapped")],
];

export async function savedView(el) {
  const ids = store.get("places", []), quotes = store.get("quotes", []), brief = getBrief() || { use: "home", plot: 1200 };
  const [D, T, projects, news] = ids.length ? await Promise.all([next("places"), next("towns").catch(() => ({ places: [] })), next("projects").catch(() => []), next("news").catch(() => ({ items: [], gen: "" }))]) : [{ places: [] }, { places: [] }, [], { items: [] }];
  const all = [...D.places, ...T.places], places = ids.map((id) => all.find((p) => p.id === id)).filter(Boolean), gone = ids.length - places.length;
  const judged = places.filter((p) => p.k).map((p) => ({ p, d: decide(p, brief) })), since = ids.length ? lastLook() : null;
  const rows = judged.map((o) => { const was = verdictMoved(o.p.id, o.d.v), v = store.get("visit." + o.p.id, {}); return { ...o, was, news: since ? newsFor(o.p, projects, news, nearTo, since) : [], done: (v.done || []).length, of: v.of }; });
  /* The same headline about a road both places share is one piece of news. */
  const told = {}; for (const r of rows) { r.also = []; r.news = r.news.filter((n) => { if (told[n.h]) { if (!r.also.includes(told[n.h])) r.also.push(told[n.h]); return false; } told[n.h] = r.p.n; return true; }); }
  const fresh = rows.reduce((n, r) => n + r.news.length + (r.was ? 1 : 0), 0);
  let pair = judged.slice().sort(byFit).slice(0, 2).map((o) => o.p.id);
  el.innerHTML = html`
    <div class="pad" style="padding-top:26px"><h1>Saved</h1>
      ${places.length ? html`<p class="lead" style="margin-top:10px">${since ? (fresh ? `${plural(fresh, "thing")} new since you last looked on ${day(since)}.` : `Nothing new on record since you last looked on ${day(since)}.`) : "Next time you open this, it starts with what changed."}</p><p class="small soft">Headlines were last read on ${day(news.gen)}, and the records on ${day(D.made)}. Kept on this phone only.</p>` : html`<p class="lead soft" style="margin-top:12px">${quotes.length ? "Kept on this phone only." : "Save a place or a quote and it waits here, on this phone only."}</p>`}</div>
    ${places.length ? html`<ul class="kept pad">${rows.map((r) => html`<li><a class="go2" href="#place-${r.p.id}"><span><b>${r.p.n}</b>${flag(r.d.v)} <span class="small soft">${whereabouts(r.p)}</span></span>${icon("back")}</a>
        ${r.was ? html`<p class="note small">Our answer moved from ${VERDICT[r.was].toLowerCase()} to ${VERDICT[r.d.v].toLowerCase()}. ${(r.d.worst || r.d.best).text}</p>` : ""}
        ${since && !r.was ? html`<p class="small">Our answer hasn't changed. ${r.news.length ? "None of this moves a check by itself." : ""}</p>` : ""}
        ${r.news.length ? html`<ul class="news">${r.news.map((n) => html`<li><time>${day(n.d)}</time><span>${n.h} ${source(n.u, n.sure ? "source" : "headline, not checked by us")}</span></li>`)}</ul>` : ""}
        ${r.also.length ? html`<p class="small soft">It shares the news listed under ${r.also.join(" and ")}.</p>` : ""}
        <div class="acts"><a class="btn" href="#visit-${r.p.id}">${r.done ? `Visit: ${r.done} of ${r.of} done` : "Plan visit"}</a><a class="btn" href="#report-${r.p.id}">Send</a><button class="btn" data-drop="${r.p.id}" aria-label="Remove ${r.p.n}">Remove</button></div></li>`)}
      ${places.filter((p) => !p.k).map((p) => html`<li><a class="go2" href="#place-${p.id}"><span><b>${p.n}</b><span class="small soft">${isFull(p) ? "Already built up" : `${n0(Math.max(0, added3(p)))} acres of new roof since 2020`}, not one of our hotspots</span></span>${icon("back")}</a><div class="acts"><button class="btn" data-drop="${p.id}">Remove</button></div></li>`)}</ul>` : ""}
    ${judged.length > 1 ? html`<section class="pad" id="cmp" style="border-top:1.5px solid var(--ink)"></section>` : judged.length === 1 ? html`<p class="pad small soft">Save a second place to compare them on what differs.</p>` : ""}
    ${gone ? html`<p class="pad small" style="padding-top:14px">${gone === 1 ? "One saved place is" : `${gone} saved places are`} no longer on our list. <button class="link" id="tidy">Clear ${gone === 1 ? "it" : "them"}</button></p>` : ""}
    ${quotes.length ? html`<section class="pad" style="border-top:1.5px solid var(--ink)"><h2>Quotes</h2><ul class="quotes">${quotes.map((q, i) => html`<li><button data-open="${i}"><b>${q.street ? q.street + ", " : ""}${q.place}</b><br><span class="num">${q.ask ? `${rupee(q.ask)} a sq ft` : "Price a sq ft not worked out"}${q.ratio ? `, ${times(q.ratio)} times official` : ""}${q.ask && q.area ? `, ${big(q.ask * q.area)}` : ""}</span><br><span class="small soft">Checked ${day(String(q.at).slice(0, 10))}</span></button><button class="link" data-del="${i}" aria-label="Remove the quote for ${q.place}">Remove</button></li>`)}</ul></section>` : ""}
    ${!places.length && !quotes.length ? html`<div class="pad row" style="padding-block:22px"><a class="btn go" href="#next">Find a place</a><a class="btn" href="#quote">Check a quote</a></div>` : ""}`.s;

  const cmp = $("#cmp", el);
  const drawCmp = () => {
    const two = pair.map((id) => judged.find((o) => o.p.id === id)), rowsF = FACTS.map(([h, f]) => [h, ...two.map((o) => f(o.p, o.d))]), diff = rowsF.filter((r) => r[1] !== r[2]), same = rowsF.filter((r) => r[1] === r[2]);
    const [a, b] = two.slice().sort(byFit);
    const only = b.d.bad.find((c) => !a.d.bad.some((k) => k.id === c.id));
    cmp.innerHTML = html`<h2>${a.d.v === "skip" ? "Neither is worth the trip" : /same on everything/.test(whyFirst(a, b)) ? "They are level" : `Visit ${a.p.n} first`}</h2>
      <p style="margin-top:8px">${a.d.v === "skip" ? `Both fail a serious check. ${a.p.n}: ${a.d.worst.text}` : only ? `${b.p.n} has a doubt that ${a.p.n} doesn't: ${only.text.charAt(0).toLowerCase() + only.text.slice(1)}` : whyFirst(a, b).replace(/ is first/g, " comes first")}</p>
      <div class="vs" role="table" aria-label="What differs"><div role="row"><span role="columnheader"></span>${two.map((o, i) => html`<span role="columnheader">${judged.length > 2 ? html`<label class="vh" for="w${i}">Place ${i + 1}</label><select id="w${i}" data-w="${i}">${judged.map((j) => html`<option value="${j.p.id}">${j.p.n}</option>`)}</select>` : html`<b>${o.p.n}</b>`}</span>`)}</div>
        ${diff.map((r) => html`<div role="row"><span role="rowheader">${r[0]}</span><span role="cell">${r[1]}</span><span role="cell">${r[2]}</span></div>`)}</div>
      ${same.length ? html`<p class="small soft" style="margin-top:12px">Same for both: ${same.map((r) => `${r[0].charAt(0).toLowerCase() + r[0].slice(1)} (${r[1].charAt(0).toLowerCase() + r[1].slice(1)})`).join(", ")}.</p>` : ""}`.s;
    cmp.querySelectorAll("[data-w]").forEach((s, i) => { s.value = pair[i]; s.onchange = () => { const o = pair[1 - i]; pair[i] = s.value; if (o === s.value) pair[1 - i] = judged.find((j) => j.p.id !== s.value).p.id; drawCmp(); }; });
  };
  if (cmp) drawCmp();
  el.onclick = (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.id === "tidy") store.set("places", places.map((p) => p.id));
    else if (t.dataset.drop) store.set("places", ids.filter((x) => x !== t.dataset.drop));
    else if (t.dataset.del) store.set("quotes", quotes.filter((_, i) => i !== +t.dataset.del));
    else if (t.dataset.open) { loadQuote(quotes[+t.dataset.open].q); location.hash = "#quote"; return; }
    else return;
    savedView(el);
  };
}

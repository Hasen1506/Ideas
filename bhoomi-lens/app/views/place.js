import { $, html, raw, day, n0, plural, rupee, km } from "../lib/util.js";
import { next, load, store } from "../lib/data.js";
import { wipe, bindWipes, tag, source, icon, CREDIT } from "./parts.js";
import { whereabouts, placeRow, added3, flag, stretch, isFull, langBar, onLang } from "./next.js";
import { caseOf, FOUR, ODDS4, FAST } from "../lib/case.js";
import { decide, proOf, conOf, floodText, getBrief, setBrief } from "../lib/decide.js";
import { t as T, say, lang } from "../lib/lang.js";

/* Year each 50 m patch first filled with roofs, drawn over the photograph. */
function arrivals(canvas, grid) {
  const n = grid.n, c = canvas.getContext("2d");
  canvas.width = canvas.height = n;
  const im = c.createImageData(n, n);
  const COL = { 0: [38, 26, 99, 150], 1: [246, 160, 150, 235], 2: [228, 72, 98, 240], 3: [255, 214, 64, 255] };
  for (let i = 0; i < n * n; i++) {
    const v = grid.s.charCodeAt(i) - 48; // 0 none, 1 by 2016, 2 by 2018, 3 by 2020, 4 by 2023
    if (v > 0) { const k = COL[v - 1]; im.data.set(k, i * 4); }
  }
  c.putImageData(im, 0, 0);
}

export function yearChart(b, years) {
  const W = 340, H = 168, L = 4, B = 140, max = Math.max(...b) * 1.08, w = (W - L) / b.length;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Acres of roof by year: ${years.map((y, i) => `${y}, ${n0(b[i])}`).join("; ")}" style="width:100%;font-family:inherit">
  ${b.map((v, i) => { const h = (v / max) * (B - 22), h0 = (Math.min(b[0], v) / max) * (B - 22), x = L + i * w; return `<rect x="${x}" y="${B - h0}" width="${w - 5}" height="${h0}" fill="#261a63"/><rect x="${x}" y="${B - h}" width="${w - 5}" height="${Math.max(0, h - h0)}" fill="#c81e4a"/><text x="${x + (w - 5) / 2}" y="${B - h - 6}" font-size="13" font-weight="700" text-anchor="middle" fill="#261a63">${n0(v)}</text><text x="${x + (w - 5) / 2}" y="${B + 18}" font-size="13" font-weight="600" text-anchor="middle" fill="#57508a">${String(years[i])}</text>`; }).join("")}
  <line x1="${L}" x2="${W - 5}" y1="${B}" y2="${B}" stroke="#261a63" stroke-width="2"/></svg>`;
}

/* What the state's RERA register says, and how close to this place it gets. */
function register(p, x, R) {
  if (!R) return "";
  const s = R.states[p.s], d = R.districts[p.d];
  const own = x && x.rera ? html`<p>Within 5 km, <b class="num">${some(x.rera.b, "building project")}</b> registered with RERA from Feb 2024 to Oct 2026, and <b class="num">${some(x.rera.layouts, "plot layout")}</b> from Jan to Apr 2025, the only layout pages that opened. ${source(x.rera.u, "Tamil Nadu RERA")}</p>`
    : x && x.reraDistrict ? html`<p>${p.d} district has <b class="num">${n0(x.reraDistrict)}</b> projects on the state register, read on ${day("2026-12-23")}. That covers the whole district, not this square. ${source("https://maharera.maharashtra.gov.in/projects-search-result", "MahaRERA")}</p>`
    : d ? html`<p>${p.d} district has <b class="num">${n0(d.n)}</b> projects ${d.t}. That covers the whole district, not this square. ${source(d.u)}</p>` : "";
  if (!s) return html`${own}<p>The national RERA table shows no registered projects for ${p.s}, so an unregistered plot scheme here is harder to check. ${source(R.ub, "Housing ministry")}</p>`;
  const up = s.b - s.a;
  return html`${own}<p>${s.now ? html`${p.s} as a whole has <b class="num">${n0(s.now)}</b> registered projects, read on its own site on ${day(R.now)}. ${source(s.u)}` : html`${p.s} as a whole had <b class="num">${n0(s.b)}</b> registered projects by ${day(R.b)}${up > 0 ? html`, ${n0(up)} more than in April 2024` : ""}. ${source(R.ub, "Housing ministry")}`}${own ? "" : " We could not read which of them are near here."}</p>`;
}
const far = (k) => (k < 1 ? "under 1 km" : `${k < 10 ? k : Math.round(k)} km`);

const some = (n, one) => (n ? plural(n, one) : `no ${one}s`);

export async function placeView(el, id) {
  const D = await next("places");
  const p = D.places.find((x) => x.id === id) || (await next("towns").catch(() => ({ places: [] }))).places.find((x) => x.id === id);
  if (!p) { el.innerHTML = `<div class="pad stack" style="padding-top:34px"><h1>That place is not in the list</h1><a class="btn go" href="#next">Back to all places</a></div>`; return; }
  const [x, projects, reg] = await Promise.all([p.img ? load(`data/next/p/${p.id}.json`).catch(() => null) : null, next("projects"), next("rera").catch(() => null)]);
  const years = D.years, last = p.b.length - 1;
  const near = projects.map((q) => ({ q, d: Math.min(...q.line.map((c) => km([p.x, p.y], c)), 9999) })).filter((o) => o.d <= 15).sort((a, b) => a.d - b.d);
  const hits = p.p != null ? Math.round(p.p * 100) : null;
  const inds = (x && x.industry) || [];

  const events = [
    ...near.flatMap((o) => o.q.ev.slice(0, 3).map((e) => ({ d: e.d, of: o.q.id, h: `${o.q.n}: ${e.k.toLowerCase()}`, n: e.n, u: e.u, km: o.d }))),
    ...inds.map((i) => ({ d: i.d, of: i.n, h: i.n, n: i.s, u: i.u, km: i.km })),
    ...((x && x.streets) || []).map((s) => ({ d: s.d, of: "s" + s.v, h: `${plural(s.n, "new street or layout", "new streets and layouts")} given an official rate`, n: `${s.v} village register${s.eg ? `, such as ${s.eg}` : ""}.`, u: "" })),
  ].filter((e) => e.d).sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 9);

  const quick = p.img ? [] : D.places.map((o) => [km([p.x, p.y], [o.x, o.y]), o]).filter((o) => o[0] <= 100 && added3(o[1]) > added3(p)).sort((a, b) => a[0] - b[0]).slice(0, 4);
  const m = x && x.map;
  const cs = x && x.case ? caseOf(p, x, near, years) : null;
  const cut = `${years[last]}-07`, later = events.filter((e) => e.d >= cut);
  const since = p.img ? [
    [day(p.img.db), "The photo above. Compare it with 2018 and judge for yourself."],
    x && x.rera ? ["Oct 2026", `${some(x.rera.b, "building project").replace(/^n/, "N")} within 5 km on the RERA register since Feb 2024.`] : "",
    m && m.con.n ? [day(m.con.on), `${plural(m.con.n, "building site")}, ${n0(Math.max(1, m.con.ac))} acres in all, drawn on OpenStreetMap within 5 km since 2024. This is the newest entry's date.`] : "",
    ...later.filter((e, i, a) => a.findIndex((o) => o.of === e.of) === i).slice(0, 3).map((e) => [day(e.d), `${e.h}.`]),
  ].filter(Boolean) : [];
  if (since.length === 1) since.push(["", "Nothing else on our lists is dated after 2023, so the photo is the only newer evidence."]);

  /* The verdict and what sits behind it, redrawn when the plot size or language changes. */
  const verdict = () => {
    const brief = getBrief() || { use: "home", plot: 1200 }, d = decide(p, brief), use = brief.use || "home", plot = brief.plot || 1200, l = lang();
    const c0 = conOf(p, d), con = c0 ? say(c0, use, p) : l === "en" ? p.no : T("promise");
    return html`<div class="verdict ${d.v}">${flag(d.v, true)}<p>${T(d.v + "S")}</p></div>
      <p class="fr"><b>${T("why")}</b> ${l === "en" ? proOf(p, d, use) : say(d.best || d.good[0] || d.checks[0], use, p)}</p>
      <p class="fr con"><b>${T("but")}</b> ${con}</p>
      ${d.top ? html`<p class="fr"><b>${T("money")}</b> ${stretch(d.top, p.s, plot)}</p>
        <div class="chips three" role="group" aria-label="Plot size">${[600, 1200, 2400].map((n) => html`<button type="button" class="chip" data-plot="${n}" aria-pressed="${plot === n}">${T("sqft", { n: n0(n) })}</button>`)}</div>` : html`<a class="link" href="#next-ask">Tell us your budget to see what it stretches to here</a>`}
      ${l !== "en" ? html`<p class="small soft">${T("promise")} ${T("deeper")}</p>` : ""}
      <a class="btn wide${d.v === "skip" ? "" : " go"}" href="#visit-${p.id}">${T(d.v === "skip" ? "anyway" : "plan")}</a>
      <div class="acts"><button class="btn" id="save" aria-pressed="false">${T("save")}</button><a class="btn" href="#report-${p.id}">${T("send")}</a><a class="btn" href="https://www.google.com/maps/search/?api=1&amp;query=${p.y},${p.x}" target="_blank" rel="noopener noreferrer">${T("map")}</a></div>
      <h2 style="margin-top:16px">${T("why" + d.v)}</h2>
      <ul class="rules">${[...d.bad, ...d.good, ...d.unknown].map((c) => html`<li class="${c.ok === false ? (c.stop ? "stop" : "no") : c.ok ? "ok" : "un"}"><i aria-hidden="true"></i><div><p><span class="vh">${c.ok === false ? "Failed: " : c.ok ? "Passed: " : "Open: "}</span>${say(c, use, p)}</p>${c.fix && l === "en" ? html`<p class="small soft">Would change if: ${c.fix.charAt(0).toLowerCase() + c.fix.slice(1)}</p>` : ""}</div></li>`)}</ul>
      <p class="small soft">${l === "en" ? "One failed check means wait. A serious one means skip. A question mark decides nothing. " : ""}<a href="#tested">The rules, and how they did on the past</a></p>`;
  };
  const fold = (title, note, body, open) => html`<details class="fold" ${raw(open ? "open" : "")}><summary><span><b>${title}</b><span class="small soft">${note}</span></span>${icon("back")}</summary><div class="stack">${body}</div></details>`;
  const live = p.k && p.k.near;

  el.innerHTML = html`
    <div class="bar"><a class="back" href="#next" aria-label="All places">${icon("back")}</a><span class="brand">${p.s}</span>${p.k ? html`<span id="lang"></span>` : ""}</div>
    ${p.img ? wipe(p.img, p.n, true) : ""}
    ${p.img ? html`<div class="pad" style="padding-top:10px"><button class="link" id="arr" aria-pressed="false" ${raw(x && x.grid ? "" : "hidden")}>Show when the roofs arrived</button><ul class="key" id="key" hidden><li><i style="background:#4a3f85"></i>By 2016</li><li><i style="background:#f6a096"></i>By 2018</li><li><i style="background:#e44862"></i>By 2020</li><li><i style="background:#ffd640"></i>By 2023</li></ul></div>` : ""}
    <div class="pad" style="padding-block:${p.img ? "6px" : "18px"} 18px"><h1>${p.n}${p.l ? html` <span class="local">${p.l}</span>` : ""}</h1>
      <p class="small soft" style="margin-top:6px">${p.c ? html`${whereabouts(p)}, in ` : ""}${p.d === p.n ? "" : p.d + " district, "}${p.s}</p></div>
    ${p.k ? html`<div class="pad stack" id="verdict"></div>` : html`<div class="pad stack"><p class="lead">${isFull(p) ? `${p.n} is already so built up that new roofs hardly show. Growth has moved to its edges, listed below.` : `We don't judge ${p.n} itself, because it isn't one of the ${n0(D.places.length)} hotspots. Here is its record.`}</p>${p.s === "Tamil Nadu" ? html`<a class="btn wide" href="#quote">Check a price quoted here</a>` : ""}<button class="btn wide" id="save" aria-pressed="false">${T("save")}</button></div>`}
    ${!p.img ? html`<section class="pad"><h2>${quick.length ? "Building faster nearby" : "Nothing nearby builds faster"}</h2>${quick.length ? "" : html`<p>None of our hotspots within 100 km added more roofs than this one.</p>`}<ol class="places" style="margin-top:6px">${quick.map(([k, o]) => { const d = decide(o, getBrief()); return placeRow(o, years, `${Math.round(k)} km from ${p.n}`, { v: d.v, why: (d.worst || d.best || d.checks[0]).text }); })}</ol></section>` : ""}
    <section class="pad folds"><h2>${p.k ? "The evidence" : "Its record"}</h2>
    ${fold("How fast it is building", `${n0(p.b[0])} acres of roof in ${years[0]}, ${n0(p.b[last])} in ${years[last]}`, html`<p>Acres under roofs inside this 6 km square.</p>${raw(yearChart(p.b, years))}
      ${hits ? html`<p>The roof record stops in ${years[last]}. Of places that looked like this in 2020, <b>${hits} in 100</b> were among India's fastest builders by 2023. By chance it would be 5 in 100.</p>
      ${cs && cs.four ? html`<p>Four signs improved those odds in our test. This place has ${plural(cs.four.reduce((a, b) => a + b, 0), "of them").replace("of thems", "of them")}:</p><ul class="four4">${FOUR.map((f, i) => html`<li class="${cs.four[i] ? "yes" : "no"}">${f}<span class="vh">: ${cs.four[i] ? "yes" : "no"}</span></li>`)}</ul>
      <p class="small soft">${p.g < FAST ? "They were tested on places already building fast, so they say less here." : `With all four, ${Math.round(ODDS4.hit[4] * 100)} in 100 kept building fast. With one, ${Math.round(ODDS4.hit[1] * 100)}.`} This is about building, not price.</p>` : ""}
      <h3>Seen since ${years[last]}</h3><ul class="since">${since.map((s) => html`<li><time>${s[0]}</time><span>${s[1]}</span></li>`)}</ul>` : ""}`, !p.k)}
    ${cs ? fold("Six questions, in depth", "Growth, cause, price, supply, promises, land", html`<ul class="six">${cs.q.map((q) => html`<li class="${q.state}"><i aria-hidden="true"></i><div><p class="small soft">${q.ask}</p><h3><span class="vh">${{ good: "For: ", warn: "Caution: ", bad: "Against: ", unknown: "Not known: ", none: "" }[q.state]}</span>${q.head}</h3><p>${q.text}</p>${q.on ? html`<p class="small soft">As of: ${q.on}</p>` : ""}</div></li>`)}</ul>
      ${cs.clash.length ? html`<h3>Where the signs disagree</h3><ul class="stack">${cs.clash.map((c) => html`<li class="note">${c}</li>`)}</ul>` : ""}
      <h3>What else could go wrong</h3><p>${cs.against}</p>${p.k.ck.length || floodText(p) ? html`<ul class="dots">${p.k.ck.map((c) => html`<li>${c.charAt(0).toUpperCase() + c.slice(1)}.</li>`)}${floodText(p) ? html`<li>${floodText(p)} ${source("https://datacatalog.worldbank.org/search/dataset/0067118", "World Bank, GAR Atlas")}</li>` : ""}</ul>` : ""}`) : ""}
    ${fold("Projects and registrations", near.length ? `${plural(near.length, "big project")} within 15 km` : "No big project within 15 km", html`
      ${near.length ? html`<ul class="stack">${near.slice(0, 5).map((o) => html`<li class="proj"><div class="row">${tag(o.q.s)}<span class="small soft num">${o.d < 1 ? "here" : `${Math.round(o.d)} km away`}</span></div><b>${o.q.n}</b><p class="small">${o.q.status}</p>${source(o.q.u)}</li>`)}</ul>` : html`<p>None of the ${n0(projects.length)} big projects on record is within 15 km. The building here has some other cause, so ask locally what it is.</p>`}
      <h3>On the RERA register</h3>${register(p, x, reg)}
      ${events.length ? html`<details><summary class="link">The dated record</summary><ul class="events">${events.map((e) => html`<li><time>${day(e.d)}</time><div><b>${e.h}</b><p class="small">${e.n} ${source(e.u)}</p></div></li>`)}</ul></details>` : ""}`)}
    ${m || live ? fold("Daily life and getting there", "Station, highway, hospital, bank, school", html`<ul class="facts">${m ? html`<li><b class="num">${far(m.hw)}</b><span>to a national highway or expressway</span></li><li><b class="num">${far(m.stn[0])}</b><span>to ${m.stn[1] ? `${m.stn[1]} ${m.stn[2]} station` : `a ${m.stn[2]} station`}</span></li>${m.air[0] <= 60 && m.air[1] ? html`<li><b class="num">${far(m.air[0])}</b><span>to ${m.air[1]}</span></li>` : ""}` : ""}${live ? [[3, "a school"], [1, "a hospital or nursing home"], [2, "a bank branch"]].filter(([i]) => live[i] != null).map(([i, l]) => html`<li><b class="num">${far(live[i])}</b><span>to ${l}</span></li>`) : ""}</ul>
      <p class="small soft">Straight-line distances from the middle of the square to the nearest one on the map, Dec 2026. Many small schools and clinics are not mapped, so there may be one closer.</p>
      <p class="small soft">Sellers lead with highways and stations. In our test on the past, being near one made no steady difference to whether fast building lasted.</p>`) : ""}
    ${x && x.rates ? fold("Official land rate", `${rupee(x.rates.m)} a sq ft on a typical street in ${x.rates.v}`, html`<p>${x.rates.g != null ? html`The same streets ${x.rates.g > 0 ? `rose ${x.rates.g}%` : x.rates.g < 0 ? `fell ${-x.rates.g}%` : "did not move"} between the 2017 and 2024 registers. ` : ""}The government sets these rates for stamp duty. Most were raised together across the state, so a rise here says little about demand.</p><a class="btn wide" href="#quote-${x.rates.id}">Check a quote in ${x.rates.v}</a>`) : ""}
    <p class="credit" style="padding-top:18px">${CREDIT}</p></section>`.s;

  const saved = () => store.get("places", []).includes(p.id);
  const wire = () => {
    const btn = $("#save", el), paint = () => { btn.textContent = saved() ? T("saved") : T("save"); btn.setAttribute("aria-pressed", saved()); };
    btn.onclick = () => { const a = store.get("places", []); if (!saved() && a.length >= 12) { btn.textContent = "12 saved already"; return; } store.set("places", saved() ? a.filter((i) => i !== p.id) : [p.id, ...a]); paint(); };
    paint();
  };
  const redraw = () => {
    $("#verdict", el).innerHTML = verdict().s; wire(); $("#lang", el).innerHTML = langBar().s; onLang(el, redraw);
    for (const c of el.querySelectorAll("[data-plot]")) c.onclick = () => { setBrief({ ...getBrief(), plot: +c.dataset.plot }); redraw(); $(`[data-plot="${c.dataset.plot}"]`, el).focus({ preventScroll: true }); };
  };
  if (p.k) redraw(); else wire();
  bindWipes(el);
  const arr = $("#arr", el);
  if (arr && x && x.grid) {
    arr.onclick = () => {
      const on = arr.getAttribute("aria-pressed") !== "true", w = $(".wipe", el);
      arr.setAttribute("aria-pressed", on); arr.textContent = on ? "Show the photo only" : "Show when the roofs arrived"; $("#key", el).hidden = !on;
      let c = $("canvas", w);
      if (!c) { c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true"); $(".after", w).after(c); arrivals(c, x.grid); }
      c.hidden = !on;
    };
  }
}

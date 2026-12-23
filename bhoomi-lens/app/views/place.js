import { $, html, raw, day, n0, plural, rupee, km } from "../lib/util.js";
import { next, load, store } from "../lib/data.js";
import { wipe, bindWipes, tag, source, icon, CREDIT } from "./parts.js";
import { tenths, whereabouts, placeRow, added3 } from "./next.js";
import { caseOf, FOUR, ODDS4, FAST } from "../lib/case.js";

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

function yearChart(b, years) {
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
  const t = p.p != null ? tenths(p.p) : null;
  const inds = (x && x.industry) || [];
  const saved = () => store.get("places", []).includes(p.id);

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
  if (since.length === 1) since.push(["", "Nothing else on our lists is dated after June 2023, so the photo is the only newer evidence."]);

  el.innerHTML = html`
    <div class="bar"><a class="back" href="#next" aria-label="All places">${icon("back")}</a><span class="brand">${p.s}</span></div>
    ${p.img ? wipe(p.img, p.n, true) : ""}
    ${p.img ? html`<div class="pad" style="padding-top:12px"><button class="btn wide" id="arr" aria-pressed="false" ${raw(x && x.grid ? "" : "hidden")}>Show when the roofs arrived</button><ul class="key" id="key" hidden><li><i style="background:#4a3f85"></i>By 2016</li><li><i style="background:#f6a096"></i>By 2018</li><li><i style="background:#e44862"></i>By 2020</li><li><i style="background:#ffd640"></i>By 2023</li></ul></div>` : ""}
    <div class="pad" style="padding-block:18px 24px"><h1>${p.n}${p.l ? html` <span class="local">${p.l}</span>` : ""}</h1>
      <p class="small soft" style="margin-top:6px">${p.c ? html`${whereabouts(p)}, in ` : ""}${p.d === p.n ? "" : p.d + " district, "}${p.s}</p>
      <p class="lead" style="margin-top:12px">Inside this 6 km square, roofs covered <b class="num">${n0(p.b[0])} acres</b> in ${years[0]} and <b class="num">${n0(p.b[last])}</b> in ${years[last]}.</p>
      <div style="margin-top:14px">${raw(yearChart(p.b, years))}</div></div>
    ${t && p.img ? html`<section class="pad stack"><h2>What probably came next</h2>
      <p>The roof record stops in June ${years[last]}. ${p.g < FAST ? html`This place is not among India's fast builders: it added ${n0(p.g)} acres in three years, and the line is ${FAST}. Of places that looked like this in 2020, about <b>${t} in 10</b> became fast builders by 2023.` : html`Of places that looked like this in 2020, about <b>${t} in 10</b> were among India's fastest builders over the next three years.`} By chance it would be 1 in 20.</p>
      <div class="odds" role="img" aria-label="${t} in 10">${Array.from({ length: 10 }, (_, i) => raw(`<i class="${i < t ? "on" : ""}"></i>`))}</div>
      ${cs && cs.four ? html`<ul class="four4">${FOUR.map((f, i) => html`<li class="${cs.four[i] ? "yes" : "no"}">${f}<span class="vh">: ${cs.four[i] ? "yes" : "no"}</span></li>`)}</ul>
      <p class="small soft">We tried 20 signs on the past and only these four improved the odds. ${p.g < FAST ? "They were tested on places already building fast, so they say less here." : `With all four, ${Math.round(ODDS4.hit[4] * 100)} in 100 kept building fast. With one, ${Math.round(ODDS4.hit[1] * 100)}.`} This is about building, not price.</p>` : ""}
      <h3>Seen since ${years[last]}</h3><ul class="since">${since.map((s) => html`<li><time>${s[0]}</time><span>${s[1]}</span></li>`)}</ul></section>` : ""}
    ${cs ? html`<section class="pad"><h2>Six questions to ask of it</h2><ul class="six">${cs.q.map((q) => html`<li class="${q.state}"><i aria-hidden="true"></i><div><p class="small soft">${q.ask}</p><h3><span class="vh">${{ good: "For: ", warn: "Caution: ", bad: "Against: ", unknown: "Not known: ", none: "" }[q.state]}</span>${q.head}</h3><p>${q.text}</p>${q.on ? html`<p class="small soft">As of: ${q.on}</p>` : ""}</div></li>`)}</ul></section>
    <section class="pad stack"><h2>Where the signs disagree</h2>${cs.clash.length ? html`<ul class="stack">${cs.clash.map((c) => html`<li class="note">${c}</li>`)}</ul>` : html`<p>Nothing on record pulls against the rest. That can also mean we hold too little.</p>`}</section>
    <section class="pad stack against"><h2>The strongest case against</h2><p class="lead">${cs.against}</p><h3>What would change this view</h3><ul class="dots">${cs.change.map((c) => html`<li>${c}</li>`)}</ul></section>` : ""}
    ${!p.img ? html`<section class="pad"><h2>${quick.length ? "Building faster nearby" : "Nothing nearby builds faster"}</h2>${quick.length ? "" : html`<p>None of our ranked places within 100 km added more roofs than this one.</p>`}<ol class="places" style="margin-top:6px">${quick.map(([k, o]) => placeRow(o, years, `${Math.round(k)} km from ${p.n}`))}</ol></section>` : ""}
    <section class="pad stack"><h2>What is happening here</h2>
      ${near.length ? html`<ul class="stack">${near.slice(0, 5).map((o) => html`<li class="proj"><div class="row">${tag(o.q.s)}<span class="small soft num">${o.d < 1 ? "here" : `${Math.round(o.d)} km away`}</span></div><b>${o.q.n}</b><p class="small">${o.q.status}</p>${source(o.q.u)}</li>`)}</ul>` : html`<p>None of the ${n0(projects.length)} big projects on record is within 15 km. The building here has some other cause, so ask locally what it is.</p>`}
      <h3>On the RERA register</h3>${register(p, x, reg)}
      ${m ? html`<h3>Getting there</h3><ul class="facts"><li><b class="num">${far(m.hw)}</b><span>to a national highway or expressway</span></li><li><b class="num">${far(m.stn[0])}</b><span>to ${m.stn[1] ? `${m.stn[1]} ${m.stn[2]} station` : `a ${m.stn[2]} station`}</span></li>${m.air[0] <= 60 && m.air[1] ? html`<li><b class="num">${far(m.air[0])}</b><span>to ${m.air[1]}</span></li>` : ""}</ul>
      <p class="small soft">Sellers lead with these. In our test on the past, being near a highway, station or airport made no steady difference to whether fast building lasted.</p>` : ""}
      ${events.length ? html`<details><summary class="link">The dated record</summary><ul class="events">${events.map((e) => html`<li><time>${day(e.d)}</time><div><b>${e.h}</b><p class="small">${e.n} ${source(e.u)}</p></div></li>`)}</ul></details>` : ""}</section>
    ${x && x.rates ? html`<section class="pad stack"><h2>Official land rates here</h2><p>In ${x.rates.v}, the typical street is <b class="num">${rupee(x.rates.m)}</b> a sq ft${x.rates.g != null ? html`. The same streets ${x.rates.g > 0 ? `rose ${x.rates.g}%` : x.rates.g < 0 ? `fell ${-x.rates.g}%` : "did not move"} between the 2017 and 2024 registers` : ""}.</p><p class="small soft">The government sets these rates for stamp duty. Most were raised together across the state, so a rise here says little about demand.</p><a class="btn wide" href="#quote-${x.rates.id}">Check a quote in ${x.rates.v}</a></section>` : ""}
    <section class="pad"><h2>Check on the ground</h2><ul class="checks">${[
      `Find the newest streets, which show yellow when you tap "Show when the roofs arrived" above. See if people live there, or if it is empty shells and fenced plots.`,
      near.length ? `Ask when work on ${near[0].q.n} was last seen, and go and look at it.` : `Ask two shopkeepers what brought people here. If the answer is only "a project is coming", be careful.`,
      `Come back at 9 at night. Count lit windows, open shops and buses.`,
      `Ask for two sale deeds registered this year, and compare them with what brokers ask.`,
      `Check that the exact survey number is approved for houses, and is not lake, temple or government land.`,
    ].map((c, i) => html`<li><input type="checkbox" id="c${i}"><label for="c${i}">${c}</label></li>`)}</ul></section>
    <section class="pad stack"><button class="btn go wide" id="save" aria-pressed="false">Save this place</button>
      <a class="btn wide" href="https://www.google.com/maps/search/?api=1&amp;query=${p.y},${p.x}" target="_blank" rel="noopener noreferrer">${icon("out")} Open in Google Maps</a>
      <p class="credit">${CREDIT}</p></section>`.s;

  bindWipes(el);
  const btn = $("#save", el), paint = () => { btn.textContent = saved() ? "Saved. Tap to remove" : "Save this place"; btn.setAttribute("aria-pressed", saved()); };
  btn.onclick = () => { const a = store.get("places", []); if (!saved() && a.length >= 12) { btn.textContent = "12 places saved already. Remove one first"; return; } store.set("places", saved() ? a.filter((i) => i !== p.id) : [p.id, ...a]); paint(); };
  paint();
  const ticks = store.get("ticks." + p.id, []);
  el.querySelectorAll(".checks input").forEach((c, i) => { c.checked = ticks.includes(i); c.onchange = () => store.set("ticks." + p.id, [...el.querySelectorAll(".checks input")].flatMap((k, j) => (k.checked ? [j] : []))); });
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

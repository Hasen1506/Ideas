import { $, html, raw, day, n0, plural, rupee, km } from "../lib/util.js";
import { next, load, store } from "../lib/data.js";
import { wipe, bindWipes, tag, source, icon, CREDIT } from "./parts.js";
import { tenths, whereabouts, placeRow } from "./next.js";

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

const some = (n, one) => (n ? plural(n, one) : `no ${one}s`);

export async function placeView(el, id) {
  const D = await next("places");
  const p = D.places.find((x) => x.id === id) || (await next("towns").catch(() => ({ places: [] }))).places.find((x) => x.id === id);
  if (!p) { el.innerHTML = `<div class="pad stack" style="padding-top:34px"><h1>That place is not in the list</h1><a class="btn go" href="#next">Back to all places</a></div>`; return; }
  const [x, projects] = await Promise.all([p.img ? load(`data/next/p/${p.id}.json`).catch(() => null) : null, next("projects")]);
  const years = D.years, last = p.b.length - 1;
  const near = projects.map((q) => ({ q, d: Math.min(...q.line.map((c) => km([p.x, p.y], c)), 9999) })).filter((o) => o.d <= 15).sort((a, b) => a.d - b.d);
  const recent = Math.max(0, p.b[last] - p.b[last - 3]), before = Math.max(0, p.b[last - 3] - p.b[last - 6]);
  const risky = near.filter((o) => ["stuck", "dropped", "paper"].includes(o.q.s));
  const t = p.p != null ? tenths(p.p) : null;
  const inds = (x && x.industry) || [];
  const saved = () => store.get("places", []).includes(p.id);

  const events = [
    ...near.flatMap((o) => o.q.ev.slice(0, 3).map((e) => ({ d: e.d, of: o.q.id, h: `${o.q.n}: ${e.k.toLowerCase()}`, n: e.n, u: e.u, km: o.d }))),
    ...inds.map((i) => ({ d: i.d, of: i.n, h: i.n, n: i.s, u: i.u, km: i.km })),
    ...((x && x.streets) || []).map((s) => ({ d: s.d, of: "s" + s.v, h: `${plural(s.n, "new street or layout", "new streets and layouts")} given an official rate`, n: `${s.v} village register${s.eg ? `, such as ${s.eg}` : ""}.`, u: "" })),
  ].filter((e) => e.d).sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 9);

  const stop = [
    ...risky.slice(0, 3).map((o) => html`<b>${o.q.n}</b> is ${o.q.s === "dropped" ? "dropped" : o.q.s === "stuck" ? "stuck" : "still on paper"}. Anyone selling on its name is selling a hope.`),
    recent > 0 && before > recent * 1.35 ? html`<b>Building has slowed.</b> New roofs came to ${n0(recent)} acres from ${years[last - 3]} to ${years[last]}, against ${n0(before)} in the three years before.` : "",
    x && x.rera && x.rera.layouts >= 15 ? html`<b>Many plots are coming at once.</b> ${plural(x.rera.layouts, "plot layout")} registered within 5 km in 14 weeks, from 2 Jan to 9 Apr 2025. That can hold prices down.` : "",
    p.b[last] > 1300 ? html`<b>It is filling up.</b> Roofs already cover about ${Math.round(p.b[last] / 96.5)}% of the square. Early buyers got the open land.` : "",
    x && x.water > 0.04 ? html`<b>Water is close.</b> About ${Math.round(x.water * 100)}% of this square is lake, river or tank. Check the plot's flood history.` : "",
  ].filter(Boolean);

  const cut = `${years[last]}-07`, later = events.filter((e) => e.d >= cut);
  const since = p.img ? [
    [day(p.img.db), "The photo above. Compare it with the red bars and judge for yourself."],
    x && x.rera ? ["Oct 2026", `${some(x.rera.b, "building project").replace(/^n/, "N")} within 5 km on the RERA register since Feb 2024.`] : "",
    ...later.filter((e, i, a) => a.findIndex((o) => o.of === e.of) === i).slice(0, 3).map((e) => [day(e.d), `${e.h}.`]),
  ].filter(Boolean) : [];

  el.innerHTML = html`
    <div class="bar"><a class="back" href="#next" aria-label="All places">${icon("back")}</a><span class="brand">${p.s}</span></div>
    ${p.img ? wipe(p.img, p.n, true) : ""}
    ${p.img ? html`<div class="pad" style="padding-top:12px"><button class="btn wide" id="arr" aria-pressed="false" ${raw(x && x.grid ? "" : "hidden")}>Show when the roofs arrived</button><ul class="key" id="key" hidden><li><i style="background:#4a3f85"></i>By 2016</li><li><i style="background:#f6a096"></i>By 2018</li><li><i style="background:#e44862"></i>By 2020</li><li><i style="background:#ffd640"></i>By 2023</li></ul></div>` : ""}
    <div class="pad" style="padding-block:18px 24px"><h1>${p.n}${p.l ? html` <span class="local">${p.l}</span>` : ""}</h1>
      <p class="small soft" style="margin-top:6px">${p.c ? html`${whereabouts(p)}, in ` : ""}${p.d === p.n ? "" : p.d + " district, "}${p.s}</p>
      <p class="lead" style="margin-top:12px">Inside this 6 km square, roofs covered <b class="num">${n0(p.b[0])} acres</b> in ${years[0]} and <b class="num">${n0(p.b[last])}</b> in ${years[last]}.</p>
      <div style="margin-top:14px">${raw(yearChart(p.b, years))}</div></div>
    ${t && p.img ? html`<section class="pad stack"><h2>What probably came next</h2>
      <p>The building record stops in ${years[last]}. Of places that looked like this in 2020, <b>${t} in 10</b> were among India's fastest builders over the next three years. By chance it would be 1 in 20.</p>
      <div class="odds" role="img" aria-label="${t} in 10">${Array.from({ length: 10 }, (_, i) => raw(`<i class="${i < t ? "on" : ""}"></i>`))}</div>
      <p class="small soft">That is about building, not price.</p>
      <h3>Seen since ${years[last]}</h3><ul class="since">${since.map((s) => html`<li><time>${s[0]}</time><span>${s[1]}</span></li>`)}</ul></section>` : ""}
    ${!p.img ? html`<section class="pad"><h2>Building faster nearby</h2><ol class="places" style="margin-top:6px">${D.places.map((o) => [km([p.x, p.y], [o.x, o.y]), o]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(([k, o]) => placeRow(o, years, `${Math.round(k)} km from ${p.n}`))}</ol></section>` : ""}
    <section class="pad stack"><h2>What is happening here</h2>
      ${near.length ? html`<ul class="stack">${near.slice(0, 5).map((o) => html`<li class="proj"><div class="row">${tag(o.q.s)}<span class="small soft num">${o.d < 1 ? "here" : `${Math.round(o.d)} km away`}</span></div><b>${o.q.n}</b><p class="small">${o.q.status}</p>${source(o.q.u)}</li>`)}</ul>` : html`<p>None of the ${n0(projects.length)} big projects on record is within 15 km. The building here has some other cause, so ask locally what it is.</p>`}
      ${x && x.rera ? html`<p>Within 5 km, <b class="num">${some(x.rera.b, "building project")}</b> registered with RERA from Feb 2024 to Oct 2026, and <b class="num">${some(x.rera.layouts, "plot layout")}</b> from Jan to Apr 2025, the only layout pages that opened. ${source(x.rera.u, "Tamil Nadu RERA")}</p>` : ""}
      ${x && x.reraDistrict ? html`<p>${p.d} district has <b class="num">${n0(x.reraDistrict)}</b> projects on the state's RERA register, read on ${day("2026-12-23")}. That covers the whole district, not this square. ${source("https://maharera.maharashtra.gov.in/projects-search-result", "MahaRERA")}</p>` : ""}
      ${events.length ? html`<details><summary class="link">The dated record</summary><ul class="events">${events.map((e) => html`<li><time>${day(e.d)}</time><div><b>${e.h}</b><p class="small">${e.n} ${source(e.u)}</p></div></li>`)}</ul></details>` : ""}</section>
    <section class="pad stack"><h2>What could stop it</h2>${stop.length ? html`<ul class="stack">${stop.map((s) => html`<li class="note">${s}</li>`)}</ul>` : html`<p>Nothing in our records, which is not the same as nothing. Court cases, water, power and land type are not in here, so ask about each.</p>`}</section>
    <section class="pad stack"><h2>How thin is this?</h2><ul class="thin">
      <li class="yes"><i></i><div><b>Buildings</b> Measured every year from ${years[0]} to ${years[last]}. Nothing newer is published, so the 2026 photo is the check on it.</div></li>
      <li class="${near.length ? "yes" : "no"}"><i></i><div><b>Big projects</b> ${near.length ? `${plural(near.length, "project")} within 15 km, last checked ${day(near[0].q.asof)}.` : "Looked, and found none within 15 km."}</div></li>
      <li class="${x && x.rera ? (x.rera.b + x.rera.layouts ? "yes" : "no") : "gap"}"><i></i><div><b>RERA filings</b> ${!x ? "Only worked out for the ranked places." : x.rera ? "Buildings read to 23 Oct 2026. Plot layouts only for Jan to Apr 2025." : x.reraDistrict ? "Only a district total has been read." : `Not collected yet for ${p.s}.`}</div></li>
      <li class="${inds.length ? "yes" : x && x.south ? "no" : "gap"}"><i></i><div><b>Factories and offices</b> ${inds.length ? `${plural(inds.length, "investment")} within 15 km with a dated source.` : !x ? "Only worked out for the ranked places." : x.south ? "Looked in five southern states, and found none within 15 km." : `Not collected yet for ${p.s}.`}</div></li>
      <li class="gap"><i></i><div><b>Sale prices</b> None, here or anywhere in the app. Registered sales would change that.</div></li></ul></section>
    ${x && x.rates ? html`<section class="pad stack"><h2>Official land rates here</h2><p>In ${x.rates.v}, the typical street is <b class="num">${rupee(x.rates.m)}</b> a sq ft${x.rates.g != null ? html`. The same streets ${x.rates.g > 0 ? `rose ${x.rates.g}%` : x.rates.g < 0 ? `fell ${-x.rates.g}%` : "did not move"} between the 2017 and 2024 registers` : ""}.</p><p class="small soft">The government sets these rates for stamp duty. Most were raised together across the state, so a rise here says little about demand.</p><a class="btn wide" href="#quote-${x.rates.id}">Check a quote in ${x.rates.v}</a></section>` : ""}
    <section class="pad"><h2>Check on the ground</h2><ul class="checks">${[
      `Stand where the yellow patches are and see if the houses are lived in, or are empty shells and fenced plots.`,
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
  btn.onclick = () => { const a = store.get("places", []); store.set("places", saved() ? a.filter((i) => i !== p.id) : [p.id, ...a].slice(0, 12)); paint(); };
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

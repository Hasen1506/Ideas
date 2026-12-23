import { $, html, raw, rupee, times } from "../lib/util.js";
import { icon } from "./parts.js";

/* A phone lying flat has two readers on opposite sides. The top half is
 * upside down so the broker reads it from theirs, in Tamil. */
function questions(c) {
  const street = c.street ? c.street.label : "";
  const rate = c.ask ? `${rupee(c.ask)} a sq ft` : c.each;
  const gap = !c.official
    ? { title: "The price", en: `You are asking ${rate}. What did the last two plots on this road sell for?`, ta: `நீங்கள் சொல்லும் விலை ச.அடிக்கு ${rupee(c.ask)}. இந்த சாலையில் கடைசியாக விற்ற இரண்டு மனைகளின் விலை என்ன?`, good: "Two prices with the deed numbers, so you can check them. A price other sellers are only asking is not a sale." }
    : c.code === "below"
    ? { en: `The government rate is ${rupee(c.official)} a sq ft. You are asking ${rupee(c.ask)}. Why is it lower?`, ta: `அரசு வழிகாட்டி மதிப்பு ச.அடிக்கு ${rupee(c.official)}. நீங்கள் சொல்லும் விலை ${rupee(c.ask)}. விலை ஏன் குறைவாக உள்ளது?`, good: "A plain reason you can check, like an urgent sale with clear papers. Walk away from a vague one." }
    : { en: `The government rate is ${rupee(c.official)} a sq ft. You are asking ${rupee(c.ask)}. What explains the gap?`, ta: `அரசு வழிகாட்டி மதிப்பு ச.அடிக்கு ${rupee(c.official)}. நீங்கள் சொல்லும் விலை ${rupee(c.ask)}. இந்த வித்தியாசத்திற்கு என்ன காரணம்?`, good: "Something you can see or check: a wider road, a corner, an approved layout, a bus stop. Not a project that is only announced." };
  return [
    { title: "The gap", ...gap },
    { title: "Real sales", en: "Can you give me the numbers of two sale deeds registered on this road in the last year?", ta: "இதே சாலையில் கடந்த ஒரு வருடத்தில் பதிவான இரண்டு கிரயப் பத்திரங்களின் எண்களைத் தர முடியுமா?", good: "Two document numbers with the year and the office. You can look both up yourself." },
    { title: "Approval", en: "What is the layout approval number, and the RERA number?", ta: "மனைப்பிரிவு அங்கீகார எண் (DTCP அல்லது CMDA) மற்றும் RERA எண் என்ன?", good: "Both numbers in writing. Check that the plot number is inside the approved drawing." },
    { title: "Ownership", en: c.outside ? "Can I see the encumbrance certificate for 30 years, the land record in the seller's name and the parent deed?" : "Can I see the encumbrance certificate for 30 years, the patta and the parent deed?", ta: "30 வருட வில்லங்கச் சான்றிதழ், பட்டா மற்றும் தாய்ப் பத்திரத்தைக் காட்ட முடியுமா?", good: "Copies you can take to a lawyer. The seller's name matches on all three." },
    { title: "Road and stones", en: "How wide is the road in the deed? Can we measure from the corner stones today?", ta: "பத்திரத்தில் சாலையின் அகலம் எவ்வளவு? இன்று எல்லைக் கற்களிலிருந்து அளந்து பார்க்கலாமா?", good: "The width is written in the deed, and the tape agrees with it." },
    { title: "The full price", en: "Will the full price be written in the sale deed?", ta: "முழு விலையும் கிரயப் பத்திரத்தில் எழுதப்படுமா?", good: "Yes. If part is to be paid in cash and left out, you carry the risk and it is against the law." },
  ].map((q) => ({ ...q, street }));
}

export function openTable(c) {
  const qs = questions(c), marks = qs.map(() => "");
  let i = 0;
  const box = document.createElement("dialog");
  box.className = "table";
  box.setAttribute("aria-label", "Questions for the broker");
  document.body.append(box);
  const back = document.activeElement;
  const close = () => { removeEventListener("hashchange", close); box.close(); box.remove(); back?.focus?.(); };
  addEventListener("hashchange", close); // the phone's back button leaves the card too
  box.addEventListener("cancel", (e) => { e.preventDefault(); close(); });

  const draw = () => {
    if (i >= qs.length) return end();
    const q = qs[i], ta = !c.outside;
    box.innerHTML = html`
      <div class="theirs" ${raw(ta ? 'lang="ta"' : "")}><p>${ta ? q.ta : q.en}</p>${ta ? html`<p class="en" lang="en">${q.en}</p>` : ""}</div>
      <div class="mine">
        <div class="head"><b>${i + 1} of ${qs.length}: ${q.title}</b><button type="button" id="shut" aria-label="Close">${icon("close")}</button></div>
        <p class="ask">${q.en}</p>
        <p class="good"><b>A good answer:</b> ${q.good}</p>
        <div class="marks"><button class="btn go" data-m="yes">Shown to me</button><button class="btn" data-m="later">Promised</button><button class="btn" data-m="no">No answer</button></div>
      </div>`.s;
    $("#shut", box).onclick = close;
    $(".marks", box).onclick = (e) => { const m = e.target.dataset.m; if (m) { marks[i++] = m; draw(); } };
    $(".marks button", box).focus({ preventScroll: true });
  };
  const end = () => {
    const by = (m) => qs.filter((_, k) => marks[k] === m);
    const text = [
      `Plot quote: ${c.ask ? `${rupee(c.ask)} a sq ft` : c.each}. ${c.official ? `Official rate: ${rupee(c.official)} a sq ft (${times(c.ratio)} times).` : "Official rate: not known yet."}`,
      !c.village && c.place ? `Place: ${c.place}` : c.village ? `Place: ${c.street ? c.street.label + ", " : ""}${c.village.english || c.village.name}, ${c.village.district}` : "",
      ...[["Shown", "yes"], ["Promised", "later"], ["No answer", "no"]].map(([l, m]) => (by(m).length ? `${l}: ${by(m).map((q) => q.title.toLowerCase()).join(", ")}` : "")),
    ].filter(Boolean).join("\n");
    const missing = by("later").length + by("no").length;
    box.innerHTML = html`<div class="done stack">
      <h2>${missing ? `${missing} of ${qs.length} still open` : "Everything was shown"}</h2>
      <p>${missing ? "Pay no token money until these are in your hand." : "Take the copies to a lawyer of your own before you pay a token."}</p>
      <ul class="stack">${qs.map((q, k) => html`<li class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="tag ${marks[k] === "yes" ? "open" : marks[k] === "later" ? "paper" : "stop"}">${{ yes: "Shown", later: "Promised", no: "No answer" }[marks[k]]}</span><span>${q.title}</span></li>`)}</ul>
      <button class="btn go wide" id="copy">Copy this list</button>
      <button class="btn wide" id="shut">Done</button><p id="copied" role="status" class="small"></p></div>`.s;
    $("#shut", box).onclick = close;
    $("#copy", box).onclick = () => navigator.clipboard.writeText(text).then(
      () => { $("#copied", box).textContent = "Copied. Paste it to yourself or your family."; },
      () => { const t = document.createElement("textarea"); t.value = text; t.rows = 6; t.readOnly = true; $("#copied", box).replaceChildren("Copying was blocked, so select it here:", t); });
    $("#copy", box).focus({ preventScroll: true });
  };
  box.showModal(); draw();
}

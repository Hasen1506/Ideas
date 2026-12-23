/* What leaves the phone when a place is sent to someone: words, or one picture. */
import { n0, big, rupee, day } from "./util.js";
import { t, say, lang } from "./lang.js";
import { VERDICT, proOf, conOf, getBrief } from "./decide.js";

/* Only the public site has an address worth sending. */
export const linkTo = (hash) => (/github\.io$/.test(location.hostname) ? location.origin + location.pathname + hash : "");

export function words(p, d, brief, where, limit) {
  const con = conOf(p, d), use = brief.use || "home";
  if (lang() !== "en") return [`${p.l || p.n}, ${where}: ${t(d.v)}.`, `${t("why")}: ${say(d.best || d.good[0] || d.checks[0], use, p)}`, `${t("but")}: ${con ? say(con, use, p) : t("promise")}`, d.top && t("stretch", { x: limit }), t("promise"), linkTo("#place-" + p.id)].filter(Boolean).join("\n\n");
  return [`${p.n}, ${where}: ${VERDICT[d.v].toLowerCase()}.`, `For: ${proOf(p, d, brief.use || "home")}`, `Against: ${con ? con.text : p.no}`,
    d.top && `Our ${big(brief.budget)} stretches to ${rupee(d.top)} a sq ft for ${n0(brief.plot || 1200)} sq ft. That is not a fair price, only what we can afford.`,
    "This says where to look. It is not advice to buy, and nobody can promise you a gain.", linkTo("#place-" + p.id)].filter(Boolean).join("\n\n");
}

export async function send(text, file) {
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); return "sent"; } catch (e) { if (e.name === "AbortError") return ""; } }
  else if (!file && navigator.share) { try { await navigator.share({ text }); return "sent"; } catch (e) { if (e.name === "AbortError") return ""; } }
  return "no";
}
export const whatsapp = (text) => "https://wa.me/?text=" + encodeURIComponent(text);
export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function lines(c, text, x, y, w, lh, most) {
  let row = "", k = 0;
  for (const word of text.split(" ")) {
    if (c.measureText(row + word).width > w && row) { if (++k === most) { c.fillText(row.trim() + "...", x, y); return y + lh; } c.fillText(row.trim(), x, y); y += lh; row = ""; }
    row += word + " ";
  }
  c.fillText(row.trim(), x, y); return y + lh;
}
/* One tall picture: the two photos, the verdict, one reason each way. */
export async function picture(p, d, use, where, srcs) {
  await document.fonts.ready;
  const [a, b] = await Promise.all(srcs.map(load)), W = 1080, H = 1500, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), F = (s, w = 600) => { c.font = `${w} ${s}px Anek, sans-serif`; };
  c.fillStyle = "#f1f6ef"; c.fillRect(0, 0, W, H);
  c.drawImage(a, 0, 0, 535, 535); c.drawImage(b, 545, 0, 535, 535);
  F(34, 700);
  for (const [x, s] of [[20, day(p.img.da)], [565, day(p.img.db)]]) { const w = c.measureText(s).width; c.fillStyle = "#261a63"; c.fillRect(x, 460, w + 32, 54); c.fillStyle = "#f1f6ef"; c.fillText(s, x + 16, 499); }
  c.fillStyle = "#261a63"; F(92, 800); let y = lines(c, p.n, 56, 650, 960, 92, 2);
  c.fillStyle = "#57508a"; F(38); y = lines(c, where, 56, y - 24, 960, 48, 1) + 16;
  const col = { go: ["#0d6e5c", "#ffffff"], wait: ["#f4b91a", "#261a63"], skip: ["#c81e4a", "#ffffff"] }[d.v];
  F(56, 800); const vw = c.measureText(VERDICT[d.v]).width; c.fillStyle = col[0]; c.fillRect(56, y, vw + 56, 88); c.fillStyle = col[1]; c.fillText(VERDICT[d.v], 84, y + 62); y += 160;
  for (const [k, s] of [["For", proOf(p, d, use)], ["Against", (conOf(p, d) || { text: p.no }).text]]) { c.fillStyle = "#57508a"; F(34, 700); c.fillText(k, 56, y); c.fillStyle = "#261a63"; F(42); y = lines(c, s, 56, y + 52, 968, 54, 4) + 26; }
  c.fillStyle = "#261a63"; c.fillRect(0, H - 104, W, 104); c.fillStyle = "#f1f6ef"; F(34, 700); c.fillText("Bhoomi Lens", 56, H - 42); F(28); c.textAlign = "right"; c.fillText("Where to look, not advice to buy", W - 56, H - 42);
  return new File([await new Promise((r) => cv.toBlob(r, "image/png"))], `${p.id}.png`, { type: "image/png" });
}

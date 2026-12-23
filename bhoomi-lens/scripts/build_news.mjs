#!/usr/bin/env node
/* The weekly re-check's headlines, two per project, small enough for the phone.
 * They are leads nobody has checked, and the app says so. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const s = fs.readFileSync(path.join(R, "data/updates.js"), "utf8"), d = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
const n = {}, items = d.items.filter((i) => i.kind === "news" && /^https:\/\//.test(i.url)).sort((a, b) => (a.date < b.date ? 1 : -1))
  .filter((i) => (n[i.pid] = (n[i.pid] || 0) + 1) <= 2).map((i) => [i.pid, i.date, i.title.slice(0, 160), i.url.split("?")[0]]);
fs.writeFileSync(path.join(R, "data/next/news.json"), JSON.stringify({ gen: d.gen, items }));

import { JSDOM } from "jsdom";
import { writeFileSync } from "node:fs";
const root = process.argv[2];
const { sourcesPart } = await import(`${root}/src/lesson-links.js`); const { trustFields } = await import(`${root}/src/trust-settings.js`); const { setOwnLists } = await import(`${root}/src/source-trust.js`);
for (const theme of ["chalk", "paper"]) {
const dom = new JSDOM(`<!DOCTYPE html><html lang="de" data-theme="${theme}"><head><meta charset="utf-8"><link rel="stylesheet" href="file://${root}/styles.css"><style>body{margin:0;padding:18px;background:var(--board);color:var(--chalk)} .cols{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:start} h3{margin:0 0 8px}</style></head><body><div class="cols"><div><h3>Lektion → Quellen</h3><div id="a" class="lesson-info"></div></div><div><h3>Einstellungen</h3><form id="settings-form" class="form"><div id="b"></div></form></div></div></body></html>`);
const document = dom.window.document;
const h = (tag, props = {}, ...kids) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else el.setAttribute(k, v); } for (const c of kids.flat()) if (c != null && c !== false) el.append(c); return el; };
setOwnLists({ trustHosts: "deyda.net" });
const steps = Array.from({ length: 6 }, () => ({}));
const box = sourcesPart(h, [
 { title: "FSLogix Profile Containers", url: "https://learn.microsoft.com/fslogix/concepts-container-types", kind: "vendor", date: "2026-10-14", supports: [1, 2, 3] },
 { title: "Citrix Profile Management und FSLogix", url: "https://docs.citrix.com/en-us/profile-management", kind: "vendor", date: "2026-09-02", supports: [3, "requirements"] },
 { title: "FSLogix in der Praxis", url: "https://www.deyda.net/index.php/fslogix", kind: "expert", date: "2026-08-20", supports: [4, "pitfalls"] },
 { title: "Profil-Container richtig dimensionieren", url: "https://www.beispiel-fachblog.ch/fslogix-groesse", kind: "expert", date: "2026-05-11", supports: [4, 5] },
 { title: "Analyse zu FSLogix", url: "https://rt.com/tech/fslogix", kind: "", blocked: true, supports: [6] } ],
 { steps, sourceType: "research", cloud: true, asOf: "2026-12-06", excluded: [
  { host: "vdi-insider-news.example", title: "", reason: "ad", note: "Als Bericht aufgemachte Werbung eines Anbieters, ohne Kennzeichnung." },
  { host: "it-wahrheit.example", title: "", reason: "emotional", note: "Alarmierende Sprache, keine Autorin, keine Belege." } ] });
box.setAttribute("open", ""); box.querySelector(".src-excluded").setAttribute("open", ""); document.getElementById("a").append(box);
const f = trustFields(h, { trustHosts: "deyda.net\ncarlstalhood.com", blockHosts: "it-wahrheit.example" }); f.box.querySelector("details").setAttribute("open", "");
for (const t of f.box.querySelectorAll("textarea")) t.textContent = t.value;
document.getElementById("b").append(f.box);
writeFileSync(`/tmp/shot/${theme}.html`, dom.serialize());
}

// Spickzettel: das Wichtigste einer Lektion auf einer Seite – in der App zum Drucken, als Datei zum Mitnehmen.
import { renderScene, revealAll } from "./scene.js";
import { sceneOf } from "./schema.js";
import { stepLabel } from "./branch-view.js";
import { settle } from "./anim.js";
import { riskyCommand, FROM_SOURCE, RISK_NOTE } from "./lesson-commands.js";

const SVG_NS = "http://www.w3.org/2000/svg";

// Was auf den Zettel kommt, einmal gesammelt (für die Ansicht und für die Datei).
export function sheetData(lesson, extras = null) {
  const notes = (extras?.notes ?? []).map((n) => ({ step: Number.isInteger(n.step) ? n.step + 1 : 0, question: String(n.question ?? ""), answer: String(n.answer ?? "") })).filter((n) => n.question && n.answer);
  const steps = (lesson.steps ?? []).map((s, i) => ({ n: stepLabel(lesson, i), title: String(s.title ?? ""), branch: !!s.branch })); // Abzweigungen stehen beim Schritt davor (Prüfung 14)
  const commands = (lesson.steps ?? []).flatMap((s, i) => (s.commands ?? []).map((c) => ({ step: stepLabel(lesson, i), shell: String(c.shell ?? ""), code: String(c.code ?? ""), note: String(c.note ?? "") })));
  const terms = (lesson.terms ?? []).map((t) => ({ term: String(t.term ?? ""), hint: String(t.hint ?? "") }));
  const issues = (lesson.issues ?? []).map((x) => ({ title: String(x.title ?? ""), text: String(x.text ?? "") }));
  const pr = lesson.practice ?? {};
  // Prüfung einer eigenen Unterlage: veraltete Stellen ohne ausgeblendete (3.12.2026)
  const outdated = (Array.isArray(lesson.outdated) ? lesson.outdated : []).filter((x) => x && x.hidden !== true && Number.isInteger(x.step) && lesson.steps?.[x.step - 1])
    .map((x) => ({ step: stepLabel(lesson, x.step - 1), find: String(x.find ?? ""), now: String(x.now ?? ""), note: String(x.note ?? "") }));
  const practice = { requirements: (pr.requirements ?? []).map(String), pitfalls: (pr.pitfalls ?? []).map((x) => ({ symptom: String(x.symptom ?? ""), cause: String(x.cause ?? ""), fix: String(x.fix ?? "") })),
    guide: (pr.guide ?? []).map((g) => ({ title: String(g.title ?? ""), action: String(g.action ?? ""), check: String(g.check ?? ""), commands: (g.commands ?? []).map((c) => String(c.code ?? "")) })) };
  return { outdated, fromSource: ["website", "document"].includes(lesson.sourceType), title: String(lesson.title ?? ""), asOf: String(lesson.asOf ?? ""), steps, commands, terms, issues, practice, notes, hasPractice: !!(practice.requirements.length || practice.pitfalls.length || practice.guide.length) };
}

// Rahmen um das Tafelbild: Am Handy ist das Bild breiter und schiebt darin seitlich (fünfzehnte Prüfung, C-5). Nur dann ist er ein Halt für die
// Tabulatortaste (Pfeiltasten schieben, siehe keys.js); wo das Bild ganz Platz hat, ist er ein gewöhnlicher Kasten.
function rollFrame(doc, svg) {
  const box = doc.createElement("div"); box.className = "sheet-board"; box.appendChild(svg);
  const hold = { tabindex: "0", role: "group", "aria-label": "Tafelbild, seitlich schiebbar" };
  const set = (on) => { for (const [k, v] of Object.entries(hold)) { if (on) box.setAttribute(k, v); else box.removeAttribute(k); } };
  set(true);
  const RO = doc.defaultView?.ResizeObserver;
  if (RO) new RO(() => set(box.scrollWidth > box.clientWidth + 1 || doc.activeElement === box)).observe(box); // mit Fokus nie wegnehmen
  return box;
}

export function buildSheet(doc, lesson, extras = null) {
  const d = sheetData(lesson, extras);
  const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const root = el("section", "sheet"); root.id = "sheet"; root.setAttribute("aria-label", "Spickzettel");
  const title = el("h2", "hand", d.title); title.setAttribute("translate", "no"); root.appendChild(title);
  if (d.asOf) root.appendChild(el("p", "meta", `Stand ${dateOf(d.asOf)}`));
  // Tafelbild: der Schritt mit den meisten Elementen (bei Gleichstand der spätere), alles aufgedeckt
  let best = -1, most = 0;
  (lesson.steps ?? []).forEach((st, i) => { if (st.image) return; const n = sceneOf(lesson, i).elements.length; if (n >= most && n > 0) { most = n; best = i; } });
  if (best >= 0) {
    const svg = doc.createElementNS(SVG_NS, "svg"); svg.setAttribute("class", "board mini"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Tafelbild der Lektion"); svg.setAttribute("data-ui-label", ""); svg.setAttribute("translate", "no");
    renderScene(svg, sceneOf(lesson, best)); revealAll(svg); settle(svg, lesson, best);
    root.appendChild(rollFrame(doc, svg));
  }
  const part = (cls, heading) => { const s = el("div", cls); s.appendChild(el("h3", "", heading)); root.appendChild(s); return s; };
  const steps = part("sheet-steps", "Schritte");
  const ol = el("ol"); ol.setAttribute("translate", "no");
  for (const s of d.steps) {
    const last = ol.lastElementChild;
    if (s.branch && last) { const sub = last.querySelector("ul") ?? last.appendChild(el("ul")); sub.appendChild(el("li", "", `${s.n} ${s.title}`)); }
    else ol.appendChild(el("li", "", s.title));
  }
  steps.appendChild(ol);
  if (d.terms.length) {
    const box = part("sheet-terms", "Begriffe");
    const dl = el("dl"); dl.setAttribute("translate", "no");
    for (const t of d.terms) { dl.appendChild(el("dt", "", t.term)); dl.appendChild(el("dd", "", t.hint)); }
    box.appendChild(dl);
  }
  if (d.commands.length) {
    const box = part("sheet-commands", "Befehle");
    if (d.fromSource) box.appendChild(el("p", "meta source-note", FROM_SOURCE)); // wie im Reiter «Befehle»
    for (const c of d.commands) {
      // Inhalte der Lektion bleiben unübersetzt, die eigene Beschriftung «Schritt N» nicht
      const row = el("div", "sheet-command");
      const label = el("p", "meta"); label.appendChild(doc.createTextNode(`Schritt ${c.step}`));
      if (c.shell) { label.appendChild(doc.createTextNode(" · ")); const sh = el("span", "", c.shell); sh.setAttribute("translate", "no"); label.appendChild(sh); }
      row.appendChild(label);
      if (riskyCommand(c.code)) row.appendChild(el("p", "risk-note", RISK_NOTE));
      const pre = el("pre"); pre.setAttribute("translate", "no"); pre.appendChild(el("code", "", c.code)); row.appendChild(pre);
      if (c.note) { const note = el("p", "", c.note); note.setAttribute("translate", "no"); row.appendChild(note); }
      box.appendChild(row);
    }
  }
  if (d.issues.length) {
    const box = part("sheet-issues", "Aktuelle Probleme");
    for (const x of d.issues) { const p = el("p"); p.setAttribute("translate", "no"); p.appendChild(el("strong", "", x.title + (x.text ? ": " : ""))); p.appendChild(doc.createTextNode(x.text)); box.appendChild(p); }
  }
  if (d.hasPractice) {
    const box = part("sheet-practice", "In der Praxis");
    const no = (n) => { n.setAttribute("translate", "no"); return n; };
    if (d.practice.requirements.length) { box.appendChild(el("p", "meta", "Voraussetzungen und Abhängigkeiten")); const ul = no(el("ul")); for (const r of d.practice.requirements) ul.appendChild(el("li", "", r)); box.appendChild(ul); }
    if (d.practice.pitfalls.length) {
      box.appendChild(el("p", "meta", "Häufige Fehler"));
      const ul = no(el("ul"));
      for (const x of d.practice.pitfalls) { const li = el("li"); li.appendChild(el("strong", "", x.symptom)); li.appendChild(doc.createTextNode([x.cause, x.fix].filter(Boolean).map((t) => " – " + t).join(""))); ul.appendChild(li); }
      box.appendChild(ul);
    }
    if (d.practice.guide.length) {
      box.appendChild(el("p", "meta", "Schritt-für-Schritt-Anleitung"));
      if (d.fromSource && d.practice.guide.some((g) => g.commands.length)) box.appendChild(el("p", "meta source-note", FROM_SOURCE));
      const ol = el("ol"); // Inhalte einzeln unübersetzt: die Warnung dazwischen wird übersetzt
      for (const g of d.practice.guide) {
        const li = el("li"); li.appendChild(no(el("strong", "", g.title))); li.appendChild(no(el("p", "", g.action)));
        for (const c of g.commands) { if (riskyCommand(c)) li.appendChild(el("p", "risk-note", RISK_NOTE)); const pre = no(el("pre")); pre.appendChild(el("code", "", c)); li.appendChild(pre); }
        if (g.check) li.appendChild(no(el("p", "", "✓ " + g.check)));
        ol.appendChild(li);
      }
      box.appendChild(ol);
    }
  }
  if (d.notes.length) {
    const box = part("sheet-notes", "Meine Notizen");
    for (const n of d.notes) {
      const row = el("div", "sheet-note"); row.setAttribute("translate", "no");
      row.appendChild(el("p", "meta", n.question)); row.appendChild(el("p", "", n.answer)); box.appendChild(row);
    }
  }
  if (d.outdated.length) {
    const box = part("sheet-outdated", "Seit der Unterlage geändert");
    for (const x of d.outdated) {
      const p = el("p"); p.appendChild(doc.createTextNode(`Schritt ${x.step}: `));
      const t = el("span", "", `${x.find} → ${x.now}${x.note ? ". " + x.note : ""}`); t.setAttribute("translate", "no"); p.appendChild(t); box.appendChild(p);
    }
  }
  return root;
}

// 2026-11-28 → 28.11.2026; alles andere bleibt, wie es ist
const dateOf = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join(".") : iso);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Eigenständige Datei ohne Skripte; alle Inhalte sind maskiert. labels: Überschriften in der Sprache der Oberfläche.
// Schritte als Liste; Abzweigungen als Unterliste beim Schritt davor («2a …»)
function stepsHtml(steps) {
  let out = "", open = false;
  steps.forEach((s, i) => {
    if (s.branch && i > 0) { out += `${open ? "" : "<ul>"}<li>${esc(s.n)} ${esc(s.title)}</li>`; open = true; return; }
    if (i > 0) out += `${open ? "</ul>" : ""}</li>`;
    open = false; out += `<li>${esc(s.title)}`;
  });
  return steps.length ? `${out}${open ? "</ul>" : ""}</li>` : "";
}
export function sheetHtml(lesson, labels = {}, lang = "de", extras = null) {
  const L = { outdated: "Seit der Unterlage geändert", steps: "Schritte", terms: "Begriffe", commands: "Befehle", issues: "Aktuelle Probleme", step: "Schritt", asOf: "Stand", practice: "In der Praxis", requirements: "Voraussetzungen und Abhängigkeiten", pitfalls: "Häufige Fehler", guide: "Schritt-für-Schritt-Anleitung", notes: "Meine Notizen", fromSource: FROM_SOURCE, risk: RISK_NOTE, ...labels };
  const d = sheetData(lesson, extras);
  const warn = (code) => (riskyCommand(code) ? `<p><strong>${esc(L.risk)}</strong></p>` : ""), source = d.fromSource ? `<p class="m">${esc(L.fromSource)}</p>` : ""; // Prüfhinweis und Warnung wie in der App
  const out = [`<!DOCTYPE html><html lang="${lang === "en" ? "en" : "de"}"><head><meta charset="utf-8"><title>${esc(d.title)}</title>`,
    "<style>body{font:15px/1.45 system-ui,sans-serif;max-width:46em;margin:2em auto;padding:0 1em;color:#111}h1{font-size:1.5em;margin:0 0 .2em}h2{font-size:1.05em;margin:1.2em 0 .3em;border-bottom:1px solid #999}pre{background:#f2f2f2;padding:.5em .7em;white-space:pre-wrap;word-break:break-word;margin:.2em 0}dt{font-weight:600}dd{margin:0 0 .4em 1em}.m{color:#555;font-size:.85em;margin:.6em 0 0}</style></head><body>",
    `<h1>${esc(d.title)}</h1>`, d.asOf ? `<p class="m">${esc(L.asOf)} ${esc(dateOf(d.asOf))}</p>` : "",
    `<h2>${esc(L.steps)}</h2><ol>${stepsHtml(d.steps)}</ol>`];
  if (d.terms.length) out.push(`<h2>${esc(L.terms)}</h2><dl>${d.terms.map((t) => `<dt>${esc(t.term)}</dt><dd>${esc(t.hint)}</dd>`).join("")}</dl>`);
  if (d.commands.length) out.push(`<h2>${esc(L.commands)}</h2>${source}${d.commands.map((c) => `<p class="m">${esc(L.step)} ${c.step}${c.shell ? " · " + esc(c.shell) : ""}</p>${warn(c.code)}<pre>${esc(c.code)}</pre>${c.note ? `<p>${esc(c.note)}</p>` : ""}`).join("")}`);
  if (d.issues.length) out.push(`<h2>${esc(L.issues)}</h2>${d.issues.map((x) => `<p><strong>${esc(x.title)}</strong>${x.text ? ": " + esc(x.text) : ""}</p>`).join("")}`);
  if (d.hasPractice) {
    out.push(`<h2>${esc(L.practice)}</h2>`);
    if (d.practice.requirements.length) out.push(`<p class="m">${esc(L.requirements)}</p><ul>${d.practice.requirements.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`);
    if (d.practice.pitfalls.length) out.push(`<p class="m">${esc(L.pitfalls)}</p><ul>${d.practice.pitfalls.map((x) => `<li><strong>${esc(x.symptom)}</strong>${[x.cause, x.fix].filter(Boolean).map((t) => " – " + esc(t)).join("")}</li>`).join("")}</ul>`);
    if (d.practice.guide.length) out.push(`<p class="m">${esc(L.guide)}</p>${d.practice.guide.some((g) => g.commands.length) ? source : ""}<ol>${d.practice.guide.map((g) => `<li><strong>${esc(g.title)}</strong><p>${esc(g.action)}</p>${g.commands.map((c) => `${warn(c)}<pre>${esc(c)}</pre>`).join("")}${g.check ? `<p>✓ ${esc(g.check)}</p>` : ""}</li>`).join("")}</ol>`);
  }
  if (d.notes.length) out.push(`<h2>${esc(L.notes)}</h2>${d.notes.map((n) => `<p class="m">${esc(n.question)}</p><p>${esc(n.answer)}</p>`).join("")}`);
  if (d.outdated.length) out.push(`<h2>${esc(L.outdated)}</h2>${d.outdated.map((x) => `<p>${esc(L.step)} ${esc(x.step)}: ${esc(x.find)} → ${esc(x.now)}${x.note ? ". " + esc(x.note) : ""}</p>`).join("")}`);
  out.push("</body></html>");
  return out.join("");
}

// Dateiname aus dem Titel: nur Kleinbuchstaben, Ziffern und Bindestriche.
export const sheetFilename = (title) => `spickzettel-${String(title ?? "").toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "lektion"}.html`;

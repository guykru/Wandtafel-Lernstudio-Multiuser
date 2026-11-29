// Lektionen als Liste: bei vielen Lektionen übersichtlicher als das Netz der Landkarte.
import { topicTree } from "./map.js";

export const LIST_SORTS = [["topic", "Nach Thema"], ["title", "Titel"], ["recent", "Zuletzt gelernt"], ["progress", "Fortschritt"]];

const stepsOf = (l) => (Array.isArray(l.steps) ? l.steps.length : 0);
// Gesehene Schritte, begrenzt auf die Schritte, die es noch gibt.
export const seenCount = (l, progress) => new Set((progress?.[l.id]?.seen ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < stepsOf(l))).size;
export const share = (l, progress) => (stepsOf(l) ? seenCount(l, progress) / stepsOf(l) : 0);

// Tag in der Zeit des Geräts, z. B. 27.11.2026
const localDay = (iso) => { const d = new Date(iso || ""); const two = (n) => String(n).padStart(2, "0"); return Number.isNaN(d.getTime()) ? "–" : `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`; };

export function sortLessons(lessons, progress = {}, sort = "title") {
  const byTitle = (a, b) => String(a.title ?? "").localeCompare(String(b.title ?? ""), "de", { sensitivity: "base" });
  const list = [...lessons];
  if (sort === "progress") return list.sort((a, b) => share(b, progress) - share(a, progress) || byTitle(a, b));
  if (sort === "recent") return list.sort((a, b) => String(progress[b.id]?.lastVisit ?? "").localeCompare(String(progress[a.id]?.lastVisit ?? "")) || byTitle(a, b));
  return list.sort(byTitle);
}

export function buildList(doc, { lessons, progress = {}, sort = "title", onOpen = () => {} }) {
  const el = (tag, text, attrs = {}) => { const n = doc.createElement(tag); if (text !== undefined) n.textContent = text; for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const table = el("table", undefined, { class: "lessonlist", "aria-label": "Lektionen" });
  const head = el("tr");
  for (const t of ["Lektion", "Art", "Gesehen", "Zuletzt gelernt"]) head.appendChild(el("th", t, { scope: "col" }));
  const thead = el("thead"); thead.appendChild(head); table.appendChild(thead);
  const body = el("tbody");
  for (const l of sortLessons(lessons, progress, sort)) {
    const tr = el("tr");
    const btn = el("button", String(l.title ?? ""), { type: "button", class: "linklike", translate: "no", "data-id": l.id });
    btn.addEventListener("click", () => onOpen(l.id));
    const first = el("td"); first.appendChild(btn); tr.appendChild(first);
    tr.appendChild(el("td", l.status === "researched" ? "Recherchiert" : "Schnellversion"));
    tr.appendChild(el("td", `${seenCount(l, progress)} / ${stepsOf(l)}`));
    tr.appendChild(el("td", localDay(progress[l.id]?.lastVisit)));
    body.appendChild(tr);
  }
  table.appendChild(body);
  return table;
}

// Liste nach Thema: Hauptthema, darunter eingerückt die Unterthemen – dieselbe Zuordnung wie auf der Karte.
// due: Map Lektion → Zahl fälliger Karten (nur Modus «Lernen»). closed: Set zugeklappter Themen; es gehört dem Aufrufer und überlebt so das Neuzeichnen.
export function buildTopicList(doc, { lessons, edges = [], progress = {}, due = null, closed = new Set(), onOpen = () => {} }) {
  const el = (tag, text, attrs = {}) => { const n = doc.createElement(tag); if (text !== undefined) n.textContent = text; for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  // data-id auf jedem Knopf (eindeutig): daran findet die Landkarte nach dem Neuzeichnen den Knopf mit dem Tastaturfokus wieder.
  const titleBtn = (l, key = l.id) => { const b = el("button", String(l.title ?? ""), { type: "button", class: "linklike", translate: "no", "data-id": key }); b.addEventListener("click", () => onOpen(l.id)); return b; };
  const item = (n) => {
    const l = n.lesson, li = el("li", undefined, { "data-id": l.id });
    const row = el("div", undefined, { class: "topic-row" });
    const sub = n.children.length || n.refs.length ? el("ul") : null;
    if (sub) {
      const toggle = el("button", undefined, { type: "button", class: "topic-toggle", "data-act": "topic-toggle", "data-id": `toggle:${l.id}` });
      const set = () => { const shut = closed.has(l.id); sub.hidden = shut; toggle.setAttribute("aria-expanded", shut ? "false" : "true"); toggle.setAttribute("aria-label", shut ? "Unterthemen zeigen" : "Unterthemen verbergen"); toggle.textContent = shut ? "▸" : "▾"; };
      toggle.addEventListener("click", () => { if (closed.has(l.id)) closed.delete(l.id); else closed.add(l.id); set(); });
      set(); row.appendChild(toggle);
    } else row.appendChild(el("span", undefined, { class: "topic-toggle", "aria-hidden": "true" }));
    row.appendChild(titleBtn(l));
    row.appendChild(el("span", `${seenCount(l, progress)} / ${stepsOf(l)} gesehen`, { class: "meta" }));
    if (n.children.length) row.appendChild(el("span", n.children.length === 1 ? "1 Unterthema" : `${n.children.length} Unterthemen`, { class: "meta" }));
    const d = due?.get(l.id) ?? 0;
    if (d > 0) row.appendChild(el("span", d === 1 ? "1 Karte fällig" : `${d} Karten fällig`, { class: "meta topic-due" }));
    li.appendChild(row);
    if (sub) {
      for (const k of n.children) sub.appendChild(item(k));
      // Verweise: das Thema hängt schon an anderer Stelle – hier nur markiert, damit man es nicht für ein zweites hält.
      for (const r of n.refs) {
        const ref = el("li", undefined, { class: "topic-ref", "data-ref": r.lesson.id });
        const line = el("div", undefined, { class: "topic-row" });
        line.append(el("span", "↪", { class: "topic-toggle", "aria-hidden": "true" }), titleBtn(r.lesson, `ref:${l.id}:${r.lesson.id}`));
        if (r.home) { const home = el("span", String(r.home.title ?? ""), { translate: "no" }); const note = el("span", undefined, { class: "meta" }); note.append(el("span", "steht schon unter:"), " ", home); line.appendChild(note); }
        else line.appendChild(el("span", "ist schon ein eigenes Hauptthema", { class: "meta" }));
        ref.appendChild(line); sub.appendChild(ref);
      }
      li.appendChild(sub);
    }
    return li;
  };
  const top = el("ul", undefined, { class: "topiclist", "aria-label": "Lektionen nach Thema" });
  for (const n of topicTree(lessons, edges)) top.appendChild(item(n));
  return top;
}

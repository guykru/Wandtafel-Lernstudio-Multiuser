// Lektionen als Liste: bei vielen Lektionen übersichtlicher als das Netz der Wandtafel.
import { topicTree } from "./map.js";
import { isResearched, isVerifiedDoc } from "./schema.js";
import { stepCount, seenSteps } from "./step-count.js";
import { daysText } from "./fade.js";
import { researchedText } from "./cross-live.js";

export const LIST_SORTS = [["topic", "Nach Thema"], ["title", "Titel"], ["recent", "Zuletzt gelernt"], ["progress", "Fortschritt"]];

const stepsOf = stepCount; // wie die Lektion sie zeigt: höchstens 16, ohne unbrauchbare (Prüfung 8)
// Gesehene Schritte, begrenzt auf die Schritte, die es noch gibt.
export const seenCount = (l, progress) => seenSteps(l, progress?.[l.id]?.seen);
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

// Kleiner DOM-Helfer für beide Listen: Element mit Text und Attributen.
const maker = (doc) => (tag, text, attrs = {}) => { const n = doc.createElement(tag); if (text !== undefined) n.textContent = text; for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const trashBtn = (el, l, onDelete) => { const b = el("button", "Löschen", { type: "button", class: "row-delete", "data-act": "row-delete", "data-id": `delete:${l.id}`, "aria-label": `Lektion löschen: ${String(l.title ?? "")}`, title: "Lektion löschen" }); b.addEventListener("click", () => onDelete(l.id, String(l.title ?? ""))); return b; };
export function buildList(doc, { lessons, progress = {}, sort = "title", onOpen = () => {}, onDelete = null }) {
  const el = maker(doc);
  const table = el("table", undefined, { class: "lessonlist", "aria-label": "Lektionen" });
  const head = el("tr");
  for (const t of ["Lektion", "Art", "Gesehen", "Zuletzt gelernt"]) head.appendChild(el("th", t, { scope: "col" }));
  if (onDelete) head.appendChild(el("th", undefined, { scope: "col", "aria-label": "Löschen" }));
  const thead = el("thead"); thead.appendChild(head); table.appendChild(thead);
  const body = el("tbody");
  for (const l of sortLessons(lessons, progress, sort)) {
    const tr = el("tr");
    const btn = el("button", String(l.title ?? ""), { type: "button", class: "linklike", translate: "no", "data-id": l.id });
    btn.addEventListener("click", () => onOpen(l.id));
    const first = el("td"); first.appendChild(btn); tr.appendChild(first);
    tr.appendChild(el("td", (isResearched(l) || isVerifiedDoc(l) ? researchedText(l) : "Schnellversion")
      + (l.sourceType === "document" ? " · eigene Unterlage" : l.sourceType === "website" ? " · aus Website" : "")));
    tr.appendChild(el("td", `${seenCount(l, progress)} / ${stepsOf(l)}`));
    tr.appendChild(el("td", localDay(progress[l.id]?.lastVisit)));
    if (onDelete) { const td = el("td"); td.appendChild(trashBtn(el, l, onDelete)); tr.appendChild(td); }
    body.appendChild(tr);
  }
  table.appendChild(body);
  return table;
}

// Liste nach Thema: Hauptthema, darunter eingerückt die Unterthemen – dieselbe Zuordnung wie auf der Karte.
// due: Map Lektion → Zahl fälliger Karten (nur Modus «Lernen»). closed: Set zugeklappter Themen; es gehört dem Aufrufer und überlebt so das Neuzeichnen.
// pick: { has(id), toggle(id) } – im Löschmodus bekommt jede Zeile ein Kästchen zum Markieren.
export function buildTopicList(doc, { lessons, edges = [], progress = {}, due = null, closed = new Set(), onOpen = () => {}, pick = null, onDelete = null, fade = null, onRefresh = null }) {
  const el = maker(doc);
  let n = 0; const uid = () => `topic-${++n}`; // Kennungen für aria-labelledby / aria-describedby, eindeutig innerhalb der Liste
  const subList = () => el("ul", undefined, { role: "list" }); // role: Safari lässt die Listen-Ansage sonst weg, sobald list-style fehlt
  // data-id auf jedem Knopf (eindeutig): daran findet die Wandtafel nach dem Neuzeichnen den Knopf mit dem Tastaturfokus wieder.
  const titleBtn = (l, key = l.id) => { const b = el("button", String(l.title ?? "").trim() || String(l.topic ?? "").trim() || "(ohne Titel)", { type: "button", class: "linklike", translate: "no", "data-id": key, id: uid() }); b.addEventListener("click", () => onOpen(l.id)); return b; };
  const item = (node) => {
    const l = node.lesson, li = el("li", undefined, { "data-id": l.id });
    const row = el("div", undefined, { class: "topic-row" }), main = el("div", undefined, { class: "topic-main" });
    const sub = node.children.length || node.refs.length ? subList() : null;
    const title = titleBtn(l);
    if (sub) {
      const toggle = el("button", undefined, { type: "button", class: "topic-toggle", "data-act": "topic-toggle", "data-id": `toggle:${l.id}`, id: uid() });
      toggle.setAttribute("aria-labelledby", `${toggle.id} ${title.id}`); // «Unterthemen verbergen» + Titel: so ist klar, zu welchem Thema der Knopf gehört
      const what = node.children.length ? "Unterthemen" : "Verweise"; toggle.setAttribute("data-what", what); // Grundtext für die Suche in map-view.js (Nachprüfung 8)
      const set = () => { const shut = closed.has(l.id); sub.hidden = shut; toggle.setAttribute("aria-expanded", shut ? "false" : "true"); toggle.setAttribute("aria-label", `${what} ${shut ? "zeigen" : "verbergen"}`); toggle.textContent = shut ? "▸" : "▾"; };
      toggle.addEventListener("click", () => { if (closed.has(l.id)) closed.delete(l.id); else closed.add(l.id); set(); });
      set(); row.appendChild(toggle);
    } else { closed.delete(l.id); row.appendChild(el("span", undefined, { class: "topic-toggle", "aria-hidden": "true" })); } // ohne Unterthemen nichts zuklappen: kommt später eines dazu, ist es sichtbar
    if (pick) {
      const box = el("input", undefined, { type: "checkbox", "data-act": "pick", "data-id": `pick:${l.id}`, id: uid(), "aria-label": "Zum Löschen markieren" });
      box.setAttribute("aria-labelledby", `${box.id} ${title.id}`); box.checked = pick.has(l.id);
      box.addEventListener("change", () => pick.toggle(l.id));
      main.appendChild(box);
    }
    main.appendChild(title);
    // Mockup A: Zahl der Unterthemen und fällige Karten als Abzeichen, rechts Balken und «gesehen / Schritte»
    const k = node.children.length;
    if (k) { const b = el("span", String(k), { class: "badge topic-subs" }); b.appendChild(el("span", k === 1 ? " Unterthema" : " Unterthemen", { class: "sr-only" })); main.appendChild(b); }
    if (l.sourceType === "document") main.appendChild(el("span", "eigene Unterlage", { class: "badge topic-own" }));
    const d = due?.get(l.id) ?? 0;
    if (d > 0) main.appendChild(el("span", d === 1 ? "1 Karte fällig" : `${d} Karten fällig`, { class: "badge topic-due" }));
    const fd = fade?.get?.(l.id); // «Verblassende Kreide»: Stand als Text, bei Verblasst/Fast weg dazu «Auffrischen» (eine kurze Runde nur zu dieser Lektion)
    if (fd) {
      main.appendChild(el("span", `${fd.label} · ${daysText(fd.days)}`, { class: "badge topic-fade", "data-fade": fd.key })); // der Tag steht sichtbar da: Tastatur und Touch erreichen kein title
      if (fd.level && fd.cards > 0 && onRefresh && !pick) main.appendChild(el("button", "Auffrischen", { type: "button", class: "fade-refresh", "data-act": "fade-refresh", "data-id": `refresh:${l.id}`, "aria-label": `Auffrischen: ${String(l.title ?? "")}` })).addEventListener("click", () => onRefresh(l.id));
    }
    const seenN = seenCount(l, progress), all = stepsOf(l);
    if (all > 0 && seenN >= all) row.classList.add("done");
    const bar = el("span", undefined, { class: "topic-bar", "aria-hidden": "true" }), fill = el("i");
    fill.style.width = `${all ? Math.round((seenN / all) * 100) : 0}%`; bar.appendChild(fill);
    const count = el("span", `${seenN} / ${all}`, { class: "meta topic-count" }); count.appendChild(el("span", " gesehen", { class: "sr-only" }));
    row.append(main, bar, count); if (onDelete && !pick) row.appendChild(trashBtn(el, l, onDelete)); li.appendChild(row);
    if (sub) {
      for (const k of node.children) sub.appendChild(item(k));
      // Verweise: das Thema hängt schon an anderer Stelle – hier nur markiert, damit man es nicht für ein zweites hält.
      for (const r of node.refs) {
        const ref = el("li", undefined, { class: "topic-ref", "data-ref": r.lesson.id });
        const line = el("div", undefined, { class: "topic-row" }), inner = el("div", undefined, { class: "topic-main" });
        const btn = titleBtn(r.lesson, `ref:${l.id}:${r.lesson.id}`), note = el("span", undefined, { class: "meta", id: uid() });
        btn.setAttribute("aria-describedby", note.id); // die Markierung ist nicht nur Kursivschrift: der Knopf sagt, wo das Thema steht
        if (r.home) { const home = el("span", String(r.home.title ?? ""), { translate: "no" }); note.append(el("span", "steht schon unter:"), " ", home); }
        else note.textContent = "ist schon ein eigenes Hauptthema";
        inner.append(btn, note);
        line.append(el("span", "↪", { class: "topic-toggle", "aria-hidden": "true" }), inner);
        ref.appendChild(line); sub.appendChild(ref);
      }
      li.appendChild(sub);
    }
    return li;
  };
  const ids = new Set((lessons ?? []).map((l) => l.id));
  for (const id of [...closed]) if (!ids.has(id)) closed.delete(id); // gelöschte Lektionen vergessen
  const top = el("ul", undefined, { class: "topiclist", role: "list", "aria-label": "Lektionen nach Thema" });
  for (const t of topicTree(lessons, edges)) top.appendChild(item(t));
  return top;
}

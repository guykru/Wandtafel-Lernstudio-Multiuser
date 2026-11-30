// Schnellsuche (Cmd+K / Ctrl+K): eine Lektion von überall finden und öffnen. Treffer im Titel zuerst, dann im Inhalt (search.js).
// lessons(), extras(): der aktuelle Stand. open(id, step): Lektion öffnen (step = Schritt des Treffers oder null).
import { searchContent, findAt } from "./search.js";
import { suggestItem } from "./suggest.js";

const MAX = 8;
// Treffer für eine Eingabe: zuerst im Titel, dann im Inhalt; ohne Eingabe die ersten Lektionen nach Titel.
// Kurzer Hinweis, in dem die Fundstelle vorne steht (die Zeile wird abgeschnitten): hint und wo darin der Treffer ist.
function near(h) {
  if (!h) return { hint: "" };
  if (!Number.isInteger(h.at) || h.at <= 20) return { hint: h.text, hintAt: h.at, hintLen: h.len };
  // an einer Wort- oder Pfadgrenze kurz vor der Fundstelle beginnen, sonst hart 12 Zeichen davor
  const cut = Math.max(...[" ", "\\", "/", "-"].map((c) => h.text.lastIndexOf(c, h.at - 1)).filter((i) => i >= h.at - 24));
  const from = Number.isFinite(cut) && cut >= 0 ? cut + 1 : h.at - 12;
  return { hint: `…${h.text.slice(from)}`, hintAt: h.at - from + 1, hintLen: h.len };
}
export function findLessons(lessons, extras, query) {
  const q = String(query ?? "").trim().toLowerCase();
  const all = [...lessons].filter((l) => l && typeof l === "object").sort((a, b) => String(a.title).localeCompare(String(b.title), "de"));
  if (!q) return all.slice(0, MAX).map((l) => ({ id: l.id, title: String(l.title ?? "Lektion"), step: null, hint: "" }));
  const byTitle = all.filter((l) => findAt(String(l.title ?? ""), q) >= 0).map((l) => ({ id: l.id, title: String(l.title ?? "Lektion"), step: null, hint: "" }));
  const seen = new Set(byTitle.map((r) => r.id));
  const inside = searchContent(all, extras, q).filter((r) => !seen.has(r.id)).slice(0, 3) // Titel zuerst; aus dem Inhalt höchstens drei, gekennzeichnet
    .map((r) => ({ id: r.id, title: r.title || "Lektion", step: r.hits[0]?.step ?? null, where: r.hits[0]?.where ?? "", ...near(r.hits[0]), inContent: true }));
  return [...byTitle, ...inside].slice(0, MAX);
}
export function createQuickOpen({ h, doc, lessons, extras = () => ({}), open }) {
  let items = [], at = 0, back = null;
  const input = h("input", { type: "search", id: "quick-input", role: "combobox", "aria-expanded": "true", "aria-controls": "quick-list", "aria-autocomplete": "list", "aria-label": "Lektion suchen", placeholder: "Lektion oder Begriff suchen", autocomplete: "off" });
  const list = h("ul", { id: "quick-list", role: "listbox", "aria-label": "Treffer" });
  const status = h("p", { class: "meta", role: "status" });
  const panel = h("div", { class: "quick-panel" }, input, list, status, h("p", { class: "meta", text: "↑ ↓ wählen · Enter öffnen · Escape schliessen" }));
  const node = h("div", { id: "quick-open", role: "dialog", "aria-modal": "true", "aria-label": "Schnellsuche" }, panel);
  node.hidden = true;

  const find = (query) => findLessons(lessons(), extras(), query);
  function mark() {
    [...list.children].forEach((li, i) => li.setAttribute("aria-selected", i === at ? "true" : "false"));
    if (list.children[at]) input.setAttribute("aria-activedescendant", list.children[at].id); else input.removeAttribute("aria-activedescendant");
    list.children[at]?.scrollIntoView?.({ block: "nearest" });
  }
  function draw() {
    items = find(input.value); at = 0;
    list.replaceChildren(...items.map((r, i) => suggestItem(h, items, i, `quick-opt-${i}`, () => choose(i))));
    status.textContent = items.length ? "" : (input.value.trim() ? "Nichts gefunden." : "Noch keine Lektionen.");
    mark();
  }
  function hide(refocus = true) {
    if (node.hidden) return;
    node.hidden = true; input.blur();
    if (refocus && back?.isConnected) back.focus?.({ preventScroll: true });
    back = null;
  }
  function choose(i) { const r = items[i]; if (!r) return; hide(false); open(r.id, r.step); }
  input.addEventListener("input", draw);
  node.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); hide(); }
    else if (ev.key === "Tab") { ev.preventDefault(); input.focus(); } // der Fokus bleibt im Feld
    else if (ev.key === "Enter") { ev.preventDefault(); choose(at); }
    else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); if (items.length) { at = (at + (ev.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; mark(); } }
  });
  node.addEventListener("click", (ev) => { if (ev.target === node) hide(); }); // Klick neben das Feld schliesst
  return {
    node, hide,
    isOpen: () => !node.hidden,
    show() { if (!node.hidden) { input.focus(); return; } back = doc.activeElement; input.value = ""; node.hidden = false; draw(); input.focus(); },
  };
}

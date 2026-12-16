// Schnellsuche (Cmd+K / Ctrl+K): eine Lektion von überall finden und öffnen, seit Idee 9 auch Aktionen der App. Treffer im Titel zuerst, dann im Inhalt (search.js).
// lessons(), extras(): der aktuelle Stand. open(id, step): Lektion öffnen (step = Schritt des Treffers oder null).
import { searchContent, findAt } from "./search.js";
import { suggestItem } from "./suggest.js";
// Das englische Wörterbuch (243 KB) wird erst beim ersten Öffnen der Schnellsuche geladen, nicht beim Start (Vorschlag 10, 16.12.2026).
let EN = new Map(), enLoad = null;
export const loadEnglishNames = () => (enLoad ??= import("./i18n-en.js").then((m) => { EN = m.EN; }, () => { enLoad = null; }));

const MAX = 8;
// Aktionen (Idee 9, 6.12.2026): Cmd+K findet auch Befehle der App. Jede drückt einen Knopf, den es in der Ansicht gerade gibt,
// oder wechselt die Ansicht. Was Claude aufruft, fragt wie bisher selbst nach (z. B. «Neu erzeugen»).
export const ACTIONS = [
  ["Wiedergabe oder Pause", '[data-act="play"]'], ["Vollbild der Lektion", '[data-act="focus"]'], ["Ganzer Bildschirm (Browser)", '[data-act="fullscreen"]'],
  ["Vergleichen mit …", '[data-act="compare"]'], ["Gesamtbild zeigen", '[data-act="overview"]'], ["Ablauf abspielen", '[data-act="flow"]'],
  ["Spickzettel", '[data-act="sheet"]'], ["Teilen", '[data-act="share"]'], ["Am Stück anhören", '[data-act="listen-all"]'], ["Neu erzeugen", '[data-act="regenerate"]'],
  ["Modus Lernen", '[data-purpose="learn"]'], ["Modus Entdecken", '[data-purpose="explore"]'], ["So funktioniert die App", '[data-act="intro"]'], ["Fragebogen ausfüllen", '[data-act="profile-quiz"], [data-act="profile-invite-start"]'],
  ["Wandtafel", "#karte"], ["Karteikarten", "#karten"], ["Einstellungen", "#profil"],
];
// Nicht angeboten wird, was nichts täte: die Ansicht, in der man schon ist (ohne # ist es die Wandtafel), und der schon gewählte Modus (Prüfung 6).
const usable = (doc, sel) => { if (sel.startsWith("#")) return (doc.defaultView?.location.hash || "#karte") !== sel; const n = doc.querySelector(sel); return !!n && !n.disabled && !n.closest("[hidden]") && n.getAttribute("aria-disabled") !== "true" && !(sel.startsWith("[data-purpose") && n.getAttribute("aria-pressed") === "true"); };
// Passende Aktionen zu einer Eingabe (am Wortanfang wie die Suche); ohne Eingabe keine, damit die Lektionen oben bleiben.
export function findActions(doc, query) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return [];
  return ACTIONS.filter(([label, sel]) => (findAt(label, q) >= 0 || findAt(EN.get(label) ?? "", q) >= 0) && usable(doc, sel)) // zuerst der Name, dann erst die Suche im Dokument
    .slice(0, 4).map(([label, sel]) => ({ action: sel, title: label }));
}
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
// «Neue Lektion zu …»: zur Wandtafel, Eingabe öffnen und das Thema eintragen. Erzeugt wird erst mit «Lektion erstellen» (kostet Claude).
export async function prefillNewLesson(doc, topic, wait = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const win = doc.defaultView;
  if (win.location.hash !== "#karte") win.location.hash = "#karte";
  for (let i = 0; i < 100 && !doc.getElementById("new-topic"); i++) await wait(20);
  const field = doc.getElementById("new-topic"), form = doc.getElementById("new-form");
  if (!field) return false;
  if (form?.hidden) doc.querySelector('[data-act="new-lesson"]')?.click();
  field.value = topic; field.dispatchEvent(new win.Event("input", { bubbles: true }));
  const go = form?.querySelector('button[type="submit"]');
  (go ?? field).focus?.();
  return true;
}
export function createQuickOpen({ h, doc, lessons, extras = () => ({}), open, create = (topic) => prefillNewLesson(doc, topic) }) {
  let items = [], at = 0, back = null;
  const input = h("input", { type: "search", id: "quick-input", role: "combobox", "aria-expanded": "true", "aria-controls": "quick-list", "aria-autocomplete": "list", "aria-label": "Lektion oder Aktion suchen", placeholder: "Lektion, Begriff oder Aktion suchen", autocomplete: "off" });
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
  // Eine Aktion: Text wird übersetzt (kein translate="no"); vor der ersten steht «Aktionen», vor der ersten Lektion danach «Lektionen».
  const actionItem = (r, i) => h("li", { id: `quick-opt-${i}`, role: "option", class: "quick-action", onclick: () => choose(i) },
    i === 0 ? h("span", { class: "suggest-group", "aria-hidden": "true", text: "Aktionen" }) : null, h("span", { class: "quick-title", text: r.title }));
  const newItem = (r, i) => h("li", { id: `quick-opt-${i}`, role: "option", class: "quick-action quick-new", onclick: () => choose(i) },
    h("span", { class: "quick-title", text: `Neue Lektion zu «${r.topic}»` })); // übersetzt über ein Muster; das Thema bleibt, wie es ist
  function draw() {
    const acts = findActions(doc, input.value), q = input.value.trim();
    const found = find(input.value).slice(0, Math.max(3, MAX - acts.length));
    items = [...acts, ...found, ...(q ? [{ create: true, topic: q.slice(0, 120) }] : [])]; at = 0;
    list.replaceChildren(...items.map((r, i) => (r.action ? actionItem(r, i) : r.create ? newItem(r, i) : suggestItem(h, items, i, `quick-opt-${i}`, () => choose(i)))));
    const firstLesson = list.children[acts.length]; if (acts.length && firstLesson && !items[acts.length]?.create && !items[acts.length]?.inContent) firstLesson.prepend(h("span", { class: "suggest-group", "aria-hidden": "true", text: "Lektionen" }));
    status.textContent = items.some((r) => !r.create) ? "" : (input.value.trim() ? "Nichts gefunden." : "Noch keine Lektionen.");
    mark();
  }
  // Nachzeichnen ohne die Auswahl zu verlieren (Prüfung PR 268, B-6): derselbe Treffer bleibt gewählt, wenn es ihn noch gibt.
  const keyOf = (r) => (r ? `${r.action ?? ""}|${r.create ? "+" : ""}|${r.id ?? ""}|${r.step ?? ""}` : null);
  function redraw() { const k = keyOf(items[at]); draw(); const i = items.findIndex((r) => keyOf(r) === k); if (i > 0) { at = i; mark(); } }
  function hide(refocus = true) {
    if (node.hidden) return;
    node.hidden = true; input.blur();
    if (refocus && back?.isConnected) back.focus?.({ preventScroll: true });
    back = null;
  }
  function choose(i) {
    const r = items[i]; if (!r) return;
    if (r.action) { hide(false); if (r.action.startsWith("#")) doc.defaultView.location.hash = r.action; else { const n = doc.querySelector(r.action); n?.closest("details")?.setAttribute("open", ""); n?.click(); if (n && doc.activeElement === doc.body) n.focus?.(); } return; }
    if (r.create) { hide(false); create?.(r.topic); return; }
    hide(false); open(r.id, r.step);
  }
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
    show() {
      loadEnglishNames().then(() => { if (!node.hidden && input.value.trim()) redraw(); }); // englische Namen: mit Eingabe neu zeichnen
      if (!node.hidden) { input.focus(); return; } back = doc.activeElement; input.value = ""; node.hidden = false; draw(); input.focus(); },
  };
}

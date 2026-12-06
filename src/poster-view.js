// Wissensposter auf der Wandtafel (Ideen-Paket 4, Idee 10) und «Wo bin ich?» in der Lektion (Idee 14).
import { buildPoster, renderPoster, posterTopics, topicMembers, hereKeys, fitLabels, POSTER } from "./poster.js";
import { flat } from "./explain.js";
import { sceneOf, GRID } from "./schema.js";

const KEY = "wandtafel.posterTopic", MINI = "wandtafel.whereMini";
const store = (win, k, v) => { try { if (v === undefined) return win.localStorage.getItem(k); win.localStorage.setItem(k, v); } catch { /* nur Komfort */ } return null; };

// Knopf «Als Poster» und Bereich darunter. create(t): eine Lektion zu einem fehlenden Begriff anlegen (Eingabefeld der Wandtafel).
export function posterPart(ctx, { create }) {
  const { h, doc, win, state, allLessons, openLesson, downloads, messageOf } = ctx, tr = (t) => ctx.translator?.text(t) ?? t;
  let scale = 1, topicId = store(win, KEY);
  const box = h("section", { id: "poster", class: "note poster-wrap", "aria-label": "Wissensposter" }); box.hidden = true;
  const button = h("button", { type: "button", "data-act": "poster", "aria-expanded": "false", text: "Als Poster", onclick: () => (box.hidden ? open() : close()) });
  const msg = h("p", { class: "meta", role: "status" });
  const close = () => { box.hidden = true; box.replaceChildren(); button.setAttribute("aria-expanded", "false"); button.focus({ preventScroll: true }); };
  const draw = (focusSel = null) => {
    const lessons = allLessons(), topics = posterTopics(lessons, state.edges ?? []);
    if (!topics.length) { box.replaceChildren(h("p", { text: "Noch keine Lektion mit Tafel für ein Poster." }), h("div", { class: "controls" }, h("button", { type: "button", "data-act": "poster-close", text: "Schliessen", onclick: close }))); return; }
    if (!topics.some((l) => l.id === topicId)) topicId = topics[0].id;
    const { root, members } = topicMembers(lessons, state.edges ?? [], topicId), poster = buildPoster(members, { known: lessons });
    const title = `${flat(root.title)} · ${members.length === 1 ? "1 Lektion" : `${members.length} Lektionen`}`;
    const sel = h("select", { "data-act": "poster-topic", "aria-label": "Thema des Posters" }, ...topics.map((l) => h("option", { value: l.id, text: flat(l.title) })));
    sel.value = topicId; sel.addEventListener("change", () => { topicId = sel.value; store(win, KEY, topicId); draw('[data-act="poster-topic"]'); });
    const pick = (n) => {
      if (n.missing) { close(); create(n.term ?? n.label); }
      else if (allLessons().some((l) => l.id === n.lesson)) openLesson(n.lesson, { play: false, startAt: n.step });
      else { draw(); msg.textContent = "Diese Lektion gibt es nicht mehr. Das Poster ist neu gezeichnet."; } // inzwischen gelöscht (Prüfung 6)
    };
    const svg = renderPoster(doc, poster, { title, onPick: pick, label: `Wissensposter: ${flat(root.title)}`, tr });
    svg.style.width = `${Math.round((POSTER.pad * 2 + POSTER.cols * POSTER.cellW) * scale)}px`;
    const zoomBy = (f) => { scale = Math.min(2, Math.max(0.5, scale * f)); svg.style.width = `${Math.round((POSTER.pad * 2 + POSTER.cols * POSTER.cellW) * scale)}px`; };
    const save = downloads ? h("button", { type: "button", "data-act": "poster-save", text: "Als Bild herunterladen", onclick: async () => {
      const printable = renderPoster(doc, poster, { title, print: true });
      try { await downloads.save({ filename: `wandtafel-poster-${flat(root.title).toLowerCase().replace(/[^a-z0-9äöü]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "thema"}.svg`, data: new win.XMLSerializer().serializeToString(printable) }); msg.textContent = "Poster übergeben."; }
      catch (e) { msg.textContent = messageOf(e); }
    } }) : null;
    box.replaceChildren(h("div", { class: "controls poster-head" }, sel,
      h("button", { type: "button", "data-act": "poster-smaller", "aria-label": "Kleiner", text: "−", onclick: () => zoomBy(1 / 1.25) }),
      h("button", { type: "button", "data-act": "poster-bigger", "aria-label": "Grösser", text: "+", onclick: () => zoomBy(1.25) }), save,
      h("button", { type: "button", "data-act": "poster-close", text: "Schliessen", onclick: close })),
      h("div", { class: "poster-scroll" }, svg),
      h("p", { class: "meta", text: poster.missing.length ? "Kasten wählen: Lektion dort öffnen. Gestrichelt: noch keine Lektion, wählen legt sie an." : "Kasten wählen: Lektion dort öffnen. Gleiche Kästen aus allen Lektionen sind zu einem zusammengefasst." }), msg);
    fitLabels(svg);
    if (focusSel) box.querySelector(focusSel)?.focus({ preventScroll: true });
  };
  // Lektionen haben sich geändert (anderes Fenster, gelöscht): das offene Poster neu zeichnen, der Fokus bleibt (Prüfung 6)
  const refresh = () => {
    if (box.hidden) return;
    const at = box.contains(doc.activeElement) ? doc.activeElement : null, key = at?.getAttribute("data-key"), actOf = at?.getAttribute("data-act");
    const sel = key ? `[data-key="${win.CSS?.escape?.(key) ?? key.replace(/["\\]/g, "")}"]` : actOf ? `[data-act="${actOf}"]` : null;
    draw(); msg.textContent = "";
    if (at) (box.querySelector(sel) ?? box.querySelector('[data-act="poster-topic"], [data-act="poster-close"]'))?.focus({ preventScroll: true });
  };
  const open = () => { box.hidden = false; button.setAttribute("aria-expanded", "true"); draw('[data-act="poster-topic"], [data-act="poster-close"]'); };
  box.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !ev.defaultPrevented) { ev.preventDefault(); close(); } });
  return { button, box, refresh };
}

// «Wo bin ich?»: kleines Poster des Hauptthemas oben rechts an der Tafel, der jetzige Schritt hell. goStep(i): Schritt dieser Lektion.
export function wherePart(ctx, cur, lesson, { goStep }) {
  const { h, doc, win, state, allLessons, openLesson } = ctx, tr = (t) => ctx.translator?.text(t) ?? t;
  const id = cur.id, saved = cur.draft?.original ?? lesson;
  const lessons = allLessons().map((l) => (l.id !== id || l === saved ? l : { ...saved, id })); // dasselbe Objekt behalten: seine Kästen sind gemerkt (poster.js)
  const { members } = topicMembers(lessons.some((l) => l.id === id) ? lessons : [...lessons, { ...saved, id }], state.edges ?? [], id);
  const poster = buildPoster(members.length ? members : [{ ...saved, id }]);
  // Knopf als Abzeichen in der Kopfzeile (Wunsch Guy, 6.12.2026), die Karte oben rechts an der Tafel; «×» klappt sie auch im Vollbild zu
  const usable = poster.nodes.length >= 3 && !cur.draft?.zoom; // im Zoom-Entwurf gehört der Schritt nicht zum Thema
  let open = store(win, MINI) !== "closed", last = 0;
  const button = h("button", { type: "button", class: "pill where-toggle", "data-act": "where", "aria-controls": "where-mini", text: "Wo bin ich?" });
  const el = h("div", { id: "where-mini", class: "where-mini", role: "group", "aria-label": "Wo bin ich?" },
    h("button", { type: "button", class: "where-close", "data-act": "where-close", "aria-label": "Wo bin ich? zuklappen", text: "×" }));
  const body = h("div", { class: "where-body" }); el.appendChild(body);
  const set = (v, focus) => {
    open = v; store(win, MINI, v ? "open" : "closed");
    button.setAttribute("aria-expanded", String(v)); button.hidden = !usable; el.hidden = !usable || !v;
    // im Vollbild ist die Kopfzeile mit dem Abzeichen weg: der Fokus geht auf den Schritttitel statt verloren (Prüfung 6)
    if (v) show(last); else if (focus && usable) (doc.documentElement.classList.contains("focus-mode") ? doc.querySelector(".step-title") ?? button : button).focus({ preventScroll: true });
  };
  button.addEventListener("click", () => set(!open));
  el.querySelector(".where-close").addEventListener("click", () => set(false, true));
  el.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !ev.defaultPrevented) { ev.preventDefault(); ev.stopPropagation(); set(false, true); } });
  const show = (i) => {
    last = i;
    if (el.hidden) return;
    el.setAttribute("data-spot", miniSpot(lesson, i));
    const keys = hereKeys(lesson, i), here = new Set(poster.nodes.filter((n) => keys.has(n.key)).map((n) => n.key));
    const had = body.contains(doc.activeElement) ? doc.activeElement.getAttribute("data-key") : null;
    const pick = (n) => { // steht der Kasten auch in dieser Lektion, bleibt man in ihr
      const k = n.lessons.includes(id) ? jumpIndex(lesson, n.key) : -1;
      if (k >= 0) goStep(k); else if (!n.missing) openLesson(n.lesson, { play: false, startAt: n.step });
    };
    const svg = renderPoster(doc, { ...poster, missing: [] }, { here, onPick: pick, label: "Wo bin ich? Kleines Poster des Themas", max: 10, roving: true, tr });
    const first = poster.nodes.find((n) => here.has(n.key));
    body.replaceChildren(svg, h("p", { class: "where-here", text: first ? `Du bist hier: ${first.label}` : "Dieser Schritt steht nicht auf dem Poster." }));
    if (el.isConnected) fitLabels(svg); else win.requestAnimationFrame?.(() => fitLabels(svg)); // erst eingehängt lässt sich die Breite messen
    const back = had ? body.querySelector(`[data-key="${win.CSS?.escape?.(had) ?? had.replace(/["\\]/g, "")}"]`) : null;
    if (back) { for (const g of body.querySelectorAll(".poster-box")) g.setAttribute("tabindex", g === back ? "0" : "-1"); back.focus({ preventScroll: true }); }
  };
  button.setAttribute("aria-expanded", String(open)); button.hidden = !usable; el.hidden = !usable || !open;
  return { el, button, show };
}

// Erster Schritt dieser Lektion (ohne Bilder und Abzweigungen), auf dem der Kasten steht
export function jumpIndex(lesson, key) {
  return (lesson.steps ?? []).findIndex((st, j) => !st?.image && !st?.branch && hereKeys(lesson, j).has(key));
}
// Wo die kleine Karte an der Tafel steht: oben rechts, sonst unten rechts, sonst gar nicht (sie verdeckt keine Kästen; Prüfung P4).
// Sie ist bis ein Drittel der Tafel breit (Spalten 4 und 5) und eine Zeile hoch.
export function miniSpot(lesson, i) {
  let els = []; try { els = sceneOf(lesson, i).elements; } catch { return "top"; }
  const hits = (row) => els.some((e) => e.type !== "group" && e.type !== "arrow" && Number.isFinite(e.col) && e.col + (e.colSpan ?? 1) - 1 >= GRID.cols - 2 && (e.row ?? 0) <= row && (e.row ?? 0) + (e.rowSpan ?? 1) - 1 >= row);
  return !hits(0) ? "top" : !hits(GRID.rows - 1) ? "low" : "off";
}

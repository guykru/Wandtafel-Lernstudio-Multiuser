// «Meine Momente» auf der Wandtafel (Ideen-Paket 2, Idee 7): gemerkte Sätze mit ihrer kleinen Tafel, neueste zuerst.
// Ein Klick öffnet die Lektion bei diesem Satz; «Als Diashow abspielen» zeigt sie nacheinander gross und liest den Satz vor.
import { sceneOf } from "./schema.js";
import { miniBoard } from "./board-mini.js";
import { settle } from "./anim.js";
import { momentStep, momentLine, removeMoment } from "./extras.js";

const SHOWN = 8;
// Alle Momente aller Lektionen, neueste zuerst; now/lineNow: wo Schritt und Satz heute stehen (now null: nicht mehr da).
export function collectMoments(lessons, extras) {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  return Object.entries(extras ?? {}).flatMap(([id, x]) => (byId.has(id) ? (x?.moments ?? []).map((m) => { const lesson = byId.get(id), now = momentStep(lesson, m); return { ...m, lessonId: id, lesson, now, lineNow: now === null ? null : momentLine(lesson, m, now) }; }) : []))
    .sort((a, b) => b.at.localeCompare(a.at));
}

const boardOf = (doc, m, label) => {
  const st = m.now === null ? null : m.lesson.steps[m.now];
  if (!st || st.image) return null;
  try { const svg = miniBoard(doc, sceneOf(m.lesson, m.now), label); settle(svg, m.lesson, m.now); return svg; } catch { return null; } // Endzustand wie das Gesamtbild: ein Denkfehler zeigt nur das richtige Bild (Prüfung 6)
};
// Anführungszeichen der Oberfläche (der Satz selbst wird nicht übersetzt)
const quoted = (ctx, t) => (ctx.translator?.active?.() ? `“${t}”` : `«${t}»`);

export function renderMoments(ctx, box, { all = false, onToggle = () => {}, onChange = () => {} } = {}) {
  const { h, doc, allLessons, state, openLesson, changeExtras } = ctx;
  const list = collectMoments(allLessons(), state.extras);
  const note = box.dataset.note ?? ""; delete box.dataset.note; // Meldung nach dem Entfernen (für Vorleseprogramme)
  box.hidden = list.length === 0 && !note;
  if (!list.length) { box.replaceChildren(...(note ? [h("p", { class: "meta", role: "status", text: note })] : [])); return; }
  const open = (m) => openLesson(m.lessonId, { play: true, ...(m.now === null ? {} : { startAt: m.now, startLine: m.lineNow ?? 0 }) });
  const remove = (m) => changeExtras?.(m.lessonId, (x) => removeMoment(x, m.id)).then(() => { box.dataset.note = "Moment entfernt."; onChange(); }).catch(() => { box.dataset.note = "Entfernen hat nicht geklappt."; onChange(); });
  // «Entfernen» ohne data-id: nach dem Neuzeichnen kommt der Fokus auf das «Entfernen» an gleicher Stelle, also des nächsten Moments
  const card = (m) => h("li", { class: "moment" },
    h("button", { type: "button", class: "moment-open", "data-act": "moment-open", "data-id": m.id, onclick: () => open(m) },
      boardOf(doc, m, `Tafel zu «${m.stepTitle}»`),
      h("span", { class: "moment-text", translate: "no", text: quoted(ctx, m.text) }),
      h("span", { class: "meta", translate: "no", text: `${m.lesson.title} · ${m.stepTitle}` }),
      m.now === null ? h("span", { class: "meta", text: "Die Lektion wurde seither geändert." }) : null),
    h("button", { type: "button", class: "moment-del", "data-act": "moment-del", "aria-label": `Moment entfernen: ${m.text.slice(0, 60)}`, text: "Entfernen", onclick: () => remove(m) }));
  const shown = all ? list : list.slice(0, SHOWN);
  box.replaceChildren(...[
    h("div", { class: "box-head" }, h("h3", { class: "hand", text: `Meine Momente · ${list.length}` }),
      h("button", { type: "button", "data-act": "moments-show", text: "Als Diashow abspielen", onclick: () => slideshow(ctx, list) })),
    h("ul", { class: "moments" }, ...shown.map(card)),
    list.length > SHOWN ? h("button", { type: "button", "data-act": "moments-all", text: all ? "Weniger zeigen" : `Alle zeigen (${list.length})`, onclick: onToggle }) : null,
    h("p", { class: "meta", role: "status", text: note })].filter(Boolean));
}

// Diashow: ein Moment nach dem anderen, gross, mit vorgelesenem Satz. Escape oder «Schliessen» beendet sie; der Fokus kehrt zurück.
// Modal: solange sie offen ist, gehören alle Tasten ihr (auch Cmd+K); ein Wechsel der Ansicht schliesst sie.
export function slideshow(ctx, list) {
  const { h, doc, voice, languageOf, speechRate } = ctx;
  if (!list.length) return null;
  const win = doc.defaultView, back = doc.activeElement;
  let i = 0;
  const stage = h("div", { class: "slide-stage", "aria-live": "polite" });
  const count = h("span", { class: "meta" });
  const end = () => { voice?.stop?.(); layer.remove(); doc.removeEventListener("keydown", keys, true); win?.removeEventListener("hashchange", end); };
  const close = () => { end(); const to = back?.isConnected ? back : doc.querySelector('[data-act="moments-show"]'); to?.focus?.({ preventScroll: true }); }; // neu gezeichnet: auf «Als Diashow abspielen»
  const prev = h("button", { type: "button", "data-act": "slide-prev", text: "Zurück", onclick: () => show(i - 1) });
  const next = h("button", { type: "button", "data-act": "slide-next", text: "Weiter", onclick: () => show(i + 1) });
  const done = h("button", { type: "button", "data-act": "slide-close", text: "Schliessen", onclick: close });
  const layer = h("div", { id: "moments-show", class: "slideshow", role: "dialog", "aria-modal": "true", "aria-label": "Meine Momente als Diashow" },
    h("div", { class: "slide-card" }, stage, h("div", { class: "controls" }, prev, count, next, h("span", { class: "grow" }), done)));
  function show(k) {
    i = Math.max(0, Math.min(list.length - 1, k));
    const m = list[i];
    stage.replaceChildren(boardOf(doc, m, `Tafel zu «${m.stepTitle}»`) ?? h("p", { class: "meta", text: "Keine Tafel zu diesem Moment." }),
      h("p", { class: "hand slide-text", translate: "no", text: m.text }), h("p", { class: "meta", translate: "no", text: `${m.lesson.title} · ${m.stepTitle}` }));
    count.textContent = `${i + 1} von ${list.length}`;
    prev.disabled = i === 0; next.disabled = i === list.length - 1;
    if (layer.contains(doc.activeElement) && doc.activeElement.disabled) done.focus({ preventScroll: true }); // ein eben gesperrter Knopf behält keinen Fokus
    if (voice && voice.mode?.() !== "off") Promise.resolve(voice.speak([{ text: m.text, language: languageOf?.(m.lesson) ?? "de" }], { rate: speechRate?.() ?? 1 })).then((r) => { if (r === "done" && layer.isConnected && list[i] === m && i < list.length - 1) show(i + 1); }).catch(() => {});
  }
  function keys(ev) {
    if (!layer.isConnected) return;
    ev.stopPropagation(); // nichts dahinter (Lektion, Schnellsuche) bekommt die Taste
    if (ev.key === "Escape") { ev.preventDefault(); close(); }
    else if ((ev.metaKey || ev.ctrlKey) && (ev.key === "k" || ev.key === "K")) ev.preventDefault();
    else if (ev.key === "ArrowRight") { ev.preventDefault(); show(i + 1); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); show(i - 1); }
    else if (ev.key === "Tab") { const f = [...layer.querySelectorAll("button:not([disabled])")]; const a = f.indexOf(doc.activeElement); if (a < 0) { ev.preventDefault(); f[0]?.focus(); } else if (ev.shiftKey && a === 0) { ev.preventDefault(); f.at(-1)?.focus(); } else if (!ev.shiftKey && a === f.length - 1) { ev.preventDefault(); f[0]?.focus(); } }
  }
  doc.addEventListener("keydown", keys, true);
  win?.addEventListener("hashchange", end);
  (doc.getElementById("app") ?? doc.body).appendChild(layer); // in der App: die englische Oberfläche übersetzt auch die Diashow
  show(0);
  (list.length > 1 ? next : done).focus({ preventScroll: true });
  return { layer, close, show };
}

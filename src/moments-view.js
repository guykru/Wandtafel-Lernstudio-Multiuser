// «Meine Momente» auf der Wandtafel (Ideen-Paket 2, Idee 7): gemerkte Sätze mit ihrer kleinen Tafel, neueste zuerst.
// Ein Klick öffnet die Lektion bei diesem Satz; «Als Diashow abspielen» zeigt sie nacheinander gross und liest den Satz vor.
import { sceneOf } from "./schema.js";
import { miniBoard } from "./board-mini.js";
import { momentStep, removeMoment } from "./extras.js";

const SHOWN = 8;
// Alle Momente aller Lektionen, neueste zuerst; step: wo der Schritt heute steht (null: es gibt ihn nicht mehr).
export function collectMoments(lessons, extras) {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  return Object.entries(extras ?? {}).flatMap(([id, x]) => (byId.has(id) ? (x?.moments ?? []).map((m) => ({ ...m, lessonId: id, lesson: byId.get(id), now: momentStep(byId.get(id), m) })) : []))
    .sort((a, b) => b.at.localeCompare(a.at));
}

const boardOf = (doc, m, label) => {
  const st = m.now === null ? null : m.lesson.steps[m.now];
  if (!st || st.image) return null;
  try { return miniBoard(doc, sceneOf(m.lesson, m.now), label); } catch { return null; }
};

export function renderMoments(ctx, box, { all = false, onToggle = () => {}, onChange = () => {} } = {}) {
  const { h, doc, allLessons, state, openLesson, changeExtras } = ctx;
  const list = collectMoments(allLessons(), state.extras);
  box.hidden = list.length === 0;
  if (!list.length) { box.replaceChildren(); return; }
  const open = (m) => openLesson(m.lessonId, { play: true, ...(m.now === null ? {} : { startAt: m.now, startLine: m.line }) });
  const card = (m) => h("li", { class: "moment" },
    h("button", { type: "button", class: "moment-open", "data-act": "moment-open", "data-id": m.id, onclick: () => open(m) },
      boardOf(doc, m, `Tafel zu «${m.stepTitle}»`),
      h("span", { class: "moment-text", translate: "no", text: `«${m.text}»` }),
      h("span", { class: "meta", translate: "no", text: `${m.lesson.title} · ${m.stepTitle}` }),
      m.now === null ? h("span", { class: "meta", text: "Die Lektion wurde seither geändert." }) : null),
    h("button", { type: "button", class: "moment-del", "data-act": "moment-del", "data-id": m.id, "aria-label": `Moment entfernen: ${m.text.slice(0, 60)}`, text: "Entfernen",
      onclick: () => changeExtras?.(m.lessonId, (x) => removeMoment(x, m.id)).then(onChange).catch(() => {}) }));
  const shown = all ? list : list.slice(0, SHOWN);
  box.replaceChildren(...[
    h("div", { class: "box-head" }, h("h3", { class: "hand", text: `Meine Momente · ${list.length}` }),
      h("button", { type: "button", "data-act": "moments-show", text: "Als Diashow abspielen", onclick: () => slideshow(ctx, list) })),
    h("ul", { class: "moments" }, ...shown.map(card)),
    list.length > SHOWN ? h("button", { type: "button", "data-act": "moments-all", text: all ? "Weniger zeigen" : `Alle zeigen (${list.length})`, onclick: onToggle }) : null].filter(Boolean));
}

// Diashow: ein Moment nach dem anderen, gross, mit vorgelesenem Satz. Escape oder «Schliessen» beendet sie; der Fokus kehrt zurück.
export function slideshow(ctx, list) {
  const { h, doc, voice, languageOf } = ctx;
  if (!list.length) return null;
  const back = doc.activeElement;
  let i = 0;
  const stage = h("div", { class: "slide-stage" });
  const count = h("span", { class: "meta", "aria-live": "polite" });
  const close = () => { voice?.stop?.(); layer.remove(); doc.removeEventListener("keydown", keys, true); back?.focus?.({ preventScroll: true }); };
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
    if (voice && voice.mode?.() !== "off") Promise.resolve(voice.speak([{ text: m.text, language: languageOf?.(m.lesson) ?? "de" }])).then((r) => { if (r === "done" && layer.isConnected && list[i] === m && i < list.length - 1) show(i + 1); }).catch(() => {});
  }
  function keys(ev) {
    if (!layer.isConnected) return;
    if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); close(); }
    else if (ev.key === "ArrowRight") { ev.preventDefault(); show(i + 1); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); show(i - 1); }
    else if (ev.key === "Tab") { const f = [...layer.querySelectorAll("button:not([disabled])")]; const a = f.indexOf(doc.activeElement); if (ev.shiftKey && a <= 0) { ev.preventDefault(); f.at(-1)?.focus(); } else if (!ev.shiftKey && a === f.length - 1) { ev.preventDefault(); f[0]?.focus(); } }
  }
  doc.addEventListener("keydown", keys, true);
  (doc.getElementById("app") ?? doc.body).appendChild(layer); // in der App: die englische Oberfläche übersetzt auch die Diashow
  show(0);
  (list.length > 1 ? next : done).focus({ preventScroll: true });
  return { layer, close, show };
}

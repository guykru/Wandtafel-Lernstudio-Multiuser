// Lektion übersetzen (Mockup freigegeben von Guy, 6.12.2026): Hinweis in der Lektion, Eintrag im Menü «Mehr» und
// «Alle übersetzen» in den Einstellungen. Ein Claude-Aufruf pro Lektion (bei langen Lektionen mehrere); Fortschritt und Karten bleiben.
import { validateLesson } from "./schema.js";
import { translateLesson } from "./translate.js";
import { lessonLang } from "./content-lang.js";

export const T_PENDING = "Für diese Lektion wartet ein Auftrag in der Warteschlange. Übersetze sie, wenn er fertig ist.";
export const T_CHANGED = "Die Lektion wurde inzwischen geändert. Die Übersetzung wird nicht gespeichert.";
export const T_GONE = "Die Lektion gibt es nicht mehr.";
export const T_BUILDING = "Die Lektion entsteht noch. Übersetze sie, wenn sie fertig ist.";
export const T_DONE = "Die Lektion ist übersetzt.";
const T_LOST = "Die Lektion ist übersetzt. Der Stand einiger Karteikarten liess sich nicht übernehmen.";
const T_FAILED = "Die Übersetzung hat nicht geklappt. Die Lektion bleibt, wie sie ist. Versuch es später nochmals.";
const T_LIMIT = "Claude hat gerade sein Limit erreicht. Die Lektion bleibt, wie sie ist. Versuch es später nochmals.";
const LANG = { de: "Deutsch", en: "Englisch" };
// Eigene Meldungen dieses Teils, sonst die allgemeinen der App
const OWN = ["pending", "changed", "gone", "building", "translate_limit", "translate_failed"];
export const translateMessage = (e, messageOf) => (OWN.includes(e?.code) && e.message ? e.message : messageOf(e));
export const toLabel = (to) => (to === "en" ? "Auf Englisch übersetzen" : "Auf Deutsch übersetzen");

// Lektionen in der anderen Sprache als der für neue Lektionen
export const foreignLessons = (lessons, to) => lessons.filter((l) => lessonLang(l) !== to);

// Übersetzt die gespeicherte Fassung und speichert sie, wenn sie unterwegs gleich geblieben ist. Gibt die neue Lektion zurück.
// own: die Ansicht dieses Fensters baut selbst neu auf (eigene Signatur vorab); sonst gilt die Übersetzung im Abgleich als Bearbeitung.
const STALE = 15 * 60000; // wie renew-all.js: ein Entwurf, der so lange «entsteht», ist hängengeblieben
const canon = (l) => JSON.stringify(l);
export async function translateAndSave(ctx, id, to, { onProgress, own = true } = {}) {
  const { store, state, sample, signature, pendingFor, changeExtras, now = () => new Date() } = ctx;
  const readRaw = async () => (store.ready ? await store.getLesson(id) : state.local.get(id)) ?? null;
  const building = (raw) => !!ctx.live?.planOf?.(id) || (raw?.building && !(Date.parse(raw.buildingAt ?? "") < now().getTime() - STALE));
  if (pendingFor?.(id)) throw { code: "pending", message: T_PENDING };
  const raw0 = await readRaw();
  if (!raw0) throw { code: "gone", message: T_GONE };
  if (building(raw0)) throw { code: "building", message: T_BUILDING };
  const lesson = { ...validateLesson(raw0).lesson, id };
  if (lessonLang(lesson) === to) return { lesson, lost: false };
  let r;
  try { r = await translateLesson(sample, lesson, to, { onProgress }); }
  catch (e) { throw e?.code === "no_sample" || e?.code === "not_granted" ? e : { code: e?.code === "rate_limited" ? "translate_limit" : "translate_failed", message: e?.code === "rate_limited" ? T_LIMIT : T_FAILED }; }
  // Frisch gelesen: inzwischen gelöscht, irgendwo geändert (auch Praxis, Probleme, Anleitung, Prüfung) oder ein Auftrag dazugekommen – dann nichts speichern
  const raw1 = await readRaw();
  if (!raw1) throw { code: "gone", message: T_GONE };
  if (raw1.editedAt !== raw0.editedAt || canon({ ...validateLesson(raw1).lesson, id }) !== canon(lesson)) throw { code: "changed", message: T_CHANGED };
  if (building(raw1)) throw { code: "building", message: T_BUILDING };
  if (pendingFor?.(id)) throw { code: "pending", message: T_PENDING };
  // Felder, die nur gespeichert und nicht geprüft werden, bleiben; ein neuer Stempel macht daraus eine Bearbeitung (der Fortschritt bleibt in allen Fenstern)
  const out = { ...raw1, ...r.lesson, id, editedAt: `${now().toISOString()}~t${Math.random().toString(36).slice(2, 8)}` };
  const had = state.signatures?.has(id), before = state.signatures?.get(id);
  if (own) state.signatures?.set(id, signature(out)); // vor dem Schreiben, sonst hält der Abgleich die eigene Fassung für eine fremde
  if (store.ready) {
    try { await store.saveLesson(out); } catch (e) { if (own) { if (had) state.signatures.set(id, before); else state.signatures?.delete(id); } throw e; }
  } else state.local.set(id, out);
  state.lessons = (state.lessons ?? []).map((l) => (l.id === id ? out : l));
  // Karteikarten: der Stand hängt am Text der Vorderseite und zieht in einem Schreiben mit
  let lost = false;
  if (store.ready && r.cardMoves.length) { try { await store.moveCardStates(id, r.cardMoves); } catch { lost = true; } }
  const moves = new Map(r.cardMoves);
  if (moves.size && (state.extras?.[id]?.hidden ?? []).some((k) => moves.has(k))) { try { await changeExtras?.(id, (x) => ({ ...x, hidden: x.hidden.map((k) => moves.get(k) ?? k) })); } catch { lost = true; } }
  return { lesson: out, lost };
}

// In der Lektion: Hinweis (einmal pro Lektion, «… behalten» merkt es sich) und Knopf für das Menü «Mehr».
export function translatePart(ctx, cur, lesson, { busy, busyOf, release, say, stop, at = () => undefined, focusAfter = () => {}, building = () => false }) {
  const { h, sample, contentLanguage, state, keepSetting, openLesson, messageOf, onLesson } = ctx;
  const to = contentLanguage(), from = lessonLang(lesson);
  const btn = h("button", { type: "button", "data-act": "translate", text: toLabel(from === "en" ? "de" : "en") });
  if (!sample) btn.hidden = true;
  const kept = () => (state.settings?.keepLang ?? []).includes(lesson.id);
  const hint = sample && from !== to && !kept() && lesson.id
    ? h("div", { id: "translate-hint", class: "note", role: "group", "aria-label": "Hinweis zur Sprache der Lektion" },
      h("p", { text: `Diese Lektion ist auf ${LANG[from]}. ${toLabel(to)}? Schritte, Quellen, Fortschritt und Karten bleiben. Braucht einen Claude-Aufruf.` }),
      h("div", { class: "controls" },
        h("button", { type: "button", class: "primary", "data-act": "translate-hint", text: toLabel(to), onclick: () => run(to) }),
        h("button", { type: "button", "data-act": "translate-keep", text: from === "en" ? "Englisch behalten" : "Deutsch behalten", onclick: () => {
          keepSetting({ keepLang: [...(state.settings?.keepLang ?? []).filter((x) => x !== lesson.id), lesson.id].slice(-500) });
          hint.remove(); say(""); focusAfter();
        } })))
    : null;
  async function run(target) {
    if (busyOf() || building()) { say(building() ? T_BUILDING : "Für diese Lektion läuft schon eine Arbeit. Warte, bis sie fertig ist."); return; }
    const mark = { kind: "translate" }; busy.set(cur.id, mark); btn.disabled = true;
    hint?.querySelectorAll("button").forEach((b) => { b.disabled = true; });
    stop(); say("Die Lektion wird übersetzt …");
    try {
      const res = await translateAndSave(ctx, cur.id, target, { onProgress: ({ part, of }) => { if (of > 1 && onLesson(cur)) say(`Die Lektion wird übersetzt … Teil ${part} von ${of}`); } });
      release(mark);
      if (onLesson(cur)) await openLesson(cur.id, { play: false, startAt: at(), flash: res.lost ? T_LOST : T_DONE });
    } catch (e) {
      if (onLesson(cur)) say(translateMessage(e, messageOf)); btn.disabled = false;
      hint?.querySelectorAll("button").forEach((b) => { b.disabled = false; });
    } finally { release(mark); }
  }
  btn.addEventListener("click", () => run(from === "en" ? "de" : "en"));
  return { hint, btn };
}

// Einstellungen: alle Lektionen in die Sprache neuer Lektionen übersetzen, eine nach der anderen, solange das Fenster offen ist.
export function translateAllBox(ctx) {
  const { h, sample, contentLanguage, allLessons, messageOf, store } = ctx;
  const list = () => foreignLessons(allLessons(), contentLanguage());
  const box = h("div", { id: "translate-all", class: "note" });
  let running = false, stopAsked = false;
  const msg = h("p", { class: "msg", role: "status", tabindex: "-1" });
  function draw() {
    const n = list().length;
    box.hidden = !sample || (!n && !running && !msg.textContent);
    if (running) return;
    const to = contentLanguage();
    const lessonsText = n === 1 ? "1 Lektion ist" : `${n} Lektionen sind`;
    box.replaceChildren(
      h("p", {}, h("b", { text: "Sprache der Lektionen" }), h("br"), n ? `${lessonsText} auf ${to === "en" ? "Deutsch" : "Englisch"}, neue Lektionen entstehen auf ${LANG[to]}.` : `Alle Lektionen sind auf ${LANG[to]}.`),
      ...(n ? [h("div", { class: "controls" }, h("button", { type: "button", class: "primary", "data-act": "translate-all", text: n === 1 ? `1 Lektion auf ${LANG[to]} übersetzen` : `${n} Lektionen auf ${LANG[to]} übersetzen`, onclick: runAll }))] : []),
      msg,
      ...(n ? [h("p", { class: "meta", text: "Braucht einen Claude-Aufruf pro Lektion und läuft, solange dieses Fenster offen ist. Eigene Bilder und Abzweigungen bleiben; übersetzt werden nur Texte." })] : []));
  }
  async function runAll() {
    if (running || !store.ready && !ctx.state?.local) return;
    running = true; stopAsked = false;
    const to = contentLanguage();
    const todo = list().map((l) => l.id);
    let done = 0, failed = 0, lastError = "", lostCards = false;
    const stopBtn = h("button", { type: "button", "data-act": "translate-stop", text: "Anhalten", onclick: () => { stopAsked = true; stopBtn.disabled = true; } });
    box.replaceChildren(h("p", {}, h("b", { text: "Sprache der Lektionen" })), msg, h("div", { class: "controls" }, stopBtn));
    stopBtn.focus?.({ preventScroll: true });
    for (const [i, id] of todo.entries()) {
      if (stopAsked) break;
      msg.textContent = `Lektion ${i + 1} von ${todo.length} wird übersetzt …`;
      const busy = ctx.state.busy ?? (ctx.state.busy = new Map());
      if (busy.has(id)) { failed++; lastError = "Für diese Lektion läuft schon eine Arbeit. Warte, bis sie fertig ist."; continue; }
      const mark = { kind: "translate" }; busy.set(id, mark);
      try { const res = await translateAndSave(ctx, id, to, { own: false }); done++; if (res.lost) lostCards = true; }
      catch (e) { failed++; lastError = translateMessage(e, messageOf); if (["translate_limit", "no_sample", "not_granted"].includes(e?.code)) break; }
      finally { if (busy.get(id) === mark) busy.delete(id); }
    }
    running = false;
    msg.textContent = [`${stopAsked ? "Angehalten" : "Fertig"}: ${done === 1 ? "1 Lektion" : `${done} Lektionen`} übersetzt.`, failed ? `${failed === 1 ? "1 Lektion" : `${failed} Lektionen`} nicht: ${lastError}` : "", lostCards ? "Der Stand einiger Karteikarten liess sich nicht übernehmen." : ""].filter(Boolean).join(" ");
    draw();
    (box.querySelector('[data-act="translate-all"]') ?? msg).focus?.({ preventScroll: true });
  }
  draw();
  return { box, refresh: draw };
}

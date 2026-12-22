// Lektion übersetzen (Mockup freigegeben von Guy, 6.12.2026): Hinweis in der Lektion, Eintrag im Menü «Mehr» und
// «Alle übersetzen» in den Einstellungen. Ein KI-Aufruf pro Lektion (bei langen Lektionen mehrere); Fortschritt und Karten bleiben.
import { validateLesson } from "./schema.js";
import { withoutOwnBlock } from "./source-trust.js";
import { translateLesson } from "./translate.js";
import { lessonLang, noteCardMoves } from "./content-lang.js";
import { followSteps } from "./extras.js";
import { moveLearn4Keys } from "./ideen4.js";

export const T_PENDING = "Für diese Lektion wartet ein Auftrag in der Warteschlange. Übersetze sie, wenn er fertig ist.";
export const T_CHANGED = "Die Lektion wurde inzwischen geändert. Die Übersetzung wird nicht gespeichert.";
export const T_GONE = "Die Lektion gibt es nicht mehr.";
export const T_BUILDING = "Die Lektion entsteht noch. Übersetze sie, wenn sie fertig ist.";
export const T_DONE = "Die Lektion ist übersetzt.";
const T_BACK = "Die frühere Fassung ist wieder da.";
const T_LOST = "Die Lektion ist übersetzt. Der Stand einiger Karteikarten liess sich nicht übernehmen.";
const T_FAILED = "Die Übersetzung hat nicht geklappt. Die Lektion bleibt, wie sie ist. Versuch es später nochmals.";
const T_LIMIT = "Die KI hat gerade ihr Limit erreicht. Die Lektion bleibt, wie sie ist. Versuch es später nochmals.";
const LANG = { de: "Deutsch", en: "Englisch" };
// Eigene Meldungen dieses Teils, sonst die allgemeinen der App
const OWN = ["pending", "changed", "gone", "building", "translate_limit", "translate_failed"];
export const translateMessage = (e, messageOf) => (OWN.includes(e?.code) && e.message ? e.message : messageOf(e));
export const toLabel = (to) => (to === "en" ? "Auf Englisch übersetzen" : "Auf Deutsch übersetzen");

// Lektionen in der anderen Sprache als der für neue Lektionen
export const foreignLessons = (lessons, to) => lessons.filter((l) => lessonLang(l) !== to);
export const T_RUNNING = "Für diese Lektion läuft schon eine Arbeit. Warte, bis sie fertig ist.";
const T_WAIT = "Die übersetzte Fassung erscheint, sobald du fertig bist.";

// Die übersetzte Fassung zeigen, wo die Lektion gerade offen ist (auch nach erneutem Öffnen, in den Karteikarten oder hinter einer anderen Ansicht).
// Wer zuhört, tippt oder Markierungen bearbeitet, verliert nichts: sie erscheint an der nächsten ruhigen Stelle (wie eine Änderung aus einem anderen Fenster).
export function showTranslated(ctx, id, out, flash) {
  const { state, store, openLesson, where = () => "#lektion", showCards } = ctx;
  const open = state.current;
  if (open?.id !== id) return;
  const reopen = () => {
    const cur = state.current; if (cur?.id !== id) return;
    const at = cur.player?.position?.().index ?? cur.startAt;
    if (where() !== "#lektion" || !openLesson) { // nicht sichtbar: nur den Stand ersetzen, damit nichts mehr mit den alten Texten (Kartenschlüssel) arbeitet
      state.current = { id, lesson: { ...validateLesson(out).lesson, id }, play: false, player: null, seen: cur.seen, ...(Number.isInteger(at) ? { startAt: at } : {}) };
      if (where() === "#karten") showCards?.();
      return;
    }
    const kept = store?.ready ? [...(cur.heldSeen ?? [])] : []; // die Schritte bleiben dieselben: was beim Warten gesehen wurde, zählt
    Promise.allSettled(kept.map((i) => store.markSeen(id, i))).then(() => { if (state.current === cur) openLesson(id, { play: false, startAt: at, flash }); });
  };
  if (where() === "#lektion" && open.canRefresh?.() === false && open.tryIdle) {
    open.waitingEdit = true;
    // Verlässt die Person die Lektion vorher (z. B. zu den Karteikarten), gilt dort schon die neue Fassung (app.js, route).
    const mine = () => { open.onIdle = null; open.freshSwap = null; open.swapOnLeave = null; reopen(); };
    open.swapOnLeave = () => {
      if (open.onIdle !== mine) return open; // inzwischen wartet etwas Neueres (Task, anderes Fenster): das gilt
      const held = [...(open.heldSeen ?? [])]; // beim Warten Gesehenes zählt: die Schritte sind dieselben
      if (store?.ready) for (const i of held) store.markSeen(id, i).catch(() => {});
      return { id, lesson: { ...validateLesson(out).lesson, id }, play: false, player: null, seen: new Set([...(open.seen ?? []), ...held]) };
    };
    open.freshSwap = open.onIdle = mine;
    open.notice?.(`${flash} ${T_WAIT}`); open.tryIdle();
  } else reopen();
}

// Übersetzt die gespeicherte Fassung und speichert sie, wenn sie unterwegs gleich geblieben ist. Gibt die neue Lektion zurück.
// own: die Ansicht dieses Fensters baut selbst neu auf (eigene Signatur vorab); sonst gilt die Übersetzung im Abgleich als Bearbeitung.
const STALE = 15 * 60000; // wie renew-all.js: ein Entwurf, der so lange «entsteht», ist hängengeblieben
const canon = (l) => JSON.stringify(l);
export async function translateAndSave(ctx, id, to, { onProgress } = {}) {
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
  try { r = await translateLesson(sample, lesson, to, { onProgress, original: raw0.original }); }
  catch (e) { throw e?.code === "no_sample" || e?.code === "not_granted" ? e : { code: e?.code === "rate_limited" ? "translate_limit" : "translate_failed", message: e?.code === "rate_limited" ? T_LIMIT : T_FAILED }; }
  // Frisch gelesen: inzwischen gelöscht, irgendwo geändert (auch Praxis, Probleme, Anleitung, Prüfung) oder ein Auftrag dazugekommen – dann nichts speichern
  const raw1 = await readRaw();
  if (!raw1 || state.deleting) throw { code: "gone", message: T_GONE }; // auch während «Alle Lektionen löschen»: nichts wiederbeleben
  if (raw1.editedAt !== raw0.editedAt || canon({ ...validateLesson(raw1).lesson, id }) !== canon(lesson)) throw { code: "changed", message: T_CHANGED };
  if (building(raw1)) throw { code: "building", message: T_BUILDING };
  if (pendingFor?.(id)) throw { code: "pending", message: T_PENDING };
  // Felder, die nur gespeichert und nicht geprüft werden, bleiben; ein neuer Stempel macht daraus eine Bearbeitung (der Fortschritt bleibt in allen Fenstern)
  // original: der Wortlaut von eben bleibt aufbewahrt – zurückwechseln stellt ihn ohne KI-Aufruf wieder her (Entscheid Guy, 6.12.2026)
  // Eine Herabstufung, die nur von der eigenen Sperrliste kommt, wird nicht gespeichert: die Sperre bleibt umkehrbar (Nachprüfung 7)
  const plain = withoutOwnBlock(() => validateLesson(raw1).lesson), kept = { status: plain.status, downgraded: plain.downgraded, ...(!r.lesson.watch?.length && plain.watch?.length ? { watch: plain.watch } : {}) };
  const out = { ...raw1, ...r.lesson, ...kept, id, original: { language: r.from, texts: r.texts, of: r.of }, editedAt: `${now().toISOString()}~t${Math.random().toString(36).slice(2, 8)}` };
  const had = state.signatures?.has(id), before = state.signatures?.get(id);
  state.signatures?.set(id, signature(out)); // vor dem Schreiben: dieses Fenster zeigt die Fassung selbst (showTranslated), der Abgleich hält sie sonst für eine fremde
  if (store.ready) {
    try { await store.saveLesson(out); } catch (e) { if (had) state.signatures.set(id, before); else state.signatures?.delete(id); throw e; }
  } else state.local.set(id, out);
  state.lessons = (state.lessons ?? []).map((l) => (l.id === id ? out : l));
  // Karteikarten: der Stand hängt am Text der Vorderseite und zieht in einem Schreiben mit
  let lost = false;
  // Vor dem Umziehen merken (Prüfung 5): eine laufende Runde oder gemischte Wiederholung zeigt noch die alte Karte; ihre Bewertung reiht sich hinter dem Umzug ein und trifft den neuen Schlüssel.
  state.regenFlash?.delete(id); // eine ältere Fehlermeldung zu dieser Lektion gilt nicht mehr (Nachprüfung)
  noteCardMoves(state, id, r.cardMoves);
  if (store.ready && r.cardMoves.length) { try { await store.moveCardStates(id, r.cardMoves); } catch { lost = true; } }
  // «Mehr zu <Begriff>»: die Kanten dieser Lektion kennen den Begriff jetzt in der neuen Sprache (sonst entstünde eine zweite Vertiefung)
  if (store.ready && r.termMoves?.length) await store.moveEdgeTerms?.(id, r.termMoves)?.catch?.(() => {});
  // Eigene Kartenfassungen und ausgeblendete Karten verweisen über denselben Schlüssel auf die Karte der Lektion
  const moves = new Map(r.cardMoves), x0 = state.extras?.[id];
  if (moves.size && ((x0?.hidden ?? []).some((k) => moves.has(k)) || (x0?.cards ?? []).some((c) => moves.has(c?.from)))) {
    try { await changeExtras?.(id, (x) => ({ ...x, hidden: (x.hidden ?? []).map((k) => moves.get(k) ?? k), cards: (x.cards ?? []).map((c) => (moves.has(c?.from) ? { ...c, from: moves.get(c.from) } : c)) })); } catch { lost = true; }
  }
  // Momente, eigene Striche und Übungsergebnisse hängen am Fingerabdruck des Schritts (Titel und Beschriftungen): er ist nach dem Übersetzen ein anderer, der Schritt derselbe (Prüfung 8, f-2)
  const after = { ...validateLesson(out).lesson, id };
  if (state.extras?.[id] && followSteps(state.extras[id], lesson, after)) { try { await changeExtras?.(id, (x) => followSteps(x, lesson, after) ?? x); } catch { /* bleibt beim alten Schritt: zurückübersetzen findet es wieder */ } }
  // Merkhilfe, Fehlerheft und die Karten des Vorwissens-Checks hängen am selben Kartenschlüssel (Prüfung 12, B-5)
  if (moves.size && Object.keys(state.extras?.[id]?.learn4 ?? {}).length) {
    // scheitert das Schreiben, bleibt es am alten Schlüssel: zurückübersetzen findet es wieder
    try { await changeExtras?.(id, (x) => moveLearn4Keys(x, r.cardMoves, after.cards)); } catch { /* siehe oben */ }
  }
  showTranslated(ctx, id, out, lost ? T_LOST : r.restored ? T_BACK : T_DONE);
  return { lesson: out, lost, restored: r.restored };
}

// In der Lektion: Hinweis (einmal pro Lektion, «… behalten» merkt es sich) und Knopf für das Menü «Mehr».
export function translatePart(ctx, cur, lesson, { busy, busyOf, release, say, stop, focusAfter = () => {}, building = () => false }) {
  const { h, sample, contentLanguage, state, keepSetting, messageOf, onLesson } = ctx;
  const to = contentLanguage(), from = lessonLang(lesson);
  const btn = h("button", { type: "button", "data-act": "translate", text: toLabel(from === "en" ? "de" : "en") });
  if (!sample) btn.hidden = true;
  const kept = () => (state.settings?.keepLang ?? []).includes(lesson.id);
  const hint = sample && from !== to && !kept() && lesson.id
    ? h("div", { id: "translate-hint", class: "note", role: "group", "aria-label": "Hinweis zur Sprache der Lektion" },
      h("p", { text: `Diese Lektion ist auf ${LANG[from]}. ${toLabel(to)}? Schritte, Quellen, Fortschritt und Karten bleiben. Braucht einen KI-Aufruf.` }),
      h("div", { class: "controls" },
        h("button", { type: "button", class: "primary", "data-act": "translate-hint", text: toLabel(to), onclick: () => run(to) }),
        h("button", { type: "button", "data-act": "translate-keep", text: from === "en" ? "Englisch behalten" : "Deutsch behalten", onclick: () => {
          if (busyOf() === "translate") { say("Die Lektion wird übersetzt …"); return; }
          keepSetting({ keepLang: [...(state.settings?.keepLang ?? []).filter((x) => x !== lesson.id), lesson.id].slice(-500) });
          hint.remove(); say(""); focusAfter();
        } })))
    : null;
  // Gesperrt wird mit aria-disabled: ein Knopf mit «disabled» verliert im Browser den Fokus (Prüfung 6.12.2026)
  const lock = (on) => [btn, ...(hint?.querySelectorAll("button") ?? [])].forEach((b) => { if (on) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); });
  cur.unlockTranslate = () => lock(false);
  // Läuft die Übersetzung schon (aus einer früheren Ansicht oder aus «Alle übersetzen»), zeigt es auch diese Ansicht.
  if (busyOf() === "translate") { lock(true); say("Die Lektion wird übersetzt …"); }
  async function run(target) {
    if (busyOf() || building()) { say(building() ? T_BUILDING : busyOf() === "translate" ? "Die Lektion wird übersetzt …" : T_RUNNING); return; }
    const mark = { kind: "translate" }; busy.set(cur.id, mark); lock(true);
    const seen = () => state.current?.id === cur.id; // auch nach erneutem Öffnen derselben Lektion
    stop(); say("Die Lektion wird übersetzt …");
    try {
      await translateAndSave(ctx, cur.id, target, { onProgress: ({ part, of }) => { if (of > 1) (onLesson(cur) ? say : (t) => state.current?.id === cur.id && state.current.notice?.(t))(`Die Lektion wird übersetzt … Teil ${part} von ${of}`); } });
    } catch (e) {
      const t = translateMessage(e, messageOf);
      const shown = seen() && (ctx.where?.() ?? ctx.win?.location?.hash) === "#lektion" && state.current.notice;
      if (onLesson(cur)) say(t); else if (shown) state.current.notice(t);
      else (state.regenFlash ?? (state.regenFlash = new Map())).set(cur.id, t); // Lektion verlassen (Prüfung 5): beim nächsten Öffnen zeigen (takeFlash in lesson-regen.js)
    } finally { release(mark); lock(false); if (seen()) state.current.unlockTranslate?.(); }
  }
  btn.addEventListener("click", () => run(from === "en" ? "de" : "en"));
  return { hint, btn };
}

// Ergebnis von «Alle übersetzen», Satz für Satz: jeder Satz steht in der Anzeige in einem eigenen Element und lässt sich für sich übersetzen (Prüfung 8, f-5).
export const translateNote = ({ stop, done, failed, lastError, rest, lost }) => [`${stop ? "Angehalten" : "Fertig"}: ${done === 1 ? "1 Lektion" : `${done} Lektionen`} übersetzt.`,
  failed ? `${failed === 1 ? "1 Lektion" : `${failed} Lektionen`} nicht: ${lastError}` : "", !stop && rest > 0 ? (rest === 1 ? "1 Lektion wurde nicht mehr versucht." : `${rest} Lektionen wurden nicht mehr versucht.`) : "",
  lost ? "Der Stand einiger Karteikarten liess sich nicht übernehmen." : ""].filter(Boolean);

// Einstellungen: alle Lektionen in die Sprache neuer Lektionen übersetzen, eine nach der anderen, solange das Fenster offen ist.
// Der Lauf lebt im Zustand der App (state.translateRun): wer die Einstellungen verlässt und wiederkommt, sieht ihn weiter und kann ihn anhalten.
export function translateAllBox(ctx) {
  const { h, sample, contentLanguage, allLessons, messageOf, store, state } = ctx;
  const keptIds = () => new Set(state.settings?.keepLang ?? []);
  const foreign = () => foreignLessons(allLessons(), contentLanguage());
  const list = () => { const k = keptIds(); return foreign().filter((l) => !k.has(l.id)); }; // «… behalten» gilt auch hier
  const box = h("div", { id: "translate-all", class: "note" });
  const msg = h("p", { class: "msg", role: "status", tabindex: "-1" });
  function draw() {
    const run = state.translateRun;
    if (run) {
      run.show = (t) => { msg.textContent = t; };
      msg.textContent = run.text;
      const stopBtn = h("button", { type: "button", "data-act": "translate-stop", text: "Anhalten", onclick: () => { run.stopAsked = true; stopBtn.setAttribute("aria-disabled", "true"); } });
      if (run.stopAsked) stopBtn.setAttribute("aria-disabled", "true");
      run.done = () => { if (!box.isConnected) return; /* das Ergebnis wartet in state.translateNote auf die nächsten Einstellungen */ const had = box.contains(box.ownerDocument.activeElement); draw(); if (had) (box.querySelector('[data-act="translate-all"]') ?? msg).focus?.({ preventScroll: true }); };
      box.hidden = !sample;
      box.replaceChildren(h("p", {}, h("b", { text: "Sprache der Lektionen" })), msg, h("div", { class: "controls" }, stopBtn));
      return stopBtn;
    }
    if (state.translateNote?.length) { msg.replaceChildren(...[state.translateNote].flat().filter(Boolean).flatMap((t, i) => [...(i ? [" "] : []), h("span", { text: t })])); state.translateNote = ""; } // je Satz ein Element: einzeln übersetzbar (Prüfung 8, f-5) // Ergebnis eines Laufs, der hinter einer anderen Ansicht fertig wurde
    const n = list().length, keptN = foreign().length - n;
    box.hidden = !sample || (!n && !keptN && !msg.textContent);
    const to = contentLanguage(), other = to === "en" ? "Deutsch" : "Englisch";
    const lessonsText = n === 1 ? "1 Lektion ist" : `${n} Lektionen sind`;
    box.replaceChildren(
      h("p", {}, h("b", { text: "Sprache der Lektionen" }), h("br"), n ? `${lessonsText} auf ${other}, neue Lektionen entstehen auf ${LANG[to]}.` : keptN ? `Neue Lektionen entstehen auf ${LANG[to]}.` : `Alle Lektionen sind auf ${LANG[to]}.`,
        ...(keptN ? [" ", h("span", { text: keptN === 1 ? `1 Lektion bleibt auf ${other}, weil du es so gewählt hast.` : `${keptN} Lektionen bleiben auf ${other}, weil du es so gewählt hast.` })] : [])),
      ...(n ? [h("div", { class: "controls" }, h("button", { type: "button", class: "primary", "data-act": "translate-all", text: n === 1 ? `1 Lektion auf ${LANG[to]} übersetzen` : `${n} Lektionen auf ${LANG[to]} übersetzen`, onclick: runAll }))] : []),
      msg,
      ...(n ? [h("p", { class: "meta", text: "Braucht einen KI-Aufruf pro Lektion und läuft, solange dieses Fenster offen ist. Eigene Bilder und Abzweigungen bleiben; übersetzt werden nur Texte." })] : []));
    return null;
  }
  async function runAll() {
    if (state.translateRun || !store.ready && !state.local) return;
    const run = state.translateRun = { stopAsked: false, text: "", show: () => {}, done: () => {} };
    const tell = (t) => { run.text = t; run.show(t); };
    const to = contentLanguage();
    // «… behalten» frisch lesen (neunte Prüfung, A5): was ein anderes Gerät inzwischen behalten will, kostet keinen Claude-Aufruf.
    if (store.ready && store.readSettings) { const s = await store.readSettings().catch(() => null); if (Array.isArray(s?.keepLang)) state.settings = { ...state.settings, keepLang: [...new Set([...(state.settings?.keepLang ?? []), ...s.keepLang])].slice(-500) }; }
    const todo = list().map((l) => l.id);
    let done = 0, failed = 0, lastError = "", lostCards = false, inRow = 0;
    draw()?.focus?.({ preventScroll: true });
    try {
      for (const [i, id] of todo.entries()) {
        if (run.stopAsked) break;
        tell(`Lektion ${i + 1} von ${todo.length} wird übersetzt …`);
        const busy = state.busy ?? (state.busy = new Map());
        if (busy.has(id)) { failed++; lastError = T_RUNNING; continue; }
        const mark = { kind: "translate" }; busy.set(id, mark);
        try { const res = await translateAndSave(ctx, id, to); done++; inRow = 0; if (res.lost) lostCards = true; }
        catch (e) {
          failed++; lastError = translateMessage(e, messageOf);
          if (["translate_limit", "no_sample", "not_granted"].includes(e?.code)) break;
          if (e?.code === "translate_failed" && ++inRow >= 2) break; // zweimal hintereinander gescheitert: nicht jede weitere Lektion einen Aufruf kosten lassen
        }
        finally { if (busy.get(id) === mark) busy.delete(id); if (state.current?.id === id) state.current.unlockTranslate?.(); }
      }
    } finally {
      state.translateRun = null;
      const rest = todo.length - done - failed;
      state.translateNote = translateNote({ stop: run.stopAsked, done, failed, lastError, rest, lost: lostCards });
      run.done();
    }
  }
  draw();
  return { box, refresh: draw };
}

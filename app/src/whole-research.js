// «Ganze Lektion gründlich recherchieren» bei einer Lektion mit eigenen Abschnitten (Abzweigungen wie 6a, 8b), Entscheid Guy 9.12.2026:
// ein Auftrag recherchiert die Hauptschritte neu, recherchiert jeden eigenen Abschnitt ebenfalls gründlich und hängt ihn wieder an den passenden
// Schritt (sonst ans Ende, nie verlieren). Vorher sichert die App die heutige Fassung (former/{id}); danach lässt sie sich mit einem Klick zurückholen.
import { validateLesson, branchKeys, hasImages, rewroteSince } from "./schema.js";
import { stepLabel } from "./branch-view.js";
import { ownEdit } from "./sync.js";

export const W_TITLE = "Ganze Lektion gründlich recherchieren";
export const confirmText = (labels) => `Alle Hauptschritte werden neu recherchiert und belegt. Deine eigenen Abschnitte (${labels}) bleiben erhalten, werden ebenfalls gründlich recherchiert und wieder an den passenden Schritt gehängt. Findet sich kein passender Schritt mehr, kommen sie ans Ende.`;
export const W_SAFE = "Vorher wird die heutige Fassung gesichert. Du kannst sie danach mit einem Klick zurückholen. Die Fachbegriffe deiner Fragen gehen dabei an die Websuche.";
export const W_GO = "Ganze Lektion recherchieren";
export const W_DONE = "Neu recherchiert, deine Abschnitte sind dabei";
export const W_UNPROVEN = "Neu geschrieben, aber nicht belegt: Die Recherche fand zu wenig Quellen. Deine Abschnitte sind dabei";
export const W_PART = "Neu recherchiert, aber nicht alle Abschnitte sind dabei";
// Neufassung ohne eigene Abschnitte (Prüfung PR 287, K6): die frühere Fassung ist gesichert
export const W_NEW = "Neu recherchiert", W_NEW_UNPROVEN = "Neu geschrieben, aber nicht belegt: Die Recherche fand zu wenig Quellen.";
export const W_NEW_TEXT = "Die frühere Fassung ist gesichert. Du kannst sie zurückholen.";
export const doneText = (labels) => `Deine Abschnitte: ${labels}. Kein Abschnitt ging verloren.`;
export const missText = (titles) => `Nicht mehr dabei: ${titles}. Hol die frühere Fassung zurück, wenn du sie brauchst.`;
export const W_BACK = "Frühere Fassung zurückholen";
export const W_KEEP = "Neue Fassung behalten";
export const W_BACK_DONE = "Die frühere Fassung ist wieder da.";
export const W_BACK_PENDING = "Für diese Lektion wartet ein Auftrag. Die frühere Fassung lässt sich erst danach zurückholen.";
export const W_BACK_GONE = "Die frühere Fassung ist nicht mehr da.";
export const W_BACK_SURE = "Seit der Neufassung ist etwas dazugekommen (eigene Abschnitte oder Bilder). Zurückholen verwirft es. Klick nochmals, um trotzdem zurückzuholen.";
export const W_CHANGED = "Die Lektion wurde inzwischen geändert. Öffne sie neu und starte dann nochmals.";
export const W_BUSY = "Für diese Lektion wartet schon ein Auftrag.";

// Kindgerechte Recherche (Guy, 13.12.2026): bei einer Lektion für Kinder derselbe Ablauf (bestätigen, sichern, zurückholen), mit eigenen Texten.
export const K_TITLE = "Für Kinder gründlich recherchieren?";
const AGE_TEXT = { "6-8": "6–8", "9-12": "9–12", "12-18": "12–18" };
export const kidsConfirmText = (age) => `Die KI prüft die Lektion mit Quellen und schreibt sie danach neu, weiter für ${AGE_TEXT[age] ?? AGE_TEXT["6-8"]} Jahre.`;
export const K_RULES = "Erlaubt sind nur Wissenschaft, Hochschulen, Museen, Behörden und Hersteller, auch ihre Seiten für Kinder. Nie: Foren, soziale Medien, Videos, Nachrichten, Seiten mit Werbung oder Chat.";
export const K_SAFE = "Braucht KI-Kontingent. Die bisherige Fassung kannst du danach zurückholen.";
export const K_GO = "Recherchieren";
export const K_DONE = "Für Kinder recherchiert";
export const K_UNPROVEN = "Neu geschrieben, aber nicht belegt: Die Recherche fand keine passende Quelle";
export const kidsDoneText = (n) => (n === 1 ? "1 Quelle" : `${n} Quellen`) + ": nur Wissenschaft, Museen, Hochschulen, Behörden und Hersteller. Keine Videos.";
const isKids = (lesson) => lesson?.audience === "kids";

// Index der eigenen Abschnitte (ab 0)
export const branchSteps = (lesson) => (lesson?.steps ?? []).map((s, i) => (s?.branch ? i : -1)).filter((i) => i >= 0);
const labelsOf = (lesson) => branchSteps(lesson).map((i) => stepLabel(lesson, i)).join(", ");
const canon = (l) => JSON.stringify(l?.steps ?? []);
const keyOf = (st) => branchKeys({ steps: [st] })[0];
const failedKeep = (queue, id) => (Array.isArray(queue) ? queue : []).some((q) => q?.lessonId === id && q.keepBranches === true && q.status === "error");

// Eine gesicherte Fassung gehört zu einer Neufassung durch den Task (rewroteSince in schema.js), wenn kein gescheiterter Auftrag dieser Art
// daneben liegt; sonst ist eine Abweichung eine eigene Bearbeitung (Prüfung 9.12.2026, H3).
export const formerApplies = (lesson, editedAt, former, queue) => rewroteSince(lesson, editedAt, former) && !failedKeep(queue, lesson?.id);

// button: der Knopf «Gründlich recherchieren»; start(force): Auftrag anlegen und starten (research-progress.js, mit keepBranches; force ohne Änderungsprüfung).
export function wholeResearch(ctx, cur, lesson, { button, say, start, busy = () => false }) {
  const { h, state, store, pendingFor, messageOf, onLesson, signature, openLesson, now = () => new Date() } = ctx;
  const editedAt = () => (state.lessons ?? []).find((l) => l?.id === cur.id)?.editedAt; // validateLesson lässt den Stempel weg
  const doc = button.ownerDocument;
  // Bestätigen vor dem Start
  const cTitle = h("p", { id: "whole-confirm-title", class: "sec-meta", text: W_TITLE });
  const cText = h("p", { class: "meta" }), cRules = h("p", { class: "meta", hidden: true }), cSafe = h("p", { class: "meta", text: W_SAFE });
  const go = h("button", { type: "button", "data-act": "whole-go", class: "primary", text: W_GO });
  const no = h("button", { type: "button", "data-act": "whole-cancel", class: "pill", text: "Abbrechen" });
  const confirm = h("div", { id: "whole-confirm", class: "note section-research", role: "group", "aria-labelledby": "whole-confirm-title", tabindex: "-1", hidden: true }, cTitle, cText, cRules, cSafe, h("div", { class: "controls" }, go, no));
  // Nach der Neufassung: Ergebnis und «Frühere Fassung zurückholen»
  const rTitle = h("p", { id: "whole-done-title", class: "sec-meta" }), rText = h("p", { class: "meta", role: "status" }), rList = h("ul", { class: "meta kids-sources", hidden: true }); // Kinder: Quellen als Text, ohne Links
  const back = h("button", { type: "button", "data-act": "whole-back", class: "pill", text: W_BACK });
  const keep = h("button", { type: "button", "data-act": "whole-keep", class: "pill", text: W_KEEP });
  const done = h("div", { id: "whole-done", class: "note section-research", role: "group", "aria-labelledby": "whole-done-title", tabindex: "-1", hidden: true }, rTitle, rText, rList, h("div", { class: "controls" }, back, keep));
  let former = null, old = null, working = false, force = false, armed = false;
  // Die Kästen hängen nur im Dokument, solange sie gebraucht werden (sonst stünde ein verborgenes «Abbrechen» neben denen anderer Teile).
  const el = h("div", { class: "whole-research" });
  const put = (box, on) => { box.hidden = !on; if (on && !box.isConnected) el.append(box); else if (!on && box.parentNode) box.remove(); };

  const needs = () => branchSteps(lesson).length > 0 || isKids(lesson);
  // rewrite: aus «Trotzdem neu schreiben», ohne Änderungsprüfung (Prüfung 9.12.2026, H2)
  function open({ rewrite = false } = {}) {
    force = rewrite;
    const kid = isKids(lesson);
    cTitle.textContent = kid ? K_TITLE : W_TITLE; go.textContent = kid ? K_GO : W_GO; cSafe.textContent = kid ? K_SAFE : W_SAFE; cRules.hidden = !kid; cRules.textContent = kid ? K_RULES : "";
    cText.textContent = kid ? kidsConfirmText(state.settings?.kidsAge) : confirmText(labelsOf(lesson));
    put(confirm, true); confirm.focus({ preventScroll: true });
  }
  const close = () => { const had = confirm.contains(doc.activeElement); put(confirm, false); if (had) button.focus({ preventScroll: true }); };
  no.addEventListener("click", close);
  confirm.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } });
  go.addEventListener("click", async () => {
    if (working || busy()) return;
    if (pendingFor(cur.id)) { close(); say(W_BUSY); return; } // ein anderes Fenster war schneller: kein zweiter Auftrag, keine neue Sicherung (H5)
    working = true; go.setAttribute("aria-disabled", "true");
    try {
      // Gesichert wird nur, was hier angezeigt wird: wartet eine neuere Fassung (z. B. eben fertig recherchiert), nicht sie als «frühere» sichern.
      const stored = await store.getLesson(cur.id);
      if (!stored || canon(validateLesson(stored).lesson) !== canon(lesson)) { close(); say(W_CHANGED); return; }
      await store.saveFormer(cur.id); // zuerst sichern: scheitert das, startet kein Auftrag
      close();
      try { await start(force); } catch (e) { await store.dropFormer(cur.id).catch(() => {}); throw e; } // kein Auftrag: auch keine Sicherung, die später falsch gälte
    } catch (e) { say(messageOf(e)); } finally { working = false; go.setAttribute("aria-disabled", "false"); }
  });

  function update() {
    if (!confirm.hidden && pendingFor(cur.id)) close(); // inzwischen wartet ein Auftrag (anderes Fenster)
    const show = !!former && !pendingFor(cur.id) && formerApplies(lesson, editedAt(), former, state.queue);
    if (!show) { if (done.contains(doc.activeElement)) button.focus({ preventScroll: true }); put(done, false); return; }
    const now0 = new Set(branchKeys(lesson)), gone = branchSteps(old).filter((i) => !now0.has(keyOf(old.steps[i])));
    const kid = isKids(lesson), srcs = kid ? (lesson.sources ?? []).filter((x) => x?.title) : [];
    const t = gone.length ? W_PART : lesson.unverified === true ? (kid ? K_UNPROVEN : W_UNPROVEN) : kid ? K_DONE : W_DONE, x = gone.length ? missText(gone.map((i) => old.steps[i].title).join(", ")) : kid ? (srcs.length ? kidsDoneText(srcs.length) : "") : doneText(labelsOf(lesson) || "–");
    const plain = !kid && !branchSteps(old).length && !gone.length; // ohne eigene Abschnitte (K6)
    const tt = plain ? (lesson.unverified === true ? W_NEW_UNPROVEN : W_NEW) : t, xx = plain ? W_NEW_TEXT : x;
    rList.hidden = !srcs.length || gone.length > 0; rList.replaceChildren(...(rList.hidden ? [] : srcs.map((x) => h("li", { text: x.title }))));
    put(done, true); // zuerst einhängen, dann den Text setzen: so sagt ein Vorleseprogramm den Stand an
    if (rTitle.textContent !== tt) rTitle.textContent = tt;
    if (rText.textContent !== xx) rText.textContent = xx;
  }
  const load = (f) => { former = f; old = f ? validateLesson(f.lesson).lesson : null; };
  if (store?.ready) store.getFormer(cur.id).then((f) => {
    load(f); // beim Öffnen nie löschen: die angezeigte Fassung kann noch die alte sein, während die neue schon gespeichert ist (Nachprüfung 9.12.2026)
    if (onLesson(cur)) update();
  }).catch(() => {});

  keep.addEventListener("click", async () => {
    if (working) return; working = true;
    try { await store.dropFormer(cur.id); load(null); update(); }
    catch (e) { say(messageOf(e)); } finally { working = false; }
  });
  back.addEventListener("click", async () => {
    if (working || !old) return;
    if (pendingFor(cur.id)) { say(W_BACK_PENDING); return; }
    // Dazugekommenes (neue Abschnitte, Bilder) ginge verloren: einmal warnen, der zweite Klick holt trotzdem zurück (H6)
    const extra = branchKeys(lesson).some((k) => !branchKeys(old).includes(k)) || (hasImages(lesson) && !hasImages(old));
    if (extra && !armed) { armed = true; say(W_BACK_SURE); return; }
    working = true;
    try {
      const f = await store.getFormer(cur.id);
      const checked = f && f.lessonId === cur.id ? validateLesson(f.lesson) : null; // nur eine brauchbare Sicherung dieser Lektion (S4)
      if (!checked || checked.problems.includes("Keine Schritte") || checked.problems.includes("Lektion unbrauchbar")) { load(null); update(); say(W_BACK_GONE); return; }
      if (!(await store.getLesson(cur.id))) { say(W_BACK_GONE); return; } // die Lektion wurde inzwischen gelöscht: nichts wiederbeleben
      // Neuer Stempel: die zurückgeholte Fassung gilt in allen Fenstern als Bearbeitung, nicht als neue Recherche.
      const out = { ...f.lesson, id: cur.id, editedAt: `${now().toISOString()}~f${Math.random().toString(36).slice(2, 8)}` };
      const had = state.signatures?.has(cur.id), before = state.signatures?.get(cur.id);
      state.signatures?.set(cur.id, signature(out)); // dieses Fenster zeigt die Fassung selbst
      const end = ownEdit(state, cur.id);
      try { await store.saveLesson(out); end(); } catch (e) { end(true); if (had) state.signatures.set(cur.id, before); else state.signatures?.delete(cur.id); throw e; }
      state.lessons = (state.lessons ?? []).map((l) => (l.id === cur.id ? out : l));
      await store.dropFormer(cur.id).catch(() => {});
      load(null);
      // Andere Schritte als eben: «gesehen» und Übungsergebnisse gehörten zur Neufassung (H4); Neustart bei Schritt 1
      await Promise.resolve(store.resetProgress?.(cur.id)).catch(() => {});
      if (state.current?.id === cur.id) openLesson(cur.id, { play: false, startAt: 0, flash: W_BACK_DONE });
    } catch (e) { say(messageOf(e)); } finally { working = false; armed = false; }
  });
  return { el, needs, open, isOpen: () => !confirm.hidden, update };
}

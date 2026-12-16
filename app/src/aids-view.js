// Lernhilfen im Reiter «Üben» der Lektion (nur Modus «Lernen», einzeln abschaltbar): «Fehlersuche üben», «Erklär es selbst» und «Multiple Choice».
import { renderTrouble } from "./trouble.js";
import { explainFeedback, guideQuestions } from "./explain.js";
import { generateQuiz, renderMc } from "./mc.js";
import { setQuiz, setIncident, setDrill } from "./extras.js";
import { canIncident, generateIncident, renderIncident, fitIncident } from "./incident.js";
import { rebuildSteps, renderRebuild } from "./rebuild.js"; import { renderMemoryDraw } from "./memory-draw.js";
import { renderExplainBoard } from "./explain-board.js";
import { stepLabel } from "./branch-view.js";
import { keepTile } from "./practice-tiles.js";
import { fadePart, confusePart, noteConfusion } from "./lernideen-view.js"; // Lernideen Paket 2
import { noteMcError, errorsPart } from "./ideen4-view.js"; // Fehlerheft (vierte Ideenrunde)

// goStep(i): öffnet Schritt i der Lektion. Liefert { nodes, sync }: die aufklappbaren Bereiche und sync(), das sie nach Modus und Einstellungen
// zeigt oder versteckt und die Zahl der sichtbaren zurückgibt (so gilt ein Moduswechsel sofort, ohne die Lektion neu aufzubauen).
export function aidsPart(ctx, cur, lesson, { goStep = () => {} } = {}) {
  const { h, aid, sample, languageOf, clearMode, messageOf, onLesson, extrasOf, changeExtras } = ctx;
  const out = [], keys = new Map(), working = []; // working: je Lernhilfe «hier wird gearbeitet» (Prüfung 8, d-2)
  // Fehlersuche üben: aus den häufigen Fehlern in «In der Praxis», ohne Aufruf von Claude
  const pitfalls = (lesson.practice?.pitfalls ?? []).filter((p) => p?.symptom && (p.cause || p.fix));
  if (pitfalls.length) {
    const body = h("div", {});
    const box = h("details", { id: "trouble", class: "selftest" }, h("summary", { text: pitfalls.length === 1 ? "Fehlersuche üben: 1 Fall" : `Fehlersuche üben: ${pitfalls.length} Fälle` }), body);
    box.addEventListener("toggle", () => { if (box.open && !body.firstChild) renderTrouble(body, pitfalls, { onDone: (r) => keepTile(ctx, cur, "trouble", r) }); });
    out.push(box); keys.set(box, "aidTrouble");
  }
  // Erklär es selbst: eigene Worte, Rückmeldung der KI (ein kurzer Aufruf)
  if (sample) {
    // Leitfragen statt leerem Feld: eine wählen, die Antwort darauf in eigenen Worten (Vorwissen nur, wenn es eingeschaltet ist).
    const st = ctx.state?.settings ?? {};
    const qs = guideQuestions(lesson, st.profileOn ? String(st.profile ?? "") : "");
    let question = qs[0], answered = null; // answered: Text, zu dem die Rückmeldung schon da ist (Nachprüfung 8)
    const input = h("textarea", { id: "explain-input", rows: "4", maxlength: "1500", "aria-label": "Deine Erklärung in eigenen Worten", placeholder: question });
    const choose = h("fieldset", { class: "explain-q" }, h("legend", { class: "meta", text: "Wähl eine Leitfrage:" }),
      ...qs.map((q, k) => { const r = h("input", { type: "radio", name: "explain-q", value: String(k) }); r.checked = k === 0;
        r.addEventListener("change", () => { if (r.checked) { question = q; input.setAttribute("placeholder", q); } });
        return h("label", { class: "check", translate: "no" }, r, h("span", { text: " " + q })); }));
    const msg = h("p", { class: "msg", role: "status" });
    const result = h("div", { id: "explain-result", "aria-live": "polite" });
    const list = (title, items, cls) => (items.length ? h("div", { class: `explain-list ${cls}` }, h("p", { class: "meta", text: title }), h("ul", { translate: "no" }, ...items.map((t) => h("li", { text: t })))) : null);
    const send = h("button", { type: "button", class: "primary", "data-act": "explain-send", text: "Rückmeldung holen", onclick: async () => {
      if (send.getAttribute("aria-disabled") === "true" || !aid("aidExplain")) return; // aria-disabled: der Fokus bleibt (Prüfung 14) // nur im Modus «Lernen»
      send.setAttribute("aria-disabled", "true"); msg.textContent = "Die KI liest deine Erklärung …"; result.replaceChildren();
      try {
        const f = await explainFeedback(sample, { lesson, text: input.value, profile: ctx.profile?.(lesson), language: languageOf(lesson), clear: clearMode(), question });
        if (!onLesson(cur) || !result.isConnected) return;
        msg.textContent = ""; answered = input.value; keepTile(ctx, cur, "explain");
        result.replaceChildren(...[list("Das stimmt", f.right, "ok"), list("Das fehlt noch", f.gaps, "gap"), list("Das stimmt so nicht", f.wrong, "bad"),
          f.step !== null ? h("p", {}, h("button", { type: "button", "data-act": "explain-step", onclick: () => goStep(f.step) }, h("span", { text: `Schritt ${stepLabel(lesson, f.step)} nochmals ansehen` }))) : null].filter(Boolean));
      } catch (e) { if (onLesson(cur)) msg.textContent = messageOf(e); } finally { send.setAttribute("aria-disabled", "false"); }
    } });
    const box = h("details", { id: "explain", class: "selftest" }, h("summary", { text: "Erklär es selbst" }),
      h("p", { class: "meta", text: "Schreib in eigenen Worten, was du aus der Lektion mitnimmst. Die KI sagt dir, was stimmt, was fehlt und was nicht stimmt." }),
      choose, input, h("div", { class: "controls" }, send), msg, result);
    working.push(() => !box.hidden && (send.getAttribute("aria-disabled") === "true" || (box.open && !!input.value.trim() && input.value !== answered))); // Claude liest sie, oder eine offene, noch nicht beantwortete Erklärung (Nachprüfung 8: zugeklappt oder beantwortet hält sie keine neue Fassung auf)
    out.push(box); keys.set(box, "aidExplain");
  }
  // Multiple Choice: Die KI schreibt die Fragen beim ersten Aufklappen einmal; danach kommen sie aus dem Speicher.
  if (sample || extrasOf(cur.id).quiz.length) {
    const { store, state, doc, signature, allLessons } = ctx;
    const body = h("div", {}), msg = h("p", { class: "msg", role: "status", tabindex: "-1" });
    let busy = false, box = null, unsaved = null;
    // «Neue Fragen erzeugen» steht immer unter den Fragen, nicht erst beim Ergebnis; der Hinweis zeigt, wenn die Lektion seither geändert wurde.
    const fresh = h("button", { type: "button", class: "quiet", "data-act": "mc-new", text: "Neue Fragen erzeugen", onclick: () => make(true) });
    const stale = h("p", { id: "mc-stale", class: "meta", text: "Die Lektion wurde seither geändert. Die Fragen passen vielleicht nicht mehr ganz." });
    const foot = h("div", { class: "controls mc-foot" }, fresh);
    const tidy = () => { const x = extrasOf(cur.id); foot.hidden = !sample || !x.quiz.length || busy; stale.hidden = busy || !x.quiz.length || !x.quizSig || x.quizSig === signature(lesson); };
    const stored = () => extrasOf(cur.id).quiz;
    // Fokus nur setzen, wenn er im Bereich liegt oder verloren ging (der Knopf, der ihn hatte, ist weg) – nie jemandem wegnehmen, der anderswo tippt.
    const mayFocus = () => !doc.activeElement || doc.activeElement === doc.body || box.contains(doc.activeElement);
    const onAnswer = (x, chosen, ok) => { if (!ok) noteConfusion(ctx, cur, x, chosen); noteMcError(ctx, cur, lesson, x, chosen, ok); }; // Fehlerheft (Idee 3)
    const show = (focus = false) => { msg.textContent = ""; renderMc(body, stored(), { focus, onAgain: () => show(true), onDone: (r) => keepTile(ctx, cur, "mc", r), onAnswer }); tidy(); };
    // Ein anderes Fenster kann die Fragen inzwischen erzeugt haben: vor dem ersten Aufruf frisch nachsehen.
    const refresh = async () => {
      if (!store?.ready) return;
      try { const x = await store.getExtras(cur.id); state.extras = { ...state.extras, [cur.id]: x }; cur.tilesRefresh?.(); } catch { /* dann gilt der bekannte Stand */ }
    };
    const make = async (replace = false) => {
      if (busy || !aid("aidQuiz")) return; // nur im Modus «Lernen»
      busy = true; body.replaceChildren(); msg.textContent = "Die KI schreibt die Fragen …"; tidy();
      if (mayFocus() && replace) msg.focus?.();
      try {
        if (!replace) { await refresh(); if (stored().length) { if (onLesson(cur) && aid("aidQuiz")) show(mayFocus()); return; } }
        // Kam die Antwort schon, nur das Speichern nicht: nicht nochmals fragen.
        const quiz = unsaved ?? await generateQuiz(sample, { lesson, profile: ctx.profile?.(lesson), language: languageOf(lesson), clear: clearMode() });
        if (!aid("aidQuiz")) { if (onLesson(cur)) { msg.textContent = ""; box.open = false; } return; } // inzwischen im Modus «Entdecken»: nichts speichern, nichts zeigen
        if (!allLessons().some((l) => l.id === cur.id)) return; // inzwischen gelöscht: keinen verwaisten Eintrag anlegen
        unsaved = quiz;
        await changeExtras(cur.id, (x) => setQuiz(x, quiz, signature(lesson)));
        unsaved = null;
        if (onLesson(cur) && body.isConnected) show(mayFocus());
      } catch (e) {
        if (!onLesson(cur)) return;
        // Die bisherigen Fragen bleiben benutzbar, wenn neue nicht zustande kommen.
        if (stored().length) show(mayFocus());
        else body.replaceChildren(h("div", { class: "controls" }, h("button", { type: "button", "data-act": "mc-retry", text: "Nochmals versuchen", onclick: () => make(true) })));
        msg.textContent = messageOf(e);
      } finally { busy = false; tidy(); }
    };
    box = h("details", { id: "mc", class: "selftest" }, h("summary", { text: "Multiple Choice" }),
      h("p", { class: "meta", text: "Auswahlfragen zur Lektion. Die KI schreibt sie einmal; danach bleiben sie gespeichert." }), body, msg, stale, ...(sample ? [foot] : []));
    tidy(); foot.hidden = true; stale.hidden = true; // erst mit den Fragen zeigen
    box.addEventListener("toggle", () => { if (!box.open || body.firstChild || busy || !aid("aidQuiz")) return; if (stored().length) show(); else make(); });
    // Solange Claude schreibt oder Fragen angefangen sind, wird die Lektion nicht unter den Händen neu aufgebaut.
    working.push(() => busy || (box.open && !box.hidden && !!body.querySelector(".mc-q")));
    out.push(box); keys.set(box, "aidQuiz");
  }
  // Tafel aus dem Kopf aufbauen und «Tafel erklären»: an einer Tafel mit mindestens drei Kästen, ohne Aufruf von Claude
  if (rebuildSteps(lesson).length) {
    for (const [id, key, title, lead, render] of [
      ["rebuild", "aidRebuild", "Tafel aus dem Kopf aufbauen", "Die Tafel ist leer. Setz die Kästen in der Reihenfolge, in der die Erklärung sie brachte. Danach siehst du, wo du abgewichen bist. Keine Note.", renderRebuild],
      ["draw", "aidDraw", "Aus dem Gedächtnis zeichnen", "Zeichne das Bild eines Schritts frei auf einer leeren Tafel. Danach liegt das Original blass darüber, und du markierst selbst, was du hattest. Keine Note.", renderMemoryDraw],
      ["explain-board", "aidExplainBoard", "Tafel erklären", "Du erklärst den Schritt per Stimme oder Text. Es zählen die Beziehungen: Ein Pfeil leuchtet auf, wenn du sagst, was dort läuft oder wozu er nötig ist. Mit «Fertig» gibt die KI eine kurze Rückmeldung.", renderExplainBoard]]) {
      const body = h("div", {});
      const box = h("details", { id, class: "selftest" }, h("summary", { text: title }), h("p", { class: "meta", text: lead }), body);
      // Ergebnis von «Aufbauen» bei der Lektion speichern: die Fünf-Minuten-Runde wiederholt gezielt (Lerntest 1.12.2026)
      const onDone = (r) => { if (r?.total) keepTile(ctx, cur, id, { hits: r.hits, total: r.total }, id === "draw" ? undefined : (x) => setDrill(x, id === "rebuild" ? "rebuild" : "explain", { lessonStep: r.step, sig: r.sig, hits: r.hits, total: r.total }, ctx.now?.() ?? new Date())); }; // ein Speichern: Kachel und Stand je Schritt
      box.addEventListener("toggle", () => { if (box.open && !body.firstChild) render(body, ctx, lesson, { goStep, onDone, busy: (fn) => working.push(() => !box.hidden && fn(box.open)), pause: () => { cur.player?.pause?.(); cur.hushAnswer?.(); } }); }); // pause: auch eine vorgelesene Antwort (Prüfung 5.12. Abend)
      out.push(box); keys.set(box, key);
    }
  }
  // Störfall-Szenario: Die KI schreibt die Lage einmal (aus «In der Praxis» und «Aktuelle Probleme»); danach kommt sie aus dem Speicher.
  if (canIncident(lesson) && (sample || extrasOf(cur.id).incident)) {
    const { store, state, signature, allLessons, doc } = ctx;
    const body = h("div", {}), msg = h("p", { class: "msg", role: "status" });
    let busy = false;
    const stored = () => fitIncident(extrasOf(cur.id).incident, lesson);
    const show = () => { const inc = stored(); const x = extrasOf(cur.id); msg.textContent = inc && x.incidentSig && signature && x.incidentSig !== signature(lesson) ? "Die Lektion wurde seither geändert. Der Störfall passt vielleicht nicht mehr ganz." : ""; if (inc) renderIncident(body, ctx, lesson, inc, { onNew: sample ? () => make(true) : null, onDone: (r) => { if (r) keepTile(ctx, cur, "incident", {}, (x) => setDrill(x, "incident", r, ctx.now?.() ?? new Date())); } }); };
    const make = async (replace = false) => {
      if (busy || !aid("aidIncident")) return;
      busy = true; body.replaceChildren(); msg.textContent = "Die KI schreibt die Lage …";
      // Der gedrückte Knopf ist weg: der Fokus geht zur Meldung und danach zur neuen Lage – ausser man ist inzwischen anderswo (Prüfung 13).
      const lost = () => !doc.activeElement || doc.activeElement === doc.body || doc.activeElement === msg || body.contains(doc.activeElement);
      const toBody = () => { if (lost()) body.querySelector("button:not([disabled])")?.focus?.(); };
      msg.tabIndex = -1; if (lost()) msg.focus?.();
      try {
        if (!replace && store?.ready) { try { const x = await store.getExtras(cur.id); state.extras = { ...state.extras, [cur.id]: x }; cur.tilesRefresh?.(); } catch { /* bekannter Stand */ } if (stored()) { if (onLesson(cur)) { show(); toBody(); } return; } }
        const inc = await generateIncident(sample, { lesson, profile: ctx.profile?.(lesson), language: languageOf(lesson), clear: clearMode() });
        if (!aid("aidIncident") || !allLessons().some((l) => l.id === cur.id)) return;
        await changeExtras(cur.id, (x) => setIncident(x, inc, signature(lesson)));
        if (onLesson(cur) && body.isConnected) { show(); toBody(); }
      } catch (e) {
        if (!onLesson(cur)) return;
        const back = lost();
        if (stored()) show();
        else body.replaceChildren(h("div", { class: "controls" }, h("button", { type: "button", "data-act": "incident-retry", text: "Nochmals versuchen", onclick: () => make(true) })));
        msg.textContent = messageOf(e);
        if (back) body.querySelector("button:not([disabled])")?.focus?.();
      } finally { busy = false; }
    };
    working.push(() => busy);
    const box = h("details", { id: "incident", class: "selftest" }, h("summary", { text: "Störfall üben" }),
      h("p", { class: "meta", text: "Eine Lage aus «In der Praxis»: Du wählst, was du prüfst. Die Tafel zeigt, was jede Prüfung ergibt." }), body, msg);
    box.addEventListener("toggle", () => { if (!box.open || body.firstChild || busy || !aid("aidIncident")) return; if (stored()) show(); else make(); });
    out.push(box); keys.set(box, "aidIncident");
  }
  // Tafel wird leerer und Verwechsler-Training (Lernideen Paket 2)
  const fade = fadePart(ctx, cur, lesson, { goStep });
  if (fade) { out.push(fade); keys.set(fade, "aidFade"); }
  const confuse = confusePart(ctx, cur, lesson);
  const errors = errorsPart(ctx, cur); out.push(errors); keys.set(errors, "aidErrors"); // Fehlerheft (vierte Ideenrunde)
  out.push(confuse); keys.set(confuse, "aidConfuse"); working.push(() => confuse.open && !confuse.hidden && !!confuse.querySelector(".confuse-pair"));
  const sync = () => { let n = 0; for (const [box, key] of keys) { box.hidden = !aid(key); if (!box.hidden) n++; } return n; };
  sync();
  // Solange Claude schreibt oder prüft, etwas angefangen ist oder ein eigenes Diktat läuft, wird die Lektion nicht unter den Händen neu aufgebaut.
  cur.aidBusy = () => working.some((fn) => fn());
  return { nodes: out, sync };
}

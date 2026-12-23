// Idee 8 «Fünf-Minuten-Runde» (Modus «Lernen»): fällige Karten, eine Tafel zum Wiederaufbauen und ein Störfall, gemischt, nach rund fünf Minuten fertig.
// Kein Punktestand, kein Zeitdruck: die Zeit steht erst am Schluss da.
import { mixedDue } from "./mixed.js";
import { validateLesson } from "./schema.js";
import { keepLang, lessonLang, movedCardKey } from "./content-lang.js";
import { rebuildSteps, renderRebuild } from "./rebuild.js";
import { fitIncident, renderIncident } from "./incident.js";
import { cleanExtras, setDrill, drillFor } from "./extras.js";
import { renderTrouble } from "./trouble.js";

const MAX_CARDS = 4;
const side = (s) => String(typeof s === "object" && s ? s.text ?? "" : s ?? "");
// Aufgaben der Runde. lessons: mit Karten (cardsOf). extras: state.extras. Ohne Material: [].
export function planRound({ lessons, progress, extras = {}, now, rnd = Math.random, signature = null }) {
  const cards = mixedDue(lessons, progress, now, rnd).slice(0, MAX_CARDS).map((c) => ({ kind: "card", ...c }));
  const started = lessons.filter((l) => progress?.[l.id]?.lastVisit || (progress?.[l.id]?.seen ?? []).length);
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
  // Gezielt wiederholen (Lerntest 1.12.2026): zuerst eine Tafel, die beim letzten Aufbauen Fehler hatte, sonst eine noch nie aufgebaute, sonst irgendeine.
  const drill = (l) => cleanExtras(extras[l.id]).drill;
  // schwach: beim letzten Aufbauen oder Erklären dieser Tafel fehlte etwas
  // Auf der bereinigten Lektion (wie die Lektion-Ansicht): ein roher, kaputter Schritt legt die Runde nicht lahm (Prüfung 5.12. Abend, M8)
  const clean = new Map(started.map((l) => [l, validateLesson(l).lesson])); // einmal bereinigt, für Tafeln, Störfälle und Stolperfallen (Prüfung 6.12.2026)
  const slots = [...clean.values()].flatMap((l) => rebuildSteps(l).map((step) => ({ lesson: l, step, last: drillFor(drill(l), "rebuild", l, step), told: drillFor(drill(l), "explain", l, step) })));
  const weak = slots.filter((x) => [x.last, x.told].some((r) => r && r.hits < r.total)), fresh = slots.filter((x) => !x.last);
  const tasks = [...cards];
  const board = weak.length ? pick(weak) : fresh.length ? pick(fresh) : slots.length ? pick(slots) : null;
  if (board) tasks.push({ kind: "rebuild", lesson: board.lesson, step: board.step });
  // Ein Störfall zu einer älteren Fassung kommt nicht in die Runde (Prüfung 12: Lage und Ursache passen vielleicht nicht mehr zur Tafel).
  // Die gespeicherte Kennung stammt von der gezeigten (geprüften) Fassung; ein Dokument des Recherche-Tasks ist nicht in dieser Form (Prüfung 16)
  const current = (l) => { const sig = cleanExtras(extras[l.id]).incidentSig; return !signature || !sig || sig === signature(l) || sig === signature(validateLesson(l).lesson); };
  const all = started.filter(current).map((l) => ({ lesson: l, inc: fitIncident(cleanExtras(extras[l.id]).incident, clean.get(l)), wrong: drill(l)?.incident?.wrong ?? null })).filter((x) => x.inc);
  const missed = all.filter((x) => x.wrong > 0), untried = all.filter((x) => x.wrong === null);
  const incidents = missed.length ? missed : untried.length ? untried : all;
  const pits = started.flatMap((l) => (clean.get(l).practice?.pitfalls ?? []).filter((p) => p?.symptom && (p.cause || p.fix)).map((p) => ({ lesson: l, pitfall: p })));
  if (incidents.length) tasks.push({ kind: "incident", ...pick(incidents) });
  else if (pits.length) tasks.push({ kind: "trouble", ...pick(pits) });
  return tasks.length >= 2 ? tasks : [];
}
// Gibt es eine Runde? Zwei fällige Karten reichen schon (sie allein sind zwei Aufgaben); sonst entscheidet der Plan.
// So bereinigt die Wandtafel bei vielen Lektionen nicht bei jedem Neuzeichnen alle Lektionen (Prüfung 12, C-14). due: Zahl der fälligen Karten (dueSummary).
export const roundReady = ({ due = 0, ...args }) => due >= 2 || planRound(args).length > 0;
// Knopf «5-Minuten-Runde» unter den fälligen Karten. due: Liste aus dueSummary. Geplant wird erst beim Klick; ist dann nichts mehr da, zeichnet refresh neu.
export function roundButton(h, box, { due, ...data }, start, refresh) {
  if (!roundReady({ ...data, due: due.reduce((n, d) => n + d.due, 0) })) return;
  const go = () => { const round = planRound(data); if (round.length) start(round); else refresh(); };
  box.appendChild(h("p", {}, h("button", { type: "button", "data-act": "round", text: "5-Minuten-Runde", onclick: go })));
}
const summary = (tasks) => {
  const n = (k) => tasks.filter((t) => t.kind === k).length, c = n("card"), b = n("rebuild"), s = n("incident"), f = n("trouble");
  return [c ? `${c} ${c === 1 ? "Karte" : "Karten"}` : "", b ? "1 Tafel" : "", s ? "1 Störfall" : "", f ? "1 Fall" : ""].filter(Boolean);
};

// ctx: { h, doc, view, store, state, now, openLesson, translator }. onExit(): zurück zur Wandtafel.
export function showRound(ctx, tasks, { onExit }) {
  const { h, view, store, now } = ctx;
  let at = -1, started = 0, endedEarly = false;
  // Erledigte Aufgaben, nicht Handlungen: «Nochmals» und die Wiederholung derselben Karte zählen einmal, ebenso mehrfaches «Fertig» einer Tafel (Prüfung 5.12.2026 nachmittags)
  const done = new Set(), mark = (t) => done.add(t.of ?? t);
  // Ergebnis bei der Lektion speichern, damit die nächste Runde Übersehenes gezielt wiederholt (ohne Speicher: nur für diese Runde)
  const keep = (t, kind, data) => { mark(t); ctx.changeExtras?.(t.lesson.id, (x) => setDrill(x, kind, data, now()))?.catch?.(() => {}); };
  const dots = h("div", { class: "round-dots", "aria-hidden": "true" });
  const bar = h("progress", { max: String(tasks.length), value: "0", "aria-label": "Fortschritt der Runde" });
  const where = h("p", { class: "meta" }), stage = h("div", { class: "round-stage" }), msg = h("p", { class: "msg", role: "status" }), foot = h("div", { class: "controls" });
  const root = h("section", { id: "round", class: "frame round", "aria-label": "Fünf-Minuten-Runde" }, h("h2", { class: "hand", text: "Fünf-Minuten-Runde" }), dots, where, stage, msg, foot, bar);
  const next = () => { at++; draw(); };
  // «Runde beenden» (Prüfung 5.12.2026, Befund 9; Entscheid Guy: mit Abschluss): Bewertetes ist schon gespeichert, der Rest bleibt fällig.
  const total = () => tasks.filter((x) => !x.again).length; // ohne eingeschobene Wiederholungen («Nochmals»)
  const endNow = () => { if (at < 0 || at >= tasks.length) return; endedEarly = true; const n = total(); at = tasks.length; draw(n); };
  const lastCard = () => tasks.reduce((k, x, i) => (x.kind === "card" ? i : k), at); // die Karte kommt nach der letzten Karte, vor Tafel und Störfall
  const btn = (text, act, fn, primary = false) => h("button", { type: "button", "data-act": act, ...(primary ? { class: "primary" } : {}), text, onclick: fn });
  function draw(endTotal = 0) {
    dots.replaceChildren(...tasks.map((t, k) => h("span", { class: `round-dot ${t.kind === "card" ? "is-card" : "is-task"}${k < at ? " done" : ""}${k === at ? " now" : ""}` })));
    bar.max = String(tasks.length); bar.value = Math.max(0, Math.min(tasks.length, at));
    msg.textContent = ""; foot.replaceChildren();
    if (at < 0) {
      where.textContent = "Zeile «Heute» auf der Wandtafel";
      stage.replaceChildren(h("p", { class: "hand round-big" }, h("span", { text: "Heute:" }), " ", ...summary(tasks).flatMap((s, k) => [k ? " · " : "", h("span", { text: s })]).filter(Boolean)), h("p", { class: "meta", text: "rund 5 Minuten" }),
        h("p", { text: "Kurze Aufgaben aus verschiedenen Lektionen, bunt gemischt. Kein Punktestand, kein Druck." }));
      foot.replaceChildren(btn("Runde starten", "round-start", () => { started = now().getTime(); next(); }, true), btn("Zur Wandtafel", "round-exit", onExit));
      foot.querySelector("button")?.focus?.(); // der Knopf «5-Minuten-Runde» ist weg: Fokus auf «Runde starten» (Prüfung 16)
      return;
    }
    if (at >= tasks.length) {
      const s = Math.max(0, Math.round((now().getTime() - started) / 1000));
      where.textContent = "Abschluss";
      const mmss = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      if (endedEarly) stage.replaceChildren(h("p", { class: "hand round-big", text: `Beendet nach ${mmss} · ${Math.min(done.size, endTotal || total())} von ${endTotal || total()} erledigt` }), h("p", { class: "meta", text: "Was du nicht mehr gemacht hast, bleibt fällig und kommt in einer nächsten Runde wieder." }));
      else stage.replaceChildren(...(done.size ? [h("p", { class: "hand round-big", text: `Fertig nach ${mmss}` }), h("p", { class: "meta", text: "Was du nochmals wolltest oder übersehen hast, kommt in einer nächsten Runde wieder." })]
        : [h("p", { class: "hand round-big", text: "Alles übersprungen." }), h("p", { class: "meta", text: "Die Aufgaben bleiben fällig und kommen in der nächsten Runde wieder." })]));
      foot.replaceChildren(btn("Zur Wandtafel", "round-exit", (ev) => { if (ev?.detail > 1) return; onExit(); }, true)); // der zweite Klick eines Doppelklicks verlässt den Abschluss nicht (Prüfung 15)
      foot.querySelector("button")?.focus?.();
      return;
    }
    let rating = false; // nur einmal bewerten, auch bei Doppelklick (Prüfung 12); solange gespeichert wird, überspringt «Überspringen» nichts (Prüfung 5.12. Nachmittag, Mittel 6)
    const t = tasks[at], once = (fn) => (ev) => { if (ev?.detail > 1) return; fn(); }, skip = btn("Überspringen", "round-skip", once(() => { if (!rating) next(); })); // der zweite Klick eines Doppelklicks trifft sonst den Knopf der nächsten Aufgabe (Prüfung 13)
    if (t.kind === "card") {
      const k = tasks.slice(0, at + 1).filter((x) => x.kind === "card").length, total = tasks.filter((x) => x.kind === "card").length; // «Nochmals»: der Zähler wächst um 1 (Punkt 7c, so gewollt)
      where.replaceChildren(h("span", { text: `Karte ${k} von ${total}` }), " · ", h("span", { translate: "no", text: t.title }));
      const back = h("p", { class: "answer", translate: "no", text: side(t.card.back) }); back.hidden = true;
      const rate = async (known) => { if (rating) return; rating = true; skip.setAttribute("aria-disabled", "true"); for (const b of foot.querySelectorAll('[data-act="round-known"], [data-act="round-again"]')) b.setAttribute("aria-disabled", "true"); const had = done.has(t.of ?? t); mark(t); let saved = true; const back = !known && !t.again; if (back) tasks.splice(lastCard() + 1, 0, { ...t, again: true, of: t.of ?? t }); /* einmal je Karte und Runde (Prüfer, Befund 7) */ try { await store.rateCard(t.lessonId, movedCardKey(ctx.state, t.lessonId, t.key), known); /* inzwischen übersetzt: der Stand hängt am neuen Text (Prüfung 5) */ } catch { saved = false; if (!had) done.delete(t.of ?? t); /* nicht gespeichert: zählt nicht als erledigt, die Runde geht weiter */ } if (endedEarly) return; /* inzwischen beendet (Escape): der Abschluss bleibt */ next(); msg.textContent = !saved ? "Die Bewertung wurde nicht gespeichert. Die Karte bleibt fällig." : back ? "Nochmals: Die Karte kommt in dieser Runde wieder." : ""; }; // «Nochmals»: nach den übrigen Karten dieser Runde nochmals (Punkt 7c)
      const flip = btn("Umdrehen", "round-flip", (ev) => { if (ev?.detail > 1) return; back.hidden = false; flip.remove(); foot.prepend(btn("Gewusst", "round-known", (ev) => { if (!(ev?.detail > 1)) rate(true); }, true), btn("Nochmals", "round-again", (ev) => { if (!(ev?.detail > 1)) rate(false); })); /* Doppelklick auf «Umdrehen» bewertet nicht */ foot.querySelector("button")?.focus?.(); }, true);
      stage.replaceChildren(h("p", { class: "hand round-big", translate: "no", text: side(t.card.front) }), back);
      foot.replaceChildren(flip, skip);
    } else if (t.kind === "rebuild") {
      where.replaceChildren(h("span", { text: "Tafel aufbauen" }), " · ", h("span", { translate: "no", text: t.lesson.title }));
      const done = btn("Erledigt, weiter", "round-next", once(next), true); done.hidden = true;
      renderRebuild(stage, ctx, t.lesson, { startStep: t.step ?? null, goStep: (i) => ctx.openLesson(t.lesson.id, { startAt: i, play: true }), onDone: (r) => { done.hidden = false; if (r) keep(t, "rebuild", { lessonStep: r.step, sig: r.sig, hits: r.hits, total: r.total }); } });
      foot.replaceChildren(done, skip);
    } else if (t.kind === "incident") {
      where.replaceChildren(h("span", { text: "Störfall" }), " · ", h("span", { translate: "no", text: t.lesson.title }));
      const done = btn("Erledigt, weiter", "round-next", once(next), true); done.hidden = true;
      renderIncident(stage, ctx, t.lesson, t.inc, { onDone: (r) => { done.hidden = false; if (r) keep(t, "incident", r); } });
      foot.replaceChildren(done, skip);
    } else {
      where.replaceChildren(h("span", { text: "Fehlersuche" }), " · ", h("span", { translate: "no", text: t.lesson.title }));
      renderTrouble(stage, [t.pitfall]);
      foot.replaceChildren(btn("Erledigt, weiter", "round-next", once(() => { mark(t); next(); }), true), skip);
    }
    foot.appendChild(h("button", { type: "button", "data-act": "round-end", class: "round-end", text: "Runde beenden", "aria-keyshortcuts": "Escape", onclick: once(endNow) }));
    (stage.querySelector("button") ?? foot.querySelector("button"))?.focus?.();
  }
  // Escape beendet die Runde wie der Knopf, wenn niemand sonst die Taste beansprucht (Vollbild, Schnellsuche, Anleitung)
  const onKey = (ev) => { if (!root.isConnected) { root.ownerDocument.removeEventListener("keydown", onKey); return; } if (ev.key === "Escape" && !ev.defaultPrevented && at >= 0 && at < tasks.length) { ev.preventDefault(); endNow(); } };
  root.ownerDocument.addEventListener("keydown", onKey);
  view.replaceChildren(root);
  // Inhalte der Aufgabe mit der Sprache ihrer Lektion (Prüfung 16); bei einer Karte die Sprache der Karte
  keepLang(stage, () => { const t = tasks[at]; return !t ? "" : t.kind === "card" ? (t.card?.front?.language === "en" ? "en" : "de") : lessonLang(t.lesson); });
  draw();
  return root;
}

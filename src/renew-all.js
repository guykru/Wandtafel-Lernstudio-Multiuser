// Alle Lektionen erneuern (Einstellungen → «Daten und Technik»): damit bestehende Lektionen neue Funktionen bekommen
// (Merksätze, Animationen, Videos, Produktnamen). Zwei Wege: über die Warteschlange (gründlich, im Hintergrund) oder sofort im Fenster.
import { hasImages, isResearched } from "./schema.js";
import { generateQuick, progressNote } from "./generate.js";
import { drainMessage } from "./queue-drain.js";

const kind = (l) => l?.sourceType ?? "claude"; // ältere Lektionen ohne Feld gelten als Claude-Wissen

// queued: Claude-Wissen und Recherche (eigene Unterlagen und Websites würden zur Web-Recherche über ihr Thema), ohne wartende.
// now: nur Schnellversionen aus Claude-Wissen (recherchierte verlören ihre Quellen).
// Nie: Lektionen mit eigenen Bildern oder eigenen Abzweigungen (sie würden ersetzt) und Lektionen, die gerade entstehen.
// Ein Entwurf mit building, älter als 15 Minuten, ist hängengeblieben (Fenster mitten im Entstehen geschlossen, wie in live-create.js) und wird erneuert (Prüfung 12).
const STALE = 15 * 60000;
const hasBranches = (l) => Array.isArray(l?.steps) && l.steps.some((s) => !!s?.branch);
export function renewPlan(lessons, { pending = () => null, building = () => false, now = () => Date.now() } = {}) {
  const busy = (l) => { if (!l.building) return false; const t = Date.parse(l.buildingAt ?? ""); return !Number.isFinite(t) || now() - t < STALE; }; // ohne Zeitpunkt: vorsichtshalber «entsteht»
  const list = (Array.isArray(lessons) ? lessons : []).filter((l) => !busy(l) && !building(l.id));
  const skippedImages = list.filter(hasImages);
  // Auch eigene Abzweigungen (Antworten auf eigene Fragen, als Schritte angehängt) würden ersetzt (Prüfung 13).
  const skippedBranches = list.filter((l) => !hasImages(l) && hasBranches(l));
  const free = list.filter((l) => !hasImages(l) && !hasBranches(l));
  return {
    queued: free.filter((l) => ["claude", "research"].includes(kind(l)) && !pending(l.id)),
    now: free.filter((l) => kind(l) === "claude" && !isResearched(l) && l.status !== "researched" && !pending(l.id)), // eine herabgestufte Recherche wird nicht «sofort» aus Claude-Wissen ersetzt
    skippedImages, skippedBranches,
    skippedOwn: free.filter((l) => ["document", "website"].includes(kind(l))),
  };
}

export async function renewQueued(lessons, { enqueue, start, base = () => ({}) }) {
  let count = 0, error = null;
  try { for (const l of lessons) { await enqueue({ type: isResearched(l) ? "refresh" : "research", lessonId: l.id, topic: l.topic || l.title, ...base(l) }); count++; } } catch (e) { error = e; }
  const message = count ? await start() : ""; // auch nach einem Fehler: was angelegt ist, soll laufen
  return { count, message, error };
}

// Ist die Lektion noch dieselbe wie in der Momentaufnahme? Sonst überspringen (gelöscht, anderswo geändert, neue Bilder, inzwischen recherchiert).
const same = (old, cur) => !!cur && !hasImages(cur) && !hasBranches(cur) && !!cur.building === !!old.building && !isResearched(cur) && String(cur.editedAt ?? "") === String(old.editedAt ?? "") && JSON.stringify(cur.steps ?? []) === JSON.stringify(old.steps ?? []);

// Nacheinander, eine Lektion nach der anderen. fresh(id): die Lektion, wie sie jetzt ist (vor dem Erzeugen und vor dem Speichern geprüft).
// cancelled(): nach der laufenden Lektion aufhören. Ein Fehler (z. B. Limit oder Speichern) beendet den Lauf.
export async function renewNow(lessons, { generate, save, resetProgress, fresh = async (id) => lessons.find((l) => l.id === id), say = () => {}, cancelled = () => false, skip = () => false }) {
  let done = 0, kept = 0, skipped = 0;
  const result = (extra) => ({ done, kept, skipped, stopped: false, error: null, ...extra });
  for (let i = 0; i < lessons.length; i++) {
    if (cancelled()) return result({ stopped: true });
    const old = lessons[i];
    say(`Lektion ${i + 1} von ${lessons.length} wird neu erzeugt: ${old.title}`);
    if (skip(old.id) || !same(old, await fresh(old.id))) { skipped++; continue; }
    let r;
    try { r = await generate(old); } catch (e) { return result({ error: e }); }
    // Eine unvollständige Fassung ersetzt die bestehende Lektion nicht (wie bei «Neu erzeugen»).
    if (r.incomplete || (r.noAppendix && (old.cards?.length || old.terms?.length))) { kept++; continue; }
    const cur = await fresh(old.id);
    if (skip(old.id) || !same(old, cur)) { skipped++; continue; } // während des Erzeugens gelöscht oder geändert
    const full = { ...r.lesson, id: old.id };
    const guided = cur.practice?.guide?.length ? cur.practice : old.practice; // die Anleitung aus dem Stand von jetzt (inzwischen erzeugt: sie bleibt)
    if (guided?.guide?.length) full.practice = { requirements: [], pitfalls: [], ...(full.practice ?? {}), guide: guided.guide, guideVia: guided.guideVia };
    try { await save(full); await resetProgress(old.id); } catch (e) { return result({ error: e }); }
    done++;
  }
  return result({ stopped: cancelled() && done + kept + skipped < lessons.length });
}

// Ein Lauf «Sofort» gehört der App, nicht dem Kasten: Er übersteht einen Wechsel der Ansicht, und es läuft nie ein zweiter.
let run = null; // { stop, progress, result, onChange }

// Kasten in den Einstellungen: Zahlen, zwei Wege, Rückfrage vor dem Start, Aufhören während «Sofort».
export function renewBox(ctx) {
  const { h, state, store, sample, pendingFor, profile, lessonLength, languageOf, clearMode, today, startQueue, messageOf, signature, allLessons, live, stopCurrent, now, drain, nextRunText = () => "" } = ctx;
  // Der Task erledigt einen Auftrag pro Lauf (4.12.2026): die App arbeitet Lauf um Lauf ab wie «Jetzt abarbeiten».
  const startAll = drain ? async () => { await drain.start(); return drainMessage(drain.last, nextRunText()); } : startQueue;
  const msg = h("p", { id: "renew-msg", class: "msg", role: "status" });
  const ask = h("div", { id: "renew-ask" });
  const progress = h("p", { id: "renew-progress", class: "meta", "aria-live": "off" });
  const plan = () => renewPlan(allLessons(), { pending: pendingFor, building: (id) => !!live?.planOf?.(id), now: () => now().getTime() });
  const n = (k, one, many) => (k === 1 ? `1 ${one}` : `${k} ${many}`);
  const qBtn = h("button", { type: "button", "data-act": "renew-queue" });
  const nowBtn = h("button", { type: "button", "data-act": "renew-now" });
  const stopBtn = h("button", { type: "button", "data-act": "renew-stop", text: "Nach dieser Lektion aufhören", onclick: () => { if (run) run.stop = true; stopBtn.disabled = true; } });
  let queuing = false;
  const sentences = (el, parts) => el.replaceChildren(...parts.filter(Boolean).flatMap((t, i) => [...(i ? [" "] : []), h("span", { text: t })])); // je Satz ein Element: einzeln übersetzbar
  const label = () => {
    const p = plan(), busy = !!run || queuing;
    qBtn.textContent = `Über die Warteschlange (${n(p.queued.length, "Lektion", "Lektionen")})`; qBtn.disabled = busy || !p.queued.length || !store.ready;
    nowBtn.textContent = `Sofort in diesem Fenster (${n(p.now.length, "Schnellversion", "Schnellversionen")})`; nowBtn.disabled = busy || !p.now.length || !sample || !store.ready;
    progress.textContent = run ? run.progress : "";
    stopBtn.hidden = !run; stopBtn.disabled = !!run?.stop;
  };
  const confirm = (texts, go, back) => {
    const yes = h("button", { type: "button", class: "primary", "data-act": "renew-confirm", text: "Starten", onclick: () => { ask.replaceChildren(); go(); } });
    const p = h("p", {}); sentences(p, texts);
    ask.replaceChildren(h("div", { class: "note" }, p, h("div", { class: "controls" }, yes, h("button", { type: "button", "data-act": "renew-cancel", text: "Abbrechen", onclick: () => { ask.replaceChildren(); back.focus?.(); } }))));
    yes.focus?.();
  };
  const base = (l) => ({ profile: profile(), length: lessonLength(), language: languageOf(l), mode: clearMode() ? "clear" : "normal" });
  qBtn.addEventListener("click", () => {
    const p = plan();
    msg.textContent = "";
    confirm([`${n(p.queued.length, "Lektion", "Lektionen")} in die Warteschlange stellen?`,
      "Der geplante Task recherchiert sie nacheinander, ein Auftrag pro Lauf; die App startet Lauf um Lauf, solange dieses Fenster offen ist. Das braucht viel Claude-Kontingent; den Rest arbeitet «Jetzt abarbeiten» ab (Einstellungen → «Recherche-Task» oder Wandtafel).",
      "Gesehene Schritte beginnen danach neu, der Kartenstand bleibt.",
      p.skippedImages.length ? (p.skippedImages.length === 1 ? "1 Lektion mit eigenen Bildern bleibt, wie sie ist." : `${p.skippedImages.length} Lektionen mit eigenen Bildern bleiben, wie sie sind.`) : "",
      p.skippedBranches.length ? (p.skippedBranches.length === 1 ? "1 Lektion mit eigenen Abzweigungen bleibt, wie sie ist." : `${p.skippedBranches.length} Lektionen mit eigenen Abzweigungen bleiben, wie sie sind.`) : "",
      p.skippedOwn.length ? (p.skippedOwn.length === 1 ? "1 Lektion aus einer eigenen Unterlage oder Website bleibt, wie sie ist." : `${p.skippedOwn.length} Lektionen aus eigenen Unterlagen oder Websites bleiben, wie sie sind.`) : ""], async () => {
      queuing = true; label(); msg.textContent = "Die Aufträge werden angelegt …";
      try {
        const r = await renewQueued(plan().queued, { base, start: startAll, enqueue: async (item) => { const id = await store.enqueue(item); state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }]; return id; } });
        sentences(msg, [r.count === 1 ? "1 Lektion steht in der Warteschlange." : `${r.count} Lektionen stehen in der Warteschlange.`, r.error ? messageOf(r.error) : "", r.message]);
      } catch (e) { msg.textContent = messageOf(e); } finally { queuing = false; label(); qBtn.focus?.(); }
    }, qBtn);
  });
  nowBtn.addEventListener("click", () => {
    const p = plan();
    msg.textContent = "";
    confirm([`${n(p.now.length, "Schnellversion", "Schnellversionen")} neu erzeugen?`, "Das braucht dein Claude-Kontingent und läuft, solange dieses Fenster offen ist.",
      "Gesehene Schritte beginnen neu, der Kartenstand bleibt.", "Recherchierte Lektionen, eigene Unterlagen und Lektionen mit eigenen Bildern oder Abzweigungen bleiben, wie sie sind."], () => start(), nowBtn);
  });
  // Zeigt das Ergebnis; false, wenn dieser Kasten nicht mehr angezeigt wird (dann zeigt es der nächste).
  const fill = (r) => {
    sentences(msg, [`${r.stopped ? "Angehalten" : "Fertig"}: ${r.done === 1 ? "1 Lektion" : `${r.done} Lektionen`} neu erzeugt.`,
      r.kept ? (r.kept === 1 ? "1 Lektion kam unvollständig an und bleibt, wie sie war." : `${r.kept} Lektionen kamen unvollständig an und bleiben, wie sie waren.`) : "",
      r.skipped ? (r.skipped === 1 ? "1 Lektion wurde inzwischen geändert oder gelöscht und übersprungen." : `${r.skipped} Lektionen wurden inzwischen geändert oder gelöscht und übersprungen.`) : "",
      ...(r.error ? ["Abgebrochen:", messageOf(r.error)] : [])]); // je Satz ein Element: der Grund wird für sich übersetzt
  };
  const show = (r) => { if (!msg.isConnected) return false; fill(r); return true; };
  const attach = () => { if (run) { run.onChange = () => label(); run.show = (r) => { label(); return show(r); }; } };
  async function start() {
    if (run) return;
    const list = plan().now;
    run = { stop: false, progress: "", onChange: null, show: null };
    const mine = run;
    attach();
    label(); nowBtn.blur?.(); stopBtn.focus?.();
    let r;
    try {
      r = await renewNow(list, { cancelled: () => mine.stop, skip: (id) => !!pendingFor(id) || !!state.busy?.get(id) || (state.current?.id === id && !!state.current.busy),
        say: (t) => { mine.progress = t; mine.onChange?.(); },
        fresh: async (id) => (allLessons().some((l) => l.id === id) ? await store.getLesson(id) : null),
        generate: (old) => generateQuick(sample, { topic: old.topic || old.title, title: old.title, profile: profile(), today: today(), length: lessonLength(), language: languageOf(old), clear: clearMode(),
          onProgress: (x) => { mine.progress = `${mine.progress.split(" … ")[0]} … ${progressNote(x)}`; mine.onChange?.(); } }),
        save: async (l) => {
          state.signatures.set(l.id, signature(l)); await store.saveLesson(l); state.lessons = state.lessons.map((x) => (x.id === l.id ? l : x));
          if (state.current?.id === l.id) { stopCurrent(); state.current = { id: l.id, lesson: l, play: false, player: null }; } // die offene Lektion zeigt beim Zurückkehren die neue Fassung
        },
        resetProgress: (id) => store.resetProgress(id) });
    } catch (e) { r = { done: 0, kept: 0, skipped: 0, stopped: false, error: e }; }
    run = null;
    if (!mine.show?.(r)) last = r;
  }
  // Ein neuer Kasten hängt sich an einen laufenden Lauf an (nach einem Wechsel der Ansicht) und zeigt dessen Ergebnis.
  if (run) attach(); else if (last) { fill(last); last = null; } // der Kasten hängt beim Aufbau noch nicht im Dokument: ohne Prüfung füllen
  label();
  return h("section", { id: "renew-all", class: "renew-all", "aria-labelledby": "renew-head" },
    h("h3", { id: "renew-head", text: "Alle Lektionen erneuern" }),
    h("p", { class: "meta", text: "Bestehende Lektionen bekommen neue Funktionen (Merksätze, Animationen, Videos, aktuelle Produktnamen) erst, wenn sie neu entstehen. Gründlich und im Hintergrund über die Warteschlange oder sofort als Schnellversion." }),
    h("div", { class: "controls" }, qBtn, nowBtn), ask, h("div", { class: "renew-run" }, progress, stopBtn), msg);
}
let last = null; // Ergebnis eines Laufs, das noch kein Kasten gezeigt hat

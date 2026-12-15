// Alle Lektionen erneuern (Einstellungen → «Daten und Technik»): damit bestehende Lektionen neue Funktionen bekommen
// (Merksätze, Animationen, Videos, Produktnamen). Zwei Wege: über die Warteschlange (gründlich, im Hintergrund) oder sofort im Fenster.
import { hasImages, isResearched } from "./schema.js";
import { generateQuick, progressNote } from "./generate.js";
import { drainMessage } from "./queue-drain.js";
import { ownEdit } from "./sync.js";
import { canSkipRewrite, isRecent, weakSteps } from "./renew-policy.js";

const kind = (l) => l?.sourceType ?? "claude"; // ältere Lektionen ohne Feld gelten als KI-Wissen

// queued: KI-Wissen und Recherche (eigene Unterlagen und Websites würden zur Web-Recherche über ihr Thema), ohne wartende.
// now: nur Schnellversionen aus KI-Wissen (recherchierte verlören ihre Quellen).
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
    queued: free.filter((l) => ["claude", "research"].includes(kind(l)) && !pending(l.id) && l.audience !== "kids"), // Lektionen für Kinder gehen nie an die Recherche (keine Websuche, zehnte Prüfung)
    now: free.filter((l) => kind(l) === "claude" && !isResearched(l) && l.status !== "researched" && !pending(l.id)), // eine herabgestufte Recherche wird nicht «sofort» aus KI-Wissen ersetzt
    skippedImages, skippedBranches,
    skippedOwn: free.filter((l) => ["document", "website"].includes(kind(l))),
  };
}

// «Auf Stand bringen» (4.12.2026): belegte Lektionen als refresh mit ifChanged. Kürzlich geprüfte (renew-policy.js) nur mit all.
// Hat ein Schritt nur eine oder keine Quelle, wird die Lektion neu recherchiert (refresh ohne ifChanged, Entscheid Guy 13.12.2026); rewrite zählt sie.
// «ohne Hersteller- oder Wissenschaftsquelle» heisst nur noch: alle Schritte belegt, aber keine solche Quelle, an der sich «unverändert» prüfen liesse.
// Jede übersprungene Lektion zählt genau einmal, in dieser Reihenfolge der Gründe.
export function standPlan(lessons, { pending = () => null, building = () => false, now = () => Date.now(), today = "", all = false } = {}) {
  const list = Array.isArray(lessons) ? lessons : [];
  const busy = (l) => { if (!l.building) return building(l.id); const t = Date.parse(l.buildingAt ?? ""); return building(l.id) || !Number.isFinite(t) || now() - t < STALE; };
  const skipped = { recent: 0, noResearch: 0, noVendor: 0, own: 0, kids: 0, images: 0, branches: 0, pending: 0, building: 0 }, check = [];
  for (const l of list) {
    const why = busy(l) ? "building" : hasImages(l) ? "images" : hasBranches(l) ? "branches" : ["document", "website"].includes(kind(l)) ? "own"
      : l.audience === "kids" ? "kids" // Lektionen für Kinder: nur einzeln aus der Lektion (Rückfrage, gesicherte Fassung; whole-research.js), nie in der Serie (elfte Prüfung, A-3)
      : l.status !== "researched" || l.unverified === true ? "noResearch" : !canSkipRewrite(l) && !weakSteps(l) ? "noVendor" : pending(l.id) ? "pending" : !all && isRecent(l, today) ? "recent" : null;
    if (why) skipped[why]++; else check.push(l);
  }
  return { check, total: list.length, skipped, rewrite: check.filter((l) => !canSkipRewrite(l)).length };
}
// Die übersprungenen als Teile (je eines für sich übersetzbar): «28 übersprungen:», «19 kürzlich geprüft», …
export function standSkipText(sk) {
  const parts = [[sk.recent, "kürzlich geprüft"], [sk.noResearch, "ohne Recherche"], [sk.noVendor, "ohne Hersteller- oder Wissenschaftsquelle"], [sk.own, sk.own === 1 ? "aus einer eigenen Unterlage oder Website" : "aus eigenen Unterlagen oder Websites"],
    [sk.kids, "für Kinder"],
    [sk.images, "mit eigenen Bildern"], [sk.branches, "mit eigenen Abzweigungen"], [sk.pending, "schon in der Warteschlange"], [sk.building, sk.building === 1 ? "entsteht gerade" : "entstehen gerade"]].filter(([k]) => k > 0);
  const sum = parts.reduce((a, [k]) => a + k, 0);
  return sum ? [`${sum} übersprungen:`, ...parts.map(([k, t]) => `${k} ${t}`)] : [];
}

const ONE_LESSON = ["kids_research", "kids_contested", "own_source", "own_parts", "bad_section"]; // Fehler von store.enqueue, die an der einzelnen Lektion liegen
// done: Abschluss der Serie (store.queueBatch: gescheiterte Aufträge derselben Lektionen ablösen), auch nach einem Fehler und vor dem Start.
export async function renewQueued(lessons, { enqueue, start, base = () => ({}), done = async () => {} }) {
  let count = 0, error = null, skipped = 0; const reasons = []; // ausgelassene Lektionen und je Grund ein Fehler, für die Schlussmeldung (Nachprüfung 11, N-9)
  // Ein Fehler, der nur diese eine Lektion betrifft (z. B. Streitthema für Kinder), beendet die Serie nicht: die übrigen werden angelegt (elfte Prüfung, A-3).
  try { for (const l of lessons) { try { await enqueue({ type: isResearched(l) ? "refresh" : "research", lessonId: l.id, topic: l.topic || l.title, ...base(l) }); count++; } catch (e) { if (!ONE_LESSON.includes(e?.code)) throw e; skipped++; if (!reasons.some((x) => x.code === e.code)) reasons.push(e); } } } catch (e) { error = e; }
  try { await done(); } catch { /* nur Aufräumen */ }
  const message = count ? await start() : ""; // auch nach einem Fehler: was angelegt ist, soll laufen
  return { count, message, error: error ?? reasons[0] ?? null, skipped, reasons };
}
// Sätze für die Schlussmeldung: «2 Lektionen ausgelassen:», jeder Grund einmal, danach ein allgemeiner Fehler (der die Serie beendet hat).
export function skippedText(r, messageOf) {
  const general = r.error && !r.reasons.includes(r.error) ? [messageOf(r.error)] : [];
  return [...(r.skipped ? [r.skipped === 1 ? "1 Lektion ausgelassen:" : `${r.skipped} Lektionen ausgelassen:`, ...r.reasons.map((e) => messageOf(e))] : []), ...general];
}

// Ist die Lektion noch dieselbe wie in der Momentaufnahme? Sonst überspringen (gelöscht, anderswo geändert, neue Bilder, inzwischen recherchiert).
const same = (old, cur) => !!cur && !hasImages(cur) && !hasBranches(cur) && !!cur.building === !!old.building && !isResearched(cur) && String(cur.editedAt ?? "") === String(old.editedAt ?? "") && JSON.stringify(cur.steps ?? []) === JSON.stringify(old.steps ?? []);

// Nacheinander, eine Lektion nach der anderen. fresh(id): die Lektion, wie sie jetzt ist (vor dem Erzeugen und vor dem Speichern geprüft).
// cancelled(): nach der laufenden Lektion aufhören. Ein Fehler (z. B. Limit oder Speichern) beendet den Lauf.
export async function renewNow(lessons, { generate, save, resetProgress, fresh = async (id) => lessons.find((l) => l.id === id), say = () => {}, cancelled = () => false, skip = () => false }) {
  let done = 0, kept = 0, skipped = 0, failedInRow = 0;
  const result = (extra) => ({ done, kept, skipped, stopped: false, error: null, ...extra });
  for (let i = 0; i < lessons.length; i++) {
    if (cancelled()) return result({ stopped: true });
    const old = lessons[i];
    say(`Lektion ${i + 1} von ${lessons.length} wird neu erzeugt: ${old.title}`);
    if (skip(old.id) || !same(old, await fresh(old.id))) { skipped++; continue; }
    let r;
    // Eine unbrauchbare Antwort für eine Lektion beendet nicht den ganzen Lauf: sie bleibt, wie sie war. Zweimal hintereinander: Abbruch (Prüfung 6.12.2026).
    try { r = await generate(old); failedInRow = 0; } catch (e) { if (e?.code === "failed" && ++failedInRow < 2) { kept++; continue; } return result({ error: e }); }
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
  // «Wozu?» (4.12.2026): «Auf Stand bringen» (Standard) prüft nur belegte Lektionen; «Neu schreiben» sind die bisherigen zwei Wege.
  const recent = h("input", { type: "checkbox", id: "renew-recent" });
  const stand = () => standPlan(allLessons(), { pending: pendingFor, building: (id) => !!live?.planOf?.(id), now: () => now().getTime(), today: today(), all: recent.checked });
  const radio = (value, checked) => h("input", { type: "radio", name: "renew-why", value, ...(checked ? { checked: true } : {}) });
  const standRadio = radio("stand", true), freshRadio = radio("fresh", false);
  const count = h("p", { id: "renew-count" }), skip = h("p", { id: "renew-skip", class: "meta" });
  const checkBtn = h("button", { type: "button", class: "primary", "data-act": "renew-check", text: "Prüfen" });
  const standBox = h("div", { id: "renew-stand" }, count, skip, h("label", { class: "check" }, recent, "Auch kürzlich geprüfte prüfen"), h("div", { class: "controls" }, checkBtn));
  const n = (k, one, many) => (k === 1 ? `1 ${one}` : `${k} ${many}`);
  const qBtn = h("button", { type: "button", "data-act": "renew-queue" });
  const nowBtn = h("button", { type: "button", "data-act": "renew-now" });
  const stopBtn = h("button", { type: "button", "data-act": "renew-stop", text: "Nach dieser Lektion aufhören", onclick: () => { if (run) run.stop = true; stopBtn.setAttribute("aria-disabled", "true"); /* behält den Fokus */ } });
  let queuing = false;
  const sentences = (el, parts) => el.replaceChildren(...parts.filter(Boolean).flatMap((t, i) => [...(i ? [" "] : []), h("span", { text: t })])); // je Satz ein Element: einzeln übersetzbar
  const label = () => {
    const p = plan(), busy = !!run || queuing, sp = stand();
    sentences(count, [!sp.check.length ? "Keine Lektion muss geprüft werden." : `${sp.check.length} von ${sp.total} Lektionen ${sp.check.length === 1 ? "wird" : "werden"} geprüft.`,
      sp.rewrite ? `Davon ${sp.rewrite} neu recherchiert, weil Schritte nur eine Quelle haben (braucht mehr KI-Kontingent).` : ""]);
    const sk = standSkipText(sp.skipped); // «28 übersprungen: 19 kürzlich geprüft, 6 ohne Recherche.» – jeder Teil für sich übersetzbar
    skip.replaceChildren(...sk.flatMap((t, i) => [...(i > 1 ? [", "] : i ? [" "] : []), h("span", { text: t })]), ...(sk.length ? ["."] : []));
    checkBtn.disabled = busy || !sp.check.length || !store.ready;
    standBox.hidden = !standRadio.checked; freshBox.hidden = standRadio.checked;
    qBtn.textContent = `Über die Warteschlange (${n(p.queued.length, "Lektion", "Lektionen")})`; qBtn.disabled = busy || !p.queued.length || !store.ready;
    nowBtn.textContent = `Sofort in diesem Fenster (${n(p.now.length, "Schnellversion", "Schnellversionen")})`; nowBtn.disabled = busy || !p.now.length || !sample || !store.ready;
    progress.textContent = run ? run.progress : "";
    stopBtn.hidden = !run; stopBtn.setAttribute("aria-disabled", run?.stop ? "true" : "false");
  };
  const confirm = (texts, go, back) => {
    const yes = h("button", { type: "button", class: "primary", "data-act": "renew-confirm", text: "Starten", onclick: () => { ask.replaceChildren(); go(); } });
    const p = h("p", {}); sentences(p, texts);
    ask.replaceChildren(h("div", { class: "note" }, p, h("div", { class: "controls" }, yes, h("button", { type: "button", "data-act": "renew-cancel", text: "Abbrechen", onclick: () => { ask.replaceChildren(); back.focus?.(); } }))));
    yes.focus?.();
  };
  const base = (l) => ({ profile: profile(l), length: lessonLength(), language: languageOf(l), mode: clearMode() ? "clear" : "normal" });
  // Eine Serie von Aufträgen: Einstellungen und Warteschlange werden nicht je Auftrag neu gelesen (neunte Prüfung, B9).
  const queued = () => { const batch = store.queueBatch?.() ?? { enqueue: (item) => store.enqueue(item), done: async () => {} };
    return { done: batch.done, enqueue: async (item) => { const id = await batch.enqueue(item); state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }]; return id; } }; };
  qBtn.addEventListener("click", () => {
    const p = plan();
    msg.textContent = "";
    confirm([`${n(p.queued.length, "Lektion", "Lektionen")} in die Warteschlange stellen?`,
      "Der geplante Task recherchiert sie nacheinander, ein Auftrag pro Lauf; die App startet Lauf um Lauf, solange dieses Fenster offen ist. Das braucht viel KI-Kontingent; den Rest arbeitet «Jetzt abarbeiten» ab (Einstellungen → «Recherche-Task» oder Wandtafel).",
      "Gesehene Schritte beginnen danach neu, der Kartenstand bleibt.",
      p.skippedImages.length ? (p.skippedImages.length === 1 ? "1 Lektion mit eigenen Bildern bleibt, wie sie ist." : `${p.skippedImages.length} Lektionen mit eigenen Bildern bleiben, wie sie sind.`) : "",
      p.skippedBranches.length ? (p.skippedBranches.length === 1 ? "1 Lektion mit eigenen Abzweigungen bleibt, wie sie ist." : `${p.skippedBranches.length} Lektionen mit eigenen Abzweigungen bleiben, wie sie sind.`) : "",
      p.skippedOwn.length ? (p.skippedOwn.length === 1 ? "1 Lektion aus einer eigenen Unterlage oder Website bleibt, wie sie ist." : `${p.skippedOwn.length} Lektionen aus eigenen Unterlagen oder Websites bleiben, wie sie sind.`) : ""], async () => {
      queuing = true; label(); msg.textContent = "Die Aufträge werden angelegt …";
      try {
        const r = await renewQueued(plan().queued, { base, start: startAll, ...queued() });
        sentences(msg, [r.count === 1 ? "1 Lektion steht in der Warteschlange." : `${r.count} Lektionen stehen in der Warteschlange.`, ...skippedText(r, messageOf), r.message]);
      } catch (e) { msg.textContent = messageOf(e); } finally { queuing = false; label(); qBtn.focus?.(); }
    }, qBtn);
  });
  checkBtn.addEventListener("click", async () => {
    const list = stand().check;
    if (!list.length || queuing || run) return;
    queuing = true; label(); msg.textContent = "Die Aufträge werden angelegt …";
    try {
      const r = await renewQueued(list, { base: (l) => ({ ...base(l), ...(canSkipRewrite(l) ? { ifChanged: true } : {}) }), /* einfach gestützt: neu recherchieren */ start: startAll, ...queued() });
      sentences(msg, [r.count === 1 ? "1 Lektion wird geprüft." : `${r.count} Lektionen werden geprüft.`, ...skippedText(r, messageOf), r.message]);
    } catch (e) { msg.textContent = messageOf(e); } finally { queuing = false; label(); (checkBtn.disabled ? standRadio : checkBtn).focus?.(); } // der Fokus bleibt im Kasten
  });
  for (const el of [standRadio, freshRadio, recent]) el.addEventListener("change", () => label());
  nowBtn.addEventListener("click", () => {
    const p = plan();
    msg.textContent = "";
    confirm([`${n(p.now.length, "Schnellversion", "Schnellversionen")} neu erzeugen?`, "Das braucht dein KI-Kontingent und läuft, solange dieses Fenster offen ist.",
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
        generate: (old) => generateQuick(sample, { topic: old.topic || old.title, title: old.title, profile: profile(old) /* Zielgruppe der Lektion, nicht der Modus von jetzt */, today: today(), length: lessonLength(), language: languageOf(old), clear: clearMode(),
          onProgress: (x) => { mine.progress = `${mine.progress.split(" … ")[0]} … ${progressNote(x)}`; mine.onChange?.(); } }),
        save: async (l) => {
          // Scheitert das Speichern, gilt wieder die bisherige Kennung (wie lesson-regen.js): sonst hielte der nächste Abgleich die alte Fassung für neu und löschte den Fortschritt (Prüfung 5)
          const had = state.signatures.has(l.id), before = state.signatures.get(l.id);
          state.signatures.set(l.id, signature(l));
          const end = ownEdit(state, l.id); // während des Schreibens übergeht der Abgleich die Lektion (Prüfung 8, a-5)
          try { await store.saveLesson(l); } catch (e) { if (had) state.signatures.set(l.id, before); else state.signatures.delete(l.id); end(true); throw e; }
          end();
          state.lessons = state.lessons.map((x) => (x.id === l.id ? l : x));
          const open = state.current;
          if (open?.id === l.id) { // inzwischen geöffnet: die neue Fassung zeigen, statt still mit der alten weiterzuarbeiten – aber niemanden beim Tippen oder Zuhören unterbrechen (Prüfung 6.12.2026)
            const fresh = { id: l.id, lesson: l, play: false, player: null, flash: "Die Lektion wurde neu erzeugt." }, shown = () => ctx.where?.() === "#lektion";
            const swap = () => { if (state.current !== open) return; stopCurrent(); state.current = fresh; if (shown()) ctx.reroute?.(); };
            if (shown() && open.canRefresh?.() === false && open.tryIdle) {
              const mine = () => { open.onIdle = null; open.freshSwap = null; open.swapOnLeave = null; swap(); };
              open.newVersion = true; open.freshSwap = open.onIdle = mine; open.swapOnLeave = () => (open.onIdle === mine ? fresh : open);
              open.notice?.("Die neue Fassung ist da. Sie erscheint, sobald du fertig bist.");
            } else swap();
          }
        },
        resetProgress: (id) => store.resetProgress(id) });
    } catch (e) { r = { done: 0, kept: 0, skipped: 0, stopped: false, error: e }; }
    run = null;
    if (!mine.show?.(r)) last = r;
  }
  // Ein neuer Kasten hängt sich an einen laufenden Lauf an (nach einem Wechsel der Ansicht) und zeigt dessen Ergebnis.
  const freshBox = h("div", { id: "renew-fresh", hidden: true },
    h("p", { class: "meta", text: "Bestehende Lektionen bekommen neue Funktionen (Merksätze, Animationen, Videos, aktuelle Produktnamen) erst, wenn sie neu entstehen. Gründlich und im Hintergrund über die Warteschlange oder sofort als Schnellversion." }),
    h("div", { class: "controls" }, qBtn, nowBtn));
  if (run) { attach(); standRadio.checked = false; freshRadio.checked = true; } else if (last) { fill(last); last = null; } // der Kasten hängt beim Aufbau noch nicht im Dokument: ohne Prüfung füllen // ein laufendes «Sofort» gehört zu «Neu schreiben»
  label();
  // Die Wahl hier ist keine Einstellung: Änderungen gehen nicht ans Formular der Einstellungen (das sonst speichert).
  return h("section", { id: "renew-all", class: "renew-all", "aria-labelledby": "renew-head", onchange: (ev) => ev.stopPropagation() },
    h("h3", { id: "renew-head", text: "Alle Lektionen erneuern" }),
    h("fieldset", { id: "renew-why", class: "modes" }, h("legend", { text: "Wozu?" }),
      h("label", { class: "check" }, standRadio, "Auf Stand bringen – prüft die Quellen, schreibt nur neu, was sich geändert hat"),
      h("label", { class: "check" }, freshRadio, "Neu schreiben – jede Lektion bekommt die neuen Funktionen (braucht viel Kontingent)")),
    standBox, freshBox, ask, h("div", { class: "renew-run" }, progress, stopBtn), msg);
}
let last = null; // Ergebnis eines Laufs, das noch kein Kasten gezeigt hat

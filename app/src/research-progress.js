import { queueLabel, effectiveStatus } from "./queue.js";
import { hasImages, branchProven } from "./schema.js";
import { wholeResearch, branchSteps } from "./whole-research.js";
import { canVerify } from "./verify.js";
import { canSkipRewrite } from "./renew-policy.js";

// Aufträge, die eine Lektion nur prüfen (nicht ersetzen): Teil-Aktualisierung und Prüfung einer eigenen Unterlage
const isCheck = (q) => q?.type === "check" || q?.type === "verify";
const OWN = ["research", "refresh", "check", "verify"];

// Ladebalken unter dem Kopf der Lektion, solange ihre Recherche (oder Prüfung) läuft.
// Der Task meldet keinen Fortschritt: der Balken ist eine Schätzung aus der Laufzeit (wächst stetig, erreicht nie 100 %).
// Ohne Bewegung: der Wert wird alle paar Sekunden gesetzt, nichts gleitet oder pulsiert.
const TYPICAL = 4 * 60000; // nach dieser Zeit steht der Balken bei rund 63 %

export const estimate = (ms) => (Number.isFinite(ms) && ms > 0 ? Math.min(0.95, 1 - Math.exp(-ms / TYPICAL)) : 0);
export const sinceText = (ms) => (ms < 60000 ? "seit weniger als 1 Min." : `seit ${Math.floor(ms / 60000)} Min.`);

// job(): der Auftrag dieser Lektion oder nichts. since(q): Startzeit in ms, wenn er läuft, sonst null. alive(): ist die Lektion noch offen?
// refresh(): frischt Knopf und Balken gemeinsam auf (ruft update); ohne sie nur den Balken.
// Grund eines gescheiterten Auftrags; der Hinweis aufs Nutzungslimit auch bei englischen Lektionen (der Task schreibt dort «Aborted several times.», Prüfung 15).
export const failText = (bad) => `${isCheck(bad) ? "Prüfung" : "Recherche"} fehlgeschlagen: ${String(bad.error || "Unbekannter Fehler.")}${["Mehrfach abgebrochen.", "Aborted several times."].includes(bad.error) ? " Möglicherweise war das Nutzungslimit erreicht." : ""}`;

// id und result: der Kasten «Abschnitt recherchieren» baut einen zweiten Balken mit eigener Kennung und eigenem Schlusssatz (Prüfung 9.12.2026).
export function researchProgress({ h, now, job, since, alive, tick = 10000, refresh = null, id = "research-progress", result = null }) {
  const bar = h("progress", { max: "100", value: "0", "aria-label": "Geschätzter Fortschritt" });
  const text = h("span", { class: "text" });
  const el = h("div", { id, class: "research-progress", hidden: true }, bar, text);
  let timer = null;
  function update() {
    if (timer) { clearTimeout(timer); timer = null; }
    const q = job(), t0 = q ? since(q) : null;
    if (t0 === null || t0 === undefined) { el.hidden = true; return; }
    const ms = Math.max(0, now().getTime() - t0);
    bar.setAttribute("value", String(Math.round(estimate(ms) * 100)));
    const check = isCheck(q);
    const line = `${check ? "Wird jetzt geprüft" : "Wird jetzt recherchiert"} – dauert einige Minuten (${sinceText(ms)}). ${result ?? (check ? "Das Ergebnis" : "Die neue Fassung")} erscheint von selbst.${result ? " Du kannst weiterlernen." : ""}`;
    if (text.textContent !== line) text.textContent = line;
    el.hidden = false;
    // Endet von selbst, wenn die Lektion verlassen oder neu aufgebaut wurde (das Element hängt dann nicht mehr im Dokument).
    timer = setTimeout(() => { timer = null; if (alive() && el.isConnected) (refresh ?? update)(); }, tick); timer?.unref?.();
  }
  return { el, update };
}

// Läuft der Auftrag? Ja, wenn der Task ihn bearbeitet oder dieses Fenster den Lauf eben für ihn gestartet hat (mine: Zeit des Sofortstarts, sonst null).
// Liefert die Startzeit in ms oder null. Ein Sofortstart zählt nur für den Lauf, den er ausgelöst hat (höchstens 10 Minuten vor dem Task-Start):
// übernimmt ein späterer Lauf denselben Auftrag, beginnt die Anzeige neu (Prüfung 10).
const KICK_MS = 180000, SAME_RUN_MS = 600000;
export function runningSince(q, mine, now) {
  if (effectiveStatus(q, now) === "working") { const t = Date.parse(q.startedAt); return mine !== null && mine !== undefined && mine <= t + 60000 && t - mine < SAME_RUN_MS ? Math.min(t, mine) : t; }
  return mine !== null && mine !== undefined && now.getTime() - mine < KICK_MS ? mine : null;
}
const OURS = ["Wird jetzt recherchiert.", "Wird jetzt geprüft."];

// Knopf «Gründlich recherchieren / Aktualisieren» in der Kopfzeile samt Ladebalken und Fehlerzeile.
// say(t)/said(): Meldezeile der Lektion schreiben und lesen. Liefert { button, el, update }.
export function researchButton(ctx, cur, lesson, { quick, say, said, onVerify = null }) {
  const { h, now, state, store, pendingFor, startQueue, profile, lessonLength, languageOf, clearMode, messageOf, onLesson } = ctx;
  const kicked = (state.kicked ??= new Map()); // Auftrag → Zeit des Sofortstarts aus diesem Fenster
  const button = h("button", { type: "button", "data-act": "research", class: "pill research-top" }); // sichtbar in der Kopfzeile statt im Menü «Mehr»
  // Lektion mit eigenen Abschnitten: bestätigen, sichern, dann ein Auftrag mit keepBranches; danach «Frühere Fassung zurückholen» (whole-research.js)
  const whole = wholeResearch(ctx, cur, lesson, { button, say, start: (force) => enqueueLesson(!force && !quick && canSkipRewrite(lesson), true), busy: () => queuing });
  const fail = h("p", { id: "research-fail", class: "msg research-fail", role: "status", hidden: true });
  const since = (q) => runningSince(q, kicked.get(q.id) ?? null, now());
  const failed = () => (pendingFor(cur.id) ? null : state.queue.find((q) => q.lessonId === cur.id && q.status === "error" && OWN.includes(q.type)) ?? null);
  // Wartet die Lektion schon ohne Vorrang (z. B. aus «Alle Lektionen erneuern»), gibt ihr der Klick den Vorrang.
  const canBoost = (q) => effectiveStatus(q, now()) === "open" && q.status !== "done" && q.status !== "error" && (!q.first || restartable(q)) && OWN.includes(q.type);
  // «Nur von Hand» (Standard): Scheitert der Sofortstart, holt kein regulärer Lauf den Auftrag ab. Der Knopf startet ihn dann nochmals (Prüfung 11).
  const manual = () => state.settings?.taskAuto !== true;
  // Nur nach einem hier gescheiterten Start oder wenn der Auftrag schon länger als 5 Minuten wartet: sonst könnte ein eben
  // anderswo gestarteter Lauf ein zweites Mal angestossen werden (Nachprüfung 11).
  const failedHere = (state.failedStart ??= new Set());
  const stale = (q) => now().getTime() - (Date.parse(q.createdAt ?? "") || now().getTime()) > 5 * 60000;
  const restartable = (q) => manual() && !!q.first && effectiveStatus(q, now()) === "open" && since(q) === null && (failedHere.has(q.id) || stale(q)) && !state.queue.some((x) => effectiveStatus(x, now()) === "working"); // ein laufender Lauf nimmt ihn ohnehin mit
  const progress = researchProgress({ h, now, job: () => pendingFor(cur.id), since, alive: () => onLesson(cur), refresh: () => update() });
  function update() {
    const pending = pendingFor(cur.id), bad = failed(), running = pending ? since(pending) !== null : false;
    for (const id of kicked.keys()) if (!state.queue.some((q) => q.id === id && ["open", "working"].includes(q.status))) kicked.delete(id); // erledigt, gescheitert oder gelöscht
    const own = lesson.sourceType === "document"; // eigene Unterlage: prüfen statt ersetzen (3.12.2026)
    button.hidden = own ? !canVerify(lesson) || !onVerify : hasImages(lesson) || lesson.sourceType === "website"; // Der Task würde die Lektion ersetzen: Bilder gingen verloren, eine Website würde zur Web-Recherche über ihr Thema. Eigene Abschnitte (Abzweigungen) bleiben seit 9.12.2026 erhalten (whole-research.js, mit Sicherung); «Alle Lektionen erneuern» lässt sie weiter aus.
    button.textContent = bad ? "Nochmals versuchen" : !pending ? ((own ? !lesson.verifiedAt : quick) ? "Gründlich recherchieren" : "Aktualisieren") : !running ? (restartable(pending) || (manual() && canBoost(pending)) ? "Jetzt starten" : queueLabel(pending, now(), !manual())) : isCheck(pending) ? "Wird jetzt geprüft" : "Wird jetzt recherchiert";
    button.dataset.state = bad || pending ? "busy" : "idle"; // auf dem Handy: nur im Ruhezustand ein reines Symbol
    progress.update(); whole.update();
    // Der Grund eines gescheiterten Auftrags steht in der Lektion, nicht nur in der Warteschlange.
    fail.hidden = !bad;
    if (bad) fail.textContent = failText(bad);
    if (!running && OURS.includes(said())) say(""); // die einmalige Ansage gilt nicht mehr
    button.setAttribute("aria-disabled", pending && !canBoost(pending) ? "true" : "false");
    // Der Klick startet den Task sofort: das sagen Beschriftung und title (Prüfung 12: «Wartet auf …» klang nach einem blossen Zustand).
    if (pending && restartable(pending)) button.title = "Klick: den Task nochmals starten (braucht KI-Kontingent)";
    else if (pending && canBoost(pending)) button.title = "Klick: dieser Auftrag kommt als Nächstes an die Reihe und startet den Task jetzt (braucht KI-Kontingent)"; else button.removeAttribute("title");
  }
  // Nach dem Start: läuft schon ein Lauf mit einem anderen Auftrag, kommt dieser erst danach an die Reihe.
  const busyElsewhere = (id) => state.queue.some((q) => q.id !== id && effectiveStatus(q, now()) === "working");
  async function start(id, check, waitText) {
    const text = await startQueue();
    // Ein neuer Start hilft nur, wenn er am Fenster, am Connector oder an der Freigabe scheiterte (nicht bei «queued», «unclear», fehlender Task-ID).
    const retry = ["failed", "not_connected", "no_mcp", "needs_approval"].includes(state.lastStart);
    if (retry) failedHere.add(id); else failedHere.delete(id);
    update(); // der Knopf zeigt jetzt, ob ein neuer Start hilft
    if (state.lastStart === "started" && !busyElsewhere(id)) { kicked.set(id, now().getTime()); update(); if (onLesson(cur)) say(check ? "Wird jetzt geprüft." : "Wird jetzt recherchiert."); } // Knopf und Ladebalken zeigen es, die Meldung sagt es einmal an
    else if (onLesson(cur)) say(state.lastStart === "started" ? "Als Nächstes an der Reihe: Der Task bearbeitet gerade einen anderen Auftrag." : `${waitText} ${text}${manual() && retry ? " Der Auftrag wartet, bis du «Jetzt starten» drückst." : ""}`);
  }
  let queuing = false;
  button.addEventListener("click", async () => {
    const waiting = pendingFor(cur.id), bad = failed();
    if ((waiting && !canBoost(waiting)) || queuing) return;
    // Lektionen für Kinder gehen nie an die Recherche: keine Websuche, und die Regel zur Zielgruppe gälte dort nicht (zehnte Prüfung)
    if (lesson.audience === "kids" && !waiting && !failed()) { say("Lektionen für Kinder werden nicht über die Recherche erneuert. Nimm «Neu erzeugen»."); return; }
    queuing = true;
    try {
      if (bad?.type === "verify" && onVerify) { onVerify(bad.terms); return; } // gescheiterte Prüfung: Begriffe nochmals bestätigen oder ändern (z. B. leer nach dem Einlesen)
      // Gescheiterter Auftrag ohne «Abschnitte behalten» (z. B. aus einer Sicherung) bei einer Lektion mit eigenen Abschnitten: neu bestätigen statt wiederholen
      if (bad && whole.needs() && !isCheck(bad) && bad.keepBranches !== true) { whole.open(); return; }
      if (bad) { // derselbe Auftrag nochmals, mit Vorrang: kein zweiter Eintrag neben dem gescheiterten
        await store.retryQueue(bad.id); await store.prioritize(bad.id).catch(() => false);
        state.queue = await store.listQueue().catch(() => state.queue.map((q) => (q.id === bad.id ? { ...q, status: "open", error: undefined, first: true } : q)));
        update(); await start(bad.id, isCheck(bad), "Der Auftrag steht in der Warteschlange."); return;
      }
      if (waiting) {
        if (!(await store.prioritize(waiting.id))) { state.queue = await store.listQueue().catch(() => state.queue); update(); say("Der Auftrag wird schon bearbeitet oder ist erledigt."); return; }
        state.queue = state.queue.map((q) => (q.id === waiting.id ? { ...q, first: true } : q));
        const again = !!waiting.first; // «Jetzt starten»: er hatte den Vorrang schon
        update(); await start(waiting.id, isCheck(waiting), again ? "Neuer Startversuch." : "Der Auftrag hat jetzt Vorrang."); return;
      }
      if (lesson.sourceType === "document") { onVerify?.(); return; } // erst die Suchbegriffe bestätigen (verify-view.js)
      if (whole.needs()) { whole.open(); return; } // eigene Abschnitte: zuerst bestätigen, dann sichern (whole-research.js)
      await enqueueLesson(!quick && canSkipRewrite(lesson)); // belegte Lektion: zuerst prüfen, ob sich etwas geändert hat (4.12.2026)
    } catch (e) { say(messageOf(e)); } finally { queuing = false; }
  });
  // ifChanged: der Task prüft zuerst die Quellen und schreibt nur neu, wenn sich etwas geändert hat.
  // keep: eigene Abschnitte behalten und mitrecherchieren (nach dem Bestätigen). Ist ein Abschnitt noch nicht belegt, schreibt der Task in jedem Fall neu.
  async function enqueueLesson(ifChanged, keep = false) {
    if (keep && branchSteps(lesson).some((i) => !branchProven(lesson, i))) ifChanged = false;
    const item = { type: quick ? "research" : "refresh", first: true, lessonId: cur.id, topic: lesson.topic || lesson.title, profile: profile(lesson), length: lessonLength(), language: languageOf(lesson) /* Sprache der Lektion (Prüfung 16) */, mode: clearMode() ? "clear" : "normal", ...(ifChanged ? { ifChanged: true } : {}), ...(keep ? { keepBranches: true } : {}) };
    const id = await store.enqueue(item);
    state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
    update(); await start(id, false, "Der Auftrag steht in der Warteschlange."); // sofort ausführen statt auf den nächsten Lauf zu warten
  }
  // Nach einer Prüfung «unverändert»: einmal die Meldung mit «Trotzdem neu schreiben» (ganz neu, ohne Änderungsprüfung).
  const sameMsg = h("span", { id: "rewrite-msg" });
  const rewriteBtn = h("button", { type: "button", "data-act": "rewrite", class: "pill", text: "Trotzdem neu schreiben" });
  const same = h("p", { class: "msg rewrite", role: "status", hidden: true }, sameMsg, " ", rewriteBtn);
  rewriteBtn.addEventListener("click", async () => {
    if (queuing) return;
    if (whole.needs()) { same.hidden = true; whole.open({ rewrite: true }); return; } // eigene Abschnitte: bestätigen und sichern wie beim Knopf, ohne Änderungsprüfung (Prüfung 9.12.2026, H1/H2)
    if (pendingFor(cur.id)) { sameMsg.textContent = "Für diese Lektion wartet schon ein Auftrag."; return; } // Prüfer, Befund 7
    queuing = true;
    try { await enqueueLesson(false); same.hidden = true; button.focus?.({ preventScroll: true }); } // der Fokus bleibt beim Knopf, der jetzt den Stand zeigt
    catch (e) { say(messageOf(e)); } finally { queuing = false; }
  });
  const offerRewrite = (text) => { update(); /* zuerst: eigene Bilder oder Abzweigungen verbergen den Knopf (Prüfer, Befund 4) */ if (quick || button.hidden) return; sameMsg.textContent = text; same.hidden = false; };
  // Prüfung einer eigenen Unterlage mit den bestätigten Begriffen: Auftrag anlegen und sofort starten wie bei «check».
  // Nur diese Felder: kein Titel und kein Text der Unterlage im Auftrag.
  async function enqueueVerify(terms) {
    for (const q of state.queue.filter((x) => x.lessonId === cur.id && x.type === "verify" && effectiveStatus(x, now()) === "error")) { await store.removeQueue(q.id); state.queue = state.queue.filter((x) => x.id !== q.id); } // der neue Auftrag ersetzt den gescheiterten
    const item = { type: "verify", first: true, lessonId: cur.id, terms, language: languageOf(lesson), mode: clearMode() ? "clear" : "normal" };
    const id = await store.enqueue(item);
    state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
    update(); await start(id, true, "Der Auftrag steht in der Warteschlange.");
  }
  return { button, el: h("div", { class: "research-state" }, progress.el, fail, same, whole.el), update, enqueueVerify, offerRewrite };
}

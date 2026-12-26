// Gegenprüfung als eigener geplanter Task (Entscheid Guy, 24.12.2026): Die Recherche schreibt Aussagen mit Belegstelle, aber ohne "checked".
// Ein zweiter Task prüft jede Aussage in einem neuen Durchgang ohne den Entwurf (task/crosscheck-prompt.md). Erst dann zeigt die App «belegt».
// Nur auf ausdrücklichen Wunsch (Entscheid Guy, 26.12.2026): Diese Datei startet den Task ausschliesslich mit «Jetzt prüfen» (retry in den Einstellungen,
// check in der Lektion). Einträge in crosscheck/{lessonId} entstehen erst dabei; von selbst holt update() nur Ergebnisse ab.
import { newRule, reportOf } from "./claims.js";
import { setTrustOn } from "./renew-policy.js";
import { kidsMode } from "./pico.js";
import { judged, liveClaims, due as dueClaim } from "./crosscheck-apply.js";

export const CROSS_ID = /^trig_[A-Za-z0-9]{6,64}$/;
export const CROSS_KEY = "wandtafel.crossTask";
const ON_KEY = "wandtafel.crossOn"; // «1» = Schalter auf diesem Gerät eingeschaltet oder bestätigt (A-5)
// Solange etwas läuft: alle 30 Sekunden nachsehen, ob das Ergebnis da ist (der Task schreibt nur in crosscheck); verborgen nie (Prüfung PR 289, W4)
// Lässt sich die Liste nicht lesen, alle 3 Minuten
const POLL = 30000, SLOW = 180000;

// Zustand für die Anzeige an der Aussage (B5, W5): "off" = kein Task eingetragen, "confirm" = auf diesem Gerät noch nicht bestätigt (A-5),
// "held" = Lektion aus einer Sicherung (A-1), "gaveUp" = letzter Lauf ohne Ergebnis, "on" = läuft gerade, "ready" = wartet auf «Jetzt prüfen».
let shown = "ready";
const gaveUp = new Set(), running = new Set();
export const crossState = (l) => { const id = l?.id;
  return id && running.has(id) ? "on" : shown !== "ready" ? shown : heldBack(l) ? "held" : id && gaveUp.has(id) ? "gaveUp" : "ready"; };
// Aus einer Sicherung eingelesen und noch nicht freigegeben (dreizehnte Prüfung, A-1): Text und Adressen aus der Datei gehen nicht von selbst an den Task
export const heldBack = (l) => l?.crossHold === true;
// Hinweis oben in der App, solange das Gerät nicht bestätigt ist (A-5); jeder Satz für sich, damit die Übersetzung greift
export const CONFIRM_NOTICE = ["Die Gegenprüfung ist auf diesem Gerät noch nicht bestätigt.", "Bis dahin startet sie hier nicht.",
  "Bestätige sie in den Einstellungen unter «Gegenprüfung»."];

const someClaim = (l, fn) => newRule(l) && l?.status === "researched" && liveClaims(l).some(fn);
// Braucht die Lektion die Gegenprüfung? Neue Regel, recherchiert, mit einer Aussage ohne Urteil (auch «nicht erreichbar»),
// einer gemeldeten oder einer zur Mitprüfung vorgemerkten.
export const needsCheck = (l) => !heldBack(l) && someClaim(l, dueClaim);
// Zahl der Aussagen für «Jetzt prüfen» in der Lektion, auch wenn sie aus einer Sicherung stammt
export const toCheck = (l) => (someClaim(l, dueClaim) ? liveClaims(l).filter(dueClaim).length : 0);
const waitsHeld = (l) => heldBack(l) && someClaim(l, dueClaim);
// Für die Anzeige: eine Aussage ohne Urteil. Bloss Mitgeprüftes hat eines, darum bleibt der Haken.
export const unjudged = (l) => someClaim(l, (c) => !judged(c));
const hasReport = (l) => someClaim(l, (c) => !!reportOf(c));
// Heute in UTC wie der Task (W3), einen Tag Toleranz für die Uhr des Geräts
const dayUtc = (ms) => new Date(ms + 86400000).toISOString().slice(0, 10);
const STALE = 45 * 60000; // läuft ein Eintrag länger, gilt er als liegen geblieben (wie im Auftrag)
// So weit darf eine Zeit voraus liegen, sonst gilt sie als falsch (B-5). Im Auftrag sind es 15 Minuten, denn dort stammen beide Zeiten von derselben
// Uhr. Die App vergleicht mit der Uhr dieses Geräts: Geht sie 20 Minuten nach, darf das keinen laufenden Eintrag schliessen (N-1).
const AHEAD = 12 * 3600000;
const STUCK = 24 * 3600000; // so lange nach dem ersten gescheiterten Eintragen darf ein Klick ein fertiges Ergebnis ersetzen (N-2)
const PER_RUN = 3; // so viele Lektionen prüft ein Lauf (wie im Auftrag): Ein Klick startet einen Lauf

// store: getCross, saveCrossTask, markCrossCheck, crossPrint, listCrossChecks, applyCrossCheck, setCrossCheck, dropCrossCheck. win: Fenster (localStorage).
// Sicherheit wie beim Recherche-Task (Prüfung 6): Die ID steht in der Datenbank, dorthin könnte ein manipulierter Task schreiben.
// Gestartet wird nur eine ID, die dieses Gerät eingetragen oder bestätigt hat, auch beim ersten Mal (dreizehnte Prüfung, A-5).
// Ohne Speicher gilt die Bestätigung bis zum Neuladen. notice(Sätze oder null): Hinweis, solange das Gerät nicht bestätigt ist
// onChange: Anzeige der offenen Lektion und der Karte nachführen, wenn sich der Zustand der Gegenprüfung ändert (läuft, aus, ohne Ergebnis)
export function createCrossCheck({ mcp, store, win, now, state = null, lessons = () => state?.lessons, usage = null, // usage: zählt gestartete Läufe
  onChange = () => { state?.current?.crossFresh?.(); state?.mapFresh?.(); },
  band = null, notice = (t) => band?.("cross-band", t),
  task = { server: "Claude Code Remote", tool: "fire_trigger" }, timeoutMs = 20000,
  timers = { set: (f, ms) => setTimeout(f, ms), clear: (x) => clearTimeout(x) } }) {
  let id = "", on = false, busy = null, problems = 0; running.clear(); gaveUp.clear();
  const storage = (() => { try { return win?.localStorage ?? null; } catch { return null; } })();
  const mine = new Map(); // was dieses Fenster selbst bestätigt hat, falls der Browser nichts speichert
  const recall = (key) => { try { return storage?.getItem(key) ?? mine.get(key) ?? null; } catch { return mine.get(key) ?? null; } };
  const keep = (key, v) => { mine.set(key, v); try { storage?.setItem(key, v); } catch { /* ohne Speicher */ } };
  // Nach dem Leeren steht "-": auch dann muss man eine neue ID bestätigen
  const kept = () => recall(CROSS_KEY), trusted = () => !!id && kept() === id;
  // Der Schalter gilt auf diesem Gerät, wenn er hier eingeschaltet oder zusammen mit der ID bestätigt wurde
  const switchOk = () => recall(ON_KEY) === "1" || trusted();
  // Fragt das Gerät nach der Bestätigung? "" = nein, "new" = noch nie bestätigt, "changed" = eine andere ID war bestätigt
  const asks = () => (!on || (id ? trusted() : switchOk()) ? "" : id && kept() !== null ? "changed" : "new");
  const refusal = () => (kept() === null ? "unconfirmed" : "task_changed");
  const remember = (v) => { keep(CROSS_KEY, v || "-"); if (on) keep(ON_KEY, "1"); setTrustOn(on && switchOk()); };
  // «Bestätigen» in den Einstellungen: gilt für ID und Schalter
  const confirm = (v) => { remember(v); if (on) update(false); };
  let loaded = false; // vor dem ersten Laden ist die ID noch unbekannt
  // neue Aufträge tragen die neue Regel nur, wenn der Schalter hier gilt
  if (store) store.crossOk = async () => { if (!loaded) await load(); return switchOk(); };
  const load = async () => {
    try { const v = await store.getCross(); id = v.task; on = v.on; loaded = true; } catch { /* bekannter Stand */ }
    setTrustOn(on && switchOk()); return id;
  };
  // Schalter (Entscheid Guy, 24.12.2026): aus = kein Start, kein Vormerken; die Recherche läuft wie bisher
  async function setOn(v) {
    await store.saveCrossOn(v === true); on = v === true; keep(ON_KEY, on ? "1" : "0"); setTrustOn(on);
    if (on) update(false);
    return on;
  }
  async function save(v) {
    const next = CROSS_ID.test(String(v ?? "").trim()) ? String(v).trim() : "";
    await store.saveCrossTask(next); id = next; remember(next); return next;
  }
  // "unclear" = keine Antwort bis zum Zeitlimit: Der Task kann trotzdem laufen, darum zählt der Lauf (Prüfung vom 26.12.2026, D-3)
  async function start() {
    let timer;
    const limit = new Promise((res) => { timer = setTimeout(() => res("unclear"), timeoutMs); });
    const fire = async () => { await mcp.callTool(task.server, task.tool, { trigger_id: id }); return "started"; };
    try { const r = await Promise.race([fire(), limit]); usage?.recordCross(); return r; }
    catch { return "failed"; }
    finally { clearTimeout(timer); }
  }
  // Läuft der Eintrag noch? Zu alt oder weit in der Zukunft: liegen geblieben
  const live = (e) => { if (!["open", "working"].includes(e.status)) return false;
    const at = Date.parse(e.status === "open" ? e.createdAt : e.startedAt), t = now(); return at > t - STALE && at <= t + AHEAD; };
  // Ergebnis, das sich seit mehr als einem Tag nicht eintragen lässt; failedAt: erster Fehlschlag, so gilt ein Ergebnis nach Tagen Pause als frisch
  const stuck = (e) => e.status === "done" && Math.abs(now() - Date.parse(e.failedAt)) > STUCK;
  const failed = async (e) => { unsaved.set(e.id, stuck(e) ? "stuck" : "failed");
    if (!Number.isFinite(Date.parse(e.failedAt))) await store.setCrossCheck(e.id, { failedAt: new Date(now()).toISOString() }).catch(() => {}); };
  // Ergebnis da, aber noch nicht eingetragen (D-2): "running" = ein anderes Fenster ist daran, "failed" = Schreiben gescheitert, "stuck" = seit Tagen
  const unsaved = new Map();
  // Ergebnisse eintragen und aufräumen. Offen bleibt nur, was die Person eben gestartet hat: Sonst nähme ein späterer Lauf etwas mit, das niemand
  // verlangt hat. Ohne Ergebnis heisst ein Eintrag "gave_up"; er trägt das Teilergebnis ("before") bis zum nächsten «Jetzt prüfen».
  async function settle(list, have) {
    let waiting = 0, applied = false, bad = 0; const runs = new Set(), stopped = new Set();
    const today = dayUtc(now()); unsaved.clear();
    const stop = async (lid, patch) => { if (patch) await store.setCrossCheck(lid, { status: "gave_up", ...patch }); bad++; stopped.add(lid); };
    for (const e of list) {
      const lid = e?.id;
      try {
        // Fehlt die Lektion nur in der Liste (Laden gescheitert), bleibt der Eintrag (W4): gelöscht wird nur, wenn sie wirklich fehlt
        if (!have.has(lid)) { if (!(await store.hasLesson(lid))) await store.dropCrossCheck(lid); continue; }
        if (e.status === "done") {
          const r = await store.applyCrossCheck(lid, today); if (Number.isInteger(r?.open)) applied = true;
          if (!r) { waiting++; unsaved.set(lid, "running"); continue; } // ein anderes Fenster ist daran: seinen Eintrag nie löschen
          if (r.invalid) await stop(lid, {}); else if (r.open) await stop(lid, { before: r.before, print: r.print });
          else await store.dropCrossCheck(lid); // fertig, oder die Lektion hat sich geändert: dann wartet sie wieder auf «Jetzt prüfen»
        } else if (live(e)) { // begonnen: nicht anfassen; noch offen: dem Stand der Lektion angleichen, sonst prüft der Lauf alte Aussagen (B-4)
          runs.add(lid);
          if (e.status === "open" && (await store.crossPrint(lid)) !== e.print) {
            const r = await store.markCrossCheck(lid, { again: true, keep: (x) => x.status !== "open" });
            if (r === null) { await store.dropCrossCheck(lid); runs.delete(lid); continue; } // nichts mehr zu prüfen
          }
          waiting++;
        } else { // gescheitert, liegen geblieben oder schon ohne Ergebnis: weg, sobald nichts mehr offen ist oder die Aussagen andere sind (W5)
          const left = await store.crossPrint(lid);
          if (left === null || left !== e.print) await store.dropCrossCheck(lid); else await stop(lid, e.status === "gave_up" ? null : {});
        }
      } catch { waiting++; if (e?.status === "done") await failed(e); } // Lesen oder Schreiben gescheitert: beim nächsten Mal
    }
    problems = bad; running.clear(); runs.forEach((x) => running.add(x)); gaveUp.clear(); stopped.forEach((x) => gaveUp.add(x));
    // Eigene Schreibvorgänge kommen nicht sicher als Abgleich an: einmal nachlesen, damit das Ergebnis in der Lektion erscheint (W3)
    if (applied) store.pollWatchers?.()?.catch?.(() => {});
    return waiting;
  }
  async function run() {
    if (!store?.ready) return "none";
    await load();
    // Zuerst die Lektionen dem Fehlerprotokoll angleichen, auch bei ausgeschalteter Gegenprüfung (Prüfung PR 303)
    const all = lessons() ?? [], healed = (await store.healReports?.(all).catch(() => [])) ?? [];
    if (healed.length) store.pollWatchers?.()?.catch?.(() => {});
    if (!on) { shown = "off"; running.clear(); gaveUp.clear(); return "off"; }
    const list = await store.listCrossChecks().catch(() => null);
    if (!list) { poll(SLOW); return "failed"; }
    let waiting = await settle(list, new Set(all.map((l) => l.id)));
    // Lektionen mit derselben Quelle wie eine gemeldete Aussage: zum Mitprüfen vormerken (Mockup «Fehler melden»)
    const spread = all.some(hasReport) ? await store.spreadReports(all).catch(() => []) : [];
    for (const lid of new Set([...healed, ...spread])) await entry(lid);
    if (spread.length) store.pollWatchers?.()?.catch?.(() => {});
    await load();
    shown = !id ? "off" : trusted() ? "ready" : "confirm";
    if (waiting) poll(POLL);
    return waiting ? "running" : "none";
  }
  let polling = null, asleep = false, told = "", asked = false;
  // Auch nach einem Wechsel des Modus aufrufen: das Kind kann nichts bestätigen, Erwachsene schon
  function sayNotice() {
    const ask = !!id && asks() === "new" && !kidsMode(state?.settings);
    if (ask !== asked) { asked = ask; try { notice(ask ? CONFIRM_NOTICE : null); } catch { /* nur Anzeige */ } }
  }
  const doc = win?.document, hidden = () => doc?.visibilityState === "hidden";
  doc?.addEventListener?.("visibilitychange", () => { if (asleep && !hidden()) { asleep = false; update(false); } });
  function tell() {
    sayNotice();
    const s = JSON.stringify([on, shown, [...gaveUp].sort(), [...running].sort()]); if (s === told) return;
    told = s; try { onChange(); } catch { /* nur Anzeige */ }
  }
  function poll(ms) {
    timers.clear(polling); asleep = false;
    polling = timers.set(() => { polling = null; if (hidden()) asleep = true; else update(false); }, ms); polling?.unref?.();
  }
  // Nach jedem neuen Stand der Lektionen oder der Warteschlange aufrufen; Fehler halten die App nie auf.
  // Die Lektion kann kurz nach dem Eintrag der Warteschlange ankommen: einmal nach 15 s nachsehen.
  const update = (again = true) => {
    if (again) { const t = setTimeout(() => update(false), 15000); t?.unref?.(); }
    if (!busy) busy = run().catch(() => "failed").finally(() => { busy = null; tell(); });
    return busy;
  };
  const fresh = async () => { if (busy) await busy; return update(false); };
  // «Jetzt prüfen», der einzige Weg zu einem Start. only: Kennung einer Lektion, sonst die nächsten, die warten (zuletzt jene ohne Ergebnis).
  // Lektionen aus einer Sicherung gibt nur dieser Klick frei (A-1), und nur, wenn der Task danach auch starten darf
  async function launch(only = null) {
    await load();
    if (!on) return "off";
    if (!id) return "no_task";
    if (!trusted()) { tell(); return refusal(); }
    if (!mcp) return "no_mcp";
    if ((await fresh()) === "failed") return "failed";
    const due = (lessons() ?? []).filter((l) => (!only || l.id === only) && someClaim(l, dueClaim));
    const idle = due.filter((l) => !running.has(l.id) && ["stuck", undefined].includes(unsaved.get(l.id)));
    if (!idle.length) return !due.length ? "none" : due.some((l) => unsaved.get(l.id) === "failed") ? "failed" : "running";
    const next = [...idle.filter((l) => !gaveUp.has(l.id)), ...idle.filter((l) => gaveUp.has(l.id))].slice(0, PER_RUN);
    const marked = [];
    let left = false, freed = false, taken = false; // left: inzwischen geändert, wartet weiter; taken: eben anderswo gestartet
    for (const l of next) {
      if (heldBack(l)) { if (!(await store.releaseCross(l.id, l.editedAt).catch(() => false))) { left = true; continue; } delete l.crossHold; freed = true; }
      const r = await store.markCrossCheck(l.id, { again: true, keep: (e) => live(e) || (e.status === "done" && !stuck(e)) });
      if (r) marked.push(l.id); else if (r === false) taken = true;
    }
    if (freed) await store.pollWatchers?.()?.catch?.(() => {}); // die offene Lektion zeigt den neuen Stand
    if (!marked.length) return left ? "held" : taken ? "running" : "none";
    const r = await start();
    // Abgelehnt: nichts offen lassen, was ein späterer Lauf ungefragt mitnähme.
    // Unklar: offen lassen, denn der Lauf braucht die Einträge, falls er doch läuft; sie verfallen nach 45 Minuten
    if (r === "failed") for (const lid of marked) await store.setCrossCheck(lid, { status: "gave_up" }).catch(() => {});
    await fresh(); return r;
  }
  // Nacheinander: Zwei Klicks kurz hintereinander starten dieselbe Lektion nie doppelt
  let line = Promise.resolve();
  const inLine = (only) => { const r = line.then(() => launch(only)).catch(() => "failed"); line = r; return r; };
  const retry = () => inLine(null), check = (lessonId) => inLine(String(lessonId ?? "-"));
  // «Fehler melden» (24.12.2026): Aussage herabstufen, Protokoll führen, für die Gegenprüfung vormerken.
  // "sent" = vorgemerkt, "off" = gemeldet, aber die Gegenprüfung ist aus oder hat keinen Task; "already", "changed" = nichts geschrieben
  async function report(lessonId, rep) {
    await load();
    const r = await store.reportClaim(lessonId, rep); if (r !== "sent") return r;
    const held = await store.isHeld?.(lessonId).catch(() => false);
    await requeue(lessonId);
    if (!on || !id) return "off";
    return !trusted() ? "confirm" : held ? "held" : "sent";
  }
  async function withdraw(lessonId, rep) {
    const r = await store.withdrawReport(lessonId, rep); if (!r) return "changed";
    const others = r.urls.length ? await store.unspreadReports((lessons() ?? []).filter((l) => l.id !== lessonId), r.urls).catch(() => []) : [];
    for (const lid of others) await entry(lid);
    await requeue(lessonId); return "withdrawn";
  }
  // Nach einer Meldung: Hat der Task den Eintrag noch nicht begonnen, bekommt er den neuen Stand (D-5). Läuft er schon, gilt sein Ergebnis für die
  // geänderte Lektion nicht. Alles andere geht weg, mit ihm der freie Text der Meldung (S-5); neu entsteht ein Eintrag erst mit «Jetzt prüfen».
  async function entry(lessonId) {
    try {
      const e = (await store.listCrossChecks()).find((x) => x.id === lessonId); if (!e || (on && ["working", "done"].includes(e.status))) return;
      if (!on || e.status !== "open" || !(await store.markCrossCheck(lessonId, { again: true }))) await store.dropCrossCheck(lessonId);
    } catch { /* der nächste Lauf holt es nach */ }
  }
  // Eintrag nachführen und Anzeige nachlesen; gestartet wird nichts
  async function requeue(lessonId) {
    await entry(lessonId);
    await store.pollWatchers?.()?.catch?.(() => {});
    if (on) update(false);
  }
  return { update, retry, check, sayNotice, load, save, setOn, report, withdraw, isOn: () => on,
    confirm, trusted, asks, switchOk, held: () => (lessons() ?? []).filter(waitsHeld).length,
    taskId: () => id, known: () => kept() ?? "", problems: () => problems,
    pending: () => (lessons() ?? []).filter((l) => needsCheck(l) && !running.has(l.id)).length };
}

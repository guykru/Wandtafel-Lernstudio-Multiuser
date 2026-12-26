// Gegenprüfung als eigener geplanter Task (Entscheid Guy, 24.12.2026): Die Recherche schreibt Aussagen mit Belegstelle, aber ohne "checked".
// Ein zweiter Task prüft jede Aussage in einem neuen Durchgang ohne den Entwurf (task/crosscheck-prompt.md). Erst dann zeigt die App «belegt».
// Diese Datei merkt Lektionen nach neuer Regel ohne Gegenprüfung in crosscheck/{lessonId} vor und startet den Task.
import { newRule, reportOf } from "./claims.js";
import { setTrustOn } from "./renew-policy.js";
import { kidsMode } from "./pico.js";
import { MAX_TRIES, judged, liveClaims, due as dueClaim } from "./crosscheck-apply.js";

export const CROSS_ID = /^trig_[A-Za-z0-9]{6,64}$/;
export const CROSS_KEY = "wandtafel.crossTask";
const ON_KEY = "wandtafel.crossOn"; // «1» = Schalter auf diesem Gerät eingeschaltet oder bestätigt (A-5)
const AT_KEY = "wandtafel.crossAt"; // letzter Startversuch, je Gerät gespeichert (B5): auch nach dem Neuladen höchstens alle 10 Minuten
const GUARD = 600000; // höchstens alle 10 Minuten ein Start: ein Lauf prüft mehrere Lektionen
// Solange etwas wartet: alle 30 Sekunden nachsehen, ob das Ergebnis da ist (der Task schreibt nur in crosscheck; vor der Probe 24.12.2026 alle 3 Minuten)
// Startet der Task nicht oder kommt er nicht voran, wieder alle 3 Minuten; verborgen nie (Prüfung PR 289, W4)
const POLL = 30000, SLOW = 180000;

// Zustand für die Anzeige an der Aussage (B5, W5): "off" = kein Task eingetragen oder bestätigt, "failed" = Start gescheitert oder der Task
// kommt nicht voran, sonst "on". Lektionen, bei denen die Gegenprüfung aufgegeben hat, zeigen das an der Aussage ("gaveUp").
let shown = "on";
const gaveUp = new Set();
// "confirm" = auf diesem Gerät noch nicht bestätigt (A-5), "held" = Lektion aus einer Sicherung, wartet auf «Jetzt prüfen» (A-1). l: Lektion
export const crossState = (l) => (l?.id && gaveUp.has(l.id) ? "gaveUp" : heldBack(l) && ["on", "failed"].includes(shown) ? "held" : shown);
// Aus einer Sicherung eingelesen und noch nicht freigegeben (dreizehnte Prüfung, A-1): Text und Adressen aus der Datei gehen nicht von selbst an den Task
export const heldBack = (l) => l?.crossHold === true;
// Hinweis oben in der App, solange das Gerät nicht bestätigt ist (A-5); jeder Satz für sich, damit die Übersetzung greift
export const CONFIRM_NOTICE = ["Die Gegenprüfung ist auf diesem Gerät noch nicht bestätigt.", "Bis dahin startet sie hier nicht.",
  "Bestätige sie in den Einstellungen unter «Gegenprüfung»."];

const someClaim = (l, fn) => newRule(l) && l?.status === "researched" && liveClaims(l).some(fn);
// Braucht die Lektion die Gegenprüfung? Neue Regel, recherchiert, mit einer Aussage ohne Urteil (auch «nicht erreichbar»),
// einer gemeldeten oder einer zur Mitprüfung vorgemerkten.
export const needsCheck = (l) => !heldBack(l) && someClaim(l, dueClaim);
const waitsHeld = (l) => heldBack(l) && someClaim(l, dueClaim);
// Für die Anzeige: eine Aussage ohne Urteil. Bloss Mitgeprüftes hat eines, darum bleibt der Haken.
export const unjudged = (l) => someClaim(l, (c) => !judged(c));
const hasReport = (l) => someClaim(l, (c) => !!reportOf(c));
// Heute in UTC wie der Task (W3), einen Tag Toleranz für die Uhr des Geräts
const dayUtc = (ms) => new Date(ms + 86400000).toISOString().slice(0, 10);
const STALE = 45 * 60000; // ein Eintrag «working» gilt nach 45 Minuten als liegen geblieben (wie im Auftrag)
const IDLE_KEY = "wandtafel.crossIdle", MAX_IDLE = 3; // Starts ohne Fortschritt (W2): danach kein Start mehr bis «Jetzt prüfen»

// store: getCross, saveCrossTask, markCrossCheck, listCrossChecks, applyCrossCheck, setCrossCheck, dropCrossCheck. win: Fenster (localStorage).
// Sicherheit wie beim Recherche-Task (Prüfung 6): Die ID steht in der Datenbank, dorthin könnte ein manipulierter Task schreiben.
// Gestartet wird nur eine ID, die dieses Gerät eingetragen oder bestätigt hat, auch beim ersten Mal (dreizehnte Prüfung, A-5).
// Ohne Speicher gilt die Bestätigung bis zum Neuladen. notice(Sätze oder null): Hinweis, solange das Gerät nicht bestätigt ist
// onChange: Anzeige der offenen Lektion und der Karte nachführen, wenn sich der Zustand der Gegenprüfung ändert (läuft, aus, gescheitert, aufgegeben)
export function createCrossCheck({ mcp, store, win, now, state = null, lessons = () => state?.lessons, 
  onChange = () => { state?.current?.crossFresh?.(); state?.mapFresh?.(); },
  band = null, notice = (t) => band?.("cross-band", t),
  task = { server: "Claude Code Remote", tool: "fire_trigger" }, timeoutMs = 20000,
  timers = { set: (f, ms) => setTimeout(f, ms), clear: (x) => clearTimeout(x) } }) {
  let id = "", on = false, busy = null, status = "idle", problems = 0;
  const storage = (() => { try { return win?.localStorage ?? null; } catch { return null; } })();
  const stored = () => { try { const v = Number(storage?.getItem(AT_KEY)); return Number.isFinite(v) && v > 0 ? v : -Infinity; } catch { return -Infinity; } };
  let firedAt = stored();
  const fired = () => { firedAt = now(); try { storage?.setItem(AT_KEY, String(firedAt)); } catch { /* ohne Speicher */ } };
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
  // «Bestätigen» in den Einstellungen: gilt für ID und Schalter; was wartet, startet jetzt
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
  async function start(force = false) {
    await load();
    if (!id) return "no_task";
    if (!trusted()) return refusal();
    if (!mcp) return "no_mcp";
    if (!force && now() - firedAt < GUARD) return "recent";
    fired(); // jeder Versuch zählt, auch ein gescheiterter (B5): sonst startet jedes Laden neu
    let timer;
    const limit = new Promise((_, rej) => { timer = setTimeout(() => rej({ code: "server_unavailable" }), timeoutMs); });
    try { await Promise.race([mcp.callTool(task.server, task.tool, { trigger_id: id }), limit]); return "started"; }
    catch { return "failed"; }
    finally { clearTimeout(timer); }
  }
  // Starts ohne Fortschritt (W2): Stand der Einträge beim letzten Start; ist er beim nächsten gleich, hat der Lauf nichts getan
  const idle = () => { try { const v = JSON.parse(storage?.getItem(IDLE_KEY) ?? "null"); return v && typeof v === "object" ? v : { key: "", n: 0 }; }
    catch { return { key: "", n: 0 }; } };
  const setIdle = (v) => { try { storage?.setItem(IDLE_KEY, JSON.stringify(v)); } catch { /* ohne Speicher */ } };
  const keyOf = (list) => JSON.stringify(list.map((e) => [e?.id, e?.status, e?.tries ?? 0, e?.createdAt ?? ""]).sort());
  // Ergebnisse eintragen, Einträge ohne Lektion entfernen, nicht erreichbare Quellen und ungültige Ergebnisse bis MAX_TRIES erneut versuchen (B5, B7, W1, W2)
  async function settle(list, have) {
    let waiting = 0, due = 0, applied = false; problems = 0; gaveUp.clear();
    const t = now(), today = dayUtc(t);
    const again = async (lid, tries) => { // neuer Versuch, oder aufgeben; nichts mehr zu prüfen → Eintrag weg
      if (tries + 1 >= MAX_TRIES) { await store.setCrossCheck(lid, { status: "gave_up" }); problems++; gaveUp.add(lid); return; }
      const m = await store.markCrossCheck(lid, { again: true, tries: tries + 1 });
      if (m) { waiting++; due++; } else await store.dropCrossCheck(lid);
    };
    for (const e of list) {
      const lid = e?.id;
      try {
        // Fehlt die Lektion nur in der Liste (Laden gescheitert), bleibt der Eintrag (W4): gelöscht wird nur, wenn sie wirklich fehlt
        if (!have.has(lid)) { if (!(await store.hasLesson(lid))) await store.dropCrossCheck(lid); continue; }
        const tries = Number.isInteger(e.tries) && e.tries >= 0 ? e.tries : 0;
        if (e.status === "done") {
          const r = await store.applyCrossCheck(lid, today); if (Number.isInteger(r?.open)) applied = true;
          // Ein anderes Fenster hat das Ergebnis schon übernommen: seinen neuen Versuch nie löschen, sonst beginnt der Zähler von vorn
          if (!r) { waiting++; continue; }
          if (r.changed) { const m = await store.markCrossCheck(lid, { again: true }); if (m) { waiting++; due++; } else await store.dropCrossCheck(lid); }
          else if (r.invalid || r.open) await again(lid, tries); // ungültiges Ergebnis zählt als Versuch (W1)
          else await store.dropCrossCheck(lid);
        } else if (e.status === "error") await again(lid, tries);
        else if (e.status === "gave_up") { // neu recherchiert oder bearbeitet: neu vormerken (W5); nichts mehr offen: weg
          const m = await store.markCrossCheck(lid, { again: true, ifChanged: true });
          if (m) { waiting++; due++; } else if (m === null) await store.dropCrossCheck(lid); else { problems++; gaveUp.add(lid); }
        } else if (e.status === "working") { waiting++; if (!(Date.parse(e.startedAt) > t - STALE)) due++; } // läuft gerade: kein neuer Start (W2)
        else { waiting++; due++; }
      } catch { waiting++; } // Lesen oder Schreiben gescheitert: beim nächsten Mal
    }
    // Eigene Schreibvorgänge kommen nicht sicher als Abgleich an: einmal nachlesen, damit das Ergebnis in der Lektion erscheint (W3)
    if (applied) store.pollWatchers?.()?.catch?.(() => {});
    return { waiting, due };
  }
  async function run(force = false) {
    if (!store?.ready) return "none";
    await load();
    // Zuerst die Lektionen dem Fehlerprotokoll angleichen, auch bei ausgeschalteter Gegenprüfung (Prüfung PR 303)
    const all = lessons() ?? [], healed = (await store.healReports?.(all).catch(() => [])) ?? [];
    if (healed.length) store.pollWatchers?.()?.catch?.(() => {});
    if (!on) { shown = "off"; status = "off"; return "off"; }
    const have = new Set(all.map((l) => l.id));
    const list = await store.listCrossChecks().catch(() => null);
    if (!list) { poll(SLOW); return "failed"; }
    let { waiting, due } = await settle(list, have);
    const known = new Set(list.map((e) => e.id));
    // Lektionen mit derselben Quelle wie eine gemeldete Aussage prüfen mit (Mockup «Fehler melden»)
    const spread = all.some(hasReport) ? await store.spreadReports(all).catch(() => []) : [];
    // Ein wartender Eintrag wird ersetzt (sonst prüfte der Task den alten Stand, D-5); einer in Arbeit läuft fertig und wird danach neu vorgemerkt
    const busyNow = new Set(list.filter((e) => e.status === "working").map((e) => e.id));
    for (const lid of new Set([...healed, ...spread])) if (!busyNow.has(lid)) {
      const m = await store.markCrossCheck(lid, { again: true }).catch(() => undefined);
      if (m) { known.add(lid); waiting++; due++; } else if (m === null) await store.dropCrossCheck(lid).catch(() => {}); // nichts mehr zu prüfen
    }
    if (spread.length) store.pollWatchers?.()?.catch?.(() => {});
    for (const l of all.filter(needsCheck)) if (!known.has(l.id) && (await store.markCrossCheck(l.id).catch(() => null))) { waiting++; due++; }
    await load();
    shown = !id ? "off" : trusted() ? "on" : "confirm";
    if (!waiting) { status = problems ? "error" : "idle"; setIdle({ key: "", n: 0 }); return "none"; }
    poll(shown === "on" ? POLL : SLOW);
    if (!due) { status = problems ? "error" : "waiting"; return "running"; }
    // Kommt der Task nicht voran (gleicher Stand wie beim letzten Start), höchstens MAX_IDLE Starts, dann sichtbar gescheitert (W2, W5)
    const now0 = await store.listCrossChecks().catch(() => list), key = keyOf(now0), last = idle();
    if (!force && last.key === key && last.n >= MAX_IDLE) { status = "failed"; shown = shown === "on" ? "failed" : shown; poll(SLOW); return "stalled"; }
    const r = await start(force);
    if (r === "started") setIdle({ key, n: force || last.key !== key ? 1 : last.n + 1 });
    status = r === "started" || r === "recent" ? (problems ? "error" : "waiting") : r === "failed" || r === "no_mcp" ? "failed" : "off";
    if (status === "failed" && shown === "on") shown = "failed";
    if (status === "failed") poll(SLOW);
    return r;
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
    const s = JSON.stringify([on, shown, [...gaveUp].sort()]); if (s === told) return;
    told = s; try { onChange(); } catch { /* nur Anzeige */ }
  }
  function poll(ms) {
    timers.clear(polling); asleep = false;
    polling = timers.set(() => { polling = null; if (hidden()) asleep = true; else update(false); }, ms); polling?.unref?.();
  }
  // Nach jedem neuen Stand der Lektionen oder der Warteschlange aufrufen; Fehler halten die App nie auf.
  // Die Lektion kann kurz nach dem Eintrag der Warteschlange ankommen: einmal nach 15 s nachsehen.
  const update = (again = true, force = false) => {
    if (again) { const t = setTimeout(() => update(false), 15000); t?.unref?.(); }
    if (!busy) busy = run(force).catch(() => "failed").finally(() => { busy = null; tell(); });
    return busy;
  };
  // «Nochmals» (B5): gescheiterte Einträge neu vormerken und sofort starten, auch innerhalb der 10 Minuten
  // Lektionen aus einer Sicherung gibt nur dieser Knopf frei (A-1), und nur, wenn der Task danach auch starten darf
  // true = eine wurde inzwischen geändert und wartet weiter
  async function release() {
    let left = false;
    for (const l of (lessons() ?? []).filter(waitsHeld)) {
      if (await store.releaseCross(l.id, l.editedAt).catch(() => false)) delete l.crossHold; else left = true;
    }
    await store.pollWatchers?.()?.catch?.(() => {}); // die offene Lektion zeigt den neuen Stand
    return left;
  }
  async function retry() {
    await load();
    if (on && id && !trusted()) { tell(); return refusal(); }
    if (busy) await busy;
    let left = ""; // warum eine Lektion aus einer Sicherung weiter wartet
    if (on && id && (lessons() ?? []).some(waitsHeld)) left = !mcp ? "no_mcp" : (await release()) ? "held" : "";
    const list = (await store.listCrossChecks().catch(() => [])) ?? [];
    for (const e of list) if (e.status === "error" || e.status === "gave_up") {
      const m = await store.markCrossCheck(e.id, { again: true }).catch(() => undefined);
      if (m === null) await store.dropCrossCheck(e.id).catch(() => {}); // nichts mehr zu prüfen
    }
    setIdle({ key: "", n: 0 });
    if (busy) await busy;
    const r = await update(false, true); return r === "none" && left ? left : r;
  }
  // «Fehler melden» (24.12.2026): Aussage herabstufen, Protokoll führen, gezielt neu prüfen lassen.
  // "sent" = wird geprüft, "off" = gemeldet, aber die Gegenprüfung ist aus oder hat keinen Task; "already", "changed" = nichts geschrieben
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
  // Ausgeschaltet: ein alter Eintrag geht weg, mit ihm der freie Text der Meldung (S-5); beim Einschalten entsteht er neu
  async function entry(lessonId) {
    try { if (!on || !(await store.markCrossCheck(lessonId, { again: true }))) await store.dropCrossCheck(lessonId); }
    catch { /* der nächste Lauf holt es nach */ }
  }
  // Eintrag mit dem neuen Stand ersetzen oder entfernen, Anzeige nachlesen, Task starten (höchstens alle 10 Minuten)
  async function requeue(lessonId) {
    await entry(lessonId);
    await store.pollWatchers?.()?.catch?.(() => {});
    if (on) update(false);
  }
  return { update, retry, sayNotice, load, save, setOn, report, withdraw, isOn: () => on,
    confirm, trusted, asks, switchOk, held: () => (lessons() ?? []).filter(waitsHeld).length,
    taskId: () => id, known: () => kept() ?? "", status: () => status, problems: () => problems,
    pending: () => (lessons() ?? []).filter(needsCheck).length };
}

// DB-Zugriff. Alles in geteilten Pfaden; ohne db bleibt die App lesbar leer.
import { oneLine } from "./ask-context.js";
import { readAnswers } from "./profile-quiz.js";
import { effectiveStatus } from "./queue.js";
import { cleanRoutes } from "./route.js";
import { cleanGoal, newerGoal, dueCap, cappedCards } from "./goal.js";
import { rate, notDueYet, gradeOf, histOf } from "./review.js";
import { audienceToken, kidsMode, cleanAge, cleanLikes, literalLength } from "./pico.js";
import { LOCK_FIELDS, lockSet } from "./kids-lock.js";
import { rewroteSince, normalizeTitle, cleanTips, validateLesson, isProof, hasImages, publicHttps, BAD_URL, reasonOf, cleanSupports, blockedSource, SECTION_KEY } from "./schema.js";
import { cleanExtras, isEmpty, mergeExtras } from "./extras.js";
import { cleanOutdated, cleanTerms, cleanNoClaim } from "./verify.js";
import { LENGTHS } from "./generate.js";
import { canSkipRewrite } from "./renew-policy.js";
import { CROSS_ID } from "./crosscheck-run.js";
import { crossItems, crossSources, claimsPrint, applyResult } from "./crosscheck-apply.js";
import { narrow } from "./crosscheck-again.js"; import { withoutChecks, newRule, reportOf } from "./claims.js";
import { cleanReports, makeReport, claimAt, sameSource, followLog, mustReopen, orphans, dropSpread } from "./reports.js";
// Kennung eines Eintrags der Gegenprüfung: wie eine Lektion, nie ein Name aus dem Objekt-Bauplan (B9)
const crossId = (id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id) && !["__proto__", "constructor", "prototype"].includes(id);
import { setOwnLists, ownLists, parseHosts, mergeExcluded, setListStorage, holdBlocks, withoutOwnBlock, contestedTopic } from "./source-trust.js";
const OWN_PARTS = "Die Lektion hat inzwischen eigene Bilder oder Abzweigungen. Der Auftrag würde sie ersetzen; entferne ihn.";

// Eine Zeile Text für einen Auftrag (Frage, schnelle Antwort): ohne Steuer-, unsichtbare und Richtungszeichen, begrenzt (ask-context.js).
const queueLine = oneLine;

export const DEFAULT_SETTINGS = { profile: "Citrix-/FSLogix-Admin", profileOn: true, profileAsk: true, profileQuiz: "", voice: "claude", autoPlay: null, autoChosen: false, learnOffer: true, voiceTakeover: true, claudeVoice: "buttery", pauseAtDemo: true, recap: true, shortHead: true, voiceCommands: false, inkShow: true, menuTidy: true, listenThrough: true, systemVoice: "", systemVoiceEn: "", naturalVoiceDe: "", naturalVoiceEn: "", theme: "chalk", textSize: "normal", mapHeader: "compact", purpose: "explore", tutor: null, aidTrouble: true, aidMixed: true, aidExplain: true, aidHard: true, aidQuiz: true, aidRebuild: true, aidExplainBoard: true, aidIncident: true, aidRound: true, aidChalk: true, aidPlan: true, aidFeel: true, aidDraw: true, anim: true, animFlow: true, animState: true, animSwap: true, animZoom: true, animCount: true, animFeedback: true, tocShown: false, lessonLength: "auto", newLessons: "quick", askResearch: "button", rate: 1, language: "de", calm: null, interests: "", trustHosts: "", blockHosts: "", mode: "clear", queueTask: "", taskAuto: false, taskAutoLeft: "", uiLanguage: "de", narration: "story", chalkMotion: "soft", narrationHint: true, lastBackup: "", backupSnooze: "", keepLang: [], kidsOn: false, kidsAge: "6-8", kidsLiteral: false, kidsRead: false, kidsShort: false, kidsAllLessons: false, kidsDay: "", kidsOwn: true, kidsMoved: false, kidsLockSalt: "", kidsLockHash: "", kidsLockFails: 0, kidsLockUntil: "", companyOn: false, predictOn: false, mnemonicOn: false, roleLegend: true, aidFade: true, aidConfuse: true,
  kidsLikes: "", // Interessen des Kindes: Kennungen aus LIKES in pico.js (24.12.2026)
  textSpacing: "normal", cardGrades4: false, // Vorschlag 2 und 5 (PR 268)
  aidVariants: true, aidMemo: true, aidErrors: true, priorCheck: false }; // vierte Ideenrunde (16.12.2026)
// Erlaubte Werte beim Einlesen einer Sicherung (Sicherheit, Prüfung 5)
const ALLOWED = { theme: ["auto", "chalk", "slate", "flexunite", "modern", "paper"], textSize: ["normal", "large", "xlarge"], voice: ["claude", "system", "off"], claudeVoice: ["buttery", "airy", "glassy", "rounded"], mapHeader: ["compact", "full"],
  textSpacing: ["normal", "wide", "xwide"],
  purpose: ["explore", "learn", "kids", "company"], kidsAge: ["6-8", "9-12", "12-18"], lessonLength: ["auto", "normal", "long", "story"], newLessons: ["quick", "thorough"], askResearch: ["off", "button", "auto"], language: ["de", "en"], uiLanguage: ["de", "en"], mode: ["clear", "normal"], narration: ["story", "calm", "classic"], chalkMotion: ["soft", "arc"] };
const QUEUE_ALLOWED = { length: LENGTHS, language: ["de", "en"], mode: ["clear", "normal"] };
// Aufträge, deren Ergebnis im Warteschlangen-Eintrag liegt und die App an die Lektion legt (Teil-Aktualisierung, Prüfung einer eigenen Unterlage)
const CHECKS = ["check", "verify"];
// Ergebnis im Auftrag, das noch in die Lektion muss: Prüfaufträge und ein refresh, der nach der Änderungsprüfung «unverändert» endete (4.12.2026).
// "unchanged": false (oder ein Feld "changed") ist nur der Grund für «geändert» (die Lektion ist schon neu geschrieben); ein anderes, unbrauchbares Ergebnis endet in applyChecks als Fehler.
const isReason = (r) => r.unchanged !== true && (r.unchanged === false || r.unchanged === "false" || "changed" in r); // Grund für «geändert» (Prüfer, Befund 7)
const hasResult = (q) => q?.status === "done" && (CHECKS.includes(q.type) || (q.type === "refresh" && !!q.result && typeof q.result === "object" && !Array.isArray(q.result) && !isReason(q.result)));
const LIMIT = { profile: 500, interests: 500, systemVoice: 300, systemVoiceEn: 300, naturalVoiceDe: 100, naturalVoiceEn: 100, kidsDay: 2000, kidsLockSalt: 32, kidsLockHash: 64, kidsLockUntil: 40 };
// Aufträge mit Recherche tragen die eigenen Quellenlisten (6.12.2026): "trusted" (immer vertrauen) und "avoid" (nie verwenden), nur gültige Hostnamen
const RESEARCH_TYPES = ["research", "refresh", "check", "verify"];
// lesson: die bestehende Lektion des Auftrags (oder null): Auch ihr Titel, ihr Thema und ihre frühere Einstufung zählen (Prüfung 12.12.2026).
// Ein Abschnittsauftrag hat keine lessonId: dann zählt die Lektion, aus der er stammt (fromLesson), damit ihre Einstufung «umstritten» mitgeht (Logikprüfung 13.12.2026).
const lessonOf = async (one, item) => { if (!RESEARCH_TYPES.includes(item?.type)) return null; const id = typeof item.lessonId === "string" ? item.lessonId : typeof item.fromLesson === "string" ? item.fromLesson : "";
  return /^[A-Za-z0-9_-]{1,80}$/.test(id) ? one(`lessons/${id}`).catch(() => null) : null; };
// «Nur prüfen» (ifChanged) nur für eine ganz belegte Lektion: sonst endete der Auftrag immer als Fehler, auch bei jedem «Nochmals versuchen» (Logikprüfung 13.12.2026).
const fitIfChanged = (item, lesson) => (item?.type === "refresh" && item.ifChanged === true && lesson && !canSkipRewrite(validateLesson(lesson).lesson) ? (({ ifChanged: _, ...rest }) => rest)(item) : item);
const withLists = (item, lesson = null) => { if (!RESEARCH_TYPES.includes(item?.type)) return item; const { trusted: _, avoid: __, contested: c, ...rest } = item, hot = c === true || lesson?.contested === true || contestedTopic(item.topic, item.question, lesson?.title, lesson?.topic, ...(Array.isArray(item.terms) ? item.terms.slice(0, 20) : [])), block = ownLists().block, trust = ownLists().trust.filter((h) => !blockedSource(`https://${h}/`)); /* Wikipedia & Co. sind nie «immer vertrauen» */ return { ...rest, ...(trust.length ? { trusted: trust } : {}), ...(block.length ? { avoid: block } : {}), ...(hot ? { contested: true } : {}) }; }; // Politik und Zeitgeschehen: immer streng (11.12.2026)
export const TEXT_PART = 20000;
export const WEAK_STEPS = "Die Lektion hat Schritte mit nur einer oder keiner Quelle. «Nochmals versuchen» recherchiert sie neu.";
// Vorwissen und Interessen zusammen als Profil für die Erzeugung (auch für Aufträge in der Warteschlange)
// Nachprüfung N1: dieselbe Seite zählt auch mit Schrägstrich am Ende, Anker oder grossem Hostnamen.
const normUrl = (u) => { try { const x = new URL(String(u)); x.hash = ""; if (x.pathname.length > 1) x.pathname = x.pathname.replace(/\/+$/, ""); return x.href.replace(/\/$/, ""); } catch { return String(u ?? ""); } };

// Einstellungen aus der Datenbank gelten nie ungeprüft (Sicherheitsprüfung 12.2026): dorthin könnte auch ein fehlgeleiteter Task schreiben.
// Falscher Typ oder unbekannter Wert: der Standard; Freitexte gekürzt; Quellenlisten nur gültige Hostnamen. Unbekannte Felder bleiben, wie sie sind.
export function cleanSettings(doc) {
  const raw = doc && typeof doc === "object" && !Array.isArray(doc) ? doc : {}, out = { ...DEFAULT_SETTINGS, ...raw };
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    const v = out[key], d = DEFAULT_SETTINGS[key];
    if (!(["calm", "tutor", "autoPlay"].includes(key) ? (v === null || typeof v === "boolean") : Array.isArray(d) ? Array.isArray(v) : typeof v === typeof d)) { out[key] = Array.isArray(d) ? [] : d; continue; }
    if (ALLOWED[key] && !ALLOWED[key].includes(v)) out[key] = d;
    else if (key === "rate" && !(v >= 0.5 && v <= 2)) out[key] = d;
    else if (key === "keepLang") out[key] = v.filter((x) => typeof x === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(x)).slice(-500);
    else if (key === "trustHosts" || key === "blockHosts") out[key] = parseHosts(v).join("\n");
    else if (key === "kidsLikes") out[key] = cleanLikes(v);
    else if (key === "profileQuiz") out[key] = v.length <= 20000 ? v : "";
    else if (typeof v === "string") out[key] = v.slice(0, LIMIT[key] ?? 4000);
  }
  return out;
}

// lesson: beim Erneuern einer bestehenden Lektion zählt deren Zielgruppe (audience), nicht der gerade gewählte Modus (zehnte Prüfung).
export function profileOf(settings, lesson = null) {
  // Kinder: nur der feste Wert der Altersgruppe; weder Vorwissen noch Interessen der Erwachsenen gehen mit (pico.js, generate.js)
  if (lesson ? lesson.audience === "kids" : kidsMode(settings)) {
    return audienceToken(settings?.kidsAge, { literal: settings?.kidsLiteral === true, likes: settings?.kidsLikes });
  }
  const line = (v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 500); // gekürzt auch beim Lesen (Sicherheitsprüfung 12.2026) // einzeilig: kein Zeilenumbruch aus den Feldern gelangt in einen Aufruf (Prüfung 6)
  const known = settings?.profileOn ? line(settings.profile) : "";
  const likes = line(settings?.interests);
  return [known, likes ? `Besondere Interessen: ${likes}` : ""].filter(Boolean).join(". ");
}
const FORMER_GONE = "Die Lektion gibt es nicht mehr.";
const BAD_SECTION = "Dieser Abschnitt lässt sich nicht recherchieren: Die Lektion oder der Abschnitt fehlt.";
const OWN_SOURCE = "Abschnitte aus eigenen Unterlagen und Websites gehen nicht an die Recherche.";
const OWN_LESSON = "Lektionen aus eigenen Unterlagen und Websites werden nicht durch eine Web-Recherche ersetzt.";
// Zentral, nicht nur im Knopf (elfte Prüfung, A-5): research/refresh ersetzten eine Website- oder Unterlagen-Lektion durch eine Web-Recherche über ihr Thema;
// «check» gibt es für eigene Unterlagen nicht (dort prüft nur «verify»). Gilt beim Anlegen, beim Freigeben und beim Einlesen einer Sicherung.
const ownBlocked = (item, lesson) => typeof item?.lessonId === "string" && (["research", "refresh"].includes(item.type) ? ["document", "website"].includes(lesson?.sourceType) : item.type === "check" && lesson?.sourceType === "document");
const KIDS_RESEARCH = "Für Lektionen für Kinder gibt es nur «Gründlich recherchieren».";
const KIDS_CONTESTED = "Umstrittene Themen (Politik, Krieg, Konflikte) recherchiert die App für Kinder erst ab 12 Jahren. Nimm «Neu erzeugen».";
// Kindgerechte Recherche (Guy, 13.12.2026): Lektionen für Kinder gehen nur als «research» oder «refresh» an den Task, ohne Abschnitts-Auftrag.
// Der Auftrag trägt "audience": "kids" und als Profil nur den festen Wert der Altersgruppe von jetzt; Vorwissen und Interessen der Erwachsenen
// gehen nie mit. Umstrittene Themen nur für 12–18 (dort streng, "contested"). "audience" setzt nur die App: bei jeder anderen Lektion fällt es weg.
function kidsItem(item, lesson, settings) {
  const { audience: _a, ...rest } = item ?? {};
  if (lesson?.audience !== "kids") return rest;
  if (!["research", "refresh"].includes(rest.type) || rest.fromSection !== undefined || rest.fromLesson !== undefined) throw { code: "kids_research", message: KIDS_RESEARCH };
  const age = cleanAge(settings?.kidsAge);
  const hot = rest.contested === true || lesson.contested === true || contestedTopic(rest.topic, lesson.title, lesson.topic);
  if (hot && age !== "12-18") throw { code: "kids_contested", message: KIDS_CONTESTED };
  // Der Task kennt nur die drei festen Werte der Altersgruppe; «Ruhig und vorhersehbar» reist als klare Fassung mit, Interessen nicht (24.12.2026).
  if (settings?.kidsLiteral === true) { rest.mode = "clear"; if (rest.length) rest.length = literalLength(rest.length, true); }
  return { ...rest, profile: audienceToken(age), audience: "kids" };
}
const NO_DB = () => { throw { code: "no_db", message: "Speichern ist hier nicht möglich." }; };
const clone = (v) => JSON.parse(JSON.stringify(v));
// Liest eine Prüfung eine schon bekannte Quelle, kommen ihre Belege dazu (validateLesson prüft und sortiert danach).
const addSupports = (to, more) => { if (Array.isArray(more) && more.length) to.supports = [...(Array.isArray(to.supports) ? to.supports : []), ...more.slice(0, 40)]; };
const newId = () => globalThis.crypto.randomUUID();
// Die Felder der Eltern-Sperre (Salz, Prüfwert, Zähler) verlassen das Gerät nicht mit einer Sicherung.
const withoutLock = (s) => (s && typeof s === "object" && !Array.isArray(s) ? Object.fromEntries(Object.entries(s).filter(([k]) => !LOCK_FIELDS.includes(k))) : s);

// Zustand der Karteikarten: { "c_<Schlüssel aus dem Kartentext>": { box, due } }, nur brauchbare Einträge.
const cleanCards = (raw) => {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!/^c_[0-9a-f]{8}$/.test(k) || !v || typeof v !== "object") continue; // Schlüssel aus dem Kartentext (siehe review.js)
    if (!Number.isInteger(v.box) || v.box < 0 || v.box > 5 || !Number.isFinite(Date.parse(v.due))) continue;
    out[k] = { box: v.box, due: new Date(v.due).toISOString(), ...(Number.isInteger(v.misses) && v.misses > 0 ? { misses: Math.min(99, v.misses) } : {}),
      ...(typeof v.rated === "string" && v.rated.length <= 40 && Number.isFinite(Date.parse(v.rated)) ? { rated: new Date(v.rated).toISOString() } : {}),
      ...(Array.isArray(v.hist) && v.hist.length ? { hist: histOf({ hist: v.hist }) } : {}) }; // rated: Zeitpunkt der letzten Bewertung (elfte Prüfung, A-1/A-11)
  }
  return out;
};
// Was beim Schreiben der gesehenen Schritte erhalten bleibt
// kidsCards: der eigene Lernstand «Kind» (Guy, 9.12.2026), dieselbe Form wie cards. Er liegt bewusst als Feld im Fortschritt der Lektion
// und nicht in einer eigenen Sammlung: so wird er mit der Lektion gelöscht, zieht bei Übersetzung und Kartenänderung mit um, geht ohne
// neue Regeln in Sicherung und Abgleich mit, und jede Ansicht der Erwachsenen liest wie bisher nur «cards».
const CARD_FIELDS = ["cards", "kidsCards"];
const keep = (p) => Object.fromEntries(CARD_FIELDS.map((f) => [f, cleanCards(p?.[f])]).filter(([, c]) => Object.keys(c).length));
const hasCards = (p) => Object.keys(keep(p)).length > 0;
// «Lernstand des Kindes gelöscht»: das leere Feld kidsCards ist der Merker dafür und bleibt beim Einlesen einer Sicherung stehen,
// sonst kopierte die einmalige Übernahme den Stand der Erwachsenen erneut hinein (Prüfung der Sperre, 9.12.2026).
const kidsCleared = (p) => (p && typeof p === "object" && p.kidsCards !== undefined && !Object.keys(cleanCards(p.kidsCards)).length ? { kidsCards: {} } : {});

// later: für die verzögerte zweite Prüfung der Extras (Tests können sie ersetzen)
// Felder, die nur eine Prüfung der App setzt (applyChecks, verify): eine Lektion aus Website oder PDF bringt sie nicht selbst mit.
// research/refresh (Prüfung 5.12. Abend, M6): die Art ist "research"; nur die Abzeichen einer eigenen Unterlage fallen weg, Stand und Belege bleiben.
const TIDY = { pdf: "document", url: "website", research: "research", refresh: "research" }; // Art der Lektion je Auftrag
function unbadged(l, kind) {
  const fix = {};
  if (l.sourceType !== kind) fix.sourceType = kind;
  if (kind === "research") {
    if (l.verifiedAt) fix.verifiedAt = "";
    if (Array.isArray(l.outdated) && l.outdated.length) fix.outdated = [];
    if (Array.isArray(l.verifyTerms) && l.verifyTerms.length) fix.verifyTerms = [];
    // Gegenprüfung (Prüfung PR 285, A2): Prüfdaten setzt nur der Gegenprüfungs-Task; bringt die Recherche sie selbst mit, fallen sie weg
    if (l.crossCheck != null) fix.crossCheck = null;
    if (l.crossHold) fix.crossHold = false; // neu recherchiert: stammt nicht mehr aus der Sicherung
    const mark = (c) => c && typeof c === "object" && ("checked" in c || "weakened" in c || "cross" in c || "crossAt" in c
      || "differs" in c || "outranked" in c || "reported" in c || "recheck" in c || "doubted" in c);
    if (l.claimsLang != null) fix.claimsLang = null; // Sprache der Aussagen gilt nur für eine übersetzte Fassung (W6)
    if (Array.isArray(l.steps) && l.steps.some((st) => Array.isArray(st?.claims) && st.claims.some(mark))) {
      fix.steps = l.steps.map((st) => (Array.isArray(st?.claims) && st.claims.some(mark)
        ? { ...st, claims: st.claims.map((c) => { if (!mark(c)) return c;
          const { checked: _, weakened: __, cross: ___, crossAt: ____, differs: _____, outranked: ______, reported: _7, recheck: _8, doubted: _9, ...rest } = c;
          return rest; }) } : st));
    }
    return Object.keys(fix).length ? fix : null;
  }
  for (const k of ["checkedAt", "verifiedAt", "confirmedAt"]) if (l[k]) fix[k] = "";
  if (Array.isArray(l.outdated) && l.outdated.length) fix.outdated = [];
  if (Array.isArray(l.verifyTerms) && l.verifyTerms.length) fix.verifyTerms = [];
  if (l.changedReason != null) fix.changedReason = null; // auch Grund einer Neufassung und Prüf-Merkmale der Quellen (Prüfung 5.12. Abend)
  if (l.status === "researched") fix.status = "quick";
  const badge = (x) => x && typeof x === "object" && ("supports" in x || "check" in x || "kind" in x);
  if (Array.isArray(l.sources) && l.sources.some(badge)) fix.sources = l.sources.map((x) => { if (!badge(x)) return x; const { supports: _, check: __, kind: ___, ...rest } = x; return rest; });
  return Object.keys(fix).length ? fix : null;
}
// storage: Merkliste der bestätigten Quellenlisten je Gerät (localStorage des Fensters; in Tests ohne Fenster keine)
const deviceStorage = () => { try { return globalThis.window?.localStorage ?? null; } catch { return null; } };
// Aussagen je Schritt aus dem gespeicherten Stand (from) übernehmen, wenn es dieselben sind; to: neue Fassung. at(k): neue Nummer des Schritts k
const textsOf = (st) => JSON.stringify((Array.isArray(st?.claims) ? st.claims : []).map((c) => String(c?.text ?? "").trim()));
function keepClaims(to, from, at) {
  const src = new Map((Array.isArray(from.steps) ? from.steps : []).map((st, k) => [at(k), st]));
  const asRead = validateLesson(from).lesson.steps; // die Ansicht kennt die bereinigten Aussagen (Grenzen, Steuerzeichen)
  const read = new Map(asRead.map((st, k) => [at(k), st]));
  to.steps = to.steps.map((st, i) => (src.get(i)?.claims && textsOf(st) === textsOf(read.get(i)) ? { ...st, claims: src.get(i).claims } : st));
  if (from.crossCheck === undefined) delete to.crossCheck; else to.crossCheck = from.crossCheck;
  if (from.crossHold === true) to.crossHold = true; else delete to.crossHold; // der Vermerk folgt dem gespeicherten Stand (A-1)
}

export function createStore(rawDb, { now = () => new Date(), later = (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); }, storage = deviceStorage(), settingsMs = 5000 } = {}) {
  setListStorage(storage);
  // Die Wandtafel fragt Verbindungen, Positionen und Fortschritt bei jedem Neuzeichnen ab. Das Ergebnis gilt 2 Sekunden;
  // jeder eigene Schreibvorgang in eine Sammlung macht deren Liste sofort wieder frisch.
  const memo = new Map();
  let goalNow = null; // Prüfungsziel, zuletzt gelesen (getGoal) oder gespeichert
  const TTL = 2000;
  const remembered = (name, read) => {
    const hit = memo.get(name), t = now().getTime();
    if (hit && t - hit.at >= 0 && t - hit.at < TTL) return hit.value;
    const value = read();
    memo.set(name, { at: t, value });
    value.catch(() => { if (memo.get(name)?.value === value) memo.delete(name); });
    return value;
  };
  const forget = (path) => memo.delete(String(path).split("/")[0]);
  const wrote = new Set(); let writeSeq = 0, inflight = 0;
  const db = rawDb && {
    doc(path) {
      const d = rawDb.doc(path);
      // Vor und nach dem Schreiben vergessen: wer während des Schreibens liest, soll danach keinen alten Stand behalten.
      // Eigene Schreibvorgänge merken (wrote, writeSeq, inflight): neue Lektionen aus diesem Fenster sind kein «Neu» (live-refresh.js), ein Lesen währenddessen gilt als veraltet.
      const fresh = (p) => { forget(path); writeSeq++; inflight++; if (path.startsWith("lessons/")) wrote.add(path.slice(8)); return Promise.resolve(p).finally(() => { forget(path); writeSeq++; inflight--; }); };
      return { get: () => d.get(), set: (v) => fresh(d.set(v)), update: (v) => fresh(d.update(v)), delete: () => fresh(d.delete()),
        ...(typeof d.acquire === "function" ? { acquire: (o) => d.acquire(o) } : {}) }; // kurze Sperre, falls die db sie kennt
    },
    collection: (name) => rawDb.collection(name),
  };
  const turns = new Map();
  const wished = new Map(); let wishNo = 0; // zuletzt gewünschte Werte der Einstellungen in diesem Fenster (patchSettings)
  const inTurn = (key, fn) => {
    const run = (turns.get(key) ?? Promise.resolve()).then(fn, fn);
    const tail = run.catch(() => {});
    turns.set(key, tail);
    tail.then(() => { if (turns.get(key) === tail) turns.delete(key); });
    return run;
  };
  const ready = !!db;
  const changes = new Map(); // Lektion -> Nummer der jüngsten eigenen Änderung der Extras (für die verzögerte Prüfung)
  const pending = new Map(); // normalisierter Titel -> Promise<{id, created}>

  async function all(name) {
    if (!ready) return [];
    const snap = await db.collection(name).get();
    return snap.docs.map((d) => ({ ...clone(d.data()), id: d.id }));
  }
  async function one(path) {
    if (!ready) return null;
    const snap = await db.doc(path).get();
    return snap.exists ? clone(snap.data()) : null;
  }
  function watch(name, cb, onError = () => {}) {
    if (!ready) return () => {};
    // Wirft schon das Anmelden, gilt das wie ein Fehler des Abgleichs – die App läuft mit dem geladenen Stand weiter.
    // Je Dokument bleibt der Roh-Text: ist er gleich geblieben, bekommt der Aufrufer dasselbe Objekt wie beim letzten Mal (Prüfung 5, L1).
    // Der Abgleich rechnet dann nur für geänderte Lektionen neu. Diese Objekte dürfen nicht verändert werden (in den Tests sind sie eingefroren).
    let kept = new Map(), waiting = null, seq = 0, lastKey = "", closed = false;
    const deliver = (snap) => {
      const next = new Map();
      if (closed) return;
      const keys = [];
      const list = snap.docs.map((d) => { const raw = JSON.stringify(d.data()), hit = kept.get(d.id), v = hit && hit.raw === raw ? hit.v : sealed({ ...JSON.parse(raw), id: d.id }); next.set(d.id, { raw, v }); keys.push(d.id + raw); return v; });
      kept = next; lastKey = keys.join("\u0001"); cb(list);
    };
    // Angehalten (pauseWatch, beim Einlesen und Sammel-Löschen): nur der letzte Stand wird gemerkt und danach einmal zugestellt.
    // poll: erneut lesen (live-refresh.js). In claude.ai kommen Schreibvorgänge des Recherche-Tasks nicht immer als Snapshot an.
    // Kam während des Lesens ein Snapshot, ist dessen Stand neuer: das Ergebnis des Lesens wird verworfen.
    const w = { flush() { if (!waiting) return; const snap = waiting; waiting = null; deliver(snap); },
      async poll() {
        const at = seq, wr = writeSeq; if (inflight > 0) return;
        const snap = await db.collection(name).get();
        if (closed || seq !== at || writeSeq !== wr || inflight > 0) return; // ein Snapshot oder eigener Schreibvorgang war schneller: der Stand wäre veraltet
        if (snap.docs.map((d) => d.id + JSON.stringify(d.data())).join("\u0001") === lastKey) return; // nichts geändert: kein Abgleich
        if (held > 0) waiting = snap; else deliver(snap);
      } };
    try {
      const off = db.collection(name).onSnapshot((snap) => { seq++; if (held > 0) waiting = snap; else deliver(snap); }, onError);
      watchers.add(w);
      return () => { closed = true; watchers.delete(w); waiting = null; return typeof off === "function" ? off() : undefined; };
    } catch (e) { onError(e); return () => {}; }
  }
  const watchers = new Set(); let held = 0;
  const FREEZE = !!globalThis.process?.env?.WANDTAFEL_FREEZE; // nur für Tests: wer ein Objekt aus dem Abgleich verändert, bekommt einen Fehler
  const sealed = (v) => { if (FREEZE && v && typeof v === "object" && !Object.isFrozen(v)) { Object.freeze(v); for (const x of Object.values(v)) sealed(x); } return v; };
  const pollWatchers = () => Promise.allSettled([...watchers].map((w) => w.poll()));
  const pauseWatch = () => { held++; };
  const resumeWatch = () => { if (held > 0 && --held === 0) for (const w of [...watchers]) { try { w.flush(); } catch { /* der nächste Snapshot bringt den Stand wieder */ } } };
  // In Gruppen gleichzeitig schreiben (Einlesen, Prüfung 5, L3). Eine angefangene Gruppe läuft zu Ende; danach geht der erste Fehler an den Aufrufer.
  const grouped = async (items, fn, size = 8) => {
    for (let i = 0; i < items.length; i += size) { const bad = (await Promise.allSettled(items.slice(i, i + size).map((x) => fn(x)))).find((r) => r.status === "rejected"); if (bad) throw bad.reason; }
  };

  async function saveLesson(lesson) {
    if (!ready) NO_DB();
    const id = lesson.id || newId();
    // Ein Fenster mit altem Stand hebt keine Meldung auf (Prüfung PR 303, S-3)
    const steps = newRule(lesson) ? followLog({ ...lesson, id }, cleanReports((await one("settings/reports").catch(() => null))?.items)) : null;
    if (steps) lesson = { ...lesson, steps };
    await db.doc(`lessons/${id}`).set(clone({ ...lesson, id, titleKey: normalizeTitle(lesson.title) }));
    return id;
  }
  // known: die Lektionen, die die App schon im Speicher hat (state.lessons aus dem Abgleich, auch zum Löschen vorgemerkte); dann wird nicht alles neu gelesen.
  async function findByTitle(title, known = null) {
    const key = normalizeTitle(title);
    if (!key) return null;
    const match = (list) => list.find((l) => normalizeTitle(l.title) === key) ?? list.find((l) => normalizeTitle(l.topic) === key);
    // Zuerst die Liste aus dem Speicher (schnell); ohne Treffer doch die Datenbank: eine eben entstandene Lektion oder ein fehlgeschlagenes Laden darf kein Duplikat erzeugen.
    const fast = Array.isArray(known) ? match(known) : null;
    if (fast) return fast.id;
    const lessons = await all("lessons");
    const hit = match(lessons);
    if (hit) return hit.id;
    // Eine Lektion kann nach der Recherche anders heissen: die Kante merkt sich den Begriff.
    const ids = new Set(lessons.map((l) => l.id));
    const edge = (await all("edges")).find((e) => normalizeTitle(e.term) === key && ids.has(e.to));
    return edge ? edge.to : null;
  }
  // Fortschritt: nur die eigenen Felder schreiben (update), damit ein anderes Fenster, das gleichzeitig andere Felder ändert
  // (gesehene Schritte hier, Kartenstand dort), nichts verliert. update der echten db verlangt das Dokument (sonst invalid_argument)
  // und führt verschachtelte Objekte rekursiv zusammen; Arrays (seen) werden ersetzt.
  // Lesen und Schreiben laufen deshalb unter der kurzen Sperre der db (acquire): sonst ersetzt ein Fenster die Liste «seen»,
  // die ein anderes eben um einen Schritt ergänzt hat (Prüfung 7). Die db kennt keine Freigabe: die Sperre läuft nach ttlMs ab,
  // dasselbe Fenster verlängert sie sofort, ein anderes wartet so lange.
  const holder = newId(); // Halter der kurzen Sperre (acquire), je Fenster
  const gone = (e) => ["invalid_argument", "not_found"].includes(e?.code);
  // refresh «geändert» (Punkt 1): der Grund aus dem Eintrag kommt als changedReason an die neu geschriebene Lektion – nur einmal, nur bereinigt.
  const keepReason = async (q) => {
    const r = q?.result;
    if (q?.type !== "refresh" || q.status !== "done" || !r || typeof r !== "object" || Array.isArray(r) || !isReason(r) || typeof q.lessonId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(q.lessonId)) return;
    const l = await one(`lessons/${q.lessonId}`), t = now(), two = (n) => String(n).padStart(2, "0");
    const c = l ? reasonOf(r, l, `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}`) : null;
    if (c && JSON.stringify(l.changedReason ?? null) !== JSON.stringify(c)) { try { await db.doc(`lessons/${q.lessonId}`).update(clone({ changedReason: c })); } catch (e) { if (!gone(e)) throw e; } }
    if (TIDY[q.type] && !q.tidied && !(await tidyTask(q))) return; // erst aufräumen (Art, Abzeichen, «audience»), dann löschen: sonst sähe pruneQueue den Eintrag nie (elfte Prüfung, A-7); gescheitert: beim nächsten Start nochmals
    await db.doc(`queue/${q.id}`).delete().catch(() => {}); // nur einmal: sonst hinge er an einer späteren Fassung oder wechselte mit einem zweiten Grund ab (Prüfer, Befund 3)
  };
  // Website und PDF: sobald der Auftrag erledigt ist (einmal, Marke tidied), Art festhalten und Prüf-Abzeichen entfernen, die die Lektion
  // selbst mitbringt – eingeschleuster Text könnte sie setzen. Spätere echte Prüfungen bleiben so unberührt (Prüfung 5.12. Nachmittag, Mittel 2, Prüfer).
  const tidyTask = async (q) => {
    const kind = TIDY[q?.type];
    if (!kind || q.status !== "done" || q.tidied || hasResult(q) || typeof q.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(q.id)) return false; // refresh «unverändert» schreibt keine Lektion
    const lid = typeof q.lessonId === "string" && q.lessonId ? q.lessonId : q.id; // research/refresh: id der Lektion (sonst die des Auftrags)
    const l = /^[A-Za-z0-9_-]{1,80}$/.test(lid) ? await one(`lessons/${lid}`).catch(() => undefined) : null;
    if (l === undefined) return false; // Lesen gescheitert: wie beim Schreibfehler später nochmals (Prüfung 6.12.2026)
    let ok = true; // gescheitertes Schreiben: nicht als aufgeräumt markieren, der nächste Abgleich versucht es nochmals (Prüfung 5.12. Abend)
    // Kindgerechte Recherche (13.12.2026): Vergisst der Task "audience", bleibt die Lektion trotzdem eine für Kinder, aber nur, wenn die vor dem Auftrag
    // gesicherte Fassung (former) eine für Kinder war; ein Feld im Auftrag allein macht keine Lektion zur Kinder-Lektion.
    const lost = l && typeof l === "object" && q.audience === "kids" && l.audience !== "kids" ? (await one(`former/${lid}`).catch(() => null))?.lesson?.audience === "kids" : false;
    if (l && typeof l === "object") { const fix = { ...(unbadged(l, kind) ?? {}), ...(lost ? { audience: "kids" } : {}) }; if (Object.keys(fix).length) await db.doc(`lessons/${lid}`).update(clone(fix)).catch(() => { ok = false; }); }
    // «Diesen Abschnitt gründlich recherchieren»: die neue Lektion hängt an der Lektion des Abschnitts (Verbindung in der Karte, Begriff = Thema des Auftrags,
    // section = Kennung des Abschnitts). Nur wenn es die Ausgangslektion noch gibt (Prüfung 9.12.2026).
    if (l && typeof q.fromLesson === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(q.fromLesson) && typeof q.topic === "string") {
      const src = await one(`lessons/${q.fromLesson}`).catch(() => undefined);
      if (src === undefined) ok = false;
      else if (src) await addEdge(q.fromLesson, lid, q.topic.slice(0, 200), typeof q.fromSection === "string" && SECTION_KEY.test(q.fromSection) ? q.fromSection : "").catch(() => { ok = false; });
    }
    if (!ok) return false;
    await db.doc(`queue/${q.id}`).update({ tidied: true }).catch(() => {});
    return true;
  };
  const pause = (ms) => new Promise((r) => { setTimeout(r, ms); }); // kurz und begrenzt (nicht unref: sonst endete ein Warten unter Node nie)
  // Sperre mit Zeitlimit (Nachprüfung 7): hängt acquire, geht es nach rund 2,5 s ohne Sperre weiter, statt alle Schreibvorgänge der Lektion aufzuhalten;
  // danach wird acquire 30 s lang nicht mehr gefragt (sonst wartete jedes weitere Schreiben wieder so lange).
  const TTL_LOCK = 1000, SURE = 0.7 * TTL_LOCK;
  let lockHungAt = -Infinity;
  let taskUnsaved = false; // switchTask: das letzte Speichern der Wahl ist hier gescheitert
  const timed = (p, ms = 2500) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej({ code: "timeout" }), ms); })]).finally(() => clearTimeout(t)); };
  const askLock = (ref) => timed(Promise.resolve().then(() => ref.acquire({ holder, ttlMs: TTL_LOCK })));
  // fn(lease): lease.valid() sagt, ob die Sperre jetzt sicher noch gilt. Solange fn läuft, wird sie alle 300 ms verlängert;
  // eine Verlängerung, die nicht klappt, zählt nicht. So läuft sie nicht mitten in einem langsamen Schreiben ab.
  async function locked(ref, fn) {
    if (typeof ref.acquire === "function") {
      for (let i = 0; i < 40; i++) {
        let lease = null;
        if (Date.now() - lockHungAt < 30000) break;
        try { lease = await askLock(ref); } catch (e) { if (e?.code === "timeout") lockHungAt = Date.now(); break; } // Fehler oder Zeitlimit: ohne Sperre weiter wie unten
        if (lease?.acquired) {
          let since = Date.now(), lost = false;
          const beat = globalThis.setInterval(() => { askLock(ref).then((r) => { if (r?.acquired && !lost) since = Date.now(); else lost = true; }, () => { lost = true; }); }, 300);
          beat.unref?.();
          try { return await fn({ held: true, valid: () => !lost && Date.now() - since < SURE }); } finally { globalThis.clearInterval(beat); }
        }
        await pause(40 + Math.random() * 80);
      }
    }
    return fn({ held: false, valid: () => false }); // ohne Sperre: Schreiben mit Nachlesen und Nachtragen (nur bestmöglich, siehe Doku)
  }
  // Aus Datenbank und Sicherung nur Text (neunte Prüfung A2, A3, C5): ein Objekt wirft sonst in String() und nähme allen Lektionen den Fortschritt.
  const visitOf = (v) => (typeof v === "string" ? v.slice(0, 40) : "");
  const termOf = (v) => (typeof v === "string" ? v.slice(0, 200) : "");
  // Aus einer Sicherung nur ein gültiges Datum bis morgen (A4): sonst bliebe die Lektion für immer «zuletzt gelernt».
  const pastVisit = (v) => { const s = visitOf(v), t = Date.parse(s); return Number.isFinite(t) && t <= now().getTime() + 86400000 ? s : ""; };
  const laterOf = (t) => String(t).replace(/\s+/g, " ").trim().slice(0, 200);
  // Ein neuer Auftrag löst gescheiterte derselben Lektion ab. made: Lektion → neuer Auftrag (der bleibt).
  const dropFailed = async (made) => { for (const q of await all("queue").catch(() => [])) if (made.has(q.lessonId) && q.id !== made.get(q.lessonId) && q.status === "error" && !q.textParts) await db.doc(`queue/${q.id}`).delete().catch(() => {}); };
  const readDoc = async (ref) => { const s = await ref.get(); return s.exists ? s.data() : null; };
  // make: die Felder oder eine Funktion, die sie aus dem frisch gelesenen Stand bildet (null: nichts zu schreiben).
  // add: ein Schritt, der danach in «seen» stehen muss (markSeen); nach dem Schreiben wird nachgelesen und die Vereinigung nachgetragen.
  // Kennung der Fassung, an der dieses Fenster lernt (neunte Prüfung, A1): steht im Fortschritt («ver»), damit ein anderes Gerät erkennt,
  // ob er schon zur neuen Fassung gehört. Die Kennung liefert der Abgleich (trackVersions); ohne sie wird keine geschrieben.
  let versionOf = null;
  const verOf = (lessonId) => { let v; try { v = versionOf?.(lessonId); } catch { v = undefined; } return typeof v === "string" && v ? { ver: v.slice(0, 120) } : {}; };
  async function writeProgress(lessonId, make, { add } = {}) {
    const ref = db.doc(`progress/${lessonId}`);
    return locked(ref, async (lease) => {
      let cur = await readDoc(ref);
      // Gilt die Sperre nicht mehr sicher (Lesen dauerte zu lange, Verlängerung abgelehnt): unmittelbar vor dem Schreiben frisch lesen, Weg ohne Sperre
      const safe = lease.valid();
      if (lease.held && !safe) cur = await readDoc(ref);
      const fields = typeof make === "function" ? make(cur) : make;
      if (!fields) return;
      const data = clone({ lessonId, ...fields });
      if (cur) { try { await ref.update(data); } catch (e) { if (!gone(e) || (await readDoc(ref))) throw e; await ref.set(data); } } // inzwischen gelöscht: neu anlegen
      else await ref.set(data); // Anlegen: ohne Ersatzwerte, nur die eigenen Felder
      if (safe && lease.valid() && add === undefined) return;
      // Nachlesen und fehlende eigene Felder nachtragen (ein gleichzeitiges Schreiben eines anderen Fensters hat sie vielleicht ersetzt);
      // mit sicherer Sperre nur den eigenen Schritt in «seen»
      const after = await readDoc(ref);
      if (!after) { await ref.set(data); return; }
      const sure = safe && lease.valid();
      const missing = {};
      for (const [k, v] of Object.entries(data)) {
        if (k === "seen" && add !== undefined) { const has = Array.isArray(after.seen) ? after.seen : []; if (!has.includes(add)) missing.seen = [...new Set([...has, ...v])].sort((a, b) => a - b); }
        else if (!sure && JSON.stringify(after[k]) !== JSON.stringify(CARD_FIELDS.includes(k) && after[k] ? { ...after[k], ...v } : v)) missing[k] = v; // Karteikarten und Lernstand «Kind» gleich: Stände anderer Karten sind kein Unterschied
      }
      if (Object.keys(missing).length) await ref.update(missing);
    });
  }
  const writeExtras = (lessonId, x) => (isEmpty(x) ? db.doc(`extras/${lessonId}`).delete() : db.doc(`extras/${lessonId}`).set({ lessonId, ...x }));
  // Weicht der gespeicherte Stand von «mine» ab, die Änderung einmal auf ihn anwenden. Ist sie schon enthalten (duplicate_card), bleibt er.
  // loud: andere Fehler gehen an den Aufrufer (seine Änderung ist dann nicht gespeichert); in der verzögerten Prüfung gibt es keinen Aufrufer mehr.
  async function reconcileExtras(lessonId, change, mine, loud) {
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const after = cleanExtras(await one(`extras/${lessonId}`));
    if (same(after, mine)) return mine;
    let again;
    try { again = cleanExtras(change(after)); } catch (e) { if (e?.code === "duplicate_card" || !loud) return after; throw e; }
    if (!same(again, after)) await writeExtras(lessonId, again);
    return again;
  }
  // Abschnitts-Auftrag: nur «research» ohne lessonId, Kennungen gültig, Ausgangslektion vorhanden und weder für Kinder noch aus eigener Unterlage oder Website.
  // Gilt beim Anlegen und beim Freigeben («Nochmals versuchen», auch nach dem Einlesen einer Sicherung; Nachprüfung 9.12.2026).
  async function sectionGate(item) {
    if (item?.fromLesson === undefined && item?.fromSection === undefined) return;
    if (item.type !== "research" || item.lessonId !== undefined || typeof item.fromLesson !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(item.fromLesson) || typeof item.fromSection !== "string" || !SECTION_KEY.test(item.fromSection)) throw { code: "bad_section", message: BAD_SECTION };
    const src = await one(`lessons/${item.fromLesson}`);
    if (!src) throw { code: "bad_section", message: BAD_SECTION };
    if (src.audience === "kids") throw { code: "kids_research", message: KIDS_RESEARCH };
    if (src.sourceType === "document" || src.sourceType === "website") throw { code: "own_source", message: OWN_SOURCE };
  }
  async function addEdge(from, to, term, section = "") {
    if (!from || from === to) return;
    const ref = db.doc(`edges/${from}_${to}`);
    if (!(await ref.get()).exists) await ref.set({ from, to, term, ...(section ? { section } : {}) });
  }

  return {
    ready,
    listLessons: () => all("lessons"),
    async getLesson(id) { const l = await one(`lessons/${id}`); return l ? { ...l, id } : null; },
    saveLesson,
    findByTitle,
    async linkTerm(fromId, term, createLesson, known = null) {
      if (!ready) NO_DB();
      const key = normalizeTitle(term);
      let p = pending.get(key);
      if (!p) {
        p = (async () => {
          const existing = await findByTitle(term, known);
          if (existing) return { id: existing, created: false };
          const lesson = await createLesson();
          return { id: await saveLesson(lesson), created: true };
        })();
        pending.set(key, p);
        p.then(() => pending.delete(key), () => pending.delete(key));
      }
      const result = await p;
      await addEdge(fromId, result.id, String(term).trim());
      return result;
    },
    // Löscht die Lektion mit allem, was nur zu ihr gehört. Andere Lektionen bleiben unberührt.
    // Zuerst die Lektion selbst (Prüfung 16): scheitert das, ist nichts weg – vorher waren Notizen, eigene Karten und Fortschritt schon gelöscht.
    // Das Aufräumen danach ist bestmöglich; was liegen bleibt, gehört zu keiner Lektion mehr und wird übergangen.
    // known: [Kanten, Warteschlange] aus deleteContext() – das Sammel-Löschen liest beides einmal statt je Lektion (Prüfung 5, L2); was gelöscht ist, fällt aus known.
    async deleteLesson(id, known = null) {
      if (!ready) NO_DB();
      const [edges, queue] = Array.isArray(known) ? known : await Promise.all([all("edges"), all("queue")]);
      // Aufträge der Lektion: mit lessonId, oder (Website, PDF, neues Thema) mit der Kennung der Lektion selbst (Prüfung 5, F2)
      const own = (q) => (typeof q.lessonId === "string" && q.lessonId ? q.lessonId : q.id) === id || (q.fromLesson === id && q.status !== "done") /* Abschnitts-Aufträge dieser Lektion: sonst entstünde eine Unterlektion ohne Ausgang */, touches = (e) => e.from === id || e.to === id;
      const jobs = queue.filter(own);
      // Wartende Aufträge vorher (Nachprüfung 16): sonst verbrauchte der Task für eine gelöschte Lektion einen ganzen Lauf. Scheitert das, ist nichts gelöscht.
      for (const q of jobs) await db.doc(`queue/${q.id}`).delete();
      if (Array.isArray(known)) known[1] = queue.filter((q) => !own(q));
      await db.doc(`lessons/${id}`).delete();
      if (Array.isArray(known)) known[0] = edges.filter((e) => !touches(e)); // jede Verbindung nur einmal löschen, auch wenn beide Enden gehen
      const tidy = async (path) => { try { await db.doc(path).delete(); } catch { /* bleibt liegen, gehört zu keiner Lektion */ } };
      // Aufräumen gleichzeitig (Prüfung 5, L2). Text der Aufträge begrenzt wie in removeQueue.
      await Promise.all([...jobs.flatMap((q) => Array.from({ length: Number.isInteger(q.textParts) && q.textParts > 0 ? Math.min(60, q.textParts) : 0 }, (_, i) => tidy(`queueText/${q.id}_${i}`))),
        ...edges.filter(touches).map((e) => tidy(`edges/${e.id}`)), tidy(`map/${id}`), tidy(`progress/${id}`), tidy(`extras/${id}`), tidy(`former/${id}`)]);
    },
    // Frühere Fassung vor «Ganze Lektion gründlich recherchieren» (eigene Abschnitte bleiben): eine je Lektion, so wie gespeichert.
    async saveFormer(id) {
      if (!ready) NO_DB();
      if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw { code: "gone", message: FORMER_GONE };
      const l = await one(`lessons/${id}`);
      if (!l) throw { code: "gone", message: FORMER_GONE };
      await db.doc(`former/${id}`).set(clone({ lessonId: id, savedAt: now().toISOString(), lesson: l }));
    },
    async getFormer(id) {
      if (!ready || typeof id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
      const f = await one(`former/${id}`);
      return f && f.lesson && typeof f.lesson === "object" && !Array.isArray(f.lesson) ? f : null;
    },
    async dropFormer(id) { if (ready && typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id)) await db.doc(`former/${id}`).delete(); },
    deleteContext: () => (ready ? Promise.all([all("edges"), all("queue")]) : Promise.resolve(null)),
    pauseWatch, resumeWatch,
    // fresh: true liest sicher neu (vor Schritten, die auf dem Stand aufbauen und ihn überschreiben)
    listEdges: ({ fresh = false } = {}) => { if (fresh) memo.delete("edges"); return remembered("edges", async () => (await all("edges")).map((e) => (typeof e?.term === "string" && e.term.length <= 200 ? e : { ...e, term: termOf(e?.term) }))); }, // Begriff immer Text, höchstens 200 Zeichen (neunte Prüfung, C5)
    async savePosition(id, pos) { if (!ready) NO_DB(); await db.doc(`map/${id}`).set({ x: Math.round(pos.x), y: Math.round(pos.y) }); },
    async deletePosition(id) { if (ready) await db.doc(`map/${id}`).delete(); },
    // Sicherung: alles, was die App selbst speichert. Bilder hängt die Ansicht an (siehe backup.js), weil sie nicht in der Datenbank liegen.
    async exportAll() {
      if (!ready) NO_DB();
      const [lessons, edges, map, progress, extras, queueAll, texts] = await Promise.all(["lessons", "edges", "map", "progress", "extras", "queue", "queueText"].map(all));
      // Erledigte Prüfaufträge, deren Ergebnis noch nicht in der Lektion steht (applyChecks), gehen mit: sonst wäre die Prüfung verloren
      const queue = queueAll.filter((q) => q.status !== "done" || (hasResult(q) && q.result && typeof q.result === "object"));
      const open = new Set(queue.map((q) => q.id));
      return { app: "wandtafel-lernstudio", version: 2, exportedAt: now().toISOString(), lessons, edges, map, progress, extras, queue,
        queueText: texts.filter((t) => open.has(t.queueId)).map((t) => ({ queueId: t.queueId, part: t.part, text: t.text })),
        tips: await this.getTips(), settings: withoutLock((await one("settings/main")) ?? null), later: await this.getLater(),
        routes: await this.getRoutes(), goal: await this.getGoal(),
        reports: (await this.getReports()).filter((r) => r.state !== "withdrawn").map((r) => ({ ...r, note: "" })) }; // ohne den freien Text
    },
    async importAll(dump, { onLesson = () => {} } = {}) {
      if (!ready) NO_DB();
      if (!dump || dump.app !== "wandtafel-lernstudio" || !Array.isArray(dump.lessons)) throw { code: "bad_backup", message: "Das ist keine Sicherung dieser App." };
      // Obergrenzen (Sicherheit, Prüfung 7): eine riesige Datei soll die App nicht minutenlang blockieren; geprüft, bevor etwas geschrieben wird
      const count = (v) => (Array.isArray(v) ? v.length : 0);
      if (dump.lessons.length > 2000 || count(dump.edges) > 10000 || count(dump.extras) > 2000) {
        throw { code: "bad_backup", message: "Die Sicherung ist zu gross: höchstens 2000 Lektionen, 10000 Verbindungen und 2000 Einträge mit Notizen und eigenen Karten." };
      }
      const okId = (v) => typeof v === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(v) && !["__proto__", "constructor", "prototype"].includes(v);
      let ownProfile = profileOf({ ...DEFAULT_SETTINGS, ...((await one("settings/main")) ?? {}) }, {}); // {}: immer das Profil der Erwachsenen, auch im Kinder-Modus (Recherche ist nie für Kinder; zehnte Prüfung, Nachbefund 4) // vor dem Einlesen der Einstellungen: das eigene Profil
      const ids = new Set(), stepsOf = new Map(); // stepsOf: Zahl der Schritte je Lektion (begrenzt «seen», Prüfung 5.12. Nachmittag)
      // Geschrieben wird in Gruppen von 8 gleichzeitig (Prüfung 5, L3); die Sammlungen kommen nacheinander wie bisher.
      // Kommt eine Kennung in der Datei mehrfach vor, gilt wie beim Schreiben nacheinander der letzte brauchbare Eintrag.
      let skipped = 0, written = 0;
      const fresh = new Map();
      // Zwölfte Prüfung (A-3): nach je 5 geprüften Lektionen kommt der Browser zum Zug (Anzeige, Eingaben);
      // eine präparierte Datei friert das Fenster nicht ein.
      // Im verborgenen Fenster ohne Pause: dort drosselt der Browser Timer auf rund einen je Sekunde, und niemand wartet auf die Anzeige (N-8).
      const breathe = () => (globalThis.document?.hidden ? null : new Promise((done) => setTimeout(done, 0)));
      let seenLessons = 0;
      for (const raw of dump.lessons) {
        if (++seenLessons % 5 === 0) await breathe();
        if (!raw || typeof raw !== "object" || !okId(raw.id)) { skipped++; continue; }
        const { lesson: read, problems } = withoutOwnBlock(() => validateLesson(raw)), lesson = withoutChecks(read); // W10; ohne die eigene Sperrliste: sie gilt beim Anzeigen und bleibt umkehrbar, stuft aber nichts dauerhaft herab (Prüfung 7)
        if (newRule(lesson)) lesson.crossHold = true; // die Gegenprüfung wartet auf «Jetzt prüfen» (dreizehnte Prüfung, A-1)
        // Eine unbrauchbare Lektion ersetzt die eigene nicht durch den Platzhalter «konnte nicht dargestellt werden» (Prüfung 12).
        if (problems.includes("Keine Schritte") || problems.includes("Lektion unbrauchbar")) { skipped++; continue; }
        // Aufbewahrter Wortlaut vor dem Übersetzen (PR 164) bleibt beim Einlesen erhalten, bereinigt und begrenzt (Prüfung 5)
        const o = raw.original, texts = Array.isArray(o?.texts) && o.texts.length <= 2000 && o.texts.every((t) => typeof t === "string" && t.length <= 20000) ? o.texts : null;
        fresh.set(raw.id, texts && ["de", "en"].includes(o.language) ? { ...lesson, original: { language: o.language, texts: [...texts], ...(typeof o.of === "string" && o.of.length <= 40 ? { of: o.of } : {}) } } : lesson);
      }
      await grouped([...fresh], async ([id, lesson]) => {
        // editedAt neu: ein anderes Fenster wertet das Einlesen als Bearbeitung (keine neue Fassung) und setzt den eingelesenen Fortschritt nicht zurück
        await saveLesson({ ...lesson, id, editedAt: `${now().toISOString()}~${newId().slice(0, 8)}` });
        ids.add(id); stepsOf.set(id, lesson.steps.length);
        await db.doc(`former/${id}`).delete().catch(() => {}); // eine gesicherte frühere Fassung gehört zur ersetzten Lektion, nicht zur eingelesenen
        await this.dropCrossCheck(id).catch(() => {}); // ebenso ein Eintrag der Gegenprüfung
        try { onLesson(++written, fresh.size); } catch { /* nur Anzeige */ } // so viele Lektionen sind schon ersetzt (Meldung nach einem Abbruch, F4)
      });
      const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
      const links = new Map();
      for (const e of list(dump.edges)) if (ids.has(e.from) && ids.has(e.to) && e.from !== e.to) links.set(`${e.from}_${e.to}`, { from: e.from, to: e.to, term: termOf(e.term), ...(typeof e.section === "string" && SECTION_KEY.test(e.section) ? { section: e.section } : {}) });
      await grouped([...links], ([key, e]) => db.doc(`edges/${key}`).set(e));
      // Je ID nur einmal und höchstens 2000 (Nachprüfung 7): eine Datei mit Tausenden Wiederholungen schreibt nicht tausendfach
      const once = (arr, key) => { const seen = new Set(); return arr.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 2000); };
      await grouped(once(list(dump.map), (m) => m.id).filter((m) => ids.has(m.id) && Number.isFinite(m.x) && Number.isFinite(m.y)), (m) => db.doc(`map/${m.id}`).set({ x: Math.max(-20000, Math.min(20000, Math.round(m.x))), y: Math.max(-20000, Math.min(20000, Math.round(m.y))) }));
      const withProgress = new Set();
      await grouped(once(list(dump.progress), (pr) => (okId(pr.lessonId) ? pr.lessonId : pr.id)), async (pr) => {
        const id = okId(pr.lessonId) ? pr.lessonId : pr.id;
        // seen kann fehlen (Fortschritt, der nur aus Kartenständen besteht, Prüfung 6)
        // Ohne Kartenstand in der Datei bleibt der eigene (Prüfung 12: eine ältere Sicherung löschte sonst alle Wiederholungstermine).
        if (ids.has(id) && (Array.isArray(pr.seen) || hasCards(pr))) { const old = await one(`progress/${id}`), cards = { ...kidsCleared(pr), ...kidsCleared(old), ...keep(old), ...keep(pr) }; // Lösch-Merker (leeres kidsCards) auch aus der Datei: «gelöscht» bleibt auch in einer frischen Datenbank gelöscht (Nachprüfung der Sperre)
          // Datei von vor dem getrennten Lernstand (kein kidsCards im Eintrag, kein kidsMoved): Picos Stand steht dort noch in cards. Für Lektionen für Kinder
          // ohne eigenen Kinder-Stand hier wird er nach kidsCards kopiert, wie bei der einmaligen Übernahme (Prüfung der Sperre, 9.12.2026).
          // Datei von nach der Übernahme (kidsMoved: true) ohne Kinder-Stand im Eintrag: dort gab es keinen oder er wurde gelöscht. Der leere Merker hält fest,
          // dass hier nichts aus den Karteikarten der Erwachsenen übernommen wird. Datei mit gemeinsamem Lernstand (kidsOwn: false): keine Kopie, das regelt die Übernahme beim Umschalten.
          const kidOpen = fresh.get(id)?.audience === "kids" && pr.kidsCards === undefined && old?.kidsCards === undefined;
          if (kidOpen && dump.settings?.kidsMoved === true) cards.kidsCards = {};
          else if (kidOpen && dump.settings?.kidsOwn !== false && Object.keys(cleanCards(pr.cards)).length) cards.kidsCards = cleanCards(pr.cards);
          // je Feld (Karteikarten, Lernstand «Kind»): ohne Stand in der Datei bleibt der eigene
          await db.doc(`progress/${id}`).set({ lessonId: id, seen: [...new Set((Array.isArray(pr.seen) ? pr.seen : []).filter((i) => Number.isInteger(i) && i >= 0 && i < stepsOf.get(id)))].sort((a, b) => a - b), lastVisit: pastVisit(pr.lastVisit), ...(typeof pr.ver === "string" && pr.ver ? { ver: pr.ver.slice(0, 120) } : {}), ...cards }); withProgress.add(id); }
      });
      // Lektion aus der Datei ohne Fortschritt: die gesehenen Schritte gehörten zur alten Fassung und beginnen neu, der Kartenstand bleibt (Prüfung 7)
      await grouped([...ids].filter((id) => !withProgress.has(id)), async (id) => {
        const old = await one(`progress/${id}`);
        if (!old) return;
        if (hasCards(old) || old.kidsCards !== undefined) await db.doc(`progress/${id}`).set({ lessonId: id, seen: [], lastVisit: "", ...kidsCleared(old), ...keep(old) });
        else await db.doc(`progress/${id}`).delete();
      });
      // Einstellungen: nur bekannte Felder mit passendem Typ; die Task-ID gehört zur Installation und bleibt die eigene.
      if (dump.settings && typeof dump.settings === "object" && !Array.isArray(dump.settings)) {
        const mine = (await one("settings/main")) ?? {};
        const next = { ...DEFAULT_SETTINGS, ...mine };
        for (const key of Object.keys(DEFAULT_SETTINGS)) {
          if (["queueTask", "taskAuto", "taskAutoLeft", "lastBackup", "backupSnooze", "kidsDay" /* der Tageszähler von heute bleibt (zehnte Prüfung) */, "kidsMoved" /* ob hier schon übernommen wurde, weiss nur diese Datenbank */, ...LOCK_FIELDS /* die Eltern-Sperre gehört zum Gerät: eine Datei setzt keine PIN und hebt keine auf */].includes(key) || (lockSet(mine) && ["kidsOn", "kidsAge", "purpose", "kidsOwn", "kidsAllLessons"].includes(key)) /* gilt hier eine Sperre, schaltet eine Datei sie nicht still aus (Kinder-Modus aus, 12–18, anderer Modus) */ || !Object.hasOwn(dump.settings, key)) continue;
          const v = dump.settings[key], d = DEFAULT_SETTINGS[key];
          if (!(["calm", "tutor", "autoPlay"].includes(key) ? (v === null || typeof v === "boolean") : typeof v === typeof d)) continue;
          // Sicherheit (Prüfung 5): nur erlaubte Werte; Freitexte gekürzt (sie fliessen in jeden Auftrag an Claude)
          if (ALLOWED[key] && !ALLOWED[key].includes(v)) continue;
          if (key === "rate" && !(v >= 0.5 && v <= 2)) continue;
          if (key === "profileQuiz") { const q = readAnswers(v); next[key] = q ? JSON.stringify(q) : ""; continue; } // Antworten des Fragebogens nur in bekannter Form
          if (key === "keepLang") { if (!Array.isArray(v)) continue; next[key] = [...new Set([...(Array.isArray(next.keepLang) ? next.keepLang : []), ...v].filter((x) => typeof x === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(x)))].slice(-500); continue; } // «Deutsch behalten» je Lektion (6.12.2026)
          if (key === "kidsLikes") { next[key] = cleanLikes(v); continue; }
          if (key === "blockHosts") { next[key] = parseHosts(`${mine.blockHosts ?? ""}\n${v}`).join("\n"); holdBlocks(parseHosts(v).filter((h) => !parseHosts(mine.blockHosts).includes(h))); /* neue Sperren aus der Datei gelten erst nach «Übernehmen» in den Einstellungen (Prüfung 7) */ continue; } // «Nie verwenden» wird vereinigt: eine Datei hebt keine eigene Sperre auf
          if (key === "trustHosts") { if (!parseHosts(mine.trustHosts).length) next[key] = parseHosts(v).join("\n"); continue; } // «Immer vertrauen» kommt nur aus der Datei, wenn hier noch nichts steht: eine fremde Datei macht keine Seite glaubwürdig (Sicherheitsprüfung 12.2026) // eigene Quellenlisten: nur gültige Hostnamen (sie fliessen in jeden Recherche-Auftrag)
          next[key] = typeof v === "string" && LIMIT[key] ? v.slice(0, LIMIT[key]) : v;
        }
        await db.doc("settings/main").set(clone(next));
        setOwnLists(next);
        ownProfile = profileOf(next, {}); // eingelesene Aufträge tragen das Profil, das jetzt gilt (Prüfung 5.12. Abend)
      }
      // Merkliste: die eingelesenen Themen kommen zu den bestehenden dazu
      if (Array.isArray(dump.routes)) { const mine = await this.getRoutes(), have = new Set(mine.map((r) => r.ids.join())); await this.saveRoutes([...mine, ...cleanRoutes(dump.routes).filter((r) => !have.has(r.ids.join()))]); }
      // Prüfungsziel: die neuere Fassung gilt (Datei oder eigenes), ein unbrauchbares aus der Datei ändert nichts
      if (dump.goal && typeof dump.goal === "object") try { const raw = await one("settings/goal"), mine = cleanGoal(raw?.goal), next = newerGoal(mine, dump.goal, { deletedAt: raw?.goal === null ? raw.updatedAt : "", now: now() }); if (next && next !== mine && JSON.stringify(next) !== JSON.stringify(mine)) { const t = Date.parse(next.updatedAt), keep = { ...next, updatedAt: new Date(Math.min(Number.isFinite(t) ? t : 0, now().getTime())).toISOString() }; await db.doc("settings/goal").set({ goal: keep }); goalNow = keep; memo.delete("progress"); } } catch { /* ein Ziel, das sich nicht lesen oder speichern lässt, hält den Rest der Sicherung nicht auf (elfte Prüfung, A-4) */ } // Zeit in der Zukunft: auf jetzt begrenzt
      if (Array.isArray(dump.later)) await this.saveLater([...(await this.getLater()), ...dump.later.filter((t) => typeof t === "string").map((t) => t.slice(0, 200))]);
      // Notizen, eigene Karten und Auswahlfragen: nur zu Lektionen aus der Datei
      const notes = new Map(); // je Lektion nacheinander (mehrere Einträge bauen aufeinander auf), die Lektionen in Gruppen
      for (const x of list(dump.extras)) if (ids.has(x.id)) notes.set(x.id, [...(notes.get(x.id) ?? []), x]);
      await grouped([...notes], async ([id, items]) => {
        for (const x of items) {
          const next = mergeExtras(await one(`extras/${id}`), x); // Vorhandenes bleibt, die Datei ergänzt
          if (!isEmpty(next)) await db.doc(`extras/${id}`).set({ lessonId: id, ...next });
        }
      });
      // Warteschlange: was beim Sichern offen war, ist wieder offen. Ein neues Thema, dessen Lektion es schon gibt, wurde inzwischen erledigt.
      const have = new Set((await all("lessons")).map((l) => l.id));
      const localQueue = new Set((await all("queue")).map((q) => q.id)); // ein bestehender lokaler Eintrag gleicher ID bleibt, wie er ist (Nachprüfung 7)
      const texts = list(dump.queueText).filter((t) => okId(t.queueId) && Number.isInteger(t.part) && t.part >= 0 && typeof t.text === "string");
      let queued = 0, queueDropped = 0; // höchstens 50 Aufträge; gezählt wird nach dem Aussortieren, und was darüber liegt, nennt die Meldung (Prüfung 8, a-4)
      for (const q of list(dump.queue).slice(0, 5000)) {
        if (!q || typeof q !== "object") continue;
        // Erledigt zählt nur ein Prüfauftrag mit Ergebnis, das noch in die Lektion muss (applyChecks prüft es wie jedes andere)
        const checked = hasResult(q) && q.result && typeof q.result === "object" && !Array.isArray(q.result) && JSON.stringify(q.result).length <= 100000;
        if (!okId(q.id) || !["research", "refresh", "check", "verify", "url", "pdf"].includes(q.type) || (q.status === "done" && !checked)) continue;
        if (["refresh", ...CHECKS].includes(q.type) && typeof q.lessonId !== "string") continue;
        if (q.type === "url" && !/^https:\/\/\S+$/.test(typeof q.url === "string" ? q.url : "")) continue;
        if (q.lessonId !== undefined ? !ids.has(q.lessonId) : have.has(q.id)) continue;
        if (localQueue.has(q.id)) continue;
        if (ownBlocked(q, fresh.get(q.lessonId))) continue; // Website oder eigene Unterlage würde durch Web-Recherche ersetzt (elfte Prüfung, A-5)
        // Abschnitts-Auftrag: nur mit bekannter Ausgangslektion und gültiger Kennung, sonst verwerfen (Prüfung 9.12.2026)
        const sec = q.fromLesson !== undefined || q.fromSection !== undefined;
        if (sec && !(q.type === "research" && q.lessonId === undefined && okId(q.fromLesson) && ids.has(q.fromLesson) && typeof q.fromSection === "string" && SECTION_KEY.test(q.fromSection))) continue;
        // Text gehört nur zu einem PDF-Eintrag, lückenlos und begrenzt
        const parts = q.type === "pdf" ? texts.filter((t) => t.queueId === q.id).sort((a, b) => a.part - b.part) : [];
        if (q.type === "pdf" && (!parts.length || parts.length > 60 || parts.some((t, i) => t.part !== i))) continue;
        if (queued >= 50) { queueDropped++; continue; }
        for (const t of parts) await db.doc(`queueText/${q.id}_${t.part}`).set({ queueId: q.id, part: t.part, text: t.text.slice(0, TEXT_PART) });
        // Sicherheit (Prüfung 5): Aufträge aus einer Datei laufen nicht von selbst; «Nochmals versuchen» gibt sie frei.
        const item = { id: q.id, type: q.type, status: "error", createdAt: Number.isFinite(Date.parse(q.createdAt)) ? new Date(q.createdAt).toISOString() : now().toISOString() };
        for (const k of ["topic", "url", "lessonId", "error"]) if (typeof q[k] === "string" && (k !== "url" || /^https:\/\//.test(q[k]))) item[k] = q[k].slice(0, k === "topic" ? 200 : 2000);
        // Sicherheit (Prüfung 6): Länge, Sprache und Version nur mit erlaubten Werten; das Profil ist das eigene (es fliesst in den Auftrag an Claude)
        if (sec) { item.fromLesson = q.fromLesson; item.fromSection = q.fromSection; } // Frage und schnelle Antwort kommen nie aus einer Datei: «Nochmals versuchen» recherchiert dann nur nach Thema (Prüfung 10.12.2026)
        if (QUEUE_ALLOWED.length.includes(q.length)) item.length = q.length;
        if (QUEUE_ALLOWED.language.includes(q.language)) item.language = q.language;
        if (QUEUE_ALLOWED.mode.includes(q.mode)) item.mode = q.mode;
        item.profile = ownProfile;
        Object.assign(item, withLists({ type: item.type, topic: item.topic })); // die eigenen Quellenlisten, nie die aus der Datei; "contested" nur aus dem Thema
        if (q.type === "verify") item.terms = cleanTerms(q.terms); // nur gültige Begriffe gehen ins Web
        if (q.type === "refresh" && q.ifChanged === true) item.ifChanged = true; // Änderungsprüfung vor dem Neuschreiben
        item.error = "Aus einer Sicherung eingelesen. Prüfe Thema und Adresse, dann «Nochmals versuchen».";
        if (parts.length) item.textParts = parts.length;
        if (checked) { item.status = "done"; item.result = clone(q.result); delete item.error; }
        await db.doc(`queue/${q.id}`).set(clone(item)); // clone: kein Feld mit dem Wert undefined (topic bei Website und PDF; elfte Prüfung, A-10)
        queued++;
      }
      // Fehlerprotokoll: nur, was hier fehlt; der eigene Eintrag gilt
      const logged = cleanReports(dump.reports).filter((r) => ids.has(r.lessonId))
        .map((r) => ({ ...r, note: "", spread: true })); // spread: löst hier keine Mitprüfung aus
      if (logged.length) await this.changeReports((mine) => { const have = new Set(mine.map((r) => `${r.lessonId}|${r.at}`));
        return [...logged.filter((r) => !have.has(`${r.lessonId}|${r.at}`)), ...mine]; });
      // Tipps: nur, wenn hier noch keine stehen
      if (Array.isArray(dump.tips) && !(await this.getTips()).length && cleanTips(dump.tips, 6).length) await this.saveTips(dump.tips);
      const held = [...ids].filter((id) => fresh.get(id)?.crossHold).length;
      return { lessons: ids.size, skipped, queue: queued, ...(held ? { held } : {}), ...(queueDropped ? { queueDropped } : {}) };
    },
    listPositions({ fresh = false } = {}) { if (fresh) memo.delete("map"); return remembered("map", async () => Object.fromEntries((await all("map")).map((p) => [p.id, { x: p.x, y: p.y }]))); },
    // Fortschritt aller Lektionen auf einmal (für Wandtafel und Liste)
    listProgress({ fresh = false } = {}) {
      if (!ready) return Promise.resolve({});
      if (fresh) memo.delete("progress");
      // Prüfungsziel: mit dem Fortschritt frisch gelesen; Karten seiner Lektionen sind spätestens zu Beginn von «Nur abrufen» wieder dran (goal.js cappedCards)
      return remembered("progress", async () => { const [list, g] = await Promise.all([all("progress"), one("settings/goal").catch(() => null)]); goalNow = cleanGoal(g?.goal);
        return Object.fromEntries(list.map((p) => { const id = p.lessonId ?? p.id; return [id, { seen: Array.isArray(p.seen) ? p.seen : [], lastVisit: visitOf(p.lastVisit), cards: cappedCards(goalNow, id, cleanCards(p.cards), now()), kidsCards: cleanCards(p.kidsCards) }]; })); });
    },

    async getProgress(lessonId) {
      const p = await one(`progress/${lessonId}`);
      return { lessonId, seen: Array.isArray(p?.seen) ? p.seen : [], lastVisit: visitOf(p?.lastVisit) };
    },
    // Alle Schreibvorgänge am Fortschritt einer Lektion laufen nacheinander: sonst überschreibt der zweite, was der erste gelesen hat.
    markSeen(lessonId, stepIndex) { return inTurn(lessonId, () => this.markSeenNow(lessonId, stepIndex)); },
    setSeen(lessonId, seen) { return inTurn(lessonId, () => this.setSeenNow(lessonId, seen)); },
    rateCard(lessonId, key, known, opt) { return inTurn(lessonId, () => this.rateCardNow(lessonId, key, known, opt)); }, // opt.kid: in den Lernstand «Kind» (Pico)
    // Neue Fassung einer Lektion: die gesehenen Schritte beginnen neu, der Kartenstand bleibt (er hängt am Kartentext).
    // version (Abgleich, neunte Prüfung A1): Kennung der neuen Fassung. Trägt der gespeicherte Fortschritt schon diese Kennung (ein anderes Gerät
    // hat an der neuen Fassung gelernt), bleibt er. Ohne Kennung im Fortschritt (alte Dokumente, Task) oder ohne version (wer die neue Fassung schreibt) wird zurückgesetzt.
    trackVersions(fn) { versionOf = typeof fn === "function" ? fn : null; },
    resetProgress(lessonId, { version } = {}) {
      return inTurn(lessonId, async () => {
        if (!ready) return;
        const ref = db.doc(`progress/${lessonId}`);
        // unter der Sperre: der Kartenstand bleibt, auch einer, den ein anderes Fenster eben geschrieben hat
        // Liefert, ob es gesehene Schritte gab (dann muss die Wandtafel neu zeichnen).
        let had = false, skipped = false;
        await locked(ref, async () => { const cur = await readDoc(ref);
          if (typeof version === "string" && version && cur?.ver === version.slice(0, 120)) { skipped = true; return; }
          had = Array.isArray(cur?.seen) ? cur.seen.length > 0 : !!cur?.seen && Object.keys(cur.seen).length > 0; if (hasCards(cur) || (cur && cur.kidsCards !== undefined)) await ref.update({ seen: [], lastVisit: "", ver: "" }); else await ref.delete(); }); // auch der leere Merker «Lernstand des Kindes gelöscht» bleibt (wie importAll; elfte Prüfung, A-6)
        // Neue Fassung: die Übungsergebnisse der Kacheln gehörten zur alten (neunte Prüfung, A6); sie zeigen wieder «neu».
        // Ebenso der Vorwissens-Check (Schrittnummern der alten Fassung): er fällt weg und läuft für die neue wieder; Einträge im Fehlerheft
        // bleiben, zeigen aber auf keinen Schritt mehr (Prüfung 12, B-1). Merkhilfen und Fassungen hängen an der Karte und bleiben.
        if (skipped) return had;
        const x0 = cleanExtras(await one(`extras/${lessonId}`)), stepped = (e) => e.step >= 0;
        // Die Karten des alten Checks bleiben vermerkt (old): sie wurden nie abgerufen und zählen weiter nicht als «wiederholt» (N-3).
        const kept = (p) => (p?.cards?.length ? { prior: { at: p.at, known: [], cards: p.cards, old: true } } : {});
        const fresh4 = ({ prior, ...l4 }) => ({ ...l4, ...kept(prior), errors: (l4.errors ?? []).map((e) => ({ ...e, step: -1 })) });
        if (x0.tiles || (x0.learn4?.prior && !x0.learn4.prior.old) || x0.learn4?.errors?.some(stepped))
          await this.changeExtras(lessonId, ({ tiles, ...rest }) => (rest.learn4 ? { ...rest, learn4: fresh4(rest.learn4) } : rest)).catch(() => {});
        return had;
      });
    },
    // Die Anleitung «In der Praxis» kommt in die Fassung, die jetzt gespeichert ist – nicht in die, die beim Öffnen galt.
    // Eigene Änderung an den Schritten speichern (Abzweigung, Markierung, Bildschritt). Was ein anderes Fenster oder der Task
    // inzwischen daneben geschrieben hat (Anleitung, «Aktuelle Probleme», Quellen), kommt aus dem frisch gelesenen Stand (Prüfung 13).
    // same(fresh): stammt der gespeicherte Stand noch von der Fassung, auf der die Änderung beruht? Sonst nichts schreiben (Prüfung 15:
    // eine Änderung aus einem anderen Fenster ginge verloren, eine dort gelöschte Lektion entstünde wieder).
    // outdated(list): rechnet die Schrittnummern der veralteten Stellen auf die neue Schrittfolge um (Abzweigung, Bildschritt).
    // supports(list): dasselbe für die Schritte, die eine Quelle belegt ("supports", 4.12.2026).
    // claims(k): neue Nummer des Schritts k (oder null). Die Aussagen und ihr Urteil kommen aus dem gespeicherten Stand (dreizehnte Prüfung, B-1):
    // Die Gegenprüfung ist keine neue Fassung, ein Fenster mit altem Stand löschte sonst ihr Ergebnis. Nur, wenn es dieselben Aussagen sind.
    async saveEdit(lesson, { same = null, outdated = (list) => list, supports = (list) => list, noClaim = (list) => list,
      claims = (k) => k } = {}) {
      if (!ready) NO_DB();
      const fresh = await one(`lessons/${lesson.id}`), side = {};
      if (!fresh) throw { code: "gone", message: "Die Lektion wurde inzwischen gelöscht." };
      if (same && !same(fresh)) throw { code: "replaced", message: "Die Lektion wurde inzwischen geändert. Öffne sie neu und versuch es nochmals." };
      for (const k of ["issues", "practice", "sources", "checkedAt", "verifiedAt", "verifyTerms", "confirmedAt", "changedReason", "excluded", "watch"]) if (fresh && fresh[k] !== undefined) side[k] = fresh[k]; // excluded: Protokoll der ausgeschlossenen Quellen (Prüfung 7); watch: nicht die wegen einer eigenen Sperre geleerte Liste der Ansicht // auch das Ergebnis einer Änderungsprüfung (Prüfung 5.12. Nachmittag)
      for (const k of ["sourceType", "status", "unverified", "original"]) if (fresh[k] !== undefined) side[k] = fresh[k]; // original: der aufbewahrte Wortlaut einer übersetzten Lektion bleibt; sein Fingerabdruck «of» entscheidet beim Zurückübersetzen (Prüfung 8, a-2) // Art und Stand der Unterlage: vom Aufräumen inzwischen nachgetragen (Prüfung 5.12. Abend, M5)
      // Die Ansicht zählt Schritte bereinigt: hat der gespeicherte Stand einen kaputten Schritt, zuerst roh → bereinigt umrechnen (M3)
      const vf = validateLesson(fresh).lesson, clean = Array.isArray(fresh.steps) && vf.steps.length !== fresh.steps.length ? vf : fresh;
      if (Array.isArray(clean.sources)) side.sources = supports(clean.sources); // Belege wandern mit ihrem Schritt
      if (Array.isArray(clean.outdated)) side.outdated = outdated(clean.outdated); // Prüfergebnis der Unterlage, auch ein inzwischen übernommenes
      if (Array.isArray(clean.noClaim)) side.noClaim = noClaim(clean.noClaim); // «braucht keinen Beleg» wandert mit seinem Schritt
      const full = { ...lesson, ...side };
      if (newRule(fresh)) keepClaims(full, clean, claims);
      if (!Array.isArray(clean.noClaim)) delete full.noClaim; // gilt der gespeicherte Stand (wie das Prüfergebnis)
      if (fresh.downgraded === true) full.downgraded = true; else delete full.downgraded; // «herabgestuft» folgt dem gespeicherten Stand, nicht der eigenen Sperrliste von jetzt (Prüfung 7)
      await saveLesson(full);
      return full;
    },
    // Gesehene Schritte wandern mit, wenn Schritte dazukommen oder wegfallen: aus dem unter der Sperre frisch gelesenen Stand
    // (was ein anderes Fenster inzwischen gesehen hat, bleibt), dazu die eigenen (schon umgerechnet). count: Zahl der Schritte danach.
    remapSeen(lessonId, remap, own = [], count = Infinity) {
      return inTurn(lessonId, async () => {
        if (!ready) return;
        const ok = (i) => Number.isInteger(i) && i >= 0 && i < count;
        await writeProgress(lessonId, (p) => ({ seen: [...new Set([...(Array.isArray(p?.seen) ? p.seen : []).map(remap), ...own].filter(ok))].sort((a, b) => a - b), lastVisit: now().toISOString(), ...verOf(lessonId) }));
      });
    },
    async saveGuide(id, guide, via) {
      if (!ready) NO_DB();
      const fresh = await one(`lessons/${id}`);
      if (!fresh) throw { code: "not_found", message: "Die Lektion gibt es nicht mehr." };
      const practice = fresh.practice && typeof fresh.practice === "object" && !Array.isArray(fresh.practice) ? fresh.practice : {};
      delete fresh.building; delete fresh.buildingAt; // eine Bearbeitung beendet eine hängengebliebene Entstehen-Markierung
      await db.doc(`lessons/${id}`).set({ ...fresh, practice: { requirements: [], pitfalls: [], ...practice, guide, guideVia: via === "cli" ? "cli" : "portal" } });
      return fresh;
    },
    async markSeenNow(lessonId, stepIndex) {
      if (!ready) return;
      // Schon gesehen: nur «zuletzt gelernt» nachführen, höchstens einmal pro Stunde (ohne Sperre geprüft, damit ein blosses Blättern nichts sperrt)
      const mine = verOf(lessonId); // an einer anderen Fassung «eben besucht» zählt nicht: die Kennung muss nachgeführt werden
      const recent = (p) => (Array.isArray(p?.seen) ? p.seen : []).includes(stepIndex) && (!mine.ver || p?.ver === mine.ver) && (() => { const age = now().getTime() - Date.parse(visitOf(p?.lastVisit)); return age >= 0 && age < 3600000; })(); // ein Datum in der Zukunft ist nie «eben besucht» (neunte Prüfung, A4)
      if (recent(await one(`progress/${lessonId}`))) return;
      // Die Liste «seen» ersetzt das update ganz: deshalb aus dem unter der Sperre frisch gelesenen Stand bilden (bestehende Daten: seen als Array)
      await writeProgress(lessonId, (p) => {
        if (recent(p)) return null;
        const seen = Array.isArray(p?.seen) ? p.seen : [];
        return { seen: seen.includes(stepIndex) ? seen : [...seen, stepIndex].sort((a, b) => a - b), lastVisit: now().toISOString(), ...mine };
      }, { add: stepIndex });
    },
    async setSeenNow(lessonId, seen) {
      if (!ready) return;
      const clean = [...new Set((seen ?? []).filter((i) => Number.isInteger(i) && i >= 0))].sort((a, b) => a - b);
      await writeProgress(lessonId, { seen: clean, lastVisit: now().toISOString(), ...verOf(lessonId) });
    },
    // Übersetzte Lektion (6.12.2026): alle Wiederholungsstände in einem Schreiben umziehen. Treffen zwei auf denselben neuen
    // Schlüssel, gilt der erste; ein alter Stand am Ziel, der nicht umzieht, wird ersetzt. Gibt die Zahl der umgezogenen zurück.
    moveCardStates(lessonId, pairs) {
      return inTurn(lessonId, async () => {
        const ok = (k) => /^c_[0-9a-f]{8}$/.test(String(k));
        const list = (Array.isArray(pairs) ? pairs : []).filter(([a, b]) => ok(a) && ok(b) && a !== b);
        if (!ready || !list.length) return 0;
        const ref = db.doc(`progress/${lessonId}`);
        return locked(ref, async (lease) => {
          const p = await readDoc(ref), full = {}, part = {};
          let moved = 0;
          // je Feld für sich (Karteikarten und Lernstand «Kind»): beide hängen am Kartentext und ziehen mit um
          for (const field of CARD_FIELDS) {
            const cards = cleanCards(p?.[field]), from = new Map(), taken = new Set();
            for (const [a, b] of list) if (cards[a] && !taken.has(b)) { from.set(a, b); taken.add(b); }
            if (!from.size) continue;
            const next = { ...cards };
            for (const a of from.keys()) delete next[a];
            for (const [a, b] of from) next[b] = cards[a];
            full[field] = next; moved = Math.max(moved, from.size);
            part[field] = { ...Object.fromEntries([...from.keys()].filter((a) => !taken.has(a)).map((a) => [a, null])), ...Object.fromEntries([...from].map(([a, b]) => [b, { misses: 0, ...cards[a] }])) };
          }
          if (!moved) return 0;
          if (lease.valid()) await ref.set(clone({ ...p, lessonId, ...full }));
          else await ref.update(clone(part));
          return moved;
        });
      });
    },
    // Wiederholen nach Abstand: Bewertung einer Karteikarte (Fach und nächster Termin)
    // Eine Karte hat eine neue Vorderseite bekommen: ihr Wiederholungsstand zieht auf den neuen Schlüssel um.
    moveCardState(lessonId, from, to) {
      return inTurn(lessonId, async () => {
        const ok = (k) => /^c_[0-9a-f]{8}$/.test(String(k));
        if (!ready || !ok(from) || !ok(to) || from === to) return false;
        const ref = db.doc(`progress/${lessonId}`);
        return locked(ref, async (lease) => {
          const p = await readDoc(ref), full = {}, part = {};
          // ein Stand am Ziel stammt von einer früher gelöschten Karte und wird ersetzt; der Lernstand «Kind» zieht gleich mit um
          for (const field of CARD_FIELDS) {
            const cards = cleanCards(p?.[field]), state = cards[from];
            if (!state) continue;
            part[field] = { [to]: { misses: 0, ...state }, [from]: null };
            cards[to] = state; delete cards[from]; full[field] = cards;
          }
          if (!Object.keys(full).length) return false;
          // Unter der sicher noch gültigen Sperre: einen Schlüssel entfernen geht mit update nicht (rekursives Zusammenführen), also das ganze frisch gelesene Dokument.
          // Ohne Sperre nie das ganze Dokument (es überschriebe gleichzeitige Änderungen): neuer Schlüssel, der alte auf null (cleanCards übergeht ihn)
          if (lease.valid()) await ref.set(clone({ ...p, lessonId, ...full }));
          else await ref.update(clone(part));
          return true;
        });
      });
    },
    // Einmalige Übernahme (9.12.2026): Wo noch kein Lernstand «Kind» steht, wird der bisherige Kartenstand dorthin kopiert. Der Stand der
    // Erwachsenen bleibt. ids: die Lektionen für Kinder. Gibt die Zahl der kopierten Lektionen zurück; ein zweiter Aufruf kopiert nichts.
    async adoptKidsCards(ids) {
      if (!ready) return 0;
      let n = 0;
      for (const id of [...new Set(ids ?? [])]) {
        if (typeof id !== "string" || !id) continue;
        await inTurn(id, () => writeProgress(id, (p) => { const cards = cleanCards(p?.cards); if (!p || p.kidsCards !== undefined || !Object.keys(cards).length) return null; n++; return { kidsCards: cards }; }));
      }
      memo.delete("progress");
      return n;
    },
    // «Lernstand des Kindes löschen»: nur das Feld kidsCards, in jeder Lektion. Karteikarten, gesehene Schritte und Lektionen bleiben.
    async clearKidsProgress() {
      if (!ready) return 0;
      let n = 0;
      for (const p of await all("progress")) {
        const id = p.lessonId ?? p.id;
        if (!id || !Object.keys(cleanCards(p.kidsCards)).length) continue;
        await inTurn(id, () => { const ref = db.doc(`progress/${id}`); return locked(ref, async (lease) => {
          const cur = await readDoc(ref); if (!cur) return;
          if (lease.valid()) await ref.set(clone({ ...cur, lessonId: id, kidsCards: {} }));
          else await ref.update(clone({ kidsCards: Object.fromEntries(Object.keys(cur.kidsCards ?? {}).map((k) => [k, null])) }));
          n++;
        }); });
      }
      memo.delete("progress");
      return n;
    },
    // Welche Bilder einer Sicherung schon hochgeladen wurden (alte Kennung → neue), damit ein zweites Einlesen sie nicht verdoppelt.
    async getImageMap() {
      const m = (await one("settings/images"))?.map, okKey = (k) => typeof k === "string" && /^[A-Za-z0-9_-]{1,120}$/.test(k);
      return m && typeof m === "object" && !Array.isArray(m) ? Object.fromEntries(Object.entries(m).filter(([k, v]) => okKey(k) && okKey(v)).slice(-500)) : {};
    },
    async saveImageMap(more) {
      if (!ready) return;
      const okKey = (k) => typeof k === "string" && /^[A-Za-z0-9_-]{1,120}$/.test(k);
      const next = { ...(await this.getImageMap()), ...Object.fromEntries(Object.entries(more ?? {}).filter(([k, v]) => okKey(k) && okKey(v))) };
      await db.doc("settings/images").set({ map: Object.fromEntries(Object.entries(next).slice(-500)) });
    },
    async rateCardNow(lessonId, key, known, { kid = false } = {}) {
      if (!ready || !/^c_[0-9a-f]{8}$/.test(String(key))) return null;
      let next = null; const field = kid ? "kidsCards" : "cards";
      if (!kid) goalNow = cleanGoal((await one("settings/goal").catch(() => null))?.goal); // Prüfungsziel frisch (anderes Fenster, Start auf #karten; Prüfung)
      // Nur diese eine Karte (rekursives Zusammenführen lässt die übrigen stehen); misses immer mitschreiben, sonst bliebe ein alter Wert stehen
      await writeProgress(lessonId, (p) => { const t = now(), st = (kid ? cleanCards(p?.[field]) : cappedCards(goalNow, lessonId, cleanCards(p?.[field]), t))[key]; // vorgezogener Termin zählt als fällig
        const grade = kid ? gradeOf(known) !== "again" : known; // Lernstand «Kind»: nie vier Stufen (Fable-Prüfung PR 268, A-4)
        if (gradeOf(grade) !== "again" && notDueYet(st, t)) { next = { misses: 0, ...st }; return null; } // heute schon gewusst: bleibt (Prüfung 14)
        // rated: Zeitpunkt der Bewertung (goal.js cappedCards, week.js, fade.js); Prüfungsziel: Termin höchstens bis zum Plan (goal.js)
        next = { ...rate(st, grade, t, kid ? null : dueCap(goalNow, lessonId, t), { soft: !kid }), rated: t.toISOString() };
        return { [field]: { [key]: { misses: 0, ...next } } }; });
      return next;
    },
    // Notizen, eigene Karten und Auswahlfragen pro Lektion (siehe extras.js)
    listExtras({ fresh = false } = {}) {
      if (!ready) return Promise.resolve({});
      if (fresh) memo.delete("extras");
      return remembered("extras", async () => Object.fromEntries((await all("extras")).map((x) => [x.id, cleanExtras(x)]).filter(([, x]) => !isEmpty(x))));
    },
    async getExtras(lessonId) { return cleanExtras(await one(`extras/${lessonId}`)); },
    // Liest den gespeicherten Stand, wendet die Änderung an und schreibt ihn; nacheinander pro Lektion.
    changeExtras(lessonId, change) {
      const turn = `x:${lessonId}`;
      return inTurn(turn, async () => {
        if (!ready) NO_DB();
        const mineNo = (changes.get(lessonId) ?? 0) + 1; // Zähler je Lektion: die jüngste eigene Änderung
        changes.set(lessonId, mineNo);
        const next = cleanExtras(change(cleanExtras(await one(`extras/${lessonId}`))));
        await writeExtras(lessonId, next);
        // Ein anderes Fenster kann zwischen Lesen und Schreiben dasselbe Dokument geschrieben haben (es liest und schreibt das Ganze):
        // gleich nachlesen und einmal zusammenführen; ein Schreiben, das noch unterwegs war, fängt eine zweite, kurz und zufällig verzögerte Prüfung.
        const settled = await reconcileExtras(lessonId, change, next, true);
        // Folgte inzwischen eine neuere eigene Änderung derselben Lektion, gilt deren Prüfung: diese hier verfällt (sonst holte sie z. B. eine eben gelöschte Karte zurück, Prüfung 7).
        later(() => inTurn(turn, () => (changes.get(lessonId) === mineNo ? reconcileExtras(lessonId, change, settled, false) : null)).catch(() => {}), 80 + Math.random() * 120);
        return settled;
      });
    },
    async getSettings() { const got = cleanSettings(await one("settings/main")); setOwnLists(got); return got; },
    // Liest erst nach laufenden patchSettings dieses Fensters (gleiche Reihe): sonst überholt das Lesen ein eben begonnenes Speichern (Nachprüfung 7)
    readSettings() { return inTurn("settings", () => timed(this.getSettings(), 3000)); }, // hängt das Lesen, gibt es die Reihe nach 3 s frei: sonst warteten alle späteren Speicherungen (Prüfung 15)
    // Merkliste: Themen, die jemand später ansehen will, ohne die laufende Lektion zu verlassen
    async getLater() { const v = (await one("settings/later"))?.items; return Array.isArray(v) ? [...new Set(v.filter((t) => typeof t === "string").map(laterOf).filter(Boolean))].slice(0, 30) : []; }, // eine Zeile, höchstens 200 Zeichen: der Eintrag wird Knopftext und «Thema» eines Auftrags (neunte Prüfung, C5)
    // Gegenprüfung als eigener Task (Entscheid Guy, 24.12.2026): eigene ID in settings/crosscheck (nicht in der Sicherung), Aufträge in crosscheck/{lessonId}.
    async getCrossTask() { return (await this.getCross()).task; },
    async saveCrossTask(id) {
      if (!ready) NO_DB();
      const on = await this.getCrossOn(); // scheitert das Lesen: Fehler statt still «aus» (26.12.2026, B-8)
      await db.doc("settings/crosscheck").set({ task: CROSS_ID.test(id) ? id : "", on });
    },
    // Schalter «Gegenprüfung» (Entscheid Guy, 24.12.2026): Standard aus; nur mit on === true bekommen neue Recherchen "trust": 2
    // Task-ID und Schalter in einem Lesezugriff (dreizehnte Prüfung, B-9)
    async getCross() { const v = await one("settings/crosscheck"), task = typeof v?.task === "string" ? v.task.trim() : "";
      return { task: CROSS_ID.test(task) ? task : "", on: v?.on === true }; },
    async getCrossOn() { return (await this.getCross()).on; },
    async saveCrossOn(on) {
      if (!ready) NO_DB();
      const cur = (await one("settings/crosscheck")) ?? {};
      await db.doc("settings/crosscheck").set({ task: CROSS_ID.test(String(cur.task ?? "")) ? cur.task : "", on: on === true });
    },
    // Vormerken, nur einmal je Lektion; true = neu vorgemerkt, false = stand schon da. Der Eintrag trägt nur die Aussagen (blind, B2),
    // gelesen aus dem gespeicherten Dokument, dazu dessen Fingerabdruck (B7). again: einen Eintrag ersetzen; null = nichts zu prüfen.
    // before: Teilergebnis des letzten Laufs, dann nur die fehlenden Quellen (crosscheck-again.js)
    // keep(Eintrag): true = nicht ersetzen (läuft, oder sein Ergebnis wartet), dann false. Lesen und Schreiben unter der kurzen Sperre:
    // Klicken zwei Fenster gleichzeitig, merkt nur eines vor (26.12.2026, B-2)
    async markCrossCheck(id, { keep = null, ...how } = {}) {
      if (!ready || !crossId(id)) return null;
      if (!keep) return this.markCrossNow(id, how);
      return locked(db.doc(`crosscheck/${id}`), async () => { const cur = await one(`crosscheck/${id}`);
        return cur && keep(cur) ? false : this.markCrossNow(id, { ...how, before: cur?.before }); });
    },
    async markCrossNow(id, { again = false, before = [] } = {}) {
      if (!again && (await one(`crosscheck/${id}`))) return false;
      const raw = await one(`lessons/${id}`); if (raw?.crossHold === true) return null; // aus einer Sicherung: erst nach «Jetzt prüfen» (A-1)
      const noted = raw && crossItems(raw).some((x) => x.report);
      const items = raw ? crossItems(raw, noted ? new Map((await this.getReports()).map((r) => [r.at, r.note])) : undefined) : [];
      if (!items.length) return null;
      const at = now().toISOString(), part = narrow(items, before, at.slice(0, 10));
      const entry = { lessonId: id, status: "open", createdAt: at, asOf: raw.asOf ?? "", print: claimsPrint(raw), items: part.items,
        sources: part.all ? crossSources(raw) : [], tries: part.kept.length ? 1 : 0, ...(part.kept.length ? { before: part.kept } : {}) };
      await db.doc(`crosscheck/${id}`).set(clone(entry));
      return true;
    },
    // Fingerabdruck der Aussagen, solange etwas zu prüfen ist; null = nichts mehr zu prüfen, Lektion weg oder aus einer Sicherung
    async crossPrint(id) { const raw = crossId(id) ? await one(`lessons/${id}`) : null;
      return raw && raw.crossHold !== true && crossItems(raw).length ? claimsPrint(raw) : null; },
    // «Jetzt prüfen» gibt eine eingelesene Lektion frei (A-1), aber nur die Fassung, die dieses Fenster kennt. true = freigegeben
    async releaseCross(id, editedAt) {
      if (!ready || !crossId(id)) return false;
      return locked(db.doc(`lessons/${id}`), async () => { const raw = await one(`lessons/${id}`);
        if (raw?.crossHold !== true || raw.editedAt !== editedAt) return false;
        await db.doc(`lessons/${id}`).update({ crossHold: false }); return true; });
    },
    isHeld: async (id) => crossId(id) && (await one(`lessons/${id}`))?.crossHold === true,
    hasLesson: async (id) => !crossId(id) || !!(await one(`lessons/${id}`)), // ungültige Kennung: nie eine Lektion, der Eintrag geht
    listCrossChecks: () => all("crosscheck"),
    dropCrossCheck: (id) => (ready && crossId(id) ? db.doc(`crosscheck/${id}`).delete() : Promise.resolve()),
    setCrossCheck: (id, patch) => (ready && crossId(id) ? db.doc(`crosscheck/${id}`).update(clone(patch)) : Promise.resolve()),
    // Ergebnis eintragen (B2): Eintrag und Lektion frisch lesen, nur bei gleichem Fingerabdruck; geschrieben werden nur steps, sources, crossCheck.
    // Direkt vor dem Schreiben nochmals lesen (W4): hat ein anderes Fenster oder die Recherche die Lektion inzwischen geändert, wird nichts geschrieben.
    // { open, before, print } = eingetragen, mit dem Teilergebnis zu den offenen Aussagen; { changed } = Lektion anders oder weg;
    // { invalid } = Ergebnis gilt nicht (zählt als Versuch);
    // null = nichts zu tun: kein Ergebnis mehr da, oder ein anderes Fenster ist daran. Der Eintrag bleibt.
    applyCrossCheck(id, today) { return inTurn(`claims:${id}`, () => this.applyCrossNow(id, today)); },
    async applyCrossNow(id, today) {
      if (!ready || !crossId(id)) return null;
      const [entry, raw] = await Promise.all([one(`crosscheck/${id}`), one(`lessons/${id}`)]);
      if (entry?.status !== "done") return null;
      // Die Lektion trägt dieses Ergebnis schon: Ein anderes Fenster ist daran. Ging es vor dem Vermerk zu, holt dieses ihn nach (26.12.2026, A-2/B-1)
      // Nur in der Form, die die App selbst schreibt: Der Eintrag steht in der Datenbank, auch der Task könnte das Feld schreiben
      const note = entry.applied, put = Number.isInteger(note?.open) && note.open >= 0 && Array.isArray(note.before) ? note : null;
      if (raw && raw.crossHold !== true && put && put.print !== entry.print && put.print === claimsPrint(raw))
        return Math.abs(now().getTime() - Date.parse(put.at)) < 120000 ? null : { open: put.open, before: put.before, print: put.print };
      let done = null;
      // Kaputte Felder im Eintrag (items: [null]): ungültig, sonst bliebe er für immer stehen (N-2). Fehler beim Lesen und Schreiben fallen nicht darunter
      try { if (raw && raw.crossHold !== true) done = applyResult(raw, entry, today); } catch { return { invalid: true }; }
      if (!done) return { changed: true };
      if (done.invalid) return { invalid: true };
      const again = await one(`lessons/${id}`), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
      // Aussagen gleich: ein anderes Fenster trägt dasselbe Ergebnis ein. Kein neuer Auftrag, sonst begänne der Zähler der Versuche von vorn
      if (!again || again.editedAt !== raw.editedAt || !same(again.steps, raw.steps) || !same(again.sources, raw.sources))
        return again && again.editedAt === raw.editedAt && (claimsPrint(again) === entry.print
          || (same(again.steps, done.lesson.steps) && same(again.sources, done.lesson.sources))) ? null : { changed: true };
      // Zuerst das Fehlerprotokoll: Scheitert danach die Lektion, trägt der nächste Lauf beides nochmals gleich ein
      if (done.reports.length) await this.changeReports((list) => list.map((r) => { const d = r.lessonId === id && r.state !== "withdrawn"
        && done.reports.find((x) => x.at === r.at || (r.state === "open" && x.text === r.text));
        if (d) return { ...r, state: d.state, doneAt: entry.result.at, ...(d.byLevel ? { byLevel: true } : {}) };
        return r.lessonId === id && r.state === "confirmed" && done.reports.some((x) => x.text === r.text) ? { ...r, settled: true } : r; }));
      // Vor der Lektion vermerken, welche Fassung daraus wird: Daran erkennt ein anderes Fenster das eigene Ergebnis
      const print = claimsPrint(done.lesson);
      await this.setCrossCheck(id, { applied: { print, open: done.open, before: done.before, at: now().toISOString() } });
      await db.doc(`lessons/${id}`).update(clone({ steps: done.lesson.steps, sources: done.lesson.sources, crossCheck: done.lesson.crossCheck }));
      return { open: done.open, before: done.before, print };
    },
    // «Fehler melden» (Entscheid Guy, 24.12.2026): Fehlerprotokoll in settings/reports, an der Aussage nur Zeitpunkt und Art.
    async getReports() { return cleanReports((await one("settings/reports"))?.items); },
    changeReports(change) {
      return inTurn("reports", async () => {
        if (!ready) NO_DB();
        const ref = db.doc("settings/reports"); // Sperre: zwei Fenster überschreiben sich die Meldungen nicht (dreizehnte Prüfung, B-8)
        return locked(ref, async () => { const items = cleanReports(change(await this.getReports())); await ref.set(clone({ items })); return items; });
      });
    },
    // Aussagen einer Lektion ändern; direkt vor dem Schreiben nochmals lesen wie applyCrossCheck. fn(raw) → neue Schritte oder null. true = geschrieben
    async editClaims(id, fn) {
      if (!ready) NO_DB();
      if (!crossId(id)) return false;
      return locked(db.doc(`lessons/${id}`), async () => { // Sperre wie beim Protokoll (B-8)
        const raw = await one(`lessons/${id}`), steps = raw && newRule(raw) ? fn(raw) : null;
        if (!steps) return false;
        const again = await one(`lessons/${id}`);
        if (JSON.stringify([again?.steps, again?.editedAt]) !== JSON.stringify([raw.steps, raw.editedAt])) return false;
        await db.doc(`lessons/${id}`).update(clone({ steps })); return true;
      });
    },
    // Alle Schreiber der Aussagen einer Lektion nacheinander (inTurn): eine Meldung und ein Ergebnis überschreiben sich nicht (Prüfung PR 303, D-1)
    // "sent" = gemeldet, "already" = war schon gemeldet, "changed" = die Aussage steht so nicht mehr in der Lektion
    reportClaim(id, { step, text, kind, note } = {}) {
      return inTurn(`claims:${id}`, async () => {
        if (!ready) NO_DB();
        const raw = crossId(id) ? await one(`lessons/${id}`) : null, pos = raw && newRule(raw) ? claimAt(raw, step, text) : null;
        if (!pos) return "changed";
        if (reportOf(pos.claim)) return "already";
        const rep = makeReport({ id: newId(), lessonId: id, title: raw.title, claim: pos.claim, step: pos.step, kind, note, at: now().toISOString() });
        if (!rep) return "changed";
        await this.changeReports((list) => [...list, rep]);
        const undo = () => this.changeReports((list) => list.filter((r) => r.id !== rep.id));
        try {
          const ok = await this.editClaims(id, (l) => { const p = claimAt(l, pos.step, text);
            return p && !reportOf(p.claim) ? p.put({ ...p.claim, reported: { at: rep.at, kind: rep.kind } }) : null; });
          if (!ok) { await undo(); return "changed"; }
        } catch (e) { await undo().catch(() => {}); throw e; }
        return "sent";
      });
    },
    // Zuerst das Protokoll, dann die Aussage; scheitert diese, gilt die Meldung weiter (B-7). Gibt { urls } der Meldung zurück oder null.
    withdrawReport(id, { step, text } = {}) {
      return inTurn(`claims:${id}`, async () => {
        const raw = crossId(id) ? await one(`lessons/${id}`) : null, pos = raw && claimAt(raw, step, text), rep = reportOf(pos?.claim);
        if (!rep) return null;
        const mine = (r) => r.lessonId === id && r.state === "open" && (r.at === rep.at || claimAt({ steps: [{ claims: [pos.claim] }] }, 0, r.text));
        const old = (await this.getReports()).filter(mine), back = new Map(old.map((r) => [r.id, r]));
        await this.changeReports((list) => list.map((r) => (mine(r) ? { ...r, state: "withdrawn", note: "" } : r)));
        const undo = () => this.changeReports((list) => list.map((r) => back.get(r.id) ?? r));
        try {
          const ok = await this.editClaims(id, (l) => { const p = claimAt(l, step, text); if (!reportOf(p?.claim)) return null;
            const { reported: _, ...rest } = p.claim; return p.put(rest); });
          if (!ok) { await undo(); return null; }
        } catch (e) { await undo().catch(() => {}); throw e; }
        return { urls: old.flatMap((r) => r.urls) };
      });
    },
    // Lektionen dem Protokoll angleichen (reports.js: followLog, mustReopen, orphans). Entschieden wird am frisch gelesenen Stand. Gibt die Kennungen zurück.
    async healReports(lessons) {
      const log = await this.getReports(), out = [];
      const need = (l, list) => list.some((r) => mustReopen(r, l)) || orphans(l, list).length > 0 || !!followLog(l, list);
      for (const l of lessons) if (newRule(l) && crossId(l.id) && need(l, log)) await inTurn(`claims:${l.id}`, async () => {
        const raw = await one(`lessons/${l.id}`), fresh = await this.getReports(); if (!raw || !need({ ...raw, id: l.id }, fresh)) return;
        const seen = { ...raw, id: l.id }, reopen = new Set(fresh.filter((r) => mustReopen(r, seen)).map((r) => r.id)), lost = orphans(seen, fresh)
          .map((x) => makeReport({ id: newId(), lessonId: l.id, title: raw.title, claim: x.claim, step: x.step, kind: x.kind, note: "", at: x.at })).filter(Boolean);
        const list = !reopen.size && !lost.length ? fresh : await this.changeReports((all) => [...all.map((r) => { if (!reopen.has(r.id)) return r;
          const { doneAt: _, byLevel: __, ...rest } = r; return { ...rest, state: "open" }; }), ...lost]);
        if (await this.editClaims(l.id, (x) => followLog({ ...x, id: l.id }, list))) out.push(l.id);
      });
      return out;
    },
    // Lektionen mit derselben Quelle wie eine offene Meldung: ihre geprüften Aussagen dazu vormerken (recheck), je Meldung einmal. Gibt die Kennungen zurück.
    async spreadReports(lessons) {
      const out = new Set(), open = [];
      // Meldung an einer Lektion, die auf «Jetzt prüfen» wartet: erst nach der Freigabe (sonst bestimmte die Datei, was der Task prüft)
      for (const r of await this.getReports()) if (r.state === "open" && !r.spread && !(await this.isHeld(r.lessonId))) open.push(r);
      if (!open.length) return [];
      for (const l of lessons) for (const r of open) {
        if (l.id === r.lessonId || l.status !== "researched" || !newRule(l) || !sameSource(l, r.urls)) continue;
        if (await inTurn(`claims:${l.id}`, () => this.editClaims(l.id, (raw) => sameSource(raw, r.urls)))) out.add(l.id);
      }
      const done = new Set(open.map((r) => r.id));
      await this.changeReports((list) => list.map((r) => (done.has(r.id) ? { ...r, spread: true } : r)));
      return [...out];
    },
    // Meldung zurückgenommen: die Vormerkung in den anderen Lektionen fällt weg, ausser eine andere offene Meldung nennt dieselbe Quelle
    async unspreadReports(lessons, urls) {
      const keep = (await this.getReports()).filter((r) => r.state === "open").flatMap((r) => r.urls), out = [];
      for (const l of lessons) if (dropSpread(l, urls, keep)
        && (await inTurn(`claims:${l.id}`, () => this.editClaims(l.id, (raw) => dropSpread(raw, urls, keep))))) out.push(l.id);
      return out;
    },
    // Gespeicherte Routen (Roter Faden): als Lernpfade auf der Wandtafel.
    async getRoutes() { return cleanRoutes((await one("settings/routes"))?.routes); },
    async saveRoutes(routes) { if (!ready) NO_DB(); await db.doc("settings/routes").set({ routes: cleanRoutes(routes) }); },
    // Prüfungsziel (Idee 10, 9.12.2026): ein Ziel in settings/goal; immer bereinigt gelesen, null = keins. Der letzte gelesene Stand gilt für capFor.
    async getGoal() { goalNow = cleanGoal((await one("settings/goal"))?.goal); return goalNow; },
    async saveGoal(goal) { if (!ready) NO_DB(); const at = now().toISOString(), g = goal ? cleanGoal({ ...goal, updatedAt: at }) : null; if (goal && !g) throw { code: "bad_goal", message: "Das Ziel braucht einen Namen und ein gültiges Datum." }; await db.doc("settings/goal").set(g ? { goal: g } : { goal: null, updatedAt: at }); goalNow = g; memo.delete("progress"); return g; }, // gelöscht: mit Zeit, damit eine ältere Sicherung es nicht zurückbringt
    capFor: (lessonId, t) => dueCap(goalNow, lessonId, t), // spätester Termin einer gewussten Karte (Anzeige «Gewusst → …»)
    async saveLater(items) { if (!ready) NO_DB(); await db.doc("settings/later").set({ items: [...new Set(items.filter((t) => ["string", "number"].includes(typeof t)).map(laterOf).filter(Boolean))].slice(0, 30) }); },
    async getTips() { return cleanTips((await one("settings/tips"))?.items, 6); },
    async saveTips(items) { if (!ready) NO_DB(); await db.doc("settings/tips").set({ items: cleanTips(items, 6), asOf: now().toISOString() }); },
    async saveSettings(s) { if (!ready) NO_DB(); await db.doc("settings/main").set(clone({ ...DEFAULT_SETTINGS, ...s })); setOwnLists(s); },
    // Einzelne Felder ändern, auf dem frisch gelesenen Stand: so überschreiben sich zwei Fenster nicht gegenseitig.
    // Nacheinander (inTurn): zwei Änderungen kurz hintereinander lesen sonst denselben alten Stand und die zweite verschluckt die erste.
    // Zeitplan des Recherche-Tasks umstellen, ohne dass zwei Fenster es gleichzeitig tun (2.12.2026): kurze Sperre der db auf settings/main,
    // solange change() läuft (alle 300 ms verlängert). Belegt → { state: "busy" }. Steht die Wahl schon so (anderes Fenster) → { state: "same" }.
    // change(): stellt um und liefert { state: "ok", … } oder einen Fehlerstand. Danach wird die Wahl gespeichert (saved: false, wenn das scheitert).
    async switchTask(want, change, { from = null } = {}) {
      if (!ready) NO_DB();
      const ref = db.doc("settings/main");
      // «same» nur, wenn ein anderes Fenster wirklich umgestellt hat: die db weicht vom hier geglaubten Stand (from) ab und steht schon auf want.
      // Scheiterte hier vorher das Speichern, steht die db noch auf dem alten Wert; dann wäre «same» falsch (Review 2.12.2026).
      // Lesen höchstens 3 s; scheitert es, geht es ohne Abkürzung weiter.
      // Scheiterte hier zuletzt das Speichern (taskUnsaved), lässt sich das nicht von einem anderen Fenster unterscheiden: keine Abkürzung.
      let unread = false;
      const same = async () => { if (taskUnsaved || unread) return false; try { const v = (await timed(one("settings/main"), 3000))?.taskAuto === true; return v === want && from !== null && v !== from; } catch { unread = true; return false; } };
      if (await same()) return { state: "same" };
      let beat = null;
      if (typeof ref.acquire === "function" && Date.now() - lockHungAt >= 30000) {
        let lease = null;
        // Längere Sperre als beim Fortschritt: ein Fenster im Hintergrund verlängert seltener (gedrosselte Zeitgeber)
        try { lease = await timed(Promise.resolve().then(() => ref.acquire({ holder, ttlMs: 5000 }))); } catch (e) { if (e?.code === "timeout") lockHungAt = Date.now(); }
        if (lease && lease.acquired === false) return { state: "busy" };
        if (lease?.acquired) { beat = globalThis.setInterval(() => { Promise.resolve().then(() => ref.acquire({ holder, ttlMs: 5000 })).catch(() => {}); }, 1000); beat.unref?.(); }
      }
      try {
        if (await same()) return { state: "same" }; // inzwischen vom anderen Fenster umgestellt
        const r = await change();
        if (r?.state !== "ok") return r;
        try { await timed(this.patchSettings({ taskAuto: want }), 5000); taskUnsaved = false; return { ...r, saved: true }; } catch { taskUnsaved = true; return { ...r, saved: false }; }
      } finally { if (beat) globalThis.clearInterval(beat); }
    },
    // Nur die geänderten Felder schreiben (Prüfung 12): ein anderes Fenster, das gleichzeitig etwas anderes umstellt, behält seine Änderung.
    // Verschachtelte Werte und ein noch fehlendes Dokument schreiben das ganze Dokument (update führte Objekte zusammen bzw. verlangt das Dokument).
    // Höchstens 5 s je Speichern in der Reihe (Prüfung 16): ein hängendes Schreiben hielt sonst jedes spätere Speichern und Lesen der Einstellungen auf.
    // Landet ein abgelaufenes Schreiben später doch, schriebe es einen älteren Wert über einen neueren (Nachprüfung 16):
    // danach gilt für jedes Feld wieder, was dieses Fenster zuletzt speichern wollte (wished: Feld → { v, n }).
    patchSettings(patch) {
      if (!ready) NO_DB();
      const n = ++wishNo; for (const [k, v] of Object.entries(patch ?? {})) wished.set(k, { v, n });
      return inTurn("settings", () => {
        const work = this.patchSettingsNow(patch);
        return timed(work, settingsMs).catch((e) => {
          if (e?.code === "timeout") work.then(() => {
            const again = {}; for (const [k, w] of wished) if (w.n > n || (Object.hasOwn(patch, k) && JSON.stringify(w.v) !== JSON.stringify(patch[k]))) again[k] = w.v;
            if (Object.keys(again).length) this.patchSettings(again).catch(() => {});
          }, () => {});
          throw e;
        });
      });
    },
    // Wie patchSettings, aber das Versprechen wartet auf das wirkliche Ende des Schreibens (Nachprüfung der Eltern-Sperre, 9.12.2026):
    // Für die Felder der Sperre darf «nicht gespeichert» nicht heissen «landet vielleicht später doch» (ein Fehlversuch zählte sonst ohne
    // Prüfung, eine neue PIN gälte trotz Fehlermeldung). Die Reihe selbst wird wie sonst nach dem Zeitlimit frei: nichts anderes hängt.
    patchSettingsSure(patch) {
      if (!ready) NO_DB();
      const n = ++wishNo; for (const [k, v] of Object.entries(patch ?? {})) wished.set(k, { v, n });
      let work = null;
      return inTurn("settings", () => { work = this.patchSettingsNow(patch); return timed(work, settingsMs).catch((e) => { if (e?.code !== "timeout") throw e; }); }).then(() => work);
    },
    async patchSettingsNow(patch) { // ohne Reihe und Zeitlimit: nur über patchSettings aufrufen
      const ref = db.doc("settings/main"), cur = await one("settings/main");
      // «… behalten» je Lektion wächst nur: mit dem frisch gelesenen Stand vereinigen, sonst ersetzt die Liste dieses Fensters die Einträge eines anderen Geräts (neunte Prüfung, A5)
      if (Array.isArray(patch?.keepLang)) patch = { ...patch, keepLang: [...new Set([...(Array.isArray(cur?.keepLang) ? cur.keepLang : []), ...patch.keepLang].filter((x) => typeof x === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(x)))].slice(-500) };
      const flat = Object.values(patch).every((v) => !v || typeof v !== "object" || Array.isArray(v));
      if (cur && flat) { try { await ref.update(clone(patch)); return { ...DEFAULT_SETTINGS, ...((await one("settings/main")) ?? cur), ...patch }; } catch (e) { if (!gone(e)) throw e; } }
      // Das Dokument fehlt noch (erste Nutzung): unter der kurzen Sperre anlegen. Hat es ein anderes Fenster im selben Moment
      // angelegt, kommt nur das eigene Feld dazu, statt dessen Änderung mit Standardwerten zu überschreiben (Prüfung 13).
      if (!cur && flat) return locked(ref, async () => {
        const again = await one("settings/main");
        if (again) { await ref.update(clone(patch)); return { ...DEFAULT_SETTINGS, ...again, ...patch }; }
        const made = { ...DEFAULT_SETTINGS, ...patch }; await ref.set(clone(made)); return made;
      });
      const next = { ...DEFAULT_SETTINGS, ...(cur ?? {}), ...patch }; await ref.set(clone(next)); return next;
    },
    // settled: die Quellenlisten sind in dieser Serie schon frisch gelesen; tidy false: das Ablösen gescheiterter Aufträge folgt am Schluss (queueBatch).
    async enqueue(item, text, { settled = false, tidy = true } = {}) {
      if (!ready) NO_DB();
      if (item?.type === "url" && !publicHttps(item.url)) throw { code: "bad_url", message: BAD_URL };
      if (item?.type === "url") item = { ...item, url: new URL(item.url).href }; // eine Schreibweise für alle Programme (Prüfung 7)
      // Lektionen für Kinder gehen nie an die Recherche (Websuche ohne Zielgruppen-Regel): zentral abgelehnt (zehnte Prüfung, Nachbefund 1)
      { const l = await lessonOf(one, item).catch(() => null); if (ownBlocked(item, l)) throw { code: "own_source", message: OWN_LESSON }; item = kidsItem(item, l, l?.audience === "kids" ? await this.readSettings().catch(() => null) : null); } // Lektion für Kinder: nur mit der Altersregel (13.12.2026)
      // Abschnitts-Auftrag («Diesen Abschnitt gründlich recherchieren»): dieselben Sperren zentral, nicht nur im Knopf (Prüfung 9.12.2026).
      // fromSection ist nur eine Kennung, nie der Text einer Frage.
      await sectionGate(item);
      // Die wörtliche Frage und die schnelle Antwort gehören nur zu einem Abschnitts-Auftrag: eine Zeile, begrenzt; sonst fallen sie weg (Sicherheit).
      if (item && ("question" in item || "quick" in item)) { const { question: qu, quick: qk, ...rest } = item, sec = typeof item.fromSection === "string", q1 = sec ? queueLine(qu, 300) : ""; item = { ...rest, ...(q1 ? { question: q1, ...(queueLine(qk, 600) ? { quick: queueLine(qk, 600) } : {}) } : {}) }; }
      // «Ganze Lektion gründlich recherchieren» mit eigenen Abschnitten: nur als Wahrheitswert und nur bei research/refresh einer bestehenden Lektion.
      if (item && "keepBranches" in item) { const { keepBranches: kb, ...rest } = item; item = kb === true && ["research", "refresh"].includes(item.type) && typeof item.lessonId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(item.lessonId) ? { ...rest, keepBranches: true } : rest; }
      // Neue Regel nur mit eingeschalteter Gegenprüfung (Schalter, Standard aus): sonst recherchiert der Task wie bisher, ohne Aussagen
      if (item && "trust" in item) { const { trust: _t, ...rest } = item; item = rest; }
      // nur mit Schalter, der auf diesem Gerät gilt (crossOk setzt crosscheck-run.js; dreizehnte Prüfung, A-5)
      if (["research", "refresh"].includes(item?.type) && (await this.crossOk?.()) !== false
        && (await this.getCrossOn().catch(() => false))) item = { ...item, trust: 2 };
      if (RESEARCH_TYPES.includes(item?.type) && !settled) await this.readSettings().catch(() => null); // die Quellenlisten von jetzt, nicht die vom letzten Lesen in diesem Fenster (Prüfung 7)
      const id = newId();
      let textParts = 0;
      try {
        if (typeof text === "string" && text) {
          for (let i = 0; i * TEXT_PART < text.length; i++) {
            await db.doc(`queueText/${id}_${i}`).set({ queueId: id, part: i, text: text.slice(i * TEXT_PART, (i + 1) * TEXT_PART) });
            textParts++;
          }
        }
        const base = await lessonOf(one, item);
        await db.doc(`queue/${id}`).set(clone({ ...withLists(fitIfChanged(item, base), base), ...(typeof item.topic === "string" ? { topic: item.topic.slice(0, 200) } : {}), id, status: "open", createdAt: now().toISOString(), ...(textParts ? { textParts } : {}) }));
      } catch (e) { for (let i = 0; i < textParts; i++) await db.doc(`queueText/${id}_${i}`).delete().catch(() => {}); throw e; } // kein Text ohne Auftrag
      // Ein neuer Auftrag löst gescheiterte derselben Lektion ab: sonst stünde ihr Fehler für immer in der Lektion (Prüfung 10).
      if (tidy && typeof item.lessonId === "string" && item.lessonId) await dropFailed(new Map([[item.lessonId, id]]));
      return id;
    },
    // Viele Aufträge hintereinander («Alle erneuern», neunte Prüfung B9): Einstellungen einmal lesen, gescheiterte Aufträge derselben Lektionen
    // am Schluss mit einem Lesen der Warteschlange ablösen, statt beides je Auftrag. done() auch nach einem Abbruch aufrufen.
    queueBatch() {
      const made = new Map(); let settled = false;
      return {
        enqueue: async (item, text) => { const id = await this.enqueue(item, text, { settled, tidy: false }); settled = true; if (typeof item?.lessonId === "string" && item.lessonId) made.set(item.lessonId, id); return id; },
        done: async () => { if (made.size) await dropFailed(made); made.clear(); },
      };
    },
    // Vorrang für einen wartenden Auftrag (aus der Lektion): nur dieses Feld, nur solange er offen ist.
    async prioritize(id) { if (!ready) NO_DB(); const q = await one(`queue/${id}`); if (!q || ["done", "error"].includes(q.status) || effectiveStatus(q, now()) !== "open") return false; await db.doc(`queue/${id}`).update({ first: true }); return true; }, // auch ein hängender Eintrag (gilt wieder als offen)
    listQueue: () => all("queue"),
    async removeQueue(id) {
      if (!ready) NO_DB();
      const q = await one(`queue/${id}`);
      // Die Zahl der Textteile kommt aus der Datenbank (Task, Sicherung): begrenzt wie beim Einlesen (höchstens 60 Teile)
      const parts = Number.isInteger(q?.textParts) && q.textParts > 0 ? Math.min(60, q.textParts) : 0;
      for (let i = 0; i < parts; i++) await db.doc(`queueText/${id}_${i}`).delete();
      await db.doc(`queue/${id}`).delete();
    },
    // Während der Sitzung (watchQueue): erledigte Website- und PDF-Aufträge gleich aufräumen, nicht erst beim nächsten Start.
    async tidyTaskLessons(list) { if (!ready) return; for (const q of Array.isArray(list) ? list : []) await tidyTask(q); },
    async retryQueue(id) {
      if (!ready) NO_DB();
      const q = await one(`queue/${id}`);
      if (!q || q.status !== "error") return; // veralteter Knopf (zweites Fenster): ein Eintrag, den ein Lauf schon wieder bearbeitet, bleibt unberührt
      if (q.type === "url" && !publicHttps(q.url)) throw { code: "bad_url", message: BAD_URL }; // z. B. aus einer eingelesenen Sicherung
      await sectionGate(q);
      { const kl = await lessonOf(one, q); if (ownBlocked(q, kl)) throw { code: "own_source", message: OWN_LESSON }; if (kl?.audience === "kids") kidsItem(q, kl, await this.readSettings().catch(() => null)); } // Kinder: vor dem Sichern prüfen (Typ, Streitthema)
      // Ein Auftrag, der die Lektion ersetzt, wird nicht freigegeben, wenn sie inzwischen eigene Bilder oder Abzweigungen hat (Prüfung 5.12.2026, Befund 1)
      const target = typeof q.lessonId === "string" && q.lessonId ? q.lessonId : ["url", "pdf"].includes(q.type) ? String(q.id ?? "") : ""; // Website und PDF: die Lektion trägt die id des Auftrags
      if (!["check", "verify"].includes(q.type) && target) {
        const l = /^[A-Za-z0-9_-]{1,80}$/.test(target) ? await one(`lessons/${target}`) : null;
        if (Array.isArray(l?.steps) && l.steps.some((st) => st && (st.image || (st.branch && !(q.keepBranches === true && ["research", "refresh"].includes(q.type)))))) throw { code: "own_parts", message: OWN_PARTS }; // keepBranches: eigene Abschnitte bleiben erhalten (whole-research.js)
      }
      if (RESEARCH_TYPES.includes(q.type)) await this.readSettings().catch(() => null); // die Quellenlisten von jetzt, nicht die vom letzten Lesen in diesem Fenster (Prüfung 7)
      // «Eigene Abschnitte behalten»: nur gültig wie in enqueue. Vor dem Wiederholen die Lektion neu sichern (sie kann seit dem Scheitern geändert sein),
      // und ganz neu schreiben lassen: ein inzwischen angehängter Abschnitt ist noch nicht belegt (Prüfung 9.12.2026, H4/S3/T10).
      const keep = q.keepBranches === true && ["research", "refresh"].includes(q.type) && typeof q.lessonId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(q.lessonId);
      // Gehört die vorhandene Sicherung schon zu einer Neufassung (Task schrieb, brach aber vor «done» ab), bleibt sie: sonst ginge das Original verloren.
      if (keep) { const [f, l] = await Promise.all([this.getFormer(q.lessonId), one(`lessons/${q.lessonId}`)]); if (l && !(f && rewroteSince(validateLesson(l).lesson, l.editedAt, f))) await this.saveFormer(q.lessonId); }
      const { error, startedAt, finishedAt, attempts, run, keepBranches: _k, ...rest0 } = q, rest = keep ? (({ ifChanged: _i, ...r }) => ({ ...r, keepBranches: true }))(rest0) : rest0; // attempts, run: Versuchszähler und Laufkennung des Tasks
      const l = await lessonOf(one, rest), item = kidsItem(fitIfChanged(rest, l), l, l?.audience === "kids" ? await this.readSettings().catch(() => null) : null); // Kinder: Altersregel von jetzt, nie das Profil aus einer Datei
      await db.doc(`queue/${id}`).set({ ...withLists(item, l), status: "open" }); // mit den Quellenlisten von jetzt
    },
    // Erledigte Einträge bleiben nicht liegen.
    async pruneQueue(queue = null) {
      if (!ready) return;
      // Prüfaufträge («check») räumt applyChecks selbst weg, sobald ihr Ergebnis in der Lektion steht – sonst ginge es hier verloren.
      const list = Array.isArray(queue) ? queue : await all("queue");
      for (const q of list) await keepReason(q); // der Grund einer Neufassung geht mit dem Eintrag nicht verloren (Punkt 1)
      for (const q of list.filter((x) => x.status === "done" && !hasResult(x))) {
        // Website und PDF: die Art der Lektion hält die App fest, auch wenn der Task sie nicht angibt. Sonst gälte eine eigene Unterlage
        // als KI-Wissen, und «Alle erneuern» schickte ihr Thema in eine Websuche (Prüfung 5.12.2026). Schon aufgeräumt (tidied): nichts mehr.
        if (TIDY[q.type] && !q.tidied && !(await tidyTask(q))) continue; // nicht gespeichert: der Auftrag bleibt für den nächsten Start (Prüfer)
        for (let i = 0; i < Math.min(Number.isInteger(q.textParts) ? q.textParts : 0, 200); i++) await db.doc(`queueText/${q.id}_${i}`).delete().catch(() => {}); // der Text eines PDF-Auftrags geht mit
        await db.doc(`queue/${q.id}`).delete();
      }
    },
    // Hinweis einer veralteten Stelle aus- oder einblenden: schreibt nur outdated.
    async setOutdatedHidden(id, index, hidden) {
      if (!ready) NO_DB();
      const l = await one(`lessons/${id}`);
      const list = Array.isArray(l?.outdated) ? l.outdated : [];
      // index zählt in der angezeigten (bereinigten) Liste: verworfene Einträge davor verschieben sie gegenüber der gespeicherten (Prüfung 5.12. Abend)
      // Jeder Roh-Eintrag trägt seine Nummer als Marke in der Adresse durch die Bereinigung: so zählt auch bei gleichlautenden Einträgen der angezeigte (Prüfer)
      const marked = l ? { ...l, outdated: list.map((x, i) => (x && typeof x === "object" && typeof x.url === "string" ? { ...x, url: `${x.url}#~ot${i}` } : x)) } : null;
      const shown = marked ? validateLesson(marked).lesson.outdated[index] : null, at = shown ? Number(/#~ot(\d+)$/.exec(shown.url)?.[1] ?? -1) : -1;
      if (at < 0) return false;
      const outdated = list.map((x, i) => { if (i !== at) return x; const { hidden: _, ...rest } = x; return hidden ? { ...rest, hidden: true } : rest; });
      await db.doc(`lessons/${id}`).update(clone({ outdated }));
      return true;
    },
    // Teil-Aktualisierung: Der Task legt sein Ergebnis im Warteschlangen-Eintrag ab; hier kommt es in die Lektion.
    // Schritte, Stand und Karten der Lektion bleiben unberührt – so bleibt auch der Fortschritt.
    applyChecks(queue = null) {
      return inTurn("checks", async () => {
        if (!ready) return [];
        const done = [], list = Array.isArray(queue) ? queue : await all("queue");
        for (const q of list) await keepReason(q); // refresh «geändert»: Grund an die neue Fassung (Punkt 1)
        for (const q of list.filter(hasResult)) {
          const r = q.result, okLesson = typeof q.lessonId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(q.lessonId);
          const fresh = okLesson ? await one(`lessons/${q.lessonId}`) : null;
          if (!fresh) { await db.doc(`queue/${q.id}`).delete(); continue; } // die Lektion gibt es nicht mehr
          // Ohne brauchbares Ergebnis bleibt die Lektion, wie sie ist, und der Eintrag zeigt den Fehler.
          // Auch ohne eine einzige neue Quelle, die als Beleg zählt (Prüfung 10): sonst stünde Unbelegtes unter «Geprüft … anhand aktueller Quellen».
          // refresh «unverändert»: nur für eine belegte, recherchierte Lektion ohne eigene Bilder, und nur mit einer in diesem Lauf gelesenen Hersteller- oder Wissenschaftsquelle (4.12.2026)
          // Prüfer, Befund 1: nur ein Auftrag mit ifChanged, nur eine belegte Lektion, und gelesen sein muss eine ihrer eigenen Hersteller- oder Wissenschaftsquellen (nicht nur eine Seite aus der Suche).
          const own = new Set((Array.isArray(fresh.sources) ? fresh.sources : []).filter((x) => x && x.check !== true && ["vendor", "science"].includes(x.kind) && isProof(x)).map((x) => normUrl(x.url)));
          const weak = q.type === "refresh" && q.ifChanged === true && r?.unchanged === true && !canSkipRewrite(validateLesson(fresh).lesson) && fresh.status === "researched" && fresh.unverified !== true && !["website", "document"].includes(fresh.sourceType); // nicht ganz belegt: neu recherchieren
          const sameOk = q.type !== "refresh" || (q.ifChanged === true && r?.unchanged === true && canSkipRewrite(validateLesson(fresh).lesson) && !hasImages(fresh) && Array.isArray(r.sources) && r.sources.some((x) => isProof(x) && ["vendor", "science"].includes(x?.kind) && own.has(normUrl(x.url))));
          if (!sameOk || !r || typeof r !== "object" || Array.isArray(r) || !Array.isArray(r.issues) || !Array.isArray(r.sources) || !r.sources.some(isProof) || fresh.unverified === true || (q.type === "verify" && fresh.sourceType !== "document")) { // verify: nur für eigene Unterlagen // eine «nicht belegte» Lektion wird neu recherchiert, nicht teilweise geprüft
            const { result, ...rest } = q;
            await db.doc(`queue/${q.id}`).set({ ...rest, status: "error", error: weak ? WEAK_STEPS : "Das Ergebnis der Prüfung war unbrauchbar." });
            continue;
          }
          const old = fresh.practice && typeof fresh.practice === "object" && !Array.isArray(fresh.practice) ? fresh.practice : {};
          // Neue Quellen zuerst: sie belegen die neuen Angaben (check: aus einer Prüfung). Die ursprünglichen belegen die Schritte und fallen nie weg;
          // die neuen nehmen nur freie Plätze (Grenze 30), Belege zuerst. Quellen einer früheren Prüfung füllen auf, was dann noch frei ist (Prüfung 14).
          // Einzige Ausnahme: Sind schon 30 ursprüngliche da, weicht die letzte für einen neuen Beleg (sonst stünde die Prüfung ohne Beleg da).
          const today = now().toISOString().slice(0, 10), known = new Map();
          const olds = (Array.isArray(fresh.sources) ? fresh.sources : []).filter((x) => x && typeof x === "object");
          // Ein neues verify ersetzt die Schrittbelege früherer Prüfungen: «nicht geprüft» zeigt den letzten Lauf (Nachprüfung N5)
          const origs = olds.filter((x) => x.check !== true), earlier = olds.filter((x) => x.check === true).map((x) => (q.type === "verify" && Array.isArray(x.supports) ? { ...x, supports: x.supports.filter((k) => !Number.isInteger(k)) } : x));
          const origUrls = new Set(origs.map((x) => x.url).filter(Boolean));
          const fresh2 = r.sources.filter((x) => /^https:\/\//.test(x?.url ?? "") && !origUrls.has(x.url)).map((x) => ({ ...x, check: true, ...(q.type === "check" && Array.isArray(x.supports) ? { supports: x.supports.filter((k) => !Number.isInteger(k)) } : {}) })); // check belegt nie Schritte, auch nicht bei einer eigenen Unterlage (Prüfung 5.12. Nachmittag, Klein)
          // refresh «unverändert»: der Beleg ist eine eigene Quelle, keine der Schritte weicht (Prüfer, Befund 4)
          const room = Math.max(fresh2.some(isProof) && q.type !== "refresh" ? 1 : 0, 30 - origs.length), news = [...fresh2.filter(isProof), ...fresh2.filter((x) => !isProof(x))].slice(0, room);
          const nSteps = Array.isArray(fresh.steps) ? fresh.steps.length : 0, tidy = (x) => (Array.isArray(x.supports) ? { ...x, supports: cleanSupports(x.supports, nSteps) } : { ...x }); // vor dem Zusammenlegen bereinigt (Prüfer, Befund 6)
          const merged = [...news, ...origs, ...earlier]
            .map(tidy).filter((x) => { const first = x.url ? known.get(x.url) : null; if (first) { first.date ||= x.date; first.kind ||= x.kind; addSupports(first, x.supports); return false; } if (x.url) known.set(x.url, x); return true; }).slice(0, 30); // doppelte Adressen zuerst weg, dann erst die Grenze von 30
          // Datum und Art einer schon bekannten Quelle füllt die Prüfung auf
          for (const x of r.sources) { const o = merged.find((m) => m.url && m.url === x?.url && m.check !== true); if (o) { o.date ||= x.date; o.kind ||= x.kind; if (!o.origin && typeof x.origin === "string") o.origin = x.origin; /* validateLesson bereinigt */ addSupports(o, (cleanSupports(x?.supports, nSteps) ?? []).filter((k) => q.type !== "check" || !Number.isInteger(k))); } } // check belegt keine Schritte (Nachprüfung N2)
          // ohne die eigene Sperrliste: sie gilt beim Anzeigen und bleibt umkehrbar; gespeichert wird kein «blocked» daraus (wie importAll, Logikprüfung 13.12.2026)
          const v = withoutOwnBlock(() => validateLesson({ ...fresh, asOf: today, issues: r.issues, practice: { requirements: r.requirements, pitfalls: r.pitfalls }, checkedAt: r.checkedAt,
            sources: merged }).lesson); // asOf heute: das Datum einer neuen Quelle darf nach dem Stand der Lektion liegen
          const seen = new Map(); // doppelte Adresse: der erste Eintrag bleibt, Datum und Art füllt der verworfene auf
          const sources = v.sources.filter((x) => { const k = x.url || `t:${x.title}`; const first = seen.get(k);
            if (first) { first.date ||= x.date; first.kind ||= x.kind; addSupports(first, x.supports); return false; } seen.set(k, x); return true; }); // höchstens 30 (validateLesson): bisherige Quellen belegen die Schritte und fallen nicht still weg
          // Gespeichert wird zu den gespeicherten (rohen) Schritten: validateLesson rechnet "supports" auf die bereinigten um, das gehört nur in die Anzeige (Prüfung 5.12. Nachmittag, Mittel 3)
          const rawSup = new Map(merged.filter((x) => x.url).map((x) => [x.url, x.supports]));
          for (const x of sources) if (x.url && rawSup.has(x.url)) { if (rawSup.get(x.url) === undefined) delete x.supports; else x.supports = rawSup.get(x.url); }
          const req = v.practice?.requirements ?? [], pit = v.practice?.pitfalls ?? [];
          const min = q.type === "refresh" ? 2 : 1; // «unverändert» sucht nur 2-mal: weniger als die Mindestzahl ersetzt die bisherigen Angaben nicht (Prüfer, Befund 3)
          const practice = { ...old, requirements: req.length >= min ? req : (old.requirements ?? []), pitfalls: pit.length >= min ? pit : (old.pitfalls ?? []) };
          const local = now(), two = (n) => String(n).padStart(2, "0"), dayOf = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
          // Ein Prüfdatum vor dem Anlegen des Auftrags kann nicht stimmen: dann gilt heute (Prüfung 8, b-5). Der frühere von Ortstag und UTC-Tag, damit die Zeitzone des Tasks nichts verwirft.
          const born = Number.isFinite(Date.parse(q.createdAt)) ? [dayOf(new Date(q.createdAt)), new Date(q.createdAt).toISOString().slice(0, 10)].sort()[0] : "";
          const checkedAt = v.checkedAt && !(born && v.checkedAt < born) ? v.checkedAt : dayOf(local);
          // Nur die geprüften Felder schreiben (Prüfung 12): eine gleichzeitige Änderung aus einem anderen Fenster (Bild, Markierung) bleibt.
          // practice nur mit den geprüften Feldern: update führt es mit dem Rest (z. B. der Anleitung) zusammen.
          // refresh «unverändert» ohne neue Probleme: die bisherigen bleiben (Prüfer, Befund 3)
          const patch = { issues: q.type === "refresh" && !v.issues.length ? validateLesson(fresh).lesson.issues : v.issues, ...(fresh.practice || req.length || pit.length ? { practice: { requirements: practice.requirements, pitfalls: practice.pitfalls } } : {}), sources, ...(Array.isArray(r.excluded) && r.excluded.length ? { excluded: mergeExcluded(r.excluded, fresh.excluded) } : {}), checkedAt, ...(fresh.building ? { building: false } : {}) };
          // Prüfung einer eigenen Unterlage: die veralteten Stellen ersetzen alle bisherigen (auch ausgeblendete); Schritte, Stand und Art bleiben.
          if (q.type === "refresh") patch.confirmedAt = patch.checkedAt; // geprüft, unverändert: Stand, Schritte und Fortschritt bleiben
          if (q.type === "verify") { const outdated = cleanOutdated(r.outdated, fresh, r.sources); Object.assign(patch, { outdated, verifiedAt: patch.checkedAt, verifyTerms: cleanTerms(q.terms), noClaim: cleanNoClaim(r.noClaim, fresh, outdated) }); } // noClaim: Schritte ohne Sachaussage (14.12.2026)
          try { await db.doc(`lessons/${q.lessonId}`).update(clone(patch)); } catch (e) { if (!gone(e)) throw e; } // inzwischen gelöscht: nichts anlegen
          done.push(q.lessonId);
          await db.doc(`queue/${q.id}`).delete();
        }
        return done;
      });
    },
    pollWatchers, wrote: (id) => wrote.has(id),
    watchLessons: (cb, onError) => watch("lessons", cb, onError),
    watchQueue: (cb, onError) => watch("queue", cb, onError),
    // Übersetzte Lektion (Prüfung 5): die Kanten dieser Lektion merken sich den Begriff, über den «Mehr zu …» die Vertiefung
    // wiederfindet (findByTitle). pairs: [[alterBegriff, neuerBegriff]]. Gibt die Zahl der umgeschriebenen Kanten zurück.
    async moveEdgeTerms(fromId, pairs) {
      const moves = new Map((Array.isArray(pairs) ? pairs : []).map(([a, b]) => [normalizeTitle(a), String(b ?? "").trim()]).filter(([a, b]) => a && b));
      if (!ready || !fromId || !moves.size) return 0;
      let n = 0;
      for (const e of await all("edges")) {
        const next = e.from === fromId ? moves.get(normalizeTitle(e.term)) : undefined;
        if (!next || next === e.term) continue;
        try { await db.doc(`edges/${e.id}`).update({ term: next }); n++; } catch (err) { if (!gone(err)) throw err; } // inzwischen gelöscht: nichts anlegen
      }
      return n;
    },
  };
}

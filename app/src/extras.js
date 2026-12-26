// Eigenes zu einer Lektion: Notizen aus Antworten, eigene Karteikarten, ausgeblendete Karten der Lektion.
// Liegt getrennt von der Lektion (Sammlung «extras»), damit eine neue Fassung der Lektion es nicht überschreibt.
import { cleanRules } from "./playground.js";
import { cardKey } from "./review.js";
import { cleanIncident } from "./incident.js";
import { sceneOf } from "./schema.js";
import { cleanLearn2, mergeLearn2, learn2Empty } from "./lernideen.js";
import { cleanOrder } from "./kids-order.js";
import { cleanShown } from "./claims.js";
import { cleanLearn4, mergeLearn4, learn4Empty } from "./ideen4.js"; // vierte Ideenrunde (16.12.2026)

export const MAX_NOTES = 40;
export const MAX_OWN_CARDS = 40;
const NOTE_TEXT = 2000, CARD_TEXT = 1000; // wie die Karten der Lektion (schema.js): sonst kürzte schon das Bearbeiten (Prüfung 14)
// Zu langer Kartentext endet an einer Satzgrenze, sonst an einem Wortende mit «…» (Prüfung 12: bisher mitten im Wort).
export const cardText = (s) => { const t = s.trim(); if (t.length <= CARD_TEXT) return t; const head = t.slice(0, CARD_TEXT);
  const dot = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? ")); if (dot >= CARD_TEXT / 2) return head.slice(0, dot + 1);
  const sp = head.lastIndexOf(" ", CARD_TEXT - 1); return `${head.slice(0, sp > CARD_TEXT / 2 ? sp : CARD_TEXT - 1).trimEnd()}…`; };
const str = (v) => (typeof v === "string" ? v : "");
const arr = (v) => (Array.isArray(v) ? v : []);
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const fail = (code, message) => { throw { code, message }; };

export const MAX_QUIZ = 8;
// Auswahlfragen zu einer Lektion (von Claude geschrieben): Frage, genau vier verschiedene Antworten, Index der richtigen, kurze Begründung.
// cleanShown (claims.js) nimmt unsichtbare Zeichen und Richtungszeichen weg; erst danach zählt, ob die Antworten verschieden sind (26.12.2026, A-4).
export function cleanQuiz(raw) {
  const out = [];
  for (const x of arr(raw)) {
    const q = cleanShown(x?.q, 300);
    if (!q || !Array.isArray(x.options) || x.options.length !== 4) continue;
    const options = x.options.map((o) => cleanShown(o, 200));
    if (options.some((o) => !o) || new Set(options).size !== 4) continue;
    if (!Number.isInteger(x.correct) || x.correct < 0 || x.correct > 3) continue;
    out.push({ q, options, correct: x.correct, why: cleanShown(x.why, 300) });
    if (out.length >= MAX_QUIZ) break;
  }
  return out;
}
// sig: Stand der Lektion, zu dem die Fragen geschrieben wurden (für den Hinweis, wenn sie sich seither geändert hat).
export const setQuiz = (extras, quiz, sig = "") => cleanExtras({ ...cleanExtras(extras), quiz, quizSig: sig });
// Kindermodus (25.12.2026): Quiz und «Selber legen» entstehen in einem Aufruf (kids-make.js).
// Eigenes Feld: das Quiz der Erwachsenen bleibt unberührt, und Kinder sehen nur Fragen mit Altersregel (Prüfung PR 311, A-2, B-4).
export const setKidsPlay = (extras, { quiz, order }, sig = "") => cleanExtras({ ...cleanExtras(extras), kids: { quiz, order, sig } });
function cleanKids(raw) {
  if (!isObj(raw) || !str(raw.sig)) return {}; // ohne Stand der Lektion gilt nichts: es könnte zu einer anderen Fassung gehören
  const quiz = cleanQuiz(raw.quiz), order = cleanOrder(raw.order);
  return quiz.length || order ? { kids: { quiz, order, sig: raw.sig.slice(0, 160) } } : {};
}

// Fingerabdruck eines Schritts (Titel und Beschriftungen seiner Tafel): Ein Übungsergebnis gilt nur für dieselbe Tafel.
// Nach «Neu erzeugen» passt es nicht mehr oder gehört zu einem Schritt an anderer Stelle.
const sigMemo = new WeakMap(); // je Lektions-Objekt (sie werden nie verändert): «Meine Momente» fragt bei jedem Zeichnen jeden Schritt ab (Prüfung 6)
export function stepSig(lesson, i) {
  const step = lesson?.steps?.[i];
  if (!step) return "";
  let memo = sigMemo.get(lesson);
  if (!memo || memo.steps !== lesson.steps) sigMemo.set(lesson, memo = { steps: lesson.steps, sigs: new Map() });
  if (!memo.sigs.has(i)) memo.sigs.set(i, computeSig(lesson, i, step));
  return memo.sigs.get(i);
}
function computeSig(lesson, i, step) {
  let labels = [];
  try { labels = sceneOf(lesson, i).elements.filter((e) => e.type === "box" || e.type === "icon").map((e) => String(e.label ?? "").trim().toLowerCase()).sort(); } catch { /* Schritt ohne Tafel */ }
  const t = JSON.stringify([String(step.title ?? "").trim().toLowerCase(), labels]);
  let x = 0; for (let k = 0; k < t.length; k++) x = (x * 31 + t.charCodeAt(k)) | 0;
  return `${t.length}.${(x >>> 0).toString(36)}`;
}
// Ergebnis für Schritt i: gespeichert mit demselben Fingerabdruck (an beliebiger Stelle) oder, bei älteren Ergebnissen ohne Fingerabdruck, an derselben Stelle.
export function drillFor(drill, kind, lesson, i) {
  const all = drill?.[kind] ?? {}, sig = stepSig(lesson, i);
  const same = Object.values(all).filter((r) => r.sig && r.sig === sig).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
  if (same) return same;
  const here = all[i];
  return here && !here.sig ? here : null;
}
// Übungsergebnisse (Lerntest 1.12.2026): letzte Runde «Aufbauen» je Schritt und letzter Störfall, damit die Fünf-Minuten-Runde gezielt wiederholt.
const isoOf = (v) => (Number.isFinite(Date.parse(str(v))) ? new Date(v).toISOString() : "");
function cleanDrill(raw) {
  if (!isObj(raw)) return null;
  const steps = (src) => { const out = {}; if (isObj(src)) for (const [k, v] of Object.entries(src)) {
    const i = Number(k);
    if (Number.isInteger(i) && i >= 0 && i < 40 && isObj(v) && Number.isInteger(v.total) && v.total > 0 && v.total <= 80 && Number.isInteger(v.hits) && v.hits >= 0 && v.hits <= v.total) out[i] = { hits: v.hits, total: v.total, at: isoOf(v.at), ...(typeof v.sig === "string" && /^[\w.]{1,40}$/.test(v.sig) ? { sig: v.sig } : {}) };
  } return out; };
  const rebuild = steps(raw.rebuild), explain = steps(raw.explain); // «Aufbauen» und «Tafel erklären» je Schritt
  const w = raw.incident?.wrong, incident = isObj(raw.incident) && Number.isInteger(w) && w >= 0 ? { wrong: Math.min(w, 20), at: isoOf(raw.incident.at) } : null;
  return Object.keys(rebuild).length || Object.keys(explain).length || incident ? { rebuild, incident, ...(Object.keys(explain).length ? { explain } : {}) } : null;
}
export function setDrill(extras, kind, data, now = new Date()) {
  const x = cleanExtras(extras), d = x.drill ?? { rebuild: {}, incident: null }, at = now.toISOString();
  const drill = kind === "rebuild" || kind === "explain" ? { ...d, [kind]: { ...(d[kind] ?? {}), [data.lessonStep]: { hits: data.hits, total: data.total, at, ...(data.sig ? { sig: data.sig } : {}) } } } : { ...d, incident: { wrong: data.wrong, at } };
  return cleanExtras({ ...x, drill });
}
// Letztes Ergebnis je Übung im Reiter «Üben» (Kacheln, Guy 7.12.2026: «3 von 4 · gestern»). Mit hits/total bei Übungen mit Punkten,
// sonst nur der Zeitpunkt («gemacht»). Geht mit der Lektion in Sicherung und Abgleich (Sammlung «extras»).
export const TILE_IDS = ["selftest", "mc", "explain", "rebuild", "explain-board", "trouble", "incident", "fade", "confuse", "draw"];
function cleanTiles(raw) {
  if (!isObj(raw)) return null;
  const out = {};
  for (const id of TILE_IDS) {
    const v = raw[id], at = isObj(v) ? isoOf(v.at) : "", t = Date.parse(at);
    if (!at || t < Date.UTC(2020, 0, 1) || t > Date.now() + 86400000) continue; // falsche Uhr oder präparierte Sicherung: ein Datum in der Zukunft schlüge jedes echte Ergebnis
    const scored = Number.isInteger(v.total) && v.total > 0 && v.total <= 100 && Number.isInteger(v.hits) && v.hits >= 0 && v.hits <= v.total;
    out[id] = { at, ...(scored ? { hits: v.hits, total: v.total } : {}) };
  }
  return Object.keys(out).length ? out : null;
}
export function setTile(extras, id, data = {}, now = new Date()) {
  const x = cleanExtras(extras);
  if (!TILE_IDS.includes(id)) return x;
  return cleanExtras({ ...x, tiles: { ...(x.tiles ?? {}), [id]: { ...data, at: now.toISOString() } } });
}
// Zwei Stände (Sicherung, anderes Gerät): je Übung gilt das jüngere Ergebnis.
const newerTiles = (a, b) => { const out = { ...(b ?? {}) }; for (const [k, v] of Object.entries(a ?? {})) if (!out[k] || v.at >= out[k].at) out[k] = v; return out; };
// Lernideen Paket 1 (9.12.2026). «Gefühl gegen Wirklichkeit»: vor einem Selbsttest die eigene Sicherheit (0 bis 100 %), danach das Ergebnis.
// Je Lektion höchstens 40 Einträge, die jüngsten; nur für die Person selbst (bleibt mit der Lektion in Sicherung und Abgleich).
export const MAX_FEEL = 40;
function cleanFeel(raw) {
  const out = [];
  for (const v of arr(raw)) {
    if (!isObj(v)) continue;
    const at = isoOf(v.at), t = Date.parse(at);
    if (!at || t < Date.UTC(2020, 0, 1) || t > Date.now() + 86400000) continue;
    if (!Number.isInteger(v.guess) || v.guess < 0 || v.guess > 100 || !Number.isInteger(v.total) || v.total < 1 || v.total > 100 || !Number.isInteger(v.hits) || v.hits < 0 || v.hits > v.total) continue;
    out.push({ at, guess: v.guess, hits: v.hits, total: v.total });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_FEEL);
}
export const addFeel = (extras, entry, now = new Date()) => { const x = cleanExtras(extras); return cleanExtras({ ...x, feel: [...(x.feel ?? []), { ...entry, at: entry?.at ?? now.toISOString() }] }); };
// «Wenn–dann-Plan»: wann und wo die Lektion wiederholt wird. day: Kalendertag (JJJJ-MM-TT, Ortszeit), ab dem der Plan in «Heute» steht.
export const PLAN_WHEN = [["tonight", "Heute Abend"], ["morning", "Morgen nach dem Kaffee"], ["weekend", "Am Wochenende"]];
export const PLAN_WHERE = [["laptop", "Am Laptop"], ["commute", "Unterwegs"], ["home", "Zu Hause"]];
const PLAN_DAY = /^\d{4}-\d{2}-\d{2}$/;
function cleanPlan(raw) {
  if (!isObj(raw) || !PLAN_WHEN.some(([k]) => k === raw.when) || !PLAN_WHERE.some(([k]) => k === raw.where) || !PLAN_DAY.test(str(raw.day))) return null;
  const at = isoOf(raw.at);
  return { when: raw.when, where: raw.where, day: raw.day, ...(at ? { at } : {}) };
}
export const setPlan = (extras, plan) => { const { plan: _, ...x } = cleanExtras(extras); return cleanExtras(plan ? { ...x, plan } : x); };
export function cleanExtras(raw) {
  const r = isObj(raw) ? raw : {};
  const noteIds = new Set();
  const noteId = (n, i) => { let id = /^[A-Za-z0-9_-]{1,40}$/.test(str(n.id)) ? n.id : `n${i}`; while (noteIds.has(id)) id += "x"; noteIds.add(id); return id.slice(0, 60); };
  const notes = arr(r.notes).filter((n) => isObj(n) && str(n.question).trim() && str(n.answer).trim()).slice(0, MAX_NOTES).map((n, i) => ({
    id: noteId(n, i),
    step: Number.isInteger(n.step) && n.step >= 0 ? n.step : 0,
    stepTitle: str(n.stepTitle).trim().slice(0, 200),
    question: n.question.trim().slice(0, 500), answer: n.answer.trim().slice(0, NOTE_TEXT),
    at: Number.isFinite(Date.parse(str(n.at))) ? new Date(n.at).toISOString() : "",
  }));
  const cardKeys = new Set(); // zwei eigene Karten mit gleicher Vorderseite teilten sich Stand und Löschen: nur die erste bleibt
  const cards = arr(r.cards).filter((c) => isObj(c) && str(c.front).trim() && str(c.back).trim())
    .map((c) => ({ front: cardText(c.front), back: cardText(c.back), ...(typeof c.from === "string" && /^c_[0-9a-f]{8}$/.test(c.from) ? { from: c.from } : {}) })) // from: geänderte Fassung dieser Karte der Lektion
    .filter((c) => { const k = cardKey(c); if (cardKeys.has(k)) return false; cardKeys.add(k); return true; }).slice(0, MAX_OWN_CARDS);
  const hidden = [...new Set(arr(r.hidden).filter((k) => typeof k === "string" && /^c_[0-9a-f]{8}$/.test(k)))].slice(0, 200);
  const quiz = cleanQuiz(r.quiz);
  const incident = cleanIncident(r.incident);
  const drill = cleanDrill(r.drill);
  const moments = cleanMoments(r.moments), ink = cleanInk(r.ink), play = cleanPlay(r.play), tiles = cleanTiles(r.tiles), feel = cleanFeel(r.feel), plan = cleanPlan(r.plan); const learn2 = cleanLearn2(r.learn2); // Lernideen Paket 2 (lernideen.js)
  const learn4 = cleanLearn4(r.learn4), l2 = learn2Empty(learn2) ? {} : { learn2 }, l4 = learn4Empty(learn4) ? {} : { learn4 };
  const more = { ...l2, ...l4, ...cleanKids(r.kids) };
  return { ...more, ...(tiles ? { tiles } : {}), ...(feel.length ? { feel } : {}), ...(plan ? { plan } : {}), ...(moments.length ? { moments } : {}), ...(ink ? { ink } : {}), ...(play ? { play } : {}), notes, cards, hidden, quiz, quizSig: quiz.length ? str(r.quizSig).slice(0, 120) : "", incident, incidentSig: incident ? str(r.incidentSig).slice(0, 120) : "", ...(drill ? { drill } : {}) };
}
// Beim Einlesen einer Sicherung: das Vorhandene bleibt, aus der Datei kommt dazu, was noch fehlt (eine ältere Datei löscht nichts Neueres).
export function mergeExtras(mine, theirs) {
  const a = cleanExtras(mine), b = cleanExtras(theirs);
  const noteKey = (n) => `${n.question}\u0000${n.answer}`, have = new Set(a.notes.map(noteKey));
  return cleanExtras({ notes: [...a.notes, ...b.notes.filter((n) => !have.has(noteKey(n)))], cards: [...a.cards, ...b.cards], hidden: [...a.hidden, ...b.hidden],
    play: a.play ?? b.play,
    kids: a.kids ?? b.kids,
    tiles: newerTiles(a.tiles, b.tiles),
    learn2: mergeLearn2(a.learn2, b.learn2),
    feel: [...(a.feel ?? []), ...(b.feel ?? []).filter((f) => !(a.feel ?? []).some((x) => x.at === f.at))], plan: a.plan ?? b.plan,
    learn4: mergeLearn4(a.learn4, b.learn4),
    ink: Object.fromEntries([...Object.entries(b.ink ?? {}).filter(([k]) => !(k in (a.ink ?? {}))), ...Object.entries(a.ink ?? {})]), // eigene Striche je Schritt: die vorhandenen gehen vor (am Ende, bleiben bei der Obergrenze)
    moments: [...(a.moments ?? []), ...(b.moments ?? []).filter((m) => !(a.moments ?? []).some((x) => x.id === m.id || momentKey(x) === momentKey(m)))].sort((x, y) => y.at.localeCompare(x.at)),
    quiz: a.quiz.length ? a.quiz : b.quiz, quizSig: a.quiz.length ? a.quizSig : b.quizSig, incident: a.incident ?? b.incident, incidentSig: a.incident ? a.incidentSig : b.incidentSig,
    // Übungsstand je Schritt zusammenführen: der eigene geht vor
    drill: { rebuild: { ...(b.drill?.rebuild ?? {}), ...(a.drill?.rebuild ?? {}) }, explain: { ...(b.drill?.explain ?? {}), ...(a.drill?.explain ?? {}) }, incident: a.drill?.incident ?? b.drill?.incident ?? null } });
}
export const isEmpty = (x) => !x || (!x.tiles && !x.feel && !x.plan && !x.ink && !x.play && !x.moments?.length && !x.notes?.length && !x.cards?.length && !x.hidden?.length && !x.quiz?.length && !x.incident && !x.drill
  && !x.kids && learn2Empty(x.learn2) && learn4Empty(x.learn4));
export const setIncident = (extras, incident, sig = "") => cleanExtras({ ...cleanExtras(extras), incident, incidentSig: sig });

// Alle Karten einer Lektion: die der Lektion ohne ausgeblendete, dann die eigenen. Eine eigene Karte mit gleicher Vorderseite ersetzt die der Lektion.
export function mergeCards(lessonCards, extras, language = "de") {
  const base = arr(lessonCards);
  if (isEmpty(extras)) return base;
  const x = cleanExtras(extras);
  const own = x.cards.map((c) => ({ front: { text: c.front, language }, back: { text: c.back, language }, own: true }));
  const gone = new Set([...x.hidden, ...own.map(cardKey)]);
  return [...base.filter((c) => !gone.has(cardKey(c))), ...own];
}

export function addNote(extras, note, now) {
  const x = cleanExtras(extras);
  const question = str(note?.question).trim(), answer = str(note?.answer).trim();
  if (!question || !answer) return x;
  if (x.notes.some((n) => n.question === question.slice(0, 500) && n.answer === answer.slice(0, NOTE_TEXT))) return x;
  if (x.notes.length >= MAX_NOTES) fail("too_many_notes", `Eine Lektion hat höchstens ${MAX_NOTES} Notizen. Lösch zuerst eine.`); // sonst fiele die älteste still weg
  let n = 0; const ids = new Set(x.notes.map((k) => k.id));
  while (ids.has(`n${now.getTime().toString(36)}${n || ""}`)) n++;
  return cleanExtras({ ...x, notes: [{ id: `n${now.getTime().toString(36)}${n || ""}`, step: note.step, stepTitle: note.stepTitle, question, answer, at: now.toISOString() }, ...x.notes] });
}
export const removeNote = (extras, id) => { const x = cleanExtras(extras); return { ...x, notes: x.notes.filter((n) => n.id !== id) }; };

const checkCard = (x, lessonCards, front, back, exceptKey) => {
  const f = str(front).trim(), b = str(back).trim();
  if (!f || !b) fail("empty_card", "Eine Karte braucht eine Vorderseite und eine Rückseite.");
  const key = cardKey({ front: f });
  if (key !== exceptKey && mergeCards(lessonCards, x).some((c) => cardKey(c) === key)) fail("duplicate_card", "Es gibt schon eine Karte mit dieser Vorderseite.");
  return { front: f, back: b };
};
export function addCard(extras, lessonCards, front, back) {
  const x = cleanExtras(extras);
  const card = checkCard(x, lessonCards, front, back, null);
  if (x.cards.length >= MAX_OWN_CARDS) fail("too_many_cards", `Eine Lektion hat höchstens ${MAX_OWN_CARDS} eigene Karten.`);
  return cleanExtras({ ...x, cards: [...x.cards, card] });
}
// key: Schlüssel der Karte, wie sie jetzt ist. Eine Karte der Lektion wird ausgeblendet und als eigene Fassung weitergeführt.
export function editCard(extras, lessonCards, key, front, back) {
  const x = cleanExtras(extras);
  const card = checkCard(x, lessonCards, front, back, key);
  const mine = x.cards.findIndex((c) => cardKey(c) === key);
  if (mine >= 0) return cleanExtras({ ...x, cards: x.cards.map((c, i) => (i === mine ? { ...card, ...(c.from ? { from: c.from } : {}) } : c)) });
  if (x.cards.length >= MAX_OWN_CARDS) fail("too_many_cards", `Eine Lektion hat höchstens ${MAX_OWN_CARDS} eigene Karten.`);
  // from: die Karte der Lektion, die diese Fassung ersetzt (sie gilt dann nicht als «ausgeblendet»)
  return cleanExtras({ ...x, hidden: [...x.hidden, key], cards: [...x.cards, { ...card, from: key }] });
}
export function removeCard(extras, lessonCards, key) {
  const x = cleanExtras(extras);
  if (x.cards.some((c) => cardKey(c) === key)) return { ...x, cards: x.cards.filter((c) => cardKey(c) !== key) };
  return arr(lessonCards).some((c) => cardKey(c) === key) ? cleanExtras({ ...x, hidden: [...x.hidden, key] }) : x;
}
// Ausgeblendet im Sinn von «wieder zeigen»: Karten der Lektion (baseCards), die es noch gibt und die keine eigene Fassung ersetzt –
// weder mit gleicher Vorderseite (nur die Rückseite geändert) noch als geänderte Vorderseite (from).
const restorable = (x, baseCards) => {
  const base = new Set(arr(baseCards).map(cardKey));
  const replaced = new Set(x.cards.flatMap((c) => [cardKey(c), ...(c.from ? [c.from] : [])]));
  return x.hidden.filter((k) => base.has(k) && !replaced.has(k));
};
export const hiddenCount = (extras, baseCards) => restorable(cleanExtras(extras), baseCards).length;
// Holt nur die zählbaren Karten zurück; Schlüssel geänderter Karten bleiben, verschwundene fallen weg.
export const restoreHidden = (extras, baseCards) => {
  const x = cleanExtras(extras), back = new Set(restorable(x, baseCards)), base = new Set(arr(baseCards).map(cardKey));
  return { ...x, hidden: x.hidden.filter((k) => !back.has(k) && base.has(k)) };
};

// «Moment merken» (Idee 7): ein Satz einer Lektion, den man wiederfinden will. sig: Fingerabdruck des Schritts (stepSig), damit der Moment nach «Neu erzeugen» seinen Schritt wiederfindet.
export const MAX_MOMENTS = 60;
const momentKey = (m) => `${m.step}\u0000${m.line}\u0000${m.text}`;
function cleanMoments(raw) {
  const seen = new Set();
  return arr(raw).filter((m) => isObj(m) && str(m.text).trim() && Number.isInteger(m.step) && m.step >= 0).map((m, i) => ({
    id: /^[A-Za-z0-9_-]{1,40}$/.test(str(m.id)) ? m.id : `m${i}`,
    step: m.step, line: Number.isInteger(m.line) && m.line >= 0 ? m.line : 0,
    text: m.text.trim().slice(0, 600), stepTitle: str(m.stepTitle).trim().slice(0, 200), sig: str(m.sig).slice(0, 40),
    at: Number.isFinite(Date.parse(str(m.at))) ? new Date(m.at).toISOString() : "",
  })).filter((m) => { const k = momentKey(m); if (seen.has(k) || seen.has(m.id)) return false; seen.add(k); seen.add(m.id); return true; }).slice(0, MAX_MOMENTS);
}
// Neuer Moment vorne; derselbe Satz ein zweites Mal ändert nichts (added: false).
export function addMoment(extras, m, now = new Date()) {
  const x = cleanExtras(extras), have = x.moments ?? [];
  const fresh = cleanMoments([{ ...m, id: `m${now.getTime().toString(36)}${have.length.toString(36)}`, at: now.toISOString() }])[0];
  if (!fresh) return { extras: x, added: false };
  // derselbe Satz desselben Schritts, auch wenn der Schritt inzwischen an anderer Stelle steht (Prüfung 6)
  if (have.some((o) => momentKey(o) === momentKey(fresh) || (!!fresh.sig && o.sig === fresh.sig && o.text === fresh.text))) return { extras: x, added: false };
  if (have.length >= MAX_MOMENTS) fail("too_many_moments", `Es sind schon ${MAX_MOMENTS} Momente gemerkt. Entferne zuerst einen.`); // sonst fiele der älteste still weg
  return { extras: cleanExtras({ ...x, moments: [fresh, ...have] }), added: true };
}
export const removeMoment = (extras, id) => { const x = cleanExtras(extras); return cleanExtras({ ...x, moments: (x.moments ?? []).filter((m) => m.id !== id) }); };
// Wo steht der Moment heute? Derselbe Schritt (Fingerabdruck) an seiner oder an anderer Stelle, und der Satz steht noch darin; sonst null.
// (Der Fingerabdruck kennt nur Titel und Beschriftungen: nach «Neu erzeugen» mit neuem Text wäre er sonst ein anderer Satz, Prüfung Paket 2.)
export const momentLine = (lesson, m, i) => { const lines = lesson?.steps?.[i]?.lines ?? []; if (lines[m.line]?.text?.trim() === m.text) return m.line; const k = lines.findIndex((l) => l?.text?.trim() === m.text); return k < 0 ? null : k; };
export function momentStep(lesson, m) {
  const n = lesson?.steps?.length ?? 0, fits = (i) => i >= 0 && i < n && (!m.sig || stepSig(lesson, i) === m.sig) && momentLine(lesson, m, i) !== null;
  if (fits(m.step)) return m.step;
  for (let i = 0; i < n; i++) if (m.sig && fits(i)) return i;
  return null;
}

// Nach dem Übersetzen (Prüfung 8, f-2): Schritt i ist derselbe geblieben, sein Fingerabdruck (Titel, Beschriftungen) und seine Sätze sind neu.
// Momente, eigene Striche und Übungsergebnisse ziehen auf den neuen Fingerabdruck um. before/after: die geprüfte Lektion vor und nach dem Übersetzen.
// Liefert die neuen Extras oder null, wenn nichts umzieht (auch wenn die Schrittfolgen nicht zueinander passen).
export function followSteps(extras, before, after) {
  const n = before?.steps?.length ?? 0;
  if (!n || n !== (after?.steps?.length ?? 0)) return null;
  const x = cleanExtras(extras), sigs = new Map();
  for (let i = 0; i < n; i++) { const a = stepSig(before, i), b = stepSig(after, i); if (a && b && a !== b && !sigs.has(a)) sigs.set(a, b); }
  const moments = (x.moments ?? []).map((m) => {
    const i = momentStep(before, m), line = i === null ? null : momentLine(before, m, i), text = line === null ? "" : String(after.steps[i]?.lines?.[line]?.text ?? "").trim();
    return text ? { ...m, step: i, line, text, stepTitle: String(after.steps[i].title ?? ""), sig: m.sig ? stepSig(after, i) : "" } : m;
  });
  const ink = x.ink ? Object.fromEntries(Object.entries(x.ink).map(([k, v]) => [sigs.get(k) ?? k, v])) : null;
  const kind = (src) => (src ? Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v.sig && sigs.has(v.sig) ? { ...v, sig: sigs.get(v.sig) } : v])) : src);
  const drill = x.drill ? { ...x.drill, rebuild: kind(x.drill.rebuild), ...(x.drill.explain ? { explain: kind(x.drill.explain) } : {}) } : null;
  const next = cleanExtras({ ...x, moments, ...(ink ? { ink } : {}), ...(drill ? { drill } : {}) });
  return JSON.stringify(next) === JSON.stringify(x) ? null : next;
}

// «Selbst zeichnen» (Ideen-Paket 3, Idee 11): eigene Striche je Schritt, gefunden über den Fingerabdruck des Schritts (stepSig).
// Elemente in Tafel-Koordinaten: { t: "pen", p: [[x, y], …] }, { t: "arrow", a: [x, y], b: [x, y] }, { t: "note", x, y, text }.
// Regler-Spielwiese (Paket 4): Regeln je Fassung der Lektion (sig), oder «keine Grössen» (none)
function cleanPlay(p) {
  if (!isObj(p) || typeof p.sig !== "string" || !p.sig) return null;
  const sig = p.sig.slice(0, 120);
  if (p.none === true) return { sig, none: true };
  const rules = cleanRules(p.rules);
  return rules ? { sig, rules } : null;
}
export const MAX_INK_STEPS = 40, MAX_INK_ITEMS = 120;
const num = (v) => (Number.isFinite(v) ? Math.round(Math.max(-50, Math.min(2000, v))) : null);
const pt = (v) => (Array.isArray(v) && num(v[0]) !== null && num(v[1]) !== null ? [num(v[0]), num(v[1])] : null);
function cleanInkItem(it) {
  if (!isObj(it)) return null;
  if (it.t === "pen") { const p = arr(it.p).map(pt).filter(Boolean).slice(0, 400); return p.some(([x, y]) => x !== p[0][0] || y !== p[0][1]) ? { t: "pen", p } : null; } // ein Tippen (nur ein Ort) ist kein Strich
  if (it.t === "arrow") { const a = pt(it.a), b = pt(it.b); return a && b ? { t: "arrow", a, b } : null; }
  if (it.t === "note") { const x = num(it.x), y = num(it.y), text = str(it.text).trim().slice(0, 120); return x !== null && y !== null && text ? { t: "note", x, y, text } : null; }
  return null;
}
function cleanInk(raw) {
  if (!isObj(raw)) return null;
  const out = Object.entries(raw).filter(([k]) => /^[0-9a-z.]{1,40}$/.test(k)).map(([k, v]) => [k, arr(v).map(cleanInkItem).filter(Boolean).slice(0, MAX_INK_ITEMS)]).filter(([, v]) => v.length).slice(-MAX_INK_STEPS); // zu viele Schritte: die zuletzt bearbeiteten bleiben
  return out.length ? Object.fromEntries(out) : null;
}
export const inkOf = (extras, sig) => (sig && extras?.ink?.[sig]) || [];
export function setInk(extras, sig, items) {
  const x = cleanExtras(extras), ink = { ...(x.ink ?? {}) };
  delete ink[sig]; if (items?.length) ink[sig] = items; // ans Ende: zuletzt bearbeitet
  return cleanExtras({ ...x, ink });
}

// Eine neue Fassung (store.resetProgress) räumt auch Eigenes auf: Kachel-Ergebnisse, Vorwissens-Check. Der Zustand des Fensters, das die
// neue Fassung auslöst, zieht nach; sonst stand an den neuen Schritten weiter «kennst du schon» (Nachprüfung 12, N-2).
export function followReset(store, state) {
  const reset = store.resetProgress.bind(store);
  store.resetProgress = async (id, opts) => {
    const had = await reset(id, opts);
    if (store.ready) await store.getExtras(id).then((x) => { state.extras = { ...state.extras, [id]: x }; }, () => {});
    return had;
  };
}

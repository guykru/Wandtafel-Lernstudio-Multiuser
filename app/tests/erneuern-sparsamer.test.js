// Erneuern sparsamer (4.12.2026): Änderungsprüfung vor dem Neuschreiben (refresh mit ifChanged), Übernahme in die App, Erneuern-Dialog.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { canSkipRewrite, lastChecked, isRecent, RECENT_DAYS, IF_CHANGED } from "../src/renew-policy.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";
import { setTrustOn } from "../src/renew-policy.js";

// Diese Tests gelten für den eingeschalteten Zustand (Schalter IF_CHANGED; aus von PR 127 bis zur erneuten Abnahme nach PR 129).
const ON = { skip: !IF_CHANGED && "IF_CHANGED aus (Abnahme 4.12.2026)" };

const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const flat = md.replace(/\s+/g, " ");
const part = () => { const a = flat.indexOf('- "refresh" mit "ifChanged": true'); return a < 0 ? "" : flat.slice(a, flat.indexOf('- "check":', a)); };

// ---------- Task-Text ----------
test("Task-Text: Änderungsprüfung nur bei refresh mit ifChanged, vor dem Schreiben", () => {
  const p = part();
  assert.ok(p.length > 500, "eigener Abschnitt im Material");
  assert.match(p, /gespeicherten Quellen der Lektion mit "kind" "vendor" oder "science" erneut ab, höchstens 5/);
  assert.match(p, /Datum der Seite, und ob die Aussagen der Lektion, die sich auf diese Seite stützen, dort noch so stehen/);
  assert.match(p, /höchstens 2 Suchen nach Neuem seit "asOf" \(ist "asOf" heute: zum aktuellen Stand\): Release Notes, Known Issues, Abkündigungen, Umbenennungen zum Thema/);
});
test("Task-Text: jede Bedingung für «unverändert» wörtlich, im Zweifel «geändert»", () => {
  const p = part();
  assert.match(p, /«Unverändert» gilt nur, wenn alles zutrifft:/);
  assert.match(p, /jede geprüfte Quelle ist erreichbar und am selben Ort \(keine Umleitung auf eine andere Seite oder ein anderes Produkt\)/);
  assert.match(p, /keine geprüfte Quelle widerspricht einer Aussage der Lektion/);
  assert.match(p, /die Suche zeigt keine Umbenennung, Abkündigung, kein geändertes Vorgehen und keine geänderte Voraussetzung, die eine Aussage der Lektion betrifft/);
  assert.match(p, /mindestens eine Quelle mit "kind" "vendor" oder "science" wurde in diesem Lauf abgerufen und gelesen/);
  assert.match(p, /Im Zweifel gilt «geändert»\./);
  assert.match(p, /Ein neueres Datum allein ohne inhaltliche Änderung zählt nicht als geändert\./);
});
test("Prüfer, Befund 2: Task-Text verlangt die Quellen der Schritte, mindestens eine Suche, und ein gescheiterter Abruf heisst «geändert»", () => {
  const p = part();
  assert.match(p, /Nur Quellen ohne "check": true; hat die Lektion mehr als 5, nimm die ersten 5 in "sources", sonst alle;/);
  assert.match(p, /Jede abgerufene gespeicherte Quelle steht in "sources" mit genau ihrer gespeicherten url\./);
  assert.match(p, /Eine Quelle, deren Abruf scheitert, ist geprüft und nicht erreichbar\./);
  assert.match(p, /Mindestens 1 und höchstens 2 Suchen nach Neuem seit "asOf"/);
});
test("Task-Text: unverändert schreibt nur result in den Eintrag, geändert schreibt wie bisher neu", () => {
  const p = part();
  assert.match(p, /Unverändert: Schreibe keine Lektion und ändere weder lessons\/\{lessonId\} noch progress\/\{lessonId\}/);
  assert.match(p, /"result": \{ "unchanged": true, "checkedAt": heute \(JJJJ-MM-TT\), "issues", "requirements", "pitfalls", "sources" \} mit denselben Regeln wie bei "check" \(in "sources" nur in diesem Lauf gelesene Seiten\)/);
  assert.match(p, /Neue bekannte Probleme, die keine Aussage der Schritte betreffen, stehen in "issues" und machen die Lektion nicht «geändert»/);
  assert.match(p, /Geändert: Schreibe die Lektion wie bei "refresh" ganz neu \(alle Regeln von "refresh" unverändert\)/);
  assert.match(p, /schon abgerufenen Seiten zählen zum Budget und werden nicht nochmals abgerufen/);
  // Schritt 5 und «Lektion» kennen den Fall
  assert.match(flat, /Bei type "check" und "verify" schreibst du "result" und status "done" mit finishedAt in einem Schreiben, ebenso bei «unverändert»[;.]/);
  assert.match(p, /Unverändert: Schreibe keine Lektion [^.]*; «Lektion» und «Lektion speichern» entfallen\./);
});
test("Task-Text: ohne ifChanged bleibt refresh wie bisher; gelöscht und eigene Bilder gelten auch bei der Prüfung", () => {
  const p = part();
  assert.match(p, /Ohne "ifChanged" läuft "refresh" wie oben/);
  assert.match(p, /gelöscht oder eigene Bilder: wie bei "research" und "refresh"/);
});

// ---------- Regeln der App ----------
const researched = (o = {}) => ({ ...sampleLesson(), status: "researched", asOf: "2026-11-01", sourceType: "research", cloud: true,
  sources: [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", date: "2026-10-01" }], ...o });
test("canSkipRewrite: nur belegte Lektionen mit Hersteller- oder Wissenschaftsquelle", ON, () => {
  assert.equal(IF_CHANGED, true);
  assert.equal(canSkipRewrite(researched()), true);
  assert.equal(canSkipRewrite(researched({ sources: [{ title: "x", url: "https://arxiv.org/abs/1", kind: "science" }] })), true);
  assert.equal(canSkipRewrite(researched({ status: "quick" })), false);
  assert.equal(canSkipRewrite(researched({ unverified: true })), false);
  assert.equal(canSkipRewrite(researched({ sources: [{ title: "x", url: "https://blog.example.com/a", kind: "expert" }] })), false, "nur Fachblog: kein Beleg");
  assert.equal(canSkipRewrite(researched({ sources: [] })), false);
  assert.equal(canSkipRewrite(researched({ sources: [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", check: true }] })), false, "nur Quellen einer Prüfung belegen die Schritte nicht");
  assert.equal(canSkipRewrite(researched({ sources: [{ title: "x", url: "http://learn.microsoft.com/a", kind: "vendor" }] })), false, "ohne https");
  assert.equal(canSkipRewrite(null), false);
});
test("lastChecked und isRecent: das jüngere von asOf und confirmedAt, 30 Tage bei Cloud-Themen, sonst 180", () => {
  assert.deepEqual(RECENT_DAYS, { cloud: 30, other: 180 });
  assert.equal(lastChecked({ asOf: "2026-11-01", confirmedAt: "2026-12-01" }), "2026-12-01");
  assert.equal(lastChecked({ asOf: "2026-11-01", confirmedAt: "2026-10-01" }), "2026-11-01");
  assert.equal(lastChecked({ asOf: "2026-11-01", confirmedAt: "Unsinn" }), "2026-11-01");
  assert.equal(lastChecked({}), "");
  const today = "2026-12-04";
  assert.equal(isRecent({ cloud: true, asOf: "2026-11-05" }, today), true);
  assert.equal(isRecent({ cloud: true, asOf: "2026-11-04" }, today), false, "30 Tage: nicht mehr jung");
  assert.equal(isRecent({ cloud: true, asOf: "2026-10-01", confirmedAt: "2026-11-20" }, today), true);
  assert.equal(isRecent({ cloud: false, asOf: "2026-06-08" }, today), true);
  assert.equal(isRecent({ cloud: false, asOf: "2026-06-07" }, today), false);
  assert.equal(isRecent({ cloud: false }, today), false, "ohne Datum: prüfen");
});

// ---------- Übernahme (applyChecks) ----------
const NOW = new Date("2026-12-04T11:00:00Z");
const result = { unchanged: true, checkedAt: "2026-12-04", issues: [{ title: "Neues Problem", text: "seit November" }], requirements: ["Neue Voraussetzung.", "Zweite Voraussetzung."], pitfalls: [{ symptom: "S2", cause: "C2", fix: "F2" }, { symptom: "S3", cause: "C3", fix: "F3" }],
  sources: [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", date: "2026-11-30" }, { title: "Known Issues", url: "https://learn.microsoft.com/b", kind: "vendor" }] };
const setup = (res = result, entry = {}, lesson = researched()) => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", lesson);
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2], cards: [{ n: 1 }] });
  db.data.set("queue/q1", { id: "q1", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "done", result: res, ...entry });
  return { db, s };
};
test("applyChecks: refresh «unverändert» übernimmt Probleme, Praxis und Prüf-Quellen und setzt confirmedAt", ON, async () => {
  const { db, s } = setup();
  const before = structuredClone(db.data.get("lessons/l1"));
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  const l = db.data.get("lessons/l1");
  assert.equal(l.confirmedAt, "2026-12-04");
  assert.equal(l.checkedAt, "2026-12-04");
  assert.deepEqual(l.issues, [{ title: "Neues Problem", text: "seit November" }]);
  assert.deepEqual(l.practice.requirements, ["Neue Voraussetzung.", "Zweite Voraussetzung."]);
  assert.deepEqual(l.steps, before.steps, "Schritte bleiben");
  assert.equal(l.asOf, "2026-11-01", "Stand bleibt");
  assert.deepEqual(l.cards, before.cards, "Karten bleiben");
  assert.equal(l.status, "researched");
  assert.ok(l.sources.some((x) => x.url === "https://learn.microsoft.com/a" && x.check !== true), "die Quelle der Schritte bleibt ohne Prüf-Markierung");
  assert.ok(l.sources.some((x) => x.url === "https://learn.microsoft.com/b" && x.check === true), "neue Quelle als Prüf-Quelle");
  assert.equal(l.sources.find((x) => x.url === "https://learn.microsoft.com/a").date, "2026-10-01", "das Datum der Quelle der Schritte bleibt");
  assert.deepEqual(db.data.get("progress/l1"), { lessonId: "l1", seen: [0, 1, 2], cards: [{ n: 1 }] }, "Fortschritt unberührt");
  assert.equal(db.data.has("queue/q1"), false);
});
test("applyChecks: keine Quelle der Lektion geht verloren, auch bei 30 Quellen", async () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ title: `Q${i}`, url: `https://learn.microsoft.com/q${i}`, kind: "vendor" }));
  const { db, s } = setup({ ...result, sources: [{ title: "Q0", url: "https://learn.microsoft.com/q0", kind: "vendor" }, { title: "Neu", url: "https://learn.microsoft.com/neu", kind: "vendor" }] }, {}, researched({ sources: many }));
  await s.applyChecks();
  const urls = db.data.get("lessons/l1").sources.map((x) => x.url);
  assert.ok(many.every((x) => urls.includes(x.url)), "alle 30 Quellen der Schritte bleiben (Prüfer, Befund 4)");
});
test("applyChecks: «unverändert» ohne Hersteller- oder Wissenschaftsquelle aus diesem Lauf → Fehler, Lektion unverändert", async () => {
  for (const res of [{ ...result, sources: [{ title: "Blog", url: "https://blog.example.com/x", kind: "expert" }] }, { ...result, sources: [] }, { ...result, issues: "x" }, { ...result, unchanged: "ja" }]) {
    const { db, s } = setup(res);
    const before = structuredClone(db.data.get("lessons/l1"));
    await s.applyChecks();
    assert.deepEqual(db.data.get("lessons/l1"), before);
    assert.equal(db.data.get("queue/q1").status, "error");
  }
});
test("applyChecks: «unverändert» bei einer Lektion, die nicht mehr belegt ist, eigene Bilder hat oder keine Recherche ist → Fehler", async () => {
  const img = researched(); img.steps[0] = { ...img.steps[0], image: { assetId: "a1" } };
  for (const lesson of [researched({ status: "quick" }), researched({ sourceType: "website" }), img]) {
    const { db, s } = setup(result, {}, lesson);
    const before = structuredClone(db.data.get("lessons/l1"));
    await s.applyChecks();
    assert.deepEqual(db.data.get("lessons/l1"), before);
    assert.equal(db.data.get("queue/q1").status, "error");
  }
});
test("applyChecks: ein gewöhnlich erledigter refresh (ohne unchanged) wird nicht angefasst", async () => {
  const { db, s } = setup(undefined, { result: undefined });
  db.data.set("queue/q1", { id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", status: "done" });
  assert.deepEqual(await s.applyChecks(), []);
  assert.equal(db.data.get("queue/q1").status, "done");
});
test("pruneQueue lässt einen refresh «unverändert» liegen, bis applyChecks ihn übernimmt; andere erledigte gehen", async () => {
  const { db, s } = setup();
  db.data.set("queue/q2", { id: "q2", type: "refresh", lessonId: "l1", status: "done" });
  await s.pruneQueue();
  assert.equal(db.data.has("queue/q1"), true);
  assert.equal(db.data.has("queue/q2"), false);
});
test("Sicherung: ein refresh «unverändert» geht mit und wird eingelesen wie eine Prüfung; ifChanged bleibt", ON, async () => {
  const { s } = setup();
  const dump = await s.exportAll();
  assert.equal(dump.queue.length, 1);
  assert.equal(dump.queue[0].result.unchanged, true);
  const db2 = fakeDb(), s2 = createStore(db2, { now: () => NOW });
  await s2.importAll(dump);
  const q = db2.data.get("queue/q1");
  assert.equal(q.type, "refresh"); assert.equal(q.status, "done"); assert.equal(q.result.unchanged, true);
  db2.data.set("lessons/l1", researched());
  assert.deepEqual(await s2.applyChecks(), ["l1"], "das Ergebnis kommt nach dem Einlesen an die Lektion");
  assert.equal(db2.data.get("lessons/l1").confirmedAt, "2026-12-04");
  // ein offener refresh mit ifChanged behält das Feld ebenfalls
  const dump2 = { ...dump, queue: [{ id: "q3", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "open" }] };
  const db3 = fakeDb(), s3 = createStore(db3, { now: () => NOW });
  await s3.importAll(dump2);
  assert.equal(db3.data.get("queue/q3").ifChanged, true);
  const dump3 = { ...dump, queue: [{ id: "q4", type: "refresh", ifChanged: "ja", lessonId: "l1", topic: "AVD", status: "open" }] };
  const db4 = fakeDb(), s4 = createStore(db4, { now: () => NOW });
  await s4.importAll(dump3);
  assert.equal(db4.data.get("queue/q4").ifChanged, undefined, "nur true");
});
test("validateLesson kennt confirmedAt (nur ein Datum)", () => {
  assert.equal(validateLesson({ ...researched(), confirmedAt: "2026-12-04" }).lesson.confirmedAt, "2026-12-04");
  assert.equal(validateLesson({ ...researched(), confirmedAt: "morgen" }).lesson.confirmedAt, "");
  assert.equal(validateLesson(researched()).lesson.confirmedAt, "");
});

test("Prüfer, Befund 1: «unverändert» nur mit ifChanged, für belegte Lektionen und mit einer eigenen Hersteller- oder Wissenschaftsquelle aus diesem Lauf", async () => {
  const cases = [
    ["nur Fachblog-Quellen", result, {}, researched({ sources: [{ title: "Blog", url: "https://blog.example.com/a", kind: "expert" }] })],
    ["nur Prüf-Quellen", result, {}, researched({ sources: [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", check: true }] })],
    ["ohne ifChanged", result, { ifChanged: undefined }, researched()],
    ["nur fremde Seiten gelesen", { ...result, sources: [{ title: "Neu", url: "https://learn.microsoft.com/neu", kind: "vendor" }] }, {}, researched()],
    ["eigene Quelle nur als Fachblog gelesen", { ...result, sources: [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "expert" }] }, {}, researched({ sources: [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "expert" }, { title: "V", url: "https://learn.microsoft.com/v", kind: "vendor" }] })],
  ];
  for (const [name, res, entry, lesson] of cases) {
    const { db, s } = setup(res, entry, lesson);
    const before = structuredClone(db.data.get("lessons/l1"));
    await s.applyChecks();
    assert.deepEqual(db.data.get("lessons/l1"), before, name);
    assert.equal(db.data.get("queue/q1").status, "error", name);
  }
});
test("Nachprüfung N1: dieselbe Adresse mit Schrägstrich, Anker oder grossem Hostnamen zählt als eigene Quelle", ON, async () => {
  for (const url of ["https://learn.microsoft.com/a/", "https://LEARN.microsoft.com/a", "https://learn.microsoft.com/a#abschnitt"]) {
    const { db, s } = setup({ ...result, sources: [{ title: "Doku", url, kind: "vendor" }] });
    assert.deepEqual(await s.applyChecks(), ["l1"], url);
    assert.equal(db.data.get("lessons/l1").confirmedAt, "2026-12-04");
  }
  const { db, s } = setup({ ...result, sources: [{ title: "Doku", url: "https://learn.microsoft.com/a/b", kind: "vendor" }] });
  await s.applyChecks();
  assert.equal(db.data.get("queue/q1").status, "error", "eine andere Seite zählt nicht");
});
test("Prüfer, Befund 3: «unverändert» dünnt «In der Praxis» und «Aktuelle Probleme» nicht aus", ON, async () => {
  const practice = { requirements: ["R1.", "R2.", "R3."], pitfalls: [{ symptom: "A", cause: "B", fix: "C" }, { symptom: "D", cause: "E", fix: "F" }], guide: [{ title: "G", action: "Tu das.", check: "Prüf das." }], guideVia: "cli" };
  const issues = [{ title: "Altes Problem", text: "noch offen" }];
  const { db, s } = setup({ ...result, issues: [], requirements: ["Nur eine."], pitfalls: [] }, {}, researched({ practice, issues }));
  await s.applyChecks();
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.practice.requirements, practice.requirements, "weniger als 2 Voraussetzungen: die bisherigen bleiben");
  assert.deepEqual(l.practice.pitfalls, practice.pitfalls);
  assert.deepEqual(l.practice.guide, practice.guide, "die Anleitung bleibt");
  assert.deepEqual(l.issues, issues, "ohne neue Probleme bleiben die bisherigen");
  assert.equal(l.confirmedAt, "2026-12-04");
  const r2 = setup({ ...result, requirements: ["N1.", "N2."], pitfalls: [{ symptom: "S", cause: "C", fix: "F" }, { symptom: "S2", cause: "C2", fix: "F2" }] }, {}, researched({ practice, issues }));
  await r2.s.applyChecks();
  assert.deepEqual(r2.db.data.get("lessons/l1").practice.requirements, ["N1.", "N2."], "ab 2 belegten Angaben: ersetzt");
  assert.deepEqual(r2.db.data.get("lessons/l1").issues, result.issues);
});

// ---------- In der Lektion ----------
import { makeDom } from "./dom.js";
import { noWait } from "./fakes.js";
import { waitFor } from "./helpers.js";
import { startApp } from "../src/app.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const VSRC = [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", date: "2026-10-01" }];
async function app({ lesson = {}, queue = [], mcp = { callTool: async () => ({ content: [{ type: "text", text: "{}" }] }) } } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-11-12", sources: VSRC, ...lesson });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, queueTask: "trig_abcdefgh" });
  for (const q of queue) db.data.set(`queue/${q.id}`, q);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, mcp })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="research"]'));
  return { win, db, $ };
}
const queued = (db) => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);

test("«Aktualisieren» bei einer belegten Lektion legt refresh mit ifChanged an, sonst ohne", ON, async () => {
  // Neue Vertrauenslogik (24.12.2026): belegt nach neuer Regel → zuerst nur prüfen; nach alter Regel bewertet → wie bisher (TRUST_TASK)
  const checked = sampleLesson().steps.map((st) => ({ ...st, claims: [{ text: st.lines[0].text, cites: [{ url: VSRC[0].url, quote: "Stelle im Text", firm: true }], checked: "2026-11-12" }] }));
  const a = await app({ lesson: { sources: [{ ...VSRC[0], grade: "primary" }], trust: 2, crossCheck: { at: "2026-11-12", checked: 5, confirmed: 5 }, steps: checked } });
  assert.equal(a.$('[data-act="research"]').textContent, "Aktualisieren");
  a.$('[data-act="research"]').click();
  await waitFor(() => queued(a.db).length === 1);
  assert.equal(queued(a.db)[0].type, "refresh"); assert.equal(queued(a.db)[0].ifChanged, true);
  const old = await app();
  setTrustOn(true); // Schalter «Gegenprüfung» ein (Standard aus)
  old.$('[data-act="research"]').click();
  await waitFor(() => queued(old.db).length === 1);
  assert.equal(queued(old.db)[0].ifChanged, undefined, "nach alter Regel bewertet: neu nach neuer Regel (Stufe 2, TRUST_TASK)");
  const b = await app({ lesson: { sources: [{ title: "Blog", url: "https://blog.example.com/a", kind: "expert" }] } });
  b.$('[data-act="research"]').click();
  await waitFor(() => queued(b.db).length === 1);
  assert.equal(queued(b.db)[0].type, "refresh"); assert.equal(queued(b.db)[0].ifChanged, undefined, "nur Fachblog: ganz neu schreiben");
  setTrustOn(false);
});
test("Kopf: «Stand … · geprüft am …, unverändert», wenn confirmedAt jünger ist als der Stand", async () => {
  const a = await app({ lesson: { confirmedAt: "2026-12-04" } });
  assert.equal(a.$("#lesson-date").textContent, "Stand 12.11.2026 · geprüft am 04.12.2026, unverändert");
  const b = await app();
  assert.equal(b.$("#lesson-date").textContent, "Stand 12.11.2026");
  const c = await app({ lesson: { confirmedAt: "2026-11-01" } });
  assert.equal(c.$("#lesson-date").textContent, "Stand 12.11.2026", "eine ältere Bestätigung zählt nicht mehr");
});
test("Nach der Prüfung «unverändert»: Meldung mit «Trotzdem neu schreiben»; der Knopf legt einen refresh ohne ifChanged an", ON, async () => {
  const a = await app();
  const shown = () => { const b = a.$('[data-act="rewrite"]'); return !!b && !b.closest("[hidden]"); };
  assert.equal(shown(), false, "vor der Prüfung kein Knopf");
  // der Task legt ein Ergebnis «unverändert» ab; die App übernimmt es in die offene Lektion
  await a.db.doc("queue/q1").set({ id: "q1", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "done", result });
  await waitFor(() => !a.db.data.has("queue/q1"), { timeout: 4000 }).catch(() => { throw new Error("q1 bleibt: " + JSON.stringify(a.db.data.get("queue/q1"))); });
  await waitFor(() => shown(), { timeout: 4000 }).catch(() => { throw new Error("kein Knopf: " + a.$("#lesson-msg").textContent + " | " + JSON.stringify(a.db.data.get("lessons/l1").confirmedAt)); });
  assert.equal(a.db.data.get("lessons/l1").confirmedAt, "2026-12-04");
  assert.equal(a.$("#rewrite-msg").textContent, "Geprüft: Die Quellen sagen dasselbe wie am 12.11.2026. Die Lektion bleibt.");
  assert.equal(a.$("#lesson-date").textContent, "Stand 12.11.2026 · geprüft am 04.12.2026, unverändert");
  assert.doesNotMatch(a.$("#lesson-msg").textContent, /Geprüft: Die Quellen/, "die Meldung steht nur einmal");
  a.$('[data-act="rewrite"]').click();
  await waitFor(() => queued(a.db).length === 1);
  const q = queued(a.db)[0];
  assert.equal(q.type, "refresh"); assert.equal(q.ifChanged, undefined); assert.equal(q.first, true);
  await waitFor(() => !shown());
  assert.ok(a.win.document.activeElement && a.win.document.activeElement !== a.win.document.body, "der Fokus geht nicht verloren");
});
test("Nach der Prüfung «unverändert» während einer Eingabe: der Knopf erscheint sofort, die Eingabe bleibt", ON, async () => {
  const a = await app();
  a.$("#ask-input").value = "Halb getippt";
  await a.db.doc("queue/q1").set({ id: "q1", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "done", result });
  await waitFor(() => { const b = a.$('[data-act="rewrite"]'); return !!b && !b.closest("[hidden]"); }, { timeout: 4000 });
  assert.equal(a.$("#ask-input").value, "Halb getippt");
  assert.equal(a.$("#rewrite-msg").textContent, "Geprüft: Die Quellen sagen dasselbe wie am 12.11.2026. Die Lektion bleibt.");
  assert.doesNotMatch(a.$("#lesson-msg").textContent, /Geprüft: Die Quellen/);
});
test("Prüfer, Befund 5: «Trotzdem neu schreiben» auch, wenn die Lektion am Tag der Prüfung geöffnet wird", async () => {
  const shown = (a) => { const b = a.$('[data-act="rewrite"]'); return !!b && !b.closest("[hidden]"); };
  const a = await app({ lesson: { confirmedAt: "2026-12-04" } });
  assert.equal(shown(a), true);
  assert.equal(a.$("#rewrite-msg").textContent, "Geprüft: Die Quellen sagen dasselbe wie am 12.11.2026. Die Lektion bleibt.");
  const b = await app({ lesson: { confirmedAt: "2026-12-03" } });
  assert.equal(shown(b), true, "Paket offene Punkte, Punkt 4: auch am Tag danach, solange der Kopf «unverändert» zeigt");
  assert.equal(b.$("#rewrite-msg").textContent, "Am 03.12.2026 geprüft: Die Quellen sagten dasselbe wie am 12.11.2026. Die Lektion blieb.");
});
test("Prüfer, Befund 7: «Trotzdem neu schreiben» bei schon wartendem Auftrag sagt, warum nichts geschieht", async () => {
  const b = await app({ lesson: { confirmedAt: "2026-12-04" }, queue: [{ id: "q9", type: "refresh", lessonId: "l1", topic: "AVD", status: "open", createdAt: NOW.toISOString() }] });
  b.$('[data-act="rewrite"]').click();
  await waitFor(() => /Für diese Lektion wartet schon ein Auftrag\./.test(b.$("#rewrite-msg").textContent));
  assert.equal(queued(b.db).length, 1);
});
test("Englisch: die neuen Texte der Lektion sind übersetzt", () => {
  for (const t of ["Für diese Lektion wartet schon ein Auftrag.", "Stand 12.11.2026 · geprüft am 04.12.2026, unverändert", "Geprüft: Die Quellen sagen dasselbe wie am 12.11.2026. Die Lektion bleibt.", "Geprüft: Die Quellen sagen dasselbe. Die Lektion bleibt.", "Trotzdem neu schreiben"])
    assert.ok(lookup(EN, EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]), t), t);
});

// ---------- «Alle Lektionen erneuern» → Wozu? ----------
import { standPlan, standSkipText } from "../src/renew-all.js";
const L2 = (id, o = {}) => ({ ...researched(), id, title: `Lektion ${id}`, topic: `Thema ${id}`, ...o });
const withImg = (l) => ({ ...l, steps: [{ ...l.steps[0], image: { assetId: "x" } }, ...l.steps.slice(1)] });
const withBranch = (l) => ({ ...l, steps: [...l.steps, { ...l.steps[0], branch: { id: "b1", question: "?" } }] });
test("standPlan: prüft nur belegte Lektionen; kürzlich geprüfte, unbelegte, eigene Bilder und wartende werden übersprungen", ON, () => {
  const today = "2026-12-04";
  const lessons = [
    L2("alt", { asOf: "2026-10-01" }),                                    // Cloud, älter als 30 Tage → prüfen
    L2("jung", { asOf: "2026-11-20" }),                                   // Cloud, jünger als 30 Tage → kürzlich
    L2("bestaetigt", { asOf: "2026-09-01", confirmedAt: "2026-11-25" }), // kürzlich bestätigt
    L2("onprem", { cloud: false, asOf: "2026-07-01" }),                   // 180 Tage → kürzlich
    L2("onprem-alt", { cloud: false, asOf: "2026-05-01" }),               // → prüfen
    L2("quick", { status: "quick", sources: [] }),                        // ohne Recherche
    L2("blog", { sources: [{ title: "Blog", url: "https://blog.example.com/a", kind: "expert" }] }), // ohne Hersteller-Quelle
    L2("doc", { sourceType: "document" }),                                 // eigene Unterlage
    withImg(L2("bild", { asOf: "2026-10-01" })),                          // eigene Bilder
    withBranch(L2("ast", { asOf: "2026-10-01" })),                        // eigene Abzweigungen
    L2("wartet", { asOf: "2026-10-01" }),                                 // schon in der Warteschlange
  ];
  const p = standPlan(lessons, { today, pending: (id) => (id === "wartet" ? { id: "q" } : null) });
  assert.deepEqual(p.check.map((l) => l.id), ["alt", "onprem-alt"]);
  assert.equal(p.total, 11);
  assert.deepEqual(p.skipped, { recent: 3, noResearch: 1, noVendor: 1, own: 1, kids: 0, images: 1, branches: 1, pending: 1, building: 0 });
  const all = standPlan(lessons, { today, pending: (id) => (id === "wartet" ? { id: "q" } : null), all: true });
  assert.deepEqual(all.check.map((l) => l.id), ["alt", "jung", "bestaetigt", "onprem", "onprem-alt"], "«Auch kürzlich geprüfte prüfen»");
  assert.equal(all.skipped.recent, 0);
});
test("standSkipText: nennt nur, was vorkommt", () => {
  assert.deepEqual(standSkipText({ recent: 19, noResearch: 6, noVendor: 0, own: 0, images: 3, branches: 0, pending: 0, building: 0 }),
    ["28 übersprungen:", "19 kürzlich geprüft", "6 ohne Recherche", "3 mit eigenen Bildern"]);
  assert.deepEqual(standSkipText({ recent: 0, noResearch: 0, noVendor: 0, own: 0, images: 0, branches: 0, pending: 0, building: 0 }), []);
  assert.deepEqual(standSkipText({ recent: 0, noResearch: 0, noVendor: 1, own: 1, images: 0, branches: 1, pending: 1, building: 1 }),
    ["5 übersprungen:", "1 ohne Hersteller- oder Wissenschaftsquelle", "1 aus einer eigenen Unterlage oder Website", "1 mit eigenen Abzweigungen", "1 schon in der Warteschlange", "1 entsteht gerade"]);
});

async function settingsBox(lessons) {
  const db = fakeDb();
  for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  db.data.set("settings/main", { voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#renew-all"));
  return { db, $, win };
}
test("Einstellungen: «Wozu?» – «Auf Stand bringen» ist Standard, nennt die Zahlen und legt refresh mit ifChanged an", ON, async () => {
  const { $, db, win } = await settingsBox([L2("alt", { asOf: "2026-10-01" }), L2("jung", { asOf: "2026-11-20" }), L2("quick", { status: "quick", sources: [] })]);
  const stand = $('input[name="renew-why"][value="stand"]'), fresh = $('input[name="renew-why"][value="fresh"]');
  assert.equal(stand.checked, true); assert.equal(fresh.checked, false);
  assert.equal($("#renew-why legend").textContent, "Wozu?");
  assert.match(stand.closest("label").textContent, /Auf Stand bringen – prüft die Quellen, schreibt nur neu, was sich geändert hat/);
  assert.match(fresh.closest("label").textContent, /Neu schreiben – jede Lektion bekommt die neuen Funktionen \(braucht viel Kontingent\)/);
  assert.equal($("#renew-stand").hidden, false); assert.equal($("#renew-fresh").hidden, true);
  assert.equal($("#renew-count").textContent, "1 von 3 Lektionen wird geprüft.");
  assert.equal($("#renew-skip").textContent, "2 übersprungen: 1 kürzlich geprüft, 1 ohne Recherche.");
  const all = $("#renew-recent");
  assert.equal(all.closest("label").textContent, "Auch kürzlich geprüfte prüfen");
  all.checked = true; all.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal($("#renew-count").textContent, "2 von 3 Lektionen werden geprüft.");
  all.checked = false; all.dispatchEvent(new win.Event("change", { bubbles: true }));
  $('[data-act="renew-check"]').click();
  await waitFor(() => [...db.data.keys()].some((k) => k.startsWith("queue/")));
  const qs = [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
  assert.equal(qs.length, 1); assert.equal(qs[0].lessonId, "alt"); assert.equal(qs[0].type, "refresh"); assert.equal(qs[0].ifChanged, true);
  await waitFor(() => /1 Lektion wird geprüft\./.test($("#renew-msg").textContent));
  // «Neu schreiben» zeigt die bisherigen zwei Wege
  fresh.checked = true; fresh.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal($("#renew-stand").hidden, true); assert.equal($("#renew-fresh").hidden, false);
  assert.ok($('#renew-fresh [data-act="renew-queue"]') && $('#renew-fresh [data-act="renew-now"]'));
});
test("Einstellungen: ohne zu prüfende Lektion ist «Prüfen» gesperrt", async () => {
  const { $ } = await settingsBox([L2("jung", { asOf: "2026-11-20" })]);
  assert.equal($("#renew-count").textContent, "Keine Lektion muss geprüft werden.");
  assert.equal($('[data-act="renew-check"]').disabled, true);
});
test("Englisch: die Texte des Dialogs sind übersetzt", () => {
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]);
  for (const t of ["Wozu?", "Auf Stand bringen – prüft die Quellen, schreibt nur neu, was sich geändert hat", "Neu schreiben – jede Lektion bekommt die neuen Funktionen (braucht viel Kontingent)",
    "Auch kürzlich geprüfte prüfen", "Prüfen", "Keine Lektion muss geprüft werden.", "1 von 3 Lektionen wird geprüft.", "12 von 40 Lektionen werden geprüft.", "28 übersprungen:", "19 kürzlich geprüft", "6 ohne Recherche", "3 mit eigenen Bildern", "1 mit eigenen Abzweigungen",
    "1 ohne Hersteller- oder Wissenschaftsquelle", "2 ohne Hersteller- oder Wissenschaftsquelle", "1 aus einer eigenen Unterlage oder Website", "2 aus eigenen Unterlagen oder Websites", "1 schon in der Warteschlange", "2 schon in der Warteschlange", "1 entsteht gerade", "2 entstehen gerade",
    "1 Lektion wird geprüft.", "3 Lektionen werden geprüft."])
    assert.ok(lookup(EN, pats, t), t);
});

test("Erneute Abnahme (4.12.2026, nach PR 129): Schalter IF_CHANGED ist an; belegte Lektion wird zuerst geprüft", () => {
  assert.equal(IF_CHANGED, true);
  const l = validateLesson(sampleLesson()).lesson;
  assert.equal(canSkipRewrite({ ...l, status: "researched", sourceType: "research", sources: [{ title: "Doku", url: "https://learn.microsoft.com/x", date: "2026-12-01", kind: "vendor" }] }), true);
});

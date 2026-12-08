// Paket offene Punkte (4.12.2026): sieben Punkte aus der Übergabe, Entscheid Guy «alle wie empfohlen».
// Plan: docs/superpowers/plans/2026-12-04-paket-offene-punkte.md. Mockups: docs/mockups/paket-offene-punkte/.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { startApp as rawApp } from "../src/app.js";
import { renderCards, renderReview } from "../src/cards.js";
import { showRound } from "../src/round.js";
import { createDrain } from "../src/queue-drain.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor, startStepwise } from "./helpers.js";

const NOW = new Date("2026-12-04T11:00:00Z");
const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const flat = md.replace(/\s+/g, " ");
const part = () => { const a = flat.indexOf('- "refresh" mit "ifChanged": true'); return a < 0 ? "" : flat.slice(a, flat.indexOf('- "check":', a)); };
const en = (t) => lookup(EN, EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]), t);
const VSRC = [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", date: "2026-10-01" }];
const researched = (o = {}) => ({ ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-11-12", sources: VSRC, ...o });

async function app({ lesson = {}, queue = [], mcp = { callTool: async () => ({ content: [{ type: "text", text: "{}" }] }) }, open = true } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", researched(lesson));
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, queueTask: "trig_abcdefgh" });
  for (const q of queue) db.data.set(`queue/${q.id}`, q);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, mcp, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  const openLesson = async () => { await waitFor(() => $('svg.map [data-id="l1"]')); $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="research"]')); };
  if (open) await openLesson();
  return { win, db, $, openLesson };
}

// ---------- Punkt 1: Grund bei «geändert» bleibt erhalten ----------
const reason = (o = {}) => ({ unchanged: false, checkedAt: "2026-12-04", changed: [{ url: "https://learn.microsoft.com/autoscale", claim: "Dynamic Autoscale ist in Preview.", finding: "Allgemein verfügbar." }], ...o });
const doneRefresh = (result) => ({ id: "q1", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "done", result });

test("P1: applyChecks hängt den Grund an die neu geschriebene Lektion (Feld changedReason)", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", researched({ asOf: "2026-12-04" }));
  db.data.set("queue/q1", doneRefresh(reason()));
  await s.applyChecks();
  assert.deepEqual(db.data.get("lessons/l1").changedReason, { at: "2026-12-04", asOf: "2026-12-04", changed: [{ url: "https://learn.microsoft.com/autoscale", claim: "Dynamic Autoscale ist in Preview.", finding: "Allgemein verfügbar." }] });
  assert.equal(db.data.has("queue/q1"), false, "gleich aufgeräumt, kein Fehler (Prüfer, Befund 3)");
  assert.ok(db.data.get("lessons/l1").changedReason, "der Grund bleibt in der Lektion");
});

test("P1: auch beim Aufräumen (App war zu) kommt der Grund in die Lektion", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", researched({ asOf: "2026-12-04" }));
  db.data.set("queue/q1", doneRefresh(reason()));
  await s.pruneQueue();
  assert.equal(db.data.has("queue/q1"), false);
  assert.equal(db.data.get("lessons/l1").changedReason?.changed.length, 1);
});

test("P1: fremde Inhalte bereinigt: höchstens 5, nur https, Längen begrenzt, eine Zeile, Unbrauchbares weg", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", researched({ asOf: "2026-12-04" }));
  const long = "x".repeat(900);
  const changed = [
    { url: "javascript:alert(1)", claim: "A", finding: "B" },
    { url: "http://example.com/a", claim: "C\nmit Umbruch", finding: "D" },
    { url: "https://learn.microsoft.com/b", claim: long, finding: long },
    "kein Objekt", { url: "https://x.example/", claim: "", finding: "" }, { claim: 5, finding: { a: 1 } },
    { url: "https://learn.microsoft.com/c", claim: "E", finding: "F" }, { url: "https://learn.microsoft.com/d", claim: "G", finding: "H" },
    { url: "https://learn.microsoft.com/e", claim: "I", finding: "J" }, { url: "https://learn.microsoft.com/f", claim: "K", finding: "L" },
  ];
  db.data.set("queue/q1", doneRefresh(reason({ changed })));
  await s.applyChecks();
  const r = db.data.get("lessons/l1").changedReason;
  assert.equal(r.changed.length, 5);
  assert.equal(r.changed[0].url, "", "javascript: weg");
  assert.equal(r.changed[1].url, "", "http weg");
  assert.equal(r.changed[1].claim, "C mit Umbruch");
  assert.ok(r.changed[2].claim.length <= 300 && r.changed[2].finding.length <= 300);
  assert.ok(r.changed.every((c) => typeof c.claim === "string" && typeof c.finding === "string" && (c.claim || c.finding)));
});

test("P1: kein Grund ohne neue Fassung (asOf älter als die Prüfung); eine spätere Fassung ohne Grund entfernt das Feld", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", researched({ asOf: "2026-11-12" }));
  db.data.set("queue/q1", doneRefresh(reason()));
  await s.applyChecks();
  assert.equal(db.data.get("lessons/l1").changedReason, undefined, "die Lektion wurde nicht neu geschrieben");
  const keep = { at: "2026-12-04", asOf: "2026-12-04", changed: [{ url: "https://learn.microsoft.com/a", claim: "A", finding: "B" }] };
  assert.deepEqual(validateLesson(researched({ asOf: "2026-12-04", changedReason: keep })).lesson.changedReason, keep, "bleibt bei derselben Fassung");
  assert.equal(validateLesson(researched({ asOf: "2026-12-09", changedReason: keep })).lesson.changedReason, undefined, "neue Fassung: weg");
});

test("P1: Sicherung nimmt den Grund mit", async () => {
  const a = fakeDb(), s = createStore(a, { now: () => NOW });
  a.data.set("lessons/l1", researched({ asOf: "2026-12-04", changedReason: { at: "2026-12-04", asOf: "2026-12-04", changed: [{ url: "https://learn.microsoft.com/a", claim: "A", finding: "B" }] } }));
  const dump = await s.exportAll();
  const b = fakeDb(), t = createStore(b, { now: () => NOW });
  await t.importAll(dump);
  const got = [...b.data.entries()].find(([k]) => k.startsWith("lessons/"))?.[1];
  assert.equal(got?.changedReason?.changed?.[0]?.claim, "A");
});

test("P1: Anzeige im Kopf: aufklappbares Abzeichen mit Aussage, Befund und Link mit Hostname; nicht in den Sätzen", async () => {
  const a = await app({ lesson: { asOf: "2026-12-04", changedReason: { at: "2026-12-04", asOf: "2026-12-04", changed: [{ url: "https://learn.microsoft.com/autoscale", claim: "Dynamic Autoscale ist in Preview.", finding: "Allgemein verfügbar." }, { url: "", claim: "B", finding: "nicht erreichbar" }] } } });
  const d = a.$("#changed-reason");
  assert.ok(d, "Abzeichen da");
  assert.equal(d.tagName, "DETAILS"); assert.equal(d.open, false, "zu, bis man es öffnet");
  assert.equal(d.querySelector("summary").textContent, "Neu geschrieben am 04.12.2026 · 2 Gründe");
  const li = d.querySelectorAll("li");
  assert.equal(li.length, 2);
  assert.match(li[0].textContent, /Lektion bisher: «Dynamic Autoscale ist in Preview\.»/);
  assert.match(li[0].textContent, /Quelle heute: Allgemein verfügbar\./);
  const link = li[0].querySelector("a");
  assert.equal(link.getAttribute("href"), "https://learn.microsoft.com/autoscale");
  assert.equal(link.textContent, "learn.microsoft.com");
  assert.equal(link.getAttribute("rel"), "noopener noreferrer");
  assert.equal(li[1].querySelector("a"), null, "ohne Adresse kein Link");
  assert.equal(a.$("#steps").contains(d), false);
  const text = JSON.stringify(validateLesson(a.db.data.get("lessons/l1")).lesson.steps);
  assert.doesNotMatch(text, /Lektion bisher/, "nichts davon in den Sätzen");
});

test("P1: ohne Grund oder bei anderer Fassung kein Abzeichen", async () => {
  const a = await app({ lesson: { asOf: "2026-12-04" } });
  assert.equal(a.$("#changed-reason"), null);
  const b = await app({ lesson: { asOf: "2026-12-05", changedReason: { at: "2026-12-04", asOf: "2026-12-04", changed: [{ url: "", claim: "A", finding: "B" }] } } });
  assert.equal(b.$("#changed-reason"), null);
});

test("P1: englische Texte", () => {
  for (const t of ["Neu geschrieben am 04.12.2026 · 2 Gründe", "Neu geschrieben am 04.12.2026 · 1 Grund", "Die Änderungsprüfung fand Aussagen, die die Quellen heute anders sagen:", "Lektion bisher:", "Quelle heute:"]) assert.ok(en(t), t);
});

// ---------- Punkt 2: «What's new» / Release Notes immer geprüft ----------
test("P2: Task-Text: eine Seite «What's new», «Release notes» oder «Known issues» ist unter den 5 geprüften", () => {
  const p = part();
  assert.match(p, /Nur Quellen ohne "check": true; hat die Lektion mehr als 5, nimm die ersten 5 in "sources", sonst alle; ist unter den übrigen solchen Quellen eine Seite «What's new», «Release notes» oder «Known issues» \(auch «Neuerungen», «Versionshinweise», «Bekannte Probleme»; im Titel oder in der Adresse\) und unter den ersten 5 keine, ersetzt sie die fünfte\./);
  // keine Bedingung gelockert
  for (const s of ["(1) jede geprüfte Quelle ist erreichbar und am selben Ort (keine Umleitung auf eine andere Seite oder ein anderes Produkt);", "(4) mindestens eine Quelle mit \"kind\" \"vendor\" oder \"science\" wurde in diesem Lauf abgerufen und gelesen.", "Im Zweifel gilt «geändert»."]) assert.ok(p.includes(s), s);
});

test("P2: die App nimmt ein «unverändert» an, dessen geprüfte Quellen die sechste («What's new») statt der fünften enthalten", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  const src = (n, extra = {}) => ({ title: `Doku ${n}`, url: `https://learn.microsoft.com/doc${n}`, kind: "vendor", date: "2026-10-01", ...extra });
  const six = [1, 2, 3, 4, 5].map((n) => src(n)).concat(src(6, { title: "What's new in Azure Virtual Desktop", url: "https://learn.microsoft.com/azure/virtual-desktop/whats-new" }));
  db.data.set("lessons/l1", researched({ sources: six }));
  const read = [six[0], six[1], six[2], six[3], six[5]];
  db.data.set("queue/q1", doneRefresh({ unchanged: true, checkedAt: "2026-12-04", issues: [], requirements: [], pitfalls: [], sources: read }));
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  assert.equal(db.data.get("lessons/l1").confirmedAt, "2026-12-04");
});

// ---------- Punkt 3: gezielter Start während «Jetzt abarbeiten» ----------
test("P3: Abarbeiten: ein hinzukommender Auftrag erhöht die Grenze der Starts (join), nichts bleibt liegen", async () => {
  let t = 0; const timers = []; const items = [{ id: "q0", st: "open" }]; const states = []; let fires = 0;
  const counts = () => ({ open: items.filter((x) => x.st === "open").length, working: items.filter((x) => x.st === "working").length, error: 0, openIds: items.filter((x) => x.st === "open").map((x) => x.id) });
  const d = createDrain({ fire: async () => { fires++; return "started"; }, counts, now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), onState: (s) => states.push(s) });
  const advance = async (ms) => { const end = t + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const x = timers[0]; if (!x || x.at > end) break; timers.shift(); t = x.at; await x.fn(); } t = end; };
  await d.start();
  for (let k = 1; k <= 5; k++) { items.push({ id: "q" + k, st: "open" }); d.join(); await d.update(); } // fünf gezielte Starts kommen dazu
  for (let i = 0; i < items.length; i++) {
    const x = items.find((y) => y.st === "open"); if (!x) break;
    x.st = "working"; await d.update(); await advance(30000); x.st = "done"; await d.update(); await advance(25000); await d.update();
  }
  assert.equal(items.filter((x) => x.st === "open").length, 0, JSON.stringify(states.at(-1)));
  assert.equal(states.at(-1).kind, "done");
  assert.equal(fires, 6);
});

test("P3: «Nur Probleme und Praxis prüfen» während des Abarbeitens startet keinen eigenen Lauf, setzt Vorrang und sagt es", async () => {
  const calls = [];
  const mcp = { callTool: async (...x) => { calls.push(x); return { payload: {} }; } };
  const a = await app({ mcp, open: false, queue: [{ id: "q0", type: "research", topic: "Anderes", status: "open", createdAt: "2026-12-04T10:00:00.000Z" }] });
  await waitFor(() => a.$('[data-act="run-queue"]') && !a.$('[data-act="run-queue"]').hidden);
  a.$('[data-act="run-queue"]').click();
  await waitFor(() => calls.length === 1);
  await a.openLesson();
  a.$('[data-act="check"]').click();
  await waitFor(() => /Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon\./.test(a.$("#lesson-msg").textContent));
  assert.equal(calls.length, 1, "kein zweiter Start");
  const q = [...a.db.data.values()].find((x) => x?.type === "check");
  assert.equal(q.first, true);
  assert.ok(en("Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon."));
});

test("P3: ohne laufendes Abarbeiten startet der gezielte Auftrag wie bisher sofort", async () => {
  const calls = [];
  const a = await app({ mcp: { callTool: async (...x) => { calls.push(x); return { payload: {} }; } } });
  a.$('[data-act="check"]').click();
  await waitFor(() => calls.length === 1);
  assert.doesNotMatch(a.$("#lesson-msg").textContent, /Abarbeiten läuft schon/);
});

// ---------- Punkt 4: «Trotzdem neu schreiben» bleibt ----------
const shown = (a) => { const b = a.$('[data-act="rewrite"]'); return !!b && !b.closest("[hidden]"); };
test("P4: «Trotzdem neu schreiben» bleibt an späteren Tagen, solange «geprüft am …, unverändert» im Kopf steht", async () => {
  const a = await app({ lesson: { confirmedAt: "2026-11-20" } });
  assert.equal(shown(a), true);
  assert.equal(a.$("#rewrite-msg").textContent, "Am 20.11.2026 geprüft: Die Quellen sagten dasselbe wie am 12.11.2026. Die Lektion blieb.");
  assert.ok(en("Am 20.11.2026 geprüft: Die Quellen sagten dasselbe wie am 12.11.2026. Die Lektion blieb."));
  const b = await app({ lesson: { confirmedAt: "2026-11-10" } });
  assert.equal(shown(b), false, "geprüft vor dem Stand: steht nicht im Kopf, kein Knopf");
});

// ---------- Punkt 5: Richtwert für Videos ----------
test("P5: «watch» zusätzlich 1 Suche und 3 Seiten", () => {
  assert.match(flat, /"watch" zusätzlich: 1 Suche, 3 Seiten\./);
  assert.doesNotMatch(flat, /"watch" zusätzlich: 1 Suche, 2 Seiten/);
});

// ---------- Punkt 7: Vorschläge aus Prüfung 16 ----------
const cards = [{ front: { text: "A?" }, back: { text: "a" } }, { front: { text: "B?" }, back: { text: "b" } }, { front: { text: "C?" }, back: { text: "c" } }];
const btn = (el, t) => [...el.querySelectorAll("button")].find((b) => b.textContent === t);
test("P7a: Karteikarten: «Zurück» auf der ersten und «Weiter» auf der letzten Karte gesperrt; der Fokus bleibt", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  renderCards(el, cards, {});
  assert.equal(btn(el, "Zurück").getAttribute("aria-disabled"), "true");
  assert.equal(btn(el, "Weiter").getAttribute("aria-disabled"), "false");
  btn(el, "Weiter").click(); btn(el, "Weiter").focus(); btn(el, "Weiter").click();
  assert.equal(el.querySelector(".count").textContent, "Karte 3 von 3");
  assert.equal(btn(el, "Weiter").getAttribute("aria-disabled"), "true");
  assert.equal(btn(el, "Zurück").getAttribute("aria-disabled"), "false");
  btn(el, "Weiter").click();
  assert.equal(w.document.activeElement, btn(el, "Weiter"), "Fokus bleibt auf dem gesperrten Knopf");
  assert.equal(el.querySelector(".count").textContent, "Karte 3 von 3");
  const one = w.document.createElement("div"); renderCards(one, cards.slice(0, 1), {});
  assert.equal(btn(one, "Weiter").getAttribute("aria-disabled"), "true");
});

test("P7b: Wiederholen: nach «Gewusst» steht und hört man, wann die Karte wiederkommt", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  renderReview(el, cards, { due: [0, 1], onRate: (i, ok) => (ok ? "2026-12-07T10:00:00.000Z" : "2026-12-04T11:00:00.000Z") });
  btn(el, "Antwort zeigen").click(); btn(el, "Gewusst").click();
  const m = el.querySelector(".review-next");
  assert.ok(m, "Zeile da");
  assert.equal(m.getAttribute("role"), "status");
  assert.equal(m.textContent, "Gewusst. Die Karte kommt am Mo, 07.12. wieder.");
  assert.ok(en(m.textContent), "englisch");
  btn(el, "Antwort zeigen").click();
  assert.equal(el.querySelector(".review-next").textContent, "", "beim Aufdecken der nächsten Karte weg");
  btn(el, "Nochmals").click();
  assert.equal(el.querySelector(".review-next").textContent, "", "nach «Nochmals» kein Termin");
});

test("P7c: Fünf-Minuten-Runde: «Nochmals» bringt die Karte in derselben Runde wieder", async () => {
  const w = makeDom('<!DOCTYPE html><body><div id="root"></div></body>'); const doc = w.document;
  const h = (tag, props = {}, ...children) => { const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? "" : String(v)); }
    for (const c of children) if (c) n.appendChild(typeof c === "string" ? doc.createTextNode(c) : c); return n; };
  const view = doc.getElementById("root"), rated = [];
  const card = (f) => ({ kind: "card", lessonId: "l1", key: f, title: "AVD", card: { front: { text: f }, back: { text: f.toLowerCase() } } });
  showRound({ h, doc, view, store: { rateCard: async (...x) => { rated.push(x); } }, now: () => NOW }, [card("A?"), card("B?")], { onExit: () => {} });
  btn(view, "Runde starten").click();
  assert.match(view.textContent, /Karte 1 von 2/);
  btn(view, "Umdrehen").click(); btn(view, "Nochmals").click();
  await waitFor(() => /Karte 2/.test(view.textContent));
  assert.match(view.querySelector("#round .msg").textContent, /Nochmals: Die Karte kommt in dieser Runde wieder\./);
  assert.match(view.textContent, /Karte 2 von 3/, "der Zähler wächst um 1");
  btn(view, "Umdrehen").click(); btn(view, "Gewusst").click();
  await waitFor(() => /Karte 3 von 3/.test(view.textContent));
  assert.equal(view.querySelector(".round-big").textContent, "A?", "dieselbe Karte nochmals");
  assert.ok(en("Nochmals: Die Karte kommt in dieser Runde wieder."));
});

test("P7d: Probehören: «Stopp» und «spielt …», danach wieder «Probehören»; Stopp hält an", async () => {
  let release = null; const tts = { stopped: 0, onLine() {}, onState() {}, async speak() { await new Promise((r) => { release = r; }); }, stop() { tts.stopped++; release?.(); }, pause() {}, resume() {} };
  const db = fakeDb(); db.data.set("lessons/l1", researched()); db.data.set("settings/main", { voice: "claude", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); win.location.hash = "#profil";
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, tts, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('[data-act="preview-claude-voice"]'));
  const b = $('[data-act="preview-claude-voice"]');
  b.click();
  await waitFor(() => b.textContent === "Stopp");
  assert.equal($("#claude-voice-state").textContent, "spielt …");
  assert.equal($("#claude-voice-state").getAttribute("role"), "status");
  b.click();
  await waitFor(() => b.textContent === "Probehören");
  assert.ok(tts.stopped >= 1, "angehalten");
  assert.equal($("#claude-voice-state").textContent, "");
  for (const t of ["Stopp", "spielt …"]) assert.ok(en(t), t);
});

test("P7d: abgelehnte Stimme: der Hinweis nennt ihren Namen", async () => {
  const { createVoice } = await import("../src/voice.js");
  const { fakeTts, fakeSynth, FakeUtterance } = await import("./fakes.js");
  const notes = [];
  const v = createVoice({ tts: fakeTts({ fail: "invalid_argument" }), synth: fakeSynth(), Utterance: FakeUtterance, mode: "claude", wait: noWait, onNotice: (c, i) => notes.push([c, i]) });
  await v.speak([{ text: "Test", language: "de" }], { mode: "claude", claudeVoice: "airy", probe: true });
  assert.deepEqual(notes, [["probe", { voice: "airy" }]]);
  const { probeText } = await import("../src/messages.js");
  assert.equal(probeText("airy"), "Die natürliche Stimme «Luftig» ist gerade nicht erreichbar oder am Limit. Probehören geht später wieder.");
  assert.ok(en(probeText("airy")));
});

// ---------- Befunde des Prüfers ----------
test("Prüfer, Befund 1: erledigt ein Lauf den vorgezogenen Auftrag, gilt das als Fortschritt – kein «Stillstand», der übrige kommt danach", async () => {
  let t = 0; const timers = []; const items = [{ id: "A", st: "open" }]; const states = []; let fires = 0;
  const counts = () => ({ open: items.filter((x) => x.st === "open").length, working: items.filter((x) => x.st === "working").length, error: 0, openIds: items.filter((x) => x.st === "open").map((x) => x.id) });
  const d = createDrain({ fire: async () => { fires++; return "started"; }, counts, now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), onState: (s) => states.push(s.kind) });
  const advance = async (ms) => { const end = t + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const x = timers[0]; if (!x || x.at > end) break; timers.shift(); t = x.at; await x.fn(); } t = end; };
  await d.start();
  items.push({ id: "B", st: "open" }); d.join(); await d.update();
  items[1].st = "working"; await d.update(); await advance(30000); items[1].st = "done"; await d.update(); await advance(25000); await d.update();
  assert.ok(!states.includes("stalled"), states.join(","));
  assert.equal(fires, 2, "Folgestart für A");
});

test("Prüfer, Befund 2: endet das Abarbeiten, bevor der vorgezogene Auftrag drankam, bietet die Lektion «Jetzt starten» an", async () => {
  const calls = [];
  const mcp = { callTool: async (...x) => { calls.push(x); return { payload: {} }; } };
  const a = await app({ mcp, open: false, queue: [{ id: "q0", type: "research", topic: "Anderes", status: "open", createdAt: "2026-12-04T10:00:00.000Z" }] });
  await waitFor(() => a.$('[data-act="run-queue"]') && !a.$('[data-act="run-queue"]').hidden);
  a.$('[data-act="run-queue"]').click();
  await waitFor(() => calls.length === 1);
  await a.openLesson();
  a.$('[data-act="research"]').click();
  await waitFor(() => /Abarbeiten läuft schon/.test(a.$("#lesson-msg").textContent));
  a.win.location.hash = "#karte";
  await waitFor(() => a.$('[data-act="run-queue"]')?.textContent === "Abarbeiten anhalten");
  a.$('[data-act="run-queue"]').click(); // anhalten
  await a.openLesson();
  await waitFor(() => a.$('[data-act="research"]').textContent === "Jetzt starten");
  assert.equal(a.$('[data-act="research"]').getAttribute("aria-disabled"), "false");
});

test("Prüfer, Befund 3: der Grund hängt nicht an einer späteren Fassung; der Eintrag wird nach dem Übernehmen entfernt", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", researched({ asOf: "2026-12-04" }));
  db.data.set("queue/q1", doneRefresh(reason()));
  await s.applyChecks();
  assert.equal(db.data.has("queue/q1"), false);
  const { changedReason, ...later } = db.data.get("lessons/l1"); void changedReason;
  db.data.set("lessons/l1", { ...later, title: "Neue Fassung ohne Grund" }); // dieselbe Sitzung, «Gründlich recherchieren» schreibt neu
  db.data.set("queue/q2", { id: "q2", type: "check", lessonId: "l9", status: "open" });
  await s.applyChecks();
  assert.equal(db.data.get("lessons/l1").changedReason, undefined);
});

test("Prüfer, Befund 4: «Trotzdem neu schreiben» nicht bei Lektionen mit eigenen Bildern", async () => {
  const l = researched({ confirmedAt: "2026-11-20" });
  l.steps = [{ ...l.steps[0], image: { assetId: "bild1" } }, ...l.steps.slice(1)];
  const a = await app({ lesson: l });
  assert.equal(shown(a), false);
});

test("Prüfer, Befund 6: Adresse im Grund nur öffentlich (kein localhost, keine IP); Steuer- und Richtungszeichen weg", () => {
  const r = validateLesson(researched({ asOf: "2026-12-04", changedReason: { at: "2026-12-04", asOf: "2026-12-04", changed: [
    { url: "https://localhost/a", claim: "A\u202Eb", finding: "B\u0007c" }, { url: "https://10.0.0.1/x", claim: "C", finding: "D" }] } })).lesson.changedReason;
  assert.equal(r.changed[0].url, ""); assert.equal(r.changed[1].url, "");
  assert.equal(r.changed[0].claim, "A b"); assert.equal(r.changed[0].finding, "B c");
});

test("Prüfer, Befund 7: «Nochmals» in der Runde bringt eine Karte nur einmal zurück", async () => {
  const w = makeDom('<!DOCTYPE html><body><div id="root"></div></body>'); const doc = w.document;
  const h = (tag, props = {}, ...children) => { const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? "" : String(v)); }
    for (const c of children) if (c) n.appendChild(typeof c === "string" ? doc.createTextNode(c) : c); return n; };
  const view = doc.getElementById("root");
  showRound({ h, doc, view, store: { rateCard: async () => {} }, now: () => NOW }, [{ kind: "card", lessonId: "l1", key: "A?", title: "AVD", card: { front: { text: "A?" }, back: { text: "a" } } }, { kind: "card", lessonId: "l1", key: "B?", title: "AVD", card: { front: { text: "B?" }, back: { text: "b" } } }], { onExit: () => {} });
  btn(view, "Runde starten").click();
  for (const want of [/Karte 2 von 3/, /Karte 3 von 4/, /Karte 4 von 4/, /Fertig nach/]) { btn(view, "Umdrehen").click(); btn(view, "Nochmals").click(); await waitFor(() => want.test(view.textContent)); }
});

test("Nachprüfung: beim Abarbeiten wird jede Minute nachgesehen – startet kein Lauf, endet es nach 10 Minuten mit «Stillstand», auch ohne Änderung der Warteschlange", async () => {
  let t = NOW.getTime();
  const polls = [], orig = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...x) => { if (ms === 60000) { polls.push(fn); return { unref() {} }; } return orig(fn, ms, ...x); };
  try {
    const db = fakeDb(); db.data.set("lessons/l1", researched());
    db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, queueTask: "trig_abcdefgh" });
    db.data.set("queue/q0", { id: "q0", type: "research", topic: "Anderes", status: "open", createdAt: "2026-12-04T10:00:00.000Z" });
    const mcp = { callTool: async () => ({ payload: {} }) };
    const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
    await startStepwise(rawApp, { claude: { use: async (n) => ({ db, mcp, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date(t), wait: noWait, shrink: async (f) => f });
    const $ = (s) => win.document.querySelector(s);
    await waitFor(() => $('[data-act="run-queue"]') && !$('[data-act="run-queue"]').hidden);
    $('[data-act="run-queue"]').click();
    await waitFor(() => $('[data-act="run-queue"]').textContent === "Abarbeiten anhalten");
    await waitFor(() => polls.length > 0);
    t += 11 * 60000;
    polls.at(-1)();
    await waitFor(() => $('[data-act="run-queue"]').textContent !== "Abarbeiten anhalten");
  } finally { globalThis.setTimeout = orig; }
});

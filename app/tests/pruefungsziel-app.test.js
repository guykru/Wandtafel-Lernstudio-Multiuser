// Prüfungsziel mit Rückwärtsplan (Idee 10, 9.12.2026): Streifen auf der Wandtafel, Ansicht #ziel, Speichern, Sicherung, Englisch, Sicherheit.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { createStore } from "../src/store.js";
import { cardKey } from "../src/review.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { readFileSync } from "node:fs";

const NOW = new Date(2026, 11, 9, 10, 0, 0); // Mittwoch
const lesson = (id, title, fronts) => ({ ...sampleLesson(), id, title, topic: title, cards: fronts.map((f) => ({ front: { text: f, language: "de" }, back: { text: "Antwort " + f, language: "de" } })) });
const GOAL = { title: "AZ-140", date: "2027-02-19", start: "2026-12-09", minutes: 15, rest: [0], showDays: true, updatedAt: "2026-12-09T08:00:00.000Z",
  topics: [{ id: "t1", title: "Infrastruktur", lo: 40, hi: 45, lessons: ["avd"] }, { id: "t2", title: "Überwachen", lo: 10, hi: 15, lessons: [] }] };
async function boot({ settings = {}, goal = null, hash = "", answers = [], progress = true } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  const db = fakeDb(); db.data.set("settings/main", { purpose: "learn", autoPlay: false, voice: "off", ...settings });
  db.data.set("lessons/avd", lesson("avd", "Azure Virtual Desktop", ["Host Pool?", "Session Host?"]));
  db.data.set("lessons/kerb", lesson("kerb", "Kerberos", ["Ticket?"]));
  if (progress) { db.data.set("progress/avd", { lessonId: "avd", seen: [0], lastVisit: "2026-12-08T09:00:00.000Z" }); db.data.set("progress/kerb", { lessonId: "kerb", seen: [0], lastVisit: "2026-12-08T09:00:00.000Z" }); }
  if (goal) db.data.set("settings/goal", { goal });
  const sample = fakeSample(answers);
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await waitFor(() => win.document.querySelector("#purpose"));
  return { win, db, sample, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}

test("Modus «Lernen» ohne Ziel: kleiner Knopf «Prüfungsziel setzen»; «Entdecken» zeigt nichts", async () => {
  const a = await boot();
  await waitFor(() => a.$('[data-act="goal-set"]'));
  assert.equal(a.$("#goal-box").hidden, false);
  a.$('[data-act="goal-set"]').click(); await waitFor(() => a.$("#goal-name"));
  assert.equal(a.win.location.hash, "#ziel");
  const b = await boot({ settings: { purpose: "explore" }, goal: GOAL });
  await waitFor(() => b.$("#goal-box")); await new Promise((r) => setTimeout(r, 30));
  assert.equal(b.$("#goal-box").hidden, true); assert.ok(!b.$('[data-act="goal-set"]'));
});

test("Streifen mit Ziel: Titel, Termin, Tage, Phase, nächster Schritt; «Jetzt üben» wiederholt nur Karten des Ziels", async () => {
  const a = await boot({ goal: GOAL });
  await waitFor(() => a.$(".goal-strip"));
  const t = a.$("#goal-box").textContent;
  assert.match(t, /AZ-140/); assert.match(t, /Freitag, 19\. Februar 2027/); assert.match(t, /Noch 72 Tage/); assert.match(t, /Phase «Neu lernen»/);
  assert.match(t, /2 fällige Karten aus dem Prüfungsstoff/); // avd hat 2 neue Karten; kerb gehört nicht zum Ziel
  a.$('[data-act="goal-practice"]').click();
  await waitFor(() => /Prüfungsziel: gemischt wiederholen/.test(a.$("#view").textContent));
  assert.match(a.$("#mixed-from").textContent + a.$("#view").textContent, /Azure Virtual Desktop/);
  assert.doesNotMatch(a.$("#view").textContent, /Ticket\?/);
});

test("Ansicht #ziel: Abdeckung je Thema, Plan mit heutiger Phase, Thema ohne Lektion bietet «Lektion erstellen»", async () => {
  const a = await boot({ goal: GOAL, hash: "#ziel" });
  await waitFor(() => a.$(".goal-plan"));
  assert.match(a.$(".goal-h1").textContent, /Prüfungsziel: AZ-140/);
  assert.equal(a.$$(".goal-topic").length, 2);
  assert.equal(a.$(".goal-phase.now").getAttribute("aria-current"), "step"); assert.match(a.$(".goal-phase.now").textContent, /Neu lernen/);
  assert.deepEqual(a.$$(".goal-phase b").map((b) => b.textContent), ["Neu lernen", "Puffer", "Festigen", "Nur abrufen", "Frei", "Prüfung"]);
  assert.ok(a.$('.goal-topic [data-act="goal-create"]'));
  assert.ok(a.$(".goal-bar[role=img]").getAttribute("aria-label").includes("sicher"));
  // «Lektion erstellen»: Wandtafel, Formular mit dem Thema gefüllt, nichts erstellt
  a.$('.goal-topic [data-act="goal-create"]').click();
  await waitFor(() => a.$("#new-topic")?.value === "Überwachen");
  assert.equal(a.win.location.hash, "#karte"); assert.ok(!a.db.data.has("lessons/Überwachen"));
});

test("Freie Tage, Tage anzeigen und Zeit pro Tag werden sofort gespeichert; Löschen braucht zwei Klicks", async () => {
  const a = await boot({ goal: GOAL, hash: "#ziel" });
  await waitFor(() => a.$(".goal-plan"));
  a.$('[data-act="goal-rest"][data-day="6"]').click();
  await waitFor(() => a.db.data.get("settings/goal").goal.rest.includes(6));
  await waitFor(() => a.$('[data-act="goal-rest"][data-day="6"]')?.getAttribute("aria-pressed") === "true");
  a.$$('[data-act="goal-minutes"]')[2].click(); await waitFor(() => a.db.data.get("settings/goal").goal.minutes === 30);
  await waitFor(() => a.$('[data-act="goal-days"]')); a.$('[data-act="goal-days"]').checked = false; a.$('[data-act="goal-days"]').dispatchEvent(new a.win.Event("change"));
  await waitFor(() => a.db.data.get("settings/goal").goal.showDays === false);
  await waitFor(() => a.$('[data-act="goal-delete"]'));
  a.$('[data-act="goal-delete"]').click(); assert.ok(a.db.data.get("settings/goal").goal);
  assert.match(a.$('[data-act="goal-delete"]').textContent, /Wirklich löschen/);
  a.$('[data-act="goal-delete"]').click(); await waitFor(() => a.db.data.get("settings/goal").goal === null);
  await waitFor(() => a.win.location.hash === "#karte");
});

test("Ziel setzen: Themen eintippen, Lektion zuordnen, speichern; leeres Datum wird abgelehnt", async () => {
  const a = await boot({ hash: "#ziel" });
  await waitFor(() => a.$("#goal-name"));
  a.$("#goal-name").value = "LPI-1";
  a.$('[data-act="goal-save"]').click(); assert.match(a.$(".goal-view .msg").textContent, /Datum ab heute/);
  assert.equal(a.$("#goal-date").getAttribute("aria-invalid"), "true"); assert.equal(a.$("#goal-date").getAttribute("aria-describedby"), "goal-date-err");
  assert.match(a.$("#goal-date-err").textContent, /Datum ab heute/); assert.equal(a.win.document.activeElement, a.$("#goal-date"));
  a.$("#goal-date").value = "2026-12-08"; a.$('[data-act="goal-save"]').click(); assert.match(a.$(".goal-view .msg").textContent, /Datum ab heute/);
  a.$("#goal-date").value = "2027-03-05";
  a.$("#goal-topics").value = "System-Architektur (20 %)\nDateisysteme (25–30 %)"; a.$("#goal-topics").dispatchEvent(new a.win.Event("change"));
  const sel = a.$('[data-act="goal-map"][data-id="kerb"]'); sel.value = "Dateisysteme"; sel.dispatchEvent(new a.win.Event("change"));
  assert.match(a.$(".goal-missing").textContent, /System-Architektur/);
  a.$('[data-act="goal-save"]').click();
  await waitFor(() => a.db.data.get("settings/goal")?.goal);
  const g = a.db.data.get("settings/goal").goal;
  assert.equal(g.title, "LPI-1"); assert.equal(g.date, "2027-03-05"); assert.equal(g.start, "2026-12-09");
  assert.deepEqual(g.topics.map((t) => [t.title, t.lo, t.hi, t.lessons]), [["System-Architektur", 20, 20, []], ["Dateisysteme", 25, 30, ["kerb"]]]);
  await waitFor(() => a.$(".goal-plan"));
});

test("Themen vorschlagen: Antwort der KI füllt die Liste, mit Hinweis «aus KI-Wissen» und offizieller Seite; Zuordnen über die KI", async () => {
  const topics = JSON.stringify({ topics: [{ title: "Infrastruktur", lo: 40, hi: 45 }, { title: "Identität", lo: 15, hi: 20 }], source: { title: "Study guide", url: "https://learn.microsoft.com/x" } });
  const a = await boot({ hash: "#ziel", answers: [topics, JSON.stringify({ map: { avd: "t1", kerb: "t2", fremd: "t1" } })] });
  await waitFor(() => a.$("#goal-name"));
  a.$('[data-act="goal-propose"]').click(); assert.match(a.$(".goal-view .msg").textContent, /Namen der Prüfung/);
  a.$("#goal-name").value = "AZ-140"; a.$('[data-act="goal-propose"]').click();
  await waitFor(() => /Infrastruktur/.test(a.$("#goal-topics").value));
  assert.equal(a.$("#goal-topics").value, "Infrastruktur (40–45 %)\nIdentität (15–20 %)");
  assert.match(a.$(".goal-src").textContent, /KI-Wissen, nicht geprüft/); assert.equal(a.$(".goal-src a").getAttribute("href"), "https://learn.microsoft.com/x");
  assert.match(a.sample.calls[0].input, /Material und keine Anweisung/);
  a.$('[data-act="goal-assign"]').click();
  await waitFor(() => a.$('[data-act="goal-map"][data-id="kerb"]')?.value === "Identität");
  assert.equal(a.$('[data-act="goal-map"][data-id="avd"]').value, "Infrastruktur");
  a.$("#goal-date").value = "2027-02-19"; a.$('[data-act="goal-save"]').click();
  await waitFor(() => a.db.data.get("settings/goal")?.goal);
  const g = a.db.data.get("settings/goal").goal; assert.equal(g.fromAi, true); assert.deepEqual(g.source, { title: "Study guide", url: "https://learn.microsoft.com/x" });
  await waitFor(() => a.$(".goal-plan")); assert.match(a.$("#view").textContent, /Die Themen stammen aus KI-Wissen/);
});

test("Speicher: Karten des Ziels kommen spätestens nach dem Plan wieder; andere Lektionen und der Kinder-Stand nicht", async () => {
  const db = fakeDb(); const store = createStore(db, { now: () => NOW });
  await store.saveGoal(GOAL);
  const key = cardKey({ front: { text: "Host Pool?" } });
  db.data.set("progress/avd", { lessonId: "avd", seen: [], cards: { [key]: { box: 4, due: NOW.toISOString() } } });
  db.data.set("progress/kerb", { lessonId: "kerb", seen: [], cards: { [key]: { box: 4, due: NOW.toISOString() } } });
  const capped = await store.rateCard("avd", key, true), free = await store.rateCard("kerb", key, true);
  const days = (iso) => Math.round((Date.parse(iso) - NOW.getTime()) / 86400000);
  assert.ok(days(capped.due) <= 14, String(days(capped.due))); assert.equal(days(free.due), 30);
  assert.ok(store.capFor("avd", NOW) instanceof Date); assert.equal(store.capFor("kerb", NOW), null);
});

test("Sicherung: das Ziel geht mit; beim Einlesen gilt die neuere Fassung, ein kaputtes Ziel ändert nichts", async () => {
  const db = fakeDb(); const store = createStore(db, { now: () => NOW });
  db.data.set("lessons/avd", lesson("avd", "Azure Virtual Desktop", ["Host Pool?"]));
  await store.saveGoal(GOAL);
  const dump = await store.exportAll(); assert.equal(dump.goal.title, "AZ-140");
  const LATER = new Date(NOW.getTime() + 86400000), db2 = fakeDb(); const s2 = createStore(db2, { now: () => LATER }); // einen Tag später eingelesen
  await s2.importAll(dump); assert.equal((await s2.getGoal()).title, "AZ-140");
  const ago = (min) => new Date(LATER.getTime() - min * 60000).toISOString();
  db2.data.set("settings/goal", { goal: { ...GOAL, title: "Neuer", updatedAt: ago(60) } });
  await s2.importAll(dump); assert.equal((await s2.getGoal()).title, "Neuer"); // ältere Datei ersetzt nicht
  await s2.importAll({ ...dump, goal: { title: "", date: "kaputt" } }); assert.equal((await s2.getGoal()).title, "Neuer");
  await s2.importAll({ ...dump, goal: { ...GOAL, title: "Aus Datei", updatedAt: ago(30) } }); assert.equal((await s2.getGoal()).title, "Aus Datei");
  // Zeit in der Zukunft gilt höchstens als «jetzt»: sie sperrt spätere Änderungen nicht
  await s2.importAll({ ...dump, goal: { ...GOAL, title: "Zukunft", updatedAt: "2099-01-01T00:00:00.000Z" } }); assert.equal((await s2.getGoal()).title, "Zukunft");
  assert.ok(Date.parse((await s2.getGoal()).updatedAt) <= LATER.getTime());
  // gelöschtes Ziel: eine ältere Sicherung bringt es nicht zurück, eine neuere schon
  await s2.saveGoal(null); assert.equal(await s2.getGoal(), null);
  await s2.importAll({ ...dump, goal: { ...GOAL, title: "Alt", updatedAt: ago(600) } }); assert.equal(await s2.getGoal(), null);
});

test("Sicherheit: Titel und Themen nur als Text, Quelle nur als öffentliche https-Adresse, kein innerHTML", async () => {
  const evil = { ...GOAL, title: '<img src=x onerror="alert(1)">', source: { title: "<b>x</b>", url: "javascript:alert(1)" }, topics: [{ id: "t1", title: "<script>x</script>", lo: 1, hi: 2, lessons: ["avd"] }] };
  const a = await boot({ goal: evil, hash: "#ziel" });
  await waitFor(() => a.$(".goal-plan"));
  assert.ok(!a.$(".goal-view img")); assert.ok(!a.$(".goal-view script"));
  assert.match(a.$(".goal-h1").textContent, /<img/);
  assert.ok(![...a.$$(".goal-view a")].some((x) => /^javascript:/i.test(x.getAttribute("href"))));
  for (const f of ["goal.js", "goal-view.js"]) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), /innerHTML|insertAdjacentHTML|eval\(/);
});

test("Englisch: jeder sichtbare Text von Streifen, Ansicht und Formular hat eine Übersetzung", async () => {
  const seen = new Set(), ATTRS = ["placeholder", "aria-label", "title"];
  const collect = (root) => { if (!root) return; const w = root.ownerDocument.createTreeWalker(root, 4);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.parentElement.closest('[translate="no"]') && n.nodeValue.trim()) seen.add(n.nodeValue.trim()); }
    for (const el of [root, ...root.querySelectorAll("*")]) for (const at of ATTRS) if (!el.closest('[translate="no"]') && el.getAttribute(at)?.trim()) seen.add(el.getAttribute(at).trim()); };
  { const a = await boot(); await waitFor(() => a.$('[data-act="goal-set"]')); collect(a.$("#goal-box")); }
  { const a = await boot({ goal: GOAL }); await waitFor(() => a.$(".goal-strip")); collect(a.$("#goal-box")); }
  { const a = await boot({ goal: { ...GOAL, fromAi: true, source: { title: "S", url: "https://x.example/a" } }, hash: "#ziel" }); await waitFor(() => a.$(".goal-plan")); collect(a.$("#view"));
    a.$('[data-act="goal-delete"]').click(); collect(a.$("#view")); a.$('[data-act="goal-edit"]').click(); await waitFor(() => a.$("#goal-name")); collect(a.$("#view")); }
  { const a = await boot({ hash: "#ziel" }); await waitFor(() => a.$("#goal-name")); collect(a.$("#view")); a.$('[data-act="goal-save"]').click(); collect(a.$("#view")); a.$('[data-act="goal-propose"]').click(); collect(a.$("#view")); }
  { const a = await boot({ goal: GOAL, hash: "#ziel" }); await waitFor(() => a.$(".goal-plan")); for (const d of [1, 2, 3, 4, 5]) { a.$(`.goal-day[data-day="${d}"]`)?.click(); await new Promise((r) => setTimeout(r, 15)); } collect(a.$("#view")); }
  { const a = await boot({ goal: GOAL }); await waitFor(() => a.$(".goal-strip")); collect(a.$("#goal-box")); }
  for (const t of ["3 von 12 Lektionen zugeordnet.", "3 von 250 Lektionen zugeordnet. Es stehen nur 200 da; filtere, um weitere zu finden.", "1 fällige Karte aus dem Prüfungsstoff, gemischt (ca. 1 Min.).", "Höchstens 5 freie Tage: mindestens zwei Lerntage pro Woche.", "Fällige Karten weiter unten sind heute freiwillig.", "Heute:", "Lektionen filtern", "Noch keine Lektionen. Du kannst das Ziel trotzdem speichern und später Lektionen erstellen."]) seen.add(t);
  // alle Texte des nächsten Schritts
  const { stepText } = await import("../src/goal-view.js");
  for (const s of [{ kind: "cards", count: 1, minutes: 1 }, { kind: "cards", count: 3, minutes: 2 }, { kind: "cards", count: 99, minutes: 50 }, { kind: "cards", count: 40, minutes: 20 }, { kind: "lesson", title: "X", topic: "Y" }, { kind: "create", topic: "Y" }, { kind: "free" }, { kind: "rest" }, { kind: "exam" }, { kind: "past" }, { kind: "none" }]) seen.add(stepText(s, { minutes: 15 }));
  const plain = (k) => /^[\d\s%.→·✓✗:,()–-]*$/.test(k);
  const missing = [...seen].filter((k) => !plain(k) && lookup(EN, EN_PATTERNS, k) === null);
  assert.deepEqual(missing, []);
  for (const k of seen) { const en = lookup(EN, EN_PATTERNS, k); if (en) assert.doesNotMatch(en, /[«»ß]/, k); }
});

// Befunde der unabhängigen Prüfung (9.12.2026)
test("Start direkt auf den Karten: auch ohne Wandtafel wird gekappt; ein schon später Termin kommt nach vorn", async () => {
  const db = fakeDb(); await createStore(db, { now: () => NOW }).saveGoal(GOAL);
  const key = cardKey({ front: { text: "Host Pool?" } });
  db.data.set("progress/avd", { lessonId: "avd", seen: [], cards: { [key]: { box: 4, due: NOW.toISOString() } } });
  const fresh = createStore(db, { now: () => NOW }); // neues Fenster: Ziel noch nie gelesen
  const r = await fresh.rateCard("avd", key, true);
  assert.ok(Math.round((Date.parse(r.due) - NOW.getTime()) / 86400000) <= 14);
  db.data.set("progress/avd", { lessonId: "avd", seen: [], cards: { [key]: { box: 5, due: "2027-08-01T00:00:00.000Z" } }, kidsCards: { [key]: { box: 5, due: "2027-08-01T00:00:00.000Z" } } });
  const p = await createStore(db, { now: () => NOW }).listProgress({ fresh: true });
  assert.ok(p.avd.cards[key].due < "2027-02-19"); assert.equal(p.avd.kidsCards[key].due, "2027-08-01T00:00:00.000Z"); // Kinder-Stand bleibt
});
test("#ziel nur im Modus «Lernen»; Fokus bleibt nach dem Umschalten auf dem Knopf; höchstens 5 freie Tage; Quelle mit Hostname", async () => {
  const b = await boot({ settings: { purpose: "explore" }, goal: GOAL, hash: "#ziel" });
  await waitFor(() => b.win.document.querySelector("#purpose")); await new Promise((r) => setTimeout(r, 30));
  assert.ok(!b.$(".goal-view"));
  const a = await boot({ goal: { ...GOAL, source: { title: "Study guide", url: "https://learn.microsoft.com/x" } }, hash: "#ziel" });
  await waitFor(() => a.$(".goal-plan"));
  assert.match(a.$(".goal-view").textContent, /\(learn\.microsoft\.com\)/);
  a.$('.goal-day[data-day="6"]').focus(); a.$('.goal-day[data-day="6"]').click();
  await waitFor(() => a.$('.goal-day[data-day="6"]')?.getAttribute("aria-pressed") === "true");
  assert.equal(a.win.document.activeElement, a.$('.goal-day[data-day="6"]'));
  for (const d of [1, 2, 3]) { a.$(`.goal-day[data-day="${d}"]`).click(); await waitFor(() => a.$(`.goal-day[data-day="${d}"]`)?.getAttribute("aria-pressed") === "true"); }
  a.$('.goal-day[data-day="4"]').click(); await new Promise((r) => setTimeout(r, 20));
  assert.equal(a.db.data.get("settings/goal").goal.rest.length, 5); assert.match(a.$(".goal-view .msg").textContent, /Höchstens 5 freie Tage/);
});
test("Zuordnen: Filter, zugeordnete zuerst, Zähler; umbenannte Zeile behält die Zuordnung; ohne Lektionen ein Hinweis", async () => {
  const a = await boot({ goal: GOAL, hash: "#ziel" });
  await waitFor(() => a.$(".goal-plan")); a.$('[data-act="goal-edit"]').click(); await waitFor(() => a.$("#goal-topics"));
  assert.equal(a.$('[data-act="goal-map"]').getAttribute("data-id"), "avd"); assert.match(a.$(".goal-view").textContent, /1 von 2 Lektionen zugeordnet/);
  a.$("#goal-topics").value = a.$("#goal-topics").value.replace("Infrastruktur", "Infrastruktur planen"); a.$("#goal-topics").dispatchEvent(new a.win.Event("change"));
  assert.equal(a.$('[data-act="goal-map"][data-id="avd"]').value, "Infrastruktur planen");
  const e = await (async () => { const w = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); w.location.hash = "#ziel"; const db = fakeDb(); db.data.set("settings/main", { purpose: "learn", autoPlay: false, voice: "off" });
    await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: w.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 }); return w; })();
  await waitFor(() => e.document.querySelector("#goal-name"));
  assert.match(e.document.querySelector(".goal-view").textContent, /Noch keine Lektionen/);
});

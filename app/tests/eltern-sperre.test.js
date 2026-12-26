// Eltern-Sperre des Kinder-Modus und getrennter Lernstand «Kind» (Guy, 9.12.2026).
// Sperre: 4-stellige PIN, nur Altersgruppen 6–8 und 9–12, gespeichert wird nur Salz und Prüfwert. Gesperrt führt jede Adresse zu Pico.
// Lernstand: Picos Antworten schreiben in das Feld kidsCards im Fortschritt der Lektion; die Karteikarten der Erwachsenen lesen es nie.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore, cleanSettings, DEFAULT_SETTINGS } from "../src/store.js";
import { okPin, checkValue, makeLock, pinMatches, sameValue, lockOn, lockActive, isLocked, pauseFor, pauseLeft, afterFail, triesLeft, sameSentence, sentenceFor, kidsProgress, canHash, keyAllowed, minutesText } from "../src/kids-lock.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { cardKey } from "../src/review.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor, startKids } from "./helpers.js";

const T0 = Date.parse("2026-12-09T09:00:00Z");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const C = (front, back) => ({ front: { text: front, language: "de" }, back: { text: back, language: "de" } });
const BUTTERFLY = [C("Was schlüpft aus dem Ei?", "Eine Raupe"), C("Was frisst die Raupe?", "Blätter"), C("Worin verwandelt sie sich?", "In der Puppe"), C("Was kommt heraus?", "Ein Schmetterling")];
const ADULT = [C("Was ist FSLogix?", "Profil-Container")];
const KIDS = { kidsOn: true, purpose: "kids", kidsAge: "6-8" };
let LOCK = null; // einmal rechnen: PIN 1234
const lockFields = async () => (LOCK ??= await makeLock("1234"));

async function boot({ settings = {}, hash = "", db = fakeDb(), lock = true, clock = { t: T0 }, lessons = null, progress = true } = {}) {
  for (const l of lessons ?? [{ ...sampleLesson(), id: "s", title: "Schmetterling", cards: BUTTERFLY, audience: "kids" }, { ...sampleLesson(), id: "a", title: "FSLogix", cards: ADULT }]) if (!db.data.has(`lessons/${l.id}`)) db.data.set(`lessons/${l.id}`, l);
  if (progress && !db.data.has("progress/s")) db.data.set("progress/s", { lessonId: "s", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-05T09:00:00.000Z" });
  if (settings && !db.data.has("settings/main")) db.data.set("settings/main", { autoPlay: false, voice: "off", ...KIDS, ...(lock ? await lockFields() : {}), ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" });
  if (hash) win.location.hash = hash;
  const sample = fakeSample([]);
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date(clock.t), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick(60);
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  const go = async (h) => { win.location.hash = h; win.dispatchEvent(new win.HashChangeEvent("hashchange")); await tick(40); };
  const type = async (pin) => { for (const d of pin) { await waitFor(() => $(`#lock-pin [data-digit="${d}"]`)); $(`#lock-pin [data-digit="${d}"]`).click(); } };
  const unlock = async (pin = "1234") => { $("#lock-parents").click(); await waitFor(() => $("#lock-pin")); await type(pin); await waitFor(() => $("#lock-parents-page")); };
  return { win, db, $, $$, go, type, unlock, clock, sample, settings: () => db.data.get("settings/main") };
}
// Der Versuch ist erst fertig, wenn die Meldung dasteht: der Zähler wird seit der Prüfung vom 9.12.2026 schon vor dem Prüfen gespeichert.
const answered = (x, i) => new RegExp(i % 5 ? `Noch ${5 - (i % 5)} Versuch` : "falsche Versuche").test(x.$("#lock-msg")?.textContent ?? "");
const key = (win, k, more = {}) => win.document.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...more }));
const texts = (root) => {
  const out = [];
  const walk = (n) => {
    if (n.nodeType === 3) { const t = n.nodeValue.trim(); if (t) out.push(t); return; }
    if (n.nodeType !== 1 || n.getAttribute("translate") === "no" || n.hidden || n.getAttribute("aria-hidden") === "true") return;
    for (const a of ["aria-label", "placeholder", "title"]) if (n.hasAttribute(a)) out.push(n.getAttribute(a));
    n.childNodes.forEach(walk);
  };
  walk(root); return out;
};
const untranslated = (root) => texts(root).filter((t) => /\p{L}/u.test(t) && lookup(EN, EN_PATTERNS, t) === null);

test("Regeln: PIN, Prüfwert, Vergleich, Pause verdoppelt, Satz zum Zurücksetzen", async () => {
  assert.equal(okPin("1234"), true);
  for (const bad of ["123", "12345", "12a4", "", null, 1234]) assert.equal(okPin(bad), false);
  const l = await makeLock("1234");
  assert.match(l.kidsLockSalt, /^[0-9a-f]{32}$/); assert.match(l.kidsLockHash, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(l).includes("1234"), "die PIN steht nirgends im Gespeicherten");
  assert.notEqual((await makeLock("1234")).kidsLockHash, l.kidsLockHash, "jedes Mal ein neues Salz");
  assert.equal(await checkValue("1234", l.kidsLockSalt), l.kidsLockHash);
  assert.equal(await pinMatches("1234", l), true);
  assert.equal(await pinMatches("1235", l), false);
  assert.equal(await pinMatches("1234", { kidsLockSalt: "", kidsLockHash: "" }), false);
  assert.equal(sameValue("abc", "abc"), true); assert.equal(sameValue("abc", "abd"), false); assert.equal(sameValue("", ""), false); assert.equal(sameValue("ab", "abc"), false);
  // ohne Verschlüsselung des Browsers: keine Sperre
  assert.equal(canHash({}), false);
  assert.equal(await makeLock("1234", {}), null);
  assert.equal(await checkValue("1234", l.kidsLockSalt, { subtle: null }), "");
  const s = { ...KIDS, ...l };
  assert.equal(lockOn(s), true);
  assert.equal(lockOn({ ...s, kidsAge: "12-18" }), false, "12–18: keine Sperre");
  assert.equal(lockOn({ ...s, kidsOn: false }), false);
  assert.equal(lockActive({ ...s, purpose: "explore" }), false);
  assert.equal(isLocked(s, false), true); assert.equal(isLocked(s, true), false);
  assert.deepEqual([1, 4, 5, 6, 10, 15, 20].map(pauseFor), [0, 0, 60000, 0, 120000, 240000, 480000]);
  assert.equal(pauseFor(5 * 40), 24 * 3600000, "höchstens 24 Stunden");
  const now = new Date(T0);
  assert.deepEqual(afterFail({ kidsLockFails: 3 }, now), { kidsLockFails: 4, kidsLockUntil: "" });
  const f = afterFail({ kidsLockFails: 4 }, now);
  assert.deepEqual(f, { kidsLockFails: 5, kidsLockUntil: new Date(T0 + 60000).toISOString() });
  assert.equal(pauseLeft(f, now), 60000); assert.equal(pauseLeft(f, new Date(T0 + 60000)), 0);
  assert.equal(pauseLeft({ kidsLockFails: 5, kidsLockUntil: "2099-01-01T00:00:00Z" }, now), 60000, "eine Zeit weit in der Zukunft sperrt nicht länger als die Pause");
  assert.equal(triesLeft({ kidsLockFails: 2 }), 3); assert.equal(triesLeft({ kidsLockFails: 5 }), 5);
  assert.equal(minutesText(60000), "1 Minute"); assert.equal(minutesText(120000), "2 Minuten");
  assert.equal(sameSentence(sentenceFor("de"), "de"), true);
  assert.equal(sameSentence("  " + sentenceFor("de").replace(" ", "  ") + " ", "de"), true);
  assert.equal(sameSentence(sentenceFor("de").toLowerCase(), "de"), false);
  assert.equal(sameSentence(sentenceFor("de"), "en"), false);
  assert.equal(keyAllowed({ key: " " }), true); assert.equal(keyAllowed({ key: "k", metaKey: true }), false); assert.equal(keyAllowed({ key: "h" }), false); assert.equal(keyAllowed({ key: "?" }), false);
});

test("Einstellungen in der Datenbank: Felder der Sperre geprüft, Standard «eigener Lernstand»", () => {
  assert.equal(DEFAULT_SETTINGS.kidsOwn, true);
  assert.equal(DEFAULT_SETTINGS.kidsLockHash, "");
  const c = cleanSettings({ kidsLockSalt: 5, kidsLockHash: "x".repeat(500), kidsLockFails: "3", kidsOwn: "nein" });
  assert.equal(c.kidsLockSalt, ""); assert.equal(c.kidsLockHash.length, 64); assert.equal(c.kidsLockFails, 0); assert.equal(c.kidsOwn, true);
});

test("Gesperrt: Kopfzeile nur Logo, «Pico» und «Für Eltern»; jede Adresse führt zu Pico; bleibt nach dem Neuladen gesperrt", async () => {
  const a = await boot();
  assert.equal(a.win.location.hash, "#kinder");
  assert.ok(a.win.document.documentElement.classList.contains("kids-locked"));
  assert.equal(a.$("#lock-bar").hidden, false);
  assert.ok(a.$("#lock-parents").querySelector("svg"), "Schloss als eingebettetes SVG");
  assert.equal(a.$("#lock-parents").textContent.trim(), "Für Eltern");
  const shown = [...a.$("nav.topbar").children].filter((c) => !c.hidden);
  assert.equal(shown.length, 2, "nur Logo und die Leiste der Sperre");
  assert.ok(a.$("#purpose").hidden && a.$(".topbar-menu").hidden && a.$$("nav.topbar > a").every((x) => x.hidden));
  for (const h of ["#karte", "#profil", "#karten", "#firma", "#lektion", "#constructor", "#x"]) { await a.go(h); assert.equal(a.win.location.hash, "#kinder", h); assert.ok(a.$(".pico-page"), h); }
  assert.equal(a.settings().purpose, "kids");
  // Pico zeigt nichts, was hinausführt
  assert.equal(a.$$('#view a[href]').length, 0);
  assert.equal(a.$("#pico-parents"), null);
  // Neuladen: «entsperrt» steht nirgends gespeichert
  const b = await boot({ db: a.db, hash: "#profil" });
  assert.equal(b.win.location.hash, "#kinder");
  assert.equal(b.win.localStorage.length + b.win.sessionStorage.length >= 0, true);
  for (const st of [b.win.localStorage, b.win.sessionStorage]) for (let i = 0; i < st.length; i++) assert.doesNotMatch(st.getItem(st.key(i)) ?? "", /unlock|entsperrt/i);
});

test("Gesperrt: Firma-Adresse wechselt den Modus nicht; Tastenkürzel und Schnellsuche führen nicht hinaus", async () => {
  const a = await boot({ settings: { companyOn: true } });
  await a.go("#firma");
  assert.equal(a.win.location.hash, "#kinder");
  assert.equal(a.settings().purpose, "kids");
  key(a.win, "k", { metaKey: true }); key(a.win, "k", { ctrlKey: true }); key(a.win, "?");
  await tick();
  assert.ok(!a.$("#quick-open") || a.$("#quick-open").hidden || !a.$("#quick-open").classList.contains("open"));
  assert.equal(a.$("#intro"), null);
});

test("Gesperrt: nur Lektionen für Kinder öffnen sich, dort ohne Wege hinaus", async () => {
  const a = await boot({ settings: { kidsAge: "9-12" }, progress: false });
  await waitFor(() => a.$('[data-act="pico-teach"]'));
  assert.deepEqual(a.$$('[data-act="pico-teach"]').map((b) => b.dataset.id), ["s"]);
  a.$('[data-act="pico-teach"]').click();
  await waitFor(() => a.win.location.hash === "#lektion" && a.$('[data-act="play"]'));
  assert.equal(a.$("#lock-back").hidden, false, "«Zurück zu Pico» steht in der Kopfzeile");
  // Klicks auf alles, was hinausführt oder die KI ruft, bleiben ohne Wirkung
  for (const act of ["delete", "cards", "explain", "compare", "later", "edit-spots", "what-if", "add-image", "listen-all"]) for (const b of a.$$(`#view [data-act="${act}"]`)) b.click();
  for (const x of a.$$("#view a[href]")) x.click();
  a.$("#lesson-more > summary")?.click();
  await tick(60);
  assert.equal(a.win.location.hash, "#lektion");
  assert.ok(a.db.data.has("lessons/s"), "nichts gelöscht");
  assert.equal(a.sample.calls.length, 0, "kein Aufruf der KI");
  assert.notEqual(a.$("#lesson-more")?.open, true);
  // Blättern geht
  const before = a.$("#view").textContent;
  a.$('[data-act="next"]').click(); await tick();
  assert.notEqual(a.$("#view").textContent, before);
  a.$("#lock-back").click(); await tick(60);
  await waitFor(() => a.$(".pico-page"));
});

test("PIN-Abfrage: Ziffern als Knöpfe und über die Tastatur, falsche PIN, «Zurück zu Pico», richtige PIN öffnet «Für Eltern»", async () => {
  const a = await boot();
  a.$("#lock-parents").click();
  await waitFor(() => a.$("#lock-pin"));
  assert.equal(a.$$("#lock-pin [data-digit]").length, 10);
  assert.ok(a.$$("#lock-pin [data-digit]").every((b) => b.tagName === "BUTTON"));
  assert.equal(a.$$("#lock-dots i").length, 4);
  assert.ok(a.$("#lock-pin").contains(a.win.document.activeElement), "Fokus in der Abfrage");
  a.$('#lock-pin [data-digit="1"]').click();
  assert.equal(a.$$("#lock-dots i.on").length, 1);
  a.$('[data-act="lock-del"]').click();
  assert.equal(a.$$("#lock-dots i.on").length, 0);
  // Tastatur
  for (const d of "9999") a.$("#lock-pin").dispatchEvent(new a.win.KeyboardEvent("keydown", { key: d, bubbles: true, cancelable: true }));
  await waitFor(() => /stimmt nicht/.test(a.$("#lock-msg").textContent));
  assert.match(a.$("#lock-msg").textContent, /Noch 4 Versuche/);
  assert.equal(a.$$("#lock-dots i.on").length, 0);
  assert.equal(a.settings().kidsLockFails, 1);
  assert.ok(a.$("#lock-pin").contains(a.win.document.activeElement));
  a.$('[data-act="lock-cancel"]').click();
  await waitFor(() => a.$(".pico-page"));
  assert.ok(a.win.document.documentElement.classList.contains("kids-locked"));
  await a.unlock();
  assert.equal(a.settings().kidsLockFails, 0, "richtige PIN: Zähler zurück");
  assert.ok(!a.win.document.documentElement.classList.contains("kids-locked"));
  assert.equal(a.$("#lock-bar").hidden, true);
  assert.equal(a.$("#purpose").hidden, false);
  assert.ok(a.$("#lock-parents-page").contains(a.win.document.activeElement));
  assert.match(a.$("#lock-parents-page").textContent, /Die Sperre gilt nur in dieser App/);
  assert.doesNotMatch(a.$("#lock-parents-page").textContent, /kein abgeschlossener Bereich/);
});

test("Pause: nach 5 falschen Versuchen 1 Minute, übersteht das Neuladen, die nächste Serie verdoppelt", async () => {
  const a = await boot();
  a.$("#lock-parents").click();
  for (let i = 1; i <= 5; i++) { await a.type("0000"); await waitFor(() => a.settings().kidsLockFails === i && answered(a, i)); }
  await waitFor(() => /5 falsche Versuche\. Bitte 1 Minute warten/.test(a.$("#lock-msg").textContent));
  assert.match(a.$("#lock-msg").textContent, /verdoppelt/);
  assert.ok(a.$("#lock-pin").classList.contains("paused"));
  await a.type("1234"); await tick(80);
  assert.equal(a.$("#lock-parents-page"), null, "in der Pause gilt auch die richtige PIN nicht");
  assert.equal(a.settings().kidsLockFails, 5);
  // Neuladen setzt nichts zurück
  const b = await boot({ db: a.db, clock: a.clock });
  b.$("#lock-parents").click();
  await waitFor(() => b.$("#lock-pin"));
  assert.ok(b.$("#lock-pin").classList.contains("paused"));
  assert.match(b.$("#lock-msg").textContent, /Bitte 1 Minute warten/);
  // nach der Pause: nächste Serie 2 Minuten
  b.clock.t += 61000;
  for (let i = 6; i <= 10; i++) { await b.type("0000"); await waitFor(() => b.settings().kidsLockFails === i && answered(b, i)); }
  await waitFor(() => /Bitte 2 Minuten warten/.test(b.$("#lock-msg").textContent));
  b.clock.t += 121000;
  await b.type("1234");
  await waitFor(() => b.$("#lock-parents-page"));
  assert.equal(b.settings().kidsLockFails, 0); assert.equal(b.settings().kidsLockUntil, "");
});

test("PIN vergessen: 30 Sekunden warten, Satz fehlerfrei abtippen (Einfügen gesperrt), neue PIN; der Lernstand bleibt", async () => {
  const a = await boot();
  a.db.data.set("progress/s", { ...a.db.data.get("progress/s"), kidsCards: { [cardKey(BUTTERFLY[0])]: { box: 2, due: "2026-12-20T09:00:00.000Z" } } });
  a.$("#lock-parents").click();
  await waitFor(() => a.$('[data-act="lock-forgot"]'));
  a.$('[data-act="lock-forgot"]').click();
  await waitFor(() => a.$("#lock-forgot"));
  assert.match(a.$("#lock-forgot").textContent, /Bitte 30 Sekunden warten/);
  assert.equal(a.$("#lock-typed"), null, "das Feld erscheint erst nach der Wartezeit");
  assert.ok(a.$("#lock-forgot").contains(a.win.document.activeElement));
  a.$('[data-act="lock-check"]').click(); await tick();
  assert.equal(a.$("#lock-typed"), null);
  a.clock.t += 30000;
  a.$('[data-act="lock-check"]').click();
  await waitFor(() => a.$("#lock-typed"));
  assert.equal(a.win.document.activeElement, a.$("#lock-typed"));
  assert.equal(a.$("#lock-sentence").textContent, sentenceFor("de"));
  const paste = new a.win.Event("paste", { bubbles: true, cancelable: true }); a.$("#lock-typed").dispatchEvent(paste);
  assert.equal(paste.defaultPrevented, true); const drop = new a.win.Event("drop", { bubbles: true, cancelable: true }); a.$("#lock-typed").dispatchEvent(drop); assert.equal(drop.defaultPrevented, true);
  a.$("#lock-typed").value = sentenceFor("de").replace("erwachsen", "erwaxen"); a.$('[data-act="lock-check"]').click(); await tick();
  assert.match(a.$("#lock-msg").textContent, /stimmt noch nicht/);
  assert.equal(a.$("#lock-pin1"), null);
  a.$("#lock-typed").value = sentenceFor("de"); a.$('[data-act="lock-check"]').click();
  await waitFor(() => a.$("#lock-pin1"));
  assert.equal(a.win.document.activeElement, a.$("#lock-pin1"));
  const old = a.settings().kidsLockHash;
  a.$("#lock-pin1").value = "4321"; a.$("#lock-pin2").value = "4322"; a.$('[data-act="lock-save"]').click(); await tick();
  assert.match(a.$("#lock-msg").textContent, /nicht gleich/);
  a.$("#lock-pin2").value = "4321"; a.$('[data-act="lock-save"]').click();
  await waitFor(() => a.$("#lock-parents-page"));
  assert.notEqual(a.settings().kidsLockHash, old);
  assert.equal(await pinMatches("4321", a.settings()), true);
  assert.ok(!JSON.stringify(a.settings()).includes("4321"));
  assert.equal(a.db.data.get("progress/s").kidsCards[cardKey(BUTTERFLY[0])].box, 2, "der Lernstand bleibt");
});

test("«Für Eltern» entsperrt: Lernstand je Thema, Wege, PIN ändern, «Zurück zu Pico» sperrt, nach 5 Minuten ohne Eingabe gesperrt", async () => {
  const a = await boot();
  a.db.data.set("progress/s", { ...a.db.data.get("progress/s"), kidsCards: { [cardKey(BUTTERFLY[0])]: { box: 3, due: "2026-12-30T09:00:00.000Z" } } });
  await a.unlock();
  assert.match(a.$("#lock-parents-page .pico-parents-list").textContent, /Schmetterling: 1 von 4 sicher/);
  assert.match(a.$("#lock-parents-page #pico-week").textContent, /Diese Woche noch nicht geübt/, "Wochenblick (Idee 6), hier ohne Bewertung in dieser Woche");
  for (const act of ["lock-create", "lock-adult", "lock-change", "lock-clear", "lock-again"]) assert.ok(a.$(`[data-act="${act}"]`), act);
  // entsperrt: Einstellungen und Wandtafel sind erreichbar
  await a.go("#profil"); assert.equal(a.win.location.hash, "#profil");
  await a.go("#kinder"); await waitFor(() => a.$("#pico-unlocked"));
  a.$('[data-act="pico-parents"]').click(); await waitFor(() => a.$("#lock-parents-page"));
  // PIN ändern
  a.$('[data-act="lock-change"]').click(); await waitFor(() => a.$("#lock-pin1"));
  a.$("#lock-pin1").value = "12"; a.$("#lock-pin2").value = "12"; a.$('[data-act="lock-save"]').click(); await tick();
  assert.match(a.$("#lock-msg").textContent, /genau 4 Ziffern/);
  a.$("#lock-pin1").value = "5678"; a.$("#lock-pin2").value = "5678"; a.$('[data-act="lock-save"]').click();
  await waitFor(() => a.$("#lock-parents-page"));
  assert.equal(await pinMatches("5678", a.settings()), true);
  // Kinder-Lektion erstellen: Wandtafel im Modus «Kinder»
  a.$('[data-act="lock-create"]').click(); await tick(60);
  assert.equal(a.win.location.hash, "#karte"); assert.equal(a.settings().purpose, "kids");
  await a.go("#kinder"); await waitFor(() => a.$('[data-act="pico-parents"]')); a.$('[data-act="pico-parents"]').click(); await waitFor(() => a.$('[data-act="lock-again"]'));
  a.$('[data-act="lock-again"]').click();
  await waitFor(() => a.$(".pico-page") && a.win.document.documentElement.classList.contains("kids-locked"));
  await a.go("#profil"); assert.equal(a.win.location.hash, "#kinder");
  // 5 Minuten ohne Eingabe
  await a.unlock("5678");
  await a.go("#karte"); assert.equal(a.win.location.hash, "#karte");
  a.clock.t += 5 * 60000;
  a.$("#view").click(); await tick(60);
  assert.equal(a.win.location.hash, "#kinder");
  assert.ok(a.win.document.documentElement.classList.contains("kids-locked"));
});

test("«Zur App für Erwachsene»: Modus Entdecken; zurück in den Kinder-Modus ist wieder gesperrt", async () => {
  const a = await boot();
  await a.unlock();
  a.$('[data-act="lock-adult"]').click(); await tick(60);
  assert.equal(a.win.location.hash, "#karte"); assert.equal(a.settings().purpose, "explore");
  assert.ok(!a.win.document.documentElement.classList.contains("kids-locked"));
  a.$('#purpose [data-purpose="kids"]').click(); await tick(60);
  assert.equal(a.win.location.hash, "#kinder");
  assert.ok(a.win.document.documentElement.classList.contains("kids-locked"), "ohne PIN kein zweites Mal entsperrt");
});

test("Einstellung: Sperre einschalten (PIN zweimal), nur für 6–8 und 9–12; ausschalten nur mit PIN; ehrliche Grenze statt «kein abgeschlossener Bereich»", async () => {
  const a = await boot({ lock: false, settings: { purpose: "explore" }, hash: "#profil" });
  await waitFor(() => a.$("#set-kids-lock"));
  assert.equal(a.$("#set-kids-lock").checked, false);
  assert.match(a.$("#set-kids-open").textContent, /kein abgeschlossener Bereich/);
  assert.equal(a.$("#set-kids-own").checked, true, "Standard: eigener Lernstand");
  a.$("#set-kids-lock").click();
  await waitFor(() => a.$("#set-lock-pin1") && !a.$("#set-lock-pin1").closest("[hidden]"));
  assert.equal(a.settings().kidsLockHash ?? "", "", "noch nichts eingeschaltet");
  a.$("#set-lock-pin1").value = "2468"; a.$("#set-lock-pin2").value = "2469"; a.$('[data-act="set-lock-save"]').click(); await tick();
  assert.match(a.$("#set-lock-msg").textContent, /nicht gleich/);
  a.$("#set-lock-pin2").value = "2468"; a.$('[data-act="set-lock-save"]').click();
  await waitFor(() => /^[0-9a-f]{64}$/.test(a.settings().kidsLockHash ?? ""));
  assert.ok(!JSON.stringify(a.settings()).includes("2468"));
  await waitFor(() => a.$("#set-kids-lock").checked && /Die Sperre gilt nur in dieser App/.test(a.$("#set-kids-open").textContent));
  assert.doesNotMatch(a.$("#set-kids-open").textContent, /kein abgeschlossener Bereich/);
  assert.ok(a.$("#set-modes").contains(a.win.document.activeElement), "Fokus bleibt im Kasten");
  assert.ok(a.$("#set-kids-on").disabled && a.$("#set-kids-age").disabled, "Kinder-Modus und Alter bleiben fest, solange die Sperre gilt");
  // Ausschalten: nur mit der PIN
  a.$("#set-kids-lock").click();
  await waitFor(() => a.$("#set-lock-old") && !a.$("#set-lock-old").closest("[hidden]"));
  assert.equal(a.$("#set-kids-lock").checked, true);
  a.$("#set-lock-old").value = "0000"; a.$('[data-act="set-lock-off"]').click();
  await waitFor(() => /stimmt nicht/.test(a.$("#set-lock-msg").textContent));
  assert.match(a.settings().kidsLockHash, /^[0-9a-f]{64}$/);
  a.$("#set-lock-old").value = "2468"; a.$('[data-act="set-lock-off"]').click();
  await waitFor(() => a.settings().kidsLockHash === "");
  await waitFor(() => !a.$("#set-kids-lock").checked && !a.$("#set-kids-on").disabled);
  // 12–18: keine Sperre zur Wahl
  a.$("#set-kids-age").value = "12-18"; a.$("#set-kids-age").dispatchEvent(new a.win.Event("change", { bubbles: true }));
  await waitFor(() => a.$("#set-kids-lock-row").hidden);
});

test("Ohne Verschlüsselung des Browsers lässt sich die Sperre nicht einschalten, mit Hinweis", async () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  const a = await boot({ lock: false, settings: { purpose: "explore" }, hash: "#profil" });
  await waitFor(() => a.$("#set-kids-lock"));
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: { randomUUID: () => "00000000-0000-4000-8000-000000000000", getRandomValues: (x) => x } });
  try {
    a.$("#set-kids-lock").click(); await tick(40);
    assert.equal(a.$("#set-kids-lock").checked, false);
    assert.match(a.$("#set-lock-msg").textContent, /lässt sich die Sperre hier nicht einschalten/);
  } finally { Object.defineProperty(globalThis, "crypto", real); }
});

test("Getrennter Lernstand: Picos Antworten schreiben nur kidsCards; die Karteikarten der Erwachsenen bleiben", async () => {
  const k0 = cardKey(BUTTERFLY[0]);
  const db = fakeDb();
  db.data.set("progress/s", { lessonId: "s", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-05T09:00:00.000Z", cards: { [k0]: { box: 4, due: "2026-12-30T09:00:00.000Z" } } });
  const a = await boot({ db, lock: false, settings: { kidsMoved: true } });
  await startKids(a.$); await waitFor(() => a.$('[data-act="pico-choice"]'));
  a.$('[data-act="pico-choice"][data-right="true"]').click();
  await waitFor(() => Object.keys(db.data.get("progress/s").kidsCards ?? {}).length === 1);
  assert.deepEqual(db.data.get("progress/s").cards, { [k0]: { box: 4, due: "2026-12-30T09:00:00.000Z" } }, "Stand der Erwachsenen unberührt");
  const store = createStore(db, { now: () => new Date(T0) });
  const all = await store.listProgress({ fresh: true });
  assert.equal(all.s.cards[k0].box, 4);
  assert.equal(Object.keys(all.s.kidsCards).length, 1);
  assert.notEqual(kidsProgress(all, { kidsOwn: true }).s.cards[k0]?.box, 4, "Pico rechnet mit dem Stand des Kindes");
  assert.equal(kidsProgress(all, { kidsOwn: false }).s.cards[k0].box, 4);
});

test("«Gemeinsam mit meinen Karteikarten»: Pico schreibt wie bisher in cards", async () => {
  const a = await boot({ lock: false, settings: { kidsOwn: false } });
  await startKids(a.$); await waitFor(() => a.$('[data-act="pico-choice"]'));
  a.$('[data-act="pico-choice"][data-right="true"]').click();
  await waitFor(() => Object.keys(a.db.data.get("progress/s").cards ?? {}).length === 1);
  assert.equal(a.db.data.get("progress/s").kidsCards, undefined);
});

test("Einmalige Übernahme: Kartenstände der Lektionen für Kinder werden in den Lernstand «Kind» kopiert, nur einmal, ohne Verlust", async () => {
  const k0 = cardKey(BUTTERFLY[0]), ka = cardKey(ADULT[0]);
  const db = fakeDb();
  db.data.set("progress/s", { lessonId: "s", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-05T09:00:00.000Z", cards: { [k0]: { box: 3, due: "2026-12-30T09:00:00.000Z" } } });
  db.data.set("progress/a", { lessonId: "a", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-05T09:00:00.000Z", cards: { [ka]: { box: 2, due: "2026-12-30T09:00:00.000Z" } } });
  const a = await boot({ db, lock: false });
  await waitFor(() => db.data.get("settings/main").kidsMoved === true);
  assert.equal(db.data.get("progress/s").kidsCards[k0].box, 3);
  assert.equal(db.data.get("progress/s").cards[k0].box, 3, "der Stand der Erwachsenen bleibt");
  assert.equal(db.data.get("progress/a").kidsCards, undefined, "Lektionen für Erwachsene werden nicht kopiert");
  await waitFor(() => /Pico weiss|Manches|lernt/.test(a.$(".pico-wall").textContent));
  // zweiter Start: nichts wird nochmals kopiert (z. B. nach dem Löschen des Kinder-Stands)
  const store = createStore(db, { now: () => new Date(T0) });
  assert.equal(await store.clearKidsProgress(), 1);
  assert.deepEqual(Object.keys(db.data.get("progress/s").kidsCards ?? {}).filter((k) => db.data.get("progress/s").kidsCards[k]), []);
  assert.equal(db.data.get("progress/s").cards[k0].box, 3);
  await boot({ db, lock: false }); await tick(80);
  assert.deepEqual(Object.values(db.data.get("progress/s").kidsCards ?? {}).filter(Boolean), []);
  assert.equal(await store.adoptKidsCards(["s"]), 0, "nur wo noch kein Kinder-Stand steht");
});

test("«Lernstand des Kindes löschen»: Bestätigung in der Seite; die Karteikarten der Erwachsenen bleiben", async () => {
  const k0 = cardKey(BUTTERFLY[0]);
  const db = fakeDb();
  db.data.set("progress/s", { lessonId: "s", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-05T09:00:00.000Z", cards: { [k0]: { box: 3, due: "2026-12-30T09:00:00.000Z" } }, kidsCards: { [k0]: { box: 2, due: "2026-12-30T09:00:00.000Z" } } });
  const a = await boot({ db, settings: { kidsMoved: true } });
  await a.unlock();
  a.$('[data-act="lock-clear"]').click();
  await waitFor(() => a.$('[data-act="lock-clear-yes"]'));
  assert.equal(a.win.document.activeElement, a.$('[data-act="lock-clear-no"]'), "Fokus auf «Abbrechen»");
  assert.equal(db.data.get("progress/s").kidsCards[k0].box, 2, "noch nichts gelöscht");
  a.$('[data-act="lock-clear-no"]').click(); await tick();
  assert.equal(a.$('[data-act="lock-clear-yes"]'), null);
  assert.equal(a.win.document.activeElement, a.$('[data-act="lock-clear"]'));
  a.$('[data-act="lock-clear"]').click(); await waitFor(() => a.$('[data-act="lock-clear-yes"]'));
  a.$('[data-act="lock-clear-yes"]').click();
  await waitFor(() => !Object.values(db.data.get("progress/s").kidsCards ?? {}).some(Boolean));
  assert.equal(db.data.get("progress/s").cards[k0].box, 3);
  await waitFor(() => /gelöscht/.test(a.$("#lock-msg")?.textContent ?? ""));
  assert.ok(a.$("#lock-parents-page").contains(a.win.document.activeElement));
});

test("Speicher: Kinder-Stand übersteht «gesehen», neue Fassung und Umzug der Schlüssel; mit der Lektion wird er gelöscht", async () => {
  const k0 = cardKey(BUTTERFLY[0]), k1 = cardKey(BUTTERFLY[1]);
  const db = fakeDb(), store = createStore(db, { now: () => new Date(T0) });
  db.data.set("lessons/s", { ...sampleLesson(), id: "s", cards: BUTTERFLY, audience: "kids" });
  assert.ok(await store.rateCard("s", k0, true, { kid: true }));
  assert.equal(db.data.get("progress/s").cards, undefined);
  await store.markSeen("s", 0); await store.setSeen("s", [0, 1]);
  assert.ok(db.data.get("progress/s").kidsCards[k0]);
  await store.resetProgress("s");
  assert.ok(db.data.get("progress/s")?.kidsCards[k0], "neue Fassung: der Kinder-Stand bleibt wie der Kartenstand");
  assert.equal(await store.moveCardState("s", k0, k1), true);
  assert.ok(db.data.get("progress/s").kidsCards[k1] && !db.data.get("progress/s").kidsCards[k0]);
  assert.equal(await store.moveCardStates("s", [[k1, k0]]), 1);
  assert.ok(db.data.get("progress/s").kidsCards[k0]);
  await store.deleteLesson("s");
  assert.equal(db.data.has("progress/s"), false);
});

test("Englisch vollständig: gesperrte Ansicht, PIN-Abfrage, Pause, «PIN vergessen», «Für Eltern», Einstellung", async () => {
  const a = await boot();
  assert.deepEqual(untranslated(a.$("#lock-bar")), []);
  assert.deepEqual(untranslated(a.$(".pico-wall")), []);
  a.$("#lock-parents").click(); await waitFor(() => a.$("#lock-pin"));
  assert.deepEqual(untranslated(a.$("#lock-pin")), []);
  await a.type("0000"); await waitFor(() => /stimmt nicht/.test(a.$("#lock-msg").textContent));
  assert.deepEqual(untranslated(a.$("#lock-pin")), []);
  for (let i = 2; i <= 5; i++) { await a.type("0000"); await waitFor(() => a.settings().kidsLockFails === i && answered(a, i)); }
  await waitFor(() => a.$("#lock-pin").classList.contains("paused"));
  assert.deepEqual(untranslated(a.$("#lock-pin")), []);
  a.clock.t += 61000;
  a.$('[data-act="lock-forgot"]').click(); await waitFor(() => a.$("#lock-forgot"));
  assert.deepEqual(untranslated(a.$("#lock-forgot")), []);
  a.$('[data-act="lock-check"]').click(); await tick();
  assert.deepEqual(untranslated(a.$("#lock-forgot")), []);
  a.clock.t += 30000; a.$('[data-act="lock-check"]').click(); await waitFor(() => a.$("#lock-typed"));
  a.$("#lock-typed").value = "x"; a.$('[data-act="lock-check"]').click(); await tick();
  assert.deepEqual(untranslated(a.$("#lock-forgot")), []);
  a.$("#lock-typed").value = sentenceFor("de"); a.$('[data-act="lock-check"]').click(); await waitFor(() => a.$("#lock-pin1"));
  a.$("#lock-pin1").value = "1"; a.$('[data-act="lock-save"]').click(); await tick();
  assert.deepEqual(untranslated(a.$("#lock-new")), []);
  a.$("#lock-pin1").value = "1234"; a.$("#lock-pin2").value = "1235"; a.$('[data-act="lock-save"]').click(); await tick();
  assert.deepEqual(untranslated(a.$("#lock-new")), []);
  a.$("#lock-pin2").value = "1234"; a.$('[data-act="lock-save"]').click(); await waitFor(() => a.$("#lock-parents-page"));
  a.$('[data-act="lock-clear"]').click(); await waitFor(() => a.$('[data-act="lock-clear-yes"]'));
  assert.deepEqual(untranslated(a.$("#lock-parents-page")), []);
  await a.go("#kinder"); await waitFor(() => a.$("#pico-unlocked"));
  assert.deepEqual(untranslated(a.$("#pico-unlocked")), []);
  await a.go("#profil"); await waitFor(() => a.$("#set-kids-lock"));
  a.$("#set-kids-lock").click(); await waitFor(() => !a.$("#set-lock-old").closest("[hidden]"));
  a.$("#set-lock-old").value = "0000"; a.$('[data-act="set-lock-off"]').click(); await waitFor(() => a.$("#set-lock-msg").textContent);
  assert.deepEqual(untranslated(a.$("#set-modes")), []);
  // Englische Oberfläche: der Satz zum Abtippen ist englisch
  const en = await boot({ settings: { uiLanguage: "en" } });
  await waitFor(() => en.$("#lock-parents").textContent.trim() === "For parents");
  en.$("#lock-parents").click(); await waitFor(() => en.$('[data-act="lock-forgot"]')); en.$('[data-act="lock-forgot"]').click(); await waitFor(() => en.$("#lock-forgot"));
  en.clock.t += 30000; en.$('[data-act="lock-check"]').click(); await waitFor(() => en.$("#lock-sentence"));
  assert.equal(en.$("#lock-sentence").textContent, sentenceFor("en"));
  assert.equal(en.$("#lock-sentence").getAttribute("lang"), "en");
});

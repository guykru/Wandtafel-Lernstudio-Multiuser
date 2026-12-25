// Eltern-Sperre, unabhängige Prüfung vom 9.12.2026 (Teil A: Ablauf der PIN-Prüfung und Oberfläche der Sperre).
// Sicherheit 1/5: Fehlversuch zuerst zählen und speichern, erst dann prüfen; ohne Speichern oder Lesen wird nicht geprüft.
// Daten 4: PIN setzen und Sperre ausschalten warten auf das Speichern. UI 2/3/5/7/8/12/13 und der Doppelklick im Sperr-Filter.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeLock, minutesText, pauseTick } from "../src/kids-lock.js";
import { takesFocus } from "../src/kids-lock-view.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { cardKey } from "../src/review.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const T0 = Date.parse("2026-12-09T09:00:00Z");
const C = (front, back) => ({ front: { text: front, language: "de" }, back: { text: back, language: "de" } });
const BUTTERFLY = [C("Was schlüpft aus dem Ei?", "Eine Raupe"), C("Was frisst die Raupe?", "Blätter")];
const KIDS = { kidsOn: true, purpose: "kids", kidsAge: "6-8" };
let LOCK = null; // einmal rechnen: PIN 1234
const lockFields = async () => (LOCK ??= await makeLock("1234"));

// Datenbank, deren Einstellungen sich auf Wunsch nicht schreiben (failWrite) oder nicht lesen (failRead) lassen
function shakyDb() {
  const db = fakeDb(), doc = db.doc.bind(db);
  db.doc = (path) => {
    const ref = doc(path);
    if (path !== "settings/main") return ref;
    const { get, set, update } = ref;
    return { ...ref, get: async () => { if (db.failRead) throw { code: "unavailable" }; return get(); }, set: async (v) => { if (db.failWrite) throw { code: "unavailable" }; return set(v); }, update: async (v) => { if (db.failWrite) throw { code: "unavailable" }; return update(v); } };
  };
  return db;
}

async function boot({ settings = {}, hash = "", db = fakeDb(), lock = true, clock = { t: T0 }, progress = true } = {}) {
  for (const l of [{ ...sampleLesson(), id: "s", title: "Schmetterling", cards: BUTTERFLY, audience: "kids" }]) if (!db.data.has(`lessons/${l.id}`)) db.data.set(`lessons/${l.id}`, l);
  if (progress && !db.data.has("progress/s")) db.data.set("progress/s", { lessonId: "s", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-05T09:00:00.000Z" });
  if (!db.data.has("settings/main")) db.data.set("settings/main", { autoPlay: false, voice: "off", ...KIDS, ...(lock ? await lockFields() : {}), ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://app.test/" });
  if (hash) win.location.hash = hash;
  const sample = fakeSample([]);
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date(clock.t), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $("#view")?.firstElementChild);
  const type = async (pin) => { for (const d of pin) { await waitFor(() => $(`#lock-pin [data-digit="${d}"]`)); $(`#lock-pin [data-digit="${d}"]`).click(); } };
  const openPin = async () => { await waitFor(() => $("#lock-parents") && !$("#lock-bar").hidden); $("#lock-parents").click(); await waitFor(() => $("#lock-pin")); };
  const unlock = async (pin = "1234") => { await openPin(); await type(pin); await waitFor(() => $("#lock-parents-page")); };
  const fire = (el, type, more = {}) => el.dispatchEvent(new win.Event(type, { bubbles: true, cancelable: true, ...more }));
  return { win, db, $, $$, type, openPin, unlock, fire, clock, sample, settings: () => db.data.get("settings/main") };
}
const en = (t) => lookup(EN, EN_PATTERNS, t);

test("Sicherheit 1: lässt sich der Fehlversuch nicht speichern, wird die PIN nicht geprüft (auch die richtige nicht)", async () => {
  const db = shakyDb();
  const a = await boot({ db });
  await a.openPin();
  db.failWrite = true;
  await a.type("0000");
  await waitFor(() => /Gerade nicht möglich\. Bitte später noch einmal\./.test(a.$("#lock-msg").textContent));
  await a.type("1234");
  await waitFor(() => a.$$("#lock-dots i.on").length === 0 && /Gerade nicht möglich/.test(a.$("#lock-msg").textContent));
  assert.equal(a.$("#lock-parents-page"), null, "ohne gespeicherten Zähler kein Entsperren");
  assert.ok(a.win.document.documentElement.classList.contains("kids-locked"));
  assert.equal(a.settings().kidsLockFails ?? 0, 0);
  // geht das Speichern wieder, zählt jeder Versuch
  db.failWrite = false;
  await a.type("0000");
  await waitFor(() => a.settings().kidsLockFails === 1 && /Noch 4 Versuche/.test(a.$("#lock-msg").textContent));
  await a.type("1234");
  await waitFor(() => a.$("#lock-parents-page"));
  assert.equal(a.settings().kidsLockFails, 0, "richtige PIN: Zähler zurück");
  assert.notEqual(en("Gerade nicht möglich. Bitte später noch einmal."), null);
});

test("Sicherheit 1: lässt sich der Stand der Sperre nicht lesen, wird nicht geprüft", async () => {
  const db = shakyDb();
  const a = await boot({ db });
  await a.openPin();
  db.failRead = true;
  await a.type("1234");
  await waitFor(() => /Gerade nicht möglich/.test(a.$("#lock-msg").textContent));
  assert.equal(a.$("#lock-parents-page"), null);
  db.failRead = false;
  await a.type("1234");
  await waitFor(() => a.$("#lock-parents-page"));
});

test("Sicherheit 1: der Zähler steht in der Datenbank, bevor das Ergebnis erscheint (Neuladen nach «stimmt nicht» setzt nichts zurück)", async () => {
  const a = await boot();
  await a.openPin();
  let seen = null;
  const obs = new a.win.MutationObserver(() => { if (seen === null && /stimmt nicht/.test(a.$("#lock-msg")?.textContent ?? "")) seen = a.settings().kidsLockFails; });
  obs.observe(a.$("#lock-pin"), { childList: true, subtree: true, characterData: true });
  await a.type("0000");
  await waitFor(() => seen !== null);
  obs.disconnect();
  assert.equal(seen, 1, "beim Erscheinen der Meldung ist der Versuch schon gespeichert");
});

test("Sicherheit 5: ohne Verschlüsselung des Browsers zählt kein Versuch, mit passendem Hinweis", async () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  const a = await boot();
  await a.openPin();
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: { randomUUID: () => "00000000-0000-4000-8000-000000000000", getRandomValues: (x) => x } });
  try {
    await a.type("1234");
    await waitFor(() => /keine Verschlüsselung/.test(a.$("#lock-msg").textContent));
    assert.match(a.$("#lock-msg").textContent, /lässt sich die PIN hier nicht prüfen/);
    assert.doesNotMatch(a.$("#lock-msg").textContent, /stimmt nicht/);
    assert.equal(a.settings().kidsLockFails ?? 0, 0, "nicht gezählt");
    assert.ok(a.win.document.documentElement.classList.contains("kids-locked"), "bleibt gesperrt");
  } finally { Object.defineProperty(globalThis, "crypto", real); }
  assert.notEqual(en("Dieser Browser bietet hier keine Verschlüsselung. Darum lässt sich die PIN hier nicht prüfen."), null);
});

test("Sicherheit 3: Doppelklick in der gesperrten Lektion bleibt ohne Wirkung (kein KI-Aufruf)", async () => {
  const a = await boot({ settings: { kidsAge: "9-12" }, progress: false });
  await waitFor(() => a.$('[data-act="pico-teach"]'));
  a.$('[data-act="pico-teach"]').click();
  await waitFor(() => a.win.location.hash === "#lektion" && a.$("#view svg.board"));
  const target = a.$("#view svg.board .el-group") ?? a.$("#view svg.board");
  let reached = 0;
  a.win.document.addEventListener("dblclick", () => { reached++; });
  const ev = new a.win.MouseEvent("dblclick", { bubbles: true, cancelable: true, detail: 2 });
  target.dispatchEvent(ev);
  assert.equal(reached, 0, "der Filter der Sperre hält den Doppelklick auf");
  assert.equal(ev.defaultPrevented, true);
  assert.equal(a.sample.calls.length, 0);
});

test("Daten 4: scheitert das Speichern der neuen PIN, gilt sie nicht und es steht kein Erfolg da", async () => {
  const db = shakyDb();
  const a = await boot({ db, lock: false, settings: { purpose: "explore" }, hash: "#profil" });
  await waitFor(() => a.$("#set-kids-lock"));
  a.$("#set-kids-lock").click();
  await waitFor(() => a.$("#set-lock-pin1") && !a.$("#set-lock-pin1").closest("[hidden]"));
  db.failWrite = true;
  a.$("#set-lock-pin1").value = "2468"; a.$("#set-lock-pin2").value = "2468"; a.$('[data-act="set-lock-save"]').click();
  await waitFor(() => /Das Speichern hat nicht geklappt/.test(a.$("#set-lock-msg").textContent));
  assert.doesNotMatch(a.$("#set-lock-msg").textContent, /eingeschaltet/);
  assert.equal(a.$("#set-kids-lock").checked, false);
  assert.equal(a.$("#set-kids-on").disabled, false, "im Fenster gilt keine Sperre");
  assert.equal(a.settings().kidsLockHash ?? "", "");
  assert.ok(a.$("#set-lock-pin1"), "das Formular bleibt offen für den nächsten Versuch");
  db.failWrite = false;
  a.$('[data-act="set-lock-save"]').click();
  await waitFor(() => /^[0-9a-f]{64}$/.test(a.settings().kidsLockHash ?? "") && /eingeschaltet/.test(a.$("#set-lock-msg").textContent));
  assert.notEqual(en("Das Speichern hat nicht geklappt. Die Sperre ist unverändert. Bitte nochmals versuchen."), null);
});

test("Daten 4: scheitert das Speichern beim Ausschalten, bleibt die Sperre in Kraft", async () => {
  const db = shakyDb();
  const a = await boot({ db }); await a.unlock(); a.$('[data-act="lock-settings"]').click(); // mit Sperre beginnt jeder Start gesperrt (Entscheid 9.12.2026): über «Für Eltern» in die Einstellungen
  await waitFor(() => a.$("#set-kids-lock"));
  a.$("#set-kids-lock").click();
  await waitFor(() => a.$("#set-lock-old") && !a.$("#set-lock-old").closest("[hidden]"));
  // der Zähler lässt sich noch schreiben, das Ausschalten danach nicht
  const doc = db.doc.bind(db);
  db.doc = (path) => { const ref = doc(path); if (path !== "settings/main") return ref; const { update, set } = ref; const off = (v) => v?.kidsLockHash === ""; return { ...ref, update: async (v) => { if (off(v)) throw { code: "unavailable" }; return update(v); }, set: async (v) => { if (off(v)) throw { code: "unavailable" }; return set(v); } }; };
  a.$("#set-lock-old").value = "1234"; a.$('[data-act="set-lock-off"]').click();
  await waitFor(() => /Das Speichern hat nicht geklappt/.test(a.$("#set-lock-msg").textContent));
  assert.equal(a.$("#set-kids-lock").checked, true);
  assert.equal(a.$("#set-kids-on").disabled, true);
  assert.match(a.settings().kidsLockHash, /^[0-9a-f]{64}$/);
});

test("Daten 4: «PIN ändern» meldet einen Fehler statt «Die neue PIN gilt.»; die alte PIN bleibt", async () => {
  const db = shakyDb();
  const a = await boot({ db });
  await a.unlock();
  const old = a.settings().kidsLockHash;
  a.$('[data-act="lock-change"]').click();
  await waitFor(() => a.$("#lock-pin1"));
  db.failWrite = true;
  a.$("#lock-pin1").value = "2468"; a.$("#lock-pin2").value = "2468"; a.$('[data-act="lock-save"]').click();
  await waitFor(() => /Das Speichern hat nicht geklappt/.test(a.$("#lock-msg").textContent));
  assert.ok(a.$("#lock-new"), "bleibt auf der Seite");
  assert.equal(a.settings().kidsLockHash, old);
});

test("UI 5: PIN-Felder ohne Passwort-Manager, nur Ziffern, zu langes Einfügen wird abgewiesen und gemeldet", async () => {
  const a = await boot({ lock: false, settings: { purpose: "explore" }, hash: "#profil" });
  await waitFor(() => a.$("#set-kids-lock"));
  a.$("#set-kids-lock").click();
  await waitFor(() => a.$("#set-lock-pin1") && !a.$("#set-lock-pin1").closest("[hidden]"));
  for (const f of [a.$("#set-lock-pin1"), a.$("#set-lock-pin2")]) {
    assert.equal(f.type, "text"); assert.equal(f.getAttribute("inputmode"), "numeric"); assert.equal(f.getAttribute("pattern"), "[0-9]*");
    assert.equal(f.getAttribute("autocomplete"), "off", "keine Vorschläge für SMS-Codes");
    assert.ok(f.classList.contains("pin-field"), "verdeckte Anzeige über die Klasse pin-field");
    for (const at of ["data-1p-ignore", "data-lpignore", "data-bwignore"]) assert.ok(f.hasAttribute(at), at);
    assert.equal(f.getAttribute("aria-describedby"), "set-lock-msg");
  }
  const p1 = a.$("#set-lock-pin1");
  p1.value = "12ab5"; a.fire(p1, "input");
  assert.equal(p1.value, "125", "Buchstaben fallen sofort weg");
  p1.value = "";
  const paste = (text) => { const ev = new a.win.Event("paste", { bubbles: true, cancelable: true }); ev.clipboardData = { getData: () => text }; p1.dispatchEvent(ev); return ev; };
  assert.equal(paste("987654").defaultPrevented, true);
  assert.equal(p1.value, "", "nichts still gekürzt");
  assert.match(a.$("#set-lock-msg").textContent, /Einfügen geht nur mit genau 4 Ziffern/);
  paste(" 9876 ");
  assert.equal(p1.value, "9876");
  assert.equal(a.$("#set-lock-msg").textContent, "");
  // Fehler: Meldung steht direkt unter den Feldern (vor den Knöpfen), das Feld ist als ungültig markiert
  a.$("#set-lock-pin2").value = "9875"; a.$('[data-act="set-lock-save"]').click();
  await waitFor(() => /nicht gleich/.test(a.$("#set-lock-msg").textContent));
  assert.equal(a.$("#set-lock-pin2").getAttribute("aria-invalid"), "true");
  assert.ok(a.$("#set-kids-lock-box").contains(a.$("#set-lock-msg")), "Meldung im Formular");
  assert.ok(a.$("#set-lock-msg").compareDocumentPosition(a.$('[data-act="set-lock-save"]')) & a.win.Node.DOCUMENT_POSITION_FOLLOWING, "Meldung vor den Knöpfen");
  a.fire(a.$("#set-lock-pin2"), "input");
  assert.equal(a.$("#set-lock-pin2").hasAttribute("aria-invalid"), false);
  // Escape schliesst das Formular wie «Abbrechen»
  a.$("#set-lock-pin1").dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  assert.equal(a.$("#set-lock-pin1"), null);
  assert.equal(a.win.document.activeElement, a.$("#set-kids-lock"));
  assert.ok(a.$("#set-lock-msg").isConnected, "die Meldung bleibt in der Seite");
  assert.notEqual(en("Einfügen geht nur mit genau 4 Ziffern."), null);
  // «Aktuelle PIN» beim Ausschalten: gleiche Art Feld
  const b = await boot(); await b.unlock(); b.$('[data-act="lock-settings"]').click();
  await waitFor(() => b.$("#set-kids-lock"));
  b.$("#set-kids-lock").click();
  await waitFor(() => b.$("#set-lock-old") && !b.$("#set-lock-old").closest("[hidden]"));
  assert.equal(b.$("#set-lock-old").type, "text"); assert.equal(b.$("#set-lock-old").getAttribute("autocomplete"), "off"); assert.ok(b.$("#set-lock-old").classList.contains("pin-field"));
});

test("UI 2: Rückfrage «Lernstand löschen» hat Rolle und Namen, Escape bricht ab, «Ja» löscht nur einmal", async () => {
  const k0 = cardKey(BUTTERFLY[0]);
  const db = fakeDb();
  db.data.set("progress/s", { lessonId: "s", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-05T09:00:00.000Z", kidsCards: { [k0]: { box: 2, due: "2026-12-30T09:00:00.000Z" } } });
  const a = await boot({ db, settings: { kidsMoved: true } });
  await a.unlock();
  a.$('[data-act="lock-clear"]').click();
  await waitFor(() => a.$('[data-act="lock-clear-yes"]'));
  const box = a.$(".lock-confirm");
  assert.equal(box.getAttribute("role"), "group");
  const q = a.win.document.getElementById(box.getAttribute("aria-labelledby"));
  assert.match(q.textContent, /wirklich löschen/);
  for (const act of ["lock-clear-no", "lock-clear-yes"]) assert.equal(a.$(`[data-act="${act}"]`).getAttribute("aria-describedby"), q.id, "die Frage wird mit dem Knopf angesagt");
  a.$('[data-act="lock-clear-no"]').dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  assert.equal(a.$('[data-act="lock-clear-yes"]'), null, "Escape wie «Abbrechen»");
  assert.equal(a.win.document.activeElement, a.$('[data-act="lock-clear"]'));
  assert.equal(db.data.get("progress/s").kidsCards[k0].box, 2);
  a.$('[data-act="lock-clear"]').click();
  await waitFor(() => a.$('[data-act="lock-clear-yes"]'));
  const yes = a.$('[data-act="lock-clear-yes"]');
  yes.click(); yes.click();
  assert.equal(yes.getAttribute("aria-disabled"), "true", "während des Löschens kein zweites Mal");
  await waitFor(() => /gelöscht/.test(a.$("#lock-msg")?.textContent ?? ""));
});

test("UI 3: Restzeit ab 2 Stunden mit Minuten statt aufgerundet; Nachführen höchstens einmal pro Minute", () => {
  assert.equal(minutesText(60000), "1 Minute");
  assert.equal(minutesText(119 * 60000), "119 Minuten");
  assert.equal(minutesText(120 * 60000), "2 Stunden");
  assert.equal(minutesText(121 * 60000), "2 h 1 min");
  assert.equal(minutesText(24 * 3600000), "24 Stunden");
  assert.equal(en("Bitte 2 h 1 min warten."), "Please wait 2 h 1 min.");
  assert.equal(en("Bitte 2 Stunden warten."), "Please wait 2 hours.");
  // nächster Zeitpunkt, an dem sich die angezeigte Minute ändert (oder die Pause endet)
  assert.equal(pauseTick(4 * 60000), 60000);
  assert.equal(pauseTick(3 * 60000 + 5000), 5000);
  assert.equal(pauseTick(20000), 20000);
  assert.equal(pauseTick(0), 0);
});

test("UI 3: die Meldung der Pause sagt sich beim Nachführen nicht jede Minute an", async () => {
  const a = await boot({ settings: { kidsLockFails: 5, kidsLockUntil: new Date(T0 + 60000).toISOString() } });
  await a.openPin();
  await waitFor(() => /Bitte 1 Minute warten/.test(a.$("#lock-msg").textContent));
  assert.equal(a.$("#lock-msg").getAttribute("role"), "status");
  await waitFor(() => a.$("#lock-msg").getAttribute("aria-live") === "off"); // nach der ersten Ansage still, solange die Pause läuft
  // nach der Pause wieder ein gewöhnlicher Live-Bereich: der nächste Fehler wird angesagt
  a.clock.t += 61000;
  await a.type("0000");
  await waitFor(() => /Die PIN stimmt nicht/.test(a.$("#lock-msg").textContent));
  assert.equal(a.$("#lock-msg").hasAttribute("aria-live"), false);
});

test("UI 7: «Zurück» des Browsers auf einer Seite der Sperre führt zu Pico", async () => {
  const a = await boot();
  await a.openPin();
  a.win.history.back();
  await waitFor(() => a.$(".pico-page") && !a.$("#lock-pin"));
  assert.equal(a.win.location.hash, "#kinder");
  assert.ok(a.win.document.documentElement.classList.contains("kids-locked"));
});

test("UI 8: Wiedersperren nach 5 Minuten sagt es; Mausrad, Scrollen und Berühren zählen als Eingabe", async () => {
  const a = await boot();
  await a.unlock();
  a.clock.t += 4 * 60000;
  for (const type of ["wheel", "scroll", "touchstart"]) { a.fire(a.win.document.body, type); a.clock.t += 2 * 60000; }
  a.clock.t -= 2 * 60000;
  a.fire(a.win.document.body, "keydown");
  assert.ok(!a.win.document.documentElement.classList.contains("kids-locked"), "nach 8 Minuten mit Eingaben noch offen");
  a.clock.t += 5 * 60000 + 1000;
  a.fire(a.win.document.body, "wheel");
  await waitFor(() => a.win.document.documentElement.classList.contains("kids-locked") && a.$(".pico-page"));
  await waitFor(() => /Wieder gesperrt nach 5 Minuten ohne Eingabe\./.test(a.$("#pico-relocked")?.textContent ?? ""));
  assert.equal(a.$("#pico-relocked").getAttribute("role"), "status");
  assert.notEqual(en("Wieder gesperrt nach 5 Minuten ohne Eingabe."), null);
  // von Hand gesperrt: kein Hinweis
  const b = await boot();
  await b.unlock();
  b.$('[data-act="lock-again"]').click();
  await waitFor(() => b.$(".pico-page") && b.win.document.documentElement.classList.contains("kids-locked"));
  assert.equal(b.$("#pico-relocked"), null);
});

test("UI 13: gleiche Meldung wird neu gesetzt (für Vorleseprogramme); der Fokus springt nur vom Abschnitt oder von «Weiter» ins Satzfeld", async () => {
  const a = await boot();
  await a.openPin();
  a.$('[data-act="lock-forgot"]').click();
  await waitFor(() => a.$("#lock-forgot"));
  a.$('[data-act="lock-check"]').click();
  await waitFor(() => /Noch nicht/.test(a.$("#lock-msg").textContent));
  a.$('[data-act="lock-check"]').click();
  assert.equal(a.$("#lock-msg").textContent, "", "kurz geleert …");
  await waitFor(() => /Noch nicht/.test(a.$("#lock-msg").textContent));
  const box = a.$("#lock-forgot"), next = a.$('[data-act="lock-check"]'), back = a.$('#lock-forgot [data-act="lock-cancel"]'), body = a.win.document.body;
  assert.equal(takesFocus(box, box, body), true);
  assert.equal(takesFocus(next, box, body), true);
  assert.equal(takesFocus(body, box, body), true);
  assert.equal(takesFocus(null, box, body), true);
  assert.equal(takesFocus(back, box, body), false, "wer auf «Zurück zu Pico» steht, bleibt dort");
  assert.equal(takesFocus(a.$("#lock-parents"), box, body), false);
});

test("UI 4: die Erfolgsmeldung in «Für Eltern» kommt erst nach dem Einfügen in den Live-Bereich", async () => {
  const a = await boot();
  await a.unlock();
  a.$('[data-act="lock-change"]').click();
  await waitFor(() => a.$("#lock-pin1"));
  let emptyFirst = null;
  const view = a.$("#view"), put = view.replaceChildren.bind(view);
  view.replaceChildren = (...nodes) => { if (nodes[0]?.id === "lock-parents-page" && emptyFirst === null) emptyFirst = nodes[0].querySelector("#lock-msg").textContent === ""; return put(...nodes); };
  a.$("#lock-pin1").value = "2468"; a.$("#lock-pin2").value = "2468"; a.$('[data-act="lock-save"]').click();
  await waitFor(() => /Die neue PIN gilt\./.test(a.$("#lock-parents-page #lock-msg")?.textContent ?? ""));
  assert.equal(emptyFirst, true);
});

// ---------- Nachprüfung (9.12.2026): Nachbefunde 2, 3, 6, 7, 8, 9 und der Merker beim Speichern ----------
// Datenbank, deren Schreiben der Einstellungen wartet, bis das Tor aufgeht (hold), oder nur beim Zurücksetzen des Zählers scheitert (failReset)
function gateDb() {
  const db = fakeDb(), doc = db.doc.bind(db);
  db.open = () => {}; db.hold = () => { db.gate = new Promise((r) => { db.open = () => { db.gate = null; r(); }; }); };
  db.doc = (path) => {
    const ref = doc(path);
    if (path !== "settings/main") return ref;
    const { update } = ref;
    return { ...ref, update: async (v) => { if (db.failReset && v?.kidsLockFails === 0) throw { code: "unavailable" }; if (db.gate) await db.gate; return update(v); } };
  };
  return db;
}

test("Nachprüfung 2: dauert das Speichern des Versuchs, steht «Wird geprüft …» da, die Tasten ruhen, und die richtige PIN entsperrt danach", async () => {
  const db = gateDb();
  const a = await boot({ db });
  await a.openPin();
  db.hold();
  await a.type("1234");
  await waitFor(() => a.$("#lock-msg").textContent === "Wird geprüft …");
  assert.ok(a.$$("#lock-pin .lock-pad button").every((b) => b.getAttribute("aria-disabled") === "true"), "Tasten ruhen");
  assert.equal(a.$("#lock-parents-page"), null, "noch nicht entsperrt");
  assert.equal(a.$('[data-act="lock-cancel"]').hasAttribute("aria-disabled"), false, "«Zurück zu Pico» geht weiter");
  db.open();
  await waitFor(() => a.$("#lock-parents-page"));
  await waitFor(() => a.settings().kidsLockFails === 0);
  for (const t of ["Wird geprüft …", "Wird gespeichert …"]) assert.notEqual(en(t), null, t);
});

test("Nachprüfung 2 (Store): patchSettingsSure wartet auf das wirkliche Ende, auch über das Zeitlimit der Reihe hinaus; ein echter Fehler bleibt ein Fehler", async () => {
  const { createStore } = await import("../src/store.js");
  const db = gateDb(); db.data.set("settings/main", { kidsLockFails: 0 });
  const store = createStore(db, { now: () => new Date(T0), settingsMs: 20 });
  db.hold();
  await assert.rejects(store.patchSettings({ kidsLockFails: 1 }), (e) => e?.code === "timeout", "das übliche Speichern gibt nach dem Zeitlimit auf");
  let done = false; const sure = store.patchSettingsSure({ kidsLockFails: 2 }).then(() => { done = true; });
  await new Promise((r) => setTimeout(r, 60)); // länger als das Zeitlimit: das Versprechen ist noch offen (hier ist die feste Zeit der Gegenstand der Prüfung)
  assert.equal(done, false, "nicht vor dem Ende des Schreibens");
  db.open(); await sure;
  assert.equal(db.data.get("settings/main").kidsLockFails, 2);
  db.failReset = true;
  await assert.rejects(store.patchSettingsSure({ kidsLockFails: 0 }));
});

test("Nachprüfung 3: scheitert das Zurücksetzen nach der richtigen PIN, holt das entsperrte Fenster es bei einer späteren Eingabe nach", async () => {
  const db = gateDb();
  const a = await boot({ db, settings: { kidsLockFails: 4 } });
  db.failReset = true;
  await a.unlock();
  assert.equal(a.settings().kidsLockFails, 5, "der Versuch ist gezählt, das Zurücksetzen scheiterte");
  db.failReset = false; a.clock.t += 21000;
  a.fire(a.win.document.body, "keydown", { key: "Shift" });
  await waitFor(() => a.settings().kidsLockFails === 0 && a.settings().kidsLockUntil === "");
});

test("Nachprüfung 6: Escape in «PIN ändern» wirkt wie «Abbrechen»", async () => {
  const a = await boot();
  await a.unlock();
  a.$('[data-act="lock-change"]').click();
  await waitFor(() => a.$("#lock-new"));
  a.$("#lock-pin1").dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  await waitFor(() => !a.$("#lock-new") && a.$("#lock-parents-page"));
});

test("Nachprüfung 7: beim Speichern verschwindet die alte Meldung, der Knopf ist beschäftigt, «Wird gespeichert …» steht da", async () => {
  const db = gateDb();
  const a = await boot({ db });
  await a.unlock();
  a.$('[data-act="lock-change"]').click();
  await waitFor(() => a.$("#lock-new"));
  a.$("#lock-pin1").value = "4711"; a.$("#lock-pin2").value = "4712"; a.$('[data-act="lock-save"]').click();
  await waitFor(() => /nicht gleich/.test(a.$("#lock-msg").textContent));
  db.hold();
  a.$("#lock-pin2").value = "4711"; a.$('[data-act="lock-save"]').click();
  assert.equal(a.$("#lock-msg").textContent, "", "alte Meldung weg");
  assert.equal(a.$('[data-act="lock-save"]').getAttribute("aria-disabled"), "true");
  await waitFor(() => a.$("#lock-msg").textContent === "Wird gespeichert …");
  db.open();
  await waitFor(() => a.$("#lock-parents-page") && /Die neue PIN gilt/.test(a.$("#lock-msg").textContent));
});

test("Nachprüfung 8: kennt der Browser die verdeckte Anzeige nicht, ist das PIN-Feld ein Passwortfeld («neues Passwort»)", async () => {
  const a = await boot({ lock: false, settings: { purpose: "explore" }, hash: "#profil" });
  await waitFor(() => a.$("#set-kids-lock"));
  a.win.CSS = { supports: (prop) => prop !== "-webkit-text-security" };
  a.$("#set-kids-lock").click();
  await waitFor(() => a.$("#set-lock-pin1"));
  assert.equal(a.$("#set-lock-pin1").type, "password"); assert.equal(a.$("#set-lock-pin1").getAttribute("autocomplete"), "new-password");
  assert.equal(a.$("#set-lock-pin1").getAttribute("inputmode"), "numeric");
});

test("Nachprüfung 9: «Zurück zu Pico» geht den eigenen Verlaufseintrag zurück, statt ihn stehen zu lassen", async () => {
  const a = await boot();
  await a.openPin();
  assert.equal(a.win.history.state?.lockPage, true);
  const len = a.win.history.length;
  a.$('[data-act="lock-cancel"]').click();
  await waitFor(() => !a.$("#lock-pin") && a.$(".pico-page"));
  assert.notEqual(a.win.history.state?.lockPage, true, "die App steht nicht mehr auf dem Eintrag der Sperr-Seite");
  await a.openPin();
  assert.equal(a.win.history.length, len, "erneutes Öffnen legt keinen weiteren Eintrag an");
});

test("Nachprüfung 10: der Merker des Geräts folgt dem Ein- und Ausschalten der Sperre sofort (nicht erst nach dem Neuladen)", async () => {
  const a = await boot({ lock: false, settings: { purpose: "explore" }, hash: "#profil" });
  await waitFor(() => a.$("#set-kids-lock"));
  assert.equal(a.win.localStorage.getItem("wandtafel.kidsLock"), null);
  a.$("#set-kids-lock").click();
  await waitFor(() => a.$("#set-lock-pin1"));
  a.$("#set-lock-pin1").value = "1234"; a.$("#set-lock-pin2").value = "1234"; a.$('[data-act="set-lock-save"]').click();
  await waitFor(() => a.win.localStorage.getItem("wandtafel.kidsLock") === "de");
  a.$("#set-kids-lock").click();
  await waitFor(() => a.$("#set-lock-old"));
  a.$("#set-lock-old").value = "1234"; a.$('[data-act="set-lock-off"]').click();
  await waitFor(() => a.win.localStorage.getItem("wandtafel.kidsLock") === null);
});

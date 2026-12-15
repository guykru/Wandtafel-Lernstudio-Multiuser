// Elfte Prüfung, C-2: «Wiederholen», gemischte Wiederholung und Selbsttest melden nicht mehr «Gewusst … kommt am … wieder»,
// wenn das Speichern der Bewertung fehlschlug. Wie in der Runde (round.js): Fehler melden, nicht mitzählen, Fokus bleibt.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { renderReview } from "../src/cards.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const UNSAVED = /Die Bewertung wurde nicht gespeichert\. Die Karte bleibt fällig\./;
// Datenbank, deren Schreiben in «progress» fehlschlägt, sobald db.fail gesetzt ist (Lesen geht weiter).
function flakyDb() {
  const db = fakeDb(), doc = db.doc.bind(db);
  db.doc = (path) => { const d = doc(path); if (!String(path).startsWith("progress/")) return d;
    const no = async () => { throw { code: "unavailable", message: "db unavailable" }; };
    return { ...d, set: (v) => (db.fail ? no() : d.set(v)), update: (v) => (db.fail ? no() : d.update(v)) }; };
  return db;
}
async function boot(db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  return { win, doc: win.document, $ };
}
const lostFocus = (doc) => { const a = doc.activeElement; return !a || a === doc.body || !a.isConnected || !!a.closest("[hidden]"); };
const two = (t) => [{ front: { text: t + "1?", language: "de" }, back: { text: "A1", language: "de" } }, { front: { text: t + "2?", language: "de" }, back: { text: "A2", language: "de" } }];
function seed(db, ids, settings = {}) {
  for (const id of ids) { db.data.set("lessons/" + id, { ...sampleLesson(), id, title: "Lektion " + id, topic: "T" + id, cards: two(id) });
    db.data.set("progress/" + id, { lessonId: id, seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" }); }
  db.data.set("settings/main", { voice: "off", purpose: "learn", autoPlay: false, autoChosen: true, listenThrough: false, ...settings });
}

test("C-2 Baustein: meldet onRate «nicht gespeichert», zählt die Karte nicht und die Meldung ersetzt «Gewusst …»", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'), el = win.document.getElementById("v");
  let fail = null;
  renderReview(el, two("x"), { due: [0, 1], onRate: (_i, _ok, unsaved) => { fail = unsaved; return "2026-12-03T09:00:00.000Z"; } });
  el.querySelector('[data-act="review-reveal"]').click(); el.querySelector('[data-act="review-known"]').click();
  assert.match(el.querySelector(".review-next").textContent, /^Gewusst\. Die Karte kommt am/);
  assert.match(el.querySelector(".card-tally").textContent, /^1 gewusst/);
  assert.equal(typeof fail, "function", "onRate bekommt eine Rückmeldung für «nicht gespeichert»");
  fail();
  assert.match(el.querySelector(".review-next").textContent, UNSAVED);
  assert.equal(el.querySelector(".review-next").getAttribute("role"), "status");
  assert.match(el.querySelector(".card-tally").textContent, /^0 gewusst/);
  assert.equal(el.querySelector(".card-bars .ok"), null, "kein Strich «gewusst»");
  assert.equal(win.document.activeElement, el.querySelector("button.card"), "der Fokus bleibt auf der Karte");
});
test("C-2 Baustein: schlägt das Speichern der letzten Karte fehl, steht die Meldung auch beim Abschluss", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'), el = win.document.getElementById("v");
  let fail = null;
  renderReview(el, two("x"), { due: [0], onRate: (_i, _ok, unsaved) => { fail = unsaved; return "2026-12-03T09:00:00.000Z"; } });
  el.querySelector('[data-act="review-reveal"]').click(); el.querySelector('[data-act="review-known"]').click();
  assert.match(el.textContent, /Für heute ist alles wiederholt\./);
  const at = win.document.activeElement;
  fail();
  assert.match(el.querySelector('[role="status"].review-next')?.textContent ?? "", UNSAVED);
  assert.doesNotMatch(el.textContent, /Für heute ist alles wiederholt\./, "nicht «alles wiederholt», wenn eine Bewertung fehlt");
  assert.ok(win.document.activeElement === at && at.isConnected, "der Fokus bleibt");
});

test("C-2 «Wiederholen» einer Lektion: Speichern schlägt fehl → Meldung, «0 gewusst», Karte bleibt fällig, Fokus bleibt", async () => {
  const db = flakyDb(); seed(db, ["l1"]);
  const { $, win, doc } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion");
  win.location.hash = "#karten";
  await waitFor(() => $('[data-act="review-reveal"]'));
  db.fail = true;
  $('[data-act="review-reveal"]').click(); $('[data-act="review-known"]').click();
  await waitFor(() => UNSAVED.test($(".review-next")?.textContent ?? ""));
  assert.match($(".card-tally").textContent, /^0 gewusst/);
  assert.equal(db.data.get("progress/l1").cards, undefined, "nichts gespeichert");
  assert.ok(!lostFocus(doc), "der Fokus ist nicht verloren");
  // der Stand im Speicher ist zurückgesetzt: die zweite Karte geht (Datenbank wieder da), die erste bleibt ohne Stand
  db.fail = false;
  $('[data-act="review-reveal"]').click(); $('[data-act="review-known"]').click();
  await waitFor(() => Object.keys(db.data.get("progress/l1").cards ?? {}).length === 1);
  await waitFor(() => /Heute fällig: 1 Karte/.test($("#due-all")?.textContent ?? ""));
});

test("C-2 gemischte Wiederholung: Speichern schlägt fehl → Meldung statt «Gewusst …», nicht mitgezählt", async () => {
  const db = flakyDb(); seed(db, ["l1", "hp"], { aidMixed: true });
  const { $, win, doc } = await boot(db);
  win.location.hash = "#karten";
  (await waitFor(() => $('#due-all [data-act="due-all-review"]')), $('#due-all [data-act="due-all-review"]')).click();
  await waitFor(() => $("#mixed-from") && $('[data-act="review-reveal"]'));
  db.fail = true;
  $('[data-act="review-reveal"]').click(); $('[data-act="review-known"]').click();
  await waitFor(() => UNSAVED.test($(".review-next")?.textContent ?? ""));
  assert.match($(".card-tally").textContent, /^0 gewusst/);
  assert.ok(!lostFocus(doc), "der Fokus ist nicht verloren");
  assert.ok(["l1", "hp"].every((id) => db.data.get("progress/" + id).cards === undefined), "nichts gespeichert");
});

test("C-2 Selbsttest: Speichern schlägt fehl → Meldung im Selbsttest, Fokus bleibt", async () => {
  const db = flakyDb(); seed(db, ["l1"], { aidFeel: false });
  const { $, win, doc } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  const box = await (async () => { await waitFor(() => $("#selftest")); return $("#selftest"); })();
  box.open = true; box.dispatchEvent(new win.Event("toggle"));
  await waitFor(() => box.querySelector('[data-act="selftest-show"]'));
  db.fail = true;
  box.querySelector('[data-act="selftest-show"]').click(); box.querySelector('[data-act="selftest-known"]').click();
  await waitFor(() => UNSAVED.test(box.querySelector('.msg[role="status"]')?.textContent ?? ""));
  assert.equal(doc.activeElement, box.querySelector('[data-act="selftest-show"]'), "der Fokus steht auf «Antwort zeigen» der nächsten Frage"); // der Reiter «Üben» ist im Test nicht gewählt, darum nicht lostFocus
  // Datenbank wieder da: die nächste Bewertung geht, die Meldung verschwindet mit dem nächsten Test
  db.fail = false;
  box.querySelector('[data-act="selftest-show"]').click(); box.querySelector('[data-act="selftest-known"]').click();
  await waitFor(() => Object.keys(db.data.get("progress/l1").cards ?? {}).length === 1);
});

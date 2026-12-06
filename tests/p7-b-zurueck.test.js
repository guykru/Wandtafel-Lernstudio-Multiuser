// Siebte Prüfung: «zurück übersetzen» stellt den aufbewahrten Wortlaut nur wieder her, wenn seither kein Text geändert wurde.
import test from "node:test";
import assert from "node:assert/strict";
import { translateAndSave } from "../src/lesson-translate.js";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const textsOf = (p) => Object.values(JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>"))));
function translator() { const fn = async (p) => { fn.calls++; return { text: JSON.stringify({ t: Object.fromEntries(textsOf(p).map((x, i) => [i + 1, `${fn.calls % 2 ? "EN" : "DE"}:${x}`])) }) }; }; fn.calls = 0; return fn; }
function setup() {
  const db = fakeDb(), store = createStore(db, { now: () => new Date("2026-12-06T10:00:00") });
  const lesson = { ...validateLesson({ ...sampleLesson(), language: "de", practice: { requirements: ["Ein Azure-Abo ist vorhanden."], pitfalls: [],
    guide: [{ title: "Portal öffnen", action: "Öffne das Azure-Portal und wähle Host Pools.", check: "Die Liste erscheint." }, { title: "Pool anlegen", action: "Klicke auf Erstellen und fülle das Formular aus.", check: "Der Pool steht in der Liste." }], guideVia: "portal" } }).lesson, id: "l1" };
  db.data.set("lessons/l1", lesson);
  const state = { local: new Map(), lessons: [lesson], extras: {}, signatures: new Map(), settings: {} };
  const ctx = { store, state, sample: translator(), signature: (l) => JSON.stringify(l.steps), pendingFor: () => null, changeExtras: async () => {}, where: () => "#karte" };
  return { db, store, ctx, lesson };
}

test("Unverändert: zurück geht es ohne Claude-Aufruf, der alte Wortlaut steht wieder da", async () => {
  const { db, ctx, lesson } = setup();
  await translateAndSave(ctx, "l1", "en");
  assert.equal(typeof db.data.get("lessons/l1").original.of, "string", "Fingerabdruck aufbewahrt");
  const calls = ctx.sample.calls;
  const back = await translateAndSave(ctx, "l1", "de");
  assert.equal(back.restored, true); assert.equal(ctx.sample.calls, calls);
  assert.equal(db.data.get("lessons/l1").practice.guide[0].title, lesson.practice.guide[0].title);
});

test("Anleitung nach dem Übersetzen neu erzeugt (gleich viele Schritte): zurück übersetzt Claude neu, die neue Anleitung bleibt", async () => {
  const { db, store, ctx } = setup();
  await translateAndSave(ctx, "l1", "en");
  await store.saveGuide("l1", [{ title: "Sign in with az", action: "Run az login and pick the subscription for the pool.", check: "The subscription is shown." }, { title: "Create with az", action: "Run az desktopvirtualization hostpool create with the name.", check: "The pool is listed by az." }], "cli");
  const calls = ctx.sample.calls;
  const back = await translateAndSave(ctx, "l1", "de");
  const g = db.data.get("lessons/l1").practice;
  assert.equal(back.restored, false); assert.ok(ctx.sample.calls > calls, "Claude übersetzt neu");
  assert.equal(g.guide[0].title, "DE:Sign in with az"); assert.equal(g.guideVia, "cli");
});

test("Aufbewahrung ohne Fingerabdruck (vor der siebten Prüfung): im Zweifel neu übersetzen", async () => {
  const { db, ctx } = setup();
  await translateAndSave(ctx, "l1", "en");
  const raw = db.data.get("lessons/l1"); db.data.set("lessons/l1", { ...raw, original: { language: raw.original.language, texts: raw.original.texts } });
  const calls = ctx.sample.calls;
  const back = await translateAndSave(ctx, "l1", "de");
  assert.equal(back.restored, false); assert.ok(ctx.sample.calls > calls);
});

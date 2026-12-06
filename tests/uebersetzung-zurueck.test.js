// Entscheid Guy (6.12.2026): Beim Übersetzen bleibt die bisherige Fassung aufbewahrt; zurückwechseln stellt ihren Wortlaut ohne Claude-Aufruf wieder her.
import test from "node:test";
import assert from "node:assert/strict";
import { translateLesson } from "../src/translate.js";
import { translateAndSave } from "../src/lesson-translate.js";
import { validateLesson } from "../src/schema.js";
import { cardKey } from "../src/review.js";
import { sampleLesson } from "./helpers.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const textsOf = (p) => Object.values(JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>"))));
function translator() {
  const fn = async (p) => { fn.calls++; return { text: JSON.stringify({ t: Object.fromEntries(textsOf(p).map((x, i) => [i + 1, `EN:${x}`])) }) }; };
  fn.calls = 0; return fn;
}
function setup() {
  const lesson = { ...validateLesson({ ...sampleLesson(), language: "de" }).lesson, id: "l1" };
  const state = { local: new Map([["l1", lesson]]), lessons: [lesson], extras: {}, signatures: new Map(), settings: {} };
  const shown = [];
  const ctx = { store: { ready: false }, state, sample: translator(), signature: (l) => JSON.stringify(l.steps), pendingFor: () => null, changeExtras: async () => {},
    where: () => "#lektion", openLesson: (id, o) => shown.push(o.flash) };
  return { lesson, state, ctx, shown };
}

test("hin und zurück: der deutsche Wortlaut kommt genau zurück, ohne zweiten Claude-Aufruf", async () => {
  const { lesson, state, ctx } = setup();
  const en = await translateAndSave(ctx, "l1", "en");
  assert.equal(en.lesson.title, "EN:Azure Virtual Desktop");
  assert.equal(state.local.get("l1").original.language, "de");
  assert.equal(ctx.sample.calls, 1);
  const de = await translateAndSave(ctx, "l1", "de");
  assert.equal(ctx.sample.calls, 1, "kein weiterer Aufruf");
  const back = validateLesson(state.local.get("l1")).lesson;
  assert.equal(back.language, "de");
  assert.deepEqual(back.steps, lesson.steps);
  assert.deepEqual(back.cards, lesson.cards);
  assert.equal(cardKey(back.cards[0]), cardKey(lesson.cards[0]), "Kartenschlüssel wie vorher");
  assert.equal(de.restored, true);
  // … und wieder nach Englisch: auch das ohne Aufruf
  await translateAndSave(ctx, "l1", "en");
  assert.equal(ctx.sample.calls, 1);
  assert.equal(state.local.get("l1").title, "EN:Azure Virtual Desktop");
});

test("Meldung beim Zurückwechseln; nach einer Änderung am Aufbau übersetzt Claude neu", async () => {
  const { state, ctx, shown } = setup();
  state.current = { id: "l1" };
  await translateAndSave(ctx, "l1", "en");
  state.current = { id: "l1" };
  await translateAndSave(ctx, "l1", "de");
  assert.deepEqual(shown, ["Die Lektion ist übersetzt.", "Die frühere Fassung ist wieder da."]);
  assert.ok(lookup(EN, EN_PATTERNS, "Die frühere Fassung ist wieder da."));
  // Aufbau geändert (ein Schritt weniger): die aufbewahrten Texte passen nicht mehr
  await translateAndSave(ctx, "l1", "en");
  const cur = state.local.get("l1");
  state.local.set("l1", { ...cur, steps: cur.steps.slice(0, -1), editedAt: "x" });
  const calls = ctx.sample.calls;
  await translateAndSave(ctx, "l1", "de");
  assert.equal(ctx.sample.calls, calls + 1);
});

test("translateLesson: unpassende oder feindliche aufbewahrte Texte werden übergangen", async () => {
  const lesson = { ...validateLesson({ ...sampleLesson(), language: "en" }).lesson, id: "l1" };
  for (const original of [{ language: "de", texts: ["zu", "wenig"] }, { language: "en", texts: [] }, { language: "de", texts: "x" }, { language: "de" }, null, "x"]) {
    const s = translator();
    const r = await translateLesson(s, lesson, "de", { original });
    assert.equal(s.calls, 1); assert.notEqual(r.restored, true);
  }
});

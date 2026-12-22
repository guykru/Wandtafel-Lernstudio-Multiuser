// Zwölfte Prüfung (22.12.2026), Nachprüfung: N-1 bis N-6.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { cleanExtras } from "../src/extras.js";
import { cardKey } from "../src/review.js";
import { validateLesson, isProof } from "../src/schema.js";
import { weekSummary } from "../src/week.js";
import { coverage } from "../src/goal.js";
import * as i4 from "../src/ideen4.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";

const C = (f, b) => ({ front: { text: f, language: "de" }, back: { text: b, language: "de" } });

test("N-1: Karten einlesen bleibt bei vielen «falschen» Zitaten in einer Zeile schnell", () => {
  const text = ';"a"x'.repeat(50000); // 250 KB, vorher 2,8 s
  let best = Infinity, res = null;
  for (let k = 0; k < 3; k++) { const t0 = performance.now(); res = i4.parseCardList(text, { sep: ";" }); best = Math.min(best, performance.now() - t0); }
  assert.ok(best < 500, `${Math.round(best)} ms`);
  assert.ok(res);
});

test("N-2: nach «Neu erzeugen» zeigt dasselbe Fenster kein «kennst du schon» der alten Fassung", async () => {
  const AT = new Date("2026-12-07T10:00:00");
  const db = fakeDb(), base = sampleLesson();
  db.data.set("lessons/l1", { ...base, id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-06", priorCheck: true, purpose: "learn" });
  db.data.set("extras/l1", { lessonId: "l1", learn4: { prior: { at: AT.toISOString(), known: [0, 1] } } });
  const fresh = { ...base, title: "Neu", steps: base.steps.map((s, i) => ({ ...s, title: "Neu " + i })) };
  const sample = async () => ({ text: JSON.stringify(fresh) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => AT, wait: noWait, shrink: async (f) => f });
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]') && $('[data-act="regenerate"]'));
  assert.ok($$(".known-tag").length > 0, "vorher sind Schritte als bekannt markiert");
  const more = $("#lesson-more"); if (more) more.open = true;
  $('[data-act="regenerate"]').click();
  await waitFor(() => $('[data-act="regenerate-confirm"]'));
  $('[data-act="regenerate-confirm"]').click();
  await waitFor(() => /Neu 0/.test(db.data.get("lessons/l1").steps[0].title));
  await waitFor(() => i4.learn4Of(cleanExtras(db.data.get("extras/l1"))).prior === undefined);
  await waitFor(() => $$(".known-tag").length === 0);
});

test("N-3: nach einer neuen Fassung zählen die Karten des alten Checks weiter nicht als wiederholt; der Check läuft neu", async () => {
  const AT = new Date("2026-12-20T09:00:00.000Z"), now = new Date("2026-12-20T12:00:00.000Z");
  const store = createStore(fakeDb(), { now: () => AT });
  const cards = [C("Was ist ein Host Pool?", "Gruppe")], k0 = cardKey(cards[0]), lesson = { ...sampleLesson(), id: "L1", cards };
  await store.saveLesson(lesson); await store.markSeen("L1", 0);
  await store.rateCard("L1", k0, true);
  await store.changeExtras("L1", (x) => i4.setPrior(x, { known: [0], cards: [k0] }, AT));
  const goal = { title: "P", date: "2027-03-01", topics: [{ title: "T", lessons: ["L1"] }] };
  const count = async () => { const progress = await store.listProgress({ fresh: true }), extras = await store.listExtras({ fresh: true });
    return { reviewed: weekSummary([lesson], progress, [], now, extras).reviewed, shaky: coverage(goal, [lesson], progress, now, extras).topics[0].shaky }; };
  assert.deepEqual(await count(), { reviewed: 0, shaky: 0 });
  await store.resetProgress("L1");
  assert.deepEqual(await count(), { reviewed: 0, shaky: 0 });
  const l4 = i4.learn4Of(await store.getExtras("L1"));
  assert.deepEqual([...i4.knownSteps({ learn4: l4 })], []);
  assert.equal(l4.prior.old, true);
  assert.equal(i4.priorWanted({ settings: { priorCheck: true }, learn: true, lesson: { steps: [1, 2, 3, 4] }, seen: 0, l4 }), true);
  // ein neuer Check ersetzt den alten Vermerk
  assert.equal(i4.learn4Of(i4.setPrior({ learn4: l4 }, { known: [1] }, now)).prior.old, undefined);
});

const kidsRaw = (more) => ({ id: "t", title: "Python", audience: "kids", status: "quick", sourceType: "claude", issues: [{ title: "Einrückung", text: "Tabs" }],
  steps: [1, 2, 3].map((i) => ({ title: "S" + i, scene: { elements: [{ id: "a", type: "box", label: "x", col: 1, row: 1 }] }, lines: [{ text: "Zeile" }],
    commands: [{ shell: "Python", code: "print('Hallo')", note: "gibt Hallo aus" }] })), ...more });
test("N-4: Schnellversion aus KI-Wissen für Kinder behält Code-Zeilen; alles mit fremdem Inhalt verliert sie", () => {
  const own = validateLesson(kidsRaw()).lesson;
  assert.equal(own.steps[0].commands?.[0]?.code, "print('Hallo')");
  assert.equal(own.issues.length, 1);
  const today = new Date().toISOString().slice(0, 10);
  for (const more of [{ status: "researched", sourceType: "research", asOf: today }, { sourceType: "website" }, { sourceType: "document" }, { downgraded: true }, { unverified: true }]) {
    const l = validateLesson(kidsRaw(more)).lesson;
    assert.ok(l.steps.every((s) => !s.commands?.length), JSON.stringify(more));
    assert.equal(l.issues.length, 0, JSON.stringify(more));
  }
});

test("N-5/N-6: leere Bing-Fundstellen und ein Punkt im Anhang verstecken kein Ziel", () => {
  const wiki = Buffer.from("https://en.wikipedia.org/wiki/DNS").toString("base64").replace(/=+$/, "");
  const no = (url) => assert.equal(isProof({ url }), false, url), yes = (url) => assert.equal(isProof({ url }), true, url);
  no(`https://www.bing.com/ck/a?u=a1QQ&u=a1QQ&u=a1QQ&u=a1QQ&u=a1${wiki}`);
  no(`https://www.bing.com/ck/a?u=a1${wiki}`);
  for (const tail of ["#a.bc", "?x=a.bc", "#learn.microsoft.com"]) no(`https://archive.ph/abcde${tail}`);
  no("https://archive.ph/abcde");
  yes("https://archive.ph/2024/learn.microsoft.com/azure");
  yes("https://archive.ph/2024.05.01-120000/https://learn.microsoft.com/azure");
  no("https://archive.ph/2024/en.wikipedia.org/wiki/DNS");
});

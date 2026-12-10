// Lernideen Paket 1 (9.12.2026, alle im Modus «Lernen»): Verblassende Kreide, Aus dem Gedächtnis zeichnen, Wenn–dann-Plan, Gefühl gegen Wirklichkeit.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { cleanExtras, mergeExtras, addFeel, setPlan, isEmpty, MAX_FEEL } from "../src/extras.js";
import { lessonFade, fadeMap } from "../src/fade.js";
import { planDay, planText, plansDue, makePlan, renderPlans } from "../src/plan.js";
import { feelSeries, feelSentence, feelAfter, renderFeel } from "../src/feel.js";
import { drawParts, drawResult, drawSentence, drawSteps } from "../src/memory-draw.js";
import { cardKey } from "../src/review.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-09T09:00:00");
const card = (t) => ({ front: { text: t, language: "de" }, back: { text: "x", language: "de" } });

// ---------- Daten ----------
test("Extras: Gefühl und Plan werden geprüft, begrenzt und beim Abgleich zusammengeführt", () => {
  let x = addFeel(null, { guess: 70, hits: 2, total: 3 }, new Date("2026-12-01T10:00:00Z"));
  assert.deepEqual(x.feel, [{ at: "2026-12-01T10:00:00.000Z", guess: 70, hits: 2, total: 3 }]);
  assert.equal(isEmpty(x), false);
  for (const bad of [{ guess: 101, hits: 1, total: 2 }, { guess: -1, hits: 1, total: 2 }, { guess: 50, hits: 3, total: 2 }, { guess: 50.5, hits: 1, total: 2 }, { guess: "50", hits: 1, total: 2 }, { guess: 50, hits: 0, total: 0 }]) {
    assert.equal(cleanExtras({ feel: [{ ...bad, at: "2026-12-01T10:00:00Z" }] }).feel, undefined, JSON.stringify(bad));
  }
  assert.equal(cleanExtras({ feel: [{ guess: 50, hits: 1, total: 2, at: "2999-01-01T00:00:00Z" }] }).feel, undefined, "Zukunft zählt nicht");
  let many = null; for (let i = 0; i < MAX_FEEL + 5; i++) many = addFeel(many, { guess: 50, hits: 1, total: 2 }, new Date(Date.UTC(2026, 0, 1, 0, i)));
  assert.equal(many.feel.length, MAX_FEEL);
  assert.equal(many.feel.at(-1).at, new Date(Date.UTC(2026, 0, 1, 0, MAX_FEEL + 4)).toISOString(), "die jüngsten bleiben");
  const p = setPlan(null, { when: "morning", where: "laptop", day: "2026-12-10", at: "2026-12-09T09:00:00.000Z" });
  assert.equal(p.plan.when, "morning");
  assert.equal(setPlan(p, { when: "nie", where: "laptop", day: "2026-12-10" }).plan, undefined, "unbekannter Wert");
  assert.equal(setPlan(p, null).plan, undefined);
  const m = mergeExtras(x, p);
  assert.equal(m.feel.length, 1); assert.equal(m.plan.where, "laptop");
  assert.equal(mergeExtras(m, m).feel.length, 1, "doppelt eingelesen: keine Doppelten");
});
test("Extras: Übungsergebnis «draw» wird als Kachel gespeichert", () => {
  assert.ok(cleanExtras({ tiles: { draw: { at: "2026-12-01T10:00:00Z", hits: 2, total: 3 } } }).tiles.draw);
});

// ---------- Verblassende Kreide ----------
test("Verblassende Kreide: Stufen aus Tagen und Kartenstand; nie angefangen: nichts", () => {
  const l = { id: "a", cards: [card("A?")] }, key = cardKey(l.cards[0]);
  const days = (n) => new Date(NOW.getTime() - n * 86400000).toISOString();
  assert.equal(lessonFade(l, null, NOW), null);
  assert.equal(lessonFade(l, {}, NOW), null);
  assert.equal(lessonFade(l, { lastVisit: days(1) }, NOW).key, "good");
  assert.equal(lessonFade(l, { lastVisit: days(6) }, NOW).key, "faded", "ohne Karteistand gilt ein Abstand von 3 Tagen");
  assert.equal(lessonFade(l, { lastVisit: days(20) }, NOW).key, "gone");
  // Fach 4 (14 Tage): zuletzt vor 10 Tagen bewertet = noch gut; Fach 1 (1 Tag): vor 10 Tagen = fast weg
  const due = (n) => new Date(NOW.getTime() + n * 86400000).toISOString();
  assert.equal(lessonFade(l, { cards: { [key]: { box: 4, due: due(4) } } }, NOW).key, "good");
  assert.equal(lessonFade(l, { cards: { [key]: { box: 1, due: due(-9) } } }, NOW).key, "gone");
  const f = lessonFade(l, { lastVisit: days(6) }, NOW);
  assert.match(f.label, /Verblasst/); assert.equal(f.days, 6);
  assert.equal(fadeMap([l, { id: "b", cards: [] }], { a: { lastVisit: days(1) } }, NOW).size, 1);
});

// ---------- Wenn–dann-Plan ----------
test("Plan: Tag, Satz, Anzeige in «Heute» und Ablauf", () => {
  const mon = new Date("2026-12-07T09:00:00"), sat = new Date("2026-12-12T09:00:00");
  assert.equal(planDay("tonight", mon), "2026-12-07");
  assert.equal(planDay("morning", mon), "2026-12-08");
  assert.equal(planDay("weekend", mon), "2026-12-12");
  assert.equal(planDay("weekend", sat), "2026-12-12", "am Wochenende gilt heute");
  assert.equal(planText({ when: "morning", where: "laptop" }), "morgen nach dem Kaffee, am Laptop");
  const lessons = [{ id: "a", title: "Eins" }, { id: "b", title: "Zwei" }, { id: "c", title: "Drei" }, { id: "d", title: "Vier" }];
  const at = "2026-12-01T08:00:00.000Z";
  const extras = { a: { plan: { when: "tonight", where: "home", day: "2026-12-09", at } }, b: { plan: { when: "morning", where: "home", day: "2026-12-10", at } }, c: { plan: { when: "tonight", where: "home", day: "2026-12-09", at } }, d: { plan: { when: "tonight", where: "home", day: "2026-11-20", at } } };
  const progress = { c: { lastVisit: "2026-12-09T08:00:00.000Z" }, a: { lastVisit: "2026-12-05T08:00:00.000Z" } }; // a: ein Blick VOR dem Plantag erledigt den Plan nicht
  const due = plansDue(lessons, extras, progress, NOW);
  assert.deepEqual(due.map((x) => x.id), ["a"], "b liegt in der Zukunft, c ist erledigt (danach gelernt), d ist über 14 Tage alt");
  assert.equal(makePlan("morning", "laptop", NOW).day, "2026-12-10");
  const win = makeDom("<!DOCTYPE html><body><div id=b></div></body>"), h = (t, a = {}, ...k) => { const n = win.document.createElement(t); for (const [x, v] of Object.entries(a)) { if (x === "text") n.textContent = v; else if (x === "onclick") n.addEventListener("click", v); else n.setAttribute(x, v); } n.append(...k); return n; };
  const box = win.document.getElementById("b"); const calls = [];
  renderPlans(h, box, due, { open: (id) => calls.push(["open", id]), clear: (id) => calls.push(["clear", id]) });
  assert.equal(box.hidden, false); assert.match(box.textContent, /Dein Plan: Eins wiederholen, heute Abend, zu Hause/);
  assert.equal(plansDue([{ id: "a", title: "Eins" }], { a: { plan: { when: "tonight", where: "home", day: "2026-12-04", at } } }, {}, NOW)[0].text, "war vor 5 Tagen geplant, zu Hause", "später: nicht mehr «heute Abend»");
  assert.equal(plansDue([{ id: "a", title: "Eins" }], { a: { plan: { when: "morning", where: "laptop", day: "2026-12-09", at } } }, {}, NOW)[0].text, "heute nach dem Kaffee, am Laptop");
  box.querySelector('[data-act="plan-clear"]').click(); box.querySelector('[data-act="plan-open"]').click();
  assert.deepEqual(calls, [["clear", "a"], ["open", "a"]]);
  renderPlans(h, box, [], {}); assert.equal(box.hidden, true);
});

// ---------- Gefühl gegen Wirklichkeit ----------
test("Gefühl: Reihe, Sätze ohne Wertung, Bild als Text lesbar", () => {
  const e = (i, g, hits) => ({ at: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(), guess: g, hits, total: 4 });
  const extras = { a: { feel: [e(0, 80, 2), e(2, 80, 3)] }, b: { feel: [e(1, 90, 2)] } };
  const s = feelSeries(extras);
  assert.deepEqual(s.map((x) => [x.guess, x.result]), [[80, 50], [90, 50], [80, 75]]);
  assert.match(feelSentence(s.slice(0, 2)), /Noch zu wenige/);
  assert.match(feelSentence(s), /im Schnitt 25 Prozentpunkte über dem Ergebnis/);
  assert.doesNotMatch(feelSentence(s), /falsch|schlecht|Fehler/i);
  assert.match(feelSentence([{ guess: 40, result: 80 }, { guess: 40, result: 80 }, { guess: 50, result: 80 }]), /unter dem Ergebnis/);
  assert.match(feelSentence([{ guess: 70, result: 75 }, { guess: 70, result: 75 }, { guess: 70, result: 75 }]), /nah beieinander/);
  assert.equal(feelAfter(70, 2, 4), "Du hattest 70 % erwartet, das Ergebnis ist 50 % (20 Prozentpunkte unter deinem Gefühl).");
  assert.equal(feelAfter(30, 3, 4), "Du hattest 30 % erwartet, das Ergebnis ist 75 % (45 Prozentpunkte über deinem Gefühl).", "Ergebnis höher als das Gefühl: darüber");
  assert.match(feelAfter(50, 2, 4), /nah an deinem Gefühl/);
  const win = makeDom("<!DOCTYPE html><body><section id=b></section></body>"), box = win.document.getElementById("b");
  renderFeel(win.document, box, s);
  const svg = box.querySelector("svg"); assert.ok(svg);
  assert.match(svg.getAttribute("aria-label"), /Gefühl: 80, 90, 80 Prozent\. Ergebnis: 50, 50, 75 Prozent/);
  assert.equal(svg.querySelectorAll("path").length, 3);
  renderFeel(win.document, box, s.slice(0, 1)); assert.equal(box.querySelector("svg"), null, "unter 3 Einträgen kein Bild");
});

// ---------- Aus dem Gedächtnis zeichnen ----------
const threeBoxes = () => { const l = { ...sampleLesson(), id: "l1" }; l.steps = l.steps.map((s) => ({ ...s, scene: { elements: [
  { type: "box", id: "a", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "b", col: 1, row: 0, label: "Gateway" }, { type: "box", id: "c", col: 2, row: 0, label: "Host Pool" },
  { type: "arrow", id: "ab", from: "a", to: "b" }, { type: "arrow", id: "bc", from: "b", to: "c" }] }, lines: [{ text: "x", language: "de", reveal: ["a", "b", "c", "ab", "bc"] }] })); return l; };
test("Zeichnen: Schritte, Teile und Ergebnis aus den Markierungen", () => {
  const l = threeBoxes();
  assert.equal(drawSteps(l).length, 5);
  assert.deepEqual(drawParts(l, 0).map((p) => p.label), ["Benutzer", "Gateway", "Host Pool"]);
  const parts = drawParts(l, 0);
  assert.deepEqual(drawResult(parts, { a: "had", b: "missed", c: "wrong" }), { hits: 1, total: 3 });
  assert.deepEqual(drawResult(parts, {}), { hits: 0, total: 3 }, "nicht markiert zählt nicht als «hatte ich»");
  assert.match(drawSentence({ hits: 2, total: 3 }), /^2 von 3 Teilen hattest du\. .*nicht nach einer Note/);
  assert.equal(drawSteps({ ...sampleLesson() }).length, 0, "weniger als drei Kästen: keine Übung");
});

test("Zeichenfläche: Stift, Kasten, Pfeil, Rückgängig, Leeren; Überlagerung mit blassem Original", async () => {
  const { drawCanvas, overlay } = await import("../src/memory-draw.js");
  const win = makeDom("<!DOCTYPE html><body></body>"), doc = win.document, c = drawCanvas(doc, { label: "x" });
  const ev = (type, x, y) => c.svg.dispatchEvent(new win.MouseEvent(type, { clientX: x, clientY: y, bubbles: true }));
  ev("pointerdown", 10, 10); ev("pointermove", 50, 40); ev("pointerup", 50, 40);
  c.setTool("box"); ev("pointerdown", 100, 100); ev("pointermove", 200, 180); ev("pointerup", 200, 180);
  c.setTool("arrow"); ev("pointerdown", 0, 0); ev("pointermove", 80, 0); ev("pointerup", 80, 0);
  assert.deepEqual(c.items.map((i) => i.t), ["pen", "box", "arrow"]);
  ev("pointerdown", 5, 5); ev("pointerup", 5, 5); assert.equal(c.items.length, 3, "ein blosser Klick ist kein Strich");
  assert.equal(c.svg.querySelectorAll(".mem-ink > *").length, 3);
  c.undo(); assert.equal(c.items.length, 2); assert.equal(c.empty(), false); c.clear(); assert.equal(c.empty(), true);
  ev("pointerdown", 1, 1); ev("pointermove", 30, 30); ev("pointerup", 30, 30);
  const wrap = overlay(doc, { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }] }, "Original", c.svg.querySelector(".mem-ink"));
  assert.ok(wrap.querySelector(".mem-orig")); assert.ok(wrap.querySelector(".mem-mine .mem-ink, .mem-mine polyline"));
  assert.equal(drawResult([{ id: "__proto__" }, { id: "constructor" }], { a: "had" }).hits, 0, "Element-ids sind frei wählbar");
  assert.equal(drawResult([{ id: "__proto__" }], new Map([["__proto__", "had"]])).hits, 1);
});

// ---------- In der App ----------
async function boot(db, { url = "" } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" + url });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  await tick();
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const seedDb = (lesson, settings = {}) => { const db = fakeDb(); db.data.set("lessons/l1", lesson); db.data.set("settings/main", { voice: "off", mode: "normal", pauseAtDemo: false, purpose: "learn", ...settings }); return db; };
async function finished(db) {
  const r = await boot(db);
  r.$('svg.map [data-id="l1"]').dispatchEvent(new r.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => r.$("#lesson-end") && !r.$("#lesson-end").hidden);
  return r;
}
test("Selbsttest: erst «Wie sicher bist du?», danach der Vergleich; der Eintrag wird gespeichert", async () => {
  const db = seedDb({ ...sampleLesson(), id: "l1" });
  const { $, win } = await finished(db);
  $('#lesson-end [data-act="end-test"]').click(); await tick();
  const box = $("#selftest"); await waitFor(() => box.querySelector("#feel-range"));
  assert.match(box.textContent, /Wie sicher bist du\?/);
  const range = box.querySelector("#feel-range"); range.value = "80"; range.dispatchEvent(new win.Event("input"));
  assert.equal(box.querySelector(".feel-out").textContent, "80 %");
  box.querySelector('[data-act="feel-go"]').click(); await waitFor(() => box.querySelector('[data-act="selftest-show"]'));
  box.querySelector('[data-act="selftest-show"]').click(); box.querySelector('[data-act="selftest-known"]').click();
  await waitFor(() => db.data.get("extras/l1")?.feel?.length === 1);
  assert.deepEqual([db.data.get("extras/l1").feel[0].guess, db.data.get("extras/l1").feel[0].hits, db.data.get("extras/l1").feel[0].total], [80, 1, 1]);
  assert.equal(box.querySelector(".feel-after").getAttribute("role"), "status");
  assert.match(box.querySelector(".feel-after").textContent, /Du hattest 80 % erwartet, das Ergebnis ist 100 % \(20 Prozentpunkte über deinem Gefühl\)/);
});
test("Selbsttest: «Überspringen» startet ohne Eintrag; im Modus Entdecken wird nicht gefragt", async () => {
  const db = seedDb({ ...sampleLesson(), id: "l1" });
  const { $ } = await finished(db);
  $('#lesson-end [data-act="end-test"]').click(); await tick();
  const box = $("#selftest"); await waitFor(() => box.querySelector('[data-act="feel-skip"]'));
  box.querySelector('[data-act="feel-skip"]').click(); await waitFor(() => box.querySelector('[data-act="selftest-show"]'));
  box.querySelector('[data-act="selftest-show"]').click(); box.querySelector('[data-act="selftest-known"]').click(); await tick(30);
  assert.equal(db.data.get("extras/l1")?.feel, undefined);
  const db2 = seedDb({ ...sampleLesson(), id: "l1" }, { purpose: "explore", learnOffer: false });
  const r2 = await finished(db2);
  r2.$('#lesson-end [data-act="end-test"]').click(); await tick();
  const b2 = r2.$("#selftest"); await waitFor(() => b2.querySelector('[data-act="selftest-show"]'));
  assert.equal(b2.querySelector("#feel-range"), null);
});
test("Selbsttest: die Einstellung «Gefühl gegen Wirklichkeit» schaltet die Frage ab", async () => {
  const db = seedDb({ ...sampleLesson(), id: "l1" }, { aidFeel: false });
  const { $ } = await finished(db);
  $('#lesson-end [data-act="end-test"]').click(); await tick();
  const box = $("#selftest"); await waitFor(() => box.querySelector('[data-act="selftest-show"]'));
  assert.equal(box.querySelector("#feel-range"), null);
});
test("Lektionsende: Wenn–dann-Plan wählen und speichern; in «Heute» erst ab dem Tag, nach dem Lernen weg", async () => {
  const db = seedDb({ ...sampleLesson(), id: "l1" });
  const { $, win } = await finished(db);
  const save = $('#lesson-end [data-act="plan-save"]'); assert.equal(save.disabled, true);
  $('#lesson-end [data-act="plan-morning"]').click(); assert.equal(save.disabled, true, "erst wenn Wann und Wo gewählt sind");
  $('#lesson-end [data-act="plan-laptop"]').click(); assert.equal(save.disabled, false);
  assert.equal($('#lesson-end [data-act="plan-morning"]').getAttribute("aria-pressed"), "true");
  save.click(); await waitFor(() => db.data.get("extras/l1")?.plan);
  assert.deepEqual([db.data.get("extras/l1").plan.when, db.data.get("extras/l1").plan.where, db.data.get("extras/l1").plan.day], ["morning", "laptop", "2026-12-10"]);
  assert.match($("#lesson-end .plan-block").textContent, /Dein Plan: morgen nach dem Kaffee, am Laptop/);
  $('#lesson-end [data-act="plan-change"]').click(); await waitFor(() => !db.data.get("extras/l1")?.plan);
  assert.ok($('#lesson-end [data-act="plan-save"]'));
  void win;
});
test("Lektionsende: «Überspringen» blendet den Plan aus; im Modus Entdecken oder abgeschaltet gibt es ihn nicht", async () => {
  const { $ } = await finished(seedDb({ ...sampleLesson(), id: "l1" }));
  $('#lesson-end [data-act="plan-skip"]').click(); assert.equal($("#lesson-end .plan-block").hidden, true);
  const r2 = await finished(seedDb({ ...sampleLesson(), id: "l1" }, { aidPlan: false }));
  assert.equal(r2.$("#lesson-end .plan-block"), null);
  const r3 = await finished(seedDb({ ...sampleLesson(), id: "l1" }, { purpose: "explore", learnOffer: false }));
  assert.equal(r3.$("#lesson-end .plan-block"), null);
});
test("Wandtafel: ein Plan für heute steht in «Heute»; «Plan löschen» entfernt ihn", async () => {
  const db = seedDb({ ...sampleLesson(), id: "l1" });
  db.data.set("extras/l1", { plan: { when: "tonight", where: "home", day: "2026-12-09", at: "2026-12-08T08:00:00.000Z" } });
  const { $ } = await boot(db);
  await waitFor(() => $("#plans") && !$("#plans").hidden);
  assert.match($("#plans").textContent, /Dein Plan: Azure Virtual Desktop wiederholen, heute Abend, zu Hause/);
  $('#plans [data-act="plan-clear"]').click(); await waitFor(() => $("#plans").hidden);
  assert.equal(db.data.get("extras/l1")?.plan, undefined);
});
test("Wandtafel: Gefühl und Ergebnis erscheinen ab einem Eintrag, das Bild ab drei", async () => {
  const db = seedDb({ ...sampleLesson(), id: "l1" });
  const e = (d) => ({ at: `2026-12-0${d}T10:00:00.000Z`, guess: 80, hits: 1, total: 2 });
  db.data.set("extras/l1", { feel: [e(1)] });
  const { $ } = await boot(db);
  await waitFor(() => $("#feel") && !$("#feel").hidden);
  assert.match($("#feel").textContent, /Noch zu wenige/); assert.equal($("#feel svg"), null);
  const db3 = seedDb({ ...sampleLesson(), id: "l1" }); db3.data.set("extras/l1", { feel: [e(1), e(2), e(3)] });
  const r3 = await boot(db3); await waitFor(() => r3.$("#feel svg"));
  const db0 = seedDb({ ...sampleLesson(), id: "l1" }, { aidFeel: false }); db0.data.set("extras/l1", { feel: [e(1), e(2), e(3)] });
  const r0 = await boot(db0); await waitFor(() => r0.$('svg.map [data-id="l1"]'));
  assert.equal(r0.$("#feel").hidden, true);
});
test("Wandtafel: verblasste Lektion wird blasser, mit Text; abschaltbar; im Modus Entdecken nichts", async () => {
  const mk = (settings) => { const db = seedDb({ ...sampleLesson(), id: "l1" }, settings); db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-11-01T10:00:00.000Z" }); return db; };
  const { $ } = await boot(mk({}));
  await waitFor(() => $("svg.map .node.fade-2"));
  assert.match($('svg.map [data-id="l1"]').getAttribute("aria-label"), / – Fast weg/);
  assert.equal($("svg.map .node .fade-mark text").textContent, "Fast weg");
  const off = await boot(mk({ aidChalk: false })); await waitFor(() => off.$('svg.map [data-id="l1"]'));
  assert.equal(off.$("svg.map .node.fade-2"), null);
  const ex = await boot(mk({ purpose: "explore" })); await waitFor(() => ex.$('svg.map [data-id="l1"]'));
  assert.equal(ex.$("svg.map .node.fade-2"), null);
});
test("Liste nach Thema: Stand als Text und «Auffrischen» bei verblasster Lektion", async () => {
  const db = seedDb({ ...sampleLesson(), id: "l1" }); db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-11-01T10:00:00.000Z" });
  const { $ } = await boot(db);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('[data-act="list-view"]').click();
  await waitFor(() => $(".topic-fade"));
  assert.match($(".topic-fade").textContent, /^Fast weg · vor 3[0-9] Tagen$/);
  assert.ok($('[data-act="fade-refresh"]'));
});
test("Zeichnen: Kachel im Reiter «Üben», Original darüber, Markieren, Ergebnis wird gespeichert", async () => {
  const db = seedDb(threeBoxes());
  const { $, win } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $("#draw"));
  const box = $("#draw"); box.open = true; box.dispatchEvent(new win.Event("toggle")); await tick();
  assert.ok(box.querySelector("svg.mem-canvas")); assert.ok(box.querySelector("#mem-text"), "Textfeld statt Zeichnen");
  assert.match(box.querySelector(".mem-stage").textContent, /Zeichne das Gesamtbild.*schreib es unten auf/); assert.match(box.querySelector("label[for=mem-text]").textContent, /schreib auf/);
  box.querySelector("#mem-text").value = "Benutzer, Gateway";
  box.querySelector('[data-act="mem-done"]').click(); await tick();
  assert.ok(box.querySelector(".mem-stack")); assert.equal(box.querySelector(".mem-orig"), null, "ohne Zeichnung bleibt das Original voll sichtbar"); assert.match(box.textContent, /Dein Text: Benutzer, Gateway/);
  const finish = box.querySelector('[data-act="mem-finish"]'); assert.equal(finish.disabled, true);
  const rows = [...box.querySelectorAll(".mem-part")]; assert.equal(rows.length, 3);
  rows[0].querySelector('[data-act="mem-had"]').click(); rows[1].querySelector('[data-act="mem-had"]').click(); rows[2].querySelector('[data-act="mem-missed"]').click();
  assert.equal(finish.disabled, false); finish.click();
  assert.match(box.querySelector(".mem-sentence").textContent, /^2 von 3 Teilen hattest du/);
  await waitFor(() => db.data.get("extras/l1")?.tiles?.draw);
  assert.deepEqual([db.data.get("extras/l1").tiles.draw.hits, db.data.get("extras/l1").tiles.draw.total], [2, 3]);
  assert.equal(db.data.get("extras/l1").drill, undefined, "kein Eintrag bei «Tafel aufbauen»");
});
test("Englisch: Plan, Gefühl, Zeichnen und Verblassen sind übersetzt", async () => {
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js"), { lookup } = await import("../src/i18n.js"), t = (k) => lookup(EN, EN_PATTERNS, k);
  assert.equal(t("Fast weg"), "Almost gone"); assert.equal(t("Wann und wo wiederholst du das?"), "When and where will you review this?");
  assert.equal(t("Dein Plan: morgen nach dem Kaffee, am Laptop. Er steht in der Zeile «Heute»."), "Your plan: tomorrow after coffee, on the laptop. It appears in the “Today” row.");
  assert.equal(t(feelAfter(70, 2, 4)), "You expected 70 %, the result is 50 % (20 percentage points below your feeling).");
  assert.match(t(feelSentence([{ guess: 90, result: 50 }, { guess: 90, result: 50 }, { guess: 90, result: 50 }])), /^In the last 3 self-tests your feeling was on average 40 percentage points above/);
  assert.match(t(drawSentence({ hits: 2, total: 3 })), /^You had 2 of 3 parts/);
  assert.equal(t("wiederholen, heute Abend, zu Hause"), "review, this evening, at home");
});

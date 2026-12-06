// Sechste Prüfung (6.12.2026), Bereich A: Momente, Denkfehler, Aufbauen.
import test from "node:test";
import assert from "node:assert/strict";
const { addMoment, cleanExtras, momentStep, stepSig, MAX_MOMENTS } = await import("../src/extras.js");
const { validateLesson, sceneOf } = await import("../src/schema.js");
const { rebuildOrder } = await import("../src/rebuild.js");
const { collectMoments, renderMoments } = await import("../src/moments-view.js");
const { sampleLesson } = await import("./helpers.js");
const { makeDom } = await import("./dom.js");
const { settle } = await import("../src/anim.js");
const { renderScene, revealAll } = await import("../src/scene.js");

const { insertBranch } = await import("../src/branch-view.js");
const { parseOther } = await import("../src/explain-other.js");
const myth = () => { const l = sampleLesson();
  l.steps[1] = { title: "Denkfehler", myth: true, scene: { elements: [
    { type: "box", id: "w1", col: 0, row: 0, label: "Ein Server", wrong: true }, { type: "box", id: "w2", col: 2, row: 0, label: "Alles lokal", wrong: true },
    { type: "box", id: "r1", col: 0, row: 0, label: "Gateway" }, { type: "box", id: "r2", col: 2, row: 0, label: "Broker" }, { type: "box", id: "r3", col: 4, row: 0, label: "Host" }] },
    lines: [{ text: "Viele denken: Alles läuft auf einem Server.", reveal: ["w1", "w2"] }, { text: "In Wahrheit sind es drei Dienste.", reveal: ["r1", "r2", "r3"], anim: { type: "swap", hide: ["w1", "w2"], show: ["r1", "r2", "r3"] } }] };
  return validateLesson(l).lesson; };

test("U1 Moment merken: der 61. Moment darf nicht still den ältesten löschen", () => {
  let x = {}; const t0 = Date.parse("2026-12-01T10:00:00Z");
  for (let i = 0; i < MAX_MOMENTS; i++) x = addMoment(x, { step: 0, line: 0, text: `Satz ${i}`, stepTitle: "S", sig: "1.a" }, new Date(t0 + i * 1000)).extras;
  assert.equal(x.moments.length, MAX_MOMENTS);
  assert.throws(() => addMoment(x, { step: 0, line: 0, text: "Satz neu", stepTitle: "S", sig: "1.a" }, new Date(t0 + 999000)), (e) => e.code === "too_many_moments" && /schon 60 Momente/.test(e.message));
  assert.equal(addMoment(x, { step: 0, line: 0, text: "Satz 0", stepTitle: "S", sig: "1.a" }).added, false, "ein schon gemerkter Satz meldet weiter «schon gemerkt»");
});

test("U2 Denkfehler: «Tafel aus dem Kopf aufbauen» fragt nicht nach den falschen Kästen", () => {
  const l = myth(); assert.equal(l.steps[1].myth, true);
  const order = rebuildOrder(l, 1).map((o) => o.label);
  assert.ok(!order.includes("Ein Server") && !order.includes("Alles lokal"), `Aufbauen verlangt das falsche Bild: ${order.join(", ")}`);
});

test("U3 Denkfehler: die kleine Tafel eines Moments zeigt den Endzustand (falsche Kästen ausgeblendet), wie das Gesamtbild", () => {
  const l = myth(), win = makeDom('<!DOCTYPE html><body><div id="b"></div></body>'), doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) n.append(c); return n; };
  const m = addMoment({}, { step: 1, line: 1, text: l.steps[1].lines[1].text, stepTitle: l.steps[1].title, sig: stepSig(l, 1) }).extras;
  const box = doc.getElementById("b");
  renderMoments({ h, doc, allLessons: () => [l], state: { extras: { l1: m } }, openLesson() {}, changeExtras: async () => {} }, box);
  const mini = box.querySelector("svg.board.mini"); assert.ok(mini);
  // Referenz: so sieht der fertig gezeigte Schritt aus (overview-part.js: revealAll + settle)
  const ref = doc.createElementNS("http://www.w3.org/2000/svg", "svg"); renderScene(ref, sceneOf(l, 1)); revealAll(ref); settle(ref, l, 1);
  const cls = (svg, id) => svg.querySelector(`[data-el="${id}"]`).getAttribute("class");
  assert.equal(cls(mini, "w1"), cls(ref, "w1"), `Moment-Tafel zeigt den falschen Kasten sichtbar: mini="${cls(mini, "w1")}" Endzustand="${cls(ref, "w1")}"`);
});

test("U4 Schema: «wrong» ohne «myth» bzw. ohne swap, der es ausblendet, bleibt nicht als Warnfarbe stehen", () => {
  const l = sampleLesson();
  l.steps[0].scene.elements[0].wrong = true; // kein myth, kein swap
  const v = validateLesson(l).lesson;
  assert.ok(!v.steps[0].scene.elements[0].wrong, "Element behält wrong:true (Warnfarbe), obwohl der Schritt kein Denkfehler ist");
});

test("U5 Schema: «myth» ohne swap, der die falschen Elemente ausblendet, gilt nicht als Denkfehler-Schritt", () => {
  const l = sampleLesson();
  l.steps[0].myth = true; l.steps[0].scene.elements[0].wrong = true; l.steps[1].builds = true; l.steps[1].scene.elements = [{ type: "box", id: "c", col: 4, row: 0, label: "Neu" }]; l.steps[1].lines = [{ text: "Weiter.", reveal: ["c"] }];
  const v = validateLesson(l).lesson;
  const carried = sceneOf(v, 1).elements.filter((e) => e.wrong).map((e) => e.id);
  assert.deepEqual(carried, [], `das falsche Element steht in der geerbten Tafel des nächsten Schritts weiter: ${carried}`);
});

test("U7 Moment merken: derselbe Satz gilt als «schon gemerkt», auch wenn sein Schritt nach «Als Abzweigung anhängen» weiter hinten steht", () => {
  const l = validateLesson(sampleLesson()).lesson; l.steps.forEach((s, i) => { s.lines[0].text = `Satz von Schritt ${i + 1}.`; });
  const mark = (lesson, i, x) => addMoment(x, { step: i, line: 0, text: lesson.steps[i].lines[0].text, stepTitle: lesson.steps[i].title, sig: stepSig(lesson, i) });
  const first = mark(l, 2, {}); assert.ok(first.added);
  const branch = { ...l.steps[0], title: "Antwort", branch: { question: "Frage?", id: "abc" }, lines: [{ text: "Antwort.", reveal: [] }] };
  const l2 = validateLesson(insertBranch(l, 1, [branch])).lesson; // Schritt 3 steht nun an Stelle 3 statt 2
  assert.equal(momentStep(l2, first.extras.moments[0]), 3, "Kontrolle: der alte Moment findet seinen Schritt");
  const again = mark(l2, 3, first.extras);
  assert.equal(again.added, false, "derselbe Satz wird ein zweites Mal gemerkt (momentKey enthält die Schrittnummer)");
  assert.equal(collectMoments([l2], { l1: again.extras }).length, 1);
});


test("Anders erklären: «wrong» und «myth» aus der Modellantwort fallen weg", () => {
  const l = validateLesson(sampleLesson()).lesson;
  const text = JSON.stringify({ steps: [{ title: "Anders", myth: true, scene: { elements: [{ type: "box", id: "x1", col: 0, row: 0, label: "Falsch", wrong: true }, { type: "box", id: "x2", col: 2, row: 0, label: "Richtig" }] },
    lines: [{ text: "Viele denken das.", reveal: ["x1"] }, { text: "Es ist anders.", reveal: ["x2"], anim: { type: "swap", hide: ["x1"], show: ["x2"] } }] }] });
  const [step] = parseOther(text, l, 0, "Anders erklärt");
  assert.ok(step && !step.myth && !step.scene.elements.some((e) => e.wrong));
});

test("Schema: ein Denkfehler, dessen swap nur einen Teil des falschen Bilds ausblendet, blendet alles Falsche aus", () => {
  const l = myth(); // w1 und w2 falsch
  l.steps[1].lines[1].anim.hide = ["w1"];
  const v = validateLesson(JSON.parse(JSON.stringify(l))).lesson;
  assert.equal(v.steps[1].myth, true);
  assert.deepEqual(v.steps[1].lines[1].anim.hide, ["w1", "w2"]);
});

test("stepSig: je Lektions-Objekt gemerkt, ein neues Objekt rechnet neu", () => {
  const l = validateLesson(sampleLesson()).lesson, a = stepSig(l, 0);
  assert.equal(stepSig(l, 0), a);
  const l2 = { ...l, steps: l.steps.map((s, i) => (i ? s : { ...s, title: "Ganz anders" })) };
  assert.notEqual(stepSig(l2, 0), a);
  assert.equal(stepSig(l, 0), a);
});

test("Englisch: Meldung bei 60 Momenten", async () => {
  const { lookup } = await import("../src/i18n.js"), { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  assert.match(lookup(EN, EN_PATTERNS, "Es sind schon 60 Momente gemerkt. Entferne zuerst einen."), /already kept 60 moments/);
});

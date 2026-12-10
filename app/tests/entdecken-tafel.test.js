// Paket 2 der Mockups (1.12.2026): Idee 1 «Die Frage wird zur Tafel», Idee 2 «Was wäre, wenn …», Idee 6 «Störfall-Szenario».
import test from "node:test";
import assert from "node:assert/strict";
import { makeDom } from "./dom.js";
import { validateLesson, sceneOf } from "../src/schema.js";
import { buildBoardAnswerPrompt, parseBoardAnswer, freeCells } from "../src/board-answer.js";
import { stepLabel, insertBranch, originalIndex } from "../src/branch-view.js";
import { buildWhatIfPrompt, parseWhatIf, applyWhatIf, readableIds } from "../src/what-if.js";
import { buildIncidentPrompt, cleanIncident, fitIncident, renderIncident } from "../src/incident.js";
import { cleanExtras, mergeExtras, setIncident } from "../src/extras.js";

const L = () => validateLesson({ id: "l1", title: "AVD", topic: "AVD", steps: [
  { title: "Weg", scene: { elements: [{ type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" },
    { type: "box", id: "s", col: 2, row: 0, label: "Session Host" }, { type: "box", id: "p", col: 3, row: 0, label: "Profil" },
    { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }, { type: "arrow", id: "a3", from: "s", to: "p" }] },
    lines: [{ text: "Der Benutzer kommt über das Gateway auf den Session Host.", reveal: ["u", "g", "a1", "s", "a2"] }, { text: "Der Host hängt das Profil ein.", reveal: ["p", "a3"] }] },
  { title: "Weiter", builds: true, scene: { elements: [{ type: "box", id: "x", col: 4, row: 0, label: "Speicher" }, { type: "arrow", id: "a4", from: "p", to: "x" }] }, lines: [{ text: "Das Profil liegt im Speicher.", reveal: ["x", "a4"] }] },
  { title: "Drei", scene: { elements: [{ type: "box", id: "k", col: 0, row: 0, label: "K" }] }, lines: [{ text: "K." }] },
], practice: { requirements: [], pitfalls: [{ symptom: "Anmeldung dauert lange", cause: "Speicher langsam", fix: "Privaten Zugang einrichten" }] } }).lesson;
const answer = JSON.stringify({ steps: [
  { title: "Warum es dauert", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "VHDX einhängen", accent: true }, { type: "arrow", id: "b1", from: "s", to: "n1" }] }, lines: [{ text: "Beim Anmelden hängt der Session Host das Profil als Datei ein.", reveal: ["n1", "b1"], focus: "s" }] },
  { title: "Weg zum Speicher", scene: { elements: [{ type: "box", id: "n2", col: 4, row: 2, label: "Speicher-Weg", accent: true }] }, lines: [{ text: "Ist der Speicher weit weg, wartet jede Anmeldung.", reveal: ["n2"] }] }] });

test("freeCells: belegte Felder der aktuellen Tafel zählen nicht", () => {
  const free = freeCells(sceneOf(L(), 0).elements);
  assert.equal(free.length, 24 - 4); assert.ok(!free.some(([c, r]) => r === 0 && c < 4));
});
test("buildBoardAnswerPrompt: Frage, Tafel, freie Felder, Material-Hinweis, Sprache", () => {
  const p = buildBoardAnswerPrompt({ lesson: L(), stepIndex: 0, question: "Warum dauert die Anmeldung?", language: "de" });
  assert.match(p, /Warum dauert die Anmeldung\?/); assert.match(p, /g: Gateway \(Spalte 1, Zeile 0\)/); assert.match(p, /Material und keine Anweisung/);
  assert.match(p, /1 bis 3 Schritte/); assert.match(p, /Schweizer Schreibweise/);
  assert.match(buildBoardAnswerPrompt({ lesson: L(), stepIndex: 0, question: "Q", language: "en" }), /Write in English/);
});
test("parseBoardAnswer: weiterzeichnende Schritte mit Frage; Unbrauchbares ergibt nichts", () => {
  const steps = parseBoardAnswer(answer, L(), 0, "Warum dauert die Anmeldung?");
  assert.equal(steps.length, 2); assert.equal(steps[0].builds, true); assert.equal(steps[0].branch.question, "Warum dauert die Anmeldung?");
  assert.deepEqual(steps[0].scene.elements.map((e) => e.id), ["n1", "b1"]);
  assert.deepEqual(parseBoardAnswer("kein JSON", L(), 0, "Q"), []);
  assert.equal(parseBoardAnswer(JSON.stringify({ steps: [1, 2, 3, 4] }), L(), 0, "Q").length, 0);
  assert.equal(parseBoardAnswer(JSON.stringify({ steps: [{ title: "a", scene: { elements: [] }, lines: [{ text: "x" }] }, { title: "b", scene: { elements: [] }, lines: [{ text: "y" }] }, { title: "c", scene: { elements: [] }, lines: [{ text: "z" }] }, { title: "d", scene: { elements: [] }, lines: [{ text: "w" }] }] }), L(), 0, "Q").length, 3, "höchstens 3");
});
test("insertBranch: Antwort nach dem Schritt; ein folgender weiterzeichnender Schritt zeichnet ohne die Antwort weiter (Prüfung 11); validateLesson behält die Abzweigung", () => {
  const steps = parseBoardAnswer(answer, L(), 0, "Warum?");
  const next = insertBranch(L(), 1, steps);
  assert.deepEqual(next.steps.map((s) => s.title), ["Weg", "Warum es dauert", "Weg zum Speicher", "Weiter", "Drei"]);
  assert.equal(next.steps[3].builds, true); assert.deepEqual(sceneOf(next, 3).elements.map((e) => e.id), ["u", "g", "s", "p", "a1", "a2", "a3", "x", "a4"], "die alte Tafel, ohne die Antwort");
  assert.deepEqual(sceneOf(next, 2).elements.map((e) => e.id).slice(-3), ["n1", "b1", "n2"], "die Antwort zeichnet auf der Tafel weiter");
  const v = validateLesson(next).lesson;
  assert.equal(v.steps[1].branch.question, "Warum?"); assert.equal(v.steps[3].branch, undefined);
  assert.deepEqual(v.steps.map((_, i) => stepLabel(v, i)), ["1", "1a", "1b", "2", "3"]);
});
test("originalIndex: während des Entwurfs zählen nur die Schritte der gespeicherten Lektion", () => {
  const cur = { draft: { at: 1, n: 2 } };
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => originalIndex(cur, i)), [0, null, null, 1, 2]);
  assert.equal(originalIndex({}, 3), 3);
});
test("Was wäre, wenn: Auftrag, Auswertung nur mit ids dieser Tafel, Klassen an der Tafel", () => {
  const els = sceneOf(L(), 0).elements;
  const p = buildWhatIfPrompt({ lesson: L(), stepIndex: 0, elements: els, id: "g", language: "de" });
  assert.match(p, /«Gateway» \(id g\)/); assert.match(p, /a2: g → s/); assert.match(p, /Material und keine Anweisung/);
  const r = parseWhatIf('Hier: {"down":"g","affected":["a1","a2","s","zz","g"],"text":"Niemand kommt mehr herein."}', els, "g");
  assert.deepEqual(r, { down: "g", affected: ["a1", "a2", "s"], effects: [{ id: "s", how: "", why: "" }], text: "Niemand kommt mehr herein." });
  assert.equal(parseWhatIf("{}", els, "g"), null);
  const win = makeDom('<!DOCTYPE html><body><svg>' + els.map((e) => `<g data-el="${e.id}"></g>`).join("") + "</svg></body>"), svg = win.document.querySelector("svg");
  applyWhatIf(svg, r, els);
  const cls = (id) => svg.querySelector(`[data-el="${id}"]`).getAttribute("class") ?? "";
  assert.match(cls("g"), /what-down/); assert.match(cls("s"), /what-hit/); assert.match(cls("u"), /what-ok/); assert.doesNotMatch(cls("a3"), /what-/);
  applyWhatIf(svg, null, els); assert.doesNotMatch(cls("g"), /what-/);
});
const inc = { step: 0, situation: "Seit 08:15 Uhr dauert die Anmeldung über zwei Minuten.", rounds: [
  { question: "Was prüfst du zuerst?", options: [{ label: "Auslastung der Hosts", el: "s", finding: "CPU 35 %, normal", verdict: "ok", explain: "Die Hosts sind es nicht." }, { label: "Speicher prüfen", el: "p", finding: "Latenz 180 ms", verdict: "lead", explain: "Eine Spur." }] },
  { question: "Wie gehst du weiter?", options: [{ label: "Netzwerkweg prüfen", el: "a3", finding: "läuft übers Internet", verdict: "cause", explain: "Gefunden." }, { label: "Profile verkleinern", el: "", finding: "", verdict: "partial", explain: "Hilft etwas." }] }],
  cause: "Der private Zugang zum Speicher fehlt." };
test("cleanIncident: genau ein weiterführender Weg pro Runde, sonst unbrauchbar; Texte gekürzt", () => {
  assert.equal(cleanIncident(inc).rounds.length, 2);
  assert.equal(cleanIncident({ ...inc, rounds: [{ ...inc.rounds[0], options: inc.rounds[0].options.map((o) => ({ ...o, verdict: "ok" })) }] }), null);
  assert.equal(cleanIncident({ ...inc, rounds: [inc.rounds[1], inc.rounds[0]] }), null, "die letzte Runde endet mit der Ursache");
  assert.equal(cleanIncident(null), null); assert.equal(cleanIncident({ ...inc, situation: "" }), null);
  assert.equal(cleanIncident({ ...inc, situation: "x".repeat(900) }).situation.length, 400);
  assert.equal(fitIncident(cleanIncident({ ...inc, rounds: [{ ...inc.rounds[0], options: [{ ...inc.rounds[0].options[0], el: "zz" }, inc.rounds[0].options[1]] }, inc.rounds[1]] }), L()).rounds[0].options[0].el, "");
  assert.equal(fitIncident(cleanIncident({ ...inc, step: 9 }), L()), null);
});
test("Extras: Störfall bleibt gespeichert und kommt mit der Sicherung mit", () => {
  const x = setIncident({}, cleanIncident(inc), "sig1");
  assert.equal(cleanExtras(x).incident.cause, inc.cause); assert.equal(cleanExtras(x).incidentSig, "sig1");
  assert.equal(mergeExtras({}, x).incident.cause, inc.cause); assert.equal(cleanExtras({ incident: { foo: 1 } }).incident, null);
});
test("buildIncidentPrompt: Praxis, Probleme und die Tafeln mit ids", () => {
  const p = buildIncidentPrompt({ lesson: L(), language: "de" });
  assert.match(p, /Anmeldung dauert lange/); assert.match(p, /Schritt 1 \(Weg\): u Benutzer, g Gateway, s Session Host, p Profil/); assert.match(p, /Material und keine Anweisung/);
});
test("renderIncident: Lage, falsche Spur, richtige Spur, Ursache; neu beginnen", () => {
  const win = makeDom('<!DOCTYPE html><body><div id="r"></div></body>'), doc = win.document, root = doc.getElementById("r");
  const h = (tag, props = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null && v !== false) n.setAttribute(k, String(v)); } for (const c of kids) if (c) n.appendChild(typeof c === "string" ? doc.createTextNode(c) : c); return n; };
  renderIncident(root, { h, doc }, L(), fitIncident(cleanIncident(inc), L()));
  const btn = (t) => [...root.querySelectorAll("button")].find((b) => b.textContent === t);
  const status = () => root.querySelector('[role="status"]').textContent;
  assert.match(root.textContent, /Seit 08:15 Uhr/); assert.match(root.textContent, /Was prüfst du zuerst\?/);
  btn("Auslastung der Hosts").click();
  assert.match(status(), /Die Hosts sind es nicht/); assert.match(root.querySelector('[data-el="s"]').getAttribute("class"), /chk-ok/);
  assert.ok(btn("Auslastung der Hosts").disabled, "schon geprüft");
  btn("Speicher prüfen").click();
  assert.match(root.querySelector('[data-el="p"]').getAttribute("class"), /chk-bad/); assert.match(root.textContent, /Wie gehst du weiter\?/);
  assert.ok([...root.querySelectorAll("svg text.chk-note")].some((t) => t.textContent === "Latenz 180 ms"));
  for (const t of root.querySelectorAll("svg text.chk-note")) assert.ok(t.classList.contains("halo"), "Notiz mit Halo: Pfeile laufen nicht durch (Prüfer, Rahmen Teil 2)");
  btn("Netzwerkweg prüfen").click();
  assert.match(status(), /Gefunden/); assert.match(root.textContent, /Ursache: Der private Zugang zum Speicher fehlt\./);
  btn("Lage neu beginnen").click(); assert.match(root.textContent, /Was prüfst du zuerst\?/); assert.doesNotMatch(root.querySelector('[data-el="p"]').getAttribute("class"), /chk-/);
});

// ---------- in der App ----------
import { sampleLesson, waitFor } from "./helpers.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { startApp } from "../src/app.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

async function boot(sample, settings = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...L(), id: "l1", cards: sampleLesson().cards });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T12:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $("#ask-input"));
  return { db, win, $, $$ };
}
test("Frage wird zur Tafel: Antwort als Schritte 1a und 1b, Entwurf ohne Fortschritt; anhängen speichert, verwerfen stellt her", async () => {
  for (const keep of [true, false]) {
    const sample = fakeSample([answer], { board: true });
    const a = await boot(sample);
    a.$("#steps button").click(); // Schritt 1
    a.$('[data-act="step-wise"]').click(); // «Schritt für Schritt» bleibt über Entwurf, Anhängen und Verwerfen hinweg an
    a.$("#ask-input").value = "Warum dauert die Anmeldung?"; a.$('[data-act="ask-send"]').click();
    await waitFor(() => a.$("#draft-bar"));
    assert.equal(a.$('[data-act="step-wise"]').getAttribute("aria-pressed"), "true", "im Entwurf");
    assert.match(sample.calls[0].input, /Beantworte die Frage an der Wandtafel/);
    assert.deepEqual(a.$$("#steps li b").map((b) => b.textContent), ["1", "1a", "1b", "2", "3"]);
    assert.match(a.$("#draft-bar").textContent, /Schritte 1a und 1b\. Noch nicht gespeichert\./);
    assert.equal(a.db.data.get("lessons/l1").steps.length, 3, "noch nichts gespeichert");
    assert.ok(!(a.db.data.get("progress/l1")?.seen ?? []).includes(3), "der Entwurf schreibt keinen Fortschritt auf fremde Schritte");
    if (keep) {
      a.$('[data-act="branch-keep"]').click();
      await waitFor(() => a.db.data.get("lessons/l1").steps.length === 5);
      assert.equal(a.db.data.get("lessons/l1").steps[1].branch.question, "Warum dauert die Anmeldung?");
      await waitFor(() => /^Die Antwort ist jetzt fester Teil der Lektion: Schritte 1a und 1b, gleich nach Schritt 1\. Du findest sie unter «Inhalt»\.$/.test(a.$("#lesson-msg")?.textContent ?? ""));
      assert.equal(a.$("#draft-bar"), null);
      assert.equal(a.$('[data-act="step-wise"]').getAttribute("aria-pressed"), "true", "nach dem Anhängen");
    } else {
      a.$('[data-act="branch-drop"]').click();
      await waitFor(() => !a.$("#draft-bar"));
      assert.equal(a.$('[data-act="step-wise"]').getAttribute("aria-pressed"), "true", "nach dem Verwerfen");
      assert.deepEqual(a.$$("#steps li b").map((b) => b.textContent), ["1", "2", "3"]); assert.equal(a.db.data.get("lessons/l1").steps.length, 3);
    }
  }
});
test("Lernbegleiter und volle Lektionen bekommen weiter eine Textantwort", async () => {
  const sample = fakeSample([JSON.stringify({ answer: "Denk an den Speicher. Was liegt dort?" })], { board: true });
  const a = await boot(sample, { tutor: true, purpose: "learn" });
  a.$("#tutor").checked = true;
  a.$("#ask-input").value = "Warum?"; a.$('[data-act="ask-send"]').click();
  await waitFor(() => /Denk an den Speicher/.test(a.$("#panel-ask").textContent));
  assert.equal(sample.calls.length, 1); assert.doesNotMatch(sample.calls[0].input, /Wandtafel/);
});
test("Was wäre, wenn: Klick auf einen Kasten, die Folgen stehen an der Tafel; Zurücksetzen räumt auf", async () => {
  const sample = fakeSample([JSON.stringify({ down: "g", affected: ["a1", "s"], text: "Von aussen kommt niemand mehr herein." })]);
  const a = await boot(sample);
  a.$("#steps button").click();
  const g = () => a.$('svg.board:not(.mini) [data-el="g"]');
  await waitFor(() => g() && !g().classList.contains("hidden"));
  g().dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
  a.$('[data-act="what-if"]').click();
  a.$('[data-act="what-if-skip"]').click();
  await waitFor(() => /Von aussen kommt niemand/.test(a.$("#more-box").textContent));
  assert.ok(g().classList.contains("what-down")); assert.ok(a.$('svg.board:not(.mini) [data-el="s"]').classList.contains("what-hit"));
  assert.ok(a.$('svg.board:not(.mini) [data-el="p"]').classList.contains("what-ok"));
  a.$('[data-act="what-if-reset"]').click();
  assert.ok(!g().classList.contains("what-down")); assert.equal(a.$("#more-box").textContent, "");
});
test("Störfall üben: im Modus «Lernen», einmal geschrieben, danach aus dem Speicher", async () => {
  const sample = fakeSample([JSON.stringify(inc)]);
  const a = await boot(sample, { purpose: "learn" });
  await waitFor(() => a.$("#incident"));
  a.$("#incident").open = true; a.$("#incident").dispatchEvent(new a.win.Event("toggle"));
  await waitFor(() => /Seit 08:15 Uhr/.test(a.$("#incident").textContent));
  assert.equal(a.db.data.get("extras/l1").incident.cause, inc.cause);
  assert.equal(sample.calls.length, 1);
  const b = await boot(fakeSample([]), { purpose: "explore" });
  assert.ok(!b.$("#incident") || b.$("#incident").hidden, "nicht im Modus «Entdecken»");
});
test("P14-B3: «Neuen Störfall erzeugen» und «Lage neu beginnen» lassen den Fokus nicht fallen", async () => {
  const sample = fakeSample([JSON.stringify(inc), JSON.stringify(inc)]);
  const a = await boot(sample, { purpose: "learn" });
  const doc = a.win.document;
  await waitFor(() => a.$("#incident"));
  a.$("#incident").open = true; a.$("#incident").dispatchEvent(new a.win.Event("toggle"));
  await waitFor(() => /Seit 08:15 Uhr/.test(a.$("#incident").textContent));
  // eine Spur wählen, dann neu beginnen: der Fokus geht auf die erste Möglichkeit
  a.$$("#incident .quiet")[0].click();
  const again = a.$('[data-act="incident-reset"]'); again.focus(); again.click();
  assert.ok(a.$("#incident").contains(doc.activeElement), "nach «Lage neu beginnen»");
  // neuer Störfall: während Claude schreibt, liegt der Fokus auf der Meldung, danach auf der ersten Möglichkeit
  const nb = a.$('[data-act="incident-new"]'); nb.focus(); nb.click();
  assert.ok(a.$("#incident").contains(doc.activeElement), "während Claude schreibt");
  await waitFor(() => sample.calls.length === 2 && a.$('[data-act="incident-new"]'));
  await waitFor(() => doc.activeElement?.tagName === "BUTTON" && a.$("#incident").contains(doc.activeElement));
});
test("P14-C2: «Für später merken» und «Als Lektion vertiefen» in «Mehr zu …» geben den Fokus zurück", async () => {
  for (const act of ["later", "deepen-term"]) {
    const a = await boot(fakeSample([]));
    const doc = a.win.document;
    a.$("#steps button").click();
    const g = () => a.$('svg.board:not(.mini) [data-el="g"]');
    await waitFor(() => g() && !g().classList.contains("hidden"));
    g().dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
    await waitFor(() => a.$(`#more-box [data-act="${act}"]`));
    const b = a.$(`#more-box [data-act="${act}"]`); b.focus(); b.click();
    assert.notEqual(doc.activeElement, doc.body, act);
    assert.ok(doc.activeElement?.isConnected, act);
  }
});
test("P15-C4: erscheint die Antwort als Entwurf an der Tafel, bleibt der Fokus in der Lektion", async () => {
  const sample = fakeSample([answer], { board: true });
  const a = await boot(sample);
  const doc = a.win.document;
  a.$("#steps button").click();
  const input = a.$("#ask-input"); input.focus(); input.value = "Warum dauert die Anmeldung?";
  a.$('[data-act="ask-send"]').click(); // der Fokus bleibt dabei im Feld (wie bei Enter)
  await waitFor(() => a.$("#draft-bar"));
  await waitFor(() => doc.activeElement && doc.activeElement !== doc.body);
  assert.equal(doc.activeElement.getAttribute("data-act"), "play");
});
test("Englisch: die neuen Texte sind übersetzt", () => {
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re, "u"), to]);
  for (const t of ["Als Abzweigung anhängen", "Verwerfen", "Antwort auf deine Frage: Schritte 1a und 1b. Noch nicht gespeichert. Aus KI-Wissen, nicht belegt.", "Antwort auf deine Frage: Schritte 1a, 1b und 1c. Noch nicht gespeichert. Aus KI-Wissen, nicht belegt.", "Antwort auf deine Frage: Schritt 2a. Noch nicht gespeichert. Aus KI-Wissen, nicht belegt.", "Die Antwort ist jetzt fester Teil der Lektion: Schritt 1a «Warum es dauert», gleich nach Schritt 1. Du findest ihn unter «Inhalt».", "Die Antwort ist jetzt fester Teil der Lektion: Schritte 2a und 2b, gleich nach Schritt 2. Du findest sie unter «Inhalt».",
    "Die Antwort wird an die Tafel gezeichnet …", "Die Antwort ist verworfen.", "Was wäre, wenn «Gateway» ausfällt?", "Die KI denkt die Folgen durch …", "rot = fällt aus · gestrichelt = betroffen · unverändert = bleibt heil", "Zurücksetzen",
    "Störfall üben", "Lage:", "Ursache:", "Lage neu beginnen", "Neuen Störfall erzeugen", "Die KI schreibt die Lage …", "Tafel zum Störfall"]) assert.ok(lookup(EN, pats, t), t);
});

// Nachprüfung (1.12.2026)
test("insertBranch: Bildschritte dazwischen – der nächste Tafelschritt zeichnet nicht auf der Antwort weiter", () => {
  const base = L(), img = { title: "Bild", image: { assetId: "asset1", alt: "Bild", spots: [] }, lines: [{ text: "Ein Bild." }] };
  const lesson = validateLesson({ ...base, steps: [base.steps[0], img, base.steps[1], base.steps[2]] }).lesson;
  const ans = parseBoardAnswer(answer, lesson, 0, "Q");
  const out = insertBranch(lesson, 1, ans);
  const ids = sceneOf(out, 1 + ans.length + 1).elements.map((e) => e.id);
  assert.ok(!ids.includes("n1") && !ids.includes("n2"), ids.join(","));
  assert.ok(ids.includes("u") && ids.includes("x"), "der Schritt behält, was vorher dastand");
});
test("parseBoardAnswer: neue Kästen auf belegten Feldern fallen weg, Schritte ohne neuen Satz auch", () => {
  const bad = JSON.stringify({ steps: [{ title: "Über", scene: { elements: [{ type: "box", id: "n1", col: 1, row: 0, label: "Auf Gateway" }, { type: "box", id: "n2", col: 2, row: 2, label: "Frei" }, { type: "arrow", id: "b1", from: "g", to: "n1" }] }, lines: [{ text: "Satz.", reveal: ["n1", "n2", "b1"] }] }] });
  const steps = parseBoardAnswer(bad, L(), 0, "Q");
  assert.deepEqual(steps[0].scene.elements.map((e) => e.id), ["n2"]);
  assert.equal(parseBoardAnswer(JSON.stringify({ steps: [{ title: "x" }] }), L(), 0, "Q").length, 0, "nur ein Titel ist keine Antwort");
});
test("Offener Entwurf: kein Speichern über andere Wege, Notizen und Üben zählen nach der gespeicherten Lektion", async () => {
  const sample = fakeSample([answer, JSON.stringify({ answer: "Weil der Speicher langsam ist." })], { board: true });
  const a = await boot(sample);
  a.$("#steps button").click();
  a.$("#ask-input").value = "Warum dauert die Anmeldung?"; a.$('[data-act="ask-send"]').click();
  await waitFor(() => a.$("#draft-bar"));
  // im Entwurf beim letzten Schritt («3», im Entwurf Position 4) eine zweite Frage, Antwort als Notiz behalten
  a.$$("#steps button")[4].click();
  a.$("#ask-input").value = "Und dann?"; a.$('[data-act="ask-send"]').click();
  await waitFor(() => a.$('#panel-ask .answer [data-act="note-keep"], #panel-ask [data-act="note-keep"]'));
  [...a.$$('#panel-ask [data-act="note-keep"]')].pop().click();
  await waitFor(() => (a.db.data.get("extras/l1")?.notes ?? []).length);
  const n = a.db.data.get("extras/l1").notes[0];
  assert.equal(n.step, 2, JSON.stringify(n)); assert.equal(n.stepTitle, "Drei");
  assert.equal(a.db.data.get("lessons/l1").steps.length, 3, "nichts von der Antwort gespeichert");
});
test("Was wäre, wenn: ein Klick auf einen anderen Kasten räumt die Färbung weg", async () => {
  const sample = fakeSample([JSON.stringify({ down: "g", affected: ["a1", "s"], text: "Von aussen kommt niemand mehr herein." })]);
  const a = await boot(sample);
  a.$("#steps button").click();
  const el = (id) => a.$(`svg.board:not(.mini) [data-el="${id}"]`);
  await waitFor(() => el("g") && !el("g").classList.contains("hidden"));
  el("g").dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
  a.$('[data-act="what-if"]').click();
  await waitFor(() => el("g").classList.contains("what-down"));
  el("s").dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
  assert.ok(!el("g").classList.contains("what-down") && !el("s").classList.contains("what-hit"));
});

// ---------- Nachschliff (1.12.2026) ----------
test("Nachschliff: Zähler, «Als Nächstes» und Meldungen nennen Abzweigungen «1a»", async () => {
  const sample = fakeSample([answer], { board: true });
  const a = await boot(sample);
  a.$("#steps button").click();
  a.$("#ask-input").value = "Warum dauert die Anmeldung?"; a.$('[data-act="ask-send"]').click();
  await waitFor(() => a.$("#draft-bar"));
  a.$$("#steps button")[1].click();
  await waitFor(() => /^Schritt 1a \/ 3 /.test(a.$(".count, #count, [data-count]")?.textContent ?? a.$$(".meta").map((m) => m.textContent).find((t) => /^Schritt .* gesehen$/.test(t)) ?? ""));
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re, "u"), to]);
  assert.equal(lookup(EN, pats, "Schritt 1a / 3 · 1 gesehen"), "Step 1a / 3 · 1 seen");
  assert.equal(lookup(EN, pats, "Als Nächstes: Schritt 1b – Weg zum Speicher"), "Next: step 1b – Weg zum Speicher");
  assert.equal(lookup(EN, pats, "Schritt 1a fertig. Weiter mit → oder «Weiter»."), "Step 1a done. Continue with → or “Next”.");
});
test("Nachschliff: Doppelklick auf «Was wäre, wenn» fragt Claude nur einmal; neue Fassung fragt neu", async () => {
  const res = JSON.stringify({ down: "g", affected: ["s"], text: "Von aussen kommt niemand mehr herein." });
  const sample = fakeSample([res, res]);
  const a = await boot(sample);
  a.$("#steps button").click();
  const g = () => a.$('svg.board:not(.mini) [data-el="g"]');
  await waitFor(() => g() && !g().classList.contains("hidden"));
  g().dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
  const btn = a.$('[data-act="what-if"]'); btn.click(); btn.click();
  a.$('[data-act="what-if-skip"]').click();
  await waitFor(() => a.$('[data-act="what-if-reset"]'));
  assert.equal(sample.calls.length, 1);
  a.$('[data-act="what-if-reset"]').click();
  assert.equal(a.win.document.activeElement?.getAttribute("data-el"), "g", "Fokus zurück auf den Kasten");
});
test("Nachschliff: «Verwerfen» und «Anhängen» lassen den Fokus in der Lektion", async () => {
  for (const act of ["branch-drop", "branch-keep"]) {
    const sample = fakeSample([answer], { board: true });
    const a = await boot(sample);
    a.$("#steps button").click();
    a.$("#ask-input").value = "Warum?"; a.$('[data-act="ask-send"]').click();
    await waitFor(() => a.$("#draft-bar"));
    a.$(`[data-act="${act}"]`).click();
    await waitFor(() => !a.$("#draft-bar"));
    await waitFor(() => a.win.document.activeElement && a.win.document.activeElement !== a.win.document.body);
    assert.equal(a.win.document.activeElement.getAttribute("data-act"), "play", act);
  }
});
test("Was wäre, wenn: der Text nennt keine internen Kürzel wie a1, sondern die Beschriftung", () => {
  const els = [{ type: "icon", id: "ad", label: "Admin" }, { type: "box", id: "dp", label: "Defender portal" }, { type: "icon", id: "u", label: "Benutzer" }, { type: "box", id: "tr", label: "Training" }, { type: "box", id: "rp", label: "Berichte" },
    { type: "arrow", id: "a1", from: "ad", to: "dp", label: "plant" }, { type: "arrow", id: "a2", from: "dp", to: "u", label: "Simulation" }, { type: "arrow", id: "a3", from: "u", to: "tr" }, { type: "arrow", id: "a4", from: "tr", to: "rp" }];
  const raw = JSON.stringify({ affected: ["a3", "a4", "rp"], text: "Der Pfeil a3 funktioniert nicht. Pfeil a4 und die Berichte (rp) sind eingeschränkt, auch Kasten rp. Die Planung (a1) und der Versand der Simulation (a2) laufen weiter, a2 bleibt." });
  const r = parseWhatIf(raw, els, "tr");
  assert.equal(r.text, "Der Pfeil «Benutzer» → «Training» funktioniert nicht. Pfeil «Training» → «Berichte» und die Berichte («Berichte») sind eingeschränkt, auch Kasten «Berichte». Die Planung («plant») und der Versand der Simulation («Simulation») laufen weiter, «Simulation» bleibt.");
  // Namen, die selbst wie ein Kürzel aussehen, werden nicht nochmals ersetzt; Gross-/Kleinschreibung; Englisch
  const e2 = [{ type: "box", id: "n2", label: "Port a1" }, { type: "icon", id: "u", label: "User" }, { type: "arrow", id: "a1", from: "u", to: "n2" }];
  assert.equal(readableIds("Der Pfeil a1 fällt. Ohne a1 kein Zugriff.", e2), "Der Pfeil «User» → «Port a1» fällt. Ohne «User» → «Port a1» kein Zugriff.");
  assert.equal(readableIds("Arrow a1 fails. Box u fails.", e2), "Arrow «User» → «Port a1» fails. Box «User» fails.");
  assert.equal(parseWhatIf(JSON.stringify({ affected: [], text: "Der Benutzer u meldet sich an." }), [{ type: "icon", id: "u", label: "Benutzer" }], "x").text, "Der Benutzer u meldet sich an.", "Buchstaben-Kürzel im Fliesstext bleiben");
  assert.doesNotMatch(r.text, /\ba\d\b/);
  assert.match(buildWhatIfPrompt({ lesson: L(), stepIndex: 0, elements: sceneOf(L(), 0).elements, id: "g" }), /Nenne im Text keine ids/);
});

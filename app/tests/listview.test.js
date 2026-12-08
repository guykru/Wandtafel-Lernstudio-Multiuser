import test from "node:test";
import assert from "node:assert/strict";
import { buildTopicList, LIST_SORTS } from "../src/listview.js";
import { makeDom } from "./dom.js";

const steps = [{}, {}, {}, {}];
const lessons = [
  { id: "a", title: "Azure Virtual Desktop", steps }, { id: "b", title: "Scaling Plan", steps },
  { id: "c", title: "Host Pool", steps }, { id: "e", title: "Session Host", steps }, { id: "d", title: "Italienisch", steps: [] },
];
const edges = [{ from: "a", to: "b" }, { from: "a", to: "c" }, { from: "c", to: "e" }, { from: "c", to: "b" }];
const setup = (opts = {}) => { const doc = makeDom().document; const opened = []; const closed = opts.closed ?? new Set();
  const draw = () => { doc.body.replaceChildren(buildTopicList(doc, { lessons, edges, progress: { a: { seen: [0, 1] } }, onOpen: (id) => opened.push(id), ...opts, closed })); };
  draw(); return { doc, opened, closed, draw, $: (s) => doc.querySelector(s), $$: (s) => [...doc.querySelectorAll(s)] }; };

test("«Nach Thema» ist die erste Sortierung", () => { assert.deepEqual(LIST_SORTS[0], ["topic", "Nach Thema"]); assert.equal(LIST_SORTS.length, 4); });
test("buildTopicList: verschachtelte Liste mit Hauptthema, Unterthema und Unter-Unterthema", () => {
  const { $, $$ } = setup();
  const top = $("ul.topiclist");
  assert.equal(top.getAttribute("aria-label"), "Lektionen nach Thema");
  assert.deepEqual([...top.children].map((li) => li.getAttribute("data-id")), ["a", "d"]);
  const a = $('li[data-id="a"]');
  assert.deepEqual([...a.querySelector(":scope > ul").children].map((li) => li.getAttribute("data-id")), ["c", "b"]);
  assert.ok($('li[data-id="c"] > ul > li[data-id="e"]'));
  assert.equal($$("li[data-id]").length, 5, "jede Lektion genau einmal");
  const title = a.querySelector(":scope > .topic-row button.linklike");
  assert.equal(title.textContent, "Azure Virtual Desktop"); assert.equal(title.getAttribute("translate"), "no");
  assert.match(a.querySelector(":scope > .topic-row").textContent, /2 \/ 4 gesehen/);
  assert.match(a.querySelector(":scope > .topic-row").textContent, /2 Unterthemen/);
  assert.match($('li[data-id="c"] > .topic-row').textContent, /1 Unterthema(?!n)/);
  assert.doesNotMatch($('li[data-id="d"] > .topic-row').textContent, /Unterthem/);
});
test("buildTopicList: Klick auf den Titel öffnet die Lektion", () => {
  const { $, opened } = setup();
  $('li[data-id="e"] button.linklike').click();
  assert.deepEqual(opened, ["e"]);
});
test("buildTopicList: Themen mit Unterthemen lassen sich zuklappen; das bleibt beim Neuzeichnen", () => {
  const { $, closed, draw } = setup();
  const t = () => $('li[data-id="a"] > .topic-row [data-act="topic-toggle"]');
  assert.equal(t().getAttribute("aria-expanded"), "true");
  assert.equal($('li[data-id="d"] [data-act="topic-toggle"]'), null, "ohne Unterthemen kein Knopf");
  t().click();
  assert.equal(t().getAttribute("aria-expanded"), "false");
  assert.equal($('li[data-id="a"] > ul').hidden, true);
  assert.ok(closed.has("a"));
  draw();
  assert.equal(t().getAttribute("aria-expanded"), "false");
  assert.equal($('li[data-id="a"] > ul').hidden, true);
  t().click();
  assert.equal($('li[data-id="a"] > ul').hidden, false);
  assert.equal(closed.has("a"), false);
});
test("buildTopicList: ein Thema, das schon an anderer Stelle hängt, erscheint dort nur als markierter Verweis", () => {
  const { $, $$, opened } = setup();
  // «Scaling Plan» hängt unter «Azure Virtual Desktop»; «Host Pool» erwähnt es auch
  const ref = $('li[data-id="c"] > ul > li.topic-ref');
  assert.ok(ref);
  assert.equal(ref.getAttribute("data-ref"), "b");
  assert.equal(ref.hasAttribute("data-id"), false);
  assert.match(ref.textContent, /Scaling Plan/);
  assert.match(ref.textContent, /steht schon unter: Azure Virtual Desktop/);
  assert.equal($$("li.topic-ref").length, 1);
  assert.match($('li[data-id="c"] > .topic-row').textContent, /1 Unterthema(?!n)/, "Verweise zählen nicht als Unterthema");
  ref.querySelector("button").click();
  assert.deepEqual(opened, ["b"]);
});
test("buildTopicList: fällige Karten stehen nur dabei, wenn es welche gibt; ohne Lektionen ein leerer Baum", () => {
  const { $ } = setup({ due: new Map([["c", 3], ["e", 1], ["a", 0]]) });
  assert.match($('li[data-id="c"] > .topic-row').textContent, /3 Karten fällig/);
  assert.match($('li[data-id="e"] > .topic-row').textContent, /1 Karte fällig/);
  assert.doesNotMatch($('li[data-id="a"] > .topic-row').textContent, /fällig/);
  const doc = makeDom().document;
  assert.equal(buildTopicList(doc, { lessons: [], edges: [] }).children.length, 0);
});

// ---------- Befunde aus der Prüfung ----------
test("buildTopicList: jede Liste trägt role=list; der Klapp-Knopf nennt sein Thema, der Verweis seine Erklärung", () => {
  const { $, $$, doc } = setup();
  assert.ok($$("ul").length >= 3); assert.ok($$("ul").every((u) => u.getAttribute("role") === "list"));
  const toggle = $('li[data-id="a"] > .topic-row [data-act="topic-toggle"]');
  const names = toggle.getAttribute("aria-labelledby").split(" ").map((id) => doc.getElementById(id));
  assert.equal(names[0], toggle); assert.equal(names[1].textContent, "Azure Virtual Desktop");
  assert.equal(toggle.getAttribute("aria-label"), "Unterthemen verbergen");
  toggle.click();
  assert.equal(toggle.getAttribute("aria-label"), "Unterthemen zeigen");
  const refBtn = $("li.topic-ref button");
  assert.match(doc.getElementById(refBtn.getAttribute("aria-describedby")).textContent, /steht schon unter: Azure Virtual Desktop/);
  assert.equal(new Set($$("[id]").map((n) => n.id)).size, $$("[id]").length, "ids sind eindeutig");
});
test("buildTopicList: doppelte Verbindungen zeigen die Lektion einmal; ein Thema nur mit Verweisen heisst «Verweise zeigen/verbergen»", () => {
  const ls = [{ id: "a", title: "A", steps }, { id: "b", title: "B", steps }, { id: "c", title: "C", steps }];
  const doc = makeDom().document;
  doc.body.appendChild(buildTopicList(doc, { lessons: ls, edges: [{ from: "a", to: "b" }, { from: "a", to: "b", term: "x" }, { from: "c", to: "b" }, { from: "c", to: "b", term: "y" }] }));
  assert.equal(doc.querySelectorAll('li[data-id="b"]').length, 1);
  assert.equal(doc.querySelectorAll("li.topic-ref").length, 1);
  const t = doc.querySelector('li[data-id="c"] [data-act="topic-toggle"]');
  assert.equal(t.getAttribute("aria-label"), "Verweise verbergen");
  t.click();
  assert.equal(t.getAttribute("aria-label"), "Verweise zeigen");
  assert.doesNotMatch(doc.querySelector('li[data-id="c"] > .topic-row').textContent, /Unterthem/);
});
test("buildTopicList: ein Kreis mit Zugang von aussen hängt unter dem Thema ausserhalb", () => {
  // d ist Hauptthema (keine eingehende erste Verbindung ausser im Kreis); b erwähnt a, a ist Hauptthema und nicht Vorfahre von z
  const ls = [{ id: "a", title: "A", steps }, { id: "z", title: "Z", steps }];
  const doc = makeDom().document;
  // z -> a wäre Eltern-Kind; darum zwei Hauptthemen und ein Verweis von z auf a über eine zweite Lektion
  const three = [...ls, { id: "k", title: "K", steps }];
  doc.body.appendChild(buildTopicList(doc, { lessons: three, edges: [{ from: "a", to: "k" }, { from: "k", to: "a" }, { from: "z", to: "a" }] }));
  // a hängt unter z? Nein: erste Verbindung nach a ist k->a (sortiert «ka» vor «za»), der Kreis a<->k wird gebrochen: a wird Hauptthema, z verweist auf a.
  // Seit 30.11.2026: führt von ausserhalb des Kreises eine Verbindung her (z -> a), hängt a dort statt als eigenes Hauptthema zu erscheinen.
  assert.ok(doc.querySelector('li[data-id="z"] li[data-id="a"]'), "a steht unter z");
  assert.equal(doc.querySelector('li[data-id="z"] li.topic-ref'), null);
  assert.equal(doc.querySelector('li[data-id="k"] li.topic-ref'), null, "kein Verweis auf das eigene Elternthema");
});
test("buildTopicList: eine Lektion ohne Titel bekommt einen Platzhalter; zugeklappte Themen ohne Unterthemen werden vergessen", () => {
  const doc = makeDom().document; const closed = new Set(["x", "weg"]);
  doc.body.appendChild(buildTopicList(doc, { lessons: [{ id: "x", steps }], edges: [], closed }));
  assert.equal(doc.querySelector('li[data-id="x"] button.linklike').textContent, "(ohne Titel)");
  assert.equal(closed.size, 0);
});

// Mockup A (30.11.2026): Zeilen mit Fortschrittsbalken, Abzeichen, Häkchen bei fertigen Lektionen.
test("buildTopicList A: Balken und «2 / 4» rechts, Zahl der Unterthemen als Abzeichen", () => {
  const { $ } = setup();
  const row = $('li[data-id="a"] > .topic-row');
  const bar = row.querySelector(".topic-bar");
  assert.equal(bar.getAttribute("aria-hidden"), "true");
  assert.equal(bar.querySelector("i").style.width, "50%");
  const count = row.querySelector(".topic-count");
  assert.equal(count.textContent, "2 / 4 gesehen");
  assert.equal(count.querySelector(".sr-only").textContent, " gesehen", "«gesehen» nur für Vorleseprogramme");
  const subs = row.querySelector(".badge.topic-subs");
  assert.equal(subs.textContent, "2 Unterthemen");
  assert.equal(subs.querySelector(".sr-only").textContent, " Unterthemen");
  assert.equal($('li[data-id="d"] > .topic-row .topic-bar i').style.width, "0%", "ohne Schritte leer");
});
test("buildTopicList A: fertige Lektion hat ein Häkchen; fällige Karten als hervorgehobenes Abzeichen", () => {
  const { $ } = setup({ progress: { a: { seen: [0, 1, 2, 3] } }, due: new Map([["c", 3]]) });
  assert.ok($('li[data-id="a"] > .topic-row').classList.contains("done"));
  assert.ok(!$('li[data-id="c"] > .topic-row').classList.contains("done"));
  assert.equal($('li[data-id="c"] > .topic-row .badge.topic-due').textContent, "3 Karten fällig");
});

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

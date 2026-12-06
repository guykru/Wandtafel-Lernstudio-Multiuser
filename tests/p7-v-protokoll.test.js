// Siebte Prüfung: das Protokoll «Quellen ausgeschlossen» kommt mit dem Abgleich in die offene Lektion;
// «Wo bin ich?» weicht aus, wenn die Liste höher ist als die Tafel.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson } from "../src/schema.js";
import { setOwnLists } from "../src/source-trust.js";
import { createLessonSync } from "../src/sync.js";
import { placeMini } from "../src/poster-view.js";
import { sampleLesson } from "./helpers.js";

const researched = (id = "r1") => ({ ...sampleLesson(), id, status: "researched", sourceType: "research", asOf: "2026-12-01",
  sources: [{ title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1, 2, 3, 4, 5] }] });
const canon = (v) => JSON.stringify(v);
const sideOf = (l) => canon([l.checkedAt ?? "", l.issues ?? [], l.sources ?? [], l.excluded ?? []]);
function syncFor(open, shown) {
  const state = { lessons: [], current: open, signatures: new Map(), edits: new Map(), local: new Map(), busy: new Map() };
  const sync = createLessonSync({ state, store: { resetProgress: async () => false }, live: { skip: () => false, other: () => null }, win: { location: { hash: "#lektion" } }, validateLesson,
    signature: (l) => `${l.status}|${l.asOf}|${canon(l.steps)}`, sideOf, stopCurrent() {}, showLesson() { shown.n++; }, showCards() {}, openLesson() {}, mapView: { active: () => false, refresh() {} } });
  return { state, sync };
}
const EX = [{ host: "kampagne.example.org", title: "K", reason: "campaign" }];

test("Abgleich: eine Prüfung bringt das Protokoll «ausgeschlossen» in die offene Lektion", () => {
  setOwnLists({});
  const raw = researched(), open = { id: "r1", lesson: { ...validateLesson(raw).lesson, id: "r1" }, canRefresh: () => true }, shown = { n: 0 };
  const { state, sync } = syncFor(open, shown);
  sync([raw]);
  sync([{ ...raw, checkedAt: "2026-12-06", issues: [{ title: "P", text: "t" }], excluded: EX }]);
  assert.equal(state.current.lesson.issues.length, 1);
  assert.equal(state.current.lesson.excluded?.length, 1, "das Protokoll kommt an");
  assert.equal(shown.n, 1, "die Lektion baut sich neu auf");
});

test("Abgleich: fällt das Protokoll wieder weg, bleibt kein Feld «undefined» an der offenen Lektion", () => {
  setOwnLists({});
  const raw = { ...researched(), excluded: EX }, open = { id: "r1", lesson: { ...validateLesson(raw).lesson, id: "r1" }, canRefresh: () => true }, shown = { n: 0 };
  assert.equal(open.lesson.excluded.length, 1);
  const { state, sync } = syncFor(open, shown);
  sync([raw]);
  const without = { ...raw, checkedAt: "2026-12-07" };
  Reflect.deleteProperty(without, "excluded");
  sync([without]);
  assert.equal(Object.hasOwn(state.current.lesson, "excluded"), false);
});

test("sideOf in app.js zählt das Protokoll mit (sonst bliebe eine Prüfung, die nur Quellen ausschliesst, unsichtbar)", () => {
  const src = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(src.split("\n").find((l) => l.includes("const sideOf =")), /l\.excluded \?\? \[\]/);
});

// placeMini: Rechtecke je Stelle vorgeben
function mini(rects) {
  return { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, getBoundingClientRect() { return rects[this.attrs["data-spot"]]; },
    ownerDocument: { defaultView: { getComputedStyle: () => ({ position: "absolute" }) } } };
}
const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, getBoundingClientRect() { return this; } });

test("«Wo bin ich?»: eine Liste, die höher ist als die Tafel, steht unter der Tafel (Stelle «off»)", () => {
  const frame = rect(0, 100, 1000, 495);
  const tall = mini({ top: rect(720, 108, 270, 623), low: rect(720, -36, 270, 623), off: rect(0, 600, 340, 623) });
  assert.equal(placeMini(tall, [], "top", frame), "off");
  const fits = mini({ top: rect(720, 108, 270, 300), low: rect(720, 287, 270, 300), off: rect(0, 600, 340, 300) });
  assert.equal(placeMini(fits, [], "top", frame), "top", "passt sie, bleibt sie oben");
  assert.equal(placeMini(fits, [rect(700, 120, 100, 60)], "top", frame), "low", "verdeckt sie oben einen Kasten, geht sie nach unten");
  assert.equal(placeMini(tall, [], "top"), "top", "ohne Rahmen wie bisher");
});

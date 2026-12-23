// Tempo bei sehr vielen Lektionen (22.12.2026, Befund C-14 der zwölften Prüfung): gleiche Ergebnisse, weniger Rechenarbeit.
import test from "node:test";
import assert from "node:assert/strict";
import { mixedDue } from "../src/mixed.js";
import { dueCards, cardKey } from "../src/review.js";

// Die bisherige Fassung (bis PR 282) als Massstab: Reihenfolge und Inhalt müssen gleich bleiben.
function mixedDueOld(lessons, progress, now, rnd = Math.random) {
  const started = (l) => !!progress?.[l.id]?.lastVisit || Object.keys(progress?.[l.id]?.cards ?? {}).length > 0;
  const piles = (Array.isArray(lessons) ? lessons : []).filter(started).map((l) => dueCards(l.cards, progress?.[l.id]?.cards, now)
    .map((i) => ({ lessonId: l.id, title: String(l.title ?? ""), card: l.cards[i], key: cardKey(l.cards[i]), r: rnd() })).sort((a, b) => a.r - b.r)).filter((p) => p.length);
  const out = [];
  let last = null;
  while (piles.some((p) => p.length)) {
    const open = piles.filter((p) => p.length).sort((a, b) => b.length - a.length || a[0].r - b[0].r);
    const pick = open.find((p) => p[0].lessonId !== last) ?? open[0];
    const { r: _r, ...item } = pick.shift(); // eslint-disable-line no-unused-vars
    out.push(item); last = item.lessonId;
  }
  return out;
}
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const NOW = new Date("2026-12-22T10:00:00Z");
function data(n, perLesson, seed) {
  const r = seeded(seed), lessons = [], progress = {};
  for (let i = 0; i < n; i++) {
    const id = `l${i}`, k = 1 + Math.floor(r() * perLesson);
    lessons.push({ id, title: `Lektion ${i}`, cards: Array.from({ length: k }, (_, j) => ({ front: `F${i}-${j % Math.max(1, k - 1)}`, back: "B" })) });
    if (r() < 0.7) progress[id] = { lastVisit: "2026-12-01T00:00:00Z", cards: r() < 0.5 ? { [cardKey({ front: `F${i}-0` })]: { box: 2, due: "2027-01-10T00:00:00Z" } } : {} };
  }
  return { lessons, progress };
}

test("Gemischte Wiederholung: gleiche Reihenfolge wie bisher, auch mit gleich grossen Stapeln und gleichen Zufallszahlen", () => {
  for (const [n, per, seed] of [[0, 1, 1], [1, 5, 2], [2, 3, 3], [7, 4, 4], [40, 12, 5], [120, 10, 6]]) {
    const { lessons, progress } = data(n, per, seed);
    assert.deepEqual(mixedDue(lessons, progress, NOW, seeded(seed * 3)), mixedDueOld(lessons, progress, NOW, seeded(seed * 3)), `n=${n}`);
    const same = () => 0.5; // lauter gleiche Zufallszahlen: die ursprüngliche Reihenfolge entscheidet
    assert.deepEqual(mixedDue(lessons, progress, NOW, same), mixedDueOld(lessons, progress, NOW, same), `n=${n}, gleiche Zahlen`);
  }
});

test("Gemischte Wiederholung: sortiert nur einmal je Lektion, nicht mehr bei jeder Karte (300 Lektionen, 3000 Karten)", () => {
  // Arbeit zählen statt Zeit messen (Fable-Prüfung PR 283): die alte Fassung sortierte alle Stapel bei jeder gezogenen Karte.
  const { lessons, progress } = data(300, 20, 9);
  for (const l of lessons) progress[l.id] = { lastVisit: "2026-12-01T00:00:00Z", cards: {} };
  const sorts = (fn) => { const orig = Array.prototype.sort; let n = 0;
    Array.prototype.sort = function (...a) { n++; return orig.apply(this, a); }; // eslint-disable-line no-extend-native
    try { fn(); } finally { Array.prototype.sort = orig; } return n; }; // eslint-disable-line no-extend-native
  const cards = mixedDue(lessons, progress, NOW, seeded(1)).length;
  assert.ok(cards > 2000, `${cards} Karten`);
  assert.ok(sorts(() => mixedDueOld(lessons, progress, NOW, seeded(1))) > cards, "die alte Fassung sortiert je Karte");
  assert.ok(sorts(() => mixedDue(lessons, progress, NOW, seeded(1))) <= lessons.length, "neu: höchstens einmal je Lektion");
});

// ---------- 5-Minuten-Runde: der Knopf entscheidet ohne den ganzen Plan ----------
import { planRound, roundReady } from "../src/round.js";
import { sampleLesson } from "./helpers.js";

test("5-Minuten-Runde: roundReady sagt dasselbe wie ein geplanter Ablauf (mit und ohne Tafeln, Fälle, Karten)", () => {
  const base = sampleLesson();
  const variants = [
    { lessons: [], progress: {} },
    { lessons: [{ ...base, id: "a", cards: [] }], progress: { a: { lastVisit: "2026-12-01T00:00:00Z", seen: [0] } } }, // nur eine Tafel: zu wenig
    { lessons: [{ ...base, id: "a" }], progress: { a: { lastVisit: "2026-12-01T00:00:00Z", seen: [0] } } }, // eine Karte und eine Tafel
    { lessons: [{ ...base, id: "a", steps: [], cards: [base.cards[0], { front: "Zwei?", back: "2" }] }], progress: { a: { lastVisit: "2026-12-01T00:00:00Z" } } }, // zwei Karten
    { lessons: [{ ...base, id: "a", steps: [], cards: [base.cards[0]] }], progress: { a: { lastVisit: "2026-12-01T00:00:00Z" } } }, // eine Karte allein
    { lessons: [{ ...base, id: "a" }], progress: {} }, // nicht angefangen
  ];
  for (const [i, v] of variants.entries()) {
    const due = v.lessons.reduce((n, l) => n + (v.progress[l.id] ? dueCards(l.cards, v.progress[l.id]?.cards, NOW).length : 0), 0);
    const want = planRound({ ...v, extras: {}, now: NOW }).length > 0;
    assert.equal(roundReady({ ...v, extras: {}, now: NOW, due }), want, `Fall ${i}`);
  }
});

test("5-Minuten-Runde: mit mindestens zwei fälligen Karten bereinigt roundReady keine einzige Lektion", () => {
  const lessons = [{ ...sampleLesson(), id: "a", cards: [{ front: "A?", back: "1" }, { front: "B?", back: "2" }] }];
  let read = 0; const spy = new Proxy(lessons[0], { get(t, k) { if (k === "steps") read++; return t[k]; } });
  assert.equal(roundReady({ lessons: [spy], progress: { a: { lastVisit: "2026-12-01T00:00:00Z" } }, extras: {}, now: NOW, due: 2 }), true);
  assert.equal(read, 0, "die Schritte wurden nicht gelesen");
});

// ---------- Rückkehr zur Wandtafel: gespeicherte Routen zeichnen nur neu, wenn sie sich geändert haben ----------
import { routePart } from "../src/route.js";
import { makeDom } from "./dom.js";

test("Routen laden: gleicher Stand zeichnet die Karten unter der Tafel nicht ein zweites Mal", async () => {
  const doc = makeDom().document;
  const h = (tag, props = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, String(v)); } for (const c of kids) if (c) n.append(c); return n; };
  let stored = [{ id: "r1", from: "a", to: "b", steps: ["a", "b"] }], draws = 0;
  const state = {}, store = { ready: true, getRoutes: async () => JSON.parse(JSON.stringify(stored)) };
  const part = routePart({ h, doc, sample: null, store, state, allLessons: () => [], messageOf: String, clearMode: () => false, contentLanguage: () => "de" },
    { parts: () => ({ refreshExtras: () => { draws++; } }) });
  await part.load(); assert.equal(draws, 1, "erstes Laden zeichnet");
  await part.load(); assert.equal(draws, 1, "gleicher Stand: kein zweites Zeichnen");
  stored = [...stored, { id: "r2", from: "b", to: "c", steps: ["b", "c"] }];
  await part.load(); assert.equal(draws, 2, "geänderter Stand zeichnet");
  assert.equal(state.routes.length, 2);
});

// ---------- Wandtafel: Punkte nur neu bauen, wenn sich die Daten geändert haben ----------
import { layoutMap, renderMap } from "../src/map.js";
import { makeSvg } from "./dom.js";

const ML = [{ id: "a", title: "Azure Virtual Desktop", status: "researched" }, { id: "b", title: "Scaling Plan", status: "quick" }];
const ME = [{ from: "a", to: "b", term: "Scaling Plan" }];
const nodeOf = (svg, id) => svg.querySelector(`[data-id="${id}"]`);

test("renderMap: gleiche Daten lassen die Punkte stehen, die neuen Handler gelten trotzdem", () => {
  const win = makeDom(); const svg = makeSvg(win); const opened = [];
  renderMap(svg, layoutMap(ML, ME, {}), { onOpen: (id) => opened.push("alt:" + id) });
  const a = nodeOf(svg, "a");
  renderMap(svg, layoutMap(ML, ME, {}), { onOpen: (id) => opened.push("neu:" + id) });
  assert.equal(nodeOf(svg, "a"), a, "derselbe Punkt");
  a.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  a.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.deepEqual(opened, ["neu:a", "neu:a"]);
});
test("renderMap: geänderte Daten, Löschknöpfe, Verblassen oder Sprache bauen neu", () => {
  const win = makeDom(); const svg = makeSvg(win);
  const draw = (lessons, opts = {}, positions = {}) => { renderMap(svg, layoutMap(lessons, ME, positions), opts); return nodeOf(svg, "a"); };
  let a = draw(ML);
  for (const [why, next] of [["Titel", () => draw([{ ...ML[0], title: "AVD" }, ML[1]])], ["Position", () => draw([{ ...ML[0], title: "AVD" }, ML[1]], {}, { a: { x: 400, y: 200 } })],
    ["Löschen", () => draw([{ ...ML[0], title: "AVD" }, ML[1]], { onDelete: () => {} }, { a: { x: 400, y: 200 } })],
    ["Verblassen", () => draw([{ ...ML[0], title: "AVD" }, ML[1]], { onDelete: () => {}, fade: new Map([["a", { level: 1, label: "Verblasst" }]]) }, { a: { x: 400, y: 200 } })],
    ["Sprache", () => draw([{ ...ML[0], title: "AVD" }, ML[1]], { onDelete: () => {}, fade: new Map([["a", { level: 1, label: "Verblasst" }]]), salt: "en" }, { a: { x: 400, y: 200 } })]]) {
    const b = next(); assert.notEqual(b, a, why); a = b;
  }
  assert.ok(nodeOf(svg, "a").querySelector(".trash"), "Löschknopf da");
  const onDel = []; renderMap(svg, layoutMap([{ ...ML[0], title: "AVD" }, ML[1]], ME, { a: { x: 400, y: 200 } }), { onDelete: (id) => onDel.push(id), fade: new Map([["a", { level: 1, label: "Verblasst" }]]), salt: "en" });
  assert.equal(nodeOf(svg, "a"), a, "gleich: stehen lassen");
  nodeOf(svg, "a").querySelector(".trash").dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  assert.deepEqual(onDel, ["a"], "der neue Löschhandler gilt");
});
test("renderMap: nach dem Verschieben eines Punkts baut das nächste Zeichnen neu, auch mit unveränderten Daten", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderMap(svg, layoutMap(ML, ME, { a: { x: 100, y: 100 } }), {});
  const a = nodeOf(svg, "a");
  a.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowRight", shiftKey: true, bubbles: true }));
  assert.equal(a.getAttribute("transform"), "translate(120 100)");
  renderMap(svg, layoutMap(ML, ME, { a: { x: 100, y: 100 } }), {}); // Speichern gescheitert: der alte Platz gilt
  assert.equal(nodeOf(svg, "a").getAttribute("transform"), "translate(100 100)");
});

// ---------- In der App: Rückkehr zur Wandtafel ----------
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor } from "./helpers.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
async function boot(db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  return { win, $ };
}
test("Wandtafel: zurück aus den Einstellungen bleiben die Punkte stehen; ein Klick öffnet die Lektion; neue Daten bauen neu", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "FSLogix" });
  const { win, $ } = await boot(db);
  const before = $('svg.map [data-id="l1"]');
  win.location.hash = "#profil"; await waitFor(() => $("#set-theme") && !$("svg.map"));
  win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="l1"]'));
  assert.equal($('svg.map [data-id="l1"]'), before, "derselbe Punkt, nicht neu gebaut");
  await db.doc("lessons/l3").set({ ...sampleLesson(), id: "l3", title: "Kerberos" });
  await waitFor(() => $('svg.map [data-id="l3"]'));
  assert.notEqual($('svg.map [data-id="l1"]'), before, "neue Lektion: neu gebaut");
  $('svg.map [data-id="l2"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  assert.match(win.document.body.textContent, /FSLogix/);
});

// ---------- Suchfeld: die Suche im Inhalt wartet beim Tippen kurz ----------
test("Suche beim Tippen: Titel sofort, Inhalt erst nach rund 150 ms und nur einmal für schnell getippte Zeichen; Enter sucht sofort", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Kerberos" });
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 2, question: "Wozu Kerberos?", answer: "Für die Anmeldung.", at: NOW.toISOString() }] });
  const { win, $ } = await boot(db);
  const search = $("#map-search"), type = (v) => { search.value = v; search.dispatchEvent(new win.Event("input", { bubbles: true })); };
  type("kerb");
  assert.ok($('svg.map [data-id="l2"]').classList.contains("hit"), "Titel sofort markiert");
  assert.equal($("#map-search-msg").textContent, "1 Treffer", "Zahl der Titel sofort");
  assert.equal($("#search-box .search-hit"), null, "Inhalt noch nicht");
  await new Promise((r) => setTimeout(r, 60)); type("kerbe");
  await new Promise((r) => setTimeout(r, 100));
  assert.equal($("#search-box .search-hit"), null, "die Wartezeit beginnt mit jedem Zeichen neu");
  await waitFor(() => $("#search-box .search-hit"));
  type("anmeldung"); assert.equal($("#search-box .search-hit") !== null, true, "alter Stand bleibt stehen, bis der neue da ist");
  search.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await waitFor(() => win.location.hash === "#lektion");
});

// ---------- Nachbefunde der Fable-Prüfung (PR 283) ----------
test("renderMap: nach dem Ziehen mit dem Zeiger baut das nächste Zeichnen neu (Speichern gescheitert: alter Platz)", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderMap(svg, layoutMap(ML, ME, { a: { x: 100, y: 100 } }), {});
  const a = nodeOf(svg, "a"), ev = (type, x, y) => Object.assign(new win.MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { pointerId: 1, pointerType: "mouse" });
  a.dispatchEvent(ev("pointerdown", 110, 110)); a.dispatchEvent(ev("pointermove", 160, 140)); a.dispatchEvent(ev("pointerup", 160, 140));
  assert.notEqual(a.getAttribute("transform"), "translate(100 100)", "gezogen");
  renderMap(svg, layoutMap(ML, ME, { a: { x: 100, y: 100 } }), {});
  assert.equal(nodeOf(svg, "a").getAttribute("transform"), "translate(100 100)");
});
test("Wandtafel: Rückkehr aus der Lektion beginnt oben; Suchmarkierung und anderer Lektionsbestand der letzten Ansicht bleiben nicht stehen", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Kerberos" });
  const { win, $ } = await boot(db);
  const tops = []; win.scrollTo = (x, y) => tops.push([x, y]);
  const search = $("#map-search"); search.value = "kerb"; search.dispatchEvent(new win.Event("input", { bubbles: true }));
  assert.ok($('svg.map [data-id="l1"]').classList.contains("dim"));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.location.hash === "#lektion" && $('[data-act="play"]'));
  const kept = win.document.querySelector("svg.map") ?? null; assert.equal(kept, null, "Tafel ist weg");
  win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="l1"]'));
  assert.deepEqual(tops[0], [0, 0], "oben");
  assert.ok(!$('svg.map [data-id="l1"]').classList.contains("dim") && !$('svg.map [data-id="l2"]').classList.contains("hit"), "keine alte Markierung");
  await new Promise((r) => setTimeout(r, 200)); // der Such-Timer der alten Ansicht darf nichts mehr markieren
  assert.ok(!$('svg.map [data-id="l1"]').classList.contains("dim"));
  // anderer Bestand während die Tafel nicht gezeigt wird: die alten Punkte stehen nicht bis zum Neuzeichnen da
  win.location.hash = "#profil"; await waitFor(() => !$("svg.map"));
  await db.doc("lessons/l2").delete(); await new Promise((r) => setTimeout(r, 30));
  win.location.hash = "#karte";
  assert.equal($('svg.map [data-id="l2"]'), null, "sofort ohne l2");
  await waitFor(() => $('svg.map [data-id="l1"]'));
});
test("Suche: Enter während der Wartezeit öffnet den Inhaltstreffer sofort; ohne Titeltreffer steht keine alte Zahl in der Ansage", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Kerberos" });
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 2, question: "Wozu?", answer: "Für die Anmeldung.", at: NOW.toISOString() }] });
  const { win, $ } = await boot(db);
  const search = $("#map-search"), type = (v) => { search.value = v; search.dispatchEvent(new win.Event("input", { bubbles: true })); };
  type("kerb"); assert.equal($("#map-search-msg").textContent, "1 Treffer");
  type("kerbx"); assert.equal($("#map-search-msg").textContent, "", "keine alte Zahl");
  await waitFor(() => $("#map-search-msg").textContent === "Kein Treffer");
  type("anmeldung");
  search.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); // Vorschläge zu, Text bleibt
  if (!search.value) type("anmeldung");
  search.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await waitFor(() => win.location.hash === "#lektion");
  assert.match($(".count").textContent, /Schritt 3 \//);
});
test("Wandtafel: Englisch → Deutsch in den Einstellungen baut die Punkte neu, die Beschriftung ist wieder deutsch", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { uiLanguage: "en" });
  const { win, $ } = await boot(db);
  await waitFor(() => /quick version/.test($('svg.map [data-id="l1"]').getAttribute("aria-label")));
  win.location.hash = "#profil"; await waitFor(() => $("#set-ui-language"));
  $("#set-ui-language").value = "de"; $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => win.document.documentElement.lang === "de");
  win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="l1"]'));
  await waitFor(() => /Schnellversion/.test($('svg.map [data-id="l1"]').getAttribute("aria-label")));
});

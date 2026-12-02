// Prüfung 15 (2.12.2026): Befunde der unabhängigen Prüfer, je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../src/store.js";
import { validateLesson, isResearched, blockedSource } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-11-28T11:00:00Z");

// ---------- Daten, Speicher und Erzeugen ----------
test("P15-A2: Quellen einer Prüfung machen eine herabgestufte Lektion (nur Wikipedia/Reddit) nicht wieder «recherchiert»", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  const raw = { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", sources: [{ title: "Wiki", url: "https://de.wikipedia.org/wiki/X" }], watch: [{ title: "V", url: "https://www.youtube.com/watch?v=1", kind: "video" }] };
  db.data.set("lessons/l1", raw);
  assert.equal(validateLesson(raw).lesson.status, "quick");
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result: { issues: [], requirements: [], pitfalls: [], sources: [{ title: "Doku", url: "https://learn.microsoft.com/x", kind: "vendor" }] } });
  await s.applyChecks();
  const stored = db.data.get("lessons/l1"), v = validateLesson(stored).lesson;
  assert.ok(stored.sources.some((x) => x.check === true), "die Prüfung hat ihre Quelle gespeichert");
  assert.equal(v.status, "quick"); assert.equal(v.downgraded, true); assert.deepEqual(v.watch, []);
  assert.equal(isResearched(stored), false);
});

test("P15-A1: ein hängendes Lesen der Einstellungen blockiert spätere Speicherungen nicht", async () => {
  const db = fakeDb(); db.data.set("settings/main", { theme: "chalk" });
  const orig = db.doc.bind(db); let armed = true;
  db.doc = (path) => { const ref = orig(path); if (path !== "settings/main") return ref;
    return { ...ref, get: () => { if (armed) { armed = false; return new Promise(() => {}); } return ref.get(); } }; };
  const s = createStore(db, { now: () => NOW });
  s.readSettings(); // hängt für immer
  await s.patchSettings({ theme: "light" });
  assert.equal(db.data.get("settings/main").theme, "light");
});

test("P15-A3: saveEdit schreibt nicht über eine inzwischen geänderte oder gelöschte Lektion", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  const L = { ...sampleLesson(), id: "l1" };
  db.data.set("lessons/l1", { ...L, steps: [...L.steps, { title: "Von B angehängt", lines: [{ text: "B." }] }] }); // anderes Fenster hat inzwischen geändert
  await assert.rejects(s.saveEdit({ ...L, editedAt: "x" }, { same: (f) => f.steps.length === L.steps.length }), (e) => e.code === "replaced");
  assert.equal(db.data.get("lessons/l1").steps.length, L.steps.length + 1, "die Änderung von B bleibt");
  db.data.delete("lessons/l1");
  await assert.rejects(s.saveEdit({ ...L, editedAt: "x" }, { same: () => true }), (e) => e.code === "gone");
  assert.equal(db.data.has("lessons/l1"), false, "eine gelöschte Lektion entsteht nicht wieder");
});

// App starten (Lektion l1 offen)
import { startApp as rawApp } from "../src/app.js";
import { startStepwise } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeSample, noWait } from "./fakes.js";
async function boot({ lesson = { ...sampleLesson(), id: "l1" }, settings = {}, sample = fakeSample([]), db = fakeDb(), caps = {} } = {}) {
  db.data.set("lessons/l1", lesson);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const doc = win.document, $ = (s) => doc.querySelector(s), $$ = (s) => [...doc.querySelectorAll(s)];
  await waitFor(() => $('svg.map [data-id="l1"]'));
  const open = async () => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#steps button")); };
  return { win, doc, db, $, $$, open };
}

test("P15-A3: «Neu erzeugen» speichert nicht über eine inzwischen anderswo geänderte oder gelöschte Lektion", async () => {
  for (const other of ["changed", "deleted"]) {
    let gate; const fresh = sampleLesson(); fresh.steps[0].title = "Neu gebaut";
    const sample = async () => { await new Promise((r) => { gate = r; }); return { text: JSON.stringify(fresh) }; };
    const a = await boot({ sample });
    await a.open();
    a.$('[data-act="regenerate"]').click(); a.$('[data-act="regenerate-confirm"]').click();
    await waitFor(() => gate);
    // ein anderes Fenster ändert oder löscht – hier noch nicht angekommen (ohne Meldung an die Beobachter)
    if (other === "changed") a.db.data.set("lessons/l1", { ...a.db.data.get("lessons/l1"), steps: a.db.data.get("lessons/l1").steps.map((s, i) => (i ? s : { ...s, title: "Von B" })) });
    else a.db.data.delete("lessons/l1");
    gate(); await waitFor(() => /Die Lektion wurde inzwischen (geändert|gelöscht)\. Die neu erzeugte Fassung wird nicht gespeichert\./.test(a.doc.body.textContent));
    if (other === "changed") assert.equal(a.db.data.get("lessons/l1").steps[0].title, "Von B", "die Änderung von B bleibt");
    else assert.equal(a.db.data.has("lessons/l1"), false, "die gelöschte Lektion entsteht nicht wieder");
  }
});

test("P15-A4: stepMap ordnet gleichnamige Bildschritte über ihr Bild zu", async () => {
  const { stepMap } = await import("../src/sync.js");
  const img = (id) => ({ title: "Bild", image: { assetId: id, alt: "", spots: [] }, lines: [{ text: "x" }] });
  const A = img("a1"), B = img("b2"), C = img("c3");
  assert.deepEqual(stepMap([A, B, C], [B, C]), [null, 0, 1]);
  assert.deepEqual(stepMap([{ title: "X" }, { title: "X" }], [{ title: "X" }, { title: "X" }]), [0, 1], "gewöhnliche Schritte wie bisher");
});

test("P15-A6/A7: englische Texte: Anleitung aus einem anderen Fenster, Hinweis «Nutzungslimit» bei englischen Fehlern", async () => {
  const { lookup } = await import("../src/i18n.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const { failText } = await import("../src/research-progress.js");
  assert.ok(lookup(EN, EN_PATTERNS, "Die Anleitung unter «In der Praxis» wurde in einem anderen Fenster erzeugt. Du siehst sie, sobald du die Lektion neu öffnest."));
  assert.equal(failText({ type: "research", error: "Aborted several times." }), "Recherche fehlgeschlagen: Aborted several times. Möglicherweise war das Nutzungslimit erreicht.");
  assert.equal(lookup(EN, EN_PATTERNS, failText({ type: "research", error: "Aborted several times." })), "Research failed: Aborted several times. The usage limit may have been reached.");
  assert.equal(failText({ type: "check", error: "" }), "Prüfung fehlgeschlagen: Unbekannter Fehler.");
});

test("P15-A8: Sperrliste: weitere Seiten von Wikipedia & Co. und Kopien davon zählen nie als Beleg", () => {
  for (const u of ["https://stackapps.com/q/1", "https://www.wikipedia.de/x", "https://www.wikidata.org/wiki/Q1", "https://commons.wikimedia.org/wiki/F", "https://de.wikiversity.org/wiki/X",
    "https://archive.ph/https://de.wikipedia.org/wiki/X", "https://webcache.googleusercontent.com/search?q=cache:https://de.wikipedia.org/wiki/X",
    "https://archive.ph/o/AbCd1/https://en.wikipedia.org/wiki/X", "https://www.archive.ph/AbCd1/https://en.wikipedia.org/wiki/X", // Nachprüfung 15
    "https://webcache.googleusercontent.com/search?q=cache:https%3A%2F%2Fen.wikipedia.org%2Fwiki%2FX"]) assert.equal(blockedSource(u), true, u);
  for (const u of ["https://learn.microsoft.com/x", "https://archive.ph/https://learn.microsoft.com/x", "https://webcache.googleusercontent.com/search?q=cache:https://learn.microsoft.com/x"]) assert.equal(blockedSource(u), false, u);
});

// ---------- Lernen und Üben ----------
test("P15-B1: nach «Für heute ist alles wiederholt» tun Leertaste, G und N nichts mehr", async () => {
  const { renderReview } = await import("../src/cards.js");
  const win = makeDom(); const doc = win.document; const el = doc.createElement("div"); doc.body.appendChild(el);
  const rated = [], errors = [];
  win.addEventListener("error", (e) => errors.push(e.message));
  renderReview(el, [{ front: { text: "F" }, back: { text: "B" } }], { due: [0], onRate: (i, k) => rated.push([i, k]) });
  const key = (k) => (doc.activeElement && el.contains(doc.activeElement) ? doc.activeElement : el).dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true }));
  key(" "); key("g");
  assert.match(el.textContent, /Für heute ist alles wiederholt/);
  key(" "); key("g"); key("n");
  assert.deepEqual(rated, [[0, true]]);
  assert.deepEqual(errors, []);
});

test("P15-B2: ein Doppelklick auf «Löschen» überspringt «Wirklich löschen» nicht (eigene Karte und Notiz)", async () => {
  const { renderCardEditor } = await import("../src/card-editor.js");
  const win = makeDom(); const doc = win.document; const el = doc.createElement("div"); doc.body.appendChild(el);
  const removed = [];
  renderCardEditor(el, { cards: [{ front: { text: "F" }, back: { text: "B" }, own: true }], onRemove: async (k) => { removed.push(k); } });
  const b = el.querySelector('[data-act="card-remove"]');
  b.dispatchEvent(new win.MouseEvent("click", { bubbles: true, detail: 1 })); b.dispatchEvent(new win.MouseEvent("click", { bubbles: true, detail: 2 }));
  assert.deepEqual(removed, []); assert.equal(b.textContent, "Wirklich löschen");
  b.dispatchEvent(new win.MouseEvent("click", { bubbles: true, detail: 1 }));
  assert.equal(removed.length, 1, "ein eigener Klick bestätigt");
  // Notiz
  const db = fakeDb(); db.data.set("extras/l1", { notes: [{ id: "n1", step: 0, stepTitle: "", question: "Q?", answer: "A.", at: "2026-11-28T10:00:00.000Z" }] });
  const a = await boot({ db });
  await a.open();
  await waitFor(() => a.$('[data-act="note-delete"]'));
  const d = a.$('[data-act="note-delete"]');
  let writes = 0; const orig = a.db.doc.bind(a.db);
  a.db.doc = (path) => { const ref = orig(path); if (path !== "extras/l1") return ref; return { ...ref, set: (v) => { writes++; return ref.set(v); }, update: (v) => { writes++; return ref.update(v); }, delete: () => { writes++; return ref.delete(); } }; };
  d.dispatchEvent(new a.win.MouseEvent("click", { bubbles: true, detail: 1 })); d.dispatchEvent(new a.win.MouseEvent("click", { bubbles: true, detail: 2 }));
  assert.equal(d.textContent, "Wirklich löschen");
  d.dispatchEvent(new a.win.MouseEvent("click", { bubbles: true, detail: 1 })); // erst ein eigener Klick bestätigt
  await waitFor(() => !a.db.data.get("extras/l1")?.notes?.length);
  assert.equal(writes, 1, "nur der bestätigte Klick löscht (der Doppelklick schrieb vorher schon)");
});

test("P15-B6: der Karteneditor behält Zeilenumbrüche; nur die Rückseite geändert = derselbe Schlüssel", async () => {
  const { renderCardEditor } = await import("../src/card-editor.js");
  const { cardKey } = await import("../src/review.js");
  const win = makeDom(); const doc = win.document; const el = doc.createElement("div"); doc.body.appendChild(el);
  const card = { front: { text: "Befehl für\nHost Pool?" }, back: { text: "Get-AzWvdHostPool\n-ResourceGroupName" } };
  let got = null;
  renderCardEditor(el, { cards: [card], onEdit: async (key, f, b) => { got = { key, f, b }; } });
  el.querySelector('[data-act="card-edit"]').click();
  const [front, back] = el.querySelectorAll(".card-row textarea, .card-row input");
  assert.equal(front.value, "Befehl für\nHost Pool?");
  back.value = back.value + " -Name X";
  el.querySelector('[data-act="card-save"]').click();
  await waitFor(() => got);
  assert.equal(got.f, "Befehl für\nHost Pool?"); assert.equal(got.b, "Get-AzWvdHostPool\n-ResourceGroupName -Name X");
  assert.equal(cardKey({ front: got.f }), cardKey(card));
});

// ---------- Lektion, Tafel und Oberfläche ----------
test("P15-C2: Taste F auf einem Bedienelement, das der Vollbildmodus verbirgt, lässt den Fokus nicht fallen", async () => {
  const { FOCUS_HIDDEN } = await import("../src/fullscreen.js");
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  for (const sel of FOCUS_HIDDEN.split(",").map((x) => x.trim())) assert.ok(css.includes(`:root.focus-mode ${sel}`), `im CSS verborgen: ${sel}`);
  for (const target of ['[data-act="toc"]', '.topbar a', '[data-act="research"]']) {
    const a = await boot();
    await a.open();
    const el = a.$(target); assert.ok(el, target); el.focus();
    el.dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "f", bubbles: true }));
    await waitFor(() => a.doc.documentElement.classList.contains("focus-mode"));
    assert.ok(a.doc.activeElement && a.doc.activeElement !== a.doc.body && !a.doc.activeElement.closest(FOCUS_HIDDEN), `${target}: Fokus auf ${a.doc.activeElement?.tagName}`);
  }
});

test("P15-C1: ragt das Menü «Mehr» links aus dem Fenster, öffnet es nach rechts", async () => {
  const a = await boot();
  await a.open();
  const more = a.$("#lesson-more"), items = more.querySelector(".moremenu-items");
  Object.defineProperty(a.win, "innerWidth", { value: 768, configurable: true });
  let left = -211; items.getBoundingClientRect = () => ({ left, right: left + 320, top: 0, bottom: 300, width: 320, height: 300 });
  more.open = true; more.dispatchEvent(new a.win.Event("toggle"));
  assert.ok(items.classList.contains("open-right"), "nach rechts geöffnet");
  more.open = false; more.dispatchEvent(new a.win.Event("toggle"));
  left = 400; items.classList.remove("open-right"); more.open = true; more.dispatchEvent(new a.win.Event("toggle"));
  assert.equal(items.classList.contains("open-right"), false, "genug Platz: wie bisher");
  const { readFileSync } = await import("node:fs");
  assert.match(readFileSync(new URL("../styles.css", import.meta.url), "utf8"), /\.moremenu-items\.open-right \{[^}]*left: 0; right: auto;/);
});

test("P15-C7: in der Pause hält auch die Drehung der Kreide an (CSS)", async () => {
  const { readFileSync } = await import("node:fs");
  assert.match(readFileSync(new URL("../styles.css", import.meta.url), "utf8"), /svg\.board\.narr-paused \.pointer rect\.chalk \{ transition: none !important; \}/);
});

test("P15-C3: auf schmalen Fenstern rückt der Ablauf jede Station ins Bild", async () => {
  const { renderScene, playFlow } = await import("../src/scene.js");
  const win = makeDom(); const doc = win.document;
  const wrap = doc.createElement("div"); wrap.className = "boardwrap"; doc.body.appendChild(wrap);
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "board"); wrap.appendChild(svg);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: "d", col: 5, row: 0, label: "D" }] });
  // Rahmen 300 px breit, Tafel 900 px; Kasten a links, d rechts
  Object.defineProperty(wrap, "scrollWidth", { value: 900 }); Object.defineProperty(wrap, "clientWidth", { value: 300 });
  let scroll = 0; Object.defineProperty(wrap, "scrollLeft", { get: () => scroll, set: (v) => { scroll = v; } });
  const lefts = [];
  wrap.scrollTo = (o) => { scroll = o.left; lefts.push(o.left); };
  wrap.getBoundingClientRect = () => ({ left: 0, width: 300, right: 300, top: 0, bottom: 200, height: 200 });
  // Lage des Punkts: seine Verschiebung auf der 900 px breiten Tafel (Massstab 900/960), abzüglich des Rollens
  const proto = Object.getPrototypeOf(svg);
  const orig = proto.getBoundingClientRect;
  win.SVGElement.prototype.getBoundingClientRect = function () {
    if (this.getAttribute?.("class") !== "flowdot") return orig ? orig.call(this) : { left: 0, width: 0, right: 0, top: 0, bottom: 0, height: 0 };
    const x = Number(/translate\(([-\d.]+)px/.exec(this.style.transform)?.[1] ?? 0) * 900 / 960 - scroll;
    return { left: x - 10, width: 20, right: x + 10, top: 0, bottom: 20, height: 20 };
  };
  const frames = []; win.requestAnimationFrame = (f) => { frames.push(f); return frames.length; };
  const flush = () => { for (let i = 0; i < 40 && frames.length; i++) frames.shift()(); };
  const seen = [];
  await playFlow(svg, ["a", "d"], { wait: async () => { flush(); seen.push(scroll); } });
  assert.ok(seen[1] > 400, `bei Station d ist der Rahmen nach rechts gerollt (${seen.join(", ")})`);
  void lefts;
});

test("P15-N2: rollt man die Tafel während des Ablaufs von Hand, rollt der Ablauf nicht zurück", async () => {
  const { renderScene, playFlow } = await import("../src/scene.js");
  for (const how of ["hand"]) {
    const win = makeDom(); const doc = win.document;
    const wrap = doc.createElement("div"); doc.body.appendChild(wrap);
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "board"); wrap.appendChild(svg);
    renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: "d", col: 5, row: 0, label: "D" }] });
    Object.defineProperty(wrap, "scrollWidth", { value: 900 }); Object.defineProperty(wrap, "clientWidth", { value: 300 });
    let scroll = 0; Object.defineProperty(wrap, "scrollLeft", { get: () => scroll, set: (v) => { scroll = Math.max(0, Math.min(600, v)); } });
    wrap.getBoundingClientRect = () => ({ left: 0, width: 300, right: 300, top: 0, bottom: 200, height: 200 });
    win.SVGElement.prototype.getBoundingClientRect = function () {
      const x = Number(/translate\(([-\d.]+)px/.exec(this.style?.transform ?? "")?.[1] ?? 0) * 900 / 960 - scroll;
      return { left: x - 10, width: 20, right: x + 10, top: 0, bottom: 20, height: 20 };
    };
    const frames = []; win.requestAnimationFrame = (f) => { frames.push(f); return frames.length; };
    const flush = (n) => { for (let i = 0; i < n && frames.length; i++) frames.shift()(); };
    const at = [];
    await playFlow(svg, ["a", "d"], { wait: async () => {
      if (!at.length) { flush(40); at.push(scroll); return; }
      flush(3); // der Rahmen beginnt zu folgen
      scroll = 50; // von Hand zurückgerollt
      const then = scroll; flush(40); at.push([then, scroll]);
    } });
    const [then, after] = at[1];
    assert.equal(after, then, `${how}: der Rahmen bleibt, wo er ist (${then} → ${after})`);
  }
});

test("P15-N5: wird das Fenster bei offenem Menü «Mehr» grösser oder kleiner, wird die Richtung neu bestimmt", async () => {
  const a = await boot();
  await a.open();
  const more = a.$("#lesson-more"), items = more.querySelector(".moremenu-items");
  let left = -211; items.getBoundingClientRect = () => ({ left, right: left + 320, top: 0, bottom: 300, width: 320, height: 300 });
  more.open = true; more.dispatchEvent(new a.win.Event("toggle"));
  assert.ok(items.classList.contains("open-right"));
  left = 400; a.win.dispatchEvent(new a.win.Event("resize")); // gedreht: jetzt wieder genug Platz
  assert.equal(items.classList.contains("open-right"), false);
});

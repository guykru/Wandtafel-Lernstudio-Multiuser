// Prüfung 13 (2.12.2026): Befunde der unabhängigen Prüfung, je mit Test.
import test from "node:test";
import assert from "node:assert/strict";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";
import { createNarrator } from "../src/narrate.js";
import { renderScene } from "../src/scene.js";

// --- Kreide (vier bekannte Befunde) ---
// Tafel mit a (Benutzer), b (Host Pool), Pfeil ab und c (Speicher, weit weg). Satz 0: a; Satz 1: b und Pfeil; Satz 2: zurück zu a; Satz 3: c.
function chalkBoard() {
  const raw = sampleLesson(); const st = raw.steps[0];
  st.scene.elements.push({ type: "box", id: "c", col: 5, row: 3, label: "Speicher" });
  st.lines.push({ text: "Der Benutzer wartet.", language: "de", reveal: [] }, { text: "Der Speicher liegt weit weg.", language: "de", reveal: ["c"] }, { text: "Der Benutzer ist fertig.", language: "de", reveal: [] });
  const win = makeDom(), svg = makeSvg(win);
  const textEl = win.document.createElement("div"); win.document.body.appendChild(textEl);
  for (const l of st.lines) { const p = win.document.createElement("p"); p.textContent = l.text; textEl.appendChild(p); }
  renderScene(svg, st.scene);
  const n = createNarrator({ svg, textEl, mode: () => "story" });
  n.prepare(st, st.scene.elements);
  const ptr = () => svg.querySelector("g.pointer");
  const el = (id) => svg.querySelector(`[data-el="${id}"]`);
  const at = (id) => `translate(${el(id).getAttribute("data-tx")}px, ${el(id).getAttribute("data-ty")}px)`;
  const xy = () => /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(ptr().style.transform).slice(1).map(Number);
  return { n, svg, win, st, ptr, el, at, xy };
}
// Uhr von Hand: Date.now() liefert, was der Test vorgibt.
function clock(t) {
  const real = Date.now; let now = 1_000_000;
  Date.now = () => now;
  t.after(() => { Date.now = real; });
  return { add: (ms) => { now += ms; } };
}
// Jedes Lesen des Layouts (wie es keepVisible tut) hält fest, was der Browser in diesem Moment als Stil der Kreide berechnen würde.
function watchLayout(b) {
  const reads = [];
  const body = b.win.document.body;
  Object.defineProperty(body, "scrollWidth", { configurable: true, get() { const p = b.ptr(); if (p) reads.push({ transform: p.style.transform, hop: p.style.getPropertyValue("--hop"), hidden: p.classList.contains("hidden") }); return 0; } });
  return reads;
}

test("Kreide 1: Das Layout wird erst gelesen, wenn die Dauer der Fahrt (--hop) zum neuen Ziel gesetzt ist (sonst springt die Kreide)", () => {
  const b = chalkBoard(); const reads = watchLayout(b);
  b.n.line(0); b.n.word(0, 1, 900); // erster Auftritt bei a: --hop 0
  b.n.line(1); b.n.line(2); // b und Pfeil stehen
  b.n.line(3); reads.length = 0;
  b.n.word(3, 1, 900); // c erscheint: weite Fahrt von a nach c
  const hop = b.ptr().style.getPropertyValue("--hop");
  assert.ok(Number.parseInt(hop, 10) >= 400, `Fahrt mit Dauer, ist ${hop}`);
  assert.equal(b.ptr().style.transform, b.at("c"));
  const early = reads.filter((r) => r.transform === b.at("c") && r.hop !== hop);
  assert.deepEqual(early, [], "kein Lesen des Layouts mit neuer Position und alter Dauer");
  assert.ok(reads.some((r) => r.transform === b.at("c")), "die Tafel rückt das Ziel weiterhin ins Bild");
  b.n.stop();
});
test("Kreide 1: Vor einem Pfeil steht die Kreide nie zuerst beim Zielkasten", () => {
  const b = chalkBoard(); const reads = watchLayout(b);
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); reads.length = 0;
  b.n.word(1, 4, 600); // b erscheint, die Kreide zieht den Pfeil nach
  const line = b.el("ab").querySelector("line");
  assert.equal(b.ptr().style.transform, `translate(${line.getAttribute("x1")}px, ${line.getAttribute("y1")}px)`);
  assert.deepEqual(reads.filter((r) => r.transform === b.at("b")), [], "kein Lesen des Layouts, während die Kreide beim Zielkasten steht");
  b.n.stop();
});

test("Kreide 2: Pause im Anflug zum Pfeilanfang hält die Kreide unterwegs an; danach fährt sie erst den Rest des Anflugs", async (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900);
  const [ax, ay] = b.xy();
  b.n.line(1); b.n.word(1, 4, 600); // Anflug zum Pfeilanfang (220 ms)
  const line = b.el("ab").querySelector("line");
  const x1 = Number(line.getAttribute("x1")), y1 = Number(line.getAttribute("y1")), x2 = Number(line.getAttribute("x2"));
  assert.ok(Math.hypot(x1 - ax, y1 - ay) > 20, "der Anflug hat einen Weg");
  c.add(80);
  b.n.rest();
  const [px, py] = b.xy();
  assert.equal(b.ptr().style.transition, "none");
  assert.ok(Math.hypot(px - x1, py - y1) > 1, `die Kreide steht noch nicht am Pfeilanfang (${px}, ${py})`);
  assert.ok(Math.hypot(px - ax, py - ay) > 1, "sie ist schon losgefahren");
  assert.ok(Math.hypot(px - ax, py - ay) + Math.hypot(x1 - px, y1 - py) < Math.hypot(x1 - ax, y1 - ay) + 0.5, "sie steht auf dem Weg");
  b.n.resume();
  assert.deepEqual(b.xy(), [x1, y1], "weiter zum Pfeilanfang");
  const m = /transform (\d+)ms ease-out/.exec(b.ptr().style.transition);
  assert.ok(m, `Rest des Anflugs, kein Strich: ${b.ptr().style.transition}`);
  assert.ok(Number(m[1]) >= 130 && Number(m[1]) <= 150, `Rest rund 140 ms, ist ${m[1]}`); // so lange wartet auch der Strich noch (--draw-wait)
  await waitFor(() => /linear/.test(b.ptr().style.transition));
  assert.equal(b.xy()[0], x2, "danach zieht sie den Pfeil nach");
  b.n.stop();
});
test("Kreide 2: Pause im Anflug gleich nach dem ersten Auftritt (kein Weg): die Kreide wartet am Pfeilanfang den Rest ab", async (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.line(1); // a steht, b und Pfeil erscheinen ohne Wort am Satzanfang? nein: erst beim Wort
  b.n.word(1, 4, 600);
  const line = b.el("ab").querySelector("line");
  c.add(100); b.n.rest(); b.n.resume();
  assert.doesNotMatch(b.ptr().style.transition, /linear/, "der Strich wartet noch, die Kreide auch");
  await waitFor(() => /linear/.test(b.ptr().style.transition));
  assert.equal(b.xy()[0], Number(line.getAttribute("x2")));
  b.n.stop();
});

test("Kreide 3: Eine in der Pause angehaltene Fahrt gilt nach einem neuen Ziel nicht mehr (kein Sprung zurück zum alten Ziel)", (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); b.n.line(2); b.n.line(3);
  b.n.word(3, 1, 900); // Fahrt von a nach c
  c.add(150); b.n.rest(); // Pause mitten in der Fahrt
  // Tempo, Stumm oder «Wiederholen»: der Satz beginnt neu, die Kreide bekommt ein neues Ziel (ohne «Wiedergabe»).
  b.n.line(4); b.n.word(4, 1, 900);
  assert.equal(b.ptr().style.transform, b.at("a"));
  b.n.resume(); // «Wiedergabe»
  assert.equal(b.ptr().style.transform, b.at("a"), "die Kreide bleibt beim neuen Ziel");
  b.n.stop();
});
test("Kreide 3: Auch ein neuer Schritt vergisst die angehaltene Fahrt", (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); b.n.line(2); b.n.line(3);
  b.n.word(3, 1, 900); c.add(150); b.n.rest();
  b.n.prepare(b.st, b.st.scene.elements); // Schrittwechsel (hier derselbe Schritt nochmals)
  b.n.line(0); b.n.word(0, 1, 900);
  assert.equal(b.ptr().style.transform, b.at("a"));
  c.add(5000); b.n.rest(); b.n.resume();
  assert.equal(b.ptr().style.transform, b.at("a"));
  b.n.stop();
});
test("Kreide 3: Wird die Wiedergabe in der Pause von aussen beendet, ruht die Kreide am Ziel, nicht mitten im Weg", (t) => {
  const c = clock(t); const b = chalkBoard();
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); b.n.line(2); b.n.line(3);
  b.n.word(3, 1, 900); c.add(150); b.n.rest();
  assert.notEqual(b.ptr().style.transform, b.at("c"), "angehalten unterwegs");
  b.n.settle();
  assert.equal(b.ptr().style.transform, b.at("c"));
  assert.equal(b.ptr().style.transition, "");
  b.n.stop();
});

test("Kreide 4: Schmale Fenster – beim Nachziehen bleibt der Pfeil im Bild, nicht der Zielkasten", () => {
  const b = chalkBoard(); const body = b.win.document.body; const seen = [];
  Object.defineProperty(body, "scrollWidth", { configurable: true, get: () => 1000 });
  Object.defineProperty(body, "clientWidth", { configurable: true, get: () => 390 });
  body.getBoundingClientRect = () => ({ left: 0, top: 0, width: 390, height: 300 });
  for (const id of ["a", "b", "ab", "c"]) b.el(id).getBoundingClientRect = () => { seen.push(id); return { left: 500, top: 0, width: 100, height: 40 }; };
  b.n.line(0); b.n.word(0, 1, 900);
  assert.equal(seen.at(-1), "a", "sonst das Element, auf das die Kreide zeigt");
  b.n.line(1); seen.length = 0;
  b.n.word(1, 4, 600);
  assert.equal(seen.at(-1), "ab", `zuletzt ins Bild gerückt: ${seen.join(", ")}`);
  b.n.stop();
});

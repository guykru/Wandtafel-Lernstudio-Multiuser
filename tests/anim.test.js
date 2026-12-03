import test from "node:test";
import assert from "node:assert/strict";
import { makeDom, makeSvg } from "./dom.js";
import { renderScene, revealAll } from "../src/scene.js";
import { playAnim, resetAnim } from "../src/anim.js";
import { validateLesson, sceneOf } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";

const scene = { elements: [
  { type: "box", id: "a", col: 0, row: 1, label: "Client" },
  { type: "box", id: "b", col: 2, row: 1, label: "Gateway", sub: "gesperrt" },
  { type: "box", id: "c", col: 4, row: 1, label: "Host" },
  { type: "arrow", id: "p1", from: "a", to: "b" }, { type: "arrow", id: "p2", from: "b", to: "c" },
] };
function board() { const win = makeDom(); const svg = makeSvg(win); renderScene(svg, scene); revealAll(svg); return svg; }
const g = (svg, id) => svg.querySelector(`[data-el="${id}"]`);

test("flow: je Pfeil ein Paket mit Start und Ziel des Pfeils, nacheinander; still angewendet entsteht nichts", () => {
  const svg = board();
  playAnim(svg, { type: "flow", along: ["p1", "p2"] });
  const packets = [...svg.querySelectorAll(".packet")];
  assert.equal(packets.length, 2);
  const line = g(svg, "p1").querySelector("line");
  assert.equal(packets[0].style.getPropertyValue("--x1"), `${line.getAttribute("x1")}px`);
  assert.equal(packets[0].style.getPropertyValue("--x2"), `${line.getAttribute("x2")}px`);
  assert.equal(packets[0].getAttribute("aria-hidden"), "true");
  assert.notEqual(packets[1].style.animationDelay, packets[0].style.animationDelay);
  playAnim(svg, { type: "flow", along: ["p1"] });
  assert.equal(svg.querySelectorAll(".packet").length, 1, "ein neuer Lauf ersetzt den alten");
  const quiet = board(); playAnim(quiet, { type: "flow", along: ["p1"] }, { quiet: true });
  assert.equal(quiet.querySelectorAll(".packet").length, 0);
});
test("state: der Kasten bekommt den neuen Zustand samt Unterzeile; still ohne Pulsieren", () => {
  const svg = board();
  playAnim(svg, { type: "state", el: "b", sub: "eingehängt" });
  assert.ok(g(svg, "b").classList.contains("state-on")); assert.ok(g(svg, "b").classList.contains("state-pulse"));
  assert.equal(g(svg, "b").querySelector("text.sub").textContent, "eingehängt");
  playAnim(svg, { type: "state", el: "a", sub: "angemeldet" }, { quiet: true });
  assert.ok(g(svg, "a").classList.contains("state-on")); assert.equal(g(svg, "a").classList.contains("state-pulse"), false);
  assert.equal(g(svg, "a").querySelector("text.sub").textContent, "angemeldet", "auch ein Kasten ohne Unterzeile bekommt eine");
});
test("swap: Verborgenes verblasst und bleibt auch nach «alles zeigen» weg, Neues erscheint", () => {
  const win = makeDom(); const svg = makeSvg(win); renderScene(svg, scene);
  for (const id of ["a", "b", "p1"]) g(svg, id).classList.remove("hidden");
  playAnim(svg, { type: "swap", hide: ["b", "p1"], show: ["c"] });
  assert.ok(g(svg, "b").classList.contains("gone")); assert.ok(g(svg, "p1").classList.contains("gone"));
  assert.equal(g(svg, "c").classList.contains("hidden"), false); assert.ok(g(svg, "c").classList.contains("swap-in"));
  revealAll(svg);
  assert.ok(g(svg, "b").classList.contains("gone"));
});
test("zoom: die Tafel zoomt auf die Mitte des Elements; resetAnim nimmt es zurück", () => {
  const svg = board();
  playAnim(svg, { type: "zoom", el: "c" });
  assert.ok(svg.classList.contains("zoomed"));
  assert.match(svg.style.getPropertyValue("--zx"), /^\d+(\.\d+)?%$/);
  resetAnim(svg);
  assert.equal(svg.classList.contains("zoomed"), false);
  playAnim(svg, { type: "zoom", el: "c" }, { quiet: true });
  assert.equal(svg.classList.contains("zoomed"), false);
});
test("count: ein Balken im Kasten im Verhältnis zum Höchstwert, die Zahl als Unterzeile; ein zweites Mal ersetzt", () => {
  const svg = board();
  playAnim(svg, { type: "count", el: "a", to: 5, max: 20, unit: "Sitzungen" });
  const rect = g(svg, "a").querySelector("rect.stroke"), bar = g(svg, "a").querySelector("rect.countbar");
  assert.equal(Number(bar.getAttribute("width")), (Number(rect.getAttribute("width")) - 16) * 0.25);
  assert.ok(bar.classList.contains("grow"));
  assert.equal(g(svg, "a").querySelector("text.sub").textContent, "5 Sitzungen");
  playAnim(svg, { type: "count", el: "a", to: 20, max: 20 }, { quiet: true });
  assert.equal(g(svg, "a").querySelectorAll("rect.countbar").length, 1);
  assert.equal(g(svg, "a").querySelector("rect.countbar").classList.contains("grow"), false);
  assert.equal(g(svg, "a").querySelector("text.sub").textContent, "20");
});
test("unbekannte Art oder unbekanntes Element: nichts geschieht, kein Fehler", () => {
  const svg = board();
  playAnim(svg, { type: "tanz" }); playAnim(svg, { type: "state", el: "nix" }); playAnim(svg, null);
  assert.equal(svg.querySelectorAll(".state-on, .packet").length, 0);
});

// ---------- Prüfen der Lektion ----------
function withAnim(anim, extra = {}) {
  const raw = sampleLesson();
  raw.steps = [{ title: "S", scene, lines: [{ text: "Eins.", reveal: ["a", "b", "p1"], anim }, { text: "Zwei.", reveal: ["c", "p2"] }], ...extra }];
  return validateLesson(raw).lesson.steps[0].lines[0].anim;
}
test("Prüfung: gültige Animationen bleiben, bereinigt", () => {
  assert.deepEqual(withAnim({ type: "flow", along: ["p1", "a", "nix", "p2"] }), { type: "flow", along: ["p1", "p2"] });
  assert.deepEqual(withAnim({ type: "state", el: "b", sub: "  offen  ", x: 1 }), { type: "state", el: "b", sub: "offen" });
  assert.deepEqual(withAnim({ type: "swap", hide: ["a", "nix"], show: ["c"] }), { type: "swap", hide: ["a"], show: ["c"] });
  assert.deepEqual(withAnim({ type: "count", el: "a", to: 18, max: 20, unit: "Sitzungen" }), { type: "count", el: "a", to: 18, max: 20, unit: "Sitzungen" });
  assert.deepEqual(withAnim({ type: "count", el: "a", to: 30, max: 20 }), { type: "count", el: "a", to: 30, max: 30, unit: "" });
});
test("Prüfung: Unbrauchbares fällt weg (unbekannte Art, Pfeil als Kasten, leere Listen, keine Zahl)", () => {
  for (const bad of [{ type: "tanz" }, { type: "flow", along: ["a"] }, { type: "state", el: "p1" }, { type: "state", el: "nix" }, { type: "swap", hide: [], show: [] }, { type: "zoom", el: "p1" }, { type: "count", el: "a", to: "viel" }, { type: "count", el: "a", to: -1 }, "flow", null])
    assert.equal(withAnim(bad), undefined, JSON.stringify(bad));
});
test("ein weiterzeichnender Schritt kennt die Animationen der Schritte davor (für den Endzustand)", () => {
  const raw = sampleLesson();
  raw.steps = [
    { title: "A", scene, lines: [{ text: "Eins.", reveal: ["a", "b", "c", "p1", "p2"], anim: { type: "state", el: "b", sub: "offen" } }, { text: "Zwei.", reveal: [], anim: { type: "flow", along: ["p1"] } }] },
    { title: "B", builds: true, scene: { elements: [{ type: "box", id: "d", col: 0, row: 3, label: "Neu" }] }, lines: [{ text: "Drei.", reveal: ["d"], anim: { type: "zoom", el: "a" } }] },
  ];
  const { lesson } = validateLesson(raw);
  assert.deepEqual(lesson.steps[1].lines[0].anim, { type: "zoom", el: "a" }, "darf auf Früheres zeigen");
  assert.deepEqual(sceneOf(lesson, 1).carried.map((l) => l.anim), [{ type: "state", el: "b", sub: "offen" }, { type: "flow", along: ["p1"] }]);
  assert.deepEqual(sceneOf(lesson, 1).carried[0].reveal, ["a", "b", "c", "p1", "p2"]);
  assert.deepEqual(sceneOf(lesson, 0).carried, []);
});

// ---------- Befunde der Prüfung ----------
import { settle } from "../src/anim.js";
import { pointAt, reveal } from "../src/scene.js";
test("die neue Unterzeile steht unter einer zweizeiligen Beschriftung, nicht darauf, und ist auf die Kastenbreite gekürzt", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 1, label: "Application Group Desktop" }] }); revealAll(svg);
  const lbl = g(svg, "a").querySelector("text.lbl"); const rows = Math.max(1, lbl.querySelectorAll("tspan").length);
  assert.ok(rows >= 2, "Voraussetzung: zweizeilig");
  playAnim(svg, { type: "state", el: "a", sub: "ein sehr langer neuer Zustandstext" });
  const sub = g(svg, "a").querySelector("text.sub");
  assert.ok(Number(sub.getAttribute("y")) >= Number(lbl.getAttribute("y")) + rows * 24 - 4);
  assert.ok(sub.textContent.length <= 17 && sub.textContent.endsWith("…"), sub.textContent);
});
test("count: der Balken liegt am unteren Rand des Kastens, die Zahl darüber", () => {
  const svg = board();
  playAnim(svg, { type: "count", el: "a", to: 5, max: 20 });
  const rect = g(svg, "a").querySelector("rect.stroke"), bar = g(svg, "a").querySelector("rect.countbar"), sub = g(svg, "a").querySelector("text.sub");
  const bottom = Number(rect.getAttribute("y")) + Number(rect.getAttribute("height"));
  assert.ok(Number(bar.getAttribute("y")) + Number(bar.getAttribute("height")) <= bottom - 3);
  assert.ok(Number(sub.getAttribute("y")) <= Number(bar.getAttribute("y")) - 5);
});
test("flow überspringt Pfeile, die noch nicht dastehen", () => {
  const win = makeDom(); const svg = makeSvg(win); renderScene(svg, scene);
  playAnim(svg, { type: "flow", along: ["p1"] });
  assert.equal(svg.querySelectorAll(".packet").length, 0);
});
test("auf Verblasstes wird nicht gezeigt; ein späteres reveal holt es zurück", () => {
  const svg = board();
  playAnim(svg, { type: "swap", hide: ["b"], show: [] });
  pointAt(svg, "b");
  assert.equal(g(svg, "b").classList.contains("focus"), false);
  reveal(svg, ["b"]);
  assert.equal(g(svg, "b").classList.contains("gone"), false);
});
test("settle() stellt den Endzustand eines Schritts her: eigene Animationen und die der Schritte davor, ohne Bewegung", () => {
  const raw = sampleLesson();
  raw.steps = [
    { title: "A", scene, lines: [{ text: "Eins.", reveal: ["a", "b", "c", "p1", "p2"], anim: { type: "state", el: "b", sub: "offen" } }] },
    { title: "B", builds: true, scene: { elements: [{ type: "box", id: "d", col: 0, row: 3, label: "Neu" }] }, lines: [{ text: "Zwei.", reveal: ["d"], anim: { type: "swap", hide: ["p1"], show: [] } }] }];
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); renderScene(svg, sceneOf(lesson, 1)); revealAll(svg);
  settle(svg, lesson, 1);
  assert.ok(g(svg, "b").classList.contains("state-on")); assert.equal(g(svg, "b").classList.contains("state-pulse"), false);
  assert.ok(g(svg, "p1").classList.contains("gone"));
});
test("Prüfung: Zahlen ohne Rechenrauschen; zoom nur am letzten Satz und nicht neben Ablauf oder Demo; Verworfenes wird gemeldet", () => {
  assert.deepEqual(withAnim({ type: "count", el: "a", to: 0.1 + 0.2, max: 1 }), { type: "count", el: "a", to: 0.3, max: 1, unit: "" });
  assert.equal(withAnim({ type: "zoom", el: "c" }), undefined, "nicht am letzten Satz");
  const raw = sampleLesson();
  raw.steps = [{ title: "S", scene, lines: [{ text: "Eins.", reveal: ["a", "b", "c", "p1", "p2"] }, { text: "Zwei.", reveal: [], anim: { type: "zoom", el: "c" } }] },
    { title: "T", scene, flow: ["a", "b"], lines: [{ text: "Eins.", reveal: ["a", "b", "c", "p1", "p2"], anim: { type: "zoom", el: "c" } }] },
    { title: "U", scene, lines: [{ text: "Eins.", reveal: ["a"], anim: { type: "state", el: "p1" } }] }];
  const { lesson, problems } = validateLesson(raw);
  assert.deepEqual(lesson.steps[0].lines[1].anim, { type: "zoom", el: "c" });
  assert.equal(lesson.steps[1].lines[0].anim, undefined);
  assert.ok(problems.some((p) => /Schritt 3.*Animation/.test(p)), problems.join("|"));
});

// ---------- Befunde der dritten Prüfung ----------
function boardOf(elements) { const win = makeDom(); const svg = makeSvg(win); renderScene(svg, { elements }); revealAll(svg); return svg; }
const zoomOf = (svg) => ({ s: Number(svg.style.getPropertyValue("--zs")), ox: parseFloat(svg.style.getPropertyValue("--zx")) / 100, oy: parseFloat(svg.style.getPropertyValue("--zy")) / 100 });
test("zoom: ein Kasten am Rand bleibt ganz im Bild", () => {
  const svg = boardOf([{ type: "box", id: "r", col: 5, row: 0, label: "Rand rechts" }, { type: "box", id: "l", col: 0, row: 3, label: "Links" }]);
  for (const id of ["r", "l"]) {
    playAnim(svg, { type: "zoom", el: id });
    const { s, ox, oy } = zoomOf(svg); const rect = g(svg, id).querySelector("rect.stroke");
    const a = Number(rect.getAttribute("x")) / 960, b = (Number(rect.getAttribute("x")) + Number(rect.getAttribute("width"))) / 960;
    const t = Number(rect.getAttribute("y")) / 520, u = (Number(rect.getAttribute("y")) + Number(rect.getAttribute("height"))) / 520;
    assert.ok(s > 1 && s <= 1.9, `s=${s}`);
    assert.ok(ox + s * (a - ox) >= -0.001 && ox + s * (b - ox) <= 1.001, `${id}: waagrecht`);
    assert.ok(oy + s * (t - oy) >= -0.001 && oy + s * (u - oy) <= 1.001, `${id}: senkrecht`);
  }
});
test("zoom: ein grosser Rahmen wird nur so weit vergrössert, dass er ins Bild passt", () => {
  const svg = boardOf([{ type: "group", id: "grp", col: 1, row: 0, colSpan: 4, rowSpan: 3, label: "Host Pool" }]);
  playAnim(svg, { type: "zoom", el: "grp" });
  const rect = g(svg, "grp").querySelector("rect.stroke"); const { s } = zoomOf(svg);
  assert.ok(s >= 1 && s * Number(rect.getAttribute("width")) <= 960 && s * Number(rect.getAttribute("height")) <= 520, `s=${s}`);
});
test("zoom: auf einem schmalen Fenster, wo die Tafel seitlich rollt, wird nicht gezoomt", () => {
  const svg = board();
  Object.defineProperty(svg.parentElement, "scrollWidth", { value: 640, configurable: true }); Object.defineProperty(svg.parentElement, "clientWidth", { value: 358, configurable: true });
  playAnim(svg, { type: "zoom", el: "c" });
  assert.equal(svg.classList.contains("zoomed"), false);
});
test("Kasten mit Symbol: für die neue Unterzeile weicht das Symbol, wenn sonst kein Platz ist", () => {
  const els = [{ type: "box", id: "two", col: 0, row: 1, label: "Session Host Zwei", icon: "server" }, { type: "box", id: "one", col: 2, row: 1, label: "Host", icon: "server" }, { type: "box", id: "keep", col: 4, row: 1, label: "Host", icon: "server" }];
  const svg = boardOf(els);
  playAnim(svg, { type: "state", el: "two", sub: "gesperrt" }); playAnim(svg, { type: "count", el: "one", to: 3, max: 5, unit: "Knoten" }); playAnim(svg, { type: "state", el: "keep", sub: "bereit" });
  for (const id of ["two", "one", "keep"]) {
    const rect = g(svg, id).querySelector("rect.stroke"), lbl = g(svg, id).querySelector("text.lbl"), sub = g(svg, id).querySelector("text.sub");
    const rows = Math.max(1, lbl.querySelectorAll("tspan").length), bottom = Number(rect.getAttribute("y")) + Number(rect.getAttribute("height"));
    assert.ok(Number(sub.getAttribute("y")) <= bottom - 8, `${id}: Unterzeile im Kasten`);
    assert.ok(Number(sub.getAttribute("y")) >= Number(lbl.getAttribute("y")) + (rows - 1) * 24 + 18, `${id}: nicht auf der Beschriftung`);
  }
  assert.equal(g(svg, "two").querySelector(".icon"), null); assert.equal(g(svg, "one").querySelector(".icon"), null);
  assert.ok(g(svg, "keep").querySelector(".icon"), "einzeilig mit Zustand: das Symbol bleibt");
  const bar = g(svg, "one").querySelector("rect.countbar");
  assert.ok(Number(g(svg, "one").querySelector("text.sub").getAttribute("y")) <= Number(bar.getAttribute("y")) - 5);
});
test("flow überspringt auch verblasste Pfeile; swap blendet Neues mit eigener Klasse ein", () => {
  const svg = board();
  playAnim(svg, { type: "swap", hide: ["p1"], show: ["c"] });
  assert.ok(g(svg, "c").classList.contains("swap-in")); assert.equal(g(svg, "c").classList.contains("draw"), false);
  playAnim(svg, { type: "flow", along: ["p1", "p2"] });
  assert.equal(svg.querySelectorAll(".packet").length, 1);
});
test("settle(): was nach einem Verblassen in einer späteren Zeile wieder erscheint, steht da", () => {
  const raw = sampleLesson();
  raw.steps = [{ title: "A", scene, lines: [{ text: "Eins.", reveal: ["a", "b", "c", "p1", "p2"], anim: { type: "swap", hide: ["b"], show: [] } }, { text: "Zwei.", reveal: ["b"] }] }];
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); renderScene(svg, sceneOf(lesson, 0)); revealAll(svg);
  settle(svg, lesson, 0);
  assert.equal(g(svg, "b").classList.contains("gone"), false);
});

// ---------- Nachprüfung ----------
test("ein zweiter Zoom im selben Schritt wandert zum neuen Element, auch wenn die gezoomte Tafel breiter misst als ihr Rahmen", () => {
  const svg = board();
  playAnim(svg, { type: "zoom", el: "a" }); const first = svg.style.getPropertyValue("--zx");
  Object.defineProperty(svg.parentElement, "scrollWidth", { value: 1800, configurable: true }); Object.defineProperty(svg.parentElement, "clientWidth", { value: 960, configurable: true });
  playAnim(svg, { type: "zoom", el: "c" });
  assert.notEqual(svg.style.getPropertyValue("--zx"), first);
});
test("geerbte Tafel: was im Schritt davor nach einem Verblassen wieder erschien, steht auch im nächsten Schritt", () => {
  const raw = sampleLesson();
  raw.steps = [
    { title: "A", scene, lines: [{ text: "Eins.", reveal: ["a", "b", "c", "p1", "p2"], anim: { type: "swap", hide: ["b"], show: [] } }, { text: "Zwei.", reveal: ["b"] }] },
    { title: "B", builds: true, scene: { elements: [{ type: "box", id: "d", col: 0, row: 3, label: "Neu" }] }, lines: [{ text: "Drei.", reveal: ["d"] }] }];
  const { lesson } = validateLesson(raw);
  const win = makeDom(); const svg = makeSvg(win); renderScene(svg, sceneOf(lesson, 1)); revealAll(svg);
  settle(svg, lesson, 1);
  assert.equal(g(svg, "b").classList.contains("gone"), false);
});
test("ein hoher Kasten behält sein Symbol auch mit Balken", () => {
  const svg = boardOf([{ type: "box", id: "t", col: 0, row: 0, rowSpan: 2, label: "Host", icon: "server" }]);
  playAnim(svg, { type: "count", el: "t", to: 3, max: 5 });
  assert.ok(g(svg, "t").querySelector(".icon"));
});

// ---------- letzte offene Punkte ----------
test("Zustand und Zähler am selben Kasten teilen sich die Unterzeile, wenn beides Platz hat; sonst gilt das Neuere", () => {
  const svg = boardOf([{ type: "box", id: "w", col: 0, row: 1, colSpan: 2, label: "Host" }, { type: "box", id: "n", col: 3, row: 1, label: "Host" }]);
  playAnim(svg, { type: "count", el: "w", to: 18, max: 20, unit: "Sitzungen" }); playAnim(svg, { type: "state", el: "w", sub: "voll" });
  assert.equal(g(svg, "w").querySelector("text.sub").textContent, "18 Sitzungen · voll");
  playAnim(svg, { type: "count", el: "w", to: 20, max: 20, unit: "Sitzungen" });
  assert.equal(g(svg, "w").querySelector("text.sub").textContent, "20 Sitzungen · voll", "ein neuer Wert ersetzt den alten");
  playAnim(svg, { type: "count", el: "n", to: 18, max: 20, unit: "Sitzungen" }); playAnim(svg, { type: "state", el: "n", sub: "ausgelastet" });
  assert.equal(g(svg, "n").querySelector("text.sub").textContent, "ausgelastet");
});
test("die Unterzeile wird nach ihrer gemessenen Breite gekürzt, wenn der Browser sie messen kann", () => {
  const win = makeDom(); const svg = makeSvg(win);
  win.SVGElement.prototype.getComputedTextLength = function () { return this.textContent.length * 14; };
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 1, label: "Host" }] }); revealAll(svg);
  playAnim(svg, { type: "state", el: "a", sub: "WWWWWWWWWWWW" });
  const sub = g(svg, "a").querySelector("text.sub");
  assert.ok(sub.textContent.length * 14 <= 136 - 12 && sub.textContent.endsWith("…"), sub.textContent);
});
test("gemessen zu breit: statt beides abzuschneiden gilt das Neuere; ein Browser, der nicht messen kann, stört nicht", () => {
  const win = makeDom(); const svg = makeSvg(win);
  win.SVGElement.prototype.getComputedTextLength = function () { return this.textContent.length * 20; };
  renderScene(svg, { elements: [{ type: "box", id: "w", col: 0, row: 1, colSpan: 2, label: "Host" }] }); revealAll(svg);
  playAnim(svg, { type: "count", el: "w", to: 18, max: 20, unit: "Sitzungen" }); playAnim(svg, { type: "state", el: "w", sub: "voll" });
  assert.equal(g(svg, "w").querySelector("text.sub").textContent, "voll");
  win.SVGElement.prototype.getComputedTextLength = function () { throw new Error("nicht gezeichnet"); };
  assert.doesNotThrow(() => playAnim(svg, { type: "state", el: "w", sub: "offen" }));
});
test("ein zweiter Zustandswechsel am selben Kasten pulsiert nochmals", () => {
  const svg = board();
  playAnim(svg, { type: "state", el: "b", sub: "offen" });
  assert.ok(g(svg, "b").classList.contains("state-pulse"));
  playAnim(svg, { type: "state", el: "b", sub: "zu" });
  assert.ok(g(svg, "b").classList.contains("state-pulse-b")); assert.equal(g(svg, "b").classList.contains("state-pulse"), false);
});
test("swap still angewendet: das Verschwundene ist sofort weg, ohne Ausblenden (Prüfung Animationen)", () => {
  const quiet = board(); playAnim(quiet, { type: "swap", hide: ["b"] }, { quiet: true });
  assert.ok(g(quiet, "b").classList.contains("gone") && g(quiet, "b").classList.contains("now"));
  const live = board(); playAnim(live, { type: "swap", hide: ["b"] });
  assert.ok(g(live, "b").classList.contains("gone") && !g(live, "b").classList.contains("now"));
});
test("Unterzeile aus einer Animation trägt den Halo wie alle Texte der Tafel (Prüfer, Rahmen Teil 2)", () => {
  const svg = board();
  playAnim(svg, { type: "state", el: "a", sub: "angemeldet" }, { quiet: true });
  const sub = g(svg, "a").querySelector("text.sub");
  assert.ok(sub && sub.classList.contains("halo"));
});

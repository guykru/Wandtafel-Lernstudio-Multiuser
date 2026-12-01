import test from "node:test";
import assert from "node:assert/strict";
import { layoutScene, renderScene, reveal, revealAll, highlight, BOARD, pointAt, playFlow } from "../src/scene.js";
import { makeDom, makeSvg } from "./dom.js";

const scene = () => ({ elements: [
  { type: "box", id: "a", col: 0, row: 0, colSpan: 1, rowSpan: 1, label: "Benutzer" },
  { type: "box", id: "b", col: 5, row: 0, colSpan: 1, rowSpan: 1, label: "Host Pool", sub: "≈ Delivery Group", accent: true },
  { type: "label", id: "t", col: 2, row: 3, colSpan: 2, rowSpan: 1, text: "Notiz" },
  { type: "arrow", id: "ab", from: "a", to: "b", label: "verbindet" },
] });

test("Layout: Box in col 0,row 0 liegt links oben, col 5 endet vor 960", () => {
  const l = layoutScene(scene());
  const a = l.boxes.find((b) => b.id === "a"), b = l.boxes.find((x) => x.id === "b");
  assert.equal(BOARD.w, 960); assert.equal(BOARD.h, 520);
  assert.ok(a.x >= 0 && a.x < 40 && a.y >= 0 && a.y < 40);
  assert.ok(b.x + b.w <= 960);
  assert.ok(a.w > 100);
});
test("Pfeil verbindet zwei Kästen von Rand zu Rand", () => {
  const l = layoutScene(scene());
  const a = l.boxes.find((b) => b.id === "a"), b = l.boxes.find((x) => x.id === "b");
  const ar = l.arrows[0];
  assert.ok(Math.abs(ar.x1 - (a.x + a.w)) < 1, "startet am rechten Rand von a");
  assert.ok(Math.abs(ar.x2 - b.x) < 1, "endet am linken Rand von b");
  assert.equal(ar.label, "verbindet");
});
test("senkrechter Pfeil nutzt Ober-/Unterkante", () => {
  const l = layoutScene({ elements: [
    { type: "box", id: "o", col: 1, row: 0, colSpan: 1, rowSpan: 1, label: "o" },
    { type: "box", id: "u", col: 1, row: 2, colSpan: 1, rowSpan: 1, label: "u" },
    { type: "arrow", id: "ou", from: "o", to: "u" } ] });
  const o = l.boxes.find((b) => b.id === "o"), u = l.boxes.find((b) => b.id === "u");
  assert.ok(Math.abs(l.arrows[0].y1 - (o.y + o.h)) < 1);
  assert.ok(Math.abs(l.arrows[0].y2 - u.y) < 1);
});
test("Text wird wörtlich gesetzt", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, colSpan: 3, rowSpan: 1, label: "<script>x</script> & Co" }] });
  assert.equal(svg.querySelector("script"), null);
  assert.equal(svg.querySelector('[data-el="a"] text').textContent, "<script>x</script> & Co");
});
test("nach renderScene ist alles hidden; reveal(['a']) zeigt nur a", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene());
  assert.equal(svg.querySelectorAll("[data-el]").length, 4);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 4);
  reveal(svg, ["a"]);
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("hidden"), false);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 3);
  revealAll(svg);
  assert.equal(svg.querySelectorAll("[data-el].hidden").length, 0);
});
test("renderScene leert vorherigen Inhalt", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); renderScene(svg, { elements: [] });
  assert.equal(svg.querySelectorAll("[data-el]").length, 0);
});
test("highlight setzt Akzent und entfernt den vorherigen", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); revealAll(svg);
  highlight(svg, ["a"]); highlight(svg, ["b"]);
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("lit"), false);
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("lit"), true);
});
test("lange Beschriftung: höchstens 2 Zeilen, dann …", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, colSpan: 1, rowSpan: 1,
    label: "Ein sehr langer Titel der niemals in einen einzigen kleinen Kasten passen kann weil er zu lang ist" }] });
  const spans = svg.querySelectorAll('[data-el="a"] text.lbl tspan');
  assert.equal(spans.length, 2);
  assert.ok(spans[1].textContent.endsWith("…"));
});
test("leere oder fehlende Szene zeichnet nichts und wirft nicht", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [] }); renderScene(svg, null);
  reveal(svg, ["x"]); highlight(svg, ["x"]);
  assert.equal(svg.querySelectorAll("[data-el]").length, 0);
});
test("jedes Symbol aus der Liste hat eine Zeichnung", async () => {
  const { ICON_NAMES } = await import("../src/schema.js");
  const { ICONS } = await import("../src/icons.js");
  for (const name of ICON_NAMES) assert.ok(Array.isArray(ICONS[name]) && ICONS[name].length > 0, name);
  assert.deepEqual(Object.keys(ICONS).sort(), [...ICON_NAMES].sort());
});
test("Kasten mit Symbol zeichnet das Symbol über der Beschriftung", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, colSpan: 1, rowSpan: 1, label: "Server", icon: "server" }] });
  const g = svg.querySelector('[data-el="a"]');
  const ico = g.querySelector("g.icon");
  assert.ok(ico && ico.children.length >= 2);
  assert.equal(ico.getAttribute("data-icon"), "server");
  const iconY = Number(/translate\(([\d.]+) ([\d.]+)\)/.exec(ico.getAttribute("transform"))[2]);
  assert.ok(iconY < Number(g.querySelector("text.lbl").getAttribute("y")));
  assert.ok(g.classList.contains("hidden"));
});
test("freistehendes Symbol hat keinen Rahmen, die Beschriftung steht wörtlich darunter", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "icon", id: "u", col: 1, row: 1, colSpan: 1, rowSpan: 1, icon: "user", label: "<b>Benutzer</b>" },
    { type: "box", id: "b", col: 3, row: 1, colSpan: 1, rowSpan: 1, label: "B" }, { type: "arrow", id: "ub", from: "u", to: "b" }] });
  const g = svg.querySelector('[data-el="u"]');
  assert.equal(g.querySelector("rect"), null);
  assert.ok(g.querySelector("g.icon"));
  assert.equal(g.querySelector("text").textContent, "<b>Benutzer</b>");
  assert.ok(svg.querySelector('[data-el="ub"] line'));
});
test("Kasten ohne Symbol bleibt wie bisher", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, colSpan: 1, rowSpan: 1, label: "A" }] });
  assert.equal(svg.querySelector("g.icon"), null);
});
test("pointAt hebt genau ein Element hervor und bewegt den Zeiger dorthin; null räumt auf", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); revealAll(svg);
  pointAt(svg, "b");
  const ptr = svg.querySelector("g.pointer");
  assert.ok(ptr && !ptr.classList.contains("hidden"));
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("focus"), true);
  const b = layoutScene(scene()).boxes.find((x) => x.id === "b");
  const [, x, y] = /translate\(([\d.]+) ([\d.]+)\)/.exec(ptr.getAttribute("transform")).map(Number);
  assert.ok(x > b.x && x < b.x + b.w + 30 && y > b.y && y < b.y + b.h + 30, "Zeiger steht am Element");
  pointAt(svg, "a");
  assert.equal(svg.querySelector('[data-el="b"]').classList.contains("focus"), false);
  assert.equal(svg.querySelector('[data-el="a"]').classList.contains("focus"), true);
  pointAt(svg, null);
  assert.equal(svg.querySelectorAll(".focus").length, 0);
  assert.ok(svg.querySelector("g.pointer").classList.contains("hidden"));
});
test("pointAt auf einen Pfeil zeigt auf dessen Mitte; unbekannte id räumt auf", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); revealAll(svg);
  pointAt(svg, "ab");
  assert.equal(svg.querySelector('[data-el="ab"]').classList.contains("focus"), true);
  pointAt(svg, "gibtsnicht");
  assert.equal(svg.querySelectorAll(".focus").length, 0);
});
test("playFlow lässt einen Punkt die Stationen der Reihe nach besuchen", async () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); revealAll(svg);
  const visited = [];
  const wait = async () => { const st = svg.querySelector(".station"); visited.push(st ? st.getAttribute("data-el") : null); };
  const r = await playFlow(svg, ["a", "b", "a"], { wait });
  assert.equal(r, "done");
  assert.deepEqual(visited, ["a", "b", "a"]);
  assert.equal(svg.querySelector(".flowdot"), null, "der Punkt verschwindet am Ende");
  assert.equal(svg.querySelectorAll(".station").length, 0);
});
test("playFlow bricht ab, wenn ein neuer Ablauf startet oder die Szene neu gezeichnet wird", async () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); revealAll(svg);
  let release; const gate = () => new Promise((r) => { release = r; });
  const p = playFlow(svg, ["a", "b"], { wait: gate });
  await Promise.resolve();
  renderScene(svg, scene());
  release();
  assert.equal(await p, "stopped");
});

test("pointAt zeigt nicht auf ein Element, das noch nicht an der Tafel steht", () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, { elements: [{ type: "box", id: "a", col: 0, row: 0, colSpan: 1, rowSpan: 1, label: "A" }, { type: "box", id: "b", col: 2, row: 0, colSpan: 1, rowSpan: 1, label: "B" }] });
  reveal(svg, ["a"]);
  pointAt(svg, "b");
  const ptr = svg.querySelector("g.pointer");
  assert.ok(!ptr || ptr.classList.contains("hidden"));
  pointAt(svg, "a");
  assert.equal(svg.querySelector("g.pointer").classList.contains("hidden"), false);
});
test("playFlow: bei «Ruhiger Darstellung» kein Punkt und kein Wechsel der Stationen (Prüfung Animationen)", async () => {
  const win = makeDom(); const svg = makeSvg(win);
  renderScene(svg, scene()); revealAll(svg);
  win.document.documentElement.classList.add("calm");
  let waits = 0;
  const r = await playFlow(svg, ["a", "b"], { wait: async () => { waits++; } });
  assert.equal(r, "done");
  assert.equal(waits, 0);
  assert.equal(svg.querySelector(".flowdot"), null);
  assert.equal(svg.querySelectorAll(".station").length, 0);
});

// Unterzeile (30.11.2026): nicht mehr stillschweigend nach dem ersten Wort abschneiden.
test("Unterzeile: passt sie nicht auf eine Zeile, steht sie auf zwei Zeilen oder enger gesetzt – nie stumm abgeschnitten", () => {
  const w = makeDom(); const svg = makeSvg(w);
  renderScene(svg, { elements: [
    { type: "box", id: "a", col: 0, row: 0, label: "KB5005292", sub: "Update für Windows Server", icon: "cloud" },
    { type: "box", id: "b", col: 2, row: 0, label: "Host Pool", sub: "Gruppe von Session Hosts" },
    { type: "box", id: "c", col: 4, row: 0, label: "Zwei Zeilen lange Beschriftung", sub: "Eine sehr lange Unterzeile, die nirgends Platz hat", icon: "cloud" },
  ] });
  const sub = (id) => svg.querySelector(`[data-el="${id}"] text.sub`).textContent;
  assert.match(sub("a"), /Windows/);
  assert.match(sub("b"), /Hosts/);
  const lines = (id) => [...svg.querySelectorAll(`[data-el="${id}"] text.sub tspan`)].map((t) => t.textContent).join(" ");
  assert.match(sub("c"), /…$/, "passt auch kompakt nicht in den Kasten: mit Auslassungszeichen statt stumm"); void lines;
  assert.match(svg.querySelector('[data-el="c"] title').textContent, /Eine sehr lange Unterzeile, die nirgends Platz hat/, "ganz im Tooltip");
});

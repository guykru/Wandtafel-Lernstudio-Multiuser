import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { logoSvg, dockIcon, LOGO_SVG } from "../src/logo.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";

test("logoSvg: Holzrahmen, Tafel und das W in Kreide, als Zierde ohne Ansage", () => {
  const doc = makeDom().document;
  const svg = logoSvg(doc);
  assert.equal(svg.namespaceURI, "http://www.w3.org/2000/svg");
  assert.equal(svg.getAttribute("viewBox"), "0 0 256 256");
  assert.equal(svg.getAttribute("aria-hidden"), "true");
  assert.equal(svg.getAttribute("class"), "logo");
  assert.equal(svg.querySelectorAll("rect").length, 2);
  assert.equal(svg.querySelector("polyline").getAttribute("points"), "64,84 96,176 128,112 160,176 192,84");
});
test("die Kopfzeile zeigt das Logo vor dem Titel", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db: fakeDb() })[n] ?? null }, document: win.document, now: () => new Date("2026-11-29T11:00:00Z"), wait: noWait });
  const first = win.document.querySelector(".topbar").firstElementChild;
  assert.equal(first.getAttribute("class"), "logo");
  assert.equal(first.nextElementSibling.tagName, "H1");
});
test("index.html trägt das Logo als Seitensymbol (dieselbe Zeichnung)", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const m = html.match(/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,([^"]+)">/);
  assert.ok(m, "Seitensymbol fehlt");
  assert.equal(decodeURIComponent(m[1]), LOGO_SVG);
});
test("dockIcon: ohne Zeichenfläche (kein Canvas) kommt null statt eines Fehlers", () => {
  assert.equal(dockIcon(makeDom().document), null);
});
test("in der installierten App bekommt das Dock das Symbol, wenn das Fenster eine Zeichenfläche hat", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); const icons = [];
  const real = win.document.createElement.bind(win.document);
  win.document.createElement = (tag) => (tag === "canvas" ? { width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), toDataURL: () => "data:image/png;base64,AAAA" } : real(tag));
  await startApp({ claude: { use: async (n) => ({ db: fakeDb(), desktop: { app: { dock: { setIcon: async (u) => { icons.push(u); } } } } })[n] ?? null }, document: win.document, now: () => new Date(), wait: noWait });
  assert.deepEqual(icons, ["data:image/png;base64,AAAA"]);
});

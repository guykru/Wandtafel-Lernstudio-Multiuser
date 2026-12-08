import test from "node:test";
import assert from "node:assert/strict";
import { classifyInput, extractPdfText, nextRun, LARGE_TEXT } from "../src/sources.js";

test("Thema allein → quick", () => {
  assert.deepEqual(classifyInput({ topic: "AVD" }), { route: "quick" });
});
test("URL geht in die Warteschlange", () => {
  assert.deepEqual(classifyInput({ url: " https://learn.microsoft.com/azure/virtual-desktop/ " }),
    { route: "queue", queueType: "url", url: "https://learn.microsoft.com/azure/virtual-desktop/" });
});
test("http:// und 'foo' → bad_url", () => {
  assert.throws(() => classifyInput({ url: "http://example.com" }), { code: "bad_url" });
  assert.throws(() => classifyInput({ url: "foo" }), { code: "bad_url" });
  assert.throws(() => classifyInput({ url: "javascript:alert(1)" }), { code: "bad_url" });
});
test("Text mit 60001 Zeichen → queue/pdf; 60000 → quick", () => {
  assert.equal(LARGE_TEXT, 60000);
  assert.equal(classifyInput({ text: "x".repeat(60000) }).route, "quick");
  assert.deepEqual(classifyInput({ pdfText: "x".repeat(60001) }), { route: "queue", queueType: "pdf" });
});
test("nichts eingegeben → Fehler 'empty'", () => {
  assert.throws(() => classifyInput({ topic: "  " }), { code: "empty" });
});
test("nextRun: 21:59 Zürich → 22:00, 22:01 → 07:00 am Folgetag, 06:10 → 07:00", () => {
  assert.equal(nextRun(new Date("2026-11-28T20:59:00Z")).toISOString(), "2026-11-28T21:00:00.000Z");
  assert.equal(nextRun(new Date("2026-11-28T21:01:00Z")).toISOString(), "2026-11-29T06:00:00.000Z");
  assert.equal(nextRun(new Date("2026-11-28T05:10:00Z")).toISOString(), "2026-11-28T06:00:00.000Z");
  assert.equal(nextRun(new Date("2026-07-01T10:30:00Z")).toISOString(), "2026-07-01T11:00:00.000Z"); // Sommerzeit: 12:30 → 13:00
});
const fakePdfjs = (pages) => ({ getDocument: () => ({ promise: Promise.resolve({ numPages: pages.length,
  getPage: async (n) => ({ getTextContent: async () => ({ items: pages[n - 1].map((str) => ({ str })) }) }) }) }) });
const file = { arrayBuffer: async () => new ArrayBuffer(4) };
test("extractPdfText fügt Seiten zusammen", async () => {
  assert.equal(await extractPdfText(file, { pdfjs: fakePdfjs([["Hallo", "Welt"], ["Seite 2"]]) }), "Hallo Welt\n\nSeite 2");
});
test("gescanntes PDF ohne Text → Fehler no_text", async () => {
  await assert.rejects(extractPdfText(file, { pdfjs: fakePdfjs([[], [" "]]) }),
    { code: "no_text", message: "Dieses PDF enthält keinen lesbaren Text." });
});
test("kaputtes PDF → Fehler bad_pdf", async () => {
  await assert.rejects(extractPdfText(file, { pdfjs: { getDocument: () => ({ promise: Promise.reject(new Error("x")) }) } }), { code: "bad_pdf" });
});
test("nextRun stimmt auch in den Nächten der Zeitumstellung", () => {
  assert.equal(nextRun(new Date("2026-10-24T20:30:00Z")).toISOString(), "2026-10-25T06:00:00.000Z"); // 22:30 Sommerzeit → 07:00 Winterzeit
  assert.equal(nextRun(new Date("2026-03-28T21:30:00Z")).toISOString(), "2026-03-29T05:00:00.000Z"); // 22:30 Winterzeit → 07:00 Sommerzeit
});
test("die PDF-Bibliothek wird mit Prüfsumme geladen", async () => {
  let script = null;
  const doc = { createElement: () => (script = {}), head: { appendChild(s) { queueMicrotask(() => s.onerror()); } } };
  await assert.rejects(extractPdfText({ arrayBuffer: async () => new ArrayBuffer(1) }, { doc }));
  assert.match(script.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
  assert.equal(script.crossOrigin, "anonymous");
});
test("lässt sich die PDF-Bibliothek nicht laden, sagt die Meldung das – und nicht, das PDF sei unlesbar", async () => {
  let removed = 0;
  const doc = { createElement: () => ({ remove() { removed++; } }), head: { appendChild(s) { queueMicrotask(() => s.onerror()); } } };
  await assert.rejects(extractPdfText({ arrayBuffer: async () => new ArrayBuffer(1) }, { doc }), { code: "no_pdfjs" });
  assert.equal(removed, 1);
});

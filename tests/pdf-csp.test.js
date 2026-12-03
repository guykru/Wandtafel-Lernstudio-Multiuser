// PDF-Import unter der Content Security Policy der Artefakt-Seite (Guy, 3.12.2026: «Die PDF-Bibliothek konnte nicht geladen werden» bei jedem PDF).
// Die Seite erlaubt Skripte von cdnjs, aber fetch/XMLHttpRequest nur zur eigenen Herkunft (connect-src 'self' blob: data:),
// Worker aus eigenen Dateien oder blob:-Adressen. Der Worker von pdf.js darf also nicht von einem fremden Host geholt werden.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import * as S from "../src/sources.js";
const { loadPdfjsFor, extractPdfText } = S;
const { PDFJS_BASE, PDFJS_SRI, WORKER_SRI } = S; // seit 3.12.2026 exportiert (eigene Dateien in vendor/pdfjs/)

// Herkunft der App: die Datei src/sources.js selbst (unter Node file:, in der Artefakt-Seite die eigene Herkunft).
const SELF = new URL("../src/sources.js", import.meta.url);
const sameOrigin = (u) => u.protocol === SELF.protocol && u.host === SELF.host;
const sri = (buf) => "sha512-" + createHash("sha512").update(buf).digest("base64");

// fetch wie unter der CSP: fremde Hosts scheitern (TypeError wie im Browser); eigene Dateien kommen, mit Prüfung der Prüfsumme.
function cspFetch(log = []) {
  return async (url, opts = {}) => {
    const u = new URL(url, SELF);
    log.push(u.href);
    if (!sameOrigin(u)) throw new TypeError(`Refused to connect to '${u.href}' (connect-src 'self' blob: data:)`);
    const buf = await readFile(fileURLToPath(u));
    if (opts.integrity && opts.integrity !== sri(buf)) throw new TypeError("integrity mismatch");
    return { ok: true, blob: async () => new Blob([buf]) };
  };
}
const fakeURL = { createObjectURL: () => "blob:worker" };

test("CSP: der pdf.js-Worker kommt aus der eigenen Datei, nicht von einem fremden Host", async () => {
  const log = []; const lib = { GlobalWorkerOptions: {} };
  await loadPdfjsFor(lib, { fetch: cspFetch(log), URL: fakeURL });
  assert.equal(lib.GlobalWorkerOptions.workerSrc, "blob:worker", "als blob:-Adresse gesetzt (worker-src blob:)");
  assert.equal(log.length, 1);
  assert.ok(sameOrigin(new URL(log[0])), `eigene Herkunft: ${log[0]}`);
  assert.match(log[0], /\/vendor\/pdfjs\/pdf\.worker\.min\.js$/);
});
test("CSP: die Bibliothek pdf.min.js wird aus der eigenen Datei geladen, mit Prüfsumme", async () => {
  let script = null;
  const doc = { createElement: () => (script = {}), head: { appendChild(s) { queueMicrotask(() => s.onerror()); } } };
  await assert.rejects(extractPdfText({ arrayBuffer: async () => new ArrayBuffer(1) }, { doc }), { code: "no_pdfjs" });
  const u = new URL(script.src);
  assert.ok(sameOrigin(u), `eigene Herkunft: ${script.src}`);
  assert.equal(script.src, PDFJS_BASE + "pdf.min.js");
  assert.equal(script.integrity, PDFJS_SRI);
});
test("die eigenen Dateien sind pdfjs-dist@3.11.174: Prüfsummen stimmen mit den bisherigen überein", async () => {
  assert.equal(PDFJS_SRI, "sha512-q+4liFwdPC/bNdhUpZx6aXDx/h77yEQtn4I1slHydcbZK34nLaR3cAeYSJshoxIOq3mjEf7xJE8YWIUHMn+oCQ==");
  assert.equal(WORKER_SRI, "sha512-BbrZ76UNZq5BhH7LL7pn9A4TKQpQeNCHOo65/akfelcIBbcVvYWOFQKPXIrykE3qZxYjmDX573oa4Ywsc7rpTw==");
  assert.equal(sri(await readFile(fileURLToPath(new URL("pdf.min.js", PDFJS_BASE)))), PDFJS_SRI);
  assert.equal(sri(await readFile(fileURLToPath(new URL("pdf.worker.min.js", PDFJS_BASE)))), WORKER_SRI);
});
test("eine veränderte Worker-Datei läuft nie: die Prüfsumme wird beim Holen verlangt", async () => {
  const seen = []; const lib = { GlobalWorkerOptions: {} };
  await loadPdfjsFor(lib, { fetch: async (u, o) => { seen.push(o); throw new TypeError("integrity mismatch"); }, URL: fakeURL }).catch(() => {});
  assert.equal(seen[0]?.integrity, WORKER_SRI);
  assert.equal(lib.GlobalWorkerOptions.workerSrc, undefined, "nichts gesetzt");
});
test("sources.js nennt keinen fremden Host mehr", async () => {
  const code = (await readFile(fileURLToPath(SELF), "utf8")).replace(/\/\/.*$/gm, ""); // ohne Kommentare
  assert.doesNotMatch(code, /https?:\/\/(?!localhost)[a-z0-9.-]+\.[a-z]{2,}\/(?:ajax|npm|libs)/i);
  assert.doesNotMatch(code, /cdnjs|jsdelivr|unpkg/i);
});
test("Nachprüfung: die Meldung sagt, was hilft (eigene Dateien: neu laden, nicht «Verbindung prüfen»), auch auf Englisch", async () => {
  const doc = { createElement: () => ({}), head: { appendChild(s) { queueMicrotask(() => s.onerror()); } } };
  const e = await extractPdfText({ arrayBuffer: async () => new ArrayBuffer(1) }, { doc }).catch((x) => x);
  assert.equal(e.code, "no_pdfjs");
  assert.equal(e.message, "Die PDF-Bibliothek konnte nicht geladen werden. Lade die Seite neu und versuch es nochmals.");
  const { EN } = await import("../src/i18n-en.js");
  assert.equal(EN.get(e.message), "The PDF library could not be loaded. Reload the page and try again.");
});

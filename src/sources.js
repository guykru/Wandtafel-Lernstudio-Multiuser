import { publicHttps, BAD_URL } from "./schema.js";
// Eingang für Thema, Text, PDF und URL; Laufzeiten des geplanten Tasks.
export const LARGE_TEXT = 60000;
export const RUN_HOURS = [7, 10, 13, 16, 19, 22];
// pdf.js liegt als eigene Datei bei der App (vendor/pdfjs/, pdfjs-dist@3.11.174, unverändert). Die Artefakt-Seite erlaubt fetch nur zur
// eigenen Herkunft (CSP connect-src 'self'): Von cdnjs liess sich der Worker nicht holen, jedes PDF scheiterte (3.12.2026).
// Pfad relativ zu dieser Datei, nicht zur Seite: so stimmt er, wo immer die Seite liegt.
export const PDFJS_BASE = new URL("../vendor/pdfjs/", import.meta.url).href;
// SHA-512 der beiden Dateien aus pdfjs-dist@3.11.174. Bei einem Versionswechsel neu berechnen (tests/pdf-csp.test.js prüft sie gegen die Dateien).
export const WORKER_SRI = "sha512-BbrZ76UNZq5BhH7LL7pn9A4TKQpQeNCHOo65/akfelcIBbcVvYWOFQKPXIrykE3qZxYjmDX573oa4Ywsc7rpTw=="; // pdf.worker.min.js
export const PDFJS_SRI = "sha512-q+4liFwdPC/bNdhUpZx6aXDx/h77yEQtn4I1slHydcbZK34nLaR3cAeYSJshoxIOq3mjEf7xJE8YWIUHMn+oCQ=="; // pdf.min.js

export function classifyInput({ topic, text, url, pdfText } = {}) {
  // Nur eine Quelle auf einmal: sonst würde eine still verworfen.
  const filled = [String(url ?? "").trim(), String(text ?? "").trim(), String(pdfText ?? "").trim()].filter(Boolean).length;
  if (filled > 1) throw { code: "mixed_sources", message: "Nimm eine Quelle auf einmal: Website, Text oder PDF. Leere die anderen Felder." };
  // Eine Adresse allein im Themenfeld ist eine Website.
  const lone = String(topic ?? "").trim();
  // «www.example.com» ohne https:// ist ebenfalls eine Website (Prüfung 5.12. Nachmittag): mit https:// ergänzt, geprüft wie jede Adresse
  const u = String(url ?? "").trim() || (!filled && /^https?:\/\/\S+$/i.test(lone) ? lone : !filled && /^www\.[^\s.]+\.\S+$/i.test(lone) ? `https://${lone}` : "");
  if (u) {
    if (!/^https:\/\//i.test(u)) throw { code: "bad_url", message: "Die Adresse muss mit https:// beginnen." };
    if (!publicHttps(u)) throw { code: "bad_url", message: BAD_URL };
    return { route: "queue", queueType: "url", url: u };
  }
  const body = String(pdfText ?? text ?? "");
  if (body.length > LARGE_TEXT) return { route: "queue", queueType: "pdf" };
  if (!body.trim() && !String(topic ?? "").trim()) throw { code: "empty", message: "Gib zuerst ein Thema ein." };
  return { route: "quick" };
}

function zurichParts(date) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { h: get("hour"), m: get("minute"), s: get("second") };
}

// Nächster Lauf (07, 10, 13, 16, 19, 22 Uhr Europe/Zurich), strikt nach `now`.
export function nextRun(now = new Date()) {
  const { h, m, s } = zurichParts(now);
  const minutesNow = h * 60 + m + s / 60;
  const slot = RUN_HOURS.find((x) => x * 60 > minutesNow);
  const target = slot !== undefined ? slot * 60 : 24 * 60 + RUN_HOURS[0] * 60;
  const startOfMinute = now.getTime() - now.getSeconds() * 1000 - now.getMilliseconds();
  const guess = new Date(startOfMinute + (target - (h * 60 + m)) * 60000);
  // Liegt eine Zeitumstellung dazwischen, steht die Uhr in Zürich dann eine Stunde daneben: um diese Abweichung korrigieren.
  const got = zurichParts(guess), want = target % (24 * 60);
  let off = want - (got.h * 60 + got.m);
  if (off > 12 * 60) off -= 24 * 60; else if (off < -12 * 60) off += 24 * 60;
  return off ? new Date(guess.getTime() + off * 60000) : guess;
}

export function formatRun(date) {
  return new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}

// Den Worker selbst laden (eigene Datei, connect-src 'self'): fetch prüft die Prüfsumme, erst dann geht er als blob:-Adresse an pdf.js
// (worker-src blob:). Eine veränderte Datei läuft nie.
export async function workerBlobUrl({ fetch = globalThis.fetch, URL = globalThis.URL } = {}) {
  const r = await fetch(PDFJS_BASE + "pdf.worker.min.js", { integrity: WORKER_SRI, credentials: "same-origin" });
  if (!r?.ok) throw new Error("pdfjs-worker");
  return URL.createObjectURL(await r.blob());
}

// Setzt den geprüften Worker; scheitert das, gilt die Bibliothek als nicht geladen (ein späterer Versuch lädt den Worker neu).
export async function loadPdfjsFor(lib, env) {
  if (lib.GlobalWorkerOptions.workerSrc) return lib;
  try { lib.GlobalWorkerOptions.workerSrc = await workerBlobUrl(env); return lib; } catch { throw new Error("pdfjs"); }
}

function loadPdfjs(doc = globalThis.document) {
  if (globalThis.pdfjsLib) return loadPdfjsFor(globalThis.pdfjsLib);
  return new Promise((resolve, reject) => {
    const s = doc.createElement("script");
    s.src = PDFJS_BASE + "pdf.min.js";
    s.integrity = PDFJS_SRI; s.crossOrigin = "anonymous"; // Prüfsumme für pdf.min.js (eigene Datei): eine veränderte Datei wird nicht ausgeführt
    s.onload = async () => {
      const lib = globalThis.pdfjsLib;
      if (!lib) return reject(new Error("pdfjs"));
      loadPdfjsFor(lib).then(resolve, reject);
    };
    s.onerror = () => { s.remove?.(); reject(new Error("pdfjs")); };
    doc.head.appendChild(s);
  });
}

// Obergrenzen für ein PDF (Sicherheit, Prüfung 7): geprüft, bevor die Datei ganz gelesen bzw. Seite um Seite ausgewertet wird
export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_PDF_PAGES = 500;
export const MAX_PDF_CHARS = 2000000; // weit über der Grenze für eine Unterlage (MAX_SOURCE_CHARS): die genaue Meldung dazu kommt danach wie bisher
export async function extractPdfText(file, { pdfjs, doc } = {}) {
  if (Number(file?.size) > MAX_PDF_BYTES) throw { code: "too_big", message: "Das PDF ist zu gross (mehr als 50 MB). Teile es auf und lies die Teile einzeln ein." };
  let text;
  try {
    const lib = pdfjs ?? (await loadPdfjs(doc));
    // getDocument erst nach loadPdfjsFor: ohne gesetztes workerSrc holte pdf.js den Worker selbst (ohne Prüfsumme).
    const pdf = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
    if (pdf.numPages > MAX_PDF_PAGES) { pdf.destroy?.(); throw { code: "too_many_pages", message: "Das PDF hat zu viele Seiten (mehr als 500). Teile es auf und lies die Teile einzeln ein." }; }
    // Die Textmenge zählt schon beim Lesen (Sicherheitsprüfung 12.2026): ein kleines PDF mit stark gepackten Seiten füllte sonst den Speicher.
    const pages = []; let total = 0;
    try {
      for (let n = 1; n <= pdf.numPages; n++) {
        const page = await pdf.getPage(n), content = await page.getTextContent();
        let s = "";
        for (const i of content.items) { if (typeof i?.str !== "string") continue; s += i.str + " "; if (total + s.length > MAX_PDF_CHARS) throw { code: "too_long" }; }
        page.cleanup?.();
        s = s.replace(/\s+/g, " ").trim(); total += s.length;
        pages.push(s);
      }
    } finally { try { await pdf.destroy?.(); } catch { /* schon weg */ } }
    text = pages.filter(Boolean).join("\n\n");
  } catch (e) {
    if (e?.code === "too_many_pages") throw e;
    if (e?.code === "too_long") throw { code: "too_long", message: "Das PDF enthält zu viel Text. Teile es auf und lies die Teile einzeln ein." };
    if (e?.message === "pdfjs") throw { code: "no_pdfjs", message: "Die PDF-Bibliothek konnte nicht geladen werden. Lade die Seite neu und versuch es nochmals." };
    throw { code: "bad_pdf", message: "Dieses PDF konnte nicht gelesen werden." };
  }
  if (!text.trim()) throw { code: "no_text", message: "Dieses PDF enthält keinen lesbaren Text." };
  return text;
}

// Obergrenze für Text aus einem PDF: rund 120 Seiten (12 Textteile zu 20'000 Zeichen): mehr liest der Task nicht in einem Lauf (Prüfung 10). Mehr ergäbe Hunderte Einträge in der Warteschlange.
export const MAX_SOURCE_CHARS = 240000;
export const tooLong = (text) => typeof text === "string" && text.length > MAX_SOURCE_CHARS;

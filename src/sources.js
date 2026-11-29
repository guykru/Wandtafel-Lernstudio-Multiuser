// Eingang für Thema, Text, PDF und URL; Laufzeiten des geplanten Tasks.
export const LARGE_TEXT = 60000;
export const RUN_HOURS = [7, 10, 13, 16, 19, 22];
const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";

export function classifyInput({ topic, text, url, pdfText } = {}) {
  const u = String(url ?? "").trim();
  if (u) {
    let ok = false;
    try { ok = new URL(u).protocol === "https:"; } catch { ok = false; }
    if (!ok) throw { code: "bad_url", message: "Die Adresse muss mit https:// beginnen." };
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
  return new Date(startOfMinute + (target - (h * 60 + m)) * 60000);
}

export function formatRun(date) {
  return new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}

function loadPdfjs(doc = globalThis.document) {
  if (globalThis.pdfjsLib) return Promise.resolve(globalThis.pdfjsLib);
  return new Promise((resolve, reject) => {
    const s = doc.createElement("script");
    s.src = PDFJS + "pdf.min.js";
    s.onload = () => {
      const lib = globalThis.pdfjsLib;
      if (!lib) return reject(new Error("pdfjs"));
      lib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
      resolve(lib);
    };
    s.onerror = () => reject(new Error("pdfjs"));
    doc.head.appendChild(s);
  });
}

export async function extractPdfText(file, { pdfjs } = {}) {
  let text;
  try {
    const lib = pdfjs ?? (await loadPdfjs());
    const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const content = await (await pdf.getPage(n)).getTextContent();
      pages.push(content.items.map((i) => i.str).join(" ").replace(/\s+/g, " ").trim());
    }
    text = pages.filter(Boolean).join("\n\n");
  } catch {
    throw { code: "bad_pdf", message: "Dieses PDF konnte nicht gelesen werden." };
  }
  if (!text.trim()) throw { code: "no_text", message: "Dieses PDF enthält keinen lesbaren Text." };
  return text;
}

// Obergrenze für Text aus einem PDF: rund 300 Seiten. Mehr ergäbe Hunderte Einträge in der Warteschlange.
export const MAX_SOURCE_CHARS = 600000;
export const tooLong = (text) => typeof text === "string" && text.length > MAX_SOURCE_CHARS;

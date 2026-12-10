// «Gefühl gegen Wirklichkeit» (Lernideen Paket 1, Idee 5, Modus «Lernen»): Vor einem Selbsttest sagst du, wie sicher du bist (0 bis 100 %),
// danach zeigt ein Bild Gefühl und Ergebnis nebeneinander. Über Wochen sieht man, ob man sich eher über- oder unterschätzt.
// Beleg: Dunlosky & Rawson 2012, Learning and Instruction 22(4) (Überschätzung beim Lernen); Bjork, Dunlosky & Kornell 2013, Annual Review of Psychology 64 (Selbstregulation).
// Neutrale Sprache, keine Note, nur für die Person selbst sichtbar (liegt mit der Lektion in der Datenbank der App und in der Sicherung). Überspringbar.
import { addFeel } from "./extras.js";

const SVG_NS = "http://www.w3.org/2000/svg";
export const MIN_FEEL = 3, SHOWN_FEEL = 8, GAP = 10; // ab 3 Einträgen ein Bild; die letzten 8; ab 10 Prozentpunkten Abstand ein Hinweis

// Alle Einträge aller Lektionen, älteste zuerst: [{ at, guess, result, lessonId }]
export function feelSeries(extras) {
  const out = [];
  for (const [lessonId, x] of Object.entries(extras ?? {})) for (const f of x?.feel ?? []) out.push({ at: f.at, guess: f.guess, result: Math.round((f.hits / f.total) * 100), lessonId });
  return out.sort((a, b) => a.at.localeCompare(b.at));
}
// Satz zum Vergleich (die letzten drei Einträge). Ohne Wertung: «lag über», nicht «falsch geschätzt».
export function feelSentence(series) {
  if (series.length < MIN_FEEL) return `Noch zu wenige Selbsttests für einen Vergleich: ab ${MIN_FEEL} siehst du hier deine Linien.`;
  const last = series.slice(-3), gap = Math.round(last.reduce((n, f) => n + (f.guess - f.result), 0) / last.length);
  if (gap >= GAP) return `In den letzten ${last.length} Selbsttests lag dein Gefühl im Schnitt ${gap} Prozentpunkte über dem Ergebnis. Etwas mehr Zeit für das Schwächere könnte sich lohnen.`;
  if (gap <= -GAP) return `In den letzten ${last.length} Selbsttests lag dein Gefühl im Schnitt ${-gap} Prozentpunkte unter dem Ergebnis. Du kannst mehr, als du dir zutraust.`;
  return `In den letzten ${last.length} Selbsttests lagen Gefühl und Ergebnis nah beieinander.`;
}
// Satz direkt nach einem Test
export function feelAfter(guess, hits, total) {
  const result = Math.round((hits / total) * 100), d = guess - result;
  const rel = d >= GAP ? "unter" : d <= -GAP ? "über" : null; // Ergebnis relativ zum Gefühl: war das Gefühl höher, liegt das Ergebnis darunter
  return `Du hattest ${guess} % erwartet, das Ergebnis ist ${result} %${rel ? ` (${Math.abs(d)} Prozentpunkte ${rel} deinem Gefühl)` : ": nah an deinem Gefühl"}.`;
}

// Vor dem Test: Regler in Zehnerschritten (Tastatur und Zeigegerät), «Los» und «Überspringen». onPick(guess | null).
export function askFeel(ctx, body, onPick, { focus = true } = {}) {
  const { h } = ctx;
  const out = h("output", { class: "feel-out", "aria-live": "off", text: "50 %" });
  const range = h("input", { type: "range", id: "feel-range", min: "0", max: "100", step: "10", value: "50", "data-act": "feel-range", "aria-valuetext": "50 Prozent" });
  range.addEventListener("input", () => { out.textContent = `${range.value} %`; range.setAttribute("aria-valuetext", `${range.value} Prozent`); });
  const go = h("button", { type: "button", class: "primary", "data-act": "feel-go", text: "Test starten", onclick: () => onPick(Number(range.value)) });
  const skip = h("button", { type: "button", "data-act": "feel-skip", text: "Überspringen", onclick: () => onPick(null) });
  const head = h("h4", { class: "hand", tabindex: "-1", text: "Wie sicher bist du?" });
  body.replaceChildren(head, h("p", { class: "meta", text: "Vor dem Test: Wie viel davon wirst du wissen? Nur für dich sichtbar, keine Note." }),
    h("label", { for: "feel-range", class: "feel-label", text: "Meine Sicherheit:" }), out, range, h("div", { class: "controls" }, go, skip));
  if (focus) range.focus?.(); // nicht beim Moduswechsel mitten im Test: der Fokus bliebe sonst nicht beim Knopf, den man drückte
}

// Ergebnis speichern (nur eine ganze Zahl 0 bis 100; Fehler stören den Test nicht)
export function keepFeel(ctx, lessonId, guess, r) {
  if (!Number.isInteger(guess) || !r?.total) return Promise.resolve();
  return Promise.resolve(ctx.changeExtras?.(lessonId, (x) => addFeel(x, { guess, hits: r.hits, total: r.total }, ctx.now?.() ?? new Date()))).catch(() => {});
}

// Bild: Gefühl (gepunktet) und Ergebnis (durchgezogen) über die letzten Selbsttests, dazu der Satz; als Liste lesbar (aria-label und Tabelle für Vorleseprogramme).
export function renderFeel(doc, box, series) {
  const mk = (tag, attrs = {}, text) => { const n = doc.createElementNS(tag === "svg" || SVG_TAGS.has(tag) ? SVG_NS : "http://www.w3.org/1999/xhtml", tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); if (text !== undefined) n.textContent = text; return n; };
  const shown = series.slice(-SHOWN_FEEL);
  box.replaceChildren(mk("h3", { class: "hand" }, "Gefühl und Ergebnis"), mk("p", { class: "meta" }, feelSentence(series)));
  if (shown.length < MIN_FEEL) return;
  const W = 600, H = 180, L = 40, R = 14, T = 16, B = 22, x = (i) => L + (shown.length === 1 ? 0 : (i * (W - L - R)) / (shown.length - 1)), y = (v) => T + ((100 - v) * (H - T - B)) / 100;
  const line = (key) => shown.map((f, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(f[key]).toFixed(1)}`).join(" ");
  const svg = mk("svg", { viewBox: `0 0 ${W} ${H}`, class: "feel-chart", role: "img", "aria-label": `Gefühl: ${shown.map((f) => f.guess).join(", ")} Prozent. Ergebnis: ${shown.map((f) => f.result).join(", ")} Prozent.` });
  for (const v of [0, 50, 100]) { svg.append(mk("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: "feel-grid" }), mk("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", class: "feel-tick" }, `${v}`)); }
  svg.append(mk("path", { d: `${line("guess")} ${shown.slice().reverse().map((f, i) => `L${x(shown.length - 1 - i).toFixed(1)} ${y(f.result).toFixed(1)}`).join(" ")}Z`, class: "feel-gap" }),
    mk("path", { d: line("guess"), class: "feel-guess" }), mk("path", { d: line("result"), class: "feel-result" }));
  const legend = mk("p", { class: "meta feel-legend" }, "Gepunktet: dein Gefühl. Durchgezogen: das Ergebnis. Der Abstand dazwischen ist die Lücke.");
  box.append(svg, legend);
}
const SVG_TAGS = new Set(["path", "line", "text", "g", "rect", "circle"]);

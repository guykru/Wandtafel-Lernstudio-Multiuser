// «Selber legen» im Kindermodus (25.12.2026): eine Reihenfolge aus der Lektion, z. B. Ei, Raupe, Puppe, Schmetterling.
// Die KI schreibt sie zusammen mit dem Quiz (kids-make.js); gespeichert in «extras». Hier nur Prüfen, ohne Oberfläche.
import { cleanShown } from "./claims.js";

const list = (v) => (Array.isArray(v) ? v : []);
const flat = (v) => ` ${String(v ?? "").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
export const MIN_ITEMS = 3, MAX_ITEMS = 5;

export function cleanOrder(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.items)) return null;
  const q = cleanShown(raw.q, 200), items = raw.items.map((t) => cleanShown(t)); // ohne unsichtbare Zeichen (26.12.2026, A-4)
  if (!q || items.length < MIN_ITEMS || items.length > MAX_ITEMS || items.some((t) => !t || t.length > 60)) return null;
  const words = items.map(flat); // verschieden, und keines steckt im anderen («Raupe» und «kleine Raupe» wären nicht zu unterscheiden)
  if (words.some((a, i) => !a.trim() || words.some((b, k) => i !== k && b.includes(a)))) return null;
  return { q, items, why: cleanShown(raw.why, 300) };
}

// Steht jedes Stück in der Lektion? Wörtlich, oder (bei mehreren Wörtern) alle längeren Wörter im selben Schritt. Erfundenes legt niemand.
// Eine kaputte Lektion aus der Datenbank (Text statt Liste) verliert nur ihre Reihenfolge, nicht die Startseite (Prüfung PR 311, A-1).
export function orderFits(lesson, order) {
  const steps = list(lesson?.steps).map((s) => flat([s?.title, ...list(s?.lines).map((l) => l?.text ?? l),
    ...list(s?.scene?.elements).flatMap((e) => [e?.label, e?.sub])].filter((t) => typeof t === "string").join(" · ")));
  return !!order && order.items.every((t) => {
    if (steps.some((text) => text.includes(flat(t)))) return true;
    const long = flat(t).trim().split(" ").filter((w) => w.length >= 4);
    return long.length > 0 && steps.some((text) => long.every((w) => text.includes(` ${w} `)));
  });
}

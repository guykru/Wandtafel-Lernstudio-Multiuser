// Lernpfade und Rückverweise, abgeleitet aus den Verbindungen der Landkarte.
import { normalizeTitle } from "./schema.js";

const complete = (l, progress) => { const n = Array.isArray(l.steps) ? l.steps.length : 0; return n > 0 && new Set((progress?.[l.id]?.seen ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < n)).size >= n; };

// Jede Lektion ohne Eltern, die Unterlektionen hat, ist der Anfang eines Pfads. Reihenfolge: zuerst die Lektion, dann ihre Unterlektionen in die Tiefe.
export function buildPaths(lessons, edges, progress = {}) {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const kids = new Map(), hasParent = new Set();
  // Verbindungen in der Reihenfolge, in der sie kommen; eine Rückverbindung zu einem Vorfahren zählt nicht als Elternteil.
  const reach = (from, to, seen = new Set()) => { if (from === to) return true; if (seen.has(from)) return false; seen.add(from); return (kids.get(from) ?? []).some((k) => reach(k, to, seen)); };
  for (const e of edges) {
    if (!byId.has(e.from) || !byId.has(e.to) || e.from === e.to) continue;
    if (reach(e.to, e.from)) continue; // würde einen Kreis schliessen
    kids.set(e.from, [...(kids.get(e.from) ?? []), e.to]); hasParent.add(e.to);
  }
  const paths = [];
  for (const root of lessons) {
    if (hasParent.has(root.id) || !(kids.get(root.id) ?? []).length) continue;
    const order = [], seen = new Set();
    const walk = (id) => { if (seen.has(id)) return; seen.add(id); order.push(byId.get(id)); for (const k of kids.get(id) ?? []) walk(k); };
    walk(root.id);
    const done = order.filter((l) => complete(l, progress)).length;
    paths.push({ id: root.id, title: String(root.title ?? ""), lessons: order, done, next: order.find((l) => !complete(l, progress)) ?? null });
  }
  return paths;
}

const list = (v) => (Array.isArray(v) ? v : []);
// Lektionen, die auf die Lektion mit dieser ID verweisen: über eine Verbindung, einen Begriff oder einen Tipp.
export function backlinks(lessons, edges, id) {
  const me = lessons.find((l) => l.id === id);
  if (!me) return [];
  const keys = new Set([normalizeTitle(me.title), normalizeTitle(me.topic ?? "")].filter(Boolean));
  const linked = new Set(edges.filter((e) => e.to === id).map((e) => e.from));
  return lessons.filter((l) => l.id !== id && (linked.has(l.id)
    || list(l.terms).some((t) => keys.has(normalizeTitle(t?.term ?? "")))
    || list(l.next).some((t) => keys.has(normalizeTitle(t?.topic ?? "")))));
}

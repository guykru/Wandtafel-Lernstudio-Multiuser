// Lerntest 1.12.2026: Ein Kasten soll in dem Satz erscheinen, der ihn beim Namen nennt – sonst erscheint er am Satzanfang,
// mehrere auf einmal oder einen Satz zu früh oder zu spät. Nennt der eigene Satz ein Element nicht, aber ein anderer Satz desselben
// Schritts, wandert es dorthin. Pfeile, Notizen und Elemente, die Fokus oder Animation des eigenen Satzes brauchen, bleiben.
import { namesIn, aliasMap } from "./name-match.js";

const named = (e) => (e?.type === "box" || e?.type === "icon") && String(e.label ?? "").trim() !== "";
// ids, die der Satz für Fokus oder Animation braucht
function needs(line, elements) {
  const out = new Set();
  if (line.focus) out.add(line.focus);
  const a = line.anim;
  if (a?.el) out.add(a.el);
  for (const id of a?.hide ?? []) out.add(id);
  for (const id of a?.show ?? []) out.add(id);
  for (const id of a?.along ?? []) { const arrow = elements.find((e) => e.id === id); if (arrow) { out.add(arrow.from); out.add(arrow.to); } }
  return out;
}

export function alignReveals(lines, elements) {
  const byId = new Map((elements ?? []).map((e) => [e.id, e]));
  const names = aliasMap(elements), said = lines.map((l) => namesIn(l.text, elements, undefined, names)); // strenge Erkennung: unterscheidende Namensteile, Beugungen
  const says = (i, e) => said[i].has(e.id);
  const out = lines.map((l) => ({ ...l, reveal: [...(l.reveal ?? [])] }));
  lines.forEach((l, i) => {
    const keep = needs(l, elements);
    for (const id of l.reveal ?? []) {
      const e = byId.get(id);
      if (!named(e) || keep.has(id) || says(i, e)) continue;
      const j = lines.findIndex((_, k) => k !== i && says(k, e));
      if (j < 0 || lines.some((x, k) => k > i && k < j && needs(x, elements).has(id))) continue; // später erst, wenn kein Satz dazwischen es braucht
      out[i].reveal = out[i].reveal.filter((x) => x !== id);
      if (!out[j].reveal.includes(id)) out[j].reveal.push(id);
    }
  });
  // Ein Pfeil erscheint erst, wenn Anfang und Ziel stehen: wandert ein Ende in einen späteren Satz, wandert der Pfeil mit.
  const where = new Map();
  out.forEach((l, k) => { for (const id of l.reveal) where.set(id, k); });
  out.forEach((l, k) => {
    for (const id of [...l.reveal]) {
      const e = byId.get(id);
      if (e?.type !== "arrow") continue;
      const last = Math.max(k, where.get(e.from) ?? -1, where.get(e.to) ?? -1);
      if (last > k) { l.reveal = l.reveal.filter((x) => x !== id); out[last].reveal.push(id); where.set(id, last); }
    }
  });
  return out;
}

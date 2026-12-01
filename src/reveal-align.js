// Lerntest 1.12.2026: Ein Kasten soll in dem Satz erscheinen, der ihn beim Namen nennt – sonst erscheint er am Satzanfang,
// mehrere auf einmal oder einen Satz zu früh oder zu spät. Nennt der eigene Satz ein Element nicht, aber ein anderer Satz desselben
// Schritts, wandert es dorthin. Pfeile, Notizen und Elemente, die Fokus oder Animation des eigenen Satzes brauchen, bleiben.
import { wordsOf, findWord } from "./word-sync.js";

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
  const words = lines.map((l) => wordsOf(l.text));
  const says = (i, e) => !!findWord(e.label, words[i]);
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
  return out;
}

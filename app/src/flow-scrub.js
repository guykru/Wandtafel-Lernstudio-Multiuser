// Zeitregler (Ideen-Paket 3, Idee 3): den Ablauf eines Schritts selbst vor- und zurückziehen. Rastet an den Stationen ein,
// ohne Bewegung (auch in der ruhigen Darstellung nutzbar). Ergänzt «Ablauf abspielen».
// Seit 7.12.2026 (Rückmeldung Guy) ohne eigenen Regler: der Satzregler der Player-Leiste läuft nach den Sätzen durch die Stationen (lesson-view.js).
import { sceneOf } from "./schema.js";
import { placeFlow, revealAll } from "./scene.js";
import { flat } from "./explain.js";
import { settle } from "./anim.js";

// Was an Station id passiert: der Satz, der auf sie zeigt oder sie erscheinen lässt, sonst ihre Beschriftung.
export function stationText(lesson, i, id) {
  const st = lesson.steps[i], lines = st?.lines ?? [];
  const line = lines.find((l) => l.focus === id) ?? lines.find((l) => (l.reveal ?? []).includes(id));
  if (line) return flat(line.text);
  let e = null; try { e = sceneOf(lesson, i).elements.find((x) => x.id === id); } catch { /* ohne Tafel */ }
  return flat(e?.label ?? e?.text ?? id);
}

// Stationen des Ablaufs im Schritt i: Anzahl (0 ohne Ablauf oder bei Bildschritten) und «geh zu Station n».
export function flowStations(ctx, { svg, lesson, index, pause }) {
  const ids = (i = index()) => { const st = lesson.steps[i]; const f = st?.flow ?? []; return !st?.image && f.length >= 2 ? f : []; };
  const count = (i = index()) => ids(i).length;
  const go = (k) => {
    const list = ids(); if (!list.length) return null;
    const n = Math.max(1, Math.min(list.length, k));
    pause(); revealAll(svg); settle(svg, lesson, index()); placeFlow(svg, list, n - 1); // wer den Ablauf zieht, sieht die ganze Tafel im Endzustand (sonst stünde der Punkt bei einem verborgenen Kasten, und beim Denkfehler stünden falsches und richtiges Bild zugleich)
    return { n, total: list.length, text: stationText(lesson, index(), list[n - 1]) };
  };
  return { count, go };
}

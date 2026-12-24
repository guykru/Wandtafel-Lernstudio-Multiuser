// Rang bei Abweichungen (Regel Guy, 24.12.2026, 00:02 und 15:59 UTC): Nur eine gleich gute oder bessere Quelle stuft eine Aussage herab.
// Rang: Übersichtsarbeit oder Primärquelle vor zwei unabhängigen Quellen vor einer einzelnen; bei gleichem Rang entscheidet die Art der Quelle.
import { independentCount } from "./source-trust.js";

const STRONG = ["review", "primary"], early = (s) => s.grade === "study" || s.grade === "preprint";
// 3 Hersteller, Behörde, Wissenschaft, 2 Fachblog, Redaktion, Einzelstudie, 1 Preprint
const kindOf = (s) => (s.grade === "preprint" ? 1 : s.grade === "study" ? 2 : s.kind === "vendor" || s.kind === "science" ? 3 : 2);
const rankOf = (list, strong, offices) => [strong ? 3 : independentCount(list, { offices }) >= 2 ? 2 : 1, strong ? 3 : Math.max(...list.map(kindOf))];

// yes: [{ s, firm }] Quellen, die die Aussage tragen; no: Quellen, die etwas anderes sagen. contested: umstrittenes Thema.
// "" = bleibt bestätigt, "contradicted" = gleich gut (höchstens «eine Quelle»), "weak" = besser (nicht belegt)
export function outranked(yes, no, contested = false) {
  if (!no.length || !yes.length) return "";
  // Wie bei «belegt»: die stützende Quelle ist nur mit "firm" stark, bei umstrittenen Themen nie allein als Primärquelle; Preprints und bloss
  // Einzelstudien zählen nicht als zwei. Die abweichende gilt ohne diese Bedingungen: im Zweifel gegen die Aussage.
  const list = yes.map((x) => x.s), firm = yes.some(({ s, firm: f }) => f && STRONG.includes(s.grade) && !(contested && s.grade === "primary"));
  const solid = list.every(early) ? list.slice(0, 1) : list.filter((s) => s.grade !== "preprint");
  const [a, b] = [rankOf(solid, firm, !contested), rankOf(no, no.some((s) => STRONG.includes(s.grade)), !contested)];
  const diff = a[0] - b[0] || a[1] - b[1];
  return diff > 0 ? "" : diff < 0 ? "weak" : "contradicted";
}

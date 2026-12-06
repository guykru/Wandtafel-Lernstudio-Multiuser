// Zeitregler (Ideen-Paket 3, Idee 3): den Ablauf eines Schritts selbst vor- und zurückziehen. Rastet an den Stationen ein,
// ohne Bewegung (auch in der ruhigen Darstellung nutzbar). Ergänzt «Ablauf abspielen».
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

export function scrubPart(ctx, { svg, lesson, index, pause, away }) {
  const { h } = ctx;
  const range = h("input", { type: "range", min: "1", max: "2", step: "1", value: "1", "data-act": "flow-scrub", "aria-label": "Station im Ablauf" });
  const where = h("span", { class: "meta" }), what = h("span", { class: "scrub-text", translate: "no" });
  const label = h("p", { class: "scrub-label", "aria-live": "off" }, where, " ", what); // nur ◀ ▶ sagen die Station an; der Regler selbst hat aria-valuetext, der Hinweis beim Schrittwechsel bleibt still (Prüfung 6)
  const flow = () => lesson.steps[index()]?.flow ?? [];
  const go = (k, announce = false) => {
    const ids = flow(); if (ids.length < 2) return;
    const n = Math.max(1, Math.min(ids.length, k));
    range.value = String(n); pause(); label.setAttribute("aria-live", announce ? "polite" : "off");
    revealAll(svg); settle(svg, lesson, index()); placeFlow(svg, ids, n - 1); // wer den Ablauf zieht, sieht die ganze Tafel im Endzustand (sonst stünde der Punkt bei einem verborgenen Kasten, und beim Denkfehler stünden falsches und richtiges Bild zugleich)
    where.textContent = `Station ${n} von ${ids.length} ·`; what.textContent = stationText(lesson, index(), ids[n - 1]);
    range.setAttribute("aria-valuetext", `Station ${n} von ${ids.length}: ${what.textContent}`);
  };
  range.addEventListener("input", () => go(Number(range.value)));
  const back = h("button", { type: "button", "data-act": "flow-prev", "aria-label": "Zur vorherigen Station", text: "◀", onclick: () => go(Number(range.value) - (what.textContent ? 1 : 0), true) });
  const fwd = h("button", { type: "button", "data-act": "flow-next", "aria-label": "Zur nächsten Station", text: "▶", onclick: () => go(what.textContent ? Number(range.value) + 1 : 1, true) });
  const el = h("div", { class: "flow-scrub", role: "group", "aria-label": "Zeitregler: Ablauf selbst ziehen" }, h("div", { class: "scrub-row" }, back, range, fwd), label);
  // Schrittwechsel: zeigen, wenn der Schritt einen Ablauf hat (nicht bei Bildschritten); der Regler steht wieder am Anfang.
  const sync = (i) => {
    const st = lesson.steps[i], ids = st?.flow ?? [];
    const off = ids.length < 2 || !!st?.image;
    if (off && el.contains(el.ownerDocument.activeElement)) away?.(); // Fokus auf ◀ ▶ oder dem Regler: nicht ins Leere fallen
    el.hidden = off; label.setAttribute("aria-live", "off");
    range.max = String(Math.max(2, ids.length)); range.value = "1"; range.removeAttribute("aria-valuetext");
    where.textContent = el.hidden ? "" : `Ablauf mit ${ids.length} Stationen: zieh den Regler oder nimm ◀ ▶.`; what.textContent = "";
  };
  el.hidden = true;
  return { el, sync, go };
}

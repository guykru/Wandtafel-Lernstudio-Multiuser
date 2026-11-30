// Wischen mit einem Finger: nach links oder rechts über ein Element. Kurze, schräge oder mehrfingrige Gesten zählen nicht,
// und eine Geste, die auf einem Feld, Regler oder Knopf beginnt, gehört diesem.
export function onSwipe(el, { left = () => {}, right = () => {}, min = 60, slop = 40 } = {}) {
  let from = null;
  el.addEventListener("touchstart", (ev) => {
    const t = ev.touches?.length === 1 ? ev.touches[0] : null;
    from = t && !ev.target?.closest?.("input, textarea, select, button, a, summary, [contenteditable]") ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  el.addEventListener("touchend", (ev) => {
    const t = ev.changedTouches?.[0], a = from; from = null;
    if (!a || !t) return;
    const dx = t.clientX - a.x, dy = t.clientY - a.y;
    if (Math.abs(dx) < min || Math.abs(dy) > slop) return;
    if (el.ownerDocument?.defaultView?.getSelection?.()?.isCollapsed === false) return; // Text markiert: kein Wischen
    if (dx < 0) left(); else right();
  }, { passive: true });
  el.addEventListener("touchcancel", () => { from = null; }, { passive: true });
}

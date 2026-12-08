// Fehlersuche üben: Aus den häufigen Fehlern («In der Praxis») werden Fälle. Die App zeigt das Symptom, du überlegst Ursache und Behebung und deckst dann auf.
const str = (v) => (typeof v === "string" ? v.trim() : "");

export function renderTrouble(el, pitfalls, { rnd = Math.random, onDone = null } = {}) {
  const doc = el.ownerDocument;
  const mk = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const btn = (label, act, fn) => { const b = mk("button", "", label); b.type = "button"; b.setAttribute("data-act", act); b.addEventListener("click", fn); return b; };
  const cases = (Array.isArray(pitfalls) ? pitfalls : []).filter((p) => str(p?.symptom) && (str(p?.cause) || str(p?.fix)));
  el.replaceChildren();
  if (!cases.length) return false;
  let order = [], at = 0;
  const start = (focus) => { order = cases.map((c) => ({ c, r: rnd() })).sort((a, b) => a.r - b.r).map((x) => x.c); at = 0; show(focus); };
  const show = (focus) => {
    if (at >= order.length) {
      const done = mk("p", "selftest-done", order.length === 1 ? "Das war der Fall." : `Das waren die ${order.length} Fälle.`); done.setAttribute("role", "status"); done.tabIndex = -1;
      const again = btn("Nochmals von vorn", "trouble-again", () => start(true));
      el.replaceChildren(done, mk("div", "controls")); el.lastChild.appendChild(again); done.focus?.();
      onDone?.({});
      return;
    }
    const p = order[at];
    const symptom = mk("p", "trouble-symptom hand", str(p.symptom)); symptom.setAttribute("translate", "no");
    const solution = mk("div", "trouble-solution answer"); solution.hidden = true; solution.tabIndex = -1;
    const line = (label, text) => { if (!text) return; const row = mk("p", ""); row.appendChild(mk("strong", "", `${label}: `)); const t = mk("span", "", text); t.setAttribute("translate", "no"); row.appendChild(t); solution.appendChild(row); };
    line("Ursache", str(p.cause)); line("Behebung", str(p.fix));
    const bar = mk("div", "controls");
    const reveal = btn("Auflösen", "trouble-show", (ev) => {
      if (ev?.detail > 1) return; // Doppelklick auf «Nächster Fall»: die nächste Lösung bleibt zu (Prüfung 13)
      solution.hidden = false; reveal.hidden = true;
      bar.appendChild(btn(at + 1 < order.length ? "Nächster Fall" : "Fertig", "trouble-next", (ev) => { if (ev?.detail > 1) return; at++; show(true); }) /* Doppelklick auf «Auflösen»: die Lösung bleibt stehen (Prüfung 12) */);
      solution.focus?.();
    });
    bar.appendChild(reveal);
    el.replaceChildren(mk("p", "meta", `Fall ${at + 1} von ${order.length}`), mk("p", "meta", "Das zeigt sich:"), symptom, mk("p", "meta", "Überleg dir Ursache und Behebung, bevor du auflöst."), solution, bar);
    if (focus) reveal.focus?.();
  };
  start(false);
  return true;
}

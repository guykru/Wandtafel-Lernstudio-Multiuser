// Player-Leiste der Lektion (Mockup von Guy freigegeben, 7.12.2026): Schritt-Markierungen über dem Satzregler
// und das Umstellen von Merken und Vollbild ins Menü ⋯ auf dem Handy.

// Ein Strich je Schritt, gesehen golden, der laufende hervorgehoben; Klick springt hin.
// Nur Zeigen (aria-hidden): Tastatur und Vorleseprogramme haben dieselben Sprünge im «Inhalt» und mit den Tasten 1 bis 9.
export function stepStrip(h, { lang, total, steps, label, seen, at, go }) {
  const el = h("div", { class: "pb-steps", "aria-hidden": "true", translate: "no", lang });
  const draw = (i) => {
    const n = total(), list = steps();
    if (el.childElementCount !== n) el.replaceChildren(...Array.from({ length: n }, (_, k) => h("span", { class: "pb-seg", onclick: () => { if (k < steps().length && k !== at()) go(k); } }, h("i"), h("small"))));
    [...el.children].forEach((seg, k) => {
      const name = k < list.length ? `${label(k)} ${list[k].title}` : label(k);
      seg.classList.toggle("seen", seen.has(k)); seg.classList.toggle("now", k === i); seg.classList.toggle("todo", k >= list.length); seg.title = name;
      if (seg.lastChild.textContent !== name) seg.lastChild.textContent = name;
    });
    el.classList.toggle("named", n <= 8); // Namen unter den Strichen nur bei wenigen Schritten (und nur breit, styles.css)
  };
  return { el, draw };
}

// Bis 600 px wandern Merken und Vollbild ins Menü ⋯ (vor die übrigen Einträge), breiter stehen sie als Symbole in der Leiste. Der Fokus bleibt auf dem Knopf.
export function placeForWidth({ win, doc, right, menuBox, buttons }) {
  const sep = right?.querySelector(".pb-sep");
  return () => {
    if (!right?.isConnected || !menuBox) return;
    const small = !!win?.matchMedia?.("(max-width: 600px)")?.matches;
    for (const b of buttons) {
      if (!b) continue;
      const into = small ? menuBox : right; if (b.parentNode === into) continue;
      const had = doc.activeElement === b;
      if (small) menuBox.appendChild(b); else right.insertBefore(b, sep ?? null);
      if (had) (small && b.closest("details:not([open])")?.querySelector("summary") || b).focus({ preventScroll: true }); // im zugeklappten Menü lässt sich nichts fokussieren: dann das Menü selbst
    }
  };
}

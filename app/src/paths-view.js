// Lernpfade unter der Wandtafel: je Pfad eine Zeile mit Fortschrittsbalken, Stand und einem Knopf.
// paths: [{ title, done, lessons, next, started }]; open(id) öffnet eine Lektion; all/onToggle: alle Pfade zeigen oder nur die ersten drei.
const TOP = 3;
export function renderPaths(h, box, paths, { open = () => {}, all = false, onToggle = () => {} } = {}) {
  const lead = paths.findIndex((p, i) => p.next && (all || i < TOP)); // der oberste sichtbare offene Pfad ist hervorgehoben
  const row = (p, i) => {
    const total = p.lessons.length, pct = total ? Math.round((100 * p.done) / total) : 0;
    const el = h("div", { class: "path" },
      h("strong", { class: "path-title", translate: "no", text: p.title }),
      h("span", { class: "path-bar", role: "img", "aria-label": `${p.done} von ${total} Lektionen abgeschlossen` }, h("i", { style: `width:${Math.max(pct, 3)}%` })),
      h("span", { class: "meta path-count", text: `${p.done} von ${total}` }),
      p.next ? h("button", { type: "button", class: i === lead ? "path-next primary" : "path-next", "data-act": "path-next", "data-id": p.next.id, onclick: () => open(p.next.id) },
        h("span", { text: p.started ? "Weiter: " : "Starten: " }), h("span", { translate: "no", text: p.next.title }))
        : h("span", { class: "meta path-done", text: "Pfad abgeschlossen" }));
    el.hidden = !all && i >= TOP;
    return el;
  };
  const begun = paths.filter((p) => p.started).length;
  const toggle = paths.length > TOP ? h("button", { type: "button", class: "linklike", "data-act": "paths-all", "aria-expanded": all ? "true" : "false", text: all ? "Weniger zeigen" : `Alle ${paths.length} zeigen`, onclick: onToggle }) : null;
  box.replaceChildren(h("div", { class: "box-head" }, h("h3", { class: "hand", text: "Lernpfade" }),
    h("span", { class: "meta", text: `${paths.length === 1 ? "1 Pfad" : `${paths.length} Pfade`} · ${begun} angefangen` }), toggle), ...paths.map(row));
}

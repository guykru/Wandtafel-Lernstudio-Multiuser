// Vorschläge unter einem Suchfeld: dieselben Treffer wie die Schnellsuche (Titel zuerst, dann Inhalt), als Liste zum Wählen.
// input: das Suchfeld. find(query) liefert [{ id, title, step, where, hint }]. open(id, step) öffnet die Lektion.
// Eine Zeile der Vorschläge (auch für die Schnellsuche): Inhaltstreffer gedämpft, vor dem ersten «Im Inhalt», Fundstelle markiert.
export function suggestItem(h, items, i, liId, onPick) {
  const r = items[i], first = r.inContent && !items[i - 1]?.inContent;
  const hint = !r.hint ? null : Number.isInteger(r.hintAt) && r.hintAt >= 0
    ? h("span", { translate: "no" }, `: ${r.hint.slice(0, r.hintAt)}`, h("mark", { text: r.hint.slice(r.hintAt, r.hintAt + r.hintLen) }), r.hint.slice(r.hintAt + r.hintLen))
    : h("span", { translate: "no", text: `: ${r.hint}` });
  return h("li", { id: liId, role: "option", class: r.inContent ? (first ? "in-content first-content" : "in-content") : "", onclick: onPick },
    first ? h("span", { class: "suggest-group", "aria-hidden": "true", text: "Im Inhalt" }) : null,
    h("span", { class: "quick-title", translate: "no", text: r.title }), hint ? h("span", { class: "meta quick-hint" }, h("span", { text: r.where }), hint) : null);
}
export function attachSuggest({ h, input, find, open, id = "map-suggest" }) {
  let items = [], at = 0;
  const list = h("ul", { id, class: "suggest", role: "listbox", "aria-label": "Vorschläge", onmousedown: (ev) => ev.preventDefault() }); // mousedown ohne Fokuswechsel: sonst schlösse das Verlassen des Felds die Liste vor dem Klick (auch beim Ziehen am Rollbalken)
  list.hidden = true;
  input.setAttribute("role", "combobox"); input.setAttribute("aria-controls", id); input.setAttribute("aria-autocomplete", "list"); input.setAttribute("aria-expanded", "false"); input.setAttribute("autocomplete", "off");
  const hide = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); };
  const mark = () => {
    [...list.children].forEach((li, i) => li.setAttribute("aria-selected", i === at ? "true" : "false"));
    if (list.children[at]) input.setAttribute("aria-activedescendant", list.children[at].id);
    list.children[at]?.scrollIntoView?.({ block: "nearest" });
  };
  const choose = (i) => { const r = items[i]; if (!r) return; hide(); open(r.id, r.step); };
  const draw = () => {
    items = input.value.trim() ? find(input.value) : []; at = 0;
    list.replaceChildren(...items.map((r, i) => suggestItem(h, items, i, `${id}-${i}`, () => choose(i))));
    if (!items.length) { hide(); return; }
    list.hidden = false; input.setAttribute("aria-expanded", "true"); mark();
  };
  input.addEventListener("input", draw);
  input.addEventListener("focus", () => { if (input.value.trim() && list.hidden) draw(); });
  input.addEventListener("blur", hide);
  // Vor den übrigen Tasten des Felds: eine offene Liste beansprucht Pfeile, Enter und Escape.
  input.addEventListener("keydown", (ev) => {
    if (list.hidden || ev.isComposing) return;
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); at = (at + (ev.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; mark(); }
    else if (ev.key === "Enter") { ev.preventDefault(); ev.stopImmediatePropagation(); choose(at); }
    else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); hide(); }
  });
  // Nach einer Änderung der Lektionen: eine offene Liste neu aufbauen, die Auswahl bleibt, wenn es sie noch gibt.
  const refresh = () => { if (list.hidden) return; const cur = items[at]?.id; draw(); const i = items.findIndex((r) => r.id === cur); if (i > 0) { at = i; mark(); } };
  return { node: list, hide, refresh };
}

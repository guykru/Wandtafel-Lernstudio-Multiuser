// Vorschläge unter einem Suchfeld: dieselben Treffer wie die Schnellsuche (Titel zuerst, dann Inhalt), als Liste zum Wählen.
// input: das Suchfeld. find(query) liefert [{ id, title, step, where, hint }]. open(id, step) öffnet die Lektion.
export function attachSuggest({ h, input, find, open, id = "map-suggest" }) {
  let items = [], at = 0;
  const list = h("ul", { id, class: "suggest", role: "listbox", "aria-label": "Vorschläge" });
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
    // mousedown ohne Fokuswechsel: sonst schlösse das Verlassen des Felds die Liste vor dem Klick
    list.replaceChildren(...items.map((r, i) => h("li", { id: `${id}-${i}`, role: "option", onmousedown: (ev) => ev.preventDefault(), onclick: () => choose(i) },
      h("span", { class: "quick-title", translate: "no", text: r.title }), r.hint ? h("span", { class: "meta quick-hint" }, h("span", { text: r.where }), h("span", { translate: "no", text: `: ${r.hint}` })) : null)));
    if (!items.length) { hide(); return; }
    list.hidden = false; input.setAttribute("aria-expanded", "true"); mark();
  };
  input.addEventListener("input", draw);
  input.addEventListener("focus", () => { if (input.value.trim() && list.hidden) draw(); });
  input.addEventListener("blur", hide);
  // Vor den übrigen Tasten des Felds: eine offene Liste beansprucht Pfeile, Enter und Escape.
  input.addEventListener("keydown", (ev) => {
    if (list.hidden) return;
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); at = (at + (ev.key === "ArrowDown" ? 1 : items.length - 1)) % items.length; mark(); }
    else if (ev.key === "Enter") { ev.preventDefault(); ev.stopImmediatePropagation(); choose(at); }
    else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); hide(); }
  });
  return { node: list, hide };
}

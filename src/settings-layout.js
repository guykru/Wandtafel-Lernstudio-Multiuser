// Einstellungen im Stil von Werkzeugleiste und Lesespalte (Mockup, Guy 7.12.2026): Abschnitte links, Suchfeld,
// Umschalter statt Auswahllisten, auf dem Handy eine Übersicht mit Unterseiten. Die bisherigen Felder bleiben die Quelle der Werte.

// Umschalter für eine Auswahlliste mit wenigen Werten. Die Liste bleibt (verborgen) im Formular und speichert wie bisher;
// die Knöpfe setzen ihren Wert und melden «change». Pfeiltasten wechseln wie bei Optionsfeldern.
export function segmentFor(h, select, { label = "", cls = "seg", item = (o) => o.textContent } = {}) {
  const doc = select.ownerDocument;
  const box = h("div", { class: cls, role: "radiogroup", "aria-label": label || null });
  const draw = () => { for (const b of box.children) { const on = b.dataset.value === select.value; b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; } };
  const pick = (v, focus) => {
    if (select.value !== v) { select.value = v; select.dispatchEvent(new doc.defaultView.Event("change", { bubbles: true })); }
    draw(); if (focus) [...box.children].find((b) => b.dataset.value === v)?.focus?.();
  };
  for (const o of select.options) box.appendChild(h("button", { type: "button", role: "radio", "data-value": o.value, onclick: () => pick(o.value, false) }, ...[].concat(item(o))));
  box.addEventListener("keydown", (ev) => {
    const vals = [...select.options].map((o) => o.value), at = vals.indexOf(select.value);
    const to = ["ArrowRight", "ArrowDown"].includes(ev.key) ? vals[(at + 1) % vals.length] : ["ArrowLeft", "ArrowUp"].includes(ev.key) ? vals[(at - 1 + vals.length) % vals.length] : ev.key === "Home" ? vals[0] : ev.key === "End" ? vals.at(-1) : null;
    if (to === null || to === undefined) return;
    ev.preventDefault(); pick(to, true);
  });
  select.addEventListener("change", draw); // auch wenn der Wert anderswo gesetzt wird
  select.classList.add("seg-source"); select.tabIndex = -1; select.setAttribute("aria-hidden", "true");
  draw();
  return box;
}

// Suche: springt zur ersten Zeile, deren Text passt, klappt Eingeklapptes auf und hebt sie kurz hervor. Enter geht zum nächsten Treffer.
export function settingsSearch(h, { form, open = () => {} }) {
  const input = h("input", { type: "search", id: "set-search", placeholder: "Einstellung suchen", "aria-label": "Einstellung suchen", autocomplete: "off", spellcheck: "false" });
  const note = h("p", { id: "set-search-note", class: "meta", role: "status" });
  let hits = [], at = 0;
  const norm = (t) => String(t ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  const rows = () => [...form.querySelectorAll("label, legend, summary, h3, fieldset.group > p.meta")];
  const mark = () => {
    for (const el of form.querySelectorAll(".search-hit")) el.classList.remove("search-hit");
    const el = hits[at]; if (!el) return;
    for (let d = el.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
    open(el.closest("fieldset.group")?.id);
    el.classList.add("search-hit");
    el.scrollIntoView?.({ block: "center" });
  };
  const find = () => {
    const q = norm(input.value);
    hits = q.length < 2 ? [] : rows().filter((el) => norm(el.textContent).includes(q) && !el.closest("[hidden]"));
    at = 0;
    note.textContent = q.length < 2 ? "" : hits.length === 0 ? "Keine Einstellung gefunden." : hits.length === 1 ? "1 Treffer" : `${hits.length} Treffer · Enter: nächster`;
    mark();
  };
  input.addEventListener("input", find);
  input.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter") return;
    ev.preventDefault(); // das Formular nicht abschicken
    if (!hits.length) return;
    at = (at + 1) % hits.length; mark();
  });
  return { input, note };
}

// Abschnitte links (breit) bzw. Übersicht mit Unterseiten (Handy bis 600 px). nav: die Knöpfe der Abschnitte (Reihenfolge der Seite).
export function settingsSections(h, { win, doc, root, nav, items }) {
  const small = () => !!win?.matchMedia?.("(max-width: 600px)")?.matches;
  const back = h("button", { type: "button", class: "set-back", "data-act": "settings-back", text: "Einstellungen" });
  const openSection = (id) => {
    if (!small() || !id) return;
    root.dataset.open = id;
    back.hidden = false;
  };
  const close = () => {
    const was = root.dataset.open; delete root.dataset.open;
    back.hidden = true;
    [...nav.querySelectorAll("button[data-target]")].find((b) => b.dataset.target === was)?.focus?.({ preventScroll: true }); // zurück auf den Knopf des Abschnitts
    win?.scrollTo?.(0, 0);
  };
  back.hidden = true;
  back.addEventListener("click", close);
  for (const b of nav.querySelectorAll("button[data-target]")) b.addEventListener("click", () => {
    const id = b.dataset.target, g = doc.getElementById(id);
    if (small()) { openSection(id); win?.scrollTo?.(0, 0); g?.focus?.({ preventScroll: true }); return; }
    g?.scrollIntoView?.({ block: "start" }); g?.focus?.({ preventScroll: true }); // der Abschnitt, nicht das erste Feld: keine Bildschirmtastatur
  });
  // Breit: der Abschnitt, in dem man gerade liest, ist links hervorgehoben
  const spot = (id) => { for (const b of nav.querySelectorAll("button[data-target]")) { if (b.dataset.target === id) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); } };
  spot(items[0]);
  if (win?.IntersectionObserver) {
    const seen = new Map();
    const io = new win.IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target.id, e.isIntersecting ? e.boundingClientRect.top : Infinity);
      const best = items.filter((id) => (seen.get(id) ?? Infinity) !== Infinity).sort((a, b) => Math.abs(seen.get(a)) - Math.abs(seen.get(b)))[0];
      if (best) spot(best);
    }, { rootMargin: "-10% 0px -60% 0px" });
    for (const id of items) { const g = doc.getElementById(id); if (g) io.observe(g); }
  }
  return { back, openSection };
}

// Übersetzt die festen Texte der Bedienoberfläche an Ort und Stelle (Deutsch ist die Sprache im Code).
// Ein Beobachter übersetzt auch alles, was später eingefügt oder geändert wird. Inhalte von Lektionen bleiben,
// wie sie sind: Bereiche mit translate="no" werden übersprungen, und es zählt nur der ganze Text eines Elements.
const ATTRS = ["placeholder", "aria-label", "title", "aria-valuetext"];

export function createTranslator(root, dict = new Map(), patterns = []) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const texts = new Map();   // Textknoten -> { de, en }
  const attrs = new Map();   // Element -> Map(Attribut -> { de, en })
  let on = false, observer = null;

  const translate = (s) => {
    const k = s.trim();
    if (!k) return null;
    const hit = dict.get(k);
    // Ersatz immer über eine Funktion: Zeichen wie $& im Seitentext bleiben wörtlich.
    if (hit !== undefined) return s.replace(k, () => hit);
    for (const [re, to] of patterns) {
      const m = k.match(re);
      if (m) { const out = to.replace(/\$(\d)/g, (_, d) => m[Number(d)] ?? ""); return s.replace(k, () => out); }
    }
    return null;
  };
  const skipped = (el) => !el || !!el.closest?.('[translate="no"]');

  function textNode(n) {
    if (skipped(n.parentElement)) return;
    const known = texts.get(n);
    if (known && n.nodeValue === known.en) return; // unsere eigene Änderung
    const en = translate(n.nodeValue ?? "");
    if (en === null) { texts.delete(n); return; }
    texts.set(n, { de: n.nodeValue, en });
    n.nodeValue = en;
  }
  function attr(el, name) {
    if (skipped(el) || !el.hasAttribute(name)) return;
    const value = el.getAttribute(name);
    const known = attrs.get(el)?.get(name);
    if (known && value === known.en) return;
    const en = translate(value);
    if (en === null) { attrs.get(el)?.delete(name); return; }
    if (!attrs.has(el)) attrs.set(el, new Map());
    attrs.get(el).set(name, { de: value, en });
    el.setAttribute(name, en);
  }
  function walk(node) {
    if (node.nodeType === 3) { textNode(node); return; }
    if (node.nodeType !== 1 || node.getAttribute("translate") === "no") return;
    for (const a of ATTRS) attr(node, a);
    for (const c of [...node.childNodes]) walk(c);
  }
  // Was nicht mehr auf der Seite steht, wird vergessen, sonst hielte der Übersetzer jede alte Ansicht fest.
  function prune() {
    for (const n of texts.keys()) if (!n.isConnected) texts.delete(n);
    for (const el of attrs.keys()) if (!el.isConnected) attrs.delete(el);
  }
  function handle(records) {
    if (!on) return;
    if (records.some((r) => r.removedNodes?.length)) prune();
    for (const r of records) {
      if (r.type === "characterData") textNode(r.target);
      else if (r.type === "attributes") attr(r.target, r.attributeName);
      else for (const n of r.addedNodes) walk(n);
    }
  }

  return {
    // Wörterbuch nachladen (es kommt erst, wenn Englisch gewählt ist).
    load(d, p = []) { dict = d; patterns = p; },
    active: () => on,
    size: () => texts.size + attrs.size,
    // Für Texte in geschützten Bereichen, die die App selbst setzt (z. B. Beschriftungen auf der Tafel)
    text: (str) => (on ? translate(str) ?? str : str),
    enable() {
      if (on) return;
      on = true;
      walk(root);
      if (win?.MutationObserver) {
        observer = new win.MutationObserver(handle);
        observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      }
    },
    disable() {
      if (!on) return;
      on = false;
      observer?.disconnect(); observer = null;
      for (const [n, v] of texts) if (n.nodeValue === v.en) n.nodeValue = v.de;
      for (const [el, map] of attrs) for (const [name, v] of map) if (el.getAttribute(name) === v.en) el.setAttribute(name, v.de);
      texts.clear(); attrs.clear();
    },
  };
}

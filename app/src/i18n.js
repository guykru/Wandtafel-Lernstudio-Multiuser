// Übersetzt die festen Texte der Bedienoberfläche an Ort und Stelle (Deutsch ist die Sprache im Code).
// Ein Beobachter übersetzt auch alles, was später eingefügt oder geändert wird. Inhalte von Lektionen bleiben,
// wie sie sind: Bereiche mit translate="no" werden übersprungen, und es zählt nur der ganze Text eines Elements.
const ATTRS = ["placeholder", "aria-label", "title", "aria-valuetext"];

// Ein Text: zuerst das Wörterbuch, dann die Muster. Zusammengesetzte Meldungen («Der Auftrag steht in der Warteschlange. Der Lauf ist gestartet. …»)
// gelten als übersetzt, wenn sich beide Hälften an einer Satzgrenze einzeln übersetzen lassen (Prüfung 8).
// Die rechte Hälfte darf ihrerseits geteilt werden (bis zu drei Satzgrenzen): so gilt auch «Wartetext. Meldung. Hinweis.» (Prüfung 11).
export function lookup(dict, patterns, k, whole = false, depth = 0) {
  const hit = dict.get(k);
  if (hit !== undefined) return hit;
  for (const [re, to, inner] of patterns) {
    const m = k.match(re);
    // inner: Nummern der Gruppen, die selbst Texte der App sein können (z. B. ein Fehlertext); sie werden übersetzt, wenn möglich (Prüfung 14)
    if (m) return to.replace(/\$(\d)/g, (_, d) => { const g = m[Number(d)] ?? ""; return inner?.includes(Number(d)) && g ? lookup(dict, patterns, g, false, depth + 1) ?? g : g; });
  }
  if (whole || k.length > 400) return null;
  for (let i = k.indexOf(". "); i > 0; i = k.indexOf(". ", i + 1)) {
    const a = lookup(dict, patterns, k.slice(0, i + 1), true); if (a === null) continue;
    const b = lookup(dict, patterns, k.slice(i + 2), depth >= 2, depth + 1); if (b !== null) return `${a} ${b}`;
  }
  return null;
}

export function createTranslator(root, dict = new Map(), patterns = []) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const texts = new Map();   // Textknoten -> { de, en }
  const attrs = new Map();   // Element -> Map(Attribut -> { de, en })
  let on = false, observer = null;

  // Ersatz immer über eine Funktion: Zeichen wie $& im Seitentext bleiben wörtlich.
  // data-context am Element: dasselbe deutsche Wort heisst hier anders («Recherche» als Zeile einer Tabelle: "Tabelle|Recherche"; 26.12.2026, B-9)
  const translate = (s, context) => {
    const k = s.trim(), en = k ? (context && dict.get(`${context}|${k}`)) || lookup(dict, patterns, k) : null;
    return en === null ? null : s.replace(k, () => en);
  };
  // .name-first: der erste Teil des App-Namens in der Kopfzeile («Wandtafel Lernstudio») ist ein Eigenname, nicht der Reiter «Wandtafel» (elfte Prüfung, C-7)
  const skipped = (el) => !el || !!el.closest?.('[translate="no"], .name-first');

  function textNode(n) {
    if (skipped(n.parentElement)) return;
    const known = texts.get(n);
    if (known && n.nodeValue === known.en) return; // unsere eigene Änderung
    const en = translate(n.nodeValue ?? "", n.parentElement?.getAttribute("data-context"));
    if (en === null) { texts.delete(n); return; }
    texts.set(n, { de: n.nodeValue, en });
    n.nodeValue = en;
  }
  // data-ui-label: das aria-label ist Bedienung, auch auf einem Element mit translate="no" (Tafelbilder; Prüfung 5.12. Abend)
  const uiLabel = (el, name) => name === "aria-label" && !!el?.hasAttribute?.("data-ui-label") && !skipped(el.parentElement);
  function attr(el, name) {
    if ((skipped(el) && !uiLabel(el, name)) || !el.hasAttribute(name)) return;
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
    if (node.nodeType !== 1) return;
    if (node.getAttribute("translate") === "no") { if (uiLabel(node, "aria-label")) attr(node, "aria-label"); return; }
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

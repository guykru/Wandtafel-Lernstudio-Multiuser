// Klick-Demos: Schalter-Diagramm (toggle) und schematisches Fenster (window).
import { hostOf } from "./lesson-links.js";
import { blockedSource } from "./schema.js";
export function evaluateToggle(demo, state) {
  const s = state ?? {};
  for (const o of demo?.outcomes ?? []) {
    const keys = Object.keys(o.when ?? {});
    if (keys.length && keys.every((k) => (s[k] === true) === o.when[k])) return { text: o.text, highlight: o.highlight ?? [] };
  }
  return { text: demo?.fallback ?? "", highlight: [] };
}

function node(doc, tag, cls, text) {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

// Gemeinsamer Kopf: sagt, dass man hier selbst etwas ausprobieren kann, und wie.
function head(el, title, hint) {
  const doc = el.ownerDocument;
  const h = node(doc, "div", "demo-head");
  h.appendChild(node(doc, "span", "demo-tag", "Probier es aus"));
  if (title) { const t = node(doc, "p", "prompt", title); t.setAttribute("translate", "no"); h.appendChild(t); }
  el.appendChild(h);
  el.appendChild(node(doc, "p", "demo-hint", hint));
}

function renderToggle(el, demo, onHighlight) {
  const doc = el.ownerDocument;
  const start = Object.fromEntries(demo.switches.map((s) => [s.id, s.on]));
  const state = { ...start };
  head(el, demo.prompt, demo.switches.length > 1
    ? "Schalte die Schalter um und schau, was sich unten ändert. Du kannst sie auch kombinieren."
    : "Schalte den Schalter um und schau, was sich unten ändert.");
  const result = node(doc, "div", "result");
  const label = node(doc, "span", "result-label");
  const out = node(doc, "p", "outcome");
  out.setAttribute("aria-live", "polite"); out.setAttribute("translate", "no");
  result.append(label, out);
  const reset = node(doc, "button", "", "Zurücksetzen");
  reset.type = "button";
  const rows = [];
  let after = null; // Vergleichsansicht: nach jeder Änderung nachführen (auch nach «Zurücksetzen»)
  const update = (notify) => {
    const changed = demo.switches.some((s) => state[s.id] !== start[s.id]);
    const r = evaluateToggle(demo, state);
    out.textContent = r.text;
    label.textContent = changed ? "Das passiert jetzt" : "Ausgangslage";
    result.classList.toggle("changed", changed);
    reset.hidden = !changed;
    for (const row of rows) { row.box.checked = state[row.id]; row.state.textContent = state[row.id] ? "Ein" : "Aus"; row.label.classList.toggle("on", state[row.id]); }
    if (notify) onHighlight(changed ? r.highlight : []);
    after?.(r);
  };
  const list = node(doc, "div", "switches");
  for (const s of demo.switches) {
    const lab = node(doc, "label", "switch");
    const box = doc.createElement("input");
    box.type = "checkbox"; box.setAttribute("role", "switch"); box.checked = s.on;
    box.addEventListener("change", () => { state[s.id] = box.checked; update(true); });
    const st = node(doc, "span", "state", "");
    const name = node(doc, "span", "name", s.label); name.setAttribute("translate", "no");
    lab.append(box, node(doc, "span", "knob"), name, st);
    rows.push({ id: s.id, box, state: st, label: lab });
    list.appendChild(lab);
  }
  reset.addEventListener("click", () => { rows[0]?.box.focus({ preventScroll: true }); Object.assign(state, start); update(true); }); // der Knopf verbirgt sich: der Fokus geht vorher auf den ersten Schalter (neunte Prüfung, E4)
  el.append(list, result, reset);
  update(false);
  if (demo.switches.length === 1) after = compare(el, demo, state, result);
}

// Ein Schalter (Variante A): beide Zustände nebeneinander, der aktive hervorgehoben, Wirkung mit ↑ ↓.
function compare(el, demo, state, result) {
  const doc = el.ownerDocument, s = demo.switches[0];
  const effects = (list) => { if (!list?.length) return null; const ul = node(doc, "ul", "effects"); for (const e of list ?? []) { const li = node(doc, "li", e.dir, `${e.dir === "up" ? "↑" : "↓"} ${e.text}`); li.setAttribute("translate", "no"); ul.appendChild(li); } return ul; };
  const card = (on) => {
    const r = evaluateToggle(demo, { [s.id]: on });
    const c = node(doc, "div", "demo-state");
    const hd = node(doc, "p", "state-head"); hd.append(node(doc, "span", "state-on", on ? "Ein" : "Aus"), " ");
    const nm = node(doc, "span", "", s.label); nm.setAttribute("translate", "no"); hd.append(nm);
    if (on === s.on) hd.append(" ", node(doc, "span", "state-start", "· Ausgangslage"));
    const tx = node(doc, "p", "state-text", r.text); tx.setAttribute("translate", "no");
    const o = (demo.outcomes ?? []).find((x) => x.text === r.text && x.when?.[s.id] === on);
    c.append(hd, tx); const ef = effects(o ? o.effects : demo.baseEffects); if (ef) c.append(ef); // ohne passende Folge gilt die Ausgangslage mit ihrer Wirkung
    return c;
  };
  const off = card(false), onC = card(true);
  // Vorleser: die Folge wird weiter angesagt (die sichtbare Ergebniszeile ersetzt der Vergleich)
  const live = node(doc, "p", "sr-only"); live.setAttribute("aria-live", "polite"); live.setAttribute("translate", "no");
  const wrap = node(doc, "div", "demo-compare"); wrap.append(off, onC, live);
  const mark = (r) => {
    for (const [c, active] of [[off, !state[s.id]], [onC, !!state[s.id]]]) { c.classList.toggle("on", active); if (active) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); }
    if (r) live.textContent = r.text;
  };
  el.querySelector(".switches")?.after(wrap);
  result.hidden = true; // der Vergleich ersetzt die Zeile «Ausgangslage / Das passiert jetzt»
  mark(null);
  return mark;
}

// Regler: der erste Bereich, dessen Grenze der Wert nicht überschreitet; darüber gilt der letzte.
export function evaluateSlider(demo, value) {
  const ranges = demo?.ranges ?? [];
  const r = ranges.find((x) => value <= x.upTo) ?? ranges.at(-1);
  return { text: r?.text ?? "", highlight: r?.highlight ?? [] };
}

function renderSlider(el, demo, onHighlight) {
  const doc = el.ownerDocument;
  head(el, demo.prompt, "Zieh den Regler und schau, was sich unten ändert.");
  const input = doc.createElement("input");
  input.type = "range"; input.min = String(demo.min); input.max = String(demo.max); input.step = String(demo.step); input.value = String(demo.start);
  input.setAttribute("aria-label", demo.label); input.setAttribute("translate", "no");
  const name = node(doc, "span", "name", demo.label); name.setAttribute("translate", "no");
  const value = node(doc, "span", "slider-value"); value.setAttribute("translate", "no");
  const row = node(doc, "label", "slider"); row.append(name, input, value);
  const result = node(doc, "div", "result");
  const label = node(doc, "span", "result-label");
  const out = node(doc, "p", "outcome"); out.setAttribute("aria-live", "polite"); out.setAttribute("translate", "no");
  result.append(label, out);
  const reset = node(doc, "button", "", "Zurücksetzen"); reset.type = "button";
  const update = (notify) => {
    const v = Number(input.value), changed = v !== demo.start;
    const r = evaluateSlider(demo, v);
    value.textContent = `${v}${demo.unit ? " " + demo.unit : ""}`;
    out.textContent = r.text;
    label.textContent = changed ? "Das passiert jetzt" : "Ausgangslage";
    result.classList.toggle("changed", changed);
    reset.hidden = !changed;
    if (notify) onHighlight(changed ? r.highlight : []);
  };
  input.addEventListener("input", () => update(true));
  reset.addEventListener("click", () => { input.focus({ preventScroll: true }); input.value = String(demo.start); update(true); }); // der Knopf verbirgt sich: der Fokus geht vorher auf den Regler (neunte Prüfung, E4)
  el.append(row, result, reset);
  update(false);
}

function renderWindow(el, demo) {
  const doc = el.ownerDocument;
  head(el, "", "Klick dich durch das Fenster. Es ist vereinfacht und zeigt nur das Wesentliche.");
  const win = node(doc, "div", "win");
  win.setAttribute("translate", "no"); // Fensterinhalt stammt aus der Lektion
  win.appendChild(node(doc, "div", "bar", demo.title));
  const body = node(doc, "div", "body");
  win.appendChild(body); el.appendChild(win);
  const byId = new Map(demo.screens.map((s) => [s.id, s]));
  const show = (id) => {
    const screen = byId.get(id);
    if (!screen) return;
    const had = body.contains(doc.activeElement); // der geklickte Knopf wird ersetzt: der Fokus geht auf den ersten Knopf des neuen Bildschirms (neunte Prüfung, E4)
    body.replaceChildren();
    body.appendChild(node(doc, "div", "heading", screen.heading));
    const dl = doc.createElement("dl");
    for (const f of screen.fields) { dl.appendChild(node(doc, "dt", "", f.label)); dl.appendChild(node(doc, "dd", "", f.value)); }
    body.appendChild(dl);
    const out = node(doc, "p", "outcome");
    out.setAttribute("aria-live", "polite");
    const btns = node(doc, "div", "btns");
    for (const b of screen.buttons) {
      const btn = node(doc, "button", "", b.label);
      btn.type = "button";
      btn.addEventListener("click", () => {
        if (b.goto && byId.has(b.goto)) show(b.goto);
        else if (b.note) out.textContent = b.note;
      });
      btns.appendChild(btn);
    }
    body.appendChild(btns); body.appendChild(out);
    if (had) { const to = btns.querySelector("button"); if (!to) body.tabIndex = -1; (to ?? body).focus({ preventScroll: true }); }
  };
  show(demo.start);
}

export function renderDemo(el, demo, { onHighlight = () => {} } = {}) {
  el.replaceChildren();
  if (!demo) return;
  if (demo.type === "toggle") renderToggle(el, demo, onHighlight);
  else if (demo.type === "window") renderWindow(el, demo);
  else if (demo.type === "slider") renderSlider(el, demo, onHighlight);
  if (demo.takeaway && el.firstChild) { const t = node(el.ownerDocument, "p", "demo-take"); t.append(node(el.ownerDocument, "strong", "", "Merke:"), " "); const s = node(el.ownerDocument, "span", "", demo.takeaway); s.setAttribute("translate", "no"); t.append(s); el.appendChild(t); }
}

// «Echt ansehen» (30.11.2026): geprüfte Links aus der gründlichen Recherche (watch), dazu immer eine YouTube-Suche zum Thema.
const KIND = { video: "▶", doc: "📄", lab: "🧪" };
export function renderWatch(el, { watch = [], query = "", quick = false, id = "" } = {}) {
  const doc = el.ownerDocument;
  const box = node(doc, "div", "demo-real"); if (id) box.id = id;
  box.appendChild(node(doc, "h4", "", "Echt ansehen"));
  const links = node(doc, "div", "real-links");
  const link = (href, text, extra, kind, own = false) => {
    const a = node(doc, "a", "real-link"); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.append(node(doc, "span", "real-icon", KIND[kind] ?? "▶"));
    const t = node(doc, "span", "", text); if (own) t.setAttribute("translate", "no"); a.append(t); // nur Inhalte aus der Recherche bleiben unübersetzt
    if (extra) a.append(...[extra].flat());
    links.appendChild(a);
  };
  for (const w of watch) {
    // Links zum Ansehen sind keine Belege; stammen sie von Wikipedia, Reddit & Co., sagt die App das (Prüfung 14, Entscheid Guy)
    const blocked = blockedSource(w.url), note = node(doc, "span", "real-note");
    const mark = node(doc, "span", blocked ? "real-blocked" : "", blocked ? "kein Beleg · nur zum Anschauen" : "✓ aus der Recherche");
    if (blocked) mark.title = "Wikipedia, Reddit, Stack Overflow und Quora zählen nicht als Quelle.";
    note.append(mark);
    if (w.note) { const n = node(doc, "span", "", ` · ${w.note}`); n.setAttribute("translate", "no"); note.append(n); }
    // Der Hostname steht immer sichtbar neben dem Titel: so zeigt sich, wohin der Link wirklich führt.
    const host = hostOf(w.url); const where = node(doc, "span", "real-host", host ? `(${host})` : ""); where.setAttribute("translate", "no");
    link(w.url, w.title, [where, note], w.kind, true);
  }
  const q = String(query).trim();
  if (q) link(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, "Videos auf YouTube suchen", node(doc, "span", "real-note", "Suche, kein geprüfter Link"), "video");
  if (!links.children.length) return;
  box.appendChild(links);
  if (!watch.length && quick) box.appendChild(node(doc, "p", "meta", "Geprüfte Videos und Hersteller-Demos kommen mit «Gründlich recherchieren»."));
  el.appendChild(box);
}

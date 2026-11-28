// Klick-Demos: Schalter-Diagramm (toggle) und schematisches Fenster (window).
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

function renderToggle(el, demo, onHighlight) {
  const doc = el.ownerDocument;
  const state = Object.fromEntries(demo.switches.map((s) => [s.id, s.on]));
  if (demo.prompt) el.appendChild(node(doc, "p", "prompt", demo.prompt));
  const out = node(doc, "p", "outcome");
  out.setAttribute("aria-live", "polite");
  const update = (notify) => {
    const r = evaluateToggle(demo, state);
    out.textContent = r.text;
    if (notify) onHighlight(r.highlight);
  };
  for (const s of demo.switches) {
    const label = node(doc, "label", "switch");
    const box = doc.createElement("input");
    box.type = "checkbox"; box.checked = s.on;
    box.addEventListener("change", () => { state[s.id] = box.checked; update(true); });
    label.appendChild(box); label.appendChild(node(doc, "span", "", s.label));
    el.appendChild(label);
  }
  el.appendChild(out);
  update(false);
}

function renderWindow(el, demo) {
  const doc = el.ownerDocument;
  const win = node(doc, "div", "win");
  win.appendChild(node(doc, "div", "bar", demo.title));
  const body = node(doc, "div", "body");
  win.appendChild(body); el.appendChild(win);
  const byId = new Map(demo.screens.map((s) => [s.id, s]));
  const show = (id) => {
    const screen = byId.get(id);
    if (!screen) return;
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
  };
  show(demo.start);
}

export function renderDemo(el, demo, { onHighlight = () => {} } = {}) {
  el.replaceChildren();
  if (!demo) return;
  if (demo.type === "toggle") renderToggle(el, demo, onHighlight);
  else if (demo.type === "window") renderWindow(el, demo);
}

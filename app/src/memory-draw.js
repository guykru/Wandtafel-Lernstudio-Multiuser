// «Aus dem Gedächtnis zeichnen» (Lernideen Paket 1, Idee 2, Modus «Lernen», Reiter «Üben»): Auf einer leeren Tafel das Bild eines Schritts frei zeichnen,
// danach legt die App das Original blass darüber. Man markiert selbst je Teil: «hatte ich», «fehlte», «falsch». Keine Note, kein Zeitlimit, keine Bewertung der Zeichenkunst.
// Beleg: Wammes, Meade & Fernandes 2016, Quarterly Journal of Experimental Psychology 69(9) (Zeichnen schlug Aufschreiben); Übersicht Fernandes, Wammes & Meade 2018,
// Current Directions in Psychological Science 27(5). Belegt für Begriffe, für Diagramme abgeleitet; die Qualität der Zeichnung spielte keine Rolle.
// Ohne Zeichnen geht es auch: ein Textfeld ersetzt die Zeichenfläche (Tastatur, Vorleseprogramm, schwer zu schreibende Hand). Gezeichnet wird nichts gespeichert, nur das Ergebnis.
import { rebuildSteps, rebuildOrder, stepPicker, stepSig } from "./rebuild.js";
import { sceneOf } from "./schema.js";
import { miniBoard } from "./board-mini.js";

const SVG_NS = "http://www.w3.org/2000/svg", W = 960, H = 520, MAX_ITEMS = 200, MAX_POINTS = 300;
export const MARKS = [["had", "hatte ich"], ["missed", "fehlte"], ["wrong", "falsch"]];
export const TOOLS = [["pen", "Stift"], ["box", "Kasten"], ["arrow", "Pfeil"]];
export const drawSteps = rebuildSteps; // dieselben Schritte wie «Tafel aus dem Kopf aufbauen»: mindestens drei benannte Kästen
export const drawParts = (lesson, i) => rebuildOrder(lesson, i).map((o) => ({ id: o.id, label: o.label }));

// Ergebnis aus den Markierungen: marks[id] = "had" | "missed" | "wrong"; nicht markierte Teile zählen als «fehlte». hits = «hatte ich».
export function drawResult(parts, marks) {
  const get = (id) => (marks instanceof Map ? marks.get(id) : Object.hasOwn(marks ?? {}, id) ? marks[id] : undefined); // Element-ids sind frei wählbar: nie über Eigenschaften des Prototyps
  const hits = parts.filter((p) => get(p.id) === "had").length;
  return { hits, total: parts.length };
}
export const drawSentence = (r) => `${r.hits} von ${r.total} Teilen hattest du. Gefragt wird nach deiner Einschätzung, nicht nach einer Note.`;

const node = (doc, tag, attrs = {}) => { const n = doc.createElementNS(SVG_NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };
function itemNode(doc, it) {
  if (it.t === "pen") return node(doc, "polyline", { points: it.p.map((p) => p.join(",")).join(" ") });
  if (it.t === "box") return node(doc, "rect", { x: Math.min(it.a[0], it.b[0]), y: Math.min(it.a[1], it.b[1]), width: Math.abs(it.b[0] - it.a[0]), height: Math.abs(it.b[1] - it.a[1]), rx: 8 });
  const [x1, y1] = it.a, [x2, y2] = it.b, ang = Math.atan2(y2 - y1, x2 - x1), hd = (d) => `${x2 - 16 * Math.cos(ang + d)},${y2 - 16 * Math.sin(ang + d)}`;
  const g = node(doc, "g"); g.append(node(doc, "line", { x1, y1, x2, y2 }), node(doc, "polyline", { points: `${hd(0.5)} ${x2},${y2} ${hd(-0.5)}` })); return g;
}
// Zeichenfläche: viewBox 960 × 520, Zeigegeräte (Maus, Finger, Stift). Liefert { svg, items, undo, clear, empty }. Die Fläche selbst ist nicht per Tastatur bedienbar (dafür das Textfeld).
export function drawCanvas(doc, { label, onChange = () => {} } = {}) {
  const svg = node(doc, "svg", { class: "board mini mem-canvas", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label, "touch-action": "none" });
  const layer = node(doc, "g", { class: "mem-ink", "aria-hidden": "true" }); svg.appendChild(layer);
  const items = []; let tool = "pen", live = null;
  const at = (ev) => { const r = svg.getBoundingClientRect(), k = r.width ? W / r.width : 1; return [Math.max(0, Math.min(W, Math.round((ev.clientX - r.left) * k))), Math.max(0, Math.min(H, Math.round((ev.clientY - r.top) * k)))]; };
  const draw = () => { layer.replaceChildren(...items.map((it) => itemNode(doc, it)), ...(live ? [itemNode(doc, live)] : [])); onChange(); };
  svg.addEventListener("pointerdown", (ev) => {
    if (items.length >= MAX_ITEMS) return;
    ev.preventDefault(); svg.setPointerCapture?.(ev.pointerId);
    const p = at(ev); live = tool === "pen" ? { t: "pen", p: [p] } : { t: tool, a: p, b: p }; draw();
  });
  svg.addEventListener("pointermove", (ev) => { if (!live) return; const p = at(ev); if (live.t === "pen") { if (live.p.length < MAX_POINTS) live.p.push(p); } else live.b = p; draw(); });
  const end = () => { if (!live) return; const it = live; live = null; const tiny = it.t === "pen" ? it.p.length < 2 : Math.hypot(it.b[0] - it.a[0], it.b[1] - it.a[1]) < 6; if (!tiny) items.push(it); draw(); };
  svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", () => { live = null; draw(); });
  return { svg, items, setTool: (t) => { tool = t; }, undo: () => { items.pop(); draw(); }, clear: () => { items.length = 0; draw(); }, empty: () => items.length === 0 };
}

// Überlagerung: Original blass (Rahmen gestrichelt), darüber das eigene Bild; beide in derselben viewBox.
export function overlay(doc, scene, label, mine) {
  const orig = miniBoard(doc, scene, label); orig.setAttribute("data-ui-label", ""); // der Name des Bilds ist Bedienung und wird übersetzt, der Inhalt der Tafel nicht (elfte Prüfung, C-6)
  if (mine) orig.classList.add("mem-orig"); // ohne eigenes Bild bleibt das Original voll sichtbar
  orig.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const wrap = doc.createElement("div"); wrap.className = "mem-stack"; wrap.append(orig);
  if (mine) { const copy = node(doc, "svg", { class: "board mini mem-mine", viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }); copy.append(mine.cloneNode(true)); wrap.append(copy); }
  return wrap;
}

// el: Behälter; ctx: { h, doc, translator }; onDone({ step, sig, hits, total }) speichert die Kachel.
export function renderMemoryDraw(el, ctx, lesson, { onDone = null, startStep = null } = {}) {
  const { h, doc } = ctx;
  const steps = drawSteps(lesson);
  if (!steps.length) { el.replaceChildren(h("p", { class: "meta", text: "Dafür braucht ein Schritt mindestens drei Kästen auf der Tafel." })); return null; }
  let index = steps.includes(startStep) ? startStep : steps[steps.length - 1]; // Standard: der letzte Schritt mit einer vollen Tafel
  const stage = h("div", { class: "mem-stage" });
  const start = (i) => {
    index = i;
    const parts = drawParts(lesson, i), canvas = drawCanvas(doc, { label: "Leere Tafel zum Zeichnen" });
    const note = h("textarea", { id: "mem-text", rows: "3", maxlength: "600" }), noteLabel = h("label", { for: "mem-text", class: "meta", text: "Oder schreib auf, was du erinnerst" });
    const toolBar = h("div", { class: "controls", role: "group", "aria-label": "Werkzeug" }, ...TOOLS.map(([id, text], k) => h("button", { type: "button", class: "chip", "aria-pressed": String(k === 0), "data-act": `mem-tool-${id}`, text,
      onclick: (ev) => { canvas.setTool(id); for (const b of ev.currentTarget.parentElement.querySelectorAll("button.chip")) b.setAttribute("aria-pressed", String(b === ev.currentTarget)); } })),
      h("button", { type: "button", "data-act": "mem-undo", text: "Rückgängig", onclick: () => canvas.undo() }), h("button", { type: "button", "data-act": "mem-clear", text: "Leeren", onclick: () => canvas.clear() }));
    const done = h("button", { type: "button", class: "primary", "data-act": "mem-done", text: "Fertig, Original darüberlegen", onclick: () => compare(i, parts, canvas.items.length ? canvas.svg.querySelector(".mem-ink") : null, note.value) });
    stage.replaceChildren(h("p", { class: "meta", text: "Zeichne das Gesamtbild dieses Schritts, so gut du es erinnerst, oder schreib es unten auf. Die Qualität spielt keine Rolle. Kein Zeitlimit." }), toolBar, canvas.svg, noteLabel, note, h("div", { class: "controls" }, done));
  };
  const compare = (i, parts, ink, text) => {
    const marks = new Map(), sentence = h("p", { class: "meta mem-sentence", role: "status" });
    const sc = sceneOf(lesson, i), gone = new Set(sc.elements.filter((e) => e.wrong).map((e) => e.id));
    const scene = { elements: sc.elements.filter((e) => e.type !== "label" && !gone.has(e.id) && !(e.type === "arrow" && (gone.has(e.from) || gone.has(e.to)))).map((e) => ({ ...e, accent: undefined, wrong: undefined })) };
    const rows = parts.map((p) => h("div", { class: "mem-part", role: "group", "aria-label": p.label }, h("strong", { translate: "no", text: p.label }), " ",
      ...MARKS.map(([key, label]) => h("button", { type: "button", class: "chip", "aria-pressed": "false", "data-act": `mem-${key}`, text: label,
        onclick: (ev) => { marks.set(p.id, key); for (const b of ev.currentTarget.parentElement.querySelectorAll("button.chip")) b.setAttribute("aria-pressed", String(b === ev.currentTarget)); finish.disabled = parts.some((x) => !marks.has(x.id)); } }))));
    const finish = h("button", { type: "button", class: "primary", "data-act": "mem-finish", text: "Auswerten", disabled: "", onclick: () => {
      const r = drawResult(parts, marks); sentence.textContent = drawSentence(r); finish.hidden = true; onDone?.({ step: i, sig: stepSig(lesson, i), ...r }); sentence.tabIndex = -1; sentence.focus?.();
    } });
    const mine = text.trim() ? h("p", { class: "meta mem-text", translate: "no", text: `Dein Text: ${text.trim().slice(0, 600)}` }) : null;
    stage.replaceChildren(h("p", { class: "meta", text: ink ? "Dein Bild (voll) liegt über dem Original (blass). Markiere selbst, was passt." : "Das ist das Original. Markiere selbst, was du in deinem Text hattest." }), overlay(doc, scene, ink ? "Original der Tafel, blass" : "Original der Tafel", ink), ...[mine].filter(Boolean), ...rows,
      h("div", { class: "controls" }, finish, h("button", { type: "button", "data-act": "mem-again", text: "Nochmals zeichnen", onclick: () => { start(i); stage.querySelector("button")?.focus?.(); } })), sentence);
    stage.querySelector(".mem-part button")?.focus?.();
  };
  const picker = stepPicker(h, lesson, steps, (i) => start(i), "mem-step");
  if (picker) picker.querySelector("select").value = String(index);
  el.replaceChildren(...[picker, stage].filter(Boolean));
  start(index);
  return { done: () => false };
}

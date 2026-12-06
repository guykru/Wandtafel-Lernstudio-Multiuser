// Lernhilfe «Tafel aus dem Kopf aufbauen» (Idee 5, Modus «Lernen»): Die Tafel eines Schritts ist leer, die Kästen liegen als Stapel daneben.
// Man setzt sie in der Reihenfolge, in der die Erklärung sie brachte; danach zeigt die Tafel, wo man abgewichen ist. Keine Note, kein Aufruf von Claude.
import { sceneOf } from "./schema.js";
import { stepLabel } from "./branch-view.js";
import { stepSig } from "./extras.js";
export { stepSig };
import { layoutScene } from "./scene.js";
import { miniBoard, elementNode, usedRows } from "./board-mini.js";

const SVG_NS = "http://www.w3.org/2000/svg", MAX_SLOTS = 6;
const named = (e) => (e?.type === "box" || e?.type === "icon") && String(e.label ?? "").trim() !== "";

// Kästen und Symbole eines Schritts in der Reihenfolge, in der sie erscheinen: geerbte zuerst, dann die ohne eigenen Satz, dann nach den Sätzen.
// Höchstens 6; ein Name, der zweimal vorkommt, nur beim ersten Mal (sonst wäre nicht eindeutig, welcher Platz gemeint ist).
export function rebuildOrder(lesson, index) {
  const step = lesson?.steps?.[index];
  if (!step || step.image || !Array.isArray(step.scene?.elements)) return [];
  // Defensiv (Prüfung 5.12. Abend, M8): ein roher, kaputter Schritt (Satz oder Element null) bricht nichts ab
  let sc; try { sc = sceneOf(lesson, index); } catch { return []; }
  const byId = new Map(sc.elements.filter((e) => named(e) && !e.wrong).map((e) => [e.id, e])); // ohne das falsche Bild eines Denkfehlers (Prüfung 6)
  // group: Kästen, die im selben Satz erscheinen, dürfen in beliebiger Reihenfolge gesetzt werden (Lerntest 1.12.2026)
  const ids = [], group = new Map(), push = (id, g) => { if (byId.has(id) && !ids.includes(id)) { ids.push(id); group.set(id, g); } };
  sc.carried.forEach((l, k) => { for (const id of l?.reveal ?? []) push(id, `c${k}`); });
  for (const id of sc.inherited) push(id, `i:${id}`);
  const lines = Array.isArray(step.lines) ? step.lines : [], said = new Set(lines.flatMap((l) => (Array.isArray(l?.reveal) ? l.reveal : [])));
  for (const e of step.scene.elements) if (e && !said.has(e.id)) push(e.id, `x:${e.id}`);
  lines.forEach((l, k) => { for (const id of Array.isArray(l?.reveal) ? l.reveal : []) push(id, `l${k}`); });
  const labels = new Set(), out = [];
  for (const id of ids) {
    const label = String(byId.get(id).label).trim(), key = label.toLowerCase();
    if (labels.has(key)) continue;
    labels.add(key); out.push({ id, label, group: group.get(id) });
    if (out.length >= MAX_SLOTS) break;
  }
  return out;
}
export const rebuildSteps = (lesson) => (lesson?.steps ?? []).map((_, i) => i).filter((i) => rebuildOrder(lesson, i).length >= 3);
// Wo jeder gesetzte Name landet: auf dem Feld seines Kastens, wenn dieser zur aktuellen Gruppe gehört, sonst auf dem ersten freien Feld der Gruppe.
export function assignRebuild(order, placed) {
  const fill = new Map();
  placed.forEach((name, k) => {
    const g = order[k]?.group, open = order.filter((o) => o.group === g && !fill.has(o.id));
    const target = open.find((o) => o.label === name) ?? open[0];
    if (target) fill.set(target.id, name);
  });
  return fill;
}
// Felder, auf die der nächste Name kommen kann
export const nextSlots = (order, placed) => { const fill = assignRebuild(order, placed), g = order[placed.length]?.group; return g === undefined ? [] : order.filter((o) => o.group === g && !fill.has(o.id)).map((o) => o.id); };
export const checkRebuild = (order, placed) => { const fill = assignRebuild(order, placed); return order.map((o) => ({ ok: fill.get(o.id) === o.label, expected: o.label })); };

function shuffled(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Eine Auswahl der Schritte (nur, wenn es mehr als einen gibt). Liefert das Feld oder null.
export function stepPicker(h, lesson, steps, onPick, id) {
  if (steps.length < 2) return null;
  const sel = h("select", { id, "aria-label": "Schritt" }, ...steps.map((i) => h("option", { value: String(i), text: `${stepLabel(lesson, i)}. ${lesson.steps[i].title ?? ""}`, translate: "no" })));
  sel.addEventListener("change", () => onPick(Number(sel.value)));
  return h("label", { class: "field" }, h("span", { text: "Schritt" }), sel);
}

// el: Behälter. ctx: { h, doc, translator }. goStep(i): öffnet den Schritt in der Lektion (die Erklärung läuft dort nochmals).
export function renderRebuild(el, ctx, lesson, { goStep = () => {}, rnd = Math.random, onDone = null, startStep = null } = {}) {
  const { h, doc } = ctx, tr = (t) => ctx.translator?.text?.(t) ?? t;
  const steps = rebuildSteps(lesson);
  if (!steps.length) { el.replaceChildren(h("p", { class: "meta", text: "Dafür braucht ein Schritt mindestens drei Kästen auf der Tafel." })); return null; }
  let index = steps.includes(startStep) ? startStep : steps[0], order = [], stack = [], placed = [], checked = false;
  const msg = h("p", { class: "msg", role: "status" }), boardBox = h("div", { class: "rebuild-board" }), stackRow = h("div", { class: "controls rebuild-stack", translate: "no" }), actions = h("div", { class: "controls" });
  const start = (i) => { index = i; order = rebuildOrder(lesson, i); stack = shuffled(order.map((o) => o.label), rnd); placed = []; checked = false; draw(); };
  function draw() {
    const slot = new Map(order.map((o, k) => [o.id, k])), fill = assignRebuild(order, placed), next = new Set(checked ? [] : nextSlots(order, placed));
    const gone = new Set(sceneOf(lesson, index).elements.filter((e) => e.wrong).map((e) => e.id)); // das falsche Bild eines Denkfehlers samt seinen Pfeilen bleibt weg
    const all = sceneOf(lesson, index).elements.filter((e) => e.type !== "label" && !gone.has(e.id) && !(e.type === "arrow" && (gone.has(e.from) || gone.has(e.to)))); // Notizen verrieten die Lösung
    // ohne Hervorhebung (accent): sie verriete den Platz und färbte richtige Kästen gelb wie falsche
    const scene = { elements: all.map((e) => (slot.has(e.id) ? { ...e, accent: undefined, wrong: undefined, label: fill.get(e.id) ?? "?", sub: undefined, ...(e.type === "box" ? { icon: undefined } : {}) } : { ...e, accent: undefined, wrong: undefined })) };
    const svg = miniBoard(doc, scene, tr("Tafel zum Aufbauen"), { extra: checked ? 34 : 0 });
    const res = checked ? checkRebuild(order, placed) : [];
    const boxes = new Map(layoutScene(scene).boxes.map((b) => [b.id, b]));
    for (const [id, k] of slot) {
      const g = elementNode(svg, id);
      if (!g) continue;
      if (!fill.has(id)) g.classList.add(next.has(id) ? "slot-next" : "slot-empty");
      if (!checked) continue;
      g.classList.add(res[k].ok ? "slot-ok" : "slot-bad");
      const b = boxes.get(id), t = doc.createElementNS(SVG_NS, "text");
      t.setAttribute("x", String(b.x + b.w / 2)); t.setAttribute("y", String(b.y + b.h + 24)); t.setAttribute("text-anchor", "middle");
      t.setAttribute("class", `slot-note${res[k].ok ? " ok" : ""}`); t.textContent = res[k].ok ? tr("stimmt") : `${tr("hier stand:")} ${res[k].expected}`;
      svg.appendChild(t);
    }
    // Pfeile erst kräftig, wenn beide Enden stehen
    for (const e of all) if (e.type === "arrow" && [e.from, e.to].some((x) => slot.has(x) && !fill.has(x))) elementNode(svg, e.id)?.classList.add("slot-wait");
    if (usedRows(scene.elements) >= 4 && checked) svg.setAttribute("viewBox", `0 0 960 ${520 + 34}`);
    boardBox.replaceChildren(svg);
    const hits = res.filter((r) => r.ok).length;
    msg.textContent = checked ? `${hits} von ${order.length} stehen an der richtigen Stelle.${hits < order.length ? " Gelb markiert ist, was die Erklärung anders hatte." : " Alles richtig."}`
      : placed.length === order.length ? `Alle ${order.length} gesetzt. Vergleiche mit der Erklärung.` : `Platz ${placed.length + 1} von ${order.length}: Welcher Kasten kam als Nächstes?`;
    stackRow.replaceChildren(...(checked ? [] : stack.filter((s) => !placed.includes(s)).map((s) => h("button", { type: "button", class: "quiet", text: s, onclick: () => { placed = [...placed, s]; draw(); focusNext(); } }))));
    actions.replaceChildren(...[
      !checked && placed.length === order.length ? h("button", { type: "button", class: "primary", "data-act": "rebuild-check", text: "Vergleichen", onclick: () => { checked = true; draw(); actions.querySelector("button")?.focus?.(); onDone?.({ step: index, sig: stepSig(lesson, index), hits: checkRebuild(order, placed).filter((r) => r.ok).length, total: order.length }); } }) : null,
      checked ? h("button", { type: "button", class: "primary", "data-act": "rebuild-play", text: "Erklärung nochmals abspielen", onclick: () => goStep(index) }) : null,
      placed.length ? h("button", { type: "button", "data-act": "rebuild-reset", text: "Neu beginnen", onclick: () => { start(index); focusNext(); } }) : null,
    ].filter(Boolean));
  }
  // Der Fokus bleibt im Bereich: auf dem nächsten Namen im Stapel oder dem Knopf «Vergleichen».
  const focusNext = () => (stackRow.querySelector("button") ?? actions.querySelector("button"))?.focus?.();
  const picker = stepPicker(h, lesson, steps, start, "rebuild-step");
  if (picker) picker.querySelector("select").value = String(index);
  el.replaceChildren(...[picker, boardBox, msg, stackRow, actions].filter(Boolean));
  start(index);
  return { done: () => checked };
}

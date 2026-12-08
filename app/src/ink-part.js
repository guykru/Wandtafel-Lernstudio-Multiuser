// «Selbst zeichnen» (Ideen-Paket 3, Idee 11): eigene Striche, Pfeile und Notizen auf der Tafel, je Schritt gespeichert
// (Extras der Lektion, über den Fingerabdruck des Schritts), in eigener Farbe, ein- und ausblendbar.
import { stepSig, inkOf, setInk, cleanExtras, MAX_INK_ITEMS } from "./extras.js";
import { hideFocused } from "./tabs.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const TOOLS = [["pen", "Stift"], ["arrow", "Pfeil"], ["note", "Notiz"], ["erase", "Radierer"]];
const node = (doc, tag, attrs = {}) => { const n = doc.createElementNS(SVG_NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); return n; };

const MAX_POINTS = 400; // so viele Punkte behält ein Strich (extras.js schneidet danach ab)
// Dünnt einen langen Strich gleichmässig aus, Anfang und Ende bleiben (Prüfung 6: vorher fiel das Ende des Strichs weg).
export function thin(p, max = MAX_POINTS) {
  if (p.length <= max) return p;
  return Array.from({ length: max }, (_, k) => p[Math.round((k * (p.length - 1)) / (max - 1))]);
}
function inkNode(doc, it) {
  let n;
  if (it.t === "pen") n = node(doc, "polyline", { points: it.p.map((p) => p.join(",")).join(" ") });
  else if (it.t === "arrow") {
    const [x1, y1] = it.a, [x2, y2] = it.b, ang = Math.atan2(y2 - y1, x2 - x1), hd = (d) => `${x2 - 16 * Math.cos(ang + d)},${y2 - 16 * Math.sin(ang + d)}`;
    n = node(doc, "g", {}); n.append(node(doc, "line", { x1, y1, x2, y2 }), node(doc, "polyline", { points: `${hd(0.5)} ${x2},${y2} ${hd(-0.5)}` }));
  } else { n = node(doc, "text", { x: it.x, y: it.y, class: "ink-note" }); n.textContent = it.text; }
  if (it.t !== "note") n.setAttribute("aria-hidden", "true");
  return n;
}
// Zeichnet die Elemente in eine Gruppe g.ink (ganz oben auf der Tafel).
export function renderInk(svg, items) {
  const doc = svg.ownerDocument;
  svg.querySelector("g.ink")?.remove();
  if (!items?.length) return null;
  const g = node(doc, "g", { class: "ink" }); // Notizen bleiben für Vorleseprogramme lesbar, Striche und Pfeile nicht
  items.forEach((it, k) => { const n = inkNode(doc, it); n.setAttribute("data-ink", String(k)); g.appendChild(n); });
  svg.appendChild(g);
  return g;
}

// index(): offener Schritt. pause(): hält die Wiedergabe an. say: Meldezeile. Liefert Knopf, Werkzeugleiste und show(i) für jeden Schrittwechsel.
export function inkPart(ctx, cur, lesson, { svg, index, pause, say }) {
  const { h, doc, state, keepSetting, changeExtras, extrasOf, messageOf } = ctx;
  let on = false, tool = "pen", items = [], sig = null, busy = null;
  const shown = () => state.settings.inkShow !== false;
  const save = async () => {
    if (!changeExtras || !cur.id) return;
    const mine = items.slice(), key = sig;
    try { await changeExtras(cur.id, (x) => setInk(x, key, mine)); } catch (e) { say(messageOf(e)); }
  };
  const paint = () => { if (on || shown()) renderInk(svg, items); else svg.querySelector("g.ink")?.remove(); }; // beim Zeichnen immer sichtbar; g.ink liegt über der Fangfläche
  const toolBtns = TOOLS.map(([k, label]) => h("button", { type: "button", "data-act": `ink-${k}`, "aria-pressed": String(k === tool), text: label, onclick: () => pick(k) }));
  const noteInput = h("input", { type: "text", "data-act": "ink-text", maxlength: "120", placeholder: "Text der Notiz", "aria-label": "Text der Notiz" });
  const showBox = h("input", { type: "checkbox", "data-act": "ink-show" });
  const clearBtn = h("button", { type: "button", "data-act": "ink-clear", text: "Alles löschen", onclick: () => { if (!items.length) return; items = []; paint(); save(); say("Deine Striche auf diesem Schritt sind gelöscht."); } });
  const undoBtn = h("button", { type: "button", "data-act": "ink-undo", text: "Letzten rückgängig", onclick: () => { if (!items.length) return; items = items.slice(0, -1); paint(); save(); say("Rückgängig gemacht."); } });
  const doneBtn = h("button", { type: "button", class: "primary", "data-act": "ink-done", text: "Fertig", onclick: () => stop(true) });
  const bar = h("div", { class: "ink-bar controls", role: "toolbar", "aria-label": "Selbst zeichnen" }, ...toolBtns, noteInput, undoBtn, clearBtn,
    h("label", { class: "check" }, showBox, "Meine Striche zeigen"), doneBtn);
  bar.hidden = true;
  const btn = h("button", { type: "button", "data-act": "ink", "aria-pressed": "false", text: "Zeichnen", title: "Selbst auf die Tafel zeichnen", onclick: () => (on ? stop(true) : start()) });
  function pick(k) {
    tool = k; for (const b of toolBtns) b.setAttribute("aria-pressed", String(b.getAttribute("data-act") === `ink-${k}`));
    svg.classList.toggle("ink-erase", k === "erase");
    if (k === "note") { noteInput.focus(); say("Schreib den Text und tippe auf die Tafel, wo die Notiz hin soll (oder Enter)."); }
  }
  // Bildschirm- in Tafel-Koordinaten
  const toBoard = (ev) => {
    const m = svg.getScreenCTM?.();
    if (m && doc.defaultView?.DOMPoint) { const p = new doc.defaultView.DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; }
    const r = svg.getBoundingClientRect(), vb = (svg.getAttribute("viewBox") ?? "0 0 960 520").split(/\s+/).map(Number);
    return [vb[0] + ((ev.clientX - r.left) / (r.width || 1)) * vb[2], vb[1] + ((ev.clientY - r.top) / (r.height || 1)) * vb[3]];
  };
  const full = () => { if (items.length < MAX_INK_ITEMS) return false; say(`Auf diesem Schritt ist kein Platz mehr (höchstens ${MAX_INK_ITEMS} Striche und Notizen). Radiere zuerst etwas weg.`); return true; };
  const placeNote = (at) => {
    const text = noteInput.value.trim();
    if (!text) { say("Schreib zuerst den Text der Notiz."); noteInput.focus(); return; }
    if (full()) return;
    items = [...items, { t: "note", x: at[0], y: at[1], text }]; noteInput.value = ""; paint(); save();
  };
  // Mit Enter: unten links, wo selten ein Kasten steht, jede weitere Notiz eine Zeile höher, nach 8 eine Spalte weiter (Prüfung 6: vorher auf dem ersten Kasten)
  const keyAt = () => { const vb = (svg.getAttribute("viewBox") ?? "0 0 960 520").split(/\s+/).map(Number), n = items.filter((i) => i.t === "note").length; return [(vb[0] || 0) + 24 + 170 * (Math.floor(n / 8) % 4), (vb[1] || 0) + (vb[3] || 520) - 20 - 34 * (n % 8)]; };
  noteInput.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); placeNote(keyAt()); } });
  showBox.addEventListener("change", () => { keepSetting?.({ inkShow: showBox.checked }); paint(); });
  const down = (ev) => {
    if (!on) return;
    if (tool === "erase") { const k = ev.target?.closest?.("[data-ink]")?.getAttribute("data-ink"); if (k !== null && k !== undefined) { items = items.filter((_, j) => j !== Number(k)); paint(); save(); } return; }
    if (busy || ev.button > 0 || ev.isPrimary === false) return; // ein zweiter Finger oder die rechte Maustaste beginnt keinen Strich
    ev.preventDefault();
    const at = toBoard(ev);
    if (tool === "note") { placeNote(at); return; }
    if (full()) return;
    busy = { t: tool, start: at, p: [at], id: ev.pointerId };
    svg.setPointerCapture?.(ev.pointerId);
  };
  const mine = (ev) => busy && (ev.pointerId === undefined || busy.id === undefined || ev.pointerId === busy.id);
  const move = (ev) => {
    if (!mine(ev)) return;
    const at = toBoard(ev);
    // nur der laufende Strich wird nachgeführt, nicht alles neu gezeichnet
    if (busy.t === "pen") { busy.p.push(at); if (busy.el?.isConnected) { busy.el.setAttribute("points", `${busy.el.getAttribute("points")} ${at.join(",")}`); return; } }
    else busy.p = [busy.start, at];
    const n = inkNode(doc, busy.t === "pen" ? { t: "pen", p: busy.p } : { t: "arrow", a: busy.start, b: at });
    if (busy.el?.isConnected) busy.el.replaceWith(n); else (svg.querySelector("g.ink") ?? svg.appendChild(node(doc, "g", { class: "ink" }))).appendChild(n);
    busy.el = n;
  };
  const cancel = (ev) => { if (!mine(ev)) return; busy = null; paint(); }; // abgebrochen (z. B. Geste des Systems): der Strich zählt nicht
  const up = (ev) => {
    if (!mine(ev)) return;
    const b = busy; busy = null;
    const at = ev && Number.isFinite(ev.clientX) ? toBoard(ev) : b.p.at(-1);
    const item = b.t === "pen" ? { t: "pen", p: thin([...b.p, at]).map(([x, y]) => [Math.round(x), Math.round(y)]) } : { t: "arrow", a: b.start.map(Math.round), b: at.map(Math.round) };
    const clean = cleanExtras({ ink: { k: [item] } }).ink?.k?.[0]; // zu kurz (ein Punkt) zählt nicht
    if (clean && (clean.t !== "arrow" || Math.hypot(clean.b[0] - clean.a[0], clean.b[1] - clean.a[1]) > 12)) { items = [...items, clean]; save(); }
    paint();
  };
  svg.addEventListener("pointerdown", down); svg.addEventListener("pointermove", move); svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", cancel);
  // Escape beendet das Zeichnen auch, wenn der Fokus nach einem Strich auf der Seite liegt (Prüfung 6)
  const onEsc = (ev) => {
    if (!on || !svg.isConnected) { doc.removeEventListener("keydown", onEsc); return; }
    if (ev.key !== "Escape" || ev.defaultPrevented || ev.target?.closest?.("dialog, [role='dialog'], details[open]")) return;
    ev.preventDefault(); stop(true);
  };
  function start() {
    pause(); on = true; doc.addEventListener("keydown", onEsc);
    svg.classList.add("inking");
    const pad = node(doc, "rect", { class: "ink-pad", x: -50, y: -50, width: 3000, height: 3000 }); // fängt Klicks ab, damit die Kästen nicht reagieren
    svg.querySelector("rect.ink-pad")?.remove(); svg.appendChild(pad);
    paint(); bar.hidden = false; btn.setAttribute("aria-pressed", "true"); showBox.checked = shown();
    pick(tool); if (tool !== "note") toolBtns[TOOLS.findIndex(([k]) => k === tool)]?.focus();
  }
  function stop(focus) {
    if (!on) return;
    on = false; busy = null; doc.removeEventListener("keydown", onEsc);
    svg.classList.remove("inking", "ink-erase"); svg.querySelector("rect.ink-pad")?.remove();
    bar.hidden = true; btn.setAttribute("aria-pressed", "false"); paint();
    if (focus) (btn.closest("details:not([open])")?.querySelector("summary") ?? btn).focus(); // «Zeichnen» steht im Menü «Mehr»: bei geschlossenem Menü auf dieses
  }
  // Schrittwechsel (die Tafel ist neu gezeichnet): Striche dieses Schritts zeigen; ein offenes Zeichnen endet.
  const show = (i) => {
    const s = stepSig(lesson, i), wasOn = on;
    if (on && s !== sig) stop(bar.contains(doc.activeElement));
    if (s !== sig) items = lesson.steps[i]?.image ? [] : inkOf(extrasOf?.(cur.id), s).slice(); // derselbe Schritt nochmals: der eigene Stand gilt (Speichern kann noch laufen)
    sig = s;
    hideFocused(doc, btn, !!lesson.steps[i]?.image || !changeExtras, btn.closest("details")?.querySelector("summary") ?? doc.body);
    if (wasOn && on) { svg.appendChild(svg.querySelector("rect.ink-pad") ?? node(doc, "rect", { class: "ink-pad", x: -50, y: -50, width: 3000, height: 3000 })); }
    paint();
  };
  bar.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); stop(true); } });
  return { btn, bar, show, active: () => on };
}

// Lernideen Paket 2, Ansichten (Mockups mockups/lernideen-paket-2/, Entscheid Guy 9.12.2026): Legende der Bildsprache, Vorhersage,
// Tafel wird leerer, Verwechsler-Training, Merkbild. Alles ohne innerHTML; Texte der KI und der Lektion nur als textContent.
import { ROLES, sceneOf } from "./schema.js";
import { rebuildOrder, rebuildSteps, stepPicker } from "./rebuild.js";
import { layoutScene } from "./scene.js";
import { miniBoard, elementNode } from "./board-mini.js";
import { keepTile } from "./practice-tiles.js";
import {
  predictOptions, addPrediction, addConfusion, settleConfusion, confusionRound, fadeLevelOf, setFadeLevel, fadeHidden, nextFadeLevel, sameLabel,
  FADE_LEVELS, mnemonicAllowed, buildMnemonicPrompt, parseMnemonic, setMnemonic, removeMnemonic, cleanLearn2,
} from "./lernideen.js";
import { noteConfuseError } from "./ideen4-view.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const ROLE_NAMES = { data: "Daten", process: "Prozess", person: "Mensch", risk: "Risiko" };
const ROLE_PATHS = { data: "M4 6c0-2 4-3 8-3s8 1 8 3-4 3-8 3-8-1-8-3zM4 6v12c0 2 4 3 8 3s8-1 8-3V6", process: "M3 7h12v10H3zM15 12h6M18 9l3 3-3 3", person: "M12 3a4 4 0 100 8 4 4 0 000-8zM4 21c0-5 4-7 8-7s8 2 8 7", risk: "M12 3L22 20H2zM12 10v5M12 18v.1" };

// Schreibt in die Extras einer Lektion, aber nicht in die einer inzwischen gelöschten (sonst bliebe ein verwaister Eintrag).
const alive = (ctx, cur) => !ctx.allLessons || ctx.allLessons().some((l) => l.id === cur.id);
const write = (ctx, cur, fn) => (alive(ctx, cur) ? Promise.resolve(ctx.changeExtras?.(cur.id, fn)) : Promise.resolve());

// Rollen, die in der Lektion vorkommen (in der Reihenfolge Daten, Prozess, Mensch, Risiko).
export const rolesIn = (lesson) => {
  const used = new Set();
  for (const st of lesson?.steps ?? []) for (const e of st?.scene?.elements ?? []) if (ROLES.includes(e?.role)) used.add(e.role);
  return ROLES.filter((r) => used.has(r));
};

// ---------- Feste Bildsprache: Legende über der Tafel (nur, wenn die Lektion Rollen nutzt und die Legende eingeschaltet ist) ----------
export function roleLegend(ctx, lesson) {
  const { h, doc, state, translator } = ctx, tr = (t) => translator?.text?.(t) ?? t;
  const roles = rolesIn(lesson);
  const box = h("div", { class: "role-legend", role: "group", "aria-label": tr("Legende der Bildsprache"), translate: "no" });
  for (const r of roles) {
    const svg = doc.createElementNS(SVG_NS, "svg"), p = doc.createElementNS(SVG_NS, "path");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); p.setAttribute("d", ROLE_PATHS[r]); svg.appendChild(p);
    box.appendChild(h("span", { class: `r-${r}` }, svg, h("span", { text: tr(ROLE_NAMES[r]) })));
  }
  box.hidden = !roles.length || state.settings?.roleLegend === false;
  return box;
}

// ---------- Vorhersage vor dem Schritt ----------
// gate(i) gehört in createPlayer (Option predict): liefert null (nichts fragen) oder eine Funktion, der die Wiedergabe «weiter» übergibt.
export function predictPart(ctx, cur, lesson, { focusTitle = () => {}, showText = () => {} } = {}) {
  const { h, doc, now } = ctx;
  const box = h("section", { class: "predict", id: "predict", "aria-labelledby": "predict-q", hidden: true });
  let resume = null, asked = new Set();
  const hide = () => { const had = box.contains(doc.activeElement); resume = null; box.hidden = true; box.replaceChildren(); if (had) focusTitle(); };
  const go = (hit, said) => {
    const r = resume, i = box.dataset.step ? Number(box.dataset.step) : -1;
    if (r) write(ctx, cur, (x) => addPrediction(x, i, hit, now?.() ?? new Date())).catch(() => {});
    hide(); r?.(said);
  };
  const gate = (i) => {
    if (!ctx.aid?.("predictOn") || asked.has(i) || cur.draft) return null;
    const opts = predictOptions(lesson, i);
    if (!opts) return null;
    asked.add(i);
    return (resumeFn) => {
      resume = resumeFn; box.dataset.step = String(i);
      let picked = null, writing = false;
      const q = h("p", { id: "predict-q", class: "predict-q", text: "Was glaubst du, wie geht es weiter?" });
      const list = h("div", { class: "predict-opts", role: "group", "aria-labelledby": "predict-q", translate: "no" });
      const input = h("textarea", { class: "predict-write", rows: "2", "aria-label": "Deine Vorhersage in einem Satz", maxlength: "300", hidden: true });
      const confirm = h("button", { type: "button", class: "primary", "data-act": "predict-ok", text: "Das ist meine Vorhersage", disabled: true });
      const sync = () => { confirm.disabled = writing ? !input.value.trim() : picked === null; };
      const buttons = opts.map((o, k) => h("button", { type: "button", "aria-pressed": "false", "data-act": "predict-opt", text: o.text, onclick: () => { picked = k; writing = false; input.hidden = true; buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === k))); sync(); } }));
      list.append(...buttons);
      const write = h("button", { type: "button", "data-act": "predict-write", text: "Lieber einen Satz schreiben", onclick: () => { writing = true; picked = null; buttons.forEach((b) => b.setAttribute("aria-pressed", "false")); input.hidden = false; input.focus?.(); sync(); } });
      input.addEventListener("input", sync);
      confirm.addEventListener("click", () => go(writing ? 2 : opts[picked]?.right ? 1 : 0));
      const skip = h("button", { type: "button", "data-act": "predict-skip", text: "Überspringen", onclick: () => { const r = resume; hide(); r?.(); } });
      box.replaceChildren(q, list, input, h("div", { class: "controls" }, confirm, write, skip), h("p", { class: "meta", text: "Ohne Bewertung, ohne Zeitdruck. Ausschalten kannst du es in den Einstellungen." }));
      showText(); // die Frage gehört in den Reiter «Erklärung»: ist ein anderer offen, wechselt die Ansicht dorthin
      box.hidden = false; buttons[0]?.focus?.({ preventScroll: false });
    };
  };
  return { box, gate, hide, active: () => !box.hidden };
}

// ---------- Tafel wird leerer ----------
const NOTE_BAD = "hier stand:";
export function fadePart(ctx, cur, lesson, { goStep = () => {} } = {}) {
  const steps = rebuildSteps(lesson);
  if (!steps.length) return null;
  const { h, doc, extrasOf, now } = ctx, tr = (t) => ctx.translator?.text?.(t) ?? t;
  const stage = h("div", {}), body = h("div", {}), msg = h("p", { class: "msg", role: "status" });
  const box = h("details", { id: "fade", class: "selftest" }, h("summary", { text: "Tafel wird leerer" }),
    h("p", { class: "meta", text: "Bei jeder Wiederholung fehlt mehr: erst zwei Beschriftungen, dann ein Drittel der Kästen, dann die Hälfte, am Ende die ganze Tafel. Du ergänzt, was fehlt. Die Stufe steigt nur, wenn du es ohne Hilfe konntest, und sinkt nie von allein. Keine Note." }), stage, body, msg);
  let index = steps[0], checked = false, helped = false, picker = null;
  const levelNow = () => fadeLevelOf(extrasOf(cur.id));
  box.noRecommend = () => false;
  const draw = ({ focus = false } = {}) => {
    const order = rebuildOrder(lesson, index), level = levelNow(), gone = new Set(fadeHidden(order, level));
    const all = sceneOf(lesson, index).elements.filter((e) => e.type !== "label" && !e.wrong);
    const gapNo = new Map(order.filter((o) => gone.has(o.id)).map((o, k) => [o.id, k + 1])); // Nummer der Lücke, passend zu den Feldern darunter
    const scene = { elements: all.map((e) => (gone.has(e.id) ? { ...e, accent: undefined, label: `${gapNo.get(e.id)}?`, sub: undefined, ...(e.type === "box" ? { icon: undefined } : {}) } : { ...e, accent: undefined })) };
    const svg = miniBoard(doc, scene, tr("Tafel mit Lücken"));
    for (const id of gone) elementNode(svg, id)?.classList.add("fade-gap");
    const inputs = order.filter((o) => gone.has(o.id)).map((o, k) => ({ o, input: h("input", { type: "text", autocomplete: "off", "data-id": o.id, "aria-label": `${tr("Fehlende Beschriftung")} ${k + 1} ${tr("von")} ${gone.size}` }) }));
    const bar = h("span", { class: "fade-steps", role: "img", "aria-label": `${tr("Stufe")} ${level} ${tr("von")} ${FADE_LEVELS}` }, ...Array.from({ length: FADE_LEVELS }, (_, k) => h("i", { class: k < level ? "on" : "" })), h("span", { class: "meta", text: `${tr("Stufe")} ${level} ${tr("von")} ${FADE_LEVELS}` }));
    const rows = inputs.map(({ input }, k) => h("label", {}, h("span", { text: `${tr("Lücke")} ${k + 1}` }), input));
    const fields = h("div", { class: "fade-fields", translate: "no" }, ...rows);
    const check = h("button", { type: "button", class: "primary", "data-act": "fade-check", text: "Prüfen", onclick: () => finish() });
    const show = h("button", { type: "button", "data-act": "fade-show", text: "Alles zeigen", onclick: () => { helped = true; for (const { o, input } of inputs) input.value = o.label; finish(); } });
    const back = h("button", { type: "button", "data-act": "fade-back", text: "Eine Stufe zurück", disabled: level <= 1, onclick: async () => {
      try { await write(ctx, cur, (x) => setFadeLevel(x, level - 1, now?.() ?? new Date())); } catch (e) { msg.textContent = ctx.messageOf?.(e) ?? ""; return; }
      helped = false; checked = false; draw({ focus: true });
    } });
    const bar2 = h("div", { class: "controls" }, check, show, back);
    function finish() {
      if (checked) return;
      checked = true;
      const res = inputs.map(({ o, input }) => ({ o, input, ok: sameLabel(input.value, o.label) }));
      const boxes = new Map(layoutScene(scene).boxes.map((b) => [b.id, b]));
      if (res.some((r) => !r.ok)) { const vb = svg.getAttribute("viewBox").split(" ").map(Number); svg.setAttribute("viewBox", `0 0 ${vb[2]} ${vb[3] + 34}`); } // Platz für «hier stand:» unter den Kästen
      res.forEach((r, k) => {
        r.input.disabled = true; r.input.classList.add(r.ok ? "ok" : "bad"); r.input.setAttribute("aria-invalid", String(!r.ok));
        if (!r.ok) rows[k].append(h("span", { class: "meta", translate: "no", text: `${tr(NOTE_BAD)} ${r.o.label}` })); // auch für Vorleseprogramme: die Lösung steht als Text unter dem Feld
        const g = elementNode(svg, r.o.id), b = boxes.get(r.o.id);
        if (g && !r.ok && b) { const t = doc.createElementNS(SVG_NS, "text"); t.setAttribute("x", String(b.x + b.w / 2)); t.setAttribute("y", String(b.y + b.h + 22)); t.setAttribute("text-anchor", "middle"); t.setAttribute("class", "slot-note"); t.textContent = `${tr(NOTE_BAD)} ${r.o.label}`; svg.appendChild(t); }
      });
      const hits = res.filter((r) => r.ok).length, allRight = hits === res.length, sure = allRight && !helped, up = nextFadeLevel(level, allRight, helped);
      write(ctx, cur, (x) => (up !== level ? setFadeLevel(x, up, now?.() ?? new Date()) : x)).catch(() => {});
      keepTile(ctx, cur, "fade", { hits, total: res.length });
      msg.textContent = sure ? (up > level ? `${hits} von ${res.length} stimmen. Nächstes Mal fehlt mehr (Stufe ${up}).` : `${hits} von ${res.length} stimmen. Das ist die letzte Stufe.`) : `${hits} von ${res.length} stimmen. Die Stufe bleibt, bis du es ohne Hilfe konntest.`;
      if (!sure) helped = true; // «Nochmals» nach einem Fehler oder gezeigter Lösung ist Abschreiben: es hebt die Stufe nicht
      const again = h("button", { type: "button", class: "primary", "data-act": "fade-again", text: "Nochmals", onclick: () => { checked = false; draw({ focus: true }); } });
      const play = h("button", { type: "button", "data-act": "fade-play", text: "Erklärung nochmals abspielen", onclick: () => goStep(index) });
      bar2.replaceChildren(again, play); again.focus?.();
    }
    body.replaceChildren(bar, svg, fields, bar2);
    msg.textContent = `${gone.size === 1 ? "Eine Beschriftung fehlt" : `${gone.size} Beschriftungen fehlen`}. Ergänze, was fehlt.`;
    if (focus) inputs[0]?.input.focus?.();
  };
  box.addEventListener("toggle", () => {
    if (!box.open || body.firstChild) return;
    picker = stepPicker(h, lesson, steps, (i) => { index = i; checked = false; helped = false; draw(); }, "fade-step"); // einmal gebaut: bleibt beim Wechsel stehen (Fokus)
    if (picker) { picker.querySelector("select").value = String(index); stage.replaceChildren(picker); }
    draw();
  });
  return box;
}

// ---------- Verwechsler-Training ----------
export function confusePart(ctx, cur, lesson) {
  const { h, extrasOf, now } = ctx;
  const body = h("div", {}), msg = h("p", { class: "msg", role: "status" });
  const box = h("details", { id: "confuse", class: "selftest" }, h("summary", { text: "Verwechsler-Training" }),
    h("p", { class: "meta", text: "Zweimal richtig, und das Paar verschwindet. Eine Unterscheidung pro Bildschirm." }), body, msg);
  let round = [], at = 0, right = 0, counted = new Set(); // counted: Paare, die in dieser Sitzung schon zählten («Nochmals» direkt danach ist kein zweiter Treffer)
  const empty = () => { body.replaceChildren(h("p", { class: "empty", text: "Noch nichts vertauscht. Wählst du im Multiple Choice eine falsche Antwort, erscheint sie hier mit der richtigen." })); msg.textContent = ""; };
  const show = () => {
    if (at >= round.length) {
      const done = h("p", { class: "selftest-done", role: "status", tabindex: "-1", text: `${right} von ${round.length} richtig.` });
      const again = (cleanLearn2(extrasOf(cur.id).learn2).confusions ?? []).length ? h("button", { type: "button", "data-act": "confuse-again", text: "Nochmals", onclick: () => start() }) : null;
      body.replaceChildren(...[done, again].filter(Boolean)); done.focus?.(); msg.textContent = "";
      keepTile(ctx, cur, "confuse", { hits: right, total: round.length });
      return;
    }
    const c = round[at], sides = Math.random() < 0.5 ? [c.wrong, c.right] : [c.right, c.wrong];
    const q = h("p", { class: "mc-q hand", translate: "no", text: c.q }), count = h("p", { class: "meta", text: `Paar ${at + 1} von ${round.length}` });
    const pair = h("div", { class: "confuse-pair", role: "group", "aria-label": "Welche Antwort passt?", "data-ui-label": "", translate: "no" }); // data-ui-label: der Name der Gruppe wird übersetzt, die Antworten nicht (elfte Prüfung, C-6)
    const bar = h("div", { class: "controls" });
    const buttons = sides.map((t) => h("button", { type: "button", text: t, onclick: (ev) => {
      if (ev?.detail > 1) return;
      const ok = t === c.right;
      buttons.forEach((b, k) => { b.disabled = true; if (sides[k] === c.right) b.setAttribute("data-state", "right"); });
      if (!ok) buttons.find((b) => b.textContent === t)?.setAttribute("data-state", "wrong");
      if (ok) right++;
      if (!counted.has(c.q)) { counted.add(c.q); write(ctx, cur, (x) => settleConfusion(x, c.q, ok, now?.() ?? new Date())).catch(() => {}); }
      noteConfuseError(ctx, cur, lesson, c, t, ok); // Fehlerheft (vierte Ideenrunde)
      msg.textContent = ok ? "Richtig." : `Nicht richtig. Richtig ist: ${c.right}.`;
      const diff = c.why ? h("p", { class: "confuse-diff", translate: "no", text: c.why }) : null;
      const next = h("button", { type: "button", class: "primary", "data-act": "confuse-next", text: at + 1 < round.length ? "Nächstes Paar" : "Ergebnis zeigen", onclick: (e2) => { if (e2?.detail > 1) return; at++; show(); } });
      bar.replaceChildren(next); if (diff) body.insertBefore(diff, bar); next.focus?.();
    } }));
    pair.append(...buttons);
    body.replaceChildren(count, q, pair, bar); msg.textContent = ""; buttons[0]?.focus?.();
  };
  const start = () => { round = confusionRound(extrasOf(cur.id).learn2, Math.random, 6); at = 0; right = 0; if (!round.length) empty(); else show(); };
  box.addEventListener("toggle", () => { if (!box.open) { counted = new Set(); return; } if (!body.firstChild || body.querySelector(".empty")) start(); });
  return box;
}
// Aus dem Multiple Choice: eine falsche Antwort wird zum Paar (Frage, gewählte, richtige Antwort).
export function noteConfusion(ctx, cur, x, chosenText) {
  if (!ctx.aid?.("aidConfuse") || !x?.q || !chosenText) return;
  const right = x.options?.[x.correct];
  if (!right || right === chosenText) return;
  write(ctx, cur, (e) => addConfusion(e, { q: x.q, wrong: chosenText, right, why: x.why ?? "" }, ctx.now?.() ?? new Date())).then(() => cur.tilesRefresh?.(), () => {});
}

// ---------- Merkbild (Karteikarten) ----------
const wanted = (ctx) => mnemonicAllowed(ctx.state?.settings, { clear: !!ctx.clearMode?.(), calm: !!ctx.calmOn?.() || ctx.state?.settings?.kidsLiteral === true });
export function mnemonicNode(ctx, cur, lesson, card, key) {
  const { h, doc, sample, extrasOf, languageOf, messageOf } = ctx;
  if (!wanted(ctx) || !key || !card) return null;
  const root = h("div", { class: "mnemonic", hidden: true }), msg = h("p", { class: "msg", role: "status" });
  const stored = () => cleanLearn2(extrasOf(cur.id).learn2).mnemonics?.[key] ?? null;
  const textOf = (side) => (typeof side === "string" ? side : side?.text ?? "");
  let busy = false;
  const draw = (focusAct = "") => {
    const m = stored();
    if (!m) {
      const b = sample ? h("button", { type: "button", "data-act": "mnemonic-ask", text: "Merkbild vorschlagen", onclick: () => make() }) : null;
      root.replaceChildren(...[b, msg].filter(Boolean)); root.hidden = !b; if (focusAct) b?.focus?.(); return;
    }
    const board = miniBoard(doc, { elements: m.elements }, "Merkbild"), hint = h("p", { translate: "no", text: m.hint });
    const again = sample ? h("button", { type: "button", "data-act": "mnemonic-again", text: "Anderes Bild", onclick: () => make() }) : null;
    const del = h("button", { type: "button", "data-act": "mnemonic-hide", text: "Nicht für diese Karte", onclick: async () => {
      try { await write(ctx, cur, (x) => removeMnemonic(x, key)); } catch (e) { msg.textContent = messageOf(e); return; }
      draw("ask");
    } });
    root.replaceChildren(h("p", { class: "meta", text: "Eselsbrücke zum Auswendiglernen, kein Teil der Erklärung" }), board, hint, h("div", { class: "controls" }, ...[again, del].filter(Boolean)), msg); root.hidden = false;
    if (focusAct) (again ?? del).focus?.();
  };
  async function make() {
    if (busy || !sample || doc.documentElement.classList.contains("kids-locked")) return;
    busy = true; msg.textContent = "Die KI zeichnet ein Merkbild …";
    const had = root.contains(doc.activeElement);
    try {
      const r = await sample(buildMnemonicPrompt({ front: textOf(card.front), back: textOf(card.back), title: lesson.title, lesson, profile: ctx.profile?.(lesson), language: languageOf(lesson) }), { modelTier: "default", cache: false, usage: "Merkbild" });
      const m = parseMnemonic(r?.text);
      if (!m) { msg.textContent = "Daraus ist kein brauchbares Bild geworden. Versuch es nochmals."; return; }
      await write(ctx, cur, (x) => setMnemonic(x, key, m)); msg.textContent = ""; draw(had ? "again" : "");
    } catch (e) { msg.textContent = messageOf(e); } finally { busy = false; }
  }
  draw();
  return root;
}

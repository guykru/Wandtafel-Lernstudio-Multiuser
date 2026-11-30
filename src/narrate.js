// Erzählmodus (30.11.2026): Die Tafel folgt dem gesprochenen Wort, Text und Tafel sind sichtbar verknüpft.
// story: mit Bewegung (Strich, Zeiger, Kamera, fliegendes Wort). calm: ohne jede Bewegung, Satz als Notiz am Element.
// classic: wie bisher (pro Satz). Was an der Tafel zusätzlich entsteht (Notiz, Nummern, Kamera …), steht in narrate-board.js.
import { wordsOf, findWord } from "./word-sync.js";
import { reveal, revealQuiet, pointAt } from "./scene.js";
import { playAnim } from "./anim.js";
import { createBoard } from "./narrate-board.js";

export const NARRATIONS = ["story", "calm", "classic"];
// Wirksamer Modus: unbekannt → story; bei «Ruhiger Darstellung» oder «Bewegung reduzieren» wird story zu calm.
export function effectiveNarration(value, { calm = false, reduced = false } = {}) {
  const m = NARRATIONS.includes(value) ? value : "story";
  return m === "story" && (calm || reduced) ? "calm" : m;
}

export const TINTS = 6; // Farbtöne der Verknüpfung (styles.css: --tint-1 … --tint-6)
export const labelOf = (e) => String((e?.type === "label" ? e.text : e?.label) ?? "");

// Plan eines Schritts: je Satz, bei welchem Wort jedes Element erscheint (-1: am Satzanfang),
// welche Wörter verknüpft sind und welcher Farbton zu welchem Element gehört.
export function planStep(step, elements) {
  const byId = new Map((elements ?? []).map((e) => [e.id, e]));
  const tints = new Map();
  const lines = (step?.lines ?? []).map((l) => {
    const words = wordsOf(l.text);
    const at = {}, links = [];
    for (const id of l.reveal ?? []) {
      const e = byId.get(id);
      if (!e || id in at) continue;
      const m = findWord(labelOf(e), words);
      at[id] = m ? m.at : -1;
      if (m) { links.push({ id, at: m.at, len: m.len }); if (!tints.has(id)) tints.set(id, (tints.size % TINTS) + 1); }
    }
    return { text: String(l.text ?? ""), words, at, links, focus: l.focus ?? null, anim: l.anim ?? null };
  });
  return { lines, tints, byId };
}

// Teilt einen Absatz in Wörter (span.w mit data-w), ohne den Text zu ändern; Begriffs-Knöpfe bleiben Knöpfe.
// Ein Wort, das über eine Knopfgrenze reicht, besteht aus mehreren Stücken mit derselben Nummer.
function wrapWords(p, words) {
  const doc = p.ownerDocument;
  const walker = doc.createTreeWalker(p, 4); // nur Textknoten
  const nodes = []; for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
  const spans = words.map(() => []);
  let off = 0, wi = 0;
  for (const n of nodes) {
    const text = n.nodeValue, start = off, end = off + text.length;
    off = end;
    const frag = doc.createDocumentFragment();
    let at = start;
    while (wi < words.length && words[wi].start < end) {
      const w = words[wi], a = Math.max(w.start, start), b = Math.min(w.end, end);
      if (a > at) frag.appendChild(doc.createTextNode(text.slice(at - start, a - start)));
      const s = doc.createElement("span");
      s.className = "w"; s.setAttribute("data-w", String(wi)); s.textContent = text.slice(a - start, b - start);
      frag.appendChild(s); spans[wi].push(s); at = b;
      if (w.end <= end) wi++; else break;
    }
    if (at < end) frag.appendChild(doc.createTextNode(text.slice(at - start)));
    n.replaceWith(frag);
  }
  return spans;
}

const byId = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
const visible = (g) => !!g && !g.classList.contains("hidden") && !g.classList.contains("gone");

// mode(): gewählte Einstellung; tr: Übersetzung für Texte an der Tafel; onReplay(k): Satz k nochmals sprechen (calm).
export function createNarrator({ svg, textEl, mode = () => "classic", tr = (t) => t, onReplay = () => {} }) {
  const doc = svg.ownerDocument, win = doc.defaultView;
  let plan = null, now = "classic", cur = -1, spans = [], said = [], shown = new Set(), aim = null, replaying = false, flowWaiting = null;
  const board = createBoard({ svg, textEl, tr, onReplay: (k) => onReplay(k), lineOf: (id) => lineOf(id) });
  const resolve = () => effectiveNarration(mode(), { calm: !!doc.documentElement?.classList.contains("calm"), reduced: !!win?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches });
  // Satz, in dem ein Element erscheint (für «nochmals anhören»).
  const lineOf = (id) => (plan ? plan.lines.findIndex((L) => id in L.at) : -1);

  const unsay = () => { for (const s of said) s.classList.remove("said"); said = []; };
  function say(k, w) {
    unsay();
    said = spans[k]?.[w] ?? [];
    for (const s of said) s.classList.add("said");
  }
  // Was im Satz k bis und mit Wort w erscheinen soll und noch nicht dasteht: zuerst Kästen, dann Pfeile mit sichtbaren Enden.
  function due(k, w, all = false) {
    const L = plan.lines[k], out = [];
    const ready = (id) => !shown.has(`${k}:${id}`) && (all || L.at[id] <= w); // je Satz einmal (ein späterer Satz darf ein verblasstes Element wieder zeigen)
    for (const id of Object.keys(L.at)) if (plan.byId.get(id)?.type !== "arrow" && ready(id)) out.push(id);
    for (const id of Object.keys(L.at)) {
      const e = plan.byId.get(id);
      if (e?.type !== "arrow" || !ready(id)) continue;
      const end = (x) => out.includes(x) || visible(byId(svg, x));
      if (all || (end(e.from) && end(e.to))) out.push(id);
    }
    return out;
  }
  // live: im Takt der Stimme; quiet: ohne Zeichnen (Spulen, show) – was schon dasteht, wird nicht nochmals gezeichnet.
  function appear(k, w, rest, live = true, quiet = false) {
    const fresh = due(k, w, !live);
    if (!fresh.length) return fresh;
    for (const id of fresh) shown.add(`${k}:${id}`);
    (quiet ? revealQuiet : reveal)(svg, fresh);
    board.appeared(fresh, { k, w, rest, live });
    return fresh;
  }
  // Satz k mit allem fertig zeigen (der nächste Satz beginnt oder der Schritt endet).
  function finish(k, quiet = false) { if (k >= 0 && k < plan.lines.length) appear(k, Infinity, 0, false, quiet); }
  // Zeiger: zum zuletzt erschienenen Element des Satzes, mit focus dorthin, sobald es dasteht.
  function point(k, fresh = []) {
    const L = plan.lines[k];
    const last = fresh.filter((id) => plan.byId.get(id)?.type !== "arrow").at(-1) ?? fresh.at(-1) ?? null;
    const f = L.focus && visible(byId(svg, L.focus)) ? L.focus : null;
    const target = f ?? last ?? (now === "story" ? aim : null);
    if (target !== aim || (target && !svg.querySelector("g.pointer:not(.hidden)"))) { aim = target; pointAt(svg, target); board.pointer(target); }
  }
  // Die Animation «flow» läuft über den Satzteil ab dem Wort, bei dem ihre Pfeile dastehen.
  function tryFlow(rest) {
    const a = flowWaiting;
    if (!a) return;
    const along = Array.isArray(a.along) ? a.along : [];
    if (!along.every((id) => visible(byId(svg, id)))) return;
    flowWaiting = null;
    playAnim(svg, a, { span: now === "story" ? rest : undefined });
  }

  // Hervorheben: Maus oder Fokus auf dem Wort → Element, und umgekehrt.
  function light(id, on) {
    if (!plan || !id || !plan.tints.has(id)) return;
    byId(svg, id)?.classList.toggle("linked", on);
    for (const s of textEl.querySelectorAll("[data-link]")) if (s.getAttribute("data-link") === id) s.classList.toggle("linked", on);
  }
  const fromText = (ev) => ev.target?.closest?.("[data-link]") ?? (ev.target?.matches?.("button") ? ev.target.querySelector("[data-link]") : null);
  const fromBoard = (ev) => ev.target?.closest?.("[data-el]");
  for (const [type, on] of [["mouseover", true], ["mouseout", false], ["focusin", true], ["focusout", false]]) {
    textEl.addEventListener(type, (ev) => light(fromText(ev)?.getAttribute("data-link"), on));
    svg.addEventListener(type, (ev) => light(fromBoard(ev)?.getAttribute("data-el"), on));
  }

  return {
    // Neuer Schritt (nach dem Zeichnen und dem Text): Plan, Farbtöne, Wörter.
    prepare(step, elements, image = false) {
      board.reset();
      cur = -1; spans = []; said = []; shown = new Set(); aim = null; replaying = false; flowWaiting = null;
      now = image ? "classic" : resolve();
      if (now === "classic") { plan = null; svg.removeAttribute("data-narr"); return; }
      svg.setAttribute("data-narr", now);
      plan = planStep(step, elements);
      for (const [id, n] of plan.tints) byId(svg, id)?.classList.add("tinted", `tint-${n}`);
      spans = [...textEl.children].map((p, k) => (plan.lines[k] ? wrapWords(p, plan.lines[k].words) : []));
      plan.lines.forEach((L, k) => {
        for (const { id, at, len } of L.links) for (let j = at; j < at + len; j++) for (const s of spans[k]?.[j] ?? []) s.classList.add("link", `tint-${plan.tints.get(id)}`), s.setAttribute("data-link", id);
      });
      board.prepare(plan, now);
    },
    active: () => !!plan,
    mode: () => now,
    // Sätze vor «upto» stehen schon (Spulen, Sprung, show): ohne Takt, Nummern in ihrer Reihenfolge.
    quiet(upto) {
      if (!plan) return;
      for (let k = 0; k < Math.min(upto, plan.lines.length); k++) finish(k, true);
    },
    // Satz k beginnt: was davor kam, steht ganz; Elemente ohne Wort erscheinen jetzt.
    line(k) {
      if (!plan) return;
      for (let j = 0; j < k; j++) finish(j);
      cur = k; replaying = false; flowWaiting = null;
      const L = plan.lines[k];
      if (!L) return;
      say(k, -1);
      board.line(k, L);
      if (L.anim?.type === "flow") flowWaiting = L.anim;
      else if (L.anim) playAnim(svg, L.anim);
      const fresh = appear(k, -1, undefined);
      tryFlow(undefined);
      point(k, fresh);
    },
    // Wort w im Satz k wird gesprochen. rest: geschätzte Zeit bis Satzende (ms).
    word(k, w, rest) {
      if (!plan || k !== cur) return;
      say(k, w);
      const fresh = replaying ? [] : appear(k, w, rest);
      if (!replaying) tryFlow(rest);
      board.word(k, w, rest, fresh);
      if (fresh.length) point(k, fresh);
    },
    // Satz k nochmals sprechen (calm): an der Tafel ändert sich nichts ausser Notiz und fettem Wort.
    replay(k) { if (!plan || !plan.lines[k]) return; cur = k; replaying = true; say(k, -1); board.line(k, plan.lines[k], true); },
    // Schritt zu Ende (oder nach dem Nochmals-Sprechen): alles steht, kein Wort mehr fett.
    end() {
      if (!plan) return;
      if (!replaying) for (let j = 0; j < plan.lines.length; j++) finish(j);
      unsay(); cur = -1; replaying = false; flowWaiting = null;
      board.end();
    },
    // Nach onStep der Ansicht: anklickbare Elemente beschriften (calm).
    afterStep() { if (plan) board.label(); },
    stop() { unsay(); board.stop(); },
  };
}

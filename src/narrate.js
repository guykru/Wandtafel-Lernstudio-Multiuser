// Erzählmodus (30.11.2026): Die Tafel folgt dem gesprochenen Wort, Text und Tafel sind sichtbar verknüpft.
// story: mit Bewegung (Strich, aktive Kreide, fliegendes Wort). calm: ohne jede Bewegung, Satz als Notiz am Element.
// classic: wie bisher (pro Satz). Was an der Tafel zusätzlich entsteht (Notiz, Kreide, Flug …), steht in narrate-board.js.
import { wordsOf, findWordBy } from "./word-sync.js";
import { reveal, revealQuiet, pointAt, keepVisible } from "./scene.js";
import { playAnim } from "./anim.js";
import { createBoard } from "./narrate-board.js";

export const NARRATIONS = ["story", "calm", "classic"];
// Wirksamer Modus: unbekannt → story; bei «Ruhiger Darstellung», «Bewegung reduzieren» oder ausgeschalteten Animationen (still) wird story zu calm.
export function effectiveNarration(value, { calm = false, reduced = false, still = false } = {}) {
  const m = NARRATIONS.includes(value) ? value : "story";
  return m === "story" && (calm || reduced || still) ? "calm" : m;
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
    const at = Object.create(null), links = [], taken = new Set(); // ohne Prototyp: ids wie «constructor» sind gewöhnliche Schlüssel
    const ids = [...new Set(l.reveal ?? [])].filter((id) => byId.has(id));
    for (const id of ids) at[id] = -1;
    // Ein Wort gehört nur einem Element: zuerst ganze Treffer (genau, dann Wortanfang), der Rückgriff aufs erste Wort nur bei freien Wörtern.
    for (const how of ["exact", "prefix", "first"]) {
      for (const id of ids) {
        if (at[id] >= 0) continue;
        const m = findWordBy(how, labelOf(byId.get(id)), words, taken);
        if (!m) continue;
        at[id] = m.at; links.push({ id, at: m.at, len: m.len });
        for (let j = m.at; j < m.at + m.len; j++) taken.add(j);
      }
    }
    links.sort((p, q) => p.at - q.at);
    // Erwähnungen: Wörter, die ein anderes Element der Tafel beim Namen nennen (die Kreide zeigt dann dorthin, wenn es schon dasteht).
    const mentions = [];
    // Nur ganze Wörter und Namen ab 4 Zeichen (sonst träfe «Host» auch «Hostname»); nicht, wenn der Satz ein eigenes Zeigeziel (focus) hat.
    for (const [id, e] of l.focus ? [] : byId) {
      if (e.type === "arrow" || ids.includes(id) || labelOf(e).trim().length < 4) continue;
      const m = findWordBy("exact", labelOf(e), words, taken);
      if (!m) continue;
      mentions.push({ id, at: m.at, len: m.len });
      for (let j = m.at; j < m.at + m.len; j++) taken.add(j);
    }
    mentions.sort((p, q) => p.at - q.at);
    for (const { id } of links) if (!tints.has(id)) tints.set(id, (tints.size % TINTS) + 1);
    return { text: String(l.text ?? ""), words, at, links, mentions, focus: l.focus ?? null, anim: l.anim ?? null };
  });
  return { lines, tints, byId };
}

// Teilt einen Absatz in Wörter (span.w mit data-w), ohne den Text zu ändern; Begriffs-Knöpfe bleiben Knöpfe.
// Ein Wort, das über eine Knopfgrenze reicht, besteht aus mehreren Stücken mit derselben Nummer.
function wrapWords(p, words) {
  const doc = p.ownerDocument;
  const walker = doc.createTreeWalker(p, 4); // nur Textknoten
  const nodes = []; for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!n.parentElement?.closest?.("[data-extra]")) nodes.push(n); // eingefügte Zusätze wie «veraltet» sind keine gesprochenen Wörter
  const spans = words.map(() => []);
  // Nur der Kern eines Worts kommt in den span: Satzzeichen, Anführungszeichen und Klammern davor und danach bleiben
  // gewöhnlicher Text (sonst trug «Wahrnehmung.» den Unterstrich bis über den Punkt). Ein Wort nur aus Zeichen bleibt ganz.
  words = words.map((w) => {
    const lead = /^[\p{P}\p{S}]*/u.exec(w.text ?? "")[0].length, trail = /[\p{P}\p{S}]*$/u.exec(w.text ?? "")[0].length;
    return lead + trail >= (w.text ?? "").length || w.text === undefined ? w : { ...w, start: w.start + lead, end: w.end - trail };
  });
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
const boardsOf = new WeakMap(); // Dokument → Tafeln mit Fokus-Lauschern

// now: Uhr in ms (für Tests; die Fahrt der Kreide läuft wie ihr CSS-Übergang nach der Uhrzeit, nicht nach Bildern).
export function createNarrator({ svg, textEl, mode = () => "classic", tr = (t) => t, onReplay = () => {}, chalk, now: clock = () => Date.now() }) {
  const doc = svg.ownerDocument, win = doc.defaultView;
  let plan = null, now = "classic", cur = -1, spans = [], said = [], shown = new Set(), mentioned = new Set(), aim = null, replaying = false, waiting = null; // waiting: Animation des Satzes, die auf ihr Ziel wartet
  const board = createBoard({ svg, textEl, tr, onReplay: (k) => onReplay(k), lineOf: (id) => lineOf(id), chalk, now: clock });
  // Hauptschalter «Animationen in Lektionen» aus (app.js setzt dann alle no-anim-Klassen): keine Bewegung, also calm.
  const root = () => doc.documentElement?.classList;
  const resolve = () => effectiveNarration(mode(), { calm: !!root()?.contains("calm"), reduced: !!win?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
    still: ["flow", "state", "swap", "zoom", "count"].every((k) => !!root()?.contains(`no-anim-${k}`)) });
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
  function finish(k, quiet = false) {
    if (k < 0 || k >= plan.lines.length) return;
    appear(k, Infinity, 0, false, quiet);
    if (waiting?.k === k) tryAnim(0, true); // der Satz endete vor dem Wort: die Animation läuft trotzdem (kurz)
  }
  // Kreide setzen: erst Ziel und Dauer der Fahrt (board.pointer), dann das Layout lesen (keepVisible). Umgekehrt berechnete der
  // Browser den Stil mit der neuen Position und der alten Dauer, und die Kreide sprang (Prüfung 13).
  // Schmale Fenster: beim Nachziehen bleibt der Pfeil im Bild, sonst das Element, auf das die Kreide zeigt.
  // Schmale Fenster (Prüfung 13): Die Tafel ist breiter als ihr Rahmen. Rollte sie sofort zum Ziel, flöge die Kreide von ausserhalb herein;
  // bei einem langen Pfeil schriebe sie ausserhalb. Darum folgt der Rahmen der Kreide, solange sie fährt oder schreibt, und zeigt am Schluss das Ziel.
  // Nur mit Bewegung (story); ohne Fahrt (erster Auftritt, calm) rückt das Ziel wie bisher sofort in die Mitte.
  let following = 0, held = null; // held: in der Pause angehaltenes Folgen { seen, rest }
  const unroll = () => { following++; held = null; };
  function follow(seen, ms) {
    held = null;
    const my = ++following, wrap = svg.parentNode, ptr = svg.querySelector("g.pointer"), raf = win?.requestAnimationFrame?.bind(win);
    if (svg.classList.contains("zoomed")) return; // hineingezoomt rollt nichts
    if (!raf || !ms || !ptr || !wrap || !(wrap.scrollWidth > wrap.clientWidth + 1)) { keepVisible(svg, seen); return; }
    // So wenig rollen wie nötig, bis r mit etwas Rand im Rahmen liegt.
    const into = (r, pad) => {
      const w = wrap.getBoundingClientRect?.();
      if (!w?.width || !r || !(r.width || r.height)) return;
      const p = Math.max(0, Math.min(pad, (w.width - r.width) / 2));
      if (r.left < w.left + p) wrap.scrollLeft = Math.max(0, wrap.scrollLeft - (w.left + p - r.left));
      else if (r.right > w.right - p) wrap.scrollLeft += r.right - (w.right - p);
    };
    const end = clock() + ms + 80;
    let mine = wrap.scrollLeft; // wohin der Rahmen zuletzt von hier gerollt wurde
    const step = () => {
      if (my !== following || !svg.isConnected) return;
      const t = clock();
      // Pause: Die Kreide steht, also folgt auch nichts (Nachprüfung 13: sonst liess sich die Tafel in der Pause nicht von Hand rollen).
      // «Wiedergabe» nimmt das Folgen mit der restlichen Zeit wieder auf.
      if (svg.classList.contains("narr-paused")) { held = { seen, rest: Math.max(1, end - t) }; return; }
      if (Math.abs(wrap.scrollLeft - mine) > 1) return; // von Hand gerollt: der Rahmen gehört dem Menschen
      into(ptr.getBoundingClientRect?.(), 44); mine = wrap.scrollLeft;
      if (t < end || ptr.classList.contains("writing")) raf(step);
      else if (visible(seen)) { const r = seen.getBoundingClientRect?.(), w = wrap.getBoundingClientRect?.(); if (r && w && r.width <= w.width) into(r, 12); } // was nicht ganz hineinpasst (langer Pfeil), bleibt bei der Kreide
    };
    step();
  }
  function show(target, how) {
    pointAt(svg, target, { scroll: false });
    board.pointer(target, how);
    const arrow = now === "story" && how?.arrow ? how.arrow : null, seen = byId(svg, arrow || target);
    if (!visible(seen)) { unroll(); return; }
    const ptr = svg.querySelector("g.pointer");
    follow(seen, now !== "story" ? 0 : arrow ? 300 : Number.parseFloat(ptr?.style.getPropertyValue("--hop") ?? "") || 0);
  }
  // Zeiger: zum zuletzt erschienenen Element des Satzes, mit focus dorthin, sobald es dasteht.
  function point(k, fresh = [], rest) {
    const L = plan.lines[k];
    const last = fresh.filter((id) => plan.byId.get(id)?.type !== "arrow").at(-1) ?? fresh.at(-1) ?? null;
    const f = L.focus && visible(byId(svg, L.focus)) ? L.focus : null;
    const target = f ?? last ?? (now === "story" && visible(byId(svg, aim)) ? aim : null); // die Kreide ruht nur auf etwas, das noch dasteht
    // story: einen eben erschienenen Pfeil zieht die Kreide nach (sein Strich läuft bis zum Satzende).
    const arrow = now === "story" ? fresh.find((id) => plan.byId.get(id)?.type === "arrow") ?? null : null;
    if (target !== aim || arrow || (target && !svg.querySelector("g.pointer:not(.hidden)"))) { aim = target; show(target, { arrow, rest }); }
    else if (now === "story" && last && visible(byId(svg, last))) keepVisible(svg, byId(svg, last)); // die Kreide bleibt, wo sie ist: das Neue rückt trotzdem ins Bild
  }
  // Hineingezoomt (Prüfung 13): Die Kreide geht nur zu Elementen, die ganz im Ausschnitt liegen – sonst verschwände sie hinter dem Rand.
  const inZoom = (g) => {
    if (!svg.classList.contains("zoomed")) return true;
    const w = svg.parentNode?.getBoundingClientRect?.(), r = g?.getBoundingClientRect?.();
    return !w || !r || !w.width || !r.width || (r.left >= w.left - 1 && r.right <= w.right + 1 && r.top >= w.top - 1 && r.bottom <= w.bottom + 1);
  };
  // story: Das Wort nennt ein Element, das schon dasteht – die Kreide fliegt hin und tippt es an.
  function mention(k, w) {
    // Auch ein Wort, das die Stimme nicht einzeln gemeldet hat, zählt (die jüngste offene Erwähnung); jede nur einmal.
    const open = (plan.lines[k]?.mentions ?? []).filter((x) => x.at <= w && !mentioned.has(`${k}:${x.at}`));
    for (const x of open) mentioned.add(`${k}:${x.at}`);
    const m = open.filter((x) => visible(byId(svg, x.id)) && inZoom(byId(svg, x.id))).at(-1);
    if (!m) return;
    aim = m.id; show(m.id);
  }
  // Die Animation eines Satzes läuft, sobald ihr Ziel dasteht: Zustand, Zähler, Vorher/Nachher an ihrem Element,
  // «flow» sobald die Pfeile dieses Satzes erschienen sind (andere müssen nur sichtbar sein, wie bisher) – dann über den Rest des Satzes.
  function expect(k, L) {
    const a = L.anim;
    if (!a) { waiting = null; return; }
    const ids = a.type === "flow" ? a.along : a.type === "swap" ? [...(Array.isArray(a.hide) ? a.hide : []), ...(Array.isArray(a.show) ? a.show : [])] : [a.el];
    waiting = { k, anim: a, need: (Array.isArray(ids) ? ids : []).filter((id) => id in L.at) };
  }
  function tryAnim(rest, force = false) {
    const w = waiting;
    if (!w || (!force && !w.need.every((id) => shown.has(`${w.k}:${id}`)))) return;
    waiting = null;
    const flow = w.anim.type === "flow" && now === "story";
    playAnim(svg, w.anim, { span: !flow ? undefined : force ? 600 * Math.max(1, w.anim.along?.length ?? 1) : rest });
    if (w.anim.type === "swap" && aim && !visible(byId(svg, aim))) point(w.k, []); // das Gezeigte ist verblasst: die Kreide geht weg
  }

  // Hervorheben: Maus oder Fokus auf dem Wort → Element, und umgekehrt.
  function light(id, on) {
    if (!plan || !id || !plan.tints.has(id)) return;
    byId(svg, id)?.classList.toggle("linked", on);
    for (const s of textEl.querySelectorAll("[data-link]")) if (s.getAttribute("data-link") === id) s.classList.toggle("linked", on);
  }
  const fromText = (ev) => ev.target?.closest?.("[data-link]") ?? (ev.target?.matches?.("button") ? ev.target.querySelector("[data-link]") : null);
  const fromBoard = (ev) => ev.target?.closest?.("[data-el]");
  const mine = []; // eigene Lauscher am Dokument
  for (const [type, on] of [["mouseover", true], ["mouseout", false], ["focusin", true], ["focusout", false]]) {
    textEl.addEventListener(type, (ev) => light(fromText(ev)?.getAttribute("data-link"), on));
    if (type.startsWith("mouse")) { svg.addEventListener(type, (ev) => light(fromBoard(ev)?.getAttribute("data-el"), on)); continue; }
    // Fokus-Lauscher am Dokument statt am <svg>: Chromium macht ein SVG mit Fokus-Lauschern selbst fokussierbar,
    // und ein Klick auf die Tafel zeigte dann den blauen Systemrahmen. Jede Lektion baut ein neues <svg>;
    // ist das alte nicht mehr im Dokument, räumt der Lauscher sich selbst weg.
    let seen = false;
    const onDoc = (ev) => {
      if (svg.isConnected) seen = true; else { if (seen) doc.removeEventListener(type, onDoc); return; }
      if (svg.contains(ev.target)) light(fromBoard(ev)?.getAttribute("data-el"), on);
    };
    doc.addEventListener(type, onDoc);
    mine.push([type, onDoc]);
  }
  // Ohne jedes Fokus-Ereignis räumten die Lauscher sich nie weg und hielten alte Tafeln fest (Prüfung 11):
  // jede neue Tafel entfernt die Lauscher der Tafeln, die nicht mehr im Dokument stehen.
  const others = (boardsOf.get(doc) ?? []).filter((b) => { if (b.svg.isConnected) return true; for (const [t, fn] of b.mine) doc.removeEventListener(t, fn); return false; });
  boardsOf.set(doc, [...others, { svg, mine }]);

  return {
    // Neuer Schritt (nach dem Zeichnen und dem Text): Plan, Farbtöne, Wörter.
    prepare(step, elements, image = false) {
      unroll(); board.reset();
      cur = -1; spans = []; said = []; shown = new Set(); mentioned = new Set(); aim = null; replaying = false; waiting = null;
      svg.ownerDocument?.documentElement?.classList.toggle("narr-calm", resolve() === "calm"); // auch auf Bildschritten: von Hand gewähltes «Ruhig» heisst keine Bewegung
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
    // Sätze vor «upto» stehen schon (Spulen, Sprung, show): ohne Takt.
    quiet(upto) {
      if (!plan) return;
      // Nur vermerken: den Stand der Tafel (auch Verblasstes eines Vorher/Nachher) hat der Player schon Satz für Satz gesetzt.
      for (let k = 0; k < Math.min(upto, plan.lines.length); k++) for (const id of Object.keys(plan.lines[k].at)) shown.add(`${k}:${id}`);
    },
    // Satz k beginnt: was davor kam, steht ganz; Elemente ohne Wort erscheinen jetzt.
    line(k) {
      if (!plan) return;
      for (let j = 0; j < k; j++) finish(j);
      cur = k; replaying = false; waiting = null;
      const L = plan.lines[k];
      if (!L) return;
      say(k, -1);
      board.line(k, L);
      expect(k, L);
      const fresh = appear(k, -1, undefined);
      if (!(L.anim?.type === "flow" && now === "story")) tryAnim(undefined); // der Datenfluss beginnt mit dem ersten Wort: dann ist die Dauer des Satzes bekannt
      point(k, fresh);
    },
    // Wort w im Satz k wird gesprochen. rest: geschätzte Zeit bis Satzende (ms).
    word(k, w, rest) {
      if (!plan || k !== cur) return;
      say(k, w);
      const fresh = replaying ? [] : appear(k, w, rest);
      if (!replaying) tryAnim(rest);
      board.word(k, w, rest, fresh);
      if (fresh.length) { for (const x of plan.lines[k].mentions) if (x.at <= w) mentioned.add(`${k}:${x.at}`); point(k, fresh, rest); } // Neues geht vor: eine verpasste Erwähnung wird nicht mehr nachgeholt
      else if (now === "story" && !replaying) mention(k, w);
    },
    // Satz k nochmals sprechen (calm): an der Tafel ändert sich nichts ausser Notiz und fettem Wort.
    replay(k) { if (!plan || !plan.lines[k]) return; cur = k; replaying = true; waiting = null; say(k, -1); board.line(k, plan.lines[k], true); },
    // Schritt zu Ende (oder nach dem Nochmals-Sprechen): alles steht, kein Wort mehr fett.
    end() {
      if (!plan) return;
      if (!replaying) for (let j = 0; j < plan.lines.length; j++) finish(j);
      unsay(); cur = -1; replaying = false; waiting = null;
      board.end();
    },
    // Nach onStep der Ansicht: anklickbare Elemente beschriften (calm).
    afterStep() { if (plan) board.label(); },
    // Pause oder Unterbrechung: die Kreide hält still (kein Nachziehen, kein Antippen unterwegs).
    rest() { if (plan) board.rest(); },
    // Von aussen unterbrochen: die Kreide ruht, nichts bleibt eingefroren.
    settle() { if (plan) board.settle(); },
    // «Wiedergabe» nach der Pause: Strich und Kreide laufen weiter.
    resume() { if (!plan) return; const h = held; board.resume(); if (h && visible(h.seen)) follow(h.seen, h.rest); },
    stop() { unroll(); unsay(); board.stop(); },
  };
}

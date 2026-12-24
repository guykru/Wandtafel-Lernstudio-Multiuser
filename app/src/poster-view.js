// Wissensposter auf der Wandtafel (Ideen-Paket 4, Idee 10) und «Wo bin ich?» in der Lektion (Idee 14).
import { buildPoster, renderPoster, posterTopics, topicMembers, hereKeys, posterKey, fitLabels, POSTER } from "./poster.js";
import { topicTree } from "./map.js";
import { stepLabel, mainCount } from "./branch-view.js";
import { flat } from "./explain.js";
import { sceneOf, GRID } from "./schema.js";
import { BOARD } from "./scene.js";

const KEY = "wandtafel.posterTopic", MINI = "wandtafel.whereMini";
const store = (win, k, v) => { try { if (v === undefined) return win.localStorage.getItem(k); win.localStorage.setItem(k, v); } catch { /* nur Komfort */ } return null; };

// Knopf «Als Poster» und Bereich darunter. create(t): eine Lektion zu einem fehlenden Begriff anlegen (Eingabefeld der Wandtafel).
export function posterPart(ctx, { create, onToggle = () => {} }) {
  const { h, doc, win, state, allLessons, openLesson, downloads, messageOf } = ctx, tr = (t) => ctx.translator?.text(t) ?? t;
  let scale = 1, topicId = store(win, KEY);
  const box = h("section", { id: "poster", class: "note poster-wrap", "aria-label": "Wissensposter" }); box.hidden = true;
  const button = h("button", { type: "button", "data-act": "poster", "aria-pressed": "false", text: "Poster", onclick: () => (box.hidden ? open() : close()) });
  const msg = h("p", { class: "meta", role: "status" });
  const closeQuiet = () => { if (box.hidden) return; box.hidden = true; box.replaceChildren(); button.setAttribute("aria-pressed", "false"); onToggle(); };
  const close = () => { closeQuiet(); button.focus({ preventScroll: true }); };
  // Wirft das Zeichnen (z. B. ein kaputtes Dokument aus der Datenbank), bleibt die Ansicht nicht leer hängen:
  // Meldung und «Schliessen» stehen da, der Weg zurück zur Tafel ist offen (neunte Prüfung, E8).
  const draw = (focusSel = null) => {
    try { paint(focusSel); }
    catch (e) { box.replaceChildren(h("p", { role: "status", text: messageOf(e) }), h("div", { class: "controls" }, h("button", { type: "button", "data-act": "poster-close", text: "Schliessen", onclick: close }))); if (focusSel) box.querySelector('[data-act="poster-close"]').focus({ preventScroll: true }); }
  };
  const paint = (focusSel) => {
    const lessons = allLessons(), topics = posterTopics(lessons, state.edges ?? []);
    if (!topics.length) { box.replaceChildren(h("p", { text: "Noch keine Lektion mit Tafel für ein Poster." }), h("div", { class: "controls" }, h("button", { type: "button", "data-act": "poster-close", text: "Schliessen", onclick: close }))); return; }
    if (!topics.some((l) => l.id === topicId)) { const up = topicMembers(lessons, state.edges ?? [], topicId).root?.id; topicId = topics.some((l) => l.id === up) ? up : topics[0].id; } // eine Unterlektion (aus «Wo bin ich?» vor dem Laden der Verbindungen): ihr Hauptthema, nicht das erste der Liste (Prüfung 7)
    const { root, members } = topicMembers(lessons, state.edges ?? [], topicId), poster = buildPoster(members, { known: lessons });
    const title = `${flat(root.title)} · ${members.length === 1 ? "1 Lektion" : `${members.length} Lektionen`}`;
    const sel = h("select", { "data-act": "poster-topic", "aria-label": "Thema des Posters" }, ...topics.map((l) => h("option", { value: l.id, text: flat(l.title) })));
    sel.value = topicId; sel.addEventListener("change", () => { topicId = sel.value; store(win, KEY, topicId); draw('[data-act="poster-topic"]'); });
    const pick = async (n) => {
      if (n.missing) { close(); create(n.term ?? n.label); }
      else if (allLessons().some((l) => l.id === n.lesson)) openLesson(n.lesson, { play: false, startAt: n.step });
      else { draw(); msg.textContent = "Diese Lektion gibt es nicht mehr. Das Poster ist neu gezeichnet."; } // inzwischen gelöscht (Prüfung 6)
    };
    const svg = renderPoster(doc, poster, { title, onPick: pick, label: `Wissensposter: ${flat(root.title)}`, tr });
    svg.style.width = `${Math.round((POSTER.pad * 2 + POSTER.cols * POSTER.cellW) * scale)}px`;
    const zoomBy = (f) => { scale = Math.min(2, Math.max(0.5, scale * f)); svg.style.width = `${Math.round((POSTER.pad * 2 + POSTER.cols * POSTER.cellW) * scale)}px`; };
    const save = downloads ? h("button", { type: "button", "data-act": "poster-save", text: "Als Bild herunterladen", onclick: async () => {
      const printable = renderPoster(doc, poster, { title: tr(title), label: tr("Wissensposter"), print: true }); // die Datei in der Sprache der Oberfläche (Prüfung 7)
      try { await downloads.save({ filename: `wandtafel-poster-${flat(root.title).toLowerCase().replace(/[^a-z0-9äöü]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "thema"}.svg`, data: new win.XMLSerializer().serializeToString(printable) }); msg.textContent = "Poster übergeben."; }
      catch (e) { msg.textContent = messageOf(e); }
    } }) : null;
    box.replaceChildren(h("div", { class: "controls poster-head" }, sel,
      h("button", { type: "button", "data-act": "poster-smaller", "aria-label": "Kleiner", text: "−", onclick: () => zoomBy(1 / 1.25) }),
      h("button", { type: "button", "data-act": "poster-bigger", "aria-label": "Grösser", text: "+", onclick: () => zoomBy(1.25) }), save,
      h("button", { type: "button", "data-act": "poster-close", text: "Schliessen", onclick: close })),
      h("div", { class: "poster-scroll" }, svg),
      h("p", { class: "meta", text: poster.missing.length ? "Kasten wählen: Lektion dort öffnen. Gestrichelt: noch keine Lektion, wählen legt sie an." : "Kasten wählen: Lektion dort öffnen. Gleiche Kästen aus allen Lektionen sind zu einem zusammengefasst." }), msg);
    fitLabels(svg);
    if (focusSel) box.querySelector(focusSel)?.focus({ preventScroll: true });
  };
  // Lektionen haben sich geändert (anderes Fenster, gelöscht): das offene Poster neu zeichnen, der Fokus bleibt (Prüfung 6)
  const refresh = () => {
    if (box.hidden) return;
    const at = box.contains(doc.activeElement) ? doc.activeElement : null, key = at?.getAttribute("data-key"), actOf = at?.getAttribute("data-act");
    const sel = key ? `[data-key="${win.CSS?.escape?.(key) ?? key.replace(/["\\]/g, "")}"]` : actOf ? `[data-act="${actOf}"]` : null;
    draw(); msg.textContent = "";
    if (at) (box.querySelector(sel) ?? box.querySelector('[data-act="poster-topic"], [data-act="poster-close"]'))?.focus({ preventScroll: true });
  };
  const open = () => { box.hidden = false; button.setAttribute("aria-pressed", "true"); onToggle(); draw('[data-act="poster-topic"], [data-act="poster-close"]'); };
  box.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !ev.defaultPrevented) { ev.preventDefault(); close(); } });
  const asked = takePosterRequest(); // aus «Wo bin ich?»: «Ganzes Thema als Poster»
  if (asked) { topicId = asked; win.setTimeout(() => { if (!box.isConnected || !box.hidden) return; open(); box.scrollIntoView?.({ block: "nearest" }); }, 0); }
  return { button, box, refresh, closeQuiet, isOpen: () => !box.hidden };
}

// «Wo bin ich?» (Variante A, Entscheid Guy, 6.12.2026): oben rechts an der Tafel eine kurze Liste statt einer kleinen Rasterkarte.
// Weg im Thema, Lektion und Schritt, die Kästen dieser Tafel mit vollem Namen und bis zu drei Nachbarn (durch einen Pfeil auf
// irgendeiner Tafel des Themas verbunden); ein Nachbar springt zum Schritt oder öffnet die Lektion. «Ganzes Thema als Poster»
// öffnet das grosse Poster auf der Wandtafel. goStep(i): Schritt dieser Lektion.
let posterNext = null; // Thema, dessen Poster die Wandtafel beim nächsten Aufbau öffnet
export const NEAR_MAX = 3;
export function wherePart(ctx, cur, lesson, { goStep }) {
  const { h, doc, win, state, allLessons, openLesson } = ctx;
  const id = cur.id, saved = cur.draft?.original ?? lesson;
  // Thema, Weg und Nachbarn folgen den Daten (umbenannt, gelöscht, neu, neue Verbindung): neu gerechnet, sobald sich Lektionen oder Verbindungen ändern (Prüfung 7)
  let root, members, poster, path, titleOf, usable, seenLessons, seenEdges, seenGone = "";
  const fresh = () => {
    const now = allLessons(), gone = now.length + ":" + (state.local?.size ?? 0);
    if (poster && seenLessons === state.lessons && seenEdges === state.edges && seenGone === gone) return false;
    seenLessons = state.lessons; seenEdges = state.edges; seenGone = gone;
    const lessons = now.map((l) => (l.id !== id || l === saved ? l : { ...saved, id })); // dasselbe Objekt behalten: seine Kästen sind gemerkt (poster.js)
    const all = lessons.some((l) => l.id === id) ? lessons : [...lessons, { ...saved, id }];
    ({ root, members } = topicMembers(all, state.edges ?? [], id));
    poster = buildPoster(members.length ? members : [{ ...saved, id }]);
    path = topicPath(all, state.edges ?? [], id); titleOf = new Map(members.map((l) => [l.id, flat(l.title)]));
    // Knopf als Abzeichen in der Kopfzeile (Wunsch Guy, 6.12.2026), die Karte oben rechts an der Tafel; «×» klappt sie auch im Vollbild zu
    usable = poster.nodes.length >= 3 && !cur.draft?.zoom; // im Zoom-Entwurf gehört der Schritt nicht zum Thema
    return true;
  };
  fresh();
  let open = store(win, MINI) === "open", last = 0; // anfangs zu (Idee 3, 24.12.2026); die Wahl bleibt gemerkt
  const button = h("button", { type: "button", class: "pill where-toggle", "data-act": "where", "aria-controls": "where-mini", text: "Wo bin ich?" });
  const el = h("div", { id: "where-mini", class: "where-mini", role: "group", "aria-label": "Wo bin ich?" },
    h("p", { class: "where-title", text: "Wo bin ich?" }),
    h("button", { type: "button", class: "where-close", "data-act": "where-close", "aria-label": "Wo bin ich? zuklappen", text: "×" }));
  const body = h("div", { class: "where-body" }); el.appendChild(body);
  const set = (v, focus) => {
    open = v; store(win, MINI, v ? "open" : "closed");
    button.setAttribute("aria-expanded", String(v)); button.hidden = !usable; el.hidden = !usable || !v;
    // im Vollbild ist die Kopfzeile mit dem Abzeichen weg: der Fokus geht auf den Schritttitel statt verloren (Prüfung 6)
    if (v) show(last); else if (focus && usable) (doc.documentElement.classList.contains("focus-mode") ? doc.querySelector(".step-title") ?? button : button).focus({ preventScroll: true });
  };
  button.addEventListener("click", () => set(!open));
  el.querySelector(".where-close").addEventListener("click", () => set(false, true));
  el.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !ev.defaultPrevented) { ev.preventDefault(); ev.stopPropagation(); set(false, true); } });
  const stepAt = h("span", { class: "kick-step" }); let all = mainCount(lesson); // mit den geplanten Schritten, solange die Lektion entsteht
  const msg = h("p", { class: "where-msg", role: "status" });
  const pick = async (n) => { // steht der Kasten auch in dieser Lektion, bleibt man in ihr; die eigene Lektion wird nie neu geladen
    const t = targetOf(n, id, lesson); msg.textContent = "";
    if (!t) return;
    if (t.lesson === undefined) { goStep(t.step); return; }
    const gone = () => { msg.textContent = "Diese Lektion gibt es nicht mehr."; }; // inzwischen gelöscht (anderes Fenster): die offene Lektion bleibt
    if (!allLessons().some((l) => l.id === t.lesson)) gone();
    else if (await openLesson(t.lesson, { play: false, startAt: t.step, keep: true }) === false) gone();
  };
  const toPoster = () => { posterNext = root?.id ?? id; store(win, KEY, posterNext); win.location.hash = "#karte"; };
  const step = (i, total) => { all = total; stepAt.textContent = `Schritt ${stepLabel(lesson, i)} von ${all}`; };
  const show = (i) => {
    last = i;
    if (fresh()) { button.hidden = !usable; el.hidden = !usable || !open; }
    if (el.hidden) return;
    el.setAttribute("data-spot", miniSpot(lesson, i)); msg.textContent = "";
    const at = body.contains(doc.activeElement) ? doc.activeElement : null, had = at?.getAttribute("data-key") ?? at?.getAttribute("data-act");
    const keys = hereKeys(lesson, i), on = boardLabels(lesson, i), near = neighbours(poster, keys, NEAR_MAX);
    const pos = members.length > 1 ? `Lektion ${members.findIndex((l) => l.id === id) + 1} von ${members.length} im Thema · Schritt ${stepLabel(lesson, i)} von ${all}` : `Schritt ${stepLabel(lesson, i)} von ${all}`;
    const hint = (n) => { const t = targetOf(n, id, lesson); return !t ? "" : t.lesson === undefined ? `Schritt ${stepLabel(lesson, t.step)}` : `Lektion «${titleOf.get(t.lesson) ?? ""}»`; };
    // fehlende Teile fallen weg: replaceChildren(null) schriebe den Text «null» in die Karte (Befund Guy, Prüfung 8)
    body.replaceChildren(...[
      h("p", { class: "where-path", translate: "no", text: path.join(" › ") }),
      h("p", { class: "where-pos", text: pos }),
      on.length ? h("p", { class: "where-label", id: "where-on-label", text: "Auf dieser Tafel" }) : h("p", { class: "where-label", text: "Dieser Schritt steht nicht auf dem Poster." }),
      on.length ? h("ul", { class: "where-on", "aria-labelledby": "where-on-label", translate: "no" }, ...on.map((t) => h("li", { text: t }))) : null,
      near.length ? h("p", { class: "where-label", id: "where-near-label", text: "Hängt damit zusammen" }) : null,
      near.length ? h("ul", { class: "where-near", "aria-labelledby": "where-near-label" }, ...near.map((n) => h("li", {},
        h("button", { type: "button", "data-key": n.key, onclick: () => pick(n) }, h("span", { class: "where-name", translate: "no", text: n.label }), h("span", { class: "where-hint", text: hint(n) }))))) : null,
      h("button", { type: "button", class: "where-poster", "data-act": "where-poster", text: "Ganzes Thema als Poster", onclick: toPoster }), msg].filter(Boolean));
    if (el.isConnected) place(); else win.requestAnimationFrame?.(place); // erst eingehängt lässt sich messen
    // Fokus beim Wechsel des Schritts nicht verlieren: derselbe Eintrag, sonst der erste Nachbar, sonst «Ganzes Thema als Poster»
    if (at) ([...body.querySelectorAll("[data-key]")].find((n) => n.getAttribute("data-key") === had) ?? [...body.querySelectorAll("[data-act]")].find((n) => n.getAttribute("data-act") === had) ?? body.querySelector(".where-near button, .where-poster"))?.focus({ preventScroll: true });
  };
  // Die Liste ist höher als eine Zeile der Tafel: im Browser nachmessen und ausweichen (oben, unten, sonst unter der Tafel; Prüfung)
  const place = () => {
    const svg = el.parentElement?.querySelector("svg.board");
    if (!svg || el.hidden) return;
    let els = []; try { els = sceneOf(lesson, last).elements.filter((e) => e.type !== "group" && e.type !== "arrow" && Number.isFinite(e.col)); } catch { return; }
    // aus dem Raster gerechnet, nicht aus den Knoten: während die Kreide zeichnet, gibt es spätere Kästen noch nicht
    const s = svg.getBoundingClientRect(), k = Math.min(s.width / BOARD.w, s.height / BOARD.h), ox = s.left + (s.width - BOARD.w * k) / 2, oy = s.top + (s.height - BOARD.h * k) / 2;
    const cw = (BOARD.w / GRID.cols) * k, ch = (BOARD.h / GRID.rows) * k;
    const cells = els.map((e) => ({ getBoundingClientRect: () => { const left = ox + e.col * cw, top = oy + (e.row ?? 0) * ch, width = (e.colSpan ?? 1) * cw, height = (e.rowSpan ?? 1) * ch; return { left, top, width, height, right: left + width, bottom: top + height }; } }));
    el.setAttribute("data-spot", placeMini(el, cells, el.getAttribute("data-spot"), el.parentElement));
  };
  button.setAttribute("aria-expanded", String(open)); button.hidden = !usable; el.hidden = !usable || !open;
  cur.whereRefresh = () => { if (el.isConnected) show(last); }; // der Abgleich meldet geänderte Lektionen (sync.js)
  // Oberzeile im Lektionskopf: «Thema · Lektion 3 von 7», nur in einem Thema mit mehreren Lektionen (Mockup «weitere Teile» 2)
  // Dazu der Schritt (Idee 3): so weiss man auch bei zugeklappter Karte, wo man ist. Ohne Ansage: den Schritt sagt schon der Titel.
  const kicker = () => {
    const k = members.findIndex((l) => l.id === id), top = titleOf.get(root?.id ?? root);
    return members.length > 1 && k >= 0 ? h("p", { class: "kick" }, top && (root?.id ?? root) !== id ? h("span", { translate: "no", text: `${top} · ` }) : null, h("span", { text: `Lektion ${k + 1} von ${members.length}` }),
      " · ", stepAt) : null;
  };
  return { el, button, show, step, kicker };
}
// Wohin ein Nachbar führt: {step} in dieser Lektion, {lesson, step} in einer anderen, null wenn nirgends (nie die eigene neu laden)
export function targetOf(n, id, lesson) {
  if (n.lessons.includes(id)) { const k = jumpIndex(lesson, n.key); if (k >= 0) return { step: k }; const any = (lesson.steps ?? []).findIndex((st, j) => !st?.image && hereKeys(lesson, j).has(n.key)); if (any >= 0) return { step: any }; }
  const other = n.lessons.find((l) => l !== id);
  return other === undefined ? null : { lesson: other, step: other === n.lesson ? n.step : undefined };
}
// Probiert die Stellen der Reihe nach, bis die Karte keinen Kasten verdeckt; "off" (unter der Tafel) verdeckt nie. Ohne Messung bleibt sie.
// frame: der Rahmen der Tafel; ragt die Liste oben oder unten hinaus (höher als die Tafel), weicht sie ebenfalls aus (Prüfung 7).
export function placeMini(el, nodes, first, frame = null) {
  const order = first === "off" ? ["off"] : first === "low" ? ["low", "off"] : ["top", "low", "off"];
  for (const s of order) {
    el.setAttribute("data-spot", s);
    const r = el.getBoundingClientRect();
    if (s === "off" || !r.width || el.ownerDocument.defaultView?.getComputedStyle?.(el)?.position !== "absolute") return s;
    const f = frame?.getBoundingClientRect?.(), tall = !!f?.height && (r.top < f.top - 1 || r.bottom > f.bottom + 1);
    if (!tall && !nodes.some((n) => { const b = n.getBoundingClientRect(); return b.width && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top; })) return s;
  }
  return "off";
}
// Wandtafel: wurde aus «Wo bin ich?» ein Poster verlangt? (einmal)
export const takePosterRequest = () => { const t = posterNext; posterNext = null; return t; };
// Titel vom Hauptthema bis zur Lektion; tiefer als drei Ebenen: Hauptthema › … › Elternlektion › Lektion
export function topicPath(lessons, edges, id) {
  const find = (n, trail) => { const t = [...trail, flat(n.lesson.title)]; if (n.lesson.id === id) return t; for (const c of n.children) { const r = find(c, t); if (r) return r; } return null; };
  let out = null; for (const r of topicTree(lessons, edges)) { out = find(r, []); if (out) break; }
  out ??= [flat(lessons.find((l) => l.id === id)?.title ?? "")];
  return out.length > 3 ? [out[0], "…", ...out.slice(-2)] : out;
}
// Beschriftungen der Kästen dieses Schritts, ungekürzt, ohne doppelte
export function boardLabels(lesson, i) {
  let els = []; try { els = sceneOf(lesson, i).elements; } catch { return []; }
  const seen = new Set(), out = [];
  for (const e of els) { if (e.type !== "box" && e.type !== "icon") continue; const k = posterKey(e.label); if (!k || seen.has(k)) continue; seen.add(k); out.push(flat(e.label)); }
  return out;
}
// Kästen, die ein Pfeil (auf irgendeiner Tafel des Themas) mit einem Kasten dieses Schritts verbindet; häufigste zuerst
export function neighbours(poster, keys, max = NEAR_MAX) {
  const all = poster.all ?? poster, byKey = new Map(all.nodes.map((n) => [n.key, n])), hits = new Map();
  for (const [a, b] of all.links) for (const [x, y] of [[a, b], [b, a]]) if (keys.has(x) && !keys.has(y)) hits.set(y, (hits.get(y) ?? 0) + 1);
  return [...hits.entries()].map(([k, c]) => ({ n: byKey.get(k), c })).filter((e) => e.n)
    .sort((p, q) => q.c - p.c || q.n.count - p.n.count || p.n.order - q.n.order).slice(0, max).map((e) => e.n);
}

// Erster Schritt dieser Lektion (ohne Bilder und Abzweigungen), auf dem der Kasten steht
export function jumpIndex(lesson, key) {
  return (lesson.steps ?? []).findIndex((st, j) => !st?.image && !st?.branch && hereKeys(lesson, j).has(key));
}
// Wo die kleine Karte an der Tafel steht: oben rechts, sonst unten rechts, sonst gar nicht (sie verdeckt keine Kästen; Prüfung P4).
// Sie ist bis ein Drittel der Tafel breit (Spalten 4 und 5) und eine Zeile hoch.
export function miniSpot(lesson, i) {
  let els = []; try { els = sceneOf(lesson, i).elements; } catch { return "top"; }
  const hits = (row) => els.some((e) => e.type !== "group" && e.type !== "arrow" && Number.isFinite(e.col) && e.col + (e.colSpan ?? 1) - 1 >= GRID.cols - 2 && (e.row ?? 0) <= row && (e.row ?? 0) + (e.rowSpan ?? 1) - 1 >= row);
  return !hits(0) ? "top" : !hits(GRID.rows - 1) ? "low" : "off";
}

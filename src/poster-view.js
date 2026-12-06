// Wissensposter auf der Wandtafel (Ideen-Paket 4, Idee 10) und «Wo bin ich?» in der Lektion (Idee 14).
import { buildPoster, renderPoster, posterTopics, topicMembers, hereKeys, POSTER } from "./poster.js";
import { flat } from "./explain.js";

const KEY = "wandtafel.posterTopic", MINI = "wandtafel.whereMini";
const store = (win, k, v) => { try { if (v === undefined) return win.localStorage.getItem(k); win.localStorage.setItem(k, v); } catch { /* nur Komfort */ } return null; };

// Knopf «Als Poster» und Bereich darunter. create(t): eine Lektion zu einem fehlenden Begriff anlegen (Eingabefeld der Wandtafel).
export function posterPart(ctx, { create }) {
  const { h, doc, win, state, allLessons, openLesson, downloads, messageOf } = ctx;
  let scale = 1, topicId = store(win, KEY);
  const box = h("section", { id: "poster", class: "note poster-wrap", "aria-label": "Wissensposter" }); box.hidden = true;
  const button = h("button", { type: "button", "data-act": "poster", "aria-expanded": "false", text: "Als Poster", onclick: () => (box.hidden ? open() : close()) });
  const msg = h("p", { class: "meta", role: "status" });
  const close = () => { box.hidden = true; box.replaceChildren(); button.setAttribute("aria-expanded", "false"); button.focus({ preventScroll: true }); };
  const draw = (focusSel = null) => {
    const lessons = allLessons(), topics = posterTopics(lessons, state.edges ?? []);
    if (!topics.length) { box.replaceChildren(h("p", { text: "Noch keine Lektion mit Tafel für ein Poster." }), h("div", { class: "controls" }, h("button", { type: "button", "data-act": "poster-close", text: "Schliessen", onclick: close }))); return; }
    if (!topics.some((l) => l.id === topicId)) topicId = topics[0].id;
    const { root, members } = topicMembers(lessons, state.edges ?? [], topicId), poster = buildPoster(members);
    const title = `${flat(root.title)} · ${members.length === 1 ? "1 Lektion" : `${members.length} Lektionen`}`;
    const sel = h("select", { "data-act": "poster-topic", "aria-label": "Thema des Posters" }, ...topics.map((l) => h("option", { value: l.id, text: flat(l.title) })));
    sel.value = topicId; sel.addEventListener("change", () => { topicId = sel.value; store(win, KEY, topicId); draw('[data-act="poster-topic"]'); });
    const pick = (n) => { if (n.missing) { close(); create(n.label); } else openLesson(n.lesson, { play: false, startAt: n.step }); };
    const svg = renderPoster(doc, poster, { title, onPick: pick, label: `Wissensposter: ${flat(root.title)}` });
    svg.style.width = `${Math.round((POSTER.pad * 2 + POSTER.cols * POSTER.cellW) * scale)}px`;
    const zoomBy = (f) => { scale = Math.min(2, Math.max(0.5, scale * f)); svg.style.width = `${Math.round((POSTER.pad * 2 + POSTER.cols * POSTER.cellW) * scale)}px`; };
    const save = downloads ? h("button", { type: "button", "data-act": "poster-save", text: "Als Bild herunterladen", onclick: async () => {
      const printable = renderPoster(doc, poster, { title, print: true });
      try { await downloads.save({ filename: `wandtafel-poster-${flat(root.title).toLowerCase().replace(/[^a-z0-9äöü]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "thema"}.svg`, data: new win.XMLSerializer().serializeToString(printable) }); msg.textContent = "Poster übergeben."; }
      catch (e) { msg.textContent = messageOf(e); }
    } }) : null;
    box.replaceChildren(h("div", { class: "controls poster-head" }, sel,
      h("button", { type: "button", "data-act": "poster-smaller", "aria-label": "Kleiner", text: "−", onclick: () => zoomBy(1 / 1.25) }),
      h("button", { type: "button", "data-act": "poster-bigger", "aria-label": "Grösser", text: "+", onclick: () => zoomBy(1.25) }), save,
      h("button", { type: "button", "data-act": "poster-close", text: "Schliessen", onclick: close })),
      h("div", { class: "poster-scroll" }, svg),
      h("p", { class: "meta", text: poster.missing.length ? "Kasten wählen: Lektion dort öffnen. Gestrichelt: noch keine Lektion, wählen legt sie an." : "Kasten wählen: Lektion dort öffnen. Gleiche Kästen aus allen Lektionen sind zu einem zusammengefasst." }), msg);
    if (focusSel) box.querySelector(focusSel)?.focus({ preventScroll: true });
  };
  const open = () => { box.hidden = false; button.setAttribute("aria-expanded", "true"); draw('[data-act="poster-topic"], [data-act="poster-close"]'); };
  box.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !ev.defaultPrevented) { ev.preventDefault(); close(); } });
  return { button, box };
}

// «Wo bin ich?»: kleines Poster des Hauptthemas oben rechts an der Tafel, der jetzige Schritt hell. goStep(i): Schritt dieser Lektion.
export function wherePart(ctx, cur, lesson, { goStep }) {
  const { h, doc, win, state, allLessons, openLesson } = ctx;
  const id = cur.id, saved = cur.draft?.original ?? lesson;
  const lessons = allLessons().map((l) => (l.id === id ? { ...saved, id } : l));
  const { members } = topicMembers(lessons.some((l) => l.id === id) ? lessons : [...lessons, { ...saved, id }], state.edges ?? [], id);
  const poster = buildPoster(members.length ? members : [{ ...saved, id }]);
  const el = h("details", { class: "where-mini", "data-act": "where" }, h("summary", { text: "Wo bin ich?" }));
  el.open = store(win, MINI) !== "closed";
  el.addEventListener("toggle", () => store(win, MINI, el.open ? "open" : "closed"));
  el.hidden = poster.nodes.length < 3 || !!cur.draft?.zoom; // im Zoom-Entwurf gehört der Schritt nicht zum Thema
  const body = h("div", { class: "where-body" }); el.appendChild(body);
  const show = (i) => {
    if (el.hidden) return;
    const keys = hereKeys(lesson, i), here = new Set(poster.nodes.filter((n) => keys.has(n.key)).map((n) => n.key));
    const had = body.contains(doc.activeElement) ? doc.activeElement.getAttribute("data-key") : null;
    const pick = (n) => { // steht der Kasten auch in dieser Lektion, bleibt man in ihr
      const k = n.lessons.includes(id) ? (lesson.steps ?? []).findIndex((st, j) => !st?.image && hereKeys(lesson, j).has(n.key)) : -1;
      if (k >= 0) goStep(k); else if (!n.missing) openLesson(n.lesson, { play: false, startAt: n.step });
    };
    const svg = renderPoster(doc, { ...poster, missing: [] }, { here, onPick: pick, label: "Wo bin ich? Kleines Poster des Themas", max: 12 });
    const first = poster.nodes.find((n) => here.has(n.key));
    body.replaceChildren(svg, h("p", { class: "where-here", text: first ? `Du bist hier: ${first.label}` : "Dieser Schritt steht nicht auf dem Poster." }));
    if (had) body.querySelector(`[data-key="${win.CSS?.escape?.(had) ?? had.replace(/["\\]/g, "")}"]`)?.focus({ preventScroll: true });
  };
  return { el, show };
}

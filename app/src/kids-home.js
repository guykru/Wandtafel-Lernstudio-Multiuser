// Startseite im Kindermodus (25.12.2026, Entwurf von Guy gewählt): Pico, Knöpfe für die Aktivitäten, Bilder der Themen zum Antippen.
// Nur Aufbau; was die Knöpfe tun, steht in pico-view.js. t: gemeinsame Helfer der Ansicht ({ h, doc, literal, mirror, figure … }).
import { art, artFor, icon, landscape, COLORS } from "./kids-art.js";

// Zweimal schnell am selben Ort getippt: Der zweite Tipp träfe, was eben erst dort erschienen ist (Prüfung PR 311, C-2). Er zählt nicht.
// Tastatur und Vorleseprogramme (detail 0) sind nicht betroffen.
const TAP_MS = 350, TAP_PX = 40;
export function noDoubleTap(root) {
  let last = null;
  root.addEventListener("click", (ev) => {
    if (!ev.detail || !ev.target.closest?.("button")) return;
    const same = last && ev.timeStamp - last.t < TAP_MS && Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < TAP_PX;
    if (same) { ev.preventDefault(); ev.stopPropagation(); return; }
    last = { t: ev.timeStamp, x: ev.clientX, y: ev.clientY };
  }, true);
}

const WORDS = {
  literal: { title: "Was möchtest du tun?", lead: "Wähle eine Aufgabe." },
  teen: { title: "Was übst du heute?", lead: "Thema wählen, dann loslegen." },
  kid: { title: "Womit fangen wir an?", lead: "Such dir ein Bild aus. Dann geht’s los." },
};
// acts: [{ act, icon, color, name, note, run }]; topic: das gewählte Thema oder null; lead: Text statt des üblichen (z. B. noch keine Lektion)
export function drawHome(t, box, { acts, topic, lead = "" }) {
  const { h, doc } = t, w = WORDS[t.literal ? "literal" : t.mirror ? "teen" : "kid"];
  const title = h("h2", { class: "hand", tabindex: "-1", text: w.title });
  const hero = h("div", { class: "k-hero" }, t.plain ? "" : landscape(doc), h("div", { class: "k-say" }, title,
    h("p", { id: "kids-lead", text: lead || w.lead })),
    t.mirror ? "" : h("div", { class: "k-pico" }, t.figure(t.literal ? "ask" : "happy")));
  const button = (a) => h("button", { type: "button", class: "k-act", "data-act": a.act, style: `--c:${COLORS[a.color]}`, onclick: a.run },
    icon(doc, a.icon), h("span", {}, h("b", { text: a.name }), " ", h("small", { text: a.note })));
  box.replaceChildren(hero, topic ? h("p", { id: "kids-topic-name", class: "k-chosen", role: "status" }, h("span", { text: "Gewählt:" }), " ", t.named(topic,
    topic.title)) : "",
    h("div", { class: "k-acts" }, ...acts.map(button)));
  return title;
}

// Ein Thema als Bild. state: Text zum Stand; dots: wie viele Fragen sicher sind, als Punkte (nur Zierde, der Text sagt es auch)
export function topicPic(t, w, { act, run, color, pressed = null, state = null, dots = false, lead = "" }) {
  const { h, doc } = t;
  const pips = dots && w.total <= 8 ? h("span", { class: "k-pips", "aria-hidden": "true" }, ...Array.from({ length: w.total },
    (_, i) => h("i", { class: i < w.strong ? "on" : "" }))) : "";
  return h("button", { type: "button", class: "k-pic", "data-act": act, "data-id": w.id, style: `--c:${COLORS[color % COLORS.length]}`, onclick: run,
    ...(pressed === null ? {} : { "aria-pressed": String(pressed) }) },
  art(doc, artFor(w.title)), h("span", { class: "k-pic-text" }, lead ? h("span", { text: lead }) : "", h("b",
    { class: "pico-tile-title", translate: "no", text: w.title })), state ?? "", pips);
}
export const newPic = (t, run) => t.h("button", { type: "button", class: "k-pic k-new", "data-act": "kids-new", onclick: run }, icon(t.doc, "plus"), t.h("b",
  { text: t.literal ? "Neues Thema" : "Etwas Neues" }));

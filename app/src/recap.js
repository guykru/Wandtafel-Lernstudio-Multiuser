// Rückblick beim Wiederöffnen (Idee 8, Mockup 6.12.2026): Nach einer Pause von einigen Tagen steht über der Tafel kurz,
// wo man stehen geblieben ist. Die Tafel zeigt dahinter das Bild des zuletzt gesehenen Schritts. Ohne Claude, ohne Test.
import { stepLabel } from "./branch-view.js";
import { speakHushable } from "./ask.js";
import { calendarDays } from "./days.js";

export const RECAP_DAYS = 3;

// Lohnt sich ein Rückblick? null oder { days, last, next } (Schritt-Indizes). Nur bei einer angefangenen, nicht fertigen Lektion.
export function recapOf({ lastVisit, seen, steps, now, minDays = RECAP_DAYS }) {
  const at = Date.parse(String(lastVisit ?? ""));
  const t = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(at) || !Number.isFinite(t) || !Array.isArray(steps) || !steps.length) return null;
  const days = calendarDays(at, t); // Kalendertage in Ortszeit, wie die Kacheln (neunte Prüfung, A8)
  if (days < minDays) return null;
  const has = (i) => seen?.has?.(i) ?? false;
  const next = steps.findIndex((_, i) => !has(i));
  if (next < 0) return null; // fertig: kein Rückblick nötig
  const before = [...steps.keys()].filter((i) => i < next && has(i));
  const last = before.length ? before[before.length - 1] : [...steps.keys()].filter(has).pop();
  if (!Number.isInteger(last)) return null; // nie angefangen
  return { days, last, next };
}

// Die Karte über der Tafel. go(i): zu diesem Schritt; play(i): diesen Schritt abspielen; close(): nur schliessen.
export function recapCard(ctx, { cur = {}, lesson, info, lang, go, play, closed = () => {} }) {
  const { h, doc, voice } = ctx;
  const stop = () => { try { voice?.stop?.(); } catch { /* Stimme schon still */ } };
  const done = (fn) => () => { stop(); box.remove(); fn?.(); };
  const lastNo = stepLabel(lesson, info.last), nextNo = stepLabel(lesson, info.next);
  // Ein Bildschritt hat keine Tafel (sie ist dann ausgeblendet): die Karte steht über dem Bild statt darauf (Prüfer, Befund 1).
  const outside = !!lesson.steps[info.last]?.image;
  const head = h("h3", { id: "recap-head", class: "hand", text: info.days === 1 ? "Letztes Mal (vor 1 Tag)" : `Letztes Mal (vor ${info.days} Tagen)` });
  const goBtn = h("button", { type: "button", class: "primary", "data-act": "recap-next", text: `Weiter bei Schritt ${nextNo}`, onclick: done(() => go(info.next)) });
  const box = h("section", { id: "recap", class: outside ? "recap outside" : "recap", role: "dialog", "aria-modal": "false", "aria-labelledby": "recap-head" },
    head,
    h("p", {}, h("span", { text: `Du warst bei Schritt ${lastNo}:` }), " ", h("span", { translate: "no", lang, text: String(lesson.steps[info.last]?.title ?? "") })),
    outside ? null : h("p", { class: "meta", text: "Das Tafelbild dieses Schritts steht dahinter." }),
    h("div", { class: "controls" }, goBtn,
      h("button", { type: "button", "data-act": "recap-again", text: `Schritt ${lastNo} nochmals`, onclick: done(() => play(info.last)) }),
      h("button", { type: "button", "data-act": "recap-close", text: "Schliessen", onclick: done(closed) })));
  box.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); done(closed)(); } });
  return {
    box, outside, at: info.last,
    // Es geht anders weiter (Wiedergabe, anderer Schritt): still entfernen, ohne Stimme und Fokus anzufassen (Prüfer, Befund 2).
    dismiss() { const had = box.contains(doc.activeElement); box.remove(); if (had) closed(); },
    // Zeigen und kurz vorlesen (nur mit eingeschalteter Stimme); der Fokus kommt auf «Weiter».
    show() {
      // Nach dem Ansichtswechsel (der setzt den Fokus auf die Ansicht): erst danach auf «Weiter», sofern niemand anderswo arbeitet.
      const take = () => { const a = doc.activeElement; if (box.isConnected && (!a || a === doc.body || a.id === "view" || box.contains(a))) goBtn.focus?.({ preventScroll: true }); };
      take(); Promise.resolve().then(take);
      box.scrollIntoView?.({ block: "nearest" }); // schmal steht die Karte über der Tafel; die angeheftete Bedienleiste verdeckt sie nicht (scroll-margin)
      const title = String(lesson.steps[info.last]?.title ?? "");
      if (voice?.mode?.() && voice.mode() !== "off" && title) {
        const text = lang === "en" ? `Last time you were at: ${title}.` : `Letztes Mal warst du bei: ${title}.`;
        Promise.resolve(speakHushable(cur, voice, [{ text, language: lang }])).catch(() => {}); // anhaltbar wie eine Antwort (Prüfung 8, d-3)
      }
    },
    isOpen: () => box.isConnected,
    close: done(closed),
  };
}

// «Fehler melden» in der Lektion und das Fehlerprotokoll in den Einstellungen (Mockup und Entscheid Guy, 24.12.2026).
import { REPORT_KINDS } from "./claims.js";
import { MAX_NOTE, reportState, reportSummary, renewedAt } from "./reports.js";

const KIND = { number: "Zahl oder Einheit falsch", outdated: "Veraltet, gilt nicht mehr", source: "Die Quelle sagt etwas anderes", other: "Anderes" };
const NOTE = "Dein Text geht nur an die Gegenprüfung, als Hinweis, wo sie hinschauen soll. Er zählt nie als Beleg.";
const SENT = {
  sent: "Gemeldet. Neu geprüft wird die Aussage erst, wenn du auf «Jetzt prüfen» tippst; Lektionen mit derselben Quelle sind mit vorgemerkt.",
  off: "Gemeldet. Neu geprüft wird die Aussage erst, wenn die Gegenprüfung in den Einstellungen eingeschaltet und eingerichtet ist.",
  held: "Gemeldet. Die Lektion stammt aus einer Sicherung: Neu geprüft wird erst nach «Jetzt prüfen» in den Einstellungen.",
  confirm: "Gemeldet. Neu geprüft wird hier erst, wenn du die Gegenprüfung auf diesem Gerät bestätigst (Einstellungen).",
  already: "Diese Aussage ist schon gemeldet.",
  changed: "Diese Aussage hat sich inzwischen geändert. Öffne die Lektion neu.",
  withdrawn: "Die Meldung ist zurückgenommen.",
};
const FAILED = "Nicht gespeichert. Versuch es nochmals.", EMPTY = "Noch keine Meldung. «Fehler melden» steht in der Lektion bei jeder Aussage.";
const SAVING = "Wird gespeichert …", LOST = "Das Fehlerprotokoll konnte nicht geladen werden.";
const COUNTS = "Das Protokoll zählt mit, wie viele gemeldete Aussagen sich als falsch erwiesen.";
const STATE = { confirmed: "Fehler bestätigt", rejected: "nicht bestätigt", open: "offen", gone: "erledigt", renewed: "erledigt" };
const MORE = { confirmed: "Aussage nicht mehr belegt", rejected: "die Quelle trägt die Aussage, Belegstelle ansehen",
  gone: "die Lektion ist gelöscht", renewed: "die Lektion ist neu recherchiert" };
const UI = ["Fehler melden", "Meldung zurücknehmen", "Art des Fehlers", "Was weisst du? (freiwillig)", "Melden", "Abbrechen", "Fehlerprotokoll", "gemeldet",
  "wird neu geprüft", "die Gegenprüfung ist ausgeschaltet oder nicht eingerichtet (Einstellungen)",
  "· zum Mitprüfen vorgemerkt, weil ihre Quelle in einer gemeldeten Aussage steht", "Lektion öffnen"];
// Alle festen Texte, für den Test der englischen Oberfläche
export const REPORT_TEXTS = [...UI, NOTE, FAILED, EMPTY, SAVING, LOST, COUNTS, ...Object.values(KIND), ...Object.values(SENT), ...Object.values(STATE),
  ...Object.values(MORE), "gemeldet am 24.12.2026", "neu recherchiert am 24.12.2026", "Schritt 3"];
const fmt = (d) => String(d).slice(0, 10).split("-").reverse().join(".");
// Zeitpunkt der Meldung als Tag am Ort der Person
const localDay = (at) => { const d = new Date(at), two = (n) => String(n).padStart(2, "0");
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`; };

// Fokus auf eine Aussage: ihr Knopf «Fehler melden» oder «Meldung zurücknehmen», sonst die Belegstelle
export const focusClaim = (li) => (li?.querySelector(".claim-actions > button") ?? li?.querySelector("summary"))?.focus({ preventScroll: true });

// Knopf und Formular für claims-view.js. api: { report, withdraw } (crosscheck-run.js); say: Meldezeile der Lektion;
// pause: Wiedergabe anhalten; idle: ein wartender Neuaufbau darf laufen; redraw: Aussagen des Schritts neu zeichnen; box: Kasten «Aussagen»
export function claimReports(h, { api, lesson, say, pause, idle, redraw, box }) {
  // Offene Formulare je Aussage ({ el, saving }): Sie überleben jedes Neuzeichnen und das Blättern (Prüfung PR 303, B-2)
  const forms = new Map(), keyOf = (c, step) => `${step}|${c.text}`; let nr = 0;
  const liOf = (text) => [...box().querySelectorAll(".claim-list > .claim")].find((li) => li.querySelector(".claim-text")?.textContent === text);
  const close = (c, step) => { const key = keyOf(c, step); if (forms.get(key)?.saving) return; forms.delete(key); redraw(); focusClaim(liOf(c.text)); idle(); };
  const act = async (c, step, btn, run) => {
    // aria-disabled statt disabled: ein gesperrter Knopf verlöre den Fokus
    if (btn.getAttribute("aria-disabled")) return;
    const f = forms.get(keyOf(c, step)), stop = [btn, f?.el.querySelector('[data-act="report-cancel"]')].filter(Boolean), doc = btn.ownerDocument;
    stop.forEach((b) => b.setAttribute("aria-disabled", "true")); if (f) f.saving = true; say(SAVING);
    try {
      const r = await run(); say(SENT[r] ?? FAILED); forms.delete(keyOf(c, step));
      // Den Fokus nur nachführen, wenn die Person nicht inzwischen anderswo ist (B-4)
      const a = doc.activeElement, here = !a || a === doc.body || box().contains(a);
      redraw(); if (here && box().isConnected) focusClaim(liOf(c.text));
      idle();
    } catch { say(FAILED); if (f) f.saving = false; stop.forEach((b) => b.removeAttribute("aria-disabled")); }
  };
  function formOf(c, step) {
    const id = `claim-report-note-${++nr}`, shut = () => close(c, step);
    const radios = REPORT_KINDS.map((v, i) => h("input", { type: "radio", name: "claim-report-kind", value: v, ...(i ? {} : { checked: "" }) }));
    const note = h("textarea", { rows: "3", maxlength: String(MAX_NOTE), "aria-describedby": id });
    const send = h("button", { type: "submit", class: "primary", "data-act": "report-send", text: "Melden" });
    const el = h("form", { class: "claim-report" },
      h("fieldset", {}, h("legend", { text: "Art des Fehlers" }), ...radios.map((r) => h("label", { class: "check" }, r, h("span", { text: KIND[r.value] })))),
      h("label", { class: "claim-report-text" }, h("span", { text: "Was weisst du? (freiwillig)" }), note),
      h("p", { class: "meta", id, text: NOTE }),
      h("div", { class: "controls" }, send, h("button", { type: "button", "data-act": "report-cancel", text: "Abbrechen", onclick: shut })));
    el.addEventListener("submit", (ev) => { ev.preventDefault();
      act(c, step, send, () => api.report(lesson.id, { step, text: c.text, kind: radios.find((r) => r.checked)?.value ?? "other", note: note.value })); });
    el.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); shut(); } });
    return el;
  }
  return {
    // Ein Formular in einem anderen Schritt hält neue Fassungen nicht auf
    busy: () => [...forms.values()].some((f) => f.el.isConnected || f.saving),
    form(c, step, k) { const f = forms.get(keyOf(c, step)); f?.el.setAttribute("aria-labelledby", `claim-text-${k}`); return f?.el ?? null; },
    button(c, step, k) {
      if (forms.has(keyOf(c, step))) return null;
      const by = { type: "button", "aria-describedby": `claim-text-${k}` };
      if (c.reported) return h("button", { ...by, "data-act": "report-undo", text: "Meldung zurücknehmen",
        onclick: (ev) => act(c, step, ev.currentTarget, () => api.withdraw(lesson.id, { step, text: c.text })) });
      return h("button", { ...by, "data-act": "report-claim", text: "Fehler melden", onclick: () => {
        pause(); const f = { el: formOf(c, step), saving: false }; forms.set(keyOf(c, step), f); redraw(); f.el.querySelector("input").focus();
      } });
    },
    keepFocus(el) { const a = el.ownerDocument.activeElement, inside = [...forms.values()].some((f) => f.el.contains(a));
      return () => { if (inside && a.isConnected) a.focus({ preventScroll: true }); }; },
  };
}

// Einstellungen → Fehlerprotokoll, neueste Meldung zuerst; ältere eingeklappt (B-5)
const NEWEST = 10;
export function reportLog(h, ctx) {
  const { store, state, openLesson } = ctx, sum = h("p", { class: "meta", id: "set-reports-sum" }), list = h("ul", { class: "report-list" });
  const row = (r) => { const l = (state.lessons ?? []).find((x) => x.id === r.lessonId) ?? null, st = reportState(r, l), again = renewedAt(r, l);
    const parts = [STATE[st], st === "open" ? `gemeldet am ${localDay(r.at)}` : MORE[st],
      KIND[r.kind], ...(again ? [`neu recherchiert am ${fmt(again)}`] : [])];
    return h("li", { "data-state": st },
      h("p", { class: "report-where" }, h("b", { translate: "no", text: l?.title || r.title }),
        h("span", { text: " · " }), h("span", { text: `Schritt ${r.step + 1}` })),
      h("p", { class: "report-text", translate: "no", text: `«${r.text}»` }),
      h("p", { class: "report-state meta" }, ...parts.flatMap((t, i) => [...(i ? [h("span", { text: " · " })] : []), h("span", { text: t })])),
      l ? h("button", { type: "button", "data-act": "report-open", text: "Lektion öffnen",
        onclick: () => openLesson(r.lessonId, { play: false, startAt: Math.min(r.step, l.steps.length - 1) }) }) : null); };
  const older = h("details", { hidden: "" });
  store.getReports().then((log) => { const all = log.filter((r) => r.state !== "withdrawn");
    if (!all.length) { sum.textContent = EMPTY; return; }
    sum.textContent = reportSummary(all.map((r) => reportState(r, (state.lessons ?? []).find((x) => x.id === r.lessonId) ?? null)));
    const rows = [...all].reverse(), rest = rows.slice(NEWEST); list.replaceChildren(...rows.slice(0, NEWEST).map(row));
    if (rest.length) { older.hidden = false; older.append(h("summary", { text: rest.length === 1 ? "1 ältere Meldung" : `${rest.length} ältere Meldungen` }),
      h("ul", { class: "report-list" }, ...rest.map(row))); }
  }, () => { sum.textContent = LOST; });
  return h("div", { id: "set-reports", role: "group", "aria-labelledby": "set-reports-title" },
    h("h3", { class: "cross-title", id: "set-reports-title", text: "Fehlerprotokoll" }), sum, list, older, h("p", { class: "meta", text: COUNTS }));
}

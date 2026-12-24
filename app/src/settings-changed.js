// Einstellungen: Geändertes erkennen und zurücksetzen (Idee 6, Guy 24.12.2026). Unter jeder geänderten Einstellung steht
// «Geändert (Standard: …)» mit «Zurücksetzen», dazu ein Strich links: Text und Form, nicht nur Farbe.
// Nicht dabei: Modus, Version, weitere Modi, Freitexte, Quellenlisten und die Task-ID; dort gibt es keinen Standard, der für alle passt.
import { DEFAULT_SETTINGS } from "./store.js";

const value = (form, id) => [...form.elements].find((e) => e.id === id);
const clear = (form) => !value(form, "mode-normal")?.checked;
// Kennung des Felds und Schlüssel in den Einstellungen; eine Funktion, wo der Standard von einem anderen Feld abhängt
export const MARKS = [
  ["set-theme", "theme"], ["set-textSize", "textSize"], ["set-textSpacing", "textSpacing"],
  ["set-mapHeader", "mapHeader"], ["set-ui-language", "uiLanguage"],
  ["set-calm", clear], // «Klar strukturiert» ist von sich aus ruhig und spielt nicht von selbst weiter
  ...["anim", "animFlow", "animState", "animSwap", "animZoom", "animCount", "animFeedback"].map((k) => [`set-${k}`, k]),
  ...["Trouble", "Mixed", "Explain", "Hard", "Quiz", "Rebuild", "ExplainBoard", "Incident", "Round",
    "Fade", "Confuse", "Chalk", "Draw", "Plan", "Feel", "Variants", "Memo", "Errors"].map((k) => [`set-aid${k}`, `aid${k}`]),
  ["set-grades4", "cardGrades4"], ["set-predict", "predictOn"], ["set-prior", "priorCheck"],
  ["set-mnemonic", "mnemonicOn"], ["set-role-legend", "roleLegend"],
  ["set-profile-on", "profileOn"], ["set-length", "lessonLength"],
  ["set-language", (form) => value(form, "set-ui-language")?.value ?? "de"], // folgt der Oberfläche
  ["set-voice", "voice"], ["set-claude-voice", "claudeVoice"], ["set-system-voice", "systemVoice"],
  ["set-system-voice-en", "systemVoiceEn"], ["set-rate", "rate"],
  ["set-listen-through", "listenThrough"], ["set-autoplay", (form) => !clear(form)], ["set-pause-demo", "pauseAtDemo"],
  ["set-recap", "recap"], ["set-short-head", "shortHead"],
  ["set-voice-commands", "voiceCommands"], ["set-menu-tidy", "menuTidy"], ["set-narr-story", "narration"],
  ["set-chalk", "chalkMotion"], ["set-voice-fallback", "voiceTakeover"],
  ["set-new-mode", "newLessons"], ["set-ask-research", "askResearch"],
];

export function changedMarks(h, form) {
  const notes = new Map(); // Kennung -> gezeigter Hinweis
  const radios = (el) => [...form.elements].filter((e) => e.type === "radio" && e.name === el.name);
  const current = (el) => (el.type === "checkbox" ? el.checked : el.type === "radio" ? radios(el).find((r) => r.checked)?.value : el.value);
  // Zeile, unter der der Hinweis steht: nie im <label>, sonst gehörte er zum Namen des Schalters
  const rowOf = (el) => (el.type === "radio" ? radios(el).at(-1).closest("label") : el.closest(".set-row, .check-row") ?? el.closest("label"));
  const labelOf = (el) => (el.type === "radio" ? el.closest("fieldset")?.querySelector("legend")
    : el.closest(".set-row")?.querySelector(".set-row-name") ?? el.closest("label"));
  // Namen der Werte beim Aufbau merken: später stehen die Listen vielleicht schon englisch da, übersetzt wird erst der ganze Hinweis.
  const names = new Map([...form.elements].filter((e) => e.tagName === "SELECT")
    .flatMap((e) => [...e.options].map((o) => [`${e.id} ${o.value}`, o.textContent])));
  // Kurz: nur der Teil vor dem Doppelpunkt («Kompakt: Eingabe auf Klick, …»), ohne Zusatz in Klammern («Weich (Standard)»)
  const name = (el, std) => {
    if (el.type === "checkbox") return std ? "Ein" : "Aus";
    const text = el.type === "radio" ? el.closest("label").textContent : names.get(`${el.id} ${std}`);
    return (text ?? "").trim().split(": ")[0].replace(/ \([^()]*\)$/, "");
  };
  // Was man bedient: bei Umschaltern die Knopfreihe statt der verborgenen Liste
  const seen = (el) => (el.tagName === "SELECT" && el.classList.contains("seg-source")
    ? el.parentElement.querySelector('[role="radiogroup"]') ?? el : el);
  const describe = (el, id, on) => {
    for (const n of el.type === "radio" ? radios(el) : new Set([el, seen(el)])) {
      const rest = (n.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((x) => x && x !== id);
      if (on) rest.push(id);
      if (rest.length) n.setAttribute("aria-describedby", rest.join(" ")); else n.removeAttribute("aria-describedby");
    }
  };
  const drop = (id, el) => {
    const n = notes.get(id); if (!n) return;
    n.previousElementSibling?.classList.remove("is-changed"); n.remove(); notes.delete(id);
    describe(el, `${id}-changed`, false);
  };
  // Name der Zeile für den Knopf: ohne den Wert und «Probehören» daneben
  const nameNode = (label) => {
    const first = label.firstChild;
    if (label.tagName !== "LABEL" || first?.nodeType !== 3 || !label.querySelector(".controls, select")) return label;
    const s = h("span", {}); first.before(s); s.append(first); return s;
  };
  const reset = (el, std) => {
    const to = el.type === "radio" ? radios(el).find((r) => r.value === std) : el;
    if (el.type === "checkbox" || el.type === "radio") to.checked = el.type === "radio" ? true : std; else el.value = std;
    to.dispatchEvent(new el.ownerDocument.defaultView.Event("change", { bubbles: true })); // speichert wie eine Änderung von Hand
    const s = seen(to); (s === to ? to : s.querySelector('[aria-checked="true"]'))?.focus({ preventScroll: true }); // «Zurücksetzen» ist weg
  };
  const show = (id, el, std) => {
    const row = rowOf(el), text = `Geändert (Standard: ${name(el, std)})`;
    if (!row) return;
    const old = notes.get(id);
    if (old) { if (old.dataset.std === String(std)) return; drop(id, el); }
    let label = form.ownerDocument.getElementById(`${id}-label`) ?? labelOf(el);
    if (!label.id) { label = nameNode(label); label.id = `${id}-label`; }
    const btn = h("button", { type: "button", class: "set-reset", id: `${id}-reset`, "aria-labelledby": `${id}-reset ${label.id}`,
      text: "Zurücksetzen", onclick: () => reset(el, std) });
    const n = h("div", { class: "set-changed", "data-for": id, "data-std": String(std) }, h("span", { id: `${id}-changed`, text }), " ", btn);
    row.after(n); if (el.type !== "radio") row.classList.add("is-changed"); // Auswahl: die letzte Zeile ist nicht die gewählte
     notes.set(id, n); describe(el, `${id}-changed`, true);
  };
  const refresh = () => {
    for (const [id, key] of MARKS) {
      const el = value(form, id); if (!el) continue;
      const raw = typeof key === "function" ? key(form) : DEFAULT_SETTINGS[key], std = typeof raw === "number" ? String(raw) : raw;
      if (el.disabled || current(el) === std) drop(id, el); else show(id, el, std); // gesperrt (z. B. bei «Ruhiger Darstellung»): wirkt gerade nicht
    }
  };
  form.addEventListener("change", refresh); form.addEventListener("voiceslisted", refresh); /* voice-choice.js */ refresh();
}

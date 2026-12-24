// Stimme je Sprache (7.12.2026): die natürliche Stimme (Plattform) und die eingebaute Stimme (Browser) lassen sich für Deutsch
// und Englisch einzeln wählen. Ihre natürlichen Stimmen nennt die Plattform in tts.voices ({ de: [{ id, name }], en: [...] });
// ohne diese Liste (claude.ai) bleibt in settings-view.js die Wahl der vier Stimmen der Plattform.
export const VOICE_LANGS = [["de", "Deutsch"], ["en", "Englisch"]];
export const NATURAL_KEY = { de: "naturalVoiceDe", en: "naturalVoiceEn" };
export const SYSTEM_KEY = { de: "systemVoice", en: "systemVoiceEn" };
const SYSTEM_PROBE = { de: { text: "So klingt diese Stimme an der Wandtafel.", language: "de" }, en: { text: "This is how this voice sounds at the board.", language: "en" } };
let offVoices = null; // ein Lauscher auf die Liste der eingebauten Stimmen, auch wenn die Ansicht mehrmals aufgebaut wird

// Die Liste der Plattform gilt nur geprüft: je Sprache Einträge mit Kennung (Text), höchstens 20.
export function naturalList(voices, lang) {
  const list = voices && typeof voices === "object" && Array.isArray(voices[lang]) ? voices[lang] : [];
  return list.filter((v) => v && typeof v.id === "string" && /^[\w.:-]{1,100}$/.test(v.id)).slice(0, 20).map((v) => ({ id: v.id, name: String(v.name ?? v.id).slice(0, 80) }));
}

// Liefert die Zeilen für «Stimme und Wiedergabe», read() für das Speichern und apply() für die gespeicherten eingebauten Stimmen.
export function voiceChoice({ h, win, voice, s, state, probeButton, probeLine, speechRate }) {
  const natural = {}, system = {}, rows = { natural: [], system: [] };
  const offered = voice.naturalVoices?.() ?? null;
  for (const [lang, name] of VOICE_LANGS) {
    const opts = naturalList(offered, lang);
    if (!opts.length) continue;
    const sel = h("select", { id: `set-natural-voice-${lang}` }, ...opts.map((v) => h("option", { value: v.id, text: v.name })));
    sel.value = opts.some((v) => v.id === s[NATURAL_KEY[lang]]) ? s[NATURAL_KEY[lang]] : opts[0].id;
    const [hear, st] = probeButton(`preview-natural-voice-${lang}`, `natural-voice-state-${lang}`, () =>
      voice.speak([probeLine(lang)], { mode: "claude", naturalVoices: { [lang]: sel.value }, rate: speechRate(), probe: true }));
    natural[lang] = sel;
    rows.natural.push(h("label", {}, `Natürliche Stimme (${name})`, h("span", { class: "controls" }, sel, hear, st)));
  }
  if (voice.available().includes("system")) {
    const fills = [];
    for (const [lang, name] of VOICE_LANGS) {
      const de = lang === "de"; // die deutsche Zeile behält ihre bisherigen Kennungen
      const sel = h("select", { id: de ? "set-system-voice" : "set-system-voice-en" });
      const fill = () => {
        const keep = sel.value || s[SYSTEM_KEY[lang]] || "";
        sel.replaceChildren(h("option", { value: "", text: "Automatisch (beste Stimme)" }), ...voice.systemVoices(lang).map((v) => h("option", { value: v.uri, text: v.name })));
        sel.value = [...sel.options].some((o) => o.value === keep) ? keep : "";
      };
      fill(); fills.push(() => { if (sel.isConnected) fill(); });
      const [preview, st] = probeButton(de ? "preview-voice" : "preview-voice-en", de ? "system-voice-state" : "system-voice-state-en", () => {
        voice.setSystemVoice(sel.value, lang);
        return voice.speak([SYSTEM_PROBE[lang]], { mode: "system" }).then(() => voice.setSystemVoice(state.settings[SYSTEM_KEY[lang]], lang));
      });
      system[lang] = sel;
      rows.system.push(h("label", {}, `Eingebaute Stimme (${name})`, h("span", { class: "controls" }, sel, preview, st)));
    }
    try {
      if (offVoices) win.speechSynthesis.removeEventListener?.("voiceschanged", offVoices);
      offVoices = () => { fills.forEach((f) => f()); system.de.form?.dispatchEvent(new win.Event("voiceslisted")); };
      win.speechSynthesis.addEventListener("voiceschanged", offVoices);
    } catch { /* Liste bleibt, wie sie ist */ }
  }
  return {
    rows,
    hasNatural: Object.keys(natural).length > 0,
    read: () => ({
      ...Object.fromEntries(Object.entries(natural).map(([l, sel]) => [NATURAL_KEY[l], sel.value])),
      ...Object.fromEntries(Object.entries(system).map(([l, sel]) => [SYSTEM_KEY[l], sel.value])),
    }),
    apply: (settings) => { for (const [lang] of VOICE_LANGS) voice.setSystemVoice(settings?.[SYSTEM_KEY[lang]], lang); },
  };
}

// Fragebogen «Was du schon kannst» (Ansicht): Einladung auf der Wandtafel und das Fenster mit fünf Fragen und Zusammenfassung.
// Gespeichert wird nur über «In Einstellungen übernehmen» oder «Zum Bisherigen ergänzen» (Mockup von Guy, 6.12.2026).
import { ROLES, AREAS, HOBBIES, LEVELS, STYLES, NAMES_EN, emptyAnswers, readAnswers, areasOf, buildProfile, mergeText, answered, oneLine } from "./profile-quiz.js";

const QUESTIONS = ["Was ist deine Rolle?", "Welche Gebiete kennst du gut?", "Wie gut kennst du sie?", "Was machst du gerne in der Freizeit?", "Wie soll erklärt werden?"];
const COUNT = QUESTIONS.length;
const PICK_KEYS = (ev) => ev.key === "Tab";

// Fenster öffnen. apply(patch) speichert (Standard: keepSetting); onClose(saved) danach.
export function openProfileQuiz(ctx, { apply, onClose, from } = {}) {
  const { h, doc, state, store, settingsLoaded, messageOf } = ctx;
  if (doc.getElementById("profile-quiz")) return null;
  const live = !!store?.ready && settingsLoaded !== false;
  // Ohne eigenes apply: schreiben und das Ergebnis abwarten; ein Fehler wird gemeldet statt verschluckt (Prüfung 6)
  const save = apply ?? (async (patch) => { if (live) await store.patchSettings(patch); state.settings = { ...state.settings, ...patch }; });
  // Was jetzt gespeichert ist: ein anderes Fenster kann die Felder seit dem Start geändert haben (Einstellungen gleichen sich nicht laufend ab)
  const stored = async () => { try { if (live) return (await store.readSettings()) ?? state.settings ?? {}; } catch { /* dann gilt der Stand dieses Fensters */ } return state.settings ?? {}; };
  const win = doc.defaultView, back = from ?? doc.activeElement; // Safari fokussiert angeklickte Knöpfe nicht: der Aufrufer nennt seinen
  const lang = state.settings?.uiLanguage === "en" ? "en" : "de";
  const a = readAnswers(state.settings?.profileQuiz) ?? emptyAnswers(); // mit den bisherigen Antworten vorausgefüllt
  let step = 0;
  const title = h("h2", { class: "hand", id: "pq-title", tabindex: "-1" });
  const count = h("p", { class: "meta", id: "pq-count" });
  const body = h("div", { class: "pq-body" });
  const foot = h("div", { class: "controls pq-foot" });
  const card = h("div", { class: "slide-card pq-card" }, count, title, body, foot);
  const layer = h("div", { id: "profile-quiz", class: "slideshow", role: "dialog", "aria-modal": "true", "aria-labelledby": "pq-title" }, card);
  const btn = (text, act, onclick, primary = false) => h("button", { type: "button", "data-act": act, text, onclick, ...(primary ? { class: "primary" } : {}) });
  // Auswahl als Knöpfe mit aria-pressed (mehrere oder eine)
  const chips = (list, isOn, toggle, name) => h("div", { class: "chips pq-chips", role: "group", "aria-label": name },
    ...list.map((x) => { const b = h("button", { type: "button", class: "chip", "data-pick": x, "aria-pressed": isOn(x) ? "true" : "false", text: x });
      b.addEventListener("click", () => { toggle(x); for (const c of b.parentNode.children) c.setAttribute("aria-pressed", isOn(c.getAttribute("data-pick")) ? "true" : "false"); }); return b; }));
  const field = (label, value, onInput, id) => { const i = h("input", { type: "text", id, value, maxlength: "300" }); i.addEventListener("input", () => onInput(i.value)); return h("label", {}, label, i); };
  const flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  function questionBody() {
    if (step === 0) {
      return [chips([...ROLES], (x) => a.role === x, (x) => { a.role = a.role === x ? "" : x; if (a.role) { a.roleOther = ""; const o = doc.getElementById("pq-role-other"); if (o) o.value = ""; } }, "Rolle"),
        field("Oder eigene Rolle", a.role === "other" ? a.roleOther : "", (v) => { a.roleOther = v; a.role = v.trim() ? "other" : ""; for (const c of layer.querySelectorAll(".pq-chips .chip")) c.setAttribute("aria-pressed", "false"); }, "pq-role-other")];
    }
    if (step === 1) return [chips(AREAS, (x) => a.areas.includes(x), (x) => { a.areas = flip(a.areas, x); }, "Gebiete"), field("Eigenes ergänzen (durch Komma getrennt)", a.areasExtra, (v) => { a.areasExtra = v; }, "pq-areas-extra")];
    if (step === 2) {
      const list = areasOf(a);
      if (!list.length) return [h("p", { class: "meta", text: "Du hast keine Gebiete gewählt. Diese Frage kannst du überspringen." })];
      return list.map((x, i) => h("fieldset", { class: "modes pq-level" }, h("legend", { translate: "no", text: lang === "en" && Object.hasOwn(NAMES_EN, x) ? NAMES_EN[x] : x }),
        ...LEVELS.map(([k, label]) => { const r = h("input", { type: "radio", name: `pq-level-${i}`, value: k }); r.checked = a.levels[x] === k; r.addEventListener("change", () => { a.levels[x] = k; }); return h("label", { class: "check" }, r, label); })));
    }
    if (step === 3) return [chips(HOBBIES, (x) => a.hobbies.includes(x), (x) => { a.hobbies = flip(a.hobbies, x); }, "Hobbies"), field("Eigenes ergänzen (durch Komma getrennt)", a.hobbiesExtra, (v) => { a.hobbiesExtra = v; }, "pq-hobbies-extra")];
    return [h("fieldset", { class: "modes" }, h("legend", { text: "Art der Erklärung" }),
      ...STYLES.map(([k, label]) => { const r = h("input", { type: "radio", name: "pq-style", value: k }); r.checked = a.style === k; r.addEventListener("change", () => { a.style = k; }); return h("label", { class: "check" }, r, label); })),
      h("p", { class: "meta", text: "Mit Vergleichen knüpfen Erklärungen an dein Vorwissen an. «Rein technisch» schaltet das aus." })];
  }
  // Frage überspringen: ihre Antwort gilt nicht
  const clearStep = () => {
    if (step === 0) { a.role = ""; a.roleOther = ""; } else if (step === 1) { a.areas = []; a.areasExtra = ""; a.levels = {}; }
    else if (step === 2) a.levels = {}; else if (step === 3) { a.hobbies = []; a.hobbiesExtra = ""; } else a.style = "";
  };
  function summaryBody() {
    let s = state.settings ?? {}, busy = false;
    const made = buildProfile(a, lang);
    const prof = h("textarea", { id: "pq-profile", rows: "3", maxlength: "500" }); prof.value = made.profile;
    const likes = h("input", { type: "text", id: "pq-interests", maxlength: "500", value: made.interests });
    const on = h("input", { type: "checkbox", id: "pq-profile-on" }); on.checked = "profileOn" in made ? made.profileOn : s.profileOn !== false;
    const quote = (t) => (lang === "en" ? `“${t}”` : `«${t}»`);
    // Keine Antwort zu einem Feld: sein bisheriger Text bleibt stehen, statt geleert zu werden (Prüfung 6)
    const was = (v, mine) => [...(oneLine(v) ? [h("span", { text: "Bisher:" }), " ", h("span", { translate: "no", text: quote(oneLine(v)) })] : [h("span", { text: "Bisher leer." })]),
      ...(!mine && oneLine(v) ? [" ", h("span", { text: "Keine Antwort dazu: Das Bisherige bleibt." })] : [])];
    const wasProf = h("p", { class: "meta" }), wasLikes = h("p", { class: "meta" }), err = h("p", { class: "msg", role: "alert" });
    const showWas = () => { wasProf.replaceChildren(...was(s.profile, made.profile)); wasLikes.replaceChildren(...was(s.interests, made.interests)); };
    showWas(); stored().then((f) => { if (layer.isConnected && wasProf.isConnected) { s = f; showWas(); } });
    const done = async (merge) => {
      if (busy) return; busy = true; err.textContent = "";
      const lock = (v) => { for (const b of foot.querySelectorAll("button")) b.disabled = v; };
      const pressed = doc.activeElement; // ein gesperrter Knopf verliert im Browser den Fokus: nach einem Fehler bekommt er ihn zurück (neunte Prüfung, D10)
      lock(true);
      s = await stored();
      const p = oneLine(prof.value), i = oneLine(likes.value);
      const next = merge ? { profile: mergeText(s.profile, p, ". "), interests: mergeText(s.interests, i, ", ") }
        : { profile: p || (made.profile ? "" : oneLine(s.profile)), interests: i || (made.interests ? "" : oneLine(s.interests)) };
      next.profileOn = on.checked;
      const patch = {}; for (const [k, v] of Object.entries(next)) if (v !== (k === "profileOn" ? s[k] : String(s[k] ?? ""))) patch[k] = v; // nur Geändertes
      if (closed) { busy = false; return; } // inzwischen abgebrochen: nichts mehr speichern
      saving = true;
      try { await save({ ...patch, profileQuiz: JSON.stringify(a), profileAsk: false }); }
      catch (e) { saving = false; busy = false; lock(false); if (foot.contains(pressed)) pressed.focus({ preventScroll: true }); err.textContent = messageOf?.(e) ?? "Speichern ist fehlgeschlagen."; return; }
      saving = false; close(true);
    };
    foot.replaceChildren(btn("Verwerfen", "pq-discard", () => { Promise.resolve(save({ profileAsk: false })).catch(() => {}); close(false); }), h("span", { class: "grow" }),
      btn("Zum Bisherigen ergänzen", "pq-add", () => done(true)), btn("In Einstellungen übernehmen", "pq-take", () => done(false), true));
    return [h("label", {}, "Dein Vorwissen (änderbar)", prof), wasProf,
      h("label", { class: "check" }, on, "Vorwissen für Vergleiche verwenden"),
      h("label", {}, "Deine Interessen (änderbar)", likes), wasLikes,
      ...(answered(a) ? [] : [h("p", { class: "meta", text: "Du hast keine Frage beantwortet. Die Felder bleiben, wie sie sind." })]), err];
  }
  function show(k) {
    step = Math.max(0, Math.min(COUNT, k));
    if (step === COUNT) {
      count.textContent = "Zusammenfassung"; title.textContent = "So würde es in den Einstellungen stehen";
      body.replaceChildren(...summaryBody());
    } else {
      count.textContent = `Frage ${step + 1} von ${COUNT}`; title.textContent = QUESTIONS[step];
      body.replaceChildren(...questionBody());
      foot.replaceChildren(btn("Zurück", "pq-back", () => show(step - 1)), btn("Abbrechen", "pq-cancel", () => close(false)), h("span", { class: "grow" }),
        btn("Überspringen", "pq-skip", () => { clearStep(); show(step + 1); }), btn(step === COUNT - 1 ? "Zur Zusammenfassung" : "Weiter", "pq-next", () => show(step + 1), true));
      foot.querySelector('[data-act="pq-back"]').disabled = step === 0;
    }
    title.focus({ preventScroll: true }); // die Frage wird vorgelesen; Tab führt zur ersten Auswahl
  }
  const end = () => { layer.remove(); doc.removeEventListener("keydown", keys, true); win?.removeEventListener("hashchange", gone); };
  const gone = () => end(); // Ansicht gewechselt: die alte Ansicht nicht mehr neu zeichnen
  // Fokus zuerst zurück auf den Knopf, dann onClose: verschwindet dabei die Einladung, setzt die Wandtafel den Fokus weiter (refreshExtras)
  let closed = false, saving = false; // schliesst genau einmal; während geschrieben wird, bricht Escape nicht mehr ab (Nachprüfung 6)
  function close(saved) { if (closed) return; closed = true; end(); (back?.isConnected ? back : doc.querySelector('[data-act="profile-quiz"]'))?.focus?.({ preventScroll: true }); onClose?.(saved); }
  function keys(ev) {
    if (!layer.isConnected) return;
    ev.stopPropagation(); // nichts dahinter (Lektion, Schnellsuche, Tasten der Wiedergabe) bekommt die Taste
    if (ev.key === "Escape") { ev.preventDefault(); if (!saving) close(false); return; }
    if ((ev.metaKey || ev.ctrlKey) && (ev.key === "k" || ev.key === "K")) { ev.preventDefault(); return; }
    if (!PICK_KEYS(ev)) return;
    const f = [...layer.querySelectorAll("button:not([disabled]), input, textarea")].filter((n) => !(n.type === "radio" && !n.checked && layer.querySelector(`input[name="${n.name}"]:checked`)));
    const i = f.indexOf(doc.activeElement);
    if (i < 0) { ev.preventDefault(); (ev.shiftKey ? f.at(-1) : f[0])?.focus(); } else if (ev.shiftKey && i === 0) { ev.preventDefault(); f.at(-1)?.focus(); } else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0]?.focus(); }
  }
  doc.addEventListener("keydown", keys, true);
  win?.addEventListener("hashchange", gone);
  (doc.getElementById("app") ?? doc.body).appendChild(layer); // in der App: die englische Oberfläche übersetzt auch das Fenster
  show(0);
  return { layer, show, close };
}

// Einladung auf der Wandtafel (Zeile «Heute»): einmal, bis beantwortet, verworfen oder «Nicht mehr fragen».
// «Später» gilt bis zum nächsten Start der App (state.profileLater).
export function profileInvite(ctx, { onChange }) {
  const { h, state, store, settingsLoaded, keepSetting } = ctx;
  const box = h("div", { id: "profile-invite", class: "note", role: "region", "aria-label": "Fragebogen zu deinem Vorwissen" },
    h("p", { text: "Erzählst du kurz, was du schon kannst? Dann überspringen Lektionen Bekanntes und knüpfen an deine Hobbies an. 5 Fragen, rund 2 Minuten." }),
    h("div", { class: "controls" },
      h("button", { type: "button", class: "primary", "data-act": "profile-invite-start", text: "Fragebogen starten", onclick: (ev) => openProfileQuiz(ctx, { from: ev.currentTarget, onClose: (saved) => onChange(saved) }) }),
      h("button", { type: "button", "data-act": "profile-invite-later", text: "Später", onclick: () => { state.profileLater = true; onChange(); } }),
      h("button", { type: "button", "data-act": "profile-invite-never", text: "Nicht mehr fragen", onclick: () => { keepSetting({ profileAsk: false }); onChange(); } })));
  const refresh = () => { box.hidden = !(store.ready && settingsLoaded && state.settings?.profileAsk !== false && !state.profileLater); };
  refresh();
  return { box, refresh };
}

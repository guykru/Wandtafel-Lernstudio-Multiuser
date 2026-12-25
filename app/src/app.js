// Verdrahtung: Fähigkeiten laden, Ansichten zeichnen, Aktionen ausführen.
import { validateLesson, imageAssetIds } from "./schema.js";
import { createVoice } from "./voice.js"; import { createStore, profileOf } from "./store.js";
import { cleanLength, cleanLanguage } from "./generate.js";
import { checkFiles, shrinkImage, uploadImage, deleteImages } from "./images.js"; import { learnableCards } from "./refuted.js";
import { createDictation } from "./ask.js"; import { createCrossCheck } from "./crosscheck-run.js"; import { bareSteps } from "./claims.js";
import { effectiveStatus, drainStatus, queueLabel } from "./queue.js";
import { createDrain, joinMessage } from "./queue-drain.js";
import { createQueueRunner, runText } from "./queue-run.js"; import { createScheduler } from "./task-schedule.js";
import { createTranslator } from "./i18n.js";
import { createMapView } from "./map-view.js"; import { kidsMode } from "./pico.js";
import { showLesson as showLessonView } from "./lesson-view.js";
import { showCards as showCardsView } from "./cards-view.js";
import { cleanExtras, mergeCards, followReset } from "./extras.js";
import { createJumpLog } from "./jump-log.js"; import { createFullscreen, closeEscapables, fullscreenHint, FOCUS_HIDDEN } from "./fullscreen.js"; import { logoSvg, dockIcon } from "./logo.js";
import { showMixed } from "./mixed-view.js";
import { SOURCE_LABEL, VOICE_LABEL, MESSAGES, messageOf, formatDate, voiceText } from "./messages.js";
import { createUndoDelete } from "./undo-delete.js";
import { createLessonSync } from "./sync.js"; import { createLiveRefresh, newLessonNote } from "./live-refresh.js";
import { commandCards } from "./command-cards.js";
import { createQuickOpen } from "./quick-open.js";
import { introBox } from "./intro.js"; import { topbarMenu, markDue } from "./topbar.js";
import { createLive } from "./live-create.js"; import { limitSample } from "./claude-busy.js";
import { lessonAction } from "./keys.js"; import { purposeOf, isModeView, modeView, shownModes, EXTRA_MODES } from "./modes.js"; import { createUsage, meter } from "./usage.js"; import { startBlocked, markLock } from "./lock-flag.js"; import { lockOn } from "./kids-lock.js"; import { createKidsLock } from "./kids-lock-view.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const VIEWS = { karte: "Wandtafel", lektion: "Lektion", karten: "Karteikarten", profil: "Einstellungen" };

export async function startApp({ claude, document: doc, now = () => new Date(), wait, shrink = shrinkImage, reload, undoMs = 10000 } = {}) {
  const win = doc.defaultView;
  const root = doc.getElementById("app");
  const h = (tag, props = {}, ...children) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v ?? "";
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of children) if (c) n.appendChild(typeof c === "string" ? doc.createTextNode(c) : c);
    return n;
  };
  const use = async (name) => { try { return claude?.use ? await claude.use(name) : null; } catch { return null; } };
  const remember = (id) => { try { win.localStorage.setItem("wandtafel.lesson", id); } catch { /* nur Komfort */ } };
  const recall = () => { try { return win.localStorage.getItem("wandtafel.lesson"); } catch { return null; } };

  // Gerüst
  const nav = h("nav", { class: "topbar", "aria-label": "Ansichten" }, logoSvg(doc), h("h1", { class: "hand" }, h("span", { class: "name-first", text: "Wandtafel " }), "Lernstudio"));
  // Designs zur Auswahl; die Wahl gilt sofort und wird gespeichert.
  const THEMES = [["auto", "Automatisch (wie das System)"], ["chalk", "Kreidetafel"], ["slate", "Schiefertafel"], ["flexunite", "fleXunite"], ["modern", "Dunkel"], ["paper", "Hell"]];
  const systemLight = win.matchMedia?.("(prefers-color-scheme: light)"); // «Automatisch»: helles System → Hell, dunkles → Kreidetafel
  const applyTheme = (t) => {
    const theme = THEMES.some(([id]) => id === t) ? t : "chalk";
    doc.documentElement.setAttribute("data-theme", theme === "auto" ? (systemLight?.matches ? "paper" : "chalk") : theme);
    themeSel.value = theme;
    try { win.localStorage.setItem("wandtafel.theme", theme); } catch { /* nur Komfort */ }
    return theme;
  };
  const themeSel = h("select", { "data-act": "theme", id: "set-theme", "aria-label": "Design" }, ...THEMES.map(([id, label]) => h("option", { value: id, text: label })));
  let startTheme = "chalk";
  try { startTheme = win.localStorage.getItem("wandtafel.theme") || "chalk"; } catch { /* Standard */ }
  applyTheme(startTheme); // sofort, damit beim Laden nichts umspringt
  systemLight?.addEventListener?.("change", () => { if (themeSel.value === "auto") applyTheme("auto"); });
  const navLinks = {};
  for (const [id, label] of Object.entries(VIEWS)) { navLinks[id] = h("a", { href: "#" + id, text: label }); nav.appendChild(navLinks[id]); }
  const bands = h("div", { id: "bands" });
  const view = h("main", { id: "view" }, h("p", { text: "Lade …" }));
  root.replaceChildren(h("div", { class: "app" }, nav, bands, view));

  const [db, rawSample, tts, dictationCap, desktop, assets, mcp, downloads] = await Promise.all(["db", "sample", "tts", "dictation", "desktop", "assets", "mcp", "downloads"].map(use));
  const usage = createUsage({ storage: (() => { try { return win.localStorage; } catch { return null; } })(), now }), sample = meter(limitSample(rawSample), usage); // zählt jeden KI-Aufruf
  // Der geplante Task, der die Warteschlange abarbeitet; «Jetzt abarbeiten» startet ihn ausser der Reihe.
  // Die ID des Tasks steht in den Einstellungen (jede Kopie der App hat ihren eigenen Task).
  const QUEUE_TASK = { server: "Claude Code Remote", tool: "fire_trigger" };
  const TASK_ID = /^trig_[A-Za-z0-9]{6,64}$/;
  const queueTaskId = () => { const v = String(state.settings.queueTask ?? "").trim(); return TASK_ID.test(v) ? v : ""; };
  // Sicherheit (Prüfung 6): Die ID steht in settings/main, und dorthin könnte ein manipulierter Task schreiben. Gestartet wird nur eine ID,
  // die auf diesem Gerät eingetragen oder bestätigt wurde (localStorage). Ohne localStorage (Fehler) gilt wie bisher die ID aus den Einstellungen.
  // Erste Nutzung: Ist auf dem Gerät noch keine ID gemerkt, wird die aktuelle still gemerkt und gilt; bestätigen muss man nur eine abweichende.
  const TASK_KEY = "wandtafel.queueTask";
  const confirmedTask = () => {
    try {
      const kept = win.localStorage.getItem(TASK_KEY);
      if (kept === null && queueTaskId()) { win.localStorage.setItem(TASK_KEY, queueTaskId()); return queueTaskId(); }
      return kept ?? "";
    } catch { return null; }
  };
  // Geleert: ein Marker statt Löschen. Still übernommen wird nur, wenn das Gerät noch gar nichts gemerkt hat (null), nie nach dem Leeren.
  const confirmTask = (id) => { try { win.localStorage.setItem(TASK_KEY, id || "-"); } catch { /* ohne localStorage wie bisher */ } };
  const taskTrusted = () => { const c = confirmedTask(); return c === null || c === queueTaskId(); };
  // Vor jedem Start und beim Zeichnen der Einstellungen frisch gelesen: ein anderes Fenster kann die ID geändert haben (Prüfung 7)
  // In der Reihenfolge der Speichervorgänge (readSettings), höchstens 3 s: hängt das Lesen, gilt der bekannte Stand (Nachprüfung 7)
  const freshTask = async () => { if (!store.ready) return; let t; const gen = state.taskGen ?? 0; const s = await Promise.race([store.readSettings().catch(() => null), new Promise((r) => { t = setTimeout(() => r(null), 3000); })]).finally(() => clearTimeout(t)); if (s) state.settings = { ...state.settings, queueTask: s.queueTask, trustHosts: s.trustHosts, blockHosts: s.blockHosts, ...(state.taskSwitching || (state.taskGen ?? 0) !== gen ? {} : { taskAuto: s.taskAuto === true }) }; }; // taskAuto: ein anderes Fenster kann umgestellt haben (Prüfung 11), nicht während hier umgestellt wird; gen: ein Lesen von vor dem letzten Umstellen gilt nicht (Prüfung 14)
  // Ein neuer Auftrag soll nicht auf den nächsten regulären Lauf warten: der Task wird gleich angestossen (siehe queue-run.js).
  const queueRun = createQueueRunner({ mcp, task: QUEUE_TASK, taskId: queueTaskId, trusted: taskTrusted, before: freshTask, now: () => now().getTime(), hasOpen: () => state.queue.some((q) => effectiveStatus(q, now()) === "open"), quiet: () => !!drain?.active() });
  const nextRunText = () => (state.settings.taskAuto === true ? queueLabel({ status: "open" }, now(), true).replace(/^Wartet – nächster Lauf /, "") : ""); // nur von Hand (Standard): kein nächster Lauf
  const startQueue = async () => { if (drain.active()) { drain.join(); state.lastStart = "drain"; return joinMessage(state.queue.filter((q) => effectiveStatus(q, now()) === "working"), now().getTime()); } state.lastStart = await queueRun.soon(); return runText(state.lastStart, nextRunText()); }; // liefert die Meldung dazu; läuft «Jetzt abarbeiten», nimmt es den Auftrag (first) als Nächsten (Punkt 3)
  // «Jetzt abarbeiten» arbeitet die ganze Warteschlange ab (Lauf um Lauf, solange dieses Fenster offen ist); siehe queue-drain.js.
  const queueCounts = () => {
    const c = { open: 0, working: 0, error: 0, openIds: [], workingIds: [] };
    for (const q of state.queue) { const st = drainStatus(q, now()); if (st === "open") { c.open++; c.openIds.push(q.id); } else if (st === "working") { c.working++; c.workingIds.push(q.id); } else if (st === "error") c.error++; }
    return c;
  };
  // Solange ein Eintrag «in Arbeit» ist, jede Minute neu zeichnen: ein abgebrochener Lauf ändert nichts in der Datenbank, der Eintrag gilt aber nach 45 Minuten wieder als offen.
  let staleTick = null; const stalePoll = () => { staleTick = null; mapView?.refreshQueue?.(); state.current?.updateResearch?.(); if (state.queue.some((q) => effectiveStatus(q, now()) === "working")) { staleTick = setTimeout(stalePoll, 60000); staleTick?.unref?.(); } }; // endet, sobald nichts mehr als «in Arbeit» gilt
  let drainTick = null; // solange abgearbeitet wird, jede Minute nachsehen: ein Lauf, der ohne Rückmeldung endet, fällt so trotzdem auf
  const drainPoll = () => { drainTick = null; if (!drain.active()) return; drainTick = setTimeout(drainPoll, 60000); drainTick?.unref?.(); drain.update(); }; // Zeitgeber vor update(): onState legt sonst einen zweiten an (Prüfung 5.12. Nachmittag, H1)
  const drain = createDrain({ fire: (o) => queueRun.fire(o), counts: queueCounts, now: () => now().getTime(), later: (fn, ms) => { const t = setTimeout(fn, ms); t?.unref?.(); }, onState: (st) => {
    drain.last = { ...st, at: now().getTime() }; if (!["running", "done"].includes(st.kind)) for (const q of state.queue) if (q.first && effectiveStatus(q, now()) === "open") (state.failedStart ??= new Set()).add(q.id); /* endet das Abarbeiten vorher: «Jetzt starten» für vorgezogene Aufträge */ if (st.kind === "running" && !drainTick) { drainTick = setTimeout(drainPoll, 60000); drainTick?.unref?.(); }
    mapView?.refreshQueue?.(); state.taskBox?.refresh(); state.current?.updateResearch?.();
  } });
  // Kann dieses Fenster Bilder an die KI senden? (ohne Nachfrage, kostet nichts)
  let imageLimits = null;
  if (sample?.limits) imageLimits = (await safe(() => sample.limits(), null))?.images ?? null;
  const canSendImages = !!sample && !!imageLimits;
  // Prüft, verkleinert und speichert Bilddateien. Liefert [{ assetId, blob, name }].
  async function storeImages(files, say) {
    const { ok, problems } = checkFiles(files, imageLimits ?? {});
    if (!ok.length) throw { code: "bad_files", message: problems.join(" ") || "Wähl zuerst ein Bild aus." };
    const done = [];
    try {
      for (const f of ok) {
        say(`«${f.name}» wird gespeichert …`);
        const blob = await shrink(f);
        done.push({ ...(await uploadImage(assets, blob)), blob, file: f });
      }
    } catch (e) { await deleteImages(assets, done.map((d) => d.assetId)); throw e; }
    return { images: done, problems };
  }
  const store = createStore(db, { now });
  if (!store.ready) bands.appendChild(h("div", { class: "band", role: "status", text: "Speichern ist hier nicht möglich. Lektionen gehen beim Schliessen verloren." }));
  if (!sample) bands.appendChild(h("div", { class: "band", role: "status", text: MESSAGES.no_sample }));

  const state = { lessons: [], queue: [], settings: null, current: null, signatures: new Map(), edits: new Map(), local: new Map(), tips: [], progress: {}, edges: [], extras: {}, mixed: false, busy: new Map() }; // busy: laufende Arbeiten je Lektion (Neu erzeugen, Bild hinzufügen)
  // Schlägt das Laden fehl, gelten Standardwerte nur für diese Sitzung: Nebenbei-Speichern (Design, Länge, Tempo) überschreibt dann nichts.
  const loadedSettings = store.ready ? await safe(() => store.getSettings(), null) : null;
  const settingsLoaded = !!loadedSettings; if (startBlocked({ win, doc, h, view, nav, loaded: loadedSettings, noDb: !store.ready })) return; // Einstellungen nicht lesbar und hier galt die Eltern-Sperre: nicht mit Standardwerten starten (lock-flag.js)
  state.settings = loadedSettings ?? { profile: "", profileOn: false, voice: "claude", autoPlay: true };
  // Liefert ein Versprechen: true = gespeichert (ohne Datenbank gilt die Sitzung), false = Schreiben gescheitert oder Einstellungen nicht geladen; die Eltern-Sperre wartet darauf (Prüfung 9.12.2026).
  const keepSetting = (patch, { sure = false } = {}) => { // sure: auf das wirkliche Ende des Schreibens warten (Felder der Eltern-Sperre)
    state.settings = { ...state.settings, ...patch };
    return !store.ready ? Promise.resolve(true) : !settingsLoaded ? Promise.resolve(false) : store[sure ? "patchSettingsSure" : "patchSettings"](patch).then(() => { markLock(win, state.settings); return true; }, () => false); // nur das Geänderte: ein anderes Fenster behält seine Änderungen
  };
  if (lockOn(state.settings) && state.settings.purpose !== "kids") keepSetting({ purpose: "kids", tutor: null }); // Entscheid Guy 9.12.2026: mit Eltern-Sperre beginnt jeder Start im Kinder-Modus und gesperrt, auch nach «Zur App für Erwachsene»
  // Fällt die natürliche Stimme aus, sagt die offene Ansicht warum (voiceNotice wird von der Lektion gesetzt).
  let voiceNotice = null;
  const voice = createVoice({ tts, synth: win.speechSynthesis ?? null, Utterance: win.SpeechSynthesisUtterance, mode: state.settings.voice, systemVoice: state.settings.systemVoice, systemVoiceEn: state.settings.systemVoiceEn, claudeVoice: () => state.settings.claudeVoice, naturalVoice: () => ({ de: state.settings.naturalVoiceDe, en: state.settings.naturalVoiceEn }), wait, fallback: () => state.settings.voiceTakeover !== false, // Standard: die eingebaute Stimme springt ein
    onNotice: (code, info) => {
      const t = voiceText(code, info);
      if (voiceNotice) { voiceNotice(t); return; }
      // Ausserhalb der Lektion (z. B. Karteikarten): als Zeile oben, damit der Grund nicht verloren geht
      doc.getElementById("voice-band")?.remove();
      bands.appendChild(h("div", { id: "voice-band", class: "band", role: "status" }, h("span", { text: t + " " }), h("button", { type: "button", text: "Schliessen", onclick: (ev) => { ev.currentTarget.parentElement.remove(); view.focus({ preventScroll: true }); } }))); // Fokus bleibt in der Seite (Prüfung 16)
    } });
  // Diktat einmal einrichten; die offene Lektion hängt sich als Ziel ein (setDictTarget meldet dem vorigen Ziel «taken»).
  let dictTarget = null;
  const dictation = createDictation(dictationCap, {
    onPartial: (t) => dictTarget?.text(t), onFinal: (t, piece) => { dictTarget?.text(t); dictTarget?.final?.(piece); }, // t: alles seit dem Ziel; final: Sprachbefehle zählen nur fertige Stücke
    onState: (st, reason) => dictTarget?.state(st, reason) });
  applyTheme(settingsLoaded ? state.settings.theme : startTheme);
  // Sprache der Bedienoberfläche: Deutsch im Code, Englisch als Übersetzung an Ort und Stelle
  // Das englische Wörterbuch (rund 86 KB) lädt erst, wenn Englisch gewählt ist.
  const translator = createTranslator(root);
  let english = null;
  const loadEnglish = () => (english ??= import("./i18n-en.js").then((m) => { translator.load(m.EN, m.EN_PATTERNS); return true; }, () => { english = null; return false; }));
  // Lädt das Wörterbuch nicht (Netz), bleibt die Oberfläche deutsch; ein späterer Wechsel versucht es nochmals.
  const applyUiLanguage = async (lang) => {
    const en = lang === "en";
    doc.documentElement.lang = en ? "en" : "de";
    if (en) { const ok = await loadEnglish(); if (!ok) { doc.documentElement.lang = "de"; return; } if (doc.documentElement.lang === "en") translator.enable(); } else translator.disable();
  };
  await applyUiLanguage(state.settings.uiLanguage);
  // Animationen in Lektionen: jede Art lässt sich abschalten (Klasse am Wurzelelement, den Rest erledigt das CSS).
  const applyAnims = () => { doc.documentElement.classList.toggle("no-anim", state.settings.anim === false); for (const k of ["Flow", "State", "Swap", "Zoom", "Count", "Feedback"]) doc.documentElement.classList.toggle(`no-anim-${k.toLowerCase()}`, state.settings.anim === false || state.settings[`anim${k}`] === false); };
  const attr = (n, v, ok) => (ok.includes(v) ? doc.documentElement.setAttribute(n, v) : doc.documentElement.removeAttribute(n));
  const applyText = () => { attr("data-text", state.settings.textSize, ["large", "xlarge"]); attr("data-spacing", state.settings.textSpacing, ["wide", "xwide"]); };
  const applyCalm = (on) => { doc.documentElement.classList.toggle("calm", !!on); applyAnims(); applyText(); }; // ruhige Darstellung: keine Animationen; die Schalter der Animationen gehen mit
  // Ohne ausdrückliche Wahl folgt die ruhige Darstellung der Version.
  const calmOn = () => state.settings.calm ?? (state.settings.mode !== "normal");
  // Weiterlaufen: in «Klar strukturiert» nur, wenn selbst gewählt (ein alter, gespeicherter Standardwert zählt nicht).
  const autoOn = () => (state.settings.mode !== "normal" && !state.settings.autoChosen ? false : (state.settings.autoPlay ?? state.settings.mode === "normal"));
  applyCalm(calmOn());
  themeSel.addEventListener("change", () => { keepSetting({ theme: applyTheme(themeSel.value) }); });
  // Vorwissen und Interessen gehen zusammen als Profil in die Erzeugung.
  const profile = (l) => profileOf(state.settings, l), readerProfile = (l) => profileOf(state.settings, kidsMode(state.settings) ? null : l); // Hilfen in der Lektion: im Modus «Kinder» immer die Altersgruppe, auch in einer freigegebenen Lektion der Erwachsenen (N-8)
  // Merkliste
  let later = [];
  const keepLater = async (items) => { later = items; if (store.ready) await store.saveLater(items); };
  // Merkliste ändern: zuerst den gespeicherten Stand lesen, damit ein Eintrag aus einem anderen Fenster nicht verloren geht.
  let laterChain = Promise.resolve(); // nacheinander: zwei schnelle Änderungen lesen nicht denselben alten Stand
  const changeLater = (fn) => (laterChain = laterChain.catch(() => {}).then(async () => { const fresh = store.ready ? await store.getLater().catch(() => later) : later; await keepLater(fn(fresh)); }));
  // Heutiges Datum in der Zeit des Geräts (nicht UTC: sonst gilt kurz nach Mitternacht noch der Vortag)
  const today = () => { const d = now(), two = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const lessonLength = () => cleanLength(state.settings.lessonLength ?? "auto");
  const where = () => win.location.hash || (modeView(state.settings) ? "#" + modeView(state.settings) : "#karte"); // aktuelle Ansicht; im Kinder-Modus beginnt die App bei Pico
  const clearMode = () => state.settings.mode !== "normal"; // «Klar strukturiert» oder «Standard»
  const contentLanguage = () => cleanLanguage(state.settings.language);
  // Zweck: «Entdecken» (frei, ohne Bewertung) oder «Lernen» (Wiederholen nach Abstand, Lernbegleiter)
  const learnMode = () => state.settings.purpose === "learn";
  const tutorOn = () => state.settings.tutor ?? learnMode();
  // Lernhilfen gibt es nur im Modus «Lernen», jede einzeln abschaltbar (Einstellungen → Lernen).
  const aid = (name) => learnMode() && state.settings[name] !== false;
  // Modus-Schalter in der Kopfzeile: in jeder Ansicht da, wirkt sofort.
  const purposeBtn = (id, label) => h("button", { type: "button", "data-purpose": id, "aria-pressed": "false", text: label, onclick: () => {
    const go = (hash) => { if (win.location.hash === hash) route(); else win.location.hash = hash; }; // gleiche Adresse löst kein hashchange aus (zehnte Prüfung)
    if (purposeOf(state.settings) === id) { const v = modeView(state.settings); if (v && !view.querySelector("#firma, .pico-page")) go("#" + v); return; }
    const fromView = modeView(state.settings), before = where(); keepSetting({ purpose: id, tutor: null }); applyPurpose(); // «before»: ohne Adresse hängt where() vom Modus ab
    if (modeView(state.settings)) { go("#" + modeView(state.settings)); return; } // Kinder, Firma: zur Ansicht des Modus (modes.js)
    if (fromView && before === "#" + fromView) { go("#karte"); return; } // aus der Ansicht eines Modus zurück zur Wandtafel
    const here = where().slice(1);
    if (mapView?.active()) mapView.refresh();
    else if (here === "karten") {
      // Eine laufende Wiederholung läuft zu Ende; der neue Modus gilt danach.
      const running = view.querySelector('[data-review="running"]');
      // Die gemischte Wiederholung ist selbst eine Lernhilfe: sie endet mit dem Wechsel zu «Entdecken».
      if (!running || (state.mixed && id !== "learn")) { showCards(); return; }
      if (id === "learn") { doc.getElementById("review-note")?.remove(); return; }
      doc.getElementById("hard-cards")?.dispatchEvent(new doc.defaultView.Event("aids-off")); doc.getElementById("due-all")?.remove(); // Lernhilfen («Heute fällig» auch, Prüfung 12): gehören nicht in den Modus «Entdecken»
      if (!doc.getElementById("review-note")) running.after(h("p", { id: "review-note", class: "meta", role: "status", text: "Der Modus «Entdecken» gilt, sobald diese Wiederholung fertig ist." }));
    }
    else if (here === "profil") { const r = doc.getElementById(id === "learn" ? "purpose-learn" : "purpose-explore"); if (r) r.checked = true; }
    else if (here === "lektion") state.current?.applyMode?.();
  } });
  const purposeBox = h("div", { id: "purpose", class: "purpose", role: "group", "aria-label": "Modus" }, purposeBtn("explore", "Entdecken"), purposeBtn("learn", "Lernen"), ...EXTRA_MODES.map(([id, label]) => purposeBtn(id, label)));
  let lock = null; const applyPurpose = () => { for (const b of purposeBox.querySelectorAll("button")) { const p = b.getAttribute("data-purpose"); b.setAttribute("aria-pressed", p === purposeOf(state.settings) ? "true" : "false"); b.hidden = !["explore", "learn"].includes(p) && !shownModes(state.settings).some(([m]) => m === p); } doc.documentElement.classList.toggle("kids-mode", purposeOf(state.settings) === "kids"); lock?.sync(); state.crossCheck?.sayNotice(); if (settingsLoaded) markLock(win, state.settings); /* zusätzliche Modi nur, wenn in den Einstellungen aktiviert */ if (!learnMode()) markDue(nav.querySelector('a[href="#karten"]'), 0); }; // «Entdecken»: keine Zahl fälliger Karten am Reiter (neunte Prüfung, E3)
  nav.appendChild(purposeBox); applyPurpose(); lock = createKidsLock({ h, doc, win, nav, view, state, store, keepSetting, applyPurpose, now, safe, route: () => route(), allLessons: () => visibleLessons() /* ungefiltert wie Pico: kidsMayOpen entscheidet (B-4) */, cardsOf: (l) => cardsOf(l), stop: () => stopCurrent(), closeQuick: () => quick.hide() }); lock.sync(); // gleich gesperrt, nicht erst nach dem Laden der Lektionen; Eltern-Sperre des Kinder-Modus (kids-lock-view.js)
  const languageOf = (lesson) => cleanLanguage(lesson?.language ?? lesson?.steps?.[0]?.lines?.[0]?.language); // Fragen in der Sprache der Lektion
  const RATES = [["0.85", "Langsam"], ["1", "Normal"], ["1.15", "Zügig"], ["1.3", "Schnell"]];
  const speechRate = () => { const r = Number(state.settings.rate); return RATES.some(([v]) => Number(v) === r) ? r : 1; };
  // Vollbild: nur Tafel, Text und Bedienung; ein Ansichtswechsel oder Escape beendet es.
  let focusBtn = null;
  const setFocusMode = (on) => {
    doc.documentElement.classList.toggle("focus-mode", !!on); if (on && doc.activeElement?.closest?.(FOCUS_HIDDEN)) (focusBtn?.isConnected ? focusBtn : doc.querySelector('[data-act="play"]'))?.focus?.(); // verborgen im Vollbild: Fokus auf «Vollbild beenden» (Prüfung 14, 15)
    if (focusBtn) { focusBtn.setAttribute("aria-pressed", on ? "true" : "false"); focusBtn.textContent = on ? "Vollbild beenden" : "Vollbild"; } fullscreen.follow(!!on); // das Browser-Vollbild geht mit (fullscreen.js)
  };
  const session = (() => { try { return win.sessionStorage; } catch { return null; } })(); const jumps = createJumpLog(win, { context: () => { const c = state.current; const i = c?.player?.position?.().index; return `${win.location.hash || "#karte"}${Number.isInteger(i) ? `, Schritt ${i + 1}` : ""}, Stimme: ${voice.mode()}${c?.player?.state?.().playing ? ", läuft" : ""}`; } , storage: session, every: (fn, ms) => { globalThis.setInterval(fn, ms).unref?.(); }, /* unref: hält unter Node (Tests) den Prozess nicht offen */ visible: () => doc.visibilityState !== "hidden", navType: () => win.performance?.getEntriesByType?.("navigation")?.[0]?.type ?? "", discarded: () => doc.wasDiscarded === true });
  const fullscreen = createFullscreen(doc, { storage: session, log: (t) => jumps.event(t), onChange: (on) => jumps.event(on ? "Browser-Vollbild ein" : "Browser-Vollbild aus"), onExit: (why) => { jumps.event(`Browser-Vollbild von aussen beendet (${why})`); const byVoice = /^ohne Taste/.test(why) && voice.mode() === "claude" && voice.claudeSpeaking(); if (doc.visibilityState !== "hidden" && !/F11/.test(why) && !byVoice) closeEscapables(doc, { quick, closeIntro: () => infoBtn.click() }); /* F11 oder natürlichen Stimme: kein Escape, nichts schliessen (Prüfung 5.12. Abend) */ if (byVoice && doc.documentElement.classList.contains("focus-mode")) fullscreenHint(doc, h, { storage: session, refocus: () => (focusBtn?.isConnected ? focusBtn : view).focus({ preventScroll: true }) }); } /* Natürliche Stimme in der Einbettung: Hinweis auf das Vollbild des Browsers (Entscheid Guy, 5.12.2026) */ }); nav.appendChild(fullscreen.button(h)); // die Vollbild-Ansicht der Lektion bleibt stehen (Prüfung 5.12. Nachmittag)
  // Tastatur in der Lektion: Pfeile blättern, Leertaste spielt ab oder pausiert.
  doc.addEventListener("keydown", (ev) => {
    // preventDefault: Dieses Escape gehört dem Vollbild. Ein Escape, das nichts beansprucht, beendet auf der Plattform das Vorlesen.
    if (lock.keys(ev)) return; const cmdK = (ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey && (ev.key === "k" || ev.key === "K"); // gesperrter Kinder-Modus: keine Suche, keine Hilfe, keine Sprachbefehle
    if (quick.isOpen()) { if (ev.key === "Escape") { ev.preventDefault(); quick.hide(); } else if (cmdK) { ev.preventDefault(); quick.show(); } return; } // offen: Tasten gehören der Schnellsuche
    if (ev.key === "Escape" && ev.defaultPrevented) return; // dieses Escape hat schon etwas geschlossen (Menü «…», Poster): nicht auch noch die Anleitung (neunte Prüfung, E2)
    if (ev.key === "Escape" && doc.getElementById("intro") && !doc.documentElement.classList.contains("focus-mode")) { ev.preventDefault(); infoBtn.click(); return; } // im Vollbild ist die Anleitung verborgen: Escape gehört dem Vollbild
    if (ev.key === "Escape" && doc.documentElement.classList.contains("focus-mode")) { ev.preventDefault(); setFocusMode(false); return; }
    const macField = ev.ctrlKey && !ev.metaKey && /Mac|iP(hone|ad)/.test(win.navigator?.platform ?? "") && ev.target?.closest?.("input, textarea"); // Ctrl+K löscht dort bis zum Zeilenende
    if (cmdK && !macField) { ev.preventDefault(); const field = mapView?.active() ? doc.getElementById("map-search") : null; if (field && !field.closest("[hidden]")) { field.focus(); field.select?.(); } else quick.show(); return; }
    const keys = state.current?.keys, act = keys && where() === "#lektion" ? lessonAction(ev) : null;
    if (act === "help") { ev.preventDefault(); if (doc.documentElement.classList.contains("focus-mode")) setFocusMode(false); infoBtn.click(); const k = doc.getElementById("keys-help")?.closest("details"); if (k) { k.open = true; k.querySelector("summary")?.focus(); } return; } // «?»: gleich bei den Tastenkürzeln
    const fn = act?.startsWith("step:") ? keys.step && (() => keys.step(Number(act.slice(5)) - 1)) : keys?.[act];
    if (fn) { ev.preventDefault(); fn(); }
  });

  async function safe(fn, fallback, ms = 10000) { // ms: Zeitlimit; das Lesen einer ganzen Lektion bekommt 30 Sekunden (Nachprüfung 11, N-6)
    let timer;
    try {
      return await Promise.race([fn(), new Promise((_, rej) => { timer = setTimeout(() => rej({ code: "timeout" }), ms); })]);
    } catch { return fallback; } finally { clearTimeout(timer); }
  }
  // Fingerabdruck einer Lektion: Inhalt der Schritte, unabhängig von der Reihenfolge der Felder (die Datenbank sortiert sie um).
  const canon = (v) => (Array.isArray(v) ? "[" + v.map(canon).join(",") + "]"
    : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}" : JSON.stringify(v ?? null));
  const hash = (str) => { let x = 5381; for (let i = 0; i < str.length; i++) x = ((x << 5) + x + str.charCodeAt(i)) | 0; return (x >>> 0).toString(36) + "." + str.length; };
  const signature = (l) => `${l.status}|${l.asOf}|${hash(canon(bareSteps(l.steps)))}`; // ohne Aussagen: Gegenprüfung ist keine neue Fassung (B1)
  const sideOf = (l) => canon([l.checkedAt ?? "", l.issues ?? [], l.practice?.requirements ?? [], l.practice?.pitfalls ?? [], l.sources ?? [], l.practice?.guide ?? [], l.practice?.guideVia ?? "", l.outdated ?? [], l.noClaim ?? [], l.verifiedAt ?? "", l.verifyTerms ?? [], l.confirmedAt ?? "", l.changedReason ?? null, l.excluded ?? []]); // was eine Teil-Aktualisierung oder Prüfung einer Unterlage ändert
  // Eine Lektion, die gerade mit «Rückgängig» gelöscht wird, gilt in diesem Fenster schon als weg.
  const everyLesson = () => [...state.lessons, ...[...state.local.values()].filter((l) => !state.lessons.some((x) => x.id === l.id))];
  let undo = null; const visibleLessons = () => everyLesson().filter((l) => !undo?.has(l.id));
  const allLessons = () => (kidsMode(state.settings) ? visibleLessons().filter((l) => l.audience === "kids") : visibleLessons()); // Kinder-Modus: eigene Tafel, die Lektionen der Eltern bleiben ausgeblendet (Guy, 13.12.2026)

  // Eigenes zu einer Lektion (Notizen, eigene Karten): im Zustand gehalten, damit jede Ansicht sofort damit rechnet.
  const extrasOf = (id) => cleanExtras(state.extras[id]); followReset(store, state); // neue Fassung: der Zustand zieht nach (Prüfung 12, N-2)
  // Karten der Lektion, dazu Karten aus ihren Befehlen (ausser es gibt schon eine Karte mit diesem Befehl als Antwort).
  const baseCardsOf = (lesson) => { const base = Array.isArray(lesson?.cards) ? lesson.cards : [], backs = new Set(base.map((c) => String(c?.back?.text ?? c?.back ?? "").trim()));
    return [...base, ...commandCards(lesson).filter((c) => !backs.has(c.back.text))]; }; // auch der Karten-Editor rechnet damit (Ausblenden, Duplikate)
  const cardsOf = (lesson, id = lesson?.id) => learnableCards(mergeCards(baseCardsOf(lesson), state.extras[id], languageOf(lesson)), lesson); // W7: pausiert
  async function changeExtras(id, fn) {
    const next = store.ready ? await store.changeExtras(id, fn) : cleanExtras(fn(extrasOf(id)));
    state.extras = { ...state.extras, [id]: next };
    return next;
  }
  // Ohne DB bleiben Lektionen nur im Speicher dieser Sitzung.
  async function keepLesson(lesson) {
    if (store.ready) return store.saveLesson(lesson);
    const id = lesson.id || globalThis.crypto.randomUUID();
    state.local.set(id, { ...lesson, id });
    return id;
  }
  async function loadLesson(id) {
    if (undo?.has(id)) return null; // zum Löschen vorgemerkt: gilt als weg
    const raw = store.ready ? await store.getLesson(id) : state.local.get(id);
    return raw ? { ...validateLesson(raw).lesson, id } : null;
  }

  // Löscht eine Lektion überall (Datenbank oder Sitzung) und räumt den Zustand auf.
  async function removeLesson(id, known = null) { // known: Kanten und Warteschlange, im Sammel-Lauf einmal gelesen
    const wasCurrent = state.current?.id === id;
    if (wasCurrent) stopCurrent();
    const pictures = imageAssetIds(everyLesson().find((l) => l.id === id));
    await live.cancel(id); // entsteht sie noch: nichts mehr nachspeichern und ein laufendes Speichern abwarten
    try { if (store.ready) await store.deleteLesson(id, known); else state.local.delete(id); } catch (e) { live.resume(id); throw e; }
    await deleteImages(assets, pictures);
    state.lessons = state.lessons.filter((l) => l.id !== id);
    state.queue = state.queue.filter((q) => (q.lessonId || q.id) !== id); // auch der Auftrag mit der Kennung der Lektion (Website, PDF)
    state.signatures.delete(id);
    state.extras = Object.fromEntries(Object.entries(state.extras).filter(([k]) => k !== id));
    if (wasCurrent) state.current = null;
    try { if (recall() === id) win.localStorage.removeItem("wandtafel.lesson"); } catch { /* nur Komfort */ }
  }
  const undoStack = h("div", { class: "undo-stack" }); root.appendChild(undoStack);
  undo = createUndoDelete({ h, bands: undoStack, removeLesson, messageOf, ms: undoMs, refocus: () => view.focus({ preventScroll: true }), onChange: async (id) => { if (mapView?.active()) { await mapView.refresh(); if (id) { const vis = (q) => [...doc.querySelectorAll(q)].find((n) => n.getAttribute("data-id") === id && !n.closest("[hidden]")); (vis("#lesson-list button[data-id]") ?? vis("svg.map [data-id]"))?.focus?.({ preventScroll: true }); } } }, /* nach «Rückgängig» zurück auf die sichtbare Lektion (Karte oder Liste) */ say: (t, why) => band("undo-failed", [t, why]) });
  const deleteLesson = (id, title) => { if (state.current?.id === id) { stopCurrent(); state.current = null; } undo.start(id, title); if (where() !== "#karte") win.location.hash = "#karte"; };
  const quick = createQuickOpen({ h, doc, lessons: allLessons, extras: () => state.extras, open: (id, step) => openLesson(id, { play: false, startAt: step ?? undefined, focusPlay: true }) });
  root.appendChild(quick.node);
  // Einführung hinter dem Info-Knopf: der Kasten steht über der Ansicht, bis er geschlossen wird.
  const infoBtn = h("button", { type: "button", class: "info-btn", "data-act": "intro", "aria-label": "So funktioniert die App", title: "So funktioniert die App", "aria-expanded": "false", text: "i" });
  infoBtn.onclick = () => { const open = doc.getElementById("intro"); if (open) { const inside = open.contains(doc.activeElement); open.remove(); if (inside) infoBtn.focus(); } else { bands.after(introBox(h, { onClose: () => { infoBtn.setAttribute("aria-expanded", "false"); infoBtn.focus(); } })); doc.getElementById("intro").scrollIntoView?.({ block: "nearest" }); } infoBtn.setAttribute("aria-expanded", open ? "false" : "true"); };
  purposeBox.after(topbarMenu(h, win, [infoBtn, nav.querySelector('[data-act="fullscreen"]')])); // Handy: Anleitung und Vollbild im Menü «…»

  // ---------- Wandtafel ----------
  // Die Ansicht liegt in map-view.js; sie wird weiter unten erzeugt, sobald alles da ist, was sie braucht.
  let mapView = null;

  // ---------- Lektion ----------
  function stopCurrent(opt) { // keepDictation: Neuaufbau derselben Lektion, «Hören» läuft weiter (ohne Klick liesse es sich nicht neu starten; Prüfung 7)
    voiceNotice = null; if (opt?.keepDictation === true && state.current?.listening && dictation.active && !dictation.stopping) { state.current.player?.stop(); return; }
    if (state.current?.player) state.current.player.stop(); else voice.stop(); // auch ohne offene Lektion (Karteikarten, gemischte Wiederholung) verstummt die Stimme
    if (dictation.active) dictation.stop(); // auch, während das Mikrofon erst öffnet (Prüfung 6)
    dictTarget = null;
  }
  const onLesson = (cur) => state.current === cur && where() === "#lektion";

  const LOAD_FAILED = "Die Lektion konnte nicht geladen werden. Versuch es nochmals.", INCOMPLETE = "Die Lektion ist unvollständig, ein Teil kam nicht an. Erzeug sie über «Mehr» neu, wenn dir Schritte fehlen.";
  let opening = 0;
  async function openLesson(id, { play = false, flash = "", startAt, startLine, focusPlay = false, keep = false } = {}) { // focusPlay: der Fokus kommt danach auf die Wiedergabe (Schnellsuche, Prüfung 5.12. Abend M9)
    if (lock.denies(id)) return; const mine = ++opening, from = where(); // bei zwei schnellen Klicks zählt der letzte; gesperrter Kinder-Modus: nur freigegebene Lektionen
    undo.cancel(id); // eine zum Löschen vorgemerkte Lektion doch öffnen heisst: sie bleibt
    const lesson = await safe(() => loadLesson(id), undefined, 30000);
    if (mine !== opening) return; band("lesson-failed", lesson === undefined ? [LOAD_FAILED] : null); if (lesson === undefined) return; // Lesefehler oder Zeitlimit: Meldung, die Ansicht und der Fokus bleiben (elfte Prüfung, C-3)
    if (!lesson && keep) return false; // keep: die offene Lektion bleibt, der Aufrufer meldet es («Wo bin ich?»)
    if (!lesson) { stopCurrent(); state.current = null; if (win.location.hash === "#lektion") showLesson(); return; } // weg: die laufende verstummt trotzdem
    if (where() !== from && where() !== "#lektion") return; // während des Ladens zu einer anderen Ansicht gewechselt: dort bleiben, auch state.current (Prüfung 6.12.2026, Prüfung 7)
    const hears = state.current?.id === id && !!state.current.listening && where() === "#lektion"; stopCurrent({ keepDictation: hears }); // dieselbe Lektion neu geöffnet (Abgleich, Übersetzung): «Hören» bleibt an
    const [progress, edges] = await Promise.all([safe(() => store.getProgress(id), { seen: [] }), safe(() => store.listEdges(), null)]); if (edges) state.edges = edges; // Verbindungen für «Wo bin ich?», auch nach einer neuen Unterlektion
    if (mine !== opening || (where() !== from && where() !== "#lektion")) return;
    state.current = { id, lesson, play, flash, ...(hears && dictation.active ? { listening: true } : {}), ...(Number.isInteger(startAt) ? { startAt, ...(Number.isInteger(startLine) ? { startLine } : {}) } : {}), ...(focusPlay ? { focusPlay } : {}), player: null, note: null, lastVisit: progress.lastVisit ?? "", seen: new Set(progress.seen.filter((i) => i < lesson.steps.length)) };
    remember(id);
    if (win.location.hash !== "#lektion") win.location.hash = "#lektion"; else showLesson();
  }

  const live = createLive({ state, keepLesson, openLesson, signature, stopCurrent, showLesson: () => showLesson(), onLessonView: () => where() === "#lektion", incompleteText: INCOMPLETE, hasStore: () => store.ready, exists: async (id) => !!(await store.getLesson(id)), clock: () => now().getTime() });
  function pendingFor(id) { return state.queue.find((q) => q.lessonId === id && ["open", "working"].includes(effectiveStatus(q, now()))); }

  // Die Ansicht liegt in lesson-view.js; hier nur das Paket mit allem, was sie braucht.
  const lessonCtx = { where, showCards: () => showCards(), baseCardsOf, applyCalm, calmOn, autoOn, changeLater, planOf: live.planOf, markJump: (n) => jumps.mark(n), setVoiceNotice: (fn) => { voiceNotice = fn; }, again: () => showLesson(), INCOMPLETE, RATES, SOURCE_LABEL, VOICE_LABEL, SVG_NS, formatDate, messageOf, allLessons, assets, canSendImages, clearMode, deleteLesson, contentLanguage, dictation, doc, downloads, getLater: () => later, h, keepLater, keepLesson, keepSetting, languageOf, lessonLength, now, onLesson, openLesson, pendingFor, profile: readerProfile, lessonProfile: profile, safe, sample, setDictTarget: (t) => { if (dictTarget && dictTarget !== t) dictTarget.state?.("idle", "taken"); dictTarget = t; dictation.fresh?.(); }, setFocusBtn: (b) => { focusBtn = b; }, setFocusMode, signature, speechRate, state, store, storeImages, today, translator, tutorOn, view, voice, wait, win, cardsOf, changeExtras, extrasOf, learnMode, aid, startQueue, fetchBlob: (id) => fetchBlob(id) };
  function showLesson() { const a = doc.activeElement, had = view.contains(a), key = had && a.getAttribute?.("data-act"); mapView.clear(); showLessonView(lessonCtx); if (had && (doc.activeElement === doc.body || !doc.activeElement?.isConnected)) { const n = [...view.querySelectorAll(`[data-act="${String(key).replace(/["\\]/g, "")}"]`)].find((x) => !x.closest("[hidden]")) ?? view, d = n.closest?.("details:not([open])"), sum = d?.querySelector("summary"); (sum && n !== sum ? sum : n).focus({ preventScroll: true }); } } // Neuaufbau von aussen (Task, anderes Fenster): Fokus auf denselben Knopf, sonst in die Ansicht (Prüfung 5.12. Nachmittag, Mittel 9)

  // ---------- Karteikarten ----------
  // Die Ansicht liegt in cards-view.js; hier nur das Paket mit allem, was sie braucht.
  // Karten einer bestimmten Lektion wiederholen (aus «Heute fällig», wenn die gemischte Wiederholung aus ist)
  const reviewLesson = async (id) => { const lesson = await safe(() => loadLesson(id), undefined, 30000); band("lesson-failed", lesson === undefined ? [LOAD_FAILED] : null); if (!lesson) return; stopCurrent(); state.current = { id, lesson, play: false, player: null, seen: new Set((state.progress[id]?.seen ?? []).filter((i) => i < lesson.steps.length)) }; remember(id); if (win.location.hash === "#karten") showCards(); else win.location.hash = "#karten"; };
  const cardsCtx = { sample, profile: readerProfile, clearMode, calmOn, languageOf, baseCardsOf, reviewLesson, reviewAll: () => reviewAll(), again: () => showCards(), aid, allLessons, openLesson, cardsOf, changeExtras, extrasOf, h, learnMode, messageOf, now, safe, speechRate, state, stopCurrent, store, view, voice, win };
  function showCards() { const had = view.contains(doc.activeElement); mapView.clear(); if (state.mixed && learnMode()) showMixed(cardsCtx); else { state.mixed = false; showCardsView(cardsCtx); } if (had && (doc.activeElement === doc.body || !doc.activeElement?.isConnected)) view.focus({ preventScroll: true }); } // Anstoss aus der Ansicht: der Fokus bleibt nach dem Neuaufbau darin (Prüfung 15)
  // Gemischte Wiederholung über alle Lektionen: läuft in der Ansicht «Karteikarten», bis man sie verlässt.
  const reviewAll = (only) => { state.mixed = only instanceof Set ? only : true; /* Prüfungsziel: nur dessen Lektionen */ if (win.location.hash !== "#karten") win.location.hash = "#karten"; else showCards(); };

  // ---------- Profil ----------
  // Die Ansicht liegt in settings-view.js; hier nur das Paket mit allem, was sie braucht.
  // Ein gespeichertes Bild als Datei holen (für die Sicherung)
  const fetchBlob = async (id) => { const r = await win.fetch("/_blob/" + id); if (!r.ok) throw new Error("image"); return r.blob(); };
  // Fehlersuche: unerwartete Sprünge der Ansicht festhalten (siehe jump-log.js)
  // Schliessbarer Hinweis über der Ansicht (ersetzt einen früheren mit derselben id; ohne Sätze verschwindet er). Jeder Satz für sich, damit die Übersetzung greift.
  const band = (id, parts) => { doc.getElementById(id)?.remove(); if (parts?.length) bands.appendChild(h("div", { id, class: "band", role: "status" }, ...parts.flatMap((t) => [h("span", { text: t }), doc.createTextNode(" ")]), h("button", { type: "button", text: "Schliessen", onclick: (ev) => { ev.currentTarget.parentElement.remove(); view.focus({ preventScroll: true }); } }))); };
  const settingsCtx = { lock, where, showCards: () => showCards(), openLesson, changeExtras, freshTask, scheduler: createScheduler({ mcp, taskId: queueTaskId, trusted: taskTrusted }), drain, queueRun, queueCounts, nextRunText, queueTaskId, taskTrusted, confirmTask, knownTask: confirmedTask, allLessons, live, languageOf, pendingFor, profile, startQueue, autoOn, keepPending: () => undo.cancelAll(), band, fullscreen, reroute: () => route(), jumps, fetchBlob, signature, applyPurpose, TASK_ID, RATES, VOICE_LABEL, messageOf, applyCalm, applyTheme, applyUiLanguage, assets, calmOn, canSendImages, clearMode, contentLanguage, desktop, dictation, doc, downloads, h, keepSetting, lessonLength, now, reload, sample, settingsLoaded, speechRate, state, stopCurrent, store, themeSel, today, view, voice, win, usage };
  const crossCheck = createCrossCheck({ mcp, store, win, now: () => now().getTime(), state, band }); settingsCtx.crossCheck = state.crossCheck = crossCheck;
  let settingsOpen = 0; // zählt jedes Öffnen und jeden Wechsel der Ansicht
  async function showSettings() {
    const my = ++settingsOpen;
    mapView.clear();
    const { showSettings: show } = await import("./settings-view.js"); // lädt erst beim ersten Öffnen
    await freshTask().catch(() => {});
    if (my !== settingsOpen || where() !== "#profil") return; // inzwischen zu einer anderen Ansicht gewechselt: nicht darüber zeichnen
    await show(settingsCtx);
  }

  const mapCtx = { translator, voice, languageOf, speechRate, signature, changeExtras, drain, changeLater, live, deleteLesson, downloads, fetchBlob, removeLesson, INCOMPLETE, QUEUE_TASK, SVG_NS, messageOf, allLessons, assets, canSendImages, clearMode, contentLanguage, doc, getLater: () => later, h, keepLater, keepLesson, keepSetting, learnMode, lessonLength, loadLesson, mcp, now, openLesson, profile, queueTaskId, taskTrusted, recall, remember, safe, sample, settingsLoaded, showCards, state, stopCurrent, store, storeImages, today, view, win, cardsOf, aid, reviewAll, startQueue, queueRun, nextRunText };
  mapView = createMapView(mapCtx); Object.assign(cardsCtx, { keepSetting, downloads }); // Karteikarten: Einprägehilfe, Karten als Datei
  async function showFirma() { const my = ++settingsOpen; mapView.clear(); const { showCompany } = await import("./company-view.js"); if (my === settingsOpen && where() === "#firma") showCompany({ h, view, stopCurrent, downloads, lang: () => state.settings.uiLanguage }); } // Firmen-Modus (Vorführung)
  const picoCtx = { allLessons: visibleLessons, cardsOf, h, now, openLesson, safe, speechRate, state, stopCurrent, store, view, voice, win, lock, again: () => showPico() };
  async function showPico() { const my = ++settingsOpen; mapView.clear(); const { showPico: show } = await import("./pico-view.js"); if (my === settingsOpen && where() === "#kinder") show(picoCtx); } async function showGoalView() { const my = ++settingsOpen; mapView.clear(); const { showGoal } = await import("./goal-view.js"); if (my === settingsOpen && where() === "#ziel") await showGoal({ ...mapCtx, h, reviewAll, contentLanguage }); } // Kinder-Modus «Pico» (pico-view.js), lädt erst beim ersten Öffnen; Prüfungsziel (goal-view.js)
  picoCtx.make = mapCtx; // neue Lektionen nach Picos Fragen (pico-more.js)
  // ---------- Routing ----------
  function route() {
    if (lock.guard(where().slice(1))) return; const name = where().slice(1), adopt = EXTRA_MODES.find(([m, , flag, v]) => v === name && state.settings[flag] === true && purposeOf(state.settings) !== m);
    if (adopt) { keepSetting({ purpose: adopt[0], tutor: null }); applyPurpose(); } // Zurück-Taste, Direktaufruf: die Adresse eines aktivierten Modus wählt ihn, Kopfzeile und Ansicht stimmen überein
    const id = isModeView(name, state.settings) ? name : Object.hasOwn(VIEWS, name) || (name === "ziel" && learnMode()) ? name : "karte"; // nicht #constructor, #toString … (Prüfung 5.12. Abend)
    for (const [k, a] of Object.entries(navLinks)) { if (k === id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); } doc.getElementById("voice-band")?.remove(); // der Stimmen-Hinweis gehört zur verlassenen Ansicht (Prüfung 16)
    if (id !== "lektion") { stopCurrent(); setFocusMode(false); doc.getElementById("print-root")?.remove(); } // die Druckkopie des Spickzettels gehört zur Lektion
    if (id !== "lektion" && state.current?.swapOnLeave) state.current = state.current.swapOnLeave(); // eine wartende Übersetzung gilt ausserhalb der Lektion sofort
    if (id !== "karten") state.mixed = false;
    if (id !== "profil") settingsOpen++; // ein noch ladendes «Einstellungen» zeichnet danach nicht mehr
    if (id === "karte") mapView.show();
    else if (id === "lektion") showLesson();
    else if (id === "karten") showCards();
    else if (id === "kinder") showPico();
    else if (id === "firma") showFirma(); else if (id === "ziel") showGoalView();
    else showSettings();
    if (routed) view.focus({ preventScroll: true }); // nach einem Wechsel beginnt die Tastatur in der neuen Ansicht, ohne dass die Seite springt
    routed = true;
  }
  let routed = false; view.setAttribute("tabindex", "-1");
  win.addEventListener("hashchange", route); navLinks.karte.addEventListener("click", () => { if (routed && where() === "#karte" && !mapView.active()) route(); }); // z. B. aus der laufenden Runde: gleiche Adresse, kein hashchange

  // ---------- Daten ----------
  // Alles Unabhängige gleichzeitig laden; die Warteschlange einmal lesen und für Prüfen und Aufräumen weitergeben.
  const [queue0, loaded, tips0, later0, extras0, edges0] = await Promise.all([safe(() => store.listQueue(), null), safe(() => store.listLessons(), null), safe(() => store.getTips(), []), safe(() => store.getLater(), []), safe(() => store.listExtras(), {}), safe(() => store.listEdges(), [])]); state.edges = edges0 ?? []; usage.recordQueue(queue0); // vor dem Aufräumen: erledigte Aufträge zählen, bevor sie verschwinden Verbindungen gleich mitladen: «Wo bin ich?» kennt das Thema ohne Besuch der Wandtafel (Prüfung 7).
  const checked = queue0 ? await safe(() => store.applyChecks(queue0), []) : await safe(() => store.applyChecks(), []); // Ergebnisse von Teil-Aktualisierungen übernehmen, bevor erledigte Einträge verschwinden
  state.lessons = (checked?.length ? await safe(() => store.listLessons(), null) : null) ?? loaded ?? [];
  const loadBand = !loaded && !state.lessons.length && store.ready ? bands.appendChild(h("div", { class: "band", role: "alert", text: "Die Lektionen konnten nicht geladen werden. Lade die Seite neu. Solange erscheint die App leer, deine Lektionen sind aber noch da." })) : null;
  await safe(() => store.pruneQueue(checked?.length ? null : queue0), null);
  state.queue = await safe(() => store.listQueue(), []); state.tips = tips0; later = later0; state.extras = extras0;
  for (const l of state.lessons) { state.signatures.set(l.id, signature(l)); state.edits.set(l.id, String(l.editedAt ?? "")); }
  const lastId = recall();
  if (win.location.hash === "#lektion" || win.location.hash === "#karten") {
    const lesson = lastId ? await safe(() => loadLesson(lastId), null) : null;
    if (lesson) {
      const progress = await safe(() => store.getProgress(lastId), { seen: [] });
      state.current = { id: lastId, lesson, play: false, player: null, lastVisit: progress?.lastVisit ?? "", seen: new Set((progress?.seen ?? []).filter((i) => i < lesson.steps.length)) };
    }
  }
  if (!win.location.hash) { try { win.history.replaceState(null, "", where()); } catch { /* eingebettet ohne Verlauf */ } } // Zurück auf den ersten Eintrag zeigt wieder die Start-Ansicht (zehnte Prüfung, Nachbefund 6)
  route(); crossCheck.update();

  let watchWarned = false;
  function watchFailed() { if (watchWarned) return; watchWarned = true; bands.appendChild(h("div", { class: "band", role: "status", text: "Die Daten werden gerade nicht aktualisiert. Lade die Seite neu, um den neuesten Stand zu sehen." })); }
  store.watchLessons(createLessonSync({ state, store, live, win, validateLesson, signature, sideOf, stopCurrent, showLesson: () => showLesson(), showCards: () => showCards(), openLesson, mapView, onList: () => loadBand?.remove(), onNew: newLessonNote(band, () => doc.getElementById("new-lessons-band")) }), watchFailed); createLiveRefresh({ store, doc, win, state }); // sparsames Nachlesen, ohne Neuladen
  store.watchQueue((list) => {
    state.queue = list; usage.recordQueue(list); if (list.some((q) => q.status === "done" && ["url", "pdf", "research", "refresh"].includes(q.type) && !q.tidied)) store.tidyTaskLessons(list).catch(() => {}); // Verbrauchsanzeige; Website/PDF gleich aufräumen (Mittel 2)
    if (list.some((q) => q.status === "done" && (["check", "verify"].includes(q.type) || (q.type === "refresh" && q.result)))) store.applyChecks().catch(() => {});
    mapView.refreshQueue();
    drain.update(); crossCheck.update();
    state.current?.updateResearch?.(); state.taskBox?.refresh(); // Einstellungen → Recherche-Task: Zähler
    if (!staleTick && list.some((q) => q.status === "working")) { staleTick = setTimeout(stalePoll, 60000); staleTick?.unref?.(); }
  }, watchFailed);

  // Eigenes Symbol im Fenster der installierten App (nur Zierde)
  const icon = desktop?.app?.dock ? dockIcon(doc) : null; if (icon) { try { desktop.app.dock.setIcon(icon).catch(() => {}); } catch { /* egal */ } }
}

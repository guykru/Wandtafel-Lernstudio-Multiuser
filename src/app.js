// Verdrahtung: Fähigkeiten laden, Ansichten zeichnen, Aktionen ausführen.
import { validateLesson, normalizeTitle, imageAssetIds } from "./schema.js";
import { createVoice } from "./voice.js";
import { createStore } from "./store.js";
import { generateQuick, generateTips, generateFromImages, cleanLength, cleanLanguage } from "./generate.js";
import { checkFiles, shrinkImage, uploadImage, deleteImages, imageUrl } from "./images.js";
import { classifyInput, extractPdfText } from "./sources.js";
import { createDictation } from "./ask.js";
import { effectiveStatus, queueLabel } from "./queue.js";
import { createTranslator } from "./i18n.js";
import { EN, EN_PATTERNS } from "./i18n-en.js";
import { layoutMap, renderMap, tidyPositions, MAP } from "./map.js";
import { dueCards, dueSummary, nextDue, rate } from "./review.js";
import { buildPaths } from "./paths.js";
import { showLesson as showLessonView } from "./lesson-view.js";
import { showSettings as showSettingsView } from "./settings-view.js";
import { buildList, LIST_SORTS } from "./listview.js";
import { renderCards, renderReview } from "./cards.js";
import { renderQuiz } from "./quiz.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const VIEWS = { karte: "Landkarte", lektion: "Lektion", karten: "Karteikarten", profil: "Einstellungen" };
const SOURCE_LABEL = { claude: "Claude-Wissen", document: "eigene Unterlage", website: "Website", research: "Recherche" };
const VOICE_LABEL = { claude: "Claude-Stimme", system: "Eingebaute Stimme", off: "Ohne Stimme" };
const MESSAGES = {
  no_sample: "Erzeugen ist hier nicht möglich. Öffne die App in Claude.",
  rate_limited: "Im Moment sind zu viele Anfragen offen. Versuch es in ein paar Minuten nochmals.",
  not_granted: "Der Zugriff auf Claude wurde nicht erlaubt. Ohne ihn kann die App keine Lektionen erzeugen.",
  no_db: "Speichern ist hier nicht möglich.",
  quota_exceeded: "Der Speicher der App ist voll.",
  image_rejected: "Claude konnte das Bild nicht annehmen. Versuch es mit einem kleineren Ausschnitt als PNG oder JPEG.",
  images_unavailable: "In diesem Fenster kann die App keine Bilder an Claude senden.",
};
const INPUT_CODES = ["empty", "bad_url", "no_text", "bad_pdf", "no_assets", "upload_failed", "bad_files", "too_many_steps", "need_topic", "busy_research"];
const messageOf = (e) => MESSAGES[e?.code] ?? (INPUT_CODES.includes(e?.code) && e.message ? e.message : "Das hat nicht geklappt. Versuch es nochmals.");
const formatDate = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "") ? iso.split("-").reverse().join(".") : "unbekannt");

export async function startApp({ claude, document: doc, now = () => new Date(), wait, shrink = shrinkImage, reload } = {}) {
  const win = doc.defaultView;
  const root = doc.getElementById("app");
  const h = (tag, props = {}, ...children) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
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
  const nav = h("nav", { class: "topbar", "aria-label": "Ansichten" }, h("h1", { class: "hand", text: "Wandtafel Lernstudio" }));
  // Designs zur Auswahl; die Wahl gilt sofort und wird gespeichert.
  const THEMES = [["chalk", "Kreidetafel"], ["slate", "Schiefertafel"], ["flexunite", "fleXunite"], ["modern", "Dunkel"]];
  const applyTheme = (t) => {
    const theme = THEMES.some(([id]) => id === t) ? t : "chalk";
    doc.documentElement.setAttribute("data-theme", theme);
    themeSel.value = theme;
    try { win.localStorage.setItem("wandtafel.theme", theme); } catch { /* nur Komfort */ }
    return theme;
  };
  const themeSel = h("select", { "data-act": "theme", id: "set-theme", "aria-label": "Design" }, ...THEMES.map(([id, label]) => h("option", { value: id, text: label })));
  let startTheme = "chalk";
  try { startTheme = win.localStorage.getItem("wandtafel.theme") || "chalk"; } catch { /* Standard */ }
  applyTheme(startTheme); // sofort, damit beim Laden nichts umspringt
  const navLinks = {};
  for (const [id, label] of Object.entries(VIEWS)) { navLinks[id] = h("a", { href: "#" + id, text: label }); nav.appendChild(navLinks[id]); }
  const bands = h("div", { id: "bands" });
  const view = h("main", { id: "view" }, h("p", { text: "Lade …" }));
  root.replaceChildren(h("div", { class: "app" }, nav, bands, view));

  const [db, sample, tts, dictationCap, desktop, assets, mcp, downloads] = await Promise.all(["db", "sample", "tts", "dictation", "desktop", "assets", "mcp", "downloads"].map(use));
  // Der geplante Task, der die Warteschlange abarbeitet; «Jetzt abarbeiten» startet ihn ausser der Reihe.
  // Die ID des Tasks steht in den Einstellungen (jede Kopie der App hat ihren eigenen Task).
  const QUEUE_TASK = { server: "Claude Code Remote", tool: "fire_trigger" };
  const TASK_ID = /^trig_[A-Za-z0-9]{6,64}$/;
  const queueTaskId = () => { const v = String(state.settings.queueTask ?? "").trim(); return TASK_ID.test(v) ? v : ""; };
  let queueFiredAt = 0;
  // Kann dieses Fenster Bilder an Claude senden? (ohne Nachfrage, kostet nichts)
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

  const state = { lessons: [], queue: [], settings: null, current: null, signatures: new Map(), local: new Map(), tips: [], progress: {}, edges: [] };
  // Schlägt das Laden fehl, gelten Standardwerte nur für diese Sitzung: Nebenbei-Speichern (Design, Länge, Tempo) überschreibt dann nichts.
  const loadedSettings = store.ready ? await safe(() => store.getSettings(), null) : null;
  const settingsLoaded = !!loadedSettings;
  state.settings = loadedSettings ?? { profile: "", profileOn: false, voice: "claude", autoPlay: true };
  const keepSetting = (patch) => {
    state.settings = { ...state.settings, ...patch };
    if (store.ready && settingsLoaded) store.saveSettings(state.settings).catch(() => {});
  };
  const voice = createVoice({ tts, synth: win.speechSynthesis ?? null, Utterance: win.SpeechSynthesisUtterance, mode: state.settings.voice, systemVoice: state.settings.systemVoice, wait });
  // Diktat einmal einrichten; die offene Lektion hängt sich als Ziel ein.
  let dictTarget = null;
  const dictation = createDictation(dictationCap, {
    onPartial: (t) => dictTarget?.text(t), onFinal: (t) => dictTarget?.text(t),
    onState: (st, reason) => { dictation.listening = st === "listening"; dictTarget?.state(st, reason); } });
  applyTheme(settingsLoaded ? state.settings.theme : startTheme);
  // Sprache der Bedienoberfläche: Deutsch im Code, Englisch als Übersetzung an Ort und Stelle
  const translator = createTranslator(root, EN, EN_PATTERNS);
  const applyUiLanguage = (lang) => {
    const en = lang === "en";
    doc.documentElement.lang = en ? "en" : "de";
    if (en) translator.enable(); else translator.disable();
  };
  applyUiLanguage(state.settings.uiLanguage);
  const applyCalm = (on) => doc.documentElement.classList.toggle("calm", !!on); // ruhige Darstellung: keine Animationen
  // Ohne ausdrückliche Wahl folgt die ruhige Darstellung der Version.
  const calmOn = () => state.settings.calm ?? (state.settings.mode !== "normal");
  applyCalm(calmOn());
  themeSel.addEventListener("change", () => { keepSetting({ theme: applyTheme(themeSel.value) }); });
  // Vorwissen und Interessen gehen zusammen als Profil in die Erzeugung.
  const profile = () => {
    const known = state.settings.profileOn ? String(state.settings.profile ?? "").trim() : "";
    const likes = String(state.settings.interests ?? "").trim();
    return [known, likes ? `Besondere Interessen: ${likes}` : ""].filter(Boolean).join(". ");
  };
  // Merkliste
  let later = [];
  const keepLater = async (items) => { later = items; if (store.ready) await store.saveLater(items); };
  const today = () => now().toISOString().slice(0, 10);
  const lessonLength = () => cleanLength(state.settings.lessonLength ?? "auto");
  const clearMode = () => state.settings.mode !== "normal"; // «Klar strukturiert» oder «Standard»
  const contentLanguage = () => cleanLanguage(state.settings.language);
  // Zweck: «Entdecken» (frei, ohne Bewertung) oder «Lernen» (Wiederholen nach Abstand, Lernbegleiter)
  const learnMode = () => state.settings.purpose === "learn";
  const tutorOn = () => state.settings.tutor ?? learnMode();
  const languageOf = (lesson) => cleanLanguage(lesson?.steps?.[0]?.lines?.[0]?.language); // Fragen in der Sprache der Lektion
  const RATES = [["0.85", "Langsam"], ["1", "Normal"], ["1.15", "Zügig"], ["1.3", "Schnell"]];
  const speechRate = () => { const r = Number(state.settings.rate); return RATES.some(([v]) => Number(v) === r) ? r : 1; };
  // Vollbild: nur Tafel, Text und Bedienung; ein Ansichtswechsel oder Escape beendet es.
  let focusBtn = null;
  let mapZoom = 1; // 1 = Grundgrösse der Punkte; bleibt beim Wechsel der Ansicht erhalten
  const setFocusMode = (on) => {
    doc.documentElement.classList.toggle("focus-mode", !!on);
    if (focusBtn) { focusBtn.setAttribute("aria-pressed", on ? "true" : "false"); focusBtn.textContent = on ? "Vollbild beenden" : "Vollbild"; }
  };
  // Tastatur in der Lektion: Pfeile blättern, Leertaste spielt ab oder pausiert.
  doc.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && doc.documentElement.classList.contains("focus-mode")) { setFocusMode(false); return; }
    const keys = state.current?.keys;
    if (!keys || (win.location.hash || "#karte") !== "#lektion" || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.defaultPrevented) return;
    const t = ev.target;
    if (t?.closest?.("input, textarea, select, button, a, summary, [contenteditable], #edit-box")) return;
    const act = { ArrowRight: keys.next, ArrowLeft: keys.prev, " ": keys.toggle }[ev.key];
    if (!act) return;
    ev.preventDefault(); act();
  });

  async function safe(fn, fallback) {
    let timer;
    try {
      return await Promise.race([fn(), new Promise((_, rej) => { timer = setTimeout(() => rej({ code: "timeout" }), 10000); })]);
    } catch { return fallback; } finally { clearTimeout(timer); }
  }
  // Fingerabdruck einer Lektion: Inhalt der Schritte, unabhängig von der Reihenfolge der Felder (die Datenbank sortiert sie um).
  const canon = (v) => (Array.isArray(v) ? "[" + v.map(canon).join(",") + "]"
    : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}" : JSON.stringify(v ?? null));
  const hash = (str) => { let x = 5381; for (let i = 0; i < str.length; i++) x = ((x << 5) + x + str.charCodeAt(i)) | 0; return (x >>> 0).toString(36) + "." + str.length; };
  const signature = (l) => `${l.status}|${l.asOf}|${hash(canon(l.steps ?? []))}`;
  const allLessons = () => [...state.lessons, ...[...state.local.values()].filter((l) => !state.lessons.some((x) => x.id === l.id))];

  // Ohne DB bleiben Lektionen nur im Speicher dieser Sitzung.
  async function keepLesson(lesson) {
    if (store.ready) return store.saveLesson(lesson);
    const id = lesson.id || globalThis.crypto.randomUUID();
    state.local.set(id, { ...lesson, id });
    return id;
  }
  async function loadLesson(id) {
    const raw = store.ready ? await store.getLesson(id) : state.local.get(id);
    return raw ? { ...validateLesson(raw).lesson, id } : null;
  }

  // Löscht eine Lektion überall (Datenbank oder Sitzung) und räumt den Zustand auf.
  async function removeLesson(id) {
    const wasCurrent = state.current?.id === id;
    if (wasCurrent) stopCurrent();
    const pictures = imageAssetIds(allLessons().find((l) => l.id === id));
    if (store.ready) await store.deleteLesson(id); else state.local.delete(id);
    await deleteImages(assets, pictures);
    state.lessons = state.lessons.filter((l) => l.id !== id);
    state.queue = state.queue.filter((q) => q.lessonId !== id);
    state.signatures.delete(id);
    if (wasCurrent) state.current = null;
    try { if (recall() === id) win.localStorage.removeItem("wandtafel.lesson"); } catch { /* nur Komfort */ }
  }
  // Rückfrage in der Seite; `after` läuft nach erfolgreichem Löschen.
  function confirmDelete(box, { id, title, say, after, returnFocus }) {
    const confirmBtn = h("button", { type: "button", "data-act": "delete-confirm", text: "Endgültig löschen" });
    const cancelBtn = h("button", { type: "button", "data-act": "delete-cancel", text: "Abbrechen", onclick: () => { box.replaceChildren(); returnFocus?.focus(); } });
    confirmBtn.addEventListener("click", async () => {
      confirmBtn.disabled = true;
      try { await removeLesson(id); box.replaceChildren(); after(); }
      catch (e) { confirmBtn.disabled = false; say(messageOf(e)); }
    });
    box.replaceChildren(h("div", { class: "note", role: "group", "aria-label": "Lektion löschen" },
      h("p", { text: `«${title}» wirklich löschen? Das lässt sich nicht rückgängig machen. Unterlektionen bleiben erhalten.` }),
      h("div", { class: "controls" }, confirmBtn, cancelBtn)));
    cancelBtn.focus();
  }

  // ---------- Landkarte ----------
  let mapParts = null;
  async function refreshMap() {
    if (!mapParts) return;
    const lessons = allLessons();
    const [edges, positions, progress] = await Promise.all([safe(() => store.listEdges(), []), safe(() => store.listPositions(), {}), safe(() => store.listProgress(), {})]);
    if (!mapParts) return;
    state.progress = progress; state.edges = edges;
    mapParts.empty.hidden = lessons.length > 0;
    mapParts.svg.style.display = lessons.length ? "" : "none";
    if (!lessons.length) mapParts.tidy = false;
    mapParts.tidyBtn.hidden = lessons.length === 0; // die Liste blendet ihn in refreshExtras aus
    mapParts.mapTools.hidden = lessons.length === 0;
    const done = lessons.filter((l) => l.status === "researched").length;
    mapParts.legend.hidden = lessons.length === 0;
    mapParts.legendDone.textContent = `Recherchiert (${done})`;
    mapParts.legendQuick.textContent = `Schnellversion (${lessons.length - done})`;
    mapParts.tidyBtn.textContent = mapParts.tidy ? "Fertig" : "Lektionen löschen";
    mapParts.tidyBtn.setAttribute("aria-pressed", mapParts.tidy ? "true" : "false");
    mapParts.tidyHint.hidden = !mapParts.tidy;
    mapParts.svg.classList.toggle("tidy", mapParts.tidy);
    const parts = mapParts;
    const layout = layoutMap(lessons, edges, positions, progress);
    parts.mapW = layout.w;
    renderMap(mapParts.svg, layout, {
      onOpen: (id) => {
        if (!parts.tidy) { openLesson(id, { play: true }); return; }
        const title = lessons.find((l) => l.id === id)?.title ?? "Lektion";
        confirmDelete(parts.deleteBox, { id, title, say: (t) => { parts.msg.textContent = t; }, after: () => { if (mapParts === parts) refreshMap(); }, returnFocus: parts.tidyBtn });
      },
      onMove: (id, pos) => {
        // Am Rand abgelegt: die Karte wächst, sobald die Position gespeichert ist.
        const grow = pos.x > layout.w - MAP.nodeW - 60 || pos.y > layout.h - MAP.nodeH - 60;
        const hadFocus = doc.activeElement?.getAttribute?.("data-id") === id;
        store.savePosition(id, pos).then(async () => {
          if (!grow || mapParts !== parts) return;
          await refreshMap();
          if (hadFocus) [...parts.svg.querySelectorAll(".node")].find((g) => g.getAttribute("data-id") === id)?.focus?.({ preventScroll: true });
        }).catch(() => {});
      },
    });
    parts.applyZoom(); parts.applySearch();
    parts.refreshExtras();
    refreshQueue();
    refreshTips();
  }

  // Tipps: aus den Lektionen (neueste zuerst) und aus der letzten Abfrage, ohne vorhandene Themen.
  function currentTips() {
    const lessons = allLessons();
    const have = new Set(lessons.flatMap((l) => [normalizeTitle(l.title), normalizeTitle(l.topic)]));
    const seen = new Set(), out = [];
    const add = (t, from) => {
      const key = normalizeTitle(t?.topic);
      if (!key || have.has(key) || seen.has(key)) return;
      seen.add(key); out.push({ topic: String(t.topic).trim(), why: String(t.why ?? ""), from });
    };
    for (const l of [...lessons].sort((a, b) => String(b.asOf).localeCompare(String(a.asOf)))) for (const t of Array.isArray(l.next) ? l.next : []) add(t, l);
    for (const t of state.tips) add(t, null);
    return out.slice(0, 6);
  }
  function refreshTips() {
    const p = mapParts;
    if (!p) return;
    p.laterBox.hidden = later.length === 0;
    p.laterList.replaceChildren(...later.map((topic) => h("p", {},
      h("button", { type: "button", class: "chip tip", translate: "no", "data-act": "later-create", text: topic, onclick: async () => {
        // Gibt es zum Thema schon eine Lektion, wird sie geöffnet statt neu erzeugt.
        const key = normalizeTitle(topic);
        const known = store.ready ? await safe(() => store.findByTitle(topic), null)
          : [...state.local.values()].find((l) => normalizeTitle(l.title) === key || normalizeTitle(l.topic) === key)?.id ?? null;
        if (known) { try { await keepLater(later.filter((x) => x !== topic)); } catch { /* bleibt stehen */ } await openLesson(known, { play: true }); return; }
        await createTip({ topic, why: "", from: null }, async () => { await keepLater(later.filter((x) => x !== topic)); });
      } }),
      h("button", { type: "button", "data-act": "later-remove", "aria-label": `${topic} von der Merkliste entfernen`, text: "Entfernen", onclick: async () => {
        try { await keepLater(later.filter((x) => x !== topic)); } catch { /* bleibt stehen */ }
        refreshTips();
      } }))));
    const lessons = allLessons();
    const tips = currentTips();
    p.moreTips.hidden = !sample || lessons.length === 0;
    p.tipsBox.hidden = lessons.length === 0;
    p.tipsList.replaceChildren(...tips.map((t) => h("p", { translate: "no" },
      h("button", { type: "button", class: "chip tip", text: t.topic, onclick: () => createTip(t) }),
      t.why ? h("span", { class: "meta", text: " " + t.why }) : null)));
  }
  let tipBusy = false;
  async function createTip(t, done = async () => {}) {
    const p = mapParts;
    if (!p || tipBusy) return;
    tipBusy = true; p.tipsMsg.textContent = `«${t.topic}» wird vorbereitet …`;
    try {
      let partial = false;
      const make = async () => { const r = await generateQuick(sample, { topic: t.topic, title: t.topic, profile: profile(), parentTitle: t.from?.title, today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode() }); partial = !!r.incomplete; return r.lesson; };
      const id = store.ready && t.from ? (await store.linkTerm(t.from.id, t.topic, make)).id : await keepLesson(await make());
      await done();
      if (mapParts === p) { p.tipsMsg.textContent = ""; await openLesson(id, { play: true, flash: partial ? INCOMPLETE : "" }); }
    } catch (e) { if (mapParts === p) p.tipsMsg.textContent = messageOf(e); } finally { tipBusy = false; }
  }
  function refreshQueue() {
    if (!mapParts) return;
    const items = state.queue.filter((q) => effectiveStatus(q, now()) !== "done")
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    const act = (label, name, fn) => h("button", { type: "button", "data-act": name, text: label, onclick: async () => {
      try { await fn(); state.queue = await store.listQueue(); refreshQueue(); } catch (e) { if (mapParts) mapParts.msg.textContent = messageOf(e); }
    } });
    mapParts.queue.replaceChildren(...items.map((q) => {
      const failed = effectiveStatus(q, now()) === "error";
      return h("li", {}, h("span", { text: `${q.topic || q.url || "Eintrag"} – ${queueLabel(q, now())} ` }),
        failed ? act("Nochmals versuchen", "queue-retry", () => store.retryQueue(q.id)) : null,
        failed ? act("Entfernen", "queue-remove", () => store.removeQueue(q.id)) : null);
    }));
    mapParts.queueTitle.hidden = items.length === 0;
    // Sofort starten lohnt sich nur, wenn etwas wartet.
    mapParts.queueBar.hidden = !items.some((q) => effectiveStatus(q, now()) === "open");
    mapParts.queueBar.querySelector('[data-act="run-queue"]').hidden = mapParts.queueBar.hidden;
  }

  function showMap() {
    const topic = h("input", { id: "new-topic", type: "text", placeholder: "Wie man die Weltherrschaft an sich reisst", "aria-label": "Thema" });
    const url = h("input", { id: "new-url", type: "url", placeholder: "https://learn.microsoft.com/…", "aria-label": "Adresse einer Website" });
    const text = h("textarea", { id: "new-text", rows: 3, placeholder: "Eigenen Text hier einfügen", "aria-label": "Eigener Text" });
    const pdf = h("input", { id: "new-pdf", type: "file", accept: "application/pdf,.pdf", "aria-label": "PDF auswählen" });
    const msg = h("p", { id: "new-msg", class: "msg", role: "status" });
    const go = h("button", { type: "submit", class: "primary", text: "Lektion erstellen" });
    let images = null, imageList = null, imageBox = null;
    if (assets) {
      images = h("input", { id: "new-images", type: "file", multiple: true, accept: "image/png,image/jpeg,image/webp", "aria-label": "Screenshots auswählen" });
      imageList = h("div", { id: "image-list" });
      const hint = h("p", { id: "image-hint", class: "meta", text: canSendImages
        ? "Die Bilder werden privat in der App gespeichert und zum Erklären an Claude gesendet. Ein einzelner Screenshot ohne Thema reicht: Die App baut daraus eine Lektion zu allem, was darauf zu sehen ist."
        : "Die Bilder werden privat in der App gespeichert. In diesem Fenster kann die App sie nicht an Claude senden, du beschriftest sie selbst." });
      images.addEventListener("change", () => {
        imageList.replaceChildren(...Array.from(images.files ?? []).map((f) => {
          const hold = h("input", { type: "checkbox", class: "img-hold" });
          if (!canSendImages) { hold.checked = true; hold.disabled = true; }
          return h("label", { class: "check" }, hold, `${f.name} – nicht an Claude senden`);
        }));
      });
      imageBox = h("div", { class: "newtopic" }, h("span", { text: "Screenshots (bis zu 8)" }), images, imageList, hint);
    }
    const more = h("details", {}, h("summary", { text: assets ? "Aus Bildern, Website, Text oder PDF" : "Aus Website, Text oder PDF" }),
      h("div", { class: "newtopic" }, imageBox, url, text, pdf));
    const length = h("select", { id: "new-length", "aria-label": "Länge der Lektion" },
      h("option", { value: "normal", text: "Normal (5–8 Schritte)" }),
      h("option", { value: "auto", text: "Nach Thema (5–16 Schritte)" }),
      h("option", { value: "long", text: "Lang (10–16 Schritte)" }));
    length.value = lessonLength();
    length.addEventListener("change", () => {
      keepSetting({ lessonLength: cleanLength(length.value) });
    });
    const form = h("form", { id: "new-form", class: "newtopic", onsubmit: (ev) => { ev.preventDefault(); createFromInput(); } },
      h("label", { for: "new-topic", class: "hand", text: "Was möchtest du entdecken?" }), h("div", { class: "row" }, topic, length, go), more, msg);
    const empty = h("div", { class: "empty" }, h("p", { class: "hand", text: "Starte mit deinem ersten Thema" }),
      h("p", { text: "Jede Lektion wird ein Punkt auf deiner Landkarte. Von dort verzweigst du weiter." }));
    const svg = doc.createElementNS(SVG_NS, "svg"); svg.setAttribute("class", "map"); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", "Wissenslandkarte");
    const queueTitle = h("h3", { class: "hand", text: "Warteschlange" });
    const queue = h("ul", { class: "queue" });
    const queueMsg = h("span", { id: "queue-msg", class: "msg", role: "status" });
    const nextRunText = () => queueLabel({ status: "open" }, now()).replace(/^Wartet – /, "");
    const runQueue = h("button", { type: "button", "data-act": "run-queue", text: "Jetzt abarbeiten", onclick: async () => {
      if (runQueue.disabled) return;
      if (now().getTime() - queueFiredAt < 120000) { queueMsg.textContent = "Der Lauf wurde eben gestartet. Gib ihm ein paar Minuten."; return; }
      if (!queueTaskId()) { queueMsg.textContent = "Es ist noch kein geplanter Task eingetragen. Trag seine ID in den Einstellungen unter «Geplanter Task» ein."; return; }
      if (!mcp) { queueMsg.textContent = `Sofort starten ist in diesem Fenster nicht möglich. Der nächste Lauf: ${nextRunText()}.`; return; }
      runQueue.disabled = true; queueMsg.textContent = "Der Lauf wird gestartet …";
      try {
        await mcp.callTool(QUEUE_TASK.server, QUEUE_TASK.tool, { trigger_id: queueTaskId() });
        queueFiredAt = now().getTime();
        queueMsg.textContent = "Der Lauf ist gestartet. Recherchierte Lektionen erscheinen in einigen Minuten von selbst.";
      } catch (e) {
        const code = e?.code;
        queueMsg.textContent =
          ["server_not_connected", "needs_reauth", "selection_required", "server_not_found"].includes(code) ? `Der Connector «${QUEUE_TASK.server}» ist in diesem Fenster nicht verbunden. Der nächste Lauf: ${nextRunText()}.`
          : ["approval_required", "not_in_manifest", "consent_required", "not_granted", "blocked_by_policy"].includes(code) ? "Der Start braucht deine Freigabe. Öffne die App im Hauptfenster von Claude und klick nochmals; dort fragt Claude nach."
          : ["server_unavailable", "upstream_error"].includes(code) ? "Unklar, ob der Lauf gestartet ist. Warte ein paar Minuten, bevor du es nochmals versuchst."
          : `Sofort starten hat nicht geklappt. Der nächste Lauf: ${nextRunText()}.`;
        if (["server_unavailable", "upstream_error"].includes(code)) queueFiredAt = now().getTime();
      } finally { runQueue.disabled = false; }
    } });
    const queueBar = h("div", { class: "controls" }, runQueue, queueMsg);
    const tidyBtn = h("button", { type: "button", "data-act": "tidy", text: "Lektionen löschen", "aria-pressed": "false" });
    const tidyHint = h("span", { class: "meta", text: "Klick auf eine Lektion, um sie zu löschen." });
    tidyHint.hidden = true; tidyBtn.hidden = true;
    const deleteBox = h("div", { id: "map-delete-box" });
    // Suche, Zoom und Aufräumen für volle Karten
    const search = h("input", { id: "map-search", type: "search", placeholder: "Lektion suchen", "aria-label": "Lektion auf der Landkarte suchen" });
    const searchMsg = h("span", { id: "map-search-msg", class: "meta", role: "status" });
    const applySearch = () => {
      const q = search.value.trim().toLowerCase();
      const nodes = [...svg.querySelectorAll(".node")];
      let hitCount = 0, first = null;
      for (const g of nodes) {
        const hit = !!q && (g.querySelector("title")?.textContent ?? "").toLowerCase().includes(q);
        g.classList.toggle("hit", hit); g.classList.toggle("dim", !!q && !hit);
        if (hit) { hitCount++; first ??= g; }
      }
      searchMsg.textContent = q ? (hitCount ? `${hitCount} Treffer` : "Kein Treffer") : "";
      if (first?.scrollIntoView) first.scrollIntoView({ block: "nearest", inline: "nearest" });
      return nodes.filter((g) => g.classList.contains("hit"));
    };
    search.addEventListener("input", applySearch);
    search.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter") return;
      ev.preventDefault();
      const found = applySearch();
      if (found.length === 1) openLesson(found[0].getAttribute("data-id"), { play: true });
    });
    const applyZoom = () => { svg.style.width = `${Math.round(((mapParts?.mapW ?? MAP.w) / MAP.w) * 100 * mapZoom)}%`; };
    const zoomBy = (f) => { mapZoom = Math.max(0.3, Math.min(3, mapZoom * f)); applyZoom(); };
    const zoomFit = () => { mapZoom = MAP.w / (mapParts?.mapW ?? MAP.w); applyZoom(); };
    const arrangeBox = h("div", { id: "map-arrange-box" });
    const arrangeBtn = h("button", { type: "button", "data-act": "arrange", text: "Karte aufräumen", onclick: () => {
      arrangeBox.replaceChildren(h("div", { class: "note" }, h("p", { text: "Alle Punkte neu anordnen? Deine eigene Anordnung geht dabei verloren." }),
        h("div", { class: "controls" },
          h("button", { type: "button", class: "primary", "data-act": "arrange-confirm", text: "Neu anordnen", onclick: async () => {
            arrangeBox.replaceChildren();
            try {
              // Ohne die Verbindungen gäbe es keine Bäume: dann lieber gar nicht anordnen.
              const [edges, before] = await Promise.all([store.listEdges(), store.listPositions()]);
              const pos = tidyPositions(allLessons(), edges);
              const done = [];
              try {
                for (const [id, p] of Object.entries(pos)) { await store.savePosition(id, p); done.push(id); }
              } catch (e) {
                // Mittendrin gescheitert: die schon verschobenen Punkte zurück auf ihre alten Plätze.
                for (const id of done) { try { if (before[id]) await store.savePosition(id, before[id]); else await store.deletePosition(id); } catch { /* bleibt, wie es ist */ } }
                msg.textContent = "Das Aufräumen hat nicht geklappt. Die alte Anordnung ist wiederhergestellt.";
                if (mapParts) refreshMap();
                return;
              }
              mapZoom = 1;
              if (mapParts) refreshMap();
            } catch (e) { msg.textContent = messageOf(e); }
          } }),
          h("button", { type: "button", text: "Abbrechen", onclick: () => arrangeBox.replaceChildren() }))));
    } });
    const mapOnly = [search, searchMsg,
      h("button", { type: "button", "data-act": "zoom-out", "aria-label": "Karte verkleinern", text: "−", onclick: () => zoomBy(0.8) }),
      h("button", { type: "button", "data-act": "zoom-in", "aria-label": "Karte vergrössern", text: "+", onclick: () => zoomBy(1.25) }),
      h("button", { type: "button", "data-act": "zoom-fit", text: "Ganze Karte", onclick: zoomFit }), arrangeBtn];
    const mapTools = h("div", { class: "controls maptools" }, mapOnly[0], mapOnly[1], h("span", { class: "grow" }), mapOnly[2], mapOnly[3], mapOnly[4], mapOnly[5]);
    const mapWrap = h("div", { class: "mapwrap" }, svg);
    tidyBtn.addEventListener("click", () => { mapParts.tidy = !mapParts.tidy; deleteBox.replaceChildren(); refreshMap(); });
    const tipsList = h("div", { class: "tips" });
    const tipsMsg = h("span", { class: "msg", role: "status" });
    const moreTips = h("button", { type: "button", "data-act": "more-tips", text: "Neue Tipps holen" });
    moreTips.hidden = true;
    moreTips.addEventListener("click", async () => {
      if (moreTips.disabled) return;
      moreTips.disabled = true; tipsMsg.textContent = "Tipps werden gesucht …";
      try {
        state.tips = await generateTips(sample, { titles: allLessons().map((l) => l.title), profile: profile(), language: contentLanguage(), clear: clearMode() });
        tipsMsg.textContent = state.tips.length ? "" : "Im Moment gibt es keine neuen Tipps.";
        store.saveTips(state.tips).catch(() => {});
        refreshTips();
      } catch (e) { tipsMsg.textContent = messageOf(e); } finally { moreTips.disabled = false; }
    });
    // Legende: woran man recherchierte Lektionen erkennt
    const legendDone = h("span", { class: "legend-item researched" });
    const legendQuick = h("span", { class: "legend-item quick" });
    const legend = h("div", { id: "map-legend", class: "legend" }, legendDone, legendQuick);
    // Weiterlernen: die zuletzt gelernte Lektion, ein Klick führt zurück
    const resumeBox = h("section", { id: "resume", class: "note resume", "aria-label": "Weiterlernen" });
    resumeBox.hidden = true;
    const resumeLesson = () => {
      const lessons = allLessons();
      const last = recall();
      const byVisit = [...lessons].filter((l) => state.progress[l.id]?.lastVisit).sort((a, b) => String(state.progress[b.id].lastVisit).localeCompare(String(state.progress[a.id].lastVisit)))[0];
      return lessons.find((l) => l.id === last && state.progress[l.id]?.lastVisit) ?? byVisit ?? null;
    };
    // Liste statt Karte
    let listOn = false, listSort = "title";
    try { listOn = win.localStorage.getItem("wandtafel.mapview") === "list"; listSort = win.localStorage.getItem("wandtafel.listsort") || "title"; } catch { /* Standard */ }
    if (!LIST_SORTS.some(([id]) => id === listSort)) listSort = "title";
    const listBox = h("div", { id: "lesson-list" });
    const listSel = h("select", { id: "list-sort", "aria-label": "Liste sortieren nach" }, ...LIST_SORTS.map(([id, label]) => h("option", { value: id, text: label })));
    listSel.value = listSort;
    listSel.addEventListener("change", () => { listSort = listSel.value; try { win.localStorage.setItem("wandtafel.listsort", listSort); } catch { /* nur Komfort */ } refreshExtras(); });
    const listBtn = h("button", { type: "button", "data-act": "list-view", text: "Als Liste", onclick: () => {
      listOn = !listOn; arrangeBox.replaceChildren(); try { win.localStorage.setItem("wandtafel.mapview", listOn ? "list" : "map"); } catch { /* nur Komfort */ }
      if (listOn && mapParts?.tidy) { mapParts.tidy = false; deleteBox.replaceChildren(); refreshMap(); return; }
      refreshExtras();
    } });
    // Erinnerung an die Sicherung: die Lektionen liegen sonst nur an einem Ort
    const BACKUP_DAYS = 14, DAY = 86400000;
    const backupText = h("span", {});
    const backupHint = h("div", { id: "backup-hint", class: "note", role: "status" }, h("p", {}, backupText, " ",
      h("a", { href: "#profil", text: "Zu den Einstellungen" })),
      h("div", { class: "controls" }, h("button", { type: "button", "data-act": "backup-later", text: "Später erinnern", onclick: () => { keepSetting({ backupSnooze: now().toISOString() }); refreshExtras(); } })));
    backupHint.hidden = true;
    // Modus: Entdecken oder Lernen, direkt umschaltbar
    const purposeBtn = (id, label) => h("button", { type: "button", "data-purpose": id, "aria-pressed": "false", text: label, onclick: () => { if (state.settings.purpose !== id) keepSetting({ purpose: id, tutor: null }); refreshExtras(); } });
    const purposeBox = h("div", { id: "purpose", class: "controls purpose", role: "group", "aria-label": "Modus" }, h("span", { class: "meta", text: "Modus" }), purposeBtn("explore", "Entdecken"), purposeBtn("learn", "Lernen"));
    // Fällige Karteikarten (nur im Modus Lernen)
    const dueBox = h("section", { id: "due", class: "note", "aria-label": "Fällige Karteikarten" });
    dueBox.hidden = true;
    const reviewLesson = async (id) => {
      const lesson = await loadLesson(id);
      if (!lesson) return;
      stopCurrent();
      state.current = { id, lesson, play: false, player: null, seen: new Set((state.progress[id]?.seen ?? []).filter((i) => i < lesson.steps.length)) };
      remember(id);
      if (win.location.hash === "#karten") showCards(); else win.location.hash = "#karten";
    };
    // Lernpfade: Lektion mit ihren Unterlektionen in fester Reihenfolge
    const pathsBox = h("section", { id: "paths", "aria-label": "Lernpfade" });
    pathsBox.hidden = true;
    const refreshExtras = () => {
      const lessons = allLessons();
      for (const b of purposeBox.querySelectorAll("button")) b.setAttribute("aria-pressed", (b.getAttribute("data-purpose") === "learn") === learnMode() ? "true" : "false");
      const due = learnMode() ? dueSummary(lessons, state.progress, now()) : [];
      const total = due.reduce((n, d) => n + d.due, 0);
      dueBox.hidden = !learnMode() || lessons.length === 0;
      if (!dueBox.hidden) dueBox.replaceChildren(
        h("p", { text: total ? `${total} ${total === 1 ? "Karte" : "Karten"} fällig` : "Heute ist keine Karte fällig." }),
        ...due.slice(0, 3).map((d) => h("p", {}, h("button", { type: "button", "data-act": "review", onclick: () => reviewLesson(d.id) }, h("span", { text: "Wiederholen: " }), h("span", { translate: "no", text: d.title })),
          h("span", { class: "meta", text: d.due === 1 ? " 1 Karte" : ` ${d.due} Karten` }))),
        ...(due.length > 3 ? [h("p", { class: "meta", text: due.length === 4 ? "und 1 weitere Lektion" : `und ${due.length - 3} weitere Lektionen` })] : []));
      const paths = buildPaths(lessons, state.edges, state.progress);
      pathsBox.hidden = paths.length === 0;
      pathsBox.replaceChildren(h("h3", { class: "hand", text: "Lernpfade" }), ...paths.map((p) => h("p", { class: "path" },
        h("strong", { translate: "no", text: p.title }), h("span", { class: "meta", text: ` ${p.done} von ${p.lessons.length} Lektionen abgeschlossen ` }),
        p.next ? h("button", { type: "button", "data-act": "path-next", onclick: () => openLesson(p.next.id, { play: true }) }, h("span", { text: "Weiter: " }), h("span", { translate: "no", text: p.next.title }))
          : h("span", { class: "meta", text: "Pfad abgeschlossen" }))));
      const r = resumeLesson();
      resumeBox.hidden = !r;
      if (r) {
        const total = r.steps?.length ?? 0;
        const firstOpen = (r.steps ?? []).findIndex((_, i) => !(state.progress[r.id]?.seen ?? []).includes(i));
        resumeBox.replaceChildren(
          h("button", { type: "button", class: "primary", "data-act": "resume", text: "Weiterlernen", onclick: () => openLesson(r.id, { play: true }) }),
          h("span", { class: "resume-title", translate: "no", text: r.title }),
          h("span", { class: "meta", text: firstOpen < 0 ? "Alle Schritte gesehen" : `Schritt ${firstOpen + 1} von ${total}` }));
      }
      listBtn.textContent = listOn ? "Als Karte" : "Als Liste";
      listSel.hidden = !listOn;
      listBox.hidden = !listOn || lessons.length === 0;
      mapWrap.hidden = listOn;
      for (const b of mapOnly) b.hidden = listOn;
      tidyBtn.hidden = listOn || lessons.length === 0;
      if (listOn) listBox.replaceChildren(buildList(doc, { lessons, progress: state.progress, sort: listSort, onOpen: (id) => openLesson(id, { play: true }) }));
      else listBox.replaceChildren();
      // Sicherung
      const ref = [state.settings.lastBackup, state.settings.backupSnooze].map((v) => Date.parse(v || "")).filter(Number.isFinite);
      const last = Date.parse(state.settings.lastBackup || "");
      const backupDue = store.ready && settingsLoaded && lessons.length >= 3 && (!ref.length || now().getTime() - Math.max(...ref) > BACKUP_DAYS * DAY);
      backupHint.hidden = !backupDue;
      if (backupDue) backupText.textContent = Number.isFinite(last)
        ? `Deine letzte Sicherung ist ${Math.floor((now().getTime() - last) / DAY)} Tage her. Die Lektionen liegen sonst nur in dieser App.`
        : "Du hast noch keine Sicherung gemacht. Die Lektionen liegen sonst nur in dieser App.";
    };
    const laterList = h("div", {});
    const laterBox = h("section", { id: "later", "aria-label": "Merkliste" }, h("h3", { class: "hand", text: "Für später gemerkt" }), laterList);
    const tipsBox = h("section", { id: "tips", "aria-label": "Tipps zum Weiterlernen" },
      h("h3", { class: "hand", text: "Das könntest du als Nächstes lernen" }), tipsList, h("div", { class: "controls" }, moreTips, tipsMsg));
    mapParts = { svg, empty, queue, queueTitle, msg, go, topic, url, text, pdf, tidy: false, tidyBtn, tidyHint, deleteBox, tipsBox, tipsList, moreTips, tipsMsg, images, imageList, mapTools, applySearch, applyZoom, refreshExtras, mapW: MAP.w, queueBar, laterBox, laterList, legend, legendDone, legendQuick };
    mapTools.appendChild(listSel); mapTools.appendChild(listBtn);
    view.replaceChildren(form, purposeBox, resumeBox, dueBox, backupHint, mapTools, arrangeBox, h("div", { class: "frame" }, empty, mapWrap, listBox), legend, h("div", { class: "controls" }, tidyBtn, tidyHint), deleteBox, pathsBox, laterBox, tipsBox, queueTitle, queueBar, queue);
    refreshMap();
  }

  let creating = false;
  async function createFromInput() {
    const p = mapParts;
    if (!p) return;
    if (creating) { p.msg.textContent = "Eine Lektion entsteht gerade. Einen Moment noch."; return; }
    const say = (t) => { p.msg.textContent = t; };
    creating = true;
    try {
      const picked = Array.from(p.images?.files ?? []);
      if (picked.length && p.url.value.trim()) throw { code: "bad_files", message: "Bilder und eine Website-Adresse lassen sich nicht kombinieren. Leere eines der beiden Felder." };
      if (picked.length) {
        if (picked.length > 1 && !p.topic.value.trim()) throw { code: "need_topic", message: "Gib bei mehreren Bildern ein Thema an." };
        // Zurückhalten wird pro Datei-Objekt gemerkt; fehlt der Eintrag, wird nicht gesendet.
        const boxes = [...p.imageList.querySelectorAll(".img-hold")];
        const held = new Map(picked.map((f, i) => [f, boxes[i] ? boxes[i].checked : true]));
        const { images: stored, problems } = await storeImages(picked, say);
        const ids = stored.map((im) => im.assetId);
        let id;
        try {
          say("Die Bilder werden angeschaut und die Tafel vorbereitet …");
          const result = await generateFromImages(sample, { topic: p.topic.value, profile: profile(), today: today(), language: contentLanguage(), clear: clearMode(),
            images: stored.map((im) => ({ assetId: im.assetId, blob: im.blob, send: canSendImages && held.get(im.file) === false })) });
          id = await keepLesson(result.lesson);
          // Bilder, die es nicht in die Lektion geschafft haben, bleiben nicht liegen.
          const kept = new Set(imageAssetIds(result.lesson));
          await deleteImages(assets, ids.filter((x) => !kept.has(x)));
        } catch (e) { await deleteImages(assets, ids); throw e; }
        p.images.value = ""; p.imageList.replaceChildren(); p.topic.value = "";
        if (mapParts === p) { await openLesson(id, { play: true }); if (problems.length && state.current) { const m = doc.getElementById("lesson-msg"); if (m) m.textContent = problems.join(" "); } }
        else if (mapParts) refreshMap();
        return;
      }
      const file = p.pdf.files?.[0];
      let pdfText;
      if (file && !p.url.value.trim()) { say("Das PDF wird gelesen …"); pdfText = await extractPdfText(file); }
      const input = { topic: p.topic.value, text: p.text.value, url: p.url.value, pdfText };
      const route = classifyInput(input);
      const body = pdfText ?? (p.text.value.trim() ? p.text.value : undefined);
      const title = p.topic.value.trim() || (file ? file.name.replace(/\.pdf$/i, "") : "") || (body ? body.trim().split(/\n/)[0].slice(0, 60) : "");
      if (route.route === "queue") {
        const item = { type: route.queueType, topic: title || route.url, profile: profile(), length: lessonLength(), language: contentLanguage(), mode: clearMode() ? "clear" : "normal", ...(route.url ? { url: route.url } : {}) };
        const id = await store.enqueue(item, route.queueType === "pdf" ? body : undefined);
        state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
        refreshQueue();
        say(`In der Warteschlange. ${queueLabel({ status: "open" }, now())}.`);
        p.url.value = ""; p.text.value = ""; p.topic.value = ""; p.pdf.value = "";
        return;
      }
      say("Die Tafel wird vorbereitet …");
      const { lesson, incomplete } = await generateQuick(sample, { topic: title, sourceText: body, profile: profile(), today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode(),
        onProgress: ({ part, of }) => say(`Die Tafel wird vorbereitet … Teil ${part}${of ? " von " + of : ""}`) });
      const id = await keepLesson(lesson);
      say("");
      if (mapParts === p) {
        await openLesson(id, { play: true });
        if (incomplete && state.current) { const m = doc.getElementById("lesson-msg"); if (m) m.textContent = "Die Lektion ist unvollständig, ein Teil kam nicht an. Lösch sie und erstell sie nochmals, wenn dir Schritte fehlen."; }
      } else if (mapParts) refreshMap();
    } catch (e) { say(messageOf(e)); } finally { creating = false; }
  }

  // ---------- Lektion ----------
  function stopCurrent() {
    if (state.current?.player) state.current.player.stop();
    if (dictation.listening) { dictation.listening = false; dictation.stop(); }
    dictTarget = null;
  }
  const onLesson = (cur) => state.current === cur && (win.location.hash || "#karte") === "#lektion";

  const INCOMPLETE = "Die Lektion ist unvollständig, ein Teil kam nicht an. Erzeug sie über «Mehr» neu, wenn dir Schritte fehlen.";
  async function openLesson(id, { play = false, flash = "" } = {}) {
    const lesson = await loadLesson(id);
    if (!lesson) { state.current = null; if (win.location.hash === "#lektion") showLesson(); return; }
    stopCurrent();
    const progress = await safe(() => store.getProgress(id), { seen: [] });
    state.current = { id, lesson, play, flash, player: null, note: null, seen: new Set(progress.seen.filter((i) => i < lesson.steps.length)) };
    remember(id);
    if (win.location.hash !== "#lektion") win.location.hash = "#lektion"; else showLesson();
  }

  function pendingFor(id) { return state.queue.find((q) => q.lessonId === id && ["open", "working"].includes(effectiveStatus(q, now()))); }

  // Die Ansicht liegt in lesson-view.js; hier nur das Paket mit allem, was sie braucht.
  const lessonCtx = { again: () => showLesson(), INCOMPLETE, RATES, SOURCE_LABEL, VOICE_LABEL, SVG_NS, formatDate, messageOf, allLessons, assets, canSendImages, clearMode, confirmDelete, contentLanguage, dictation, doc, downloads, getLater: () => later, h, keepLater, keepLesson, keepSetting, languageOf, lessonLength, now, onLesson, openLesson, pendingFor, profile, safe, sample, setDictTarget: (t) => { dictTarget = t; }, setFocusBtn: (b) => { focusBtn = b; }, setFocusMode, signature, speechRate, state, store, storeImages, today, translator, tutorOn, view, voice, wait, win };
  function showLesson() { mapParts = null; showLessonView(lessonCtx); }

  // ---------- Karteikarten ----------
  function showCards() {
    mapParts = null;
    stopCurrent();
    const cur = state.current;
    if (!cur) { view.replaceChildren(h("div", { class: "empty" }, h("p", { text: "Öffne zuerst eine Lektion auf der Landkarte." }), h("a", { href: "#karte", text: "Zur Landkarte" }))); return; }
    const box = h("div", {});
    const quizBox = h("div", {});
    const quizFrame = h("div", { class: "frame", id: "quiz" }, h("h2", { class: "hand", text: `Zeig mir, wo: ${cur.lesson.title}` }), quizBox);
    view.replaceChildren(quizFrame, h("div", { class: "frame" }, h("h2", { class: "hand", text: `Karteikarten: ${cur.lesson.title}` }), box), h("p", {}, h("a", { href: "#lektion", text: "Zurück zur Lektion" })));
    if (!renderQuiz(quizBox, cur.lesson, { imageUrl })) quizFrame.remove();
    const speak = (line) => voice.speak([line], {});
    if (!learnMode() || !store.ready || !cur.lesson.cards?.length) { renderCards(box, cur.lesson.cards, { speak }); return; }
    // Modus Lernen: zuerst die fälligen Karten, darunter alle zum Durchblättern
    const all = h("div", {});
    box.after(h("details", { id: "all-cards" }, h("summary", { text: "Alle Karten ansehen" }), all));
    renderCards(all, cur.lesson.cards, { speak });
    safe(() => store.listProgress(), {}).then((progress) => {
      if (state.current !== cur || !box.isConnected) return;
      const states = { ...(progress[cur.id]?.cards ?? {}) };
      const lesson = cur.lesson;
      const two = (n) => String(n).padStart(2, "0");
      const after = () => { const t = nextDue(lesson.cards, states, now()); if (!t) return ""; const d = new Date(t); return `Die nächste Karte dieser Lektion ist am ${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} fällig.`; };
      renderReview(box, lesson.cards, { speak, due: dueCards(lesson.cards, states, now()), after,
        onRate: (i, known) => { states[i] = rate(states[i], known, now()); store.rateCard(cur.id, i, known).catch(() => {}); } });
    });
  }

  // ---------- Profil ----------
  // Die Ansicht liegt in settings-view.js; hier nur das Paket mit allem, was sie braucht.
  const settingsCtx = { TASK_ID, RATES, VOICE_LABEL, messageOf, applyCalm, applyTheme, applyUiLanguage, assets, calmOn, canSendImages, clearMode, contentLanguage, desktop, dictation, doc, downloads, h, keepSetting, lessonLength, now, reload, sample, settingsLoaded, speechRate, state, stopCurrent, store, themeSel, today, view, voice, win };
  async function showSettings() { mapParts = null; await showSettingsView(settingsCtx); }

  // ---------- Routing ----------
  function route() {
    const name = (win.location.hash || "#karte").slice(1);
    const id = VIEWS[name] ? name : "karte";
    for (const [k, a] of Object.entries(navLinks)) { if (k === id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); }
    if (id !== "lektion") { stopCurrent(); setFocusMode(false); }
    if (id === "karte") showMap();
    else if (id === "lektion") showLesson();
    else if (id === "karten") showCards();
    else showSettings();
    if (routed) view.focus({ preventScroll: true }); // nach einem Wechsel beginnt die Tastatur in der neuen Ansicht, ohne dass die Seite springt
    routed = true;
  }
  let routed = false;
  view.setAttribute("tabindex", "-1");
  win.addEventListener("hashchange", route);

  // ---------- Daten ----------
  state.lessons = await safe(() => store.listLessons(), []);
  await safe(() => store.pruneQueue(), null);
  state.queue = await safe(() => store.listQueue(), []);
  state.tips = await safe(() => store.getTips(), []);
  later = await safe(() => store.getLater(), []);
  for (const l of state.lessons) state.signatures.set(l.id, signature(l));
  const lastId = recall();
  if (win.location.hash === "#lektion" || win.location.hash === "#karten") {
    const lesson = lastId ? await safe(() => loadLesson(lastId), null) : null;
    if (lesson) state.current = { id: lastId, lesson, play: false, player: null };
  }
  route();

  let watchWarned = false;
  function watchFailed() {
    if (watchWarned) return;
    watchWarned = true;
    bands.appendChild(h("div", { class: "band", role: "status", text: "Die Daten werden gerade nicht aktualisiert. Lade die Seite neu, um den neuesten Stand zu sehen." }));
  }
  store.watchLessons((list) => {
    state.lessons = list;
    for (const l of list) {
      const sig = signature(l), old = state.signatures.get(l.id);
      state.signatures.set(l.id, sig);
      if (old === undefined || old === sig) continue;
      store.resetProgress(l.id).catch(() => {});
      if (state.current?.id === l.id) {
        const fresh = { ...validateLesson(l).lesson, id: l.id };
        stopCurrent();
        state.current = { id: l.id, lesson: fresh, play: false, player: null, flash: fresh.status === "researched" ? "Recherchierte Fassung ist da." : "Die Lektion wurde aktualisiert." };
        if ((win.location.hash || "#karte") === "#lektion") showLesson();
        else if (win.location.hash === "#karten") showCards();
      }
    }
    if (mapParts) refreshMap();
  }, watchFailed);
  store.watchQueue((list) => {
    state.queue = list;
    refreshQueue();
    state.current?.updateResearch?.();
  }, watchFailed);

  // Eigenes Symbol im Fenster der installierten App
  try {
    if (desktop?.app?.dock) {
      const c = doc.createElement("canvas"); c.width = c.height = 256;
      const g = c.getContext("2d");
      g.fillStyle = "#6b4a2b"; g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#2f4636"; g.fillRect(22, 22, 212, 212);
      g.strokeStyle = "#F1EFE8"; g.lineWidth = 12; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(64, 84); g.lineTo(96, 176); g.lineTo(128, 112); g.lineTo(160, 176); g.lineTo(192, 84); g.stroke();
      desktop.app.dock.setIcon(c.toDataURL("image/png")).catch(() => {});
    }
  } catch { /* Symbol ist nur Zierde */ }
}

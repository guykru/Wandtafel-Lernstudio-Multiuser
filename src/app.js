// Verdrahtung: Fähigkeiten laden, Ansichten zeichnen, Aktionen ausführen.
import { validateLesson, normalizeTitle, hasImages, imageAssetIds, MAX_STEPS, sceneOf } from "./schema.js";
import { createVoice } from "./voice.js";
import { createPlayer } from "./player.js";
import { createStore } from "./store.js";
import { generateQuick, generateTips, generateFromImages, generateImageStep, cleanLength, cleanLanguage } from "./generate.js";
import { checkFiles, shrinkImage, uploadImage, deleteImages, imageUrl } from "./images.js";
import { renderSpotEditor } from "./editor.js";
import { classifyInput, extractPdfText } from "./sources.js";
import { askQuestion, createDictation } from "./ask.js";
import { effectiveStatus, queueLabel } from "./queue.js";
import { createTranslator } from "./i18n.js";
import { EN, EN_PATTERNS } from "./i18n-en.js";
import { layoutMap, renderMap, tidyPositions, MAP } from "./map.js";
import { buildSheet, sheetHtml, sheetFilename } from "./sheet.js";
import { buildList, LIST_SORTS, seenCount } from "./listview.js";
import { renderCards } from "./cards.js";
import { renderQuiz } from "./quiz.js";
import { renderScene, revealAll } from "./scene.js";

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

  const state = { lessons: [], queue: [], settings: null, current: null, signatures: new Map(), local: new Map(), tips: [], progress: {} };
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
    state.progress = progress;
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
    const topic = h("input", { id: "new-topic", type: "text", placeholder: "Azure Virtual Desktop", "aria-label": "Thema" });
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
    const listBtn = h("button", { type: "button", "data-act": "list-view", "aria-pressed": "false", text: "Als Liste", onclick: () => {
      listOn = !listOn; try { win.localStorage.setItem("wandtafel.mapview", listOn ? "list" : "map"); } catch { /* nur Komfort */ }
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
    const refreshExtras = () => {
      const lessons = allLessons();
      const r = resumeLesson();
      resumeBox.hidden = !r;
      if (r) {
        const total = r.steps?.length ?? 0, seen = seenCount(r, state.progress);
        const firstOpen = (r.steps ?? []).findIndex((_, i) => !(state.progress[r.id]?.seen ?? []).includes(i));
        resumeBox.replaceChildren(
          h("button", { type: "button", class: "primary", "data-act": "resume", text: "Weiterlernen", onclick: () => openLesson(r.id, { play: true }) }),
          h("span", { class: "resume-title", translate: "no", text: r.title }),
          h("span", { class: "meta", text: firstOpen < 0 ? `Alle ${total} Schritte gesehen` : `Schritt ${firstOpen + 1} von ${total}` }));
      }
      listBtn.setAttribute("aria-pressed", listOn ? "true" : "false");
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
      const due = store.ready && settingsLoaded && lessons.length >= 3 && (!ref.length || now().getTime() - Math.max(...ref) > BACKUP_DAYS * DAY);
      backupHint.hidden = !due;
      if (due) backupText.textContent = Number.isFinite(last)
        ? `Deine letzte Sicherung ist ${Math.floor((now().getTime() - last) / DAY)} Tage her. Die Lektionen liegen sonst nur in dieser App.`
        : "Du hast noch keine Sicherung gemacht. Die Lektionen liegen sonst nur in dieser App.";
    };
    const laterList = h("div", {});
    const laterBox = h("section", { id: "later", "aria-label": "Merkliste" }, h("h3", { class: "hand", text: "Für später gemerkt" }), laterList);
    const tipsBox = h("section", { id: "tips", "aria-label": "Tipps zum Weiterlernen" },
      h("h3", { class: "hand", text: "Das könntest du als Nächstes lernen" }), tipsList, h("div", { class: "controls" }, moreTips, tipsMsg));
    mapParts = { svg, empty, queue, queueTitle, msg, go, topic, url, text, pdf, tidy: false, tidyBtn, tidyHint, deleteBox, tipsBox, tipsList, moreTips, tipsMsg, images, imageList, mapTools, applySearch, applyZoom, refreshExtras, mapW: MAP.w, queueBar, laterBox, laterList, legend, legendDone, legendQuick };
    mapTools.appendChild(listSel); mapTools.appendChild(listBtn);
    view.replaceChildren(form, resumeBox, backupHint, mapTools, arrangeBox, h("div", { class: "frame" }, empty, mapWrap, listBox), legend, h("div", { class: "controls" }, tidyBtn, tidyHint), deleteBox, laterBox, tipsBox, queueTitle, queueBar, queue);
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

  function showLesson() {
    mapParts = null;
    const cur = state.current;
    if (!cur) { setFocusMode(false); view.replaceChildren(h("div", { class: "empty" }, h("p", { text: "Öffne zuerst eine Lektion auf der Landkarte." }), h("a", { href: "#karte", text: "Zur Landkarte" }))); return; }
    const { lesson } = cur;
    const quick = lesson.status !== "researched";
    const svg = doc.createElementNS(SVG_NS, "svg"); svg.setAttribute("class", "board"); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", "Tafelbild"); svg.setAttribute("translate", "no");
    const spoken = h("div", { class: "spoken", translate: "no" });
    const demo = h("div", { class: "demo" });
    const count = h("span", { class: "count" });
    const msg = h("p", { id: "lesson-msg", class: "msg", role: "status", text: cur.flash ?? "" });
    cur.flash = "";
    const say = (t) => { msg.textContent = t; };

    // Vorhersehbar: vorab sagen, wie viel kommt und wie lange es etwa dauert (rund 2,3 Wörter pro Sekunde).
    const words = lesson.steps.reduce((n, st) => n + st.lines.reduce((m, l) => m + l.text.split(/\s+/).filter(Boolean).length, 0), 0);
    const minutes = Math.max(1, Math.round(words / 2.3 / 60));
    const plan = h("p", { id: "lesson-plan", class: "meta", text: `${lesson.steps.length} ${lesson.steps.length === 1 ? "Schritt" : "Schritte"} · etwa ${minutes} ${minutes === 1 ? "Minute" : "Minuten"} · du bestimmst das Tempo` });
    plan.hidden = !clearMode();
    const meta = h("p", { class: "meta" }, `Stand: ${formatDate(lesson.asOf)} · Quelle: ${SOURCE_LABEL[lesson.sourceType] ?? "Claude-Wissen"}`);
    lesson.sources.forEach((s, i) => {
      meta.appendChild(doc.createTextNode(i === 0 ? " · " : ", "));
      meta.appendChild(s.url.startsWith("https://") ? h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", translate: "no", text: s.title || s.url }) : h("span", { translate: "no", text: s.title }));
    });
    const own = lesson.sourceType === "document";
    if (!own && (quick || lesson.cloud)) meta.appendChild(h("span", { text: quick ? " · Schnellversion aus Claude-Wissen, evtl. veraltet" : " · Cloud-Thema, evtl. veraltet" }));

    // Bekannte aktuelle Probleme: ausdrücklich nennen und den Troubleshooting-Weg anbieten
    const issuesBox = lesson.issues?.length ? h("details", { id: "issues", class: "issues" },
      h("summary", { text: lesson.issues.length > 1 ? `${lesson.issues.length} aktuelle Probleme mit dieser Technologie` : "1 aktuelles Problem mit dieser Technologie" }),
      h("p", { class: "meta", text: quick ? `Stand Claude-Wissen vom ${formatDate(lesson.asOf)}, evtl. veraltet. «Gründlich recherchieren» prüft den aktuellen Stand.` : `Recherchiert am ${formatDate(lesson.asOf)}.` }),
      ...lesson.issues.map((x) => {
        // Rückmeldung direkt beim Knopf: die Meldezeile der Lektion liegt weit unten.
        const status = h("span", { class: "msg", role: "status" });
        const b = h("button", { type: "button", "data-act": "troubleshoot", text: "Troubleshooting-Weg erklären", onclick: async () => {
          b.disabled = true;
          try { await branch(`Troubleshooting: ${x.title}`, (t) => { status.textContent = t; }); } finally { b.disabled = false; }
        } });
        return h("div", { class: "issue" }, h("strong", { translate: "no", text: x.title }), x.text ? h("p", { translate: "no", text: x.text }) : null, h("div", { class: "controls" }, b, status));
      })) : null;
    const playBtn = h("button", { type: "button", "data-act": "play", class: "primary", text: "Wiedergabe" });
    const updatePlay = () => { playBtn.textContent = cur.player?.state().playing ? "Pause" : "Wiedergabe"; };
    const research = h("button", { type: "button", "data-act": "research" });
    const updateResearch = () => {
      const pending = pendingFor(cur.id);
      research.hidden = hasImages(lesson); // Der Task würde die Lektion ersetzen, die Bilder gingen verloren.
      research.textContent = pending ? queueLabel(pending, now()) : quick ? "Gründlich recherchieren" : "Aktualisieren";
      research.setAttribute("aria-disabled", pending ? "true" : "false");
    };
    cur.updateResearch = updateResearch;
    let queuing = false;
    research.addEventListener("click", async () => {
      if (pendingFor(cur.id) || queuing) return;
      queuing = true;
      try {
        const item = { type: quick ? "research" : "refresh", lessonId: cur.id, topic: lesson.topic || lesson.title, profile: profile(), length: lessonLength(), language: contentLanguage(), mode: clearMode() ? "clear" : "normal" };
        const id = await store.enqueue(item);
        state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
        updateResearch();
      } catch (e) { say(messageOf(e)); } finally { queuing = false; }
    });

    const voiceSel = h("select", { "aria-label": "Stimme" });
    for (const m of voice.available()) voiceSel.appendChild(h("option", { value: m, text: VOICE_LABEL[m] }));
    voiceSel.value = voice.mode();
    voiceSel.addEventListener("change", () => voice.setMode(voiceSel.value));

    const seenSet = cur.seen ?? (cur.seen = new Set());
    const stepList = h("ol", { id: "steps", class: "steps", "aria-label": "Schritte", translate: "no" });
    const stepBtns = lesson.steps.map((st, i) => {
      const b = h("button", { type: "button", title: st.title, onclick: () => { if (editing()) return; player.go(i); updatePlay(); } },
        h("b", { text: String(i + 1) }), h("span", { text: " " + st.title }));
      stepList.appendChild(h("li", {}, b));
      return b;
    });
    const showCount = (i) => {
      count.textContent = `Schritt ${i + 1} / ${lesson.steps.length} · ${seenSet.size} gesehen`;
      stepBtns.forEach((b, k) => { if (k === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); b.classList.toggle("seen", seenSet.has(k)); });
    };
    // Vorhersehbar: immer sichtbar, was als Nächstes kommt
    const nextUp = h("p", { id: "next-up", class: "meta" });
    nextUp.hidden = !clearMode();
    const showNextUp = (i) => {
      nextUp.textContent = i < lesson.steps.length - 1 ? `Als Nächstes: Schritt ${i + 2} – ${lesson.steps[i + 1].title}` : "Das ist der letzte Schritt. Danach endet die Lektion.";
    };
    // Gesamtbild: das Bild von Schritt 1 einblenden, um ein Detail einzuordnen
    const overviewBox = h("div", { id: "overview-box" });
    const overviewBtn = h("button", { type: "button", "data-act": "overview", "aria-pressed": "false", text: "Gesamtbild zeigen", onclick: () => {
      if (overviewBox.firstChild) { overviewBox.replaceChildren(); overviewBtn.setAttribute("aria-pressed", "false"); overviewBtn.textContent = "Gesamtbild zeigen"; return; }
      const first = lesson.steps.findIndex((st) => !st.image);
      const mini = doc.createElementNS(SVG_NS, "svg"); mini.setAttribute("class", "board mini"); mini.setAttribute("role", "img"); mini.setAttribute("aria-label", "Gesamtbild der Lektion");
      renderScene(mini, sceneOf(lesson, first)); revealAll(mini);
      overviewBox.replaceChildren(h("div", { class: "note" }, h("p", { class: "meta", text: `Gesamtbild aus Schritt ${first + 1}: ${lesson.steps[first].title}` }), mini));
      overviewBtn.setAttribute("aria-pressed", "true"); overviewBtn.textContent = "Gesamtbild ausblenden";
    } });
    overviewBtn.hidden = lesson.steps.findIndex((st) => !st.image) < 0;
    // Befehle des Schritts als eigene Liste
    const commandsBox = h("section", { id: "commands", class: "commands", "aria-label": "Befehle in diesem Schritt" });
    commandsBox.hidden = true;
    const showCommands = (i) => {
      const list = lesson.steps[i].commands ?? [];
      commandsBox.hidden = !list.length;
      commandsBox.replaceChildren(...(list.length ? [h("h4", { text: list.length > 1 ? "Befehle in diesem Schritt" : "Befehl in diesem Schritt" }),
        ...list.map((c) => {
          const copied = h("span", { class: "meta", role: "status" });
          const copy = h("button", { type: "button", "data-act": "copy", text: "Kopieren", onclick: async () => {
            try { await win.navigator.clipboard.writeText(c.code); copied.textContent = "Kopiert"; }
            catch { copied.textContent = "Kopieren geht hier nicht. Markiere den Befehl von Hand."; }
          } });
          return h("div", { class: "command" },
            h("div", { class: "command-head" }, h("span", { class: "shell", text: c.shell || "Befehl" }), copy, copied),
            h("pre", { translate: "no" }, h("code", { text: c.code })), c.note ? h("p", { class: "meta", translate: "no", text: c.note }) : null);
        })] : []));
    };
    // Mehr zu einem Thema: Kasten auf der Tafel oder Begriff im Text
    const moreBox = h("div", { id: "more-box" });
    const offerMore = (topic) => {
      const t = String(topic ?? "").trim();
      if (!t || editing()) return;
      player.pause(); updatePlay();
      moreBox.replaceChildren(h("div", { class: "note" }, h("p", { class: "hand", text: `Mehr zu «${t}»` }),
        h("div", { class: "controls" },
          h("button", { type: "button", class: "primary", "data-act": "explain", text: "Kurz erklären", onclick: () => { moreBox.replaceChildren(); sendQuestion(`Was ist «${t}» und welche Rolle spielt es hier?`); } }),
          h("button", { type: "button", "data-act": "deepen-term", text: "Als Lektion vertiefen", onclick: () => { moreBox.replaceChildren(); branch(t); } }),
          h("button", { type: "button", "data-act": "later", text: "Für später merken", onclick: async () => {
            moreBox.replaceChildren();
            try { if (!later.includes(t)) await keepLater([...later, t]); say(`«${t}» steht auf der Merkliste. Du findest sie auf der Landkarte.`); } catch (e) { say(messageOf(e)); }
          } }),
          h("button", { type: "button", text: "Schliessen", onclick: () => moreBox.replaceChildren() }))));
      moreBox.querySelector("button")?.focus(); // holt die Wahl ins Bild und zur Tastatur
    };
    const topicOf = (id) => {
      const e = sceneOf(lesson, player.state().index).elements.find((x) => x.id === id);
      return e && (e.type === "box" || e.type === "icon") ? String(e.label ?? "").trim() : "";
    };
    svg.addEventListener("click", (ev) => {
      const id = ev.target?.closest?.("[data-el]")?.getAttribute("data-el");
      if (id && topicOf(id)) offerMore(topicOf(id));
    });
    svg.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      const id = ev.target?.closest?.("[data-el]")?.getAttribute("data-el");
      if (!id || !topicOf(id)) return;
      ev.preventDefault(); ev.stopPropagation(); offerMore(topicOf(id));
    });
    // Beschriftete Kästen und Symbole sind auch mit der Tastatur wählbar.
    const markTopics = () => {
      for (const g of svg.querySelectorAll("[data-el]")) {
        const t = topicOf(g.getAttribute("data-el"));
        if (!t) continue;
        g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", translator.text(`Mehr zu ${t}`));
      }
    };
    // Spul-Balken: von Satz zu Satz innerhalb des Schritts
    const seek = h("input", { id: "seek", type: "range", min: "0", max: "0", step: "1", value: "0", "aria-label": "Im Schritt spulen" });
    const seekLabel = h("span", { id: "seek-label", class: "meta" });
    const showLine = (i, k, n) => {
      seek.max = String(Math.max(0, n - 1)); seek.value = String(Math.max(0, k)); seek.disabled = n < 2;
      seekLabel.textContent = `Satz ${Math.max(0, k) + 1} / ${n}`;
    };
    const seekTo = () => { if (editing()) return; player.seek(Number(seek.value)); updatePlay(); };
    seek.addEventListener("change", seekTo);
    seek.addEventListener("input", () => { seekLabel.textContent = `Satz ${Number(seek.value) + 1} / ${Number(seek.max) + 1}`; });
    // Den laufenden Schritt nochmals von vorn
    const replayBtn = h("button", { type: "button", "data-act": "replay", text: "Schritt wiederholen", onclick: () => { if (editing()) return; player.go(player.position().index, 0); updatePlay(); } });
    // Spickzettel: das Wichtigste auf einer Seite, zum Drucken oder als Datei
    const sheetBox = h("div", { id: "sheet-box" });
    const sheetBtn = h("button", { type: "button", "data-act": "sheet", "aria-pressed": "false", text: "Spickzettel", onclick: () => {
      if (sheetBox.firstChild) { sheetBox.replaceChildren(); sheetBtn.setAttribute("aria-pressed", "false"); return; }
      const sheetMsg = h("span", { id: "sheet-msg", class: "msg", role: "status" });
      const tools = h("div", { class: "controls sheet-tools" },
        h("button", { type: "button", "data-act": "sheet-print", text: "Drucken", onclick: () => {
          try { if (typeof win.print !== "function") throw new Error("no print"); win.print(); sheetMsg.textContent = "Öffnet sich kein Druckdialog, lade den Spickzettel als Datei herunter und druck ihn aus dem Browser."; }
          catch { sheetMsg.textContent = "Drucken ist in diesem Fenster nicht möglich. Lade den Spickzettel als Datei herunter und druck ihn aus dem Browser."; }
        } }),
        h("button", { type: "button", "data-act": "sheet-save", text: "Als Datei herunterladen", onclick: async () => {
          if (!downloads) { sheetMsg.textContent = "Herunterladen ist in diesem Fenster nicht möglich. Öffne die App im Hauptfenster von Claude oder in Chrome."; return; }
          const L = Object.fromEntries(Object.entries({ steps: "Schritte", terms: "Begriffe", commands: "Befehle", issues: "Aktuelle Probleme", step: "Schritt", asOf: "Stand" }).map(([k, v]) => [k, translator.text(v)]));
          try { await downloads.save({ filename: sheetFilename(lesson.title), data: sheetHtml(lesson, L) }); sheetMsg.textContent = "Spickzettel übergeben."; }
          catch { sheetMsg.textContent = "Der Spickzettel wurde nicht gespeichert. Versuch es nochmals."; }
        } }),
        h("button", { type: "button", text: "Schliessen", onclick: () => { sheetBox.replaceChildren(); sheetBtn.setAttribute("aria-pressed", "false"); sheetBtn.focus(); } }), sheetMsg);
      sheetBox.replaceChildren(tools, buildSheet(doc, lesson));
      sheetBtn.setAttribute("aria-pressed", "true");
    } });
    const rateSel = h("select", { id: "rate", "aria-label": "Sprechtempo" }, ...RATES.map(([v, t]) => h("option", { value: v, text: t })));
    rateSel.value = String(speechRate());
    rateSel.addEventListener("change", () => {
      keepSetting({ rate: Number(rateSel.value) });
      // Gilt sofort: der laufende Satz beginnt im neuen Tempo noch einmal.
      if (player.state().playing) player.seek(Math.max(0, player.position().line));
    });
    focusBtn = h("button", { type: "button", "data-act": "focus", "aria-pressed": "false", text: "Vollbild",
      onclick: () => setFocusMode(!doc.documentElement.classList.contains("focus-mode")) });
    setFocusMode(doc.documentElement.classList.contains("focus-mode"));
    const firstUnseen = lesson.steps.findIndex((_, i) => !seenSet.has(i));
    const startAt = Number.isInteger(cur.startAt) ? Math.min(cur.startAt, lesson.steps.length - 1) : firstUnseen < 0 ? 0 : firstUnseen;
    cur.startAt = undefined;
    const imageEl = h("div", { class: "imagestep" }); imageEl.hidden = true;
    const editBox = h("div", { id: "edit-box" });
    const editBtn = h("button", { type: "button", "data-act": "edit-spots", text: "Markierungen bearbeiten" });
    editBtn.hidden = true;
    const flowBtn = h("button", { type: "button", "data-act": "flow", text: "Ablauf abspielen", onclick: () => { cur.player?.replayFlow(); } });
    flowBtn.hidden = true;
    const player = createPlayer({ lesson, svg, textEl: spoken, demoEl: demo, imageEl, imageUrl, voice, autoPlay: !!state.settings.autoPlay, wait, rate: speechRate, onLine: showLine,
      terms: lesson.terms.map((t) => t.term), onTerm: (t) => offerMore(t),
      onStep: (i) => { showCount(i); showCommands(i); showNextUp(i); markTopics(); moreBox.replaceChildren(); stepTitle.textContent = lesson.steps[i].title; editBtn.hidden = !lesson.steps[i].image || !store.ready || !assets; editBox.replaceChildren();
        flowBtn.hidden = !lesson.steps[i].flow || !!lesson.steps[i].image; },
      onSeen: (i) => { seenSet.add(i); showCount(i); store.markSeen(cur.id, i).catch(() => {}); },
      onState: () => updatePlay() });
    cur.player = player;
    cur.keys = {
      next: () => { if (!editing()) { player.next(); updatePlay(); } },
      prev: () => { if (!editing()) { player.prev(); updatePlay(); } },
      toggle: () => { if (editing()) return; if (player.state().playing) player.pause(); else player.play(); updatePlay(); },
    };
    const stepTitle = h("h3", { class: "hand", translate: "no" });
    const editing = () => { if (!editBox.firstChild) return false; say("Speichere die Markierungen oder brich ab."); return true; };
    playBtn.addEventListener("click", () => { if (editing()) return; if (player.state().playing) player.pause(); else player.play(); updatePlay(); });

    // Fragen
    const askInput = h("input", { id: "ask-input", type: "text", placeholder: "Was ist ein Host Pool?", "aria-label": "Frage zur Lektion" });
    const noteBox = h("div", {});
    const sendQuestion = async (asked) => {
      const question = typeof asked === "string" ? asked : askInput.value;
      try {
        if (question.trim()) { player.pause(); updatePlay(); say("Antwort wird geschrieben …"); }
        const answer = await askQuestion({ sample, question, lesson, stepIndex: player.state().index, profile: profile(), language: languageOf(lesson), clear: clearMode() });
        if (!onLesson(cur)) return;
        say("");
        let drawing = null;
        if (answer.scene) { // die Antwort als kleines Tafelbild
          drawing = doc.createElementNS(SVG_NS, "svg"); drawing.setAttribute("class", "board mini"); drawing.setAttribute("role", "img"); drawing.setAttribute("aria-label", "Skizze zur Antwort");
          renderScene(drawing, answer.scene); revealAll(drawing);
          const used = Math.max(...answer.scene.elements.filter((e) => e.type !== "arrow").map((e) => e.row + (e.rowSpan ?? 1)));
          drawing.setAttribute("viewBox", `0 0 960 ${Math.min(520, used * 130)}`);
        }
        noteBox.replaceChildren(h("div", { class: "note" }, h("p", { class: "hand", translate: "no", text: question.trim() }), drawing, h("p", { class: "answer", translate: "no", text: answer.text }),
          h("button", { type: "button", "data-act": "deepen", text: "Als Unterlektion vertiefen", onclick: () => branch(question.trim()) })));
        askInput.value = "";
        voice.speak([{ text: answer.text, language: languageOf(lesson), clear: clearMode() }], {});
      } catch (e) { if (onLesson(cur)) say(messageOf(e)); }
    };
    const mic = h("button", { type: "button", "data-act": "mic", text: "Mikrofon" });
    mic.hidden = !dictation.available;
    dictTarget = {
      text: (t) => { askInput.value = t; },
      state: (st, reason) => {
        mic.textContent = st === "listening" ? "Stopp" : "Mikrofon";
        mic.hidden = !dictation.available;
        if (reason === "not_granted") say("Das Mikrofon wurde nicht erlaubt. Tippe deine Frage ein.");
      } };
    mic.addEventListener("click", () => { if (dictation.listening) dictation.stop(); else { player.pause(); dictation.start(); } });
    askInput.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); sendQuestion(); } });

    // Eigene Änderungen speichern, ohne dass sie als «neue Fassung» gelten (Fortschritt bleibt).
    async function saveEdited(steps, startAt, remap = (i) => i) {
      const next = validateLesson({ ...lesson, steps }).lesson;
      const full = { ...next, id: cur.id };
      const before = state.signatures.get(cur.id);
      state.signatures.set(cur.id, signature(full)); // vor dem Schreiben, sonst hält der Abgleich die eigene Änderung für eine neue Fassung
      try { if (store.ready) await store.saveLesson(full); else state.local.set(cur.id, full); }
      catch (e) { state.signatures.set(cur.id, before); throw e; }
      state.lessons = state.lessons.map((l) => (l.id === cur.id ? full : l));
      // Gesehene Schritte wandern mit, wenn Schritte dazukommen oder wegfallen.
      const seen = [...seenSet].map(remap).filter((i) => Number.isInteger(i) && i >= 0 && i < full.steps.length);
      store.setSeen(cur.id, seen).catch(() => {});
      if (state.current !== cur) return; // inzwischen woanders: nichts über die andere Ansicht zeichnen
      player.stop();
      state.current = { ...cur, lesson: full, player: null, play: false, startAt, seen: new Set(seen) };
      if ((win.location.hash || "#karte") === "#lektion") showLesson();
    }
    // Markierungen bearbeiten
    editBtn.addEventListener("click", () => {
      const i = player.state().index, step = lesson.steps[i];
      if (!step.image || editBox.firstChild) return;
      player.stop(); updatePlay();
      const holder = h("div", {});
      const ed = renderSpotEditor(holder, step.image, { url: imageUrl(step.image.assetId) });
      const confirmBox = h("div", {});
      const save = h("button", { type: "button", class: "primary", "data-act": "spots-save", text: "Speichern", onclick: async () => {
        try { await saveEdited(lesson.steps.map((st, k) => (k === i ? { ...st, image: ed.getImage() } : st)), i); } catch (e) { say(messageOf(e)); }
      } });
      const cancel = h("button", { type: "button", text: "Abbrechen", onclick: () => { player.show(i); } });
      const del = h("button", { type: "button", "data-act": "step-delete", text: "Bildschritt löschen", onclick: () => {
        if (lesson.steps.length <= 1) { say("Der letzte Schritt lässt sich nicht löschen. Lösch stattdessen die Lektion."); return; }
        const yes = h("button", { type: "button", "data-act": "step-delete-confirm", text: "Endgültig löschen", onclick: async () => {
          try {
            const rest = lesson.steps.filter((_, k) => k !== i);
            await saveEdited(rest, Math.max(0, i - 1), (k) => (k === i ? null : k > i ? k - 1 : k));
            if (!rest.some((st) => st.image?.assetId === step.image.assetId)) await deleteImages(assets, [step.image.assetId]);
          } catch (e) { say(messageOf(e)); }
        } });
        confirmBox.replaceChildren(h("div", { class: "note" }, h("p", { text: "Diesen Bildschritt und sein Bild wirklich löschen? Das lässt sich nicht rückgängig machen." }),
          h("div", { class: "controls" }, yes, h("button", { type: "button", text: "Abbrechen", onclick: () => confirmBox.replaceChildren() }))));
      } });
      imageEl.hidden = true;
      editBox.replaceChildren(holder, h("div", { class: "controls" }, save, cancel, del), confirmBox);
    });
    // Bild nachträglich anhängen
    let addBox = null;
    if (assets && store.ready) {
      const file = h("input", { id: "add-image-file", type: "file", accept: "image/png,image/jpeg,image/webp", "aria-label": "Bild für einen neuen Schritt auswählen" });
      const hold = h("input", { id: "add-image-hold", type: "checkbox" });
      if (!canSendImages) { hold.checked = true; hold.disabled = true; }
      let adding = false;
      const addBtn = h("button", { type: "button", "data-act": "add-image", text: "Bild hinzufügen" });
      addBtn.addEventListener("click", async () => {
        const picked = Array.from(file.files ?? []).slice(0, 1);
        if (adding) return;
        if (!picked.length) { say("Wähl zuerst ein Bild aus."); return; }
        const send = canSendImages && !hold.checked; // der Haken zählt in dem Moment, in dem du klickst
        adding = true; addBtn.disabled = true;
        let uploaded = null;
        try {
          if (lesson.steps.length >= MAX_STEPS) throw { code: "too_many_steps", message: `Eine Lektion hat höchstens ${MAX_STEPS} Schritte. Lösch zuerst einen Schritt.` };
          if (pendingFor(cur.id)) throw { code: "busy_research", message: "Für diese Lektion läuft eine Recherche. Füge das Bild danach hinzu, sonst ginge es beim Ersetzen verloren." };
          const i = player.state().index;
          player.pause();
          const { images: stored } = await storeImages(picked, say);
          uploaded = stored[0].assetId;
          if (!onLesson(cur)) throw { code: "left" };
          say(send ? "Das Bild wird angeschaut …" : "Das Bild wird eingefügt …");
          const step = await generateImageStep(sample, { lesson, stepIndex: i, profile: profile(), language: languageOf(lesson), clear: clearMode(), image: { assetId: uploaded, blob: stored[0].blob, send } });
          await saveEdited([...lesson.steps.slice(0, i + 1), step, ...lesson.steps.slice(i + 1)], i + 1, (k) => (k > i ? k + 1 : k));
          uploaded = null;
        } catch (e) {
          if (uploaded) await deleteImages(assets, [uploaded]);
          if (e?.code !== "left" && onLesson(cur)) say(messageOf(e));
        } finally { adding = false; addBtn.disabled = false; }
      });
      addBox = h("div", { class: "newtopic" }, h("label", { for: "add-image-file", class: "hand", text: "Bild als neuen Schritt hinzufügen" }), file,
        h("label", { class: "check" }, hold, "nicht an Claude senden"), h("div", { class: "controls" }, addBtn),
        h("p", { class: "meta", text: canSendImages ? "Das Bild wird privat gespeichert und zum Erklären an Claude gesendet." : "Das Bild wird privat gespeichert. Du beschriftest es selbst." }));
    }

    // Löschen mit Rückfrage in der Seite
    const deleteBox = h("div", { id: "delete-box" });
    const deleteBtn = h("button", { type: "button", "data-act": "delete", text: "Lektion löschen" });
    deleteBtn.addEventListener("click", () => confirmDelete(deleteBox, { id: cur.id, title: lesson.title, say, returnFocus: deleteBtn,
      after: () => { if ((win.location.hash || "#karte") === "#lektion") win.location.hash = "#karte"; } }));

    // Verzweigen
    let branching = false;
    // report: wohin die Rückmeldung geht. Ohne Angabe in die Meldezeile der Lektion, die dafür ins Bild geholt wird.
    const sayInView = (t) => { say(t); if (t) msg.scrollIntoView?.({ block: "nearest" }); };
    async function branch(term, report = sayInView) {
      if (!term) return false;
      if (branching) { report("Es läuft schon eine Vorbereitung. Warte, bis sie fertig ist."); return false; }
      branching = true; report(`«${term}» wird vorbereitet … Das dauert bis zu einer Minute.`);
      try {
        let partial = false;
        const make = async () => { const r = await generateQuick(sample, { topic: term, title: term, profile: profile(), parentTitle: lesson.title, today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode(),
          onProgress: ({ part, of }) => { if (onLesson(cur)) report(`«${term}» wird vorbereitet … Teil ${part}${of ? " von " + of : ""}`); } }); partial = !!r.incomplete; return r.lesson; };
        let targetId;
        if (store.ready) targetId = (await store.linkTerm(cur.id, term, make)).id;
        else {
          const key = normalizeTitle(term);
          const known = [...state.local.values()].find((l) => normalizeTitle(l.title) === key || normalizeTitle(l.topic) === key);
          targetId = known ? known.id : await keepLesson(await make());
        }
        if (onLesson(cur)) await openLesson(targetId, { play: true, flash: partial ? INCOMPLETE : "" });
        return true;
      } catch (e) { if (onLesson(cur)) report(messageOf(e)); return false; } finally { branching = false; }
    }
    // Neu erzeugen: dieselbe Lektion mit den heutigen Möglichkeiten (Befehle, wachsendes Tafelbild, gewählte Länge und Sprache)
    const regenBox = h("div", { id: "regen-box" });
    let regenerating = false;
    const regenBtn = h("button", { type: "button", "data-act": "regenerate", text: "Neu erzeugen", onclick: () => {
      if (editing()) return;
      regenBox.replaceChildren(h("div", { class: "note" }, h("p", { text: "Diese Lektion neu erzeugen? Der bisherige Inhalt und dein Fortschritt darin werden ersetzt." }),
        h("div", { class: "controls" },
          h("button", { type: "button", class: "primary", "data-act": "regenerate-confirm", text: "Neu erzeugen", onclick: async () => {
            if (regenerating) return;
            regenerating = true; regenBtn.disabled = true;
            regenBox.replaceChildren(); player.stop(); updatePlay(); say("Die Lektion wird neu erzeugt …");
            try {
              const r = await generateQuick(sample, { topic: lesson.topic || lesson.title, title: lesson.title, profile: profile(), today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode(),
                onProgress: ({ part, of }) => { if (onLesson(cur)) say(`Die Lektion wird neu erzeugt … Teil ${part}${of ? " von " + of : ""}`); } });
              // Eine unvollständige Fassung ersetzt die bestehende Lektion nicht.
              if (r.incomplete) { if (onLesson(cur)) say("Die neue Fassung kam unvollständig an. Die bisherige Lektion bleibt, wie sie ist. Versuch es später nochmals."); return; }
              const full = { ...r.lesson, id: cur.id };
              state.signatures.set(cur.id, signature(full));
              if (store.ready) { await store.saveLesson(full); await store.resetProgress(cur.id); } else state.local.set(cur.id, full);
              state.lessons = state.lessons.map((l) => (l.id === cur.id ? full : l));
              if (onLesson(cur)) await openLesson(cur.id, { play: true });
            } catch (e) { if (onLesson(cur)) say(messageOf(e)); } finally { regenerating = false; regenBtn.disabled = false; }
          } }),
          h("button", { type: "button", text: "Abbrechen", onclick: () => regenBox.replaceChildren() }))));
    } });
    // Nur Schnellversionen aus Claude-Wissen: recherchierte Lektionen haben «Aktualisieren» und würden ihre Quellen verlieren.
    regenBtn.hidden = !sample || hasImages(lesson) || lesson.sourceType !== "claude" || lesson.status === "researched";
    const chips = h("div", { class: "chips", translate: "no", "aria-label": "Begriffe zum Vertiefen" },
      ...lesson.terms.map((t) => h("button", { type: "button", class: "chip", title: t.hint || null, text: t.term, onclick: () => branch(t.term) })));

    view.replaceChildren(...[
      h("div", { class: "frame" },
        h("div", { class: "head" }, h("h2", { class: "hand", translate: "no", text: lesson.title }), h("span", { class: "badge" + (quick ? "" : " researched"), text: own ? "Eigene Unterlage" : quick ? "Schnellversion" : "Recherchiert" })),
        meta, plan, issuesBox, stepList, stepTitle, h("div", { class: "boardwrap" }, svg), imageEl, editBox,
        h("div", { class: "seekbar" }, seek, seekLabel, replayBtn),
        h("div", { class: "controls" },
          h("button", { type: "button", "data-act": "prev", text: "Zurück", onclick: () => { if (editing()) return; player.prev(); updatePlay(); } }), playBtn,
          h("button", { type: "button", "data-act": "next", text: "Weiter", onclick: () => { if (editing()) return; player.next(); updatePlay(); } }),
          count, h("span", { class: "grow" }), flowBtn, editBtn, overviewBtn, focusBtn,
          h("details", { id: "lesson-more", class: "moremenu" }, h("summary", { text: "Mehr" }),
            h("div", { class: "moremenu-items" },
              h("label", {}, "Stimme", voiceSel), h("label", {}, "Sprechtempo", rateSel),
              research, regenBtn, sheetBtn, h("a", { href: "#karten", "data-act": "cards", text: "Karteikarten" })))),
        regenBox, sheetBox, nextUp, overviewBox,
        spoken, commandsBox, demo, moreBox, noteBox,
        h("div", { class: "ask" }, askInput, mic, h("button", { type: "button", "data-act": "ask-send", text: "Fragen", onclick: () => sendQuestion() })),
        msg),
      h("h3", { class: "hand", text: "Begriffe zum Vertiefen" }), chips,
      lesson.terms.some((t) => t.hint) ? h("dl", { id: "glossary", class: "glossary", translate: "no" }, ...lesson.terms.filter((t) => t.hint).flatMap((t) => [h("dt", { text: t.term }), h("dd", { text: t.hint })])) : null,
      lesson.next.length ? h("section", { id: "next", "aria-label": "Tipps zum Weiterlernen" }, h("h3", { class: "hand", text: "Wie weiter?" }),
        ...lesson.next.map((t) => h("p", { translate: "no" }, h("button", { type: "button", class: "chip tip", text: t.topic, onclick: () => branch(t.topic) }),
          t.why ? h("span", { class: "meta", text: " " + t.why }) : null))) : null,
      addBox, h("p", {}, deleteBtn), deleteBox].filter(Boolean));
    // Menü «Mehr»: nach einer Aktion, mit Escape oder einem Klick daneben schliessen
    const moreMenu = view.querySelector("#lesson-more");
    if (moreMenu) {
      moreMenu.addEventListener("click", (ev) => { if (ev.target?.closest?.(".moremenu-items button, .moremenu-items a")) moreMenu.open = false; });
      moreMenu.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && moreMenu.open) { ev.stopPropagation(); moreMenu.open = false; moreMenu.querySelector("summary")?.focus(); } });
      doc.addEventListener("click", (ev) => { if (moreMenu.isConnected && moreMenu.open && !moreMenu.contains(ev.target)) moreMenu.open = false; });
    }
    updateResearch();
    if (cur.play) { cur.play = false; player.go(startAt); } else player.show(startAt);
    updatePlay();
  }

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
    renderCards(box, cur.lesson.cards, { speak: (line) => voice.speak([line], {}) });
  }

  // ---------- Profil ----------
  async function showSettings() {
    mapParts = null;
    stopCurrent();
    const s = state.settings;
    const interests = h("input", { id: "set-interests", type: "text", value: s.interests ?? "", placeholder: "z. B. Netzwerke, Modellbau" });
    const prof = h("input", { id: "set-profile", type: "text", value: s.profile ?? "" });
    const profOn = h("input", { id: "set-profile-on", type: "checkbox" }); profOn.checked = !!s.profileOn;
    const calm = h("input", { id: "set-calm", type: "checkbox" }); calm.checked = calmOn();
    const auto = h("input", { id: "set-autoplay", type: "checkbox" }); auto.checked = !!s.autoPlay;
    const voiceSel = h("select", { id: "set-voice" });
    for (const m of ["claude", "system", "off"]) voiceSel.appendChild(h("option", { value: m, text: VOICE_LABEL[m] }));
    voiceSel.value = s.voice;
    const msg = h("p", { id: "settings-msg", class: "msg", role: "status" });
    const lenSel = h("select", { id: "set-length" },
      h("option", { value: "normal", text: "Normal (5–8 Schritte)" }), h("option", { value: "auto", text: "Nach Thema (5–16 Schritte)" }), h("option", { value: "long", text: "Lang (10–16 Schritte)" }));
    lenSel.value = lessonLength();
    const rateSet = h("select", { id: "set-rate" }, ...RATES.map(([v, t]) => h("option", { value: v, text: t })));
    rateSet.value = String(speechRate());
    const uiSel = h("select", { id: "set-ui-language" }, h("option", { value: "de", text: "Deutsch" }), h("option", { value: "en", text: "English" }));
    uiSel.value = state.settings.uiLanguage === "en" ? "en" : "de";
    const langSel = h("select", { id: "set-language" }, h("option", { value: "de", text: "Deutsch" }), h("option", { value: "en", text: "English" }));
    langSel.value = contentLanguage();
    // Version: Standard oder klar strukturiert (für Lernende im Autismus-Spektrum optimiert)
    const modeClear = h("input", { id: "mode-clear", type: "radio", name: "mode", value: "clear" });
    const modeNormal = h("input", { id: "mode-normal", type: "radio", name: "mode", value: "normal" });
    (clearMode() ? modeClear : modeNormal).checked = true;
    const preset = () => { calm.checked = modeClear.checked; auto.checked = !modeClear.checked; };
    modeClear.addEventListener("change", preset); modeNormal.addEventListener("change", preset);
    const modeBox = h("fieldset", { class: "modes" }, h("legend", { text: "Version" }),
      h("label", { class: "mode" }, modeClear, h("span", {}, h("strong", { text: "Klar strukturiert" }),
        h("span", { class: "meta", text: " Für Lernende im Autismus-Spektrum: eindeutige, wörtliche Sprache, fester Aufbau vom Gesamtbild zum Detail, Vorschau auf Umfang und nächsten Schritt, ruhige Darstellung, eigenes Tempo." }))),
      h("label", { class: "mode" }, modeNormal, h("span", {}, h("strong", { text: "Standard" }),
        h("span", { class: "meta", text: " Lockerer erklärt, mit Zeichen-Animationen und automatischem Weiterlaufen." }))));
    const taskId = h("input", { id: "set-queue-task", type: "text", value: s.queueTask ?? "", placeholder: "trig_…", autocomplete: "off", spellcheck: "false" });
    const updateBtn = h("button", { type: "button", "data-act": "update", text: "App aktualisieren",
      onclick: () => { if (reload) reload(); else win.location.reload(); } });
    // Eingebaute Stimmen des Systems (nur wenn das Fenster überhaupt eine hat)
    const hasSystem = voice.available().includes("system");
    let sysSel = null, sysRow = null;
    if (hasSystem) {
      sysSel = h("select", { id: "set-system-voice" });
      const fill = () => {
        const keep = sysSel.value || s.systemVoice || "";
        sysSel.replaceChildren(h("option", { value: "", text: "Standard von macOS" }),
          ...voice.systemVoices().map((v) => h("option", { value: v.uri, text: v.name })));
        sysSel.value = [...sysSel.options].some((o) => o.value === keep) ? keep : "";
      };
      fill();
      try { win.speechSynthesis.addEventListener("voiceschanged", () => { if (sysSel.isConnected) fill(); }); } catch { /* Liste bleibt, wie sie ist */ }
      const preview = h("button", { type: "button", "data-act": "preview-voice", text: "Probehören", onclick: () => {
        voice.setSystemVoice(sysSel.value);
        voice.speak([{ text: "So klingt diese Stimme an der Wandtafel.", language: "de" }], { mode: "system" })
          .then(() => voice.setSystemVoice(state.settings.systemVoice));
      } });
      sysRow = h("label", {}, "Eingebaute Stimme (Deutsch)", h("span", { class: "controls" }, sysSel, preview));
    }
    const form = h("form", { id: "settings-form", class: "form", onsubmit: async (ev) => {
      ev.preventDefault();
      // Konnten die gespeicherten Einstellungen nicht geladen werden, zeigt das Formular nur Standardwerte: nichts überschreiben.
      if (store.ready && !settingsLoaded) { msg.textContent = "Die Einstellungen konnten nicht geladen werden. Lade die App neu, bevor du speicherst."; return; }
      const task = taskId.value.trim();
      if (task && !TASK_ID.test(task)) { msg.textContent = "Die ID des geplanten Tasks beginnt mit trig_ und enthält nur Buchstaben und Ziffern."; return; }
      const next = { ...state.settings, queueTask: task, interests: interests.value.trim(), profile: prof.value.trim(), profileOn: profOn.checked, voice: voiceSel.value, autoPlay: auto.checked, systemVoice: sysSel ? sysSel.value : (s.systemVoice ?? ""), theme: state.settings.theme ?? "chalk", lessonLength: cleanLength(lenSel.value), rate: Number(rateSet.value), language: cleanLanguage(langSel.value), uiLanguage: uiSel.value === "en" ? "en" : "de", calm: calm.checked, mode: modeNormal.checked ? "normal" : "clear" };
      state.settings = next; applyUiLanguage(next.uiLanguage); applyCalm(next.calm); voice.setMode(next.voice); voice.setSystemVoice(next.systemVoice);
      try { await store.saveSettings(next); msg.textContent = "Gespeichert"; } catch (e) { msg.textContent = messageOf(e); }
    } },
      h("fieldset", { class: "group" }, h("legend", { text: "Darstellung" }),
        h("label", {}, "Design", themeSel),
        modeBox,
        h("label", { class: "check" }, calm, "Ruhige Darstellung: ohne Zeichen-Animationen und ohne Blinken"),
        h("label", {}, "Sprache der Bedienoberfläche", uiSel)),
      h("fieldset", { class: "group" }, h("legend", { text: "Lernen" }),
        h("label", {}, "Dein Vorwissen", prof),
        h("label", { class: "check" }, profOn, "Vorwissen für Vergleiche verwenden"),
        h("label", {}, "Deine Interessen (Beispiele knüpfen daran an, wenn es passt)", interests),
        h("label", {}, "Länge neuer Lektionen", lenSel),
        h("label", {}, "Sprache neuer Lektionen", langSel)),
      h("fieldset", { class: "group" }, h("legend", { text: "Stimme und Wiedergabe" }),
        h("label", {}, "Standardstimme", voiceSel), sysRow,
        h("label", {}, "Sprechtempo", rateSet),
        h("label", { class: "check" }, auto, "Schritte automatisch nacheinander abspielen")),
      h("fieldset", { class: "group" }, h("legend", { text: "Technik" }),
        h("label", {}, "Geplanter Task (ID für «Jetzt abarbeiten», siehe EINRICHTUNG.md)", taskId)),
      h("button", { type: "submit", class: "primary", text: "Speichern" }), msg);
    const extra = h("div", {});
    view.replaceChildren(h("div", { class: "frame" }, h("h2", { class: "hand", text: "Einstellungen" }),
      form, extra));
    const yes = (v) => (v ? "verfügbar" : "nicht verfügbar");
    const backupMsg = h("p", { id: "backup-msg", class: "msg", role: "status" });
    const backupFile = h("input", { id: "backup-file", type: "file", accept: "application/json,.json", "aria-label": "Sicherungsdatei auswählen" });
    backupFile.addEventListener("change", async () => {
      const file = backupFile.files?.[0];
      if (!file) return;
      backupMsg.textContent = "Die Sicherung wird eingelesen …";
      try {
        if (file.size > 20 * 1024 * 1024) throw { code: "bad_backup", message: "Die Datei ist zu gross für eine Sicherung dieser App." };
        const text = await (file.text ? file.text() : new Promise((res, rej) => { const r = new win.FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(file); }));
        let dump; try { dump = JSON.parse(text); } catch { throw { code: "bad_backup", message: "Die Datei ist keine gültige Sicherung." }; }
        const res = await store.importAll(dump);
        state.lessons = await store.listLessons();
        // Eingelesene Einstellungen gelten sofort, sonst schriebe das nächste Speichern die alten zurück.
        state.settings = await store.getSettings();
        applyTheme(state.settings.theme); applyCalm(calmOn()); applyUiLanguage(state.settings.uiLanguage);
        voice.setMode(state.settings.voice); voice.setSystemVoice(state.settings.systemVoice);
        await showSettings();
        const m = doc.getElementById("backup-msg");
        if (m) m.textContent = `${res.lessons} ${res.lessons === 1 ? "Lektion" : "Lektionen"} eingelesen${res.skipped ? `, ${res.skipped} übersprungen` : ""}. Einträge mit derselben Kennung wurden ersetzt.`;
        return;
      } catch (e) { backupMsg.textContent = e?.code === "bad_backup" ? e.message : messageOf(e); }
      try { backupFile.value = ""; } catch { /* egal */ }
    });
    const backupSave = h("button", { type: "button", "data-act": "backup-save", text: "Sicherung herunterladen", onclick: async () => {
      if (!downloads) { backupMsg.textContent = "Herunterladen ist in diesem Fenster nicht möglich. Öffne die App im Hauptfenster von Claude oder in Chrome."; return; }
      try {
        const dump = await store.exportAll();
        await downloads.save({ filename: `wandtafel-sicherung-${today()}.json`, data: JSON.stringify(dump, null, 1) });
        keepSetting({ lastBackup: now().toISOString() });
        backupMsg.textContent = `Sicherung mit ${dump.lessons.length} ${dump.lessons.length === 1 ? "Lektion" : "Lektionen"} übergeben.`;
      } catch (e) { backupMsg.textContent = "Die Sicherung wurde nicht gespeichert. Versuch es nochmals."; }
    } });
    if (store.ready) {
      extra.appendChild(h("h3", { class: "hand", text: "Sicherung" }));
      extra.appendChild(h("p", { class: "meta", text: "Eine Datei mit allen Lektionen, der Landkarte, deinem Fortschritt und den Einstellungen. Eigene Bilder bleiben in der App und sind nicht in der Datei." }));
      extra.appendChild(h("div", { class: "controls" }, backupSave, h("label", { class: "filepick" }, "Sicherung einlesen: ", backupFile)));
      extra.appendChild(backupMsg);
    }
    extra.appendChild(h("h3", { class: "hand", text: "App aktualisieren" }));
    extra.appendChild(h("p", { class: "meta", text: "Lädt die neueste Version der App und alle Lektionen neu. Deine Daten bleiben erhalten." }));
    extra.appendChild(h("p", {}, updateBtn));
    extra.appendChild(h("h3", { class: "hand", text: "In diesem Fenster" }));
    extra.appendChild(h("ul", { id: "status", class: "queue" },
      h("li", { text: `Claude-Stimme: ${yes(voice.available().includes("claude"))}` }),
      h("li", { text: `Eingebaute Stimme: ${yes(hasSystem)}` }),
      h("li", { text: `Mikrofon: ${yes(dictation.available)}` }),
      h("li", { text: `Lektionen erzeugen: ${yes(!!sample)}` }),
      h("li", { text: `Speichern: ${yes(store.ready)}` }),
      h("li", { text: `Bilder speichern: ${yes(!!assets)}` }),
      h("li", { text: `Bilder an Claude senden: ${yes(canSendImages)}` })));
    if (!voice.available().includes("claude")) extra.appendChild(h("p", { class: "meta", text: "Die Claude-Stimme gibt es nur im Hauptfenster der Claude-Desktop-App und in Chrome, nicht in der installierten Mac-App. Hier spricht die eingebaute Stimme." }));
    if (hasSystem) extra.appendChild(h("p", { class: "meta", text: "Natürlichere Stimmen lädst du in den macOS-Systemeinstellungen unter Bedienungshilfen, Gesprochene Inhalte, Systemstimme, Stimmen verwalten. Danach erscheinen sie in der Auswahl." }));
    try {
      if (desktop && !desktop.fs && (await desktop.install.state()) === "available") {
        extra.appendChild(h("button", { type: "button", text: "Als Mac-App installieren", onclick: () => { desktop.install.request().catch(() => {}); } }));
      }
    } catch { /* kein Installationsknopf */ }
  }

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

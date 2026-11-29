// Ansicht «Landkarte» mit Erzeugen neuer Lektionen. Bekommt von der App alles, was sie braucht, als ein Paket (ctx).
import { normalizeTitle, imageAssetIds } from "./schema.js";
import { generateQuick, generateTips, generateFromImages, cleanLength, progressNote } from "./generate.js";
import { deleteImages } from "./images.js";
import { classifyInput, extractPdfText, tooLong } from "./sources.js";
import { effectiveStatus, queueLabel } from "./queue.js";
import { layoutMap, renderMap, tidyPositions, MAP } from "./map.js";
import { dueSummary } from "./review.js";
import { buildPaths } from "./paths.js";
import { weekSummary, renderWeek } from "./week.js";
import { searchContent, renderSearch } from "./search.js";
import { renderDue } from "./due-box.js";
import { runText } from "./queue-run.js";
import { buildList, buildTopicList, LIST_SORTS } from "./listview.js";
import { createBulkDelete } from "./bulk-delete.js";
import { sourceChips } from "./source-chips.js";
import { compactHead } from "./compact-head.js";
import { saveBackup, backupSentences } from "./backup.js";

// Liefert { show, refresh, refreshQueue, active, clear }. Der Zustand der Karte (Zoom, offene Teile) lebt hier.
export function createMapView(ctx) {
  const { downloads, fetchBlob, removeLesson, INCOMPLETE, QUEUE_TASK, SVG_NS, messageOf, allLessons, assets, canSendImages, clearMode, contentLanguage, doc, getLater, h, keepLater, keepLesson, keepSetting, learnMode, lessonLength, loadLesson, mcp, now, openLesson, profile, queueTaskId, recall, remember, safe, sample, settingsLoaded, showCards, state, stopCurrent, store, storeImages, today, view, win, cardsOf, aid, reviewAll, startQueue, queueRun, nextRunText } = ctx;
  const listClosed = new Set(); // zugeklappte Themen der Liste nach Thema: bleiben, solange das Fenster offen ist (auch nach dem Öffnen einer Lektion)
  let mapZoom = 1; // 1 = Grundgrösse der Punkte; bleibt beim Wechsel der Ansicht erhalten
  let mapParts = null;
  async function refreshMap() {
    if (!mapParts) return;
    const lessons = allLessons();
    const [edges, positions, progress, extras] = await Promise.all([safe(() => store.listEdges(), []), safe(() => store.listPositions(), {}), safe(() => store.listProgress(), {}), safe(() => store.listExtras(), null)]);
    if (!mapParts) return;
    state.progress = progress; state.edges = edges;
    if (extras && store.ready) state.extras = extras;
    mapParts.empty.hidden = lessons.length > 0;
    mapParts.svg.style.display = lessons.length ? "" : "none";
    if (!lessons.length) mapParts.tidy = false;
    mapParts.tidyBtn.hidden = lessons.length === 0;
    mapParts.mapTools.hidden = lessons.length === 0; if (!lessons.length) mapParts.openForm?.(true); // ohne Lektionen: die Eingabe ist offen, auch im kompakten Kopf
    const done = lessons.filter((l) => l.status === "researched").length;
    mapParts.legend.hidden = lessons.length === 0;
    mapParts.legendDone.textContent = `Recherchiert (${done})`;
    mapParts.legendQuick.textContent = `Schnellversion (${lessons.length - done})`;
    mapParts.tidyBtn.textContent = mapParts.tidy ? "Fertig" : "Lektionen löschen";
    mapParts.tidyBtn.setAttribute("aria-pressed", mapParts.tidy ? "true" : "false");
    mapParts.tidyHint.hidden = !mapParts.tidy; mapParts.allBtn.hidden = !mapParts.tidy;
    mapParts.svg.classList.toggle("tidy", mapParts.tidy);
    mapParts.bulk.keep(new Set(lessons.map((l) => l.id)));
    const parts = mapParts;
    const layout = layoutMap(lessons, edges, positions, progress);
    parts.mapW = layout.w;
    renderMap(mapParts.svg, layout, {
      onOpen: (id) => {
        if (!parts.tidy) { openLesson(id, { play: true }); return; }
        parts.bulk.toggle(id); // im Löschmodus: markieren; gelöscht wird unten, nach einer Rückfrage für alle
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
    parts.applyZoom(); parts.applySearch(); parts.bulk.mark(parts.svg, parts.tidy);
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
    p.laterBox.hidden = getLater().length === 0;
    p.laterList.replaceChildren(...getLater().map((topic) => h("p", {},
      h("button", { type: "button", class: "chip tip", translate: "no", "data-act": "later-create", text: topic, onclick: async () => {
        // Gibt es zum Thema schon eine Lektion, wird sie geöffnet statt neu erzeugt.
        const key = normalizeTitle(topic);
        const known = store.ready ? await safe(() => store.findByTitle(topic), null)
          : [...state.local.values()].find((l) => normalizeTitle(l.title) === key || normalizeTitle(l.topic) === key)?.id ?? null;
        if (known) { try { await keepLater(getLater().filter((x) => x !== topic)); } catch { /* bleibt stehen */ } await openLesson(known, { play: true }); return; }
        await createTip({ topic, why: "", from: null }, async () => { await keepLater(getLater().filter((x) => x !== topic)); });
      } }),
      h("button", { type: "button", "data-act": "later-remove", "aria-label": `${topic} von der Merkliste entfernen`, text: "Entfernen", onclick: async () => {
        try { await keepLater(getLater().filter((x) => x !== topic)); } catch { /* bleibt stehen */ }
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
      return h("li", {}, q.type === "check" ? h("span", { text: "Probleme und Praxis prüfen: " }) : null, h("span", { text: `${q.topic || q.url || "Eintrag"} – ${queueLabel(q, now())} ` }),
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
    const sources = sourceChips(h, [["Bildern", "images", imageBox], ["Website", "url", url], ["Text", "text", text], ["PDF", "pdf", pdf]]), more = sources.node;
    const length = h("select", { id: "new-length", "aria-label": "Länge der Lektion" },
      h("option", { value: "normal", text: "Normal (5–8 Schritte)" }),
      h("option", { value: "auto", text: "Nach Thema (5–16 Schritte)" }),
      h("option", { value: "long", text: "Lang (10–16 Schritte)" }));
    length.value = lessonLength();
    length.addEventListener("change", () => {
      keepSetting({ lessonLength: cleanLength(length.value) });
    });
    const form = h("form", { id: "new-form", class: "newtopic", onsubmit: (ev) => { ev.preventDefault(); createFromInput(); } },
      h("label", { for: "new-topic", class: "hand", text: "Was möchtest du entdecken?" }), h("div", { class: "row" }, go, topic, length), more, msg); // Knopf ganz links (Wunsch vom 29.11.2026)
    const empty = h("div", { class: "empty" }, h("p", { class: "hand", text: "Starte mit deinem ersten Thema" }),
      h("p", { text: "Jede Lektion wird ein Punkt auf deiner Landkarte. Von dort verzweigst du weiter." }));
    const svg = doc.createElementNS(SVG_NS, "svg"); svg.setAttribute("class", "map"); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", "Wissenslandkarte");
    const queueTitle = h("h3", { class: "hand", text: "Warteschlange" });
    const queue = h("ul", { class: "queue" });
    const queueMsg = h("span", { id: "queue-msg", class: "msg", role: "status" });
    const runQueue = h("button", { type: "button", "data-act": "run-queue", text: "Jetzt abarbeiten", onclick: async () => {
      if (runQueue.disabled) return;
      runQueue.disabled = true; queueMsg.textContent = "Der Lauf wird gestartet …";
      try { queueMsg.textContent = runText(await queueRun.fire(), nextRunText()); } finally { runQueue.disabled = false; }
    } });
    const queueBar = h("div", { class: "controls" }, runQueue, queueMsg);
    const tidyBtn = h("button", { type: "button", "data-act": "tidy", text: "Lektionen löschen", "aria-pressed": "false" });
    const tidyHint = h("span", { class: "meta", text: "Klick auf Lektionen, um sie zu markieren. Gelöscht wird erst nach einer Rückfrage." });
    tidyHint.hidden = true; tidyBtn.hidden = true;
    const deleteBox = h("div", { id: "map-delete-box" });
    const bulk = createBulkDelete({ h, box: deleteBox, titleOf: (id) => allLessons().find((l) => l.id === id)?.title ?? "Lektion", remove: removeLesson, say: (t) => { msg.textContent = t; }, after: () => { if (mapParts) refreshMap(); if (!allLessons().length) topic.focus?.(); }, messageOf, returnFocus: tidyBtn,
      backup: downloads && store.ready ? async (ids) => { const r = await saveBackup({ store, downloads, fetchBlob, today }); keepSetting({ lastBackup: now().toISOString() }); return backupSentences(r, ids); } : null,
      onChange: () => { if (mapParts) { bulk.mark(svg, mapParts.tidy); for (const c of listBox.querySelectorAll('input[data-act="pick"]')) c.checked = bulk.has(c.getAttribute("data-id").slice(5)); } } }); // die Markierung auf der Karte folgt jeder Änderung, auch aus der Liste
    const allBtn = bulk.allButton(() => allLessons().map((l) => l.id)); allBtn.hidden = true;
    // Suche, Zoom und Aufräumen für volle Karten
    const search = h("input", { id: "map-search", type: "search", placeholder: "Lektion oder Inhalt suchen", "aria-label": "Lektionen und ihren Inhalt durchsuchen" });
    const searchMsg = h("span", { id: "map-search-msg", class: "meta", role: "status" });
    const searchBox = h("div", { id: "search-box" });
    let inside = [], insideKey = "[]";
    const openHit = (id, step) => openLesson(id, { play: false, startAt: step ?? undefined });
    const applySearch = () => {
      const q = search.value.trim().toLowerCase();
      const nodes = [...svg.querySelectorAll(".node")];
      let hitCount = 0, first = null;
      for (const g of nodes) {
        const hit = !!q && (g.querySelector("title")?.textContent ?? "").toLowerCase().includes(q);
        g.classList.toggle("hit", hit); g.classList.toggle("dim", !!q && !hit);
        if (hit) { hitCount++; first ??= g; }
      }
      // Suche im Inhalt: Schritte, Befehle, Begriffe, Karten, Praxis, Notizen. Nur neu aufbauen, wenn sich die Treffer ändern (sonst ginge der Fokus verloren).
      inside = searchContent(allLessons(), state.extras, q);
      const key = JSON.stringify(inside);
      if (key !== insideKey) { insideKey = key; searchBox.replaceChildren(renderSearch(doc, inside, openHit)); }
      const n = inside.reduce((k, r) => k + r.hits.length, 0);
      searchMsg.textContent = q ? (hitCount ? `${hitCount} Treffer` : n ? (n === 1 ? "1 Treffer im Inhalt" : `${n} Treffer im Inhalt`) : "Kein Treffer") : "";
      if (first?.scrollIntoView) first.scrollIntoView({ block: "nearest", inline: "nearest" });
      return nodes.filter((g) => g.classList.contains("hit"));
    };
    search.addEventListener("input", applySearch);
    search.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter") return;
      ev.preventDefault();
      const found = applySearch();
      if (found.length === 1) openLesson(found[0].getAttribute("data-id"), { play: true });
      else if (!found.length && inside.length) openHit(inside[0].id, inside[0].hits[0].step); // nur im Inhalt gefunden: der erste Treffer
    });
    const applyZoom = () => { svg.style.width = `${Math.round(((mapParts?.mapW ?? MAP.w) / MAP.w) * 100 * mapZoom)}%`; svg.style.setProperty("--zoom", String(mapZoom)); }; // --zoom: die Mindestbreite auf schmalen Fenstern zoomt mit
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
              const [edges, before] = await Promise.all([store.listEdges({ fresh: true }), store.listPositions({ fresh: true })]);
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
          h("button", { type: "button", text: "Abbrechen", onclick: () => { arrangeBox.replaceChildren(); arrangeBtn.focus?.(); } }))));
    } });
    const mapOnly = [search, searchMsg,
      h("button", { type: "button", "data-act": "zoom-out", "aria-label": "Karte verkleinern", text: "−", onclick: () => zoomBy(0.8) }),
      h("button", { type: "button", "data-act": "zoom-in", "aria-label": "Karte vergrössern", text: "+", onclick: () => zoomBy(1.25) }),
      h("button", { type: "button", "data-act": "zoom-fit", class: "icon-btn", title: "Ganze Karte", text: "Ganze Karte", onclick: zoomFit }), arrangeBtn];
    const mapTools = h("div", { class: "controls maptools" }, mapOnly[0], mapOnly[1], h("span", { class: "grow" }), mapOnly[2], mapOnly[3], mapOnly[4], mapOnly[5]);
    const mapWrap = h("div", { class: "mapwrap" }, svg);
    tidyBtn.addEventListener("click", () => { if (bulk.busy()) return; mapParts.tidy = !mapParts.tidy; bulk.clear(); refreshMap(); });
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
    const resumeBox = h("section", { id: "resume", class: "resume", "aria-label": "Weiterlernen" });
    resumeBox.hidden = true; sources.row.appendChild(resumeBox); // in der Zeile der Quellen, rechts: kein eigener Kasten mehr
    const resumeLesson = () => {
      const lessons = allLessons();
      const last = recall();
      const byVisit = [...lessons].filter((l) => state.progress[l.id]?.lastVisit).sort((a, b) => String(state.progress[b.id].lastVisit).localeCompare(String(state.progress[a.id].lastVisit)))[0];
      return lessons.find((l) => l.id === last && state.progress[l.id]?.lastVisit) ?? byVisit ?? null;
    };
    // Liste statt Karte
    let listOn = false, listSort = "topic";
    try { listOn = win.localStorage.getItem("wandtafel.mapview") === "list"; listSort = win.localStorage.getItem("wandtafel.listsort2") || "topic"; } catch { /* Standard */ }
    if (!LIST_SORTS.some(([id]) => id === listSort)) listSort = "topic"; // Schlüssel «listsort2»: eine Wahl aus der Zeit vor «Nach Thema» gilt nicht mehr
    const listBox = h("div", { id: "lesson-list" });
    const listSel = h("select", { id: "list-sort", "aria-label": "Liste sortieren nach" }, ...LIST_SORTS.map(([id, label]) => h("option", { value: id, text: label })));
    listSel.value = listSort;
    listSel.addEventListener("change", () => { listSort = listSel.value; try { win.localStorage.setItem("wandtafel.listsort2", listSort); } catch { /* nur Komfort */ } refreshExtras(); });
    const listBtn = h("button", { type: "button", "data-act": "list-view", text: "Als Liste", onclick: () => {
      listOn = !listOn; arrangeBox.replaceChildren(); try { win.localStorage.setItem("wandtafel.mapview", listOn ? "list" : "map"); } catch { /* nur Komfort */ }
      refreshExtras();
    } });
    // Erinnerung an die Sicherung: die Lektionen liegen sonst nur an einem Ort
    const BACKUP_DAYS = 14, DAY = 86400000;
    const backupText = h("span", {});
    const backupHint = h("div", { id: "backup-hint", class: "note", role: "status" }, h("p", {}, backupText, " ",
      h("a", { href: "#profil", text: "Zu den Einstellungen" })),
      h("div", { class: "controls" }, h("button", { type: "button", "data-act": "backup-later", text: "Später erinnern", onclick: () => { keepSetting({ backupSnooze: now().toISOString() }); refreshExtras(); } })));
    backupHint.hidden = true;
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
    const weekBox = h("div", { id: "week-box" });
    // Zeile «Heute»: fällige Karten und Sicherungs-Hinweis nebeneinander statt untereinander
    const todayBox = h("div", { id: "today", class: "today" }, dueBox, backupHint);
    todayBox.hidden = true;
    // Beim Neuzeichnen der Kästen bleibt der Tastaturfokus auf dem gleichen Knopf (erkannt an data-id oder data-act).
    const refreshExtras = () => {
      const at = doc.activeElement, home = at?.closest?.("#resume, #due, #paths, #week, #lesson-list, #backup-hint");
      // Wiedererkennen über Attribute (nicht über einen zusammengesetzten Selektor: Kennungen können beliebige Zeichen enthalten)
      const same = (el) => (at.getAttribute("data-id") !== null ? el.getAttribute("data-id") === at.getAttribute("data-id") : at.getAttribute("data-act") !== null && el.getAttribute("data-act") === at.getAttribute("data-act") && el.textContent === at.textContent);
      const mark = home ? { id: home.id } : null;
      drawExtras();
      todayBox.hidden = [...todayBox.children].every((c) => c.hidden);
      if (mark && !view.contains(doc.activeElement)) [...(doc.getElementById(mark.id)?.querySelectorAll("button, a, summary") ?? [])].find(same)?.focus?.({ preventScroll: true });
    };
    const drawExtras = () => {
      const lessons = allLessons().map((l) => ({ ...l, cards: cardsOf(l) })); // mit eigenen Karten, ohne ausgeblendete
      const due = learnMode() ? dueSummary(lessons, state.progress, now()) : [];
      dueBox.hidden = !learnMode() || lessons.length === 0;
      if (!dueBox.hidden) renderDue(h, dueBox, due, { reviewLesson, reviewAll: aid("aidMixed") ? reviewAll : null });
      // Lernpfade: die zuletzt benutzten zuerst, höchstens drei offen
      const used = (p) => p.lessons.map((l) => String(state.progress[l.id]?.lastVisit ?? "")).sort().pop() ?? "";
      const paths = buildPaths(lessons, state.edges, state.progress).map((p) => ({ p, at: used(p) })).sort((a, b) => b.at.localeCompare(a.at)).map((x) => x.p);
      pathsBox.hidden = paths.length === 0;
      const pathRow = (p) => h("p", { class: "path" },
        h("strong", { translate: "no", text: p.title }), h("span", { class: "meta", text: ` ${p.done} von ${p.lessons.length} Lektionen abgeschlossen ` }),
        p.next ? h("button", { type: "button", "data-act": "path-next", onclick: () => openLesson(p.next.id, { play: true }) }, h("span", { text: "Weiter: " }), h("span", { translate: "no", text: p.next.title }))
          : h("span", { class: "meta", text: "Pfad abgeschlossen" }));
      const morePaths = !!pathsBox.querySelector("details")?.open;
      pathsBox.replaceChildren(h("h3", { class: "hand", text: "Lernpfade" }), ...paths.slice(0, 3).map(pathRow),
        ...(paths.length > 3 ? [h("details", {}, h("summary", { text: paths.length === 4 ? "1 weiterer Pfad" : `${paths.length - 3} weitere Pfade` }), ...paths.slice(3).map(pathRow))] : []));
      if (morePaths && pathsBox.querySelector("details")) pathsBox.querySelector("details").open = true;
      // Rückblick auf die letzten 7 Tage
      const weekOpen = !!weekBox.querySelector("details")?.open;
      weekBox.replaceChildren(...(lessons.length ? [renderWeek(doc, weekSummary(lessons, state.progress, paths, now()), { learn: learnMode(), open: (id) => openLesson(id, { play: false }) })] : []));
      if (weekOpen && weekBox.firstChild) weekBox.firstChild.open = true;
      const r = resumeLesson();
      resumeBox.hidden = !r;
      if (r) {
        const rSteps = Array.isArray(r.steps) ? r.steps : []; // ein kaputtes Dokument darf die Landkarte nicht stören
        const total = rSteps.length;
        const firstOpen = rSteps.findIndex((_, i) => !(state.progress[r.id]?.seen ?? []).includes(i));
        resumeBox.replaceChildren(h("span", { class: "meta", text: "Zuletzt:" }), h("span", { class: "resume-title", translate: "no", text: r.title }),
          h("span", { class: "meta", text: firstOpen < 0 ? "Alle Schritte gesehen" : `Schritt ${firstOpen + 1} von ${total}` }),
          h("button", { type: "button", class: "primary", "data-act": "resume", text: "Weiterlernen", onclick: () => openLesson(r.id, { play: true }) }));
      }
      listBtn.textContent = listOn ? "Als Karte" : "Als Liste";
      listSel.hidden = !listOn; listSel.disabled = !!mapParts?.tidy; // im Löschmodus gilt immer die Liste nach Thema
      listBox.hidden = !listOn || lessons.length === 0;
      mapWrap.hidden = listOn;
      for (const b of mapOnly) b.hidden = listOn; searchBox.hidden = listOn;
      arrangeBtn.hidden = listOn || !store.ready; // ohne Speicher lässt sich keine Anordnung behalten
      tidyBtn.hidden = lessons.length === 0;
      const openIt = (id) => openLesson(id, { play: true });
      // Im Löschmodus immer die Liste nach Thema, mit einem Kästchen pro Zeile.
      if (listOn && (listSort === "topic" || mapParts?.tidy)) listBox.replaceChildren(buildTopicList(doc, { lessons, edges: state.edges, progress: state.progress, closed: listClosed, pick: mapParts?.tidy ? bulk : null,
        onOpen: mapParts?.tidy ? (id) => { bulk.toggle(id); refreshExtras(); } : openIt, // im Löschmodus markiert auch der Titel, wie auf der Karte
        due: learnMode() ? new Map(due.map((x) => [x.id, x.due])) : null }));
      else if (listOn) listBox.replaceChildren(buildList(doc, { lessons, progress: state.progress, sort: listSort, onOpen: openIt }));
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
    mapParts = { svg, empty, queue, queueTitle, msg, go, topic, url, text, pdf, tidy: false, tidyBtn, tidyHint, allBtn, deleteBox, bulk, tipsBox, tipsList, moreTips, tipsMsg, images, imageList, mapTools, applySearch, applyZoom, refreshExtras, mapW: MAP.w, queueBar, laterBox, laterList, legend, legendDone, legendQuick };
    mapTools.appendChild(listSel); mapTools.appendChild(listBtn);
    // Kopfbereich: ausführlich (Eingabe immer sichtbar) oder kompakt (Einstellungen → Darstellung)
    const compact = state.settings.mapHeader !== "full"; view.classList.toggle("compact-head", compact); // Standard: kompakt
    mapParts.openForm = !compact ? null : compactHead(h, { form, topic, mapTools, todayBox, resumeBox, open: allLessons().length === 0 });
    view.replaceChildren(...(compact ? [mapTools, msg, form, todayBox] : [form, todayBox, mapTools]), searchBox, arrangeBox, h("div", { class: "frame" }, empty, mapWrap, listBox), legend, h("div", { class: "controls" }, tidyBtn, tidyHint, allBtn), deleteBox, pathsBox, weekBox, laterBox, tipsBox, queueTitle, queueBar, queue);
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
      if (tooLong(body)) throw { code: "too_long", message: "Der Text ist zu gross (mehr als rund 300 Seiten). Teile ihn auf und lies die Teile einzeln ein." };
      const title = p.topic.value.trim() || (file ? file.name.replace(/\.pdf$/i, "") : "") || (body ? body.trim().split(/\n/)[0].slice(0, 60) : "");
      if (route.route === "queue") {
        const item = { type: route.queueType, topic: title || route.url, profile: profile(), length: lessonLength(), language: contentLanguage(), mode: clearMode() ? "clear" : "normal", ...(route.url ? { url: route.url } : {}) };
        const id = await store.enqueue(item, route.queueType === "pdf" ? body : undefined);
        state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
        refreshQueue();
        say("In der Warteschlange."); say(`In der Warteschlange. ${await startQueue()}`); // gleich anstossen statt auf den nächsten Lauf zu warten
        p.url.value = ""; p.text.value = ""; p.topic.value = ""; p.pdf.value = "";
        return;
      }
      // Gibt es das Thema schon, zuerst fragen statt eine zweite Lektion zu erzeugen.
      const key = normalizeTitle(title), twin = !body && p.dupOk !== key ? allLessons().find((l) => normalizeTitle(l.title) === key || normalizeTitle(l.topic) === key) : null;
      if (twin) {
        p.msg.replaceChildren(h("span", { text: "Zu diesem Thema gibt es schon eine Lektion." }), " ",
          h("button", { type: "button", class: "primary", "data-act": "dup-open", text: "Vorhandene öffnen", onclick: () => { p.msg.replaceChildren(); p.topic.value = ""; openLesson(twin.id, { play: true }); } }), " ",
          h("button", { type: "button", "data-act": "dup-create", text: "Trotzdem neu erzeugen", onclick: () => { p.dupOk = key; p.msg.replaceChildren(); createFromInput(); } }));
        p.msg.querySelector("button")?.focus?.();
        return;
      }
      p.dupOk = null;
      say("Die Tafel wird vorbereitet …");
      const { lesson, incomplete } = await generateQuick(sample, { topic: title, sourceText: body, profile: profile(), today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode(),
        onProgress: (p) => say(`Die Tafel wird vorbereitet … ${progressNote(p)}`) });
      const id = await keepLesson(lesson);
      say("");
      if (mapParts === p) {
        await openLesson(id, { play: true });
        if (incomplete && state.current) { const m = doc.getElementById("lesson-msg"); if (m) m.textContent = "Die Lektion ist unvollständig, ein Teil kam nicht an. Lösch sie und erstell sie nochmals, wenn dir Schritte fehlen."; }
      } else if (mapParts) refreshMap();
    } catch (e) { say(messageOf(e)); } finally { creating = false; }
  }

  return { show: showMap, refresh: refreshMap, refreshQueue, active: () => !!mapParts, clear: () => { mapParts = null; } };
}

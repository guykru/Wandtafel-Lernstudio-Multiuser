// Ansicht «Wandtafel» mit Erzeugen neuer Lektionen. Bekommt von der App alles, was sie braucht, als ein Paket (ctx).
import { profileInvite } from "./profile-quiz-view.js";
import { renderMoments } from "./moments-view.js"; import { cardColumns } from "./card-columns.js";
import { posterPart } from "./poster-view.js"; import { calendarDays } from "./days.js";
import { generateTips, cleanLength } from "./generate.js";
import { effectiveStatus, queueLabel } from "./queue.js";
import { isResearched, isVerifiedDoc } from "./schema.js";
import { stepLabel, mainCount } from "./branch-view.js";
import { layoutMap, renderMap, tidyPositions, MAP } from "./map.js";
import { keepVisible } from "./scene.js";
import { dueSummary } from "./review.js";
import { buildPaths } from "./paths.js";
import { weekSummary, renderWeek } from "./week.js";
import { renderPaths } from "./paths-view.js";
import { searchContent, renderSearch, findAt } from "./search.js";
import { attachSuggest } from "./suggest.js";
import { findLessons } from "./quick-open.js";
import { renderDue } from "./due-box.js"; import { fadeMap } from "./fade.js"; import { learnBoxes } from "./learn-boxes.js"; import { markDue } from "./topbar.js";
import { runText } from "./queue-run.js";
import { drainMessage } from "./queue-drain.js";
import { buildList, buildTopicList, LIST_SORTS } from "./listview.js";
import { createBulkDelete } from "./bulk-delete.js"; import { createDeleteHere } from "./map-delete.js";
import { sourceChips } from "./source-chips.js";
import { compactHead, newTopicRow } from "./compact-head.js";
import { saveBackup, backupSentences } from "./backup.js";
import { createMapTips } from "./map-tips.js";
import { createMapCreate } from "./map-create.js";
import { routePart, routePaths } from "./route.js";
import { mapMoreMenu, zoomGroupOf, viewButtons, toolGroup } from "./map-toolbar.js";
import { roundButton, showRound } from "./round.js"; import { createGoalStrip } from "./goal-view.js";

// Liefert { show, refresh, refreshQueue, active, clear }. Der Zustand der Karte (Zoom, offene Teile) lebt hier.
const SEARCH_MS = 150; // Inhaltssuche beim Tippen: so lange nach dem letzten Zeichen warten
export function createMapView(ctx) {
  const { signature, drain, deleteLesson, downloads, fetchBlob, removeLesson, QUEUE_TASK, SVG_NS, messageOf, allLessons, assets, canSendImages, clearMode, contentLanguage, doc, h, keepSetting, learnMode, lessonLength, loadLesson, mcp, now, openLesson, profile, queueTaskId, recall, remember, safe, sample, settingsLoaded, showCards, state, stopCurrent, store, today, view, win, cardsOf, aid, reviewAll, queueRun, nextRunText } = ctx;
  const listClosed = new Set(); // zugeklappte Themen der Liste nach Thema: bleiben, solange das Fenster offen ist (auch nach dem Öffnen einer Lektion)
  let arranging = false; // «Tafel aufräumen» speichert gerade (auch über ein Neuzeichnen der Ansicht hinweg)
  let mapZoom = null; // null = ganze Karte (Standard, auch nach dem Aufräumen); Zahl = von Hand gezoomt (1 = Grundgrösse der Punkte), bleibt beim Wechsel der Ansicht erhalten
  let mapParts = null, cols = null; // cols: Masonry der Karten unter der Tafel; ihr ResizeObserver wird beim nächsten Aufbau und beim Verlassen abgemeldet (neunte Prüfung, E10)
  const deleteHere = createDeleteHere(ctx, () => mapParts); // Direkt löschen (Karte oder Liste), Fokus zum Nachbarn: map-delete.js
  let keptSvg = null; // Zeichenfläche der Tafel über Ansichtswechsel hinweg: renderMap baut die Punkte nur bei geänderten Daten neu (Prüfung 12, C-14)
  let drawn = 0; // jedes Neuzeichnen bekommt eine Nummer: ein älteres, das später fertig wird, zeichnet nicht über ein neueres
  async function refreshMap() {
    if (!mapParts) return;
    const mine = ++drawn;
    const [edges, positions, progress, extras] = await Promise.all([safe(() => store.listEdges(), []), safe(() => store.listPositions(), {}), safe(() => store.listProgress(), {}), safe(() => store.listExtras(), null)]);
    if (!mapParts || mine !== drawn) return;
    state.progress = progress; state.edges = edges; // vor dem Poster: es zeichnet mit den neuen Verbindungen (Prüfung 7)
    const lessons = allLessons(); mapParts.posterRefresh?.(); // erst jetzt: der Stand nach dem Warten (gelöscht, zurückgeholt, neu); das offene Poster zieht mit
    if (extras && store.ready) state.extras = extras;
    mapParts.empty.hidden = lessons.length > 0;
    mapParts.svg.style.display = lessons.length ? "" : "none";
    if (!lessons.length) mapParts.tidy = false;
    mapParts.tidyBtn.hidden = lessons.length === 0;
    mapParts.mapTools.hidden = lessons.length === 0; if (!lessons.length) mapParts.openForm?.(true); // ohne Lektionen: die Eingabe ist offen, auch im kompakten Kopf
    const done = lessons.filter((l) => isResearched(l) || isVerifiedDoc(l)).length;
    mapParts.legend.hidden = lessons.length === 0;
    mapParts.legendDone.textContent = `Recherchiert (${done})`;
    mapParts.legendQuick.textContent = `Schnellversion (${lessons.length - done})`;
    const own = lessons.filter((l) => l.sourceType === "document").length;
    mapParts.legendOwn.hidden = own === 0; mapParts.legendOwn.textContent = `Eigene Unterlage (${own})`;
    mapParts.tidyBtn.textContent = mapParts.tidy ? "Fertig" : "Lektionen löschen";
    mapParts.tidyBtn.setAttribute("aria-pressed", mapParts.tidy ? "true" : "false");
    mapParts.tidyHint.hidden = !mapParts.tidy; mapParts.allBtn.hidden = !mapParts.tidy;
    mapParts.svg.classList.toggle("tidy", mapParts.tidy);
    mapParts.bulk.keep(new Set(lessons.map((l) => l.id)));
    const parts = mapParts;
    const held = mapParts.svg.contains(doc.activeElement) ? doc.activeElement.getAttribute("data-id") : null; // Fokus auf einer Lektion: nach dem Neuzeichnen wieder dorthin
    const layout = layoutMap(lessons, edges, positions, progress);
    parts.mapW = layout.w;
    renderMap(mapParts.svg, layout, {
      fade: aid("aidChalk") ? fadeMap(lessons.map((l) => ({ ...l, cards: cardsOf(l) })), progress, now()) : null, // «Verblassende Kreide» (nur Modus «Lernen»)
      salt: doc.documentElement.lang, // andere Sprache: neu bauen (die Übersetzung erfasst so alle Punkte)
      onDelete: parts.tidy ? null : deleteHere, // ohne Löschmodus: direkt löschen, mit «Rückgängig»
      onOpen: (id) => {
        if (!parts.tidy) { openLesson(id, { play: true }); return; }
        parts.bulk.toggle(id); // im Löschmodus: markieren; gelöscht wird unten, nach einer Rückfrage für alle
      },
      onMove: (id, pos) => {
        // Am Rand abgelegt: die Karte wächst, sobald die Position gespeichert ist.
        const grow = pos.x > layout.w - MAP.nodeW - 60 || pos.y > layout.h - MAP.nodeH - 60;
        store.savePosition(id, pos).then(() => { if (grow && mapParts === parts) return refreshMap(); }).catch(() => {}); // den Fokus hält refreshMap selbst
      },
    });
    if (held) [...mapParts.svg.querySelectorAll(".node")].find((n) => n.getAttribute("data-id") === held)?.focus?.({ preventScroll: true });
    parts.applyZoom(); parts.applySearch(); parts.suggest.refresh(); parts.bulk.mark(parts.svg, parts.tidy); parts.route?.mark();
    // Schmale Fenster (Prüfung 12; nach dem Zoom gemessen): beim ersten Zeichnen die zuletzt besuchte Lektion in die Mitte, sonst die erste; die Tafel ist dort breiter als ihr Rahmen.
    if (!parts.centered && lessons.length) { parts.centered = true; const last = [...lessons].sort((a, b) => String(progress?.[b.id]?.lastVisit ?? "").localeCompare(String(progress?.[a.id]?.lastVisit ?? "")))[0];
      const nodes = [...parts.svg.querySelectorAll(".node")]; keepVisible(parts.svg, nodes.find((n) => n.getAttribute("data-id") === last?.id) ?? nodes[0]); }
    parts.refreshExtras();
    refreshQueue();
    refreshTips();
  }

  // Tipps: aus den Lektionen (neueste zuerst) und aus der letzten Abfrage, ohne vorhandene Themen.
  const { refreshTips } = createMapTips(ctx, () => mapParts);
  const drainText = (st) => drainMessage(st, nextRunText()); // Text zum Stand von «Alles abarbeiten» (queue-drain.js)
  function refreshQueue() {
    if (!mapParts) return;
    // Stand von «Alles abarbeiten»: solange es läuft und 10 Minuten nach dem Ende; danach gilt er nicht mehr.
    const drainShown = drain?.last && (drain.active() || now().getTime() - drain.last.at < 10 * 60000) ? drain.last : null;
    if (drain && mapParts.runQueue) {
      const label = drain.active() ? "Abarbeiten anhalten" : "Jetzt abarbeiten";
      if (mapParts.runQueue.textContent !== label) mapParts.runQueue.textContent = label;
      if (drainShown) { const t = drainText(drainShown); if (mapParts.queueMsg.textContent !== t) mapParts.queueMsg.textContent = t; } // gleicher Text: Vorleser nicht erneut stören
      else if (drain.last) { drain.last = null; mapParts.queueMsg.textContent = ""; }
    }
    const items = state.queue.filter((q) => effectiveStatus(q, now()) !== "done")
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    const act = (label, name, fn) => h("button", { type: "button", "data-act": name, text: label, onclick: async () => {
      try { await fn(); state.queue = await store.listQueue(); refreshQueue(); } catch (e) { if (mapParts) mapParts.queueMsg.textContent = messageOf(e); } // Meldung bei der Warteschlange, nicht oben (Prüfung 7)
    } });
    // Der Tastaturfokus übersteht das Neuzeichnen (die Liste zeichnet bei jeder Änderung und jede Minute neu).
    const held = mapParts.queue.contains(doc.activeElement) ? [doc.activeElement.closest("li")?.dataset.q, doc.activeElement.getAttribute("data-act")] : null;
    const order = held ? [...mapParts.queue.children].map((li) => li.dataset.q) : [];
    mapParts.queue.replaceChildren(...items.map((q) => {
      const failed = effectiveStatus(q, now()) === "error";
      // Website-Auftrag: die Adresse steht immer dabei (ein Auftrag aus einer Sicherung nennt sonst nur sein Thema).
      const site = q.type === "url" && typeof q.url === "string" ? q.url.replace(/^https:\/\//, "").slice(0, 80) : "";
      const name = (q.type === "verify" ? allLessons().find((l) => l.id === q.lessonId)?.title : null) /* Prüfung einer Unterlage: der Auftrag trägt keinen Titel */ || (q.topic ? (site ? `${q.topic} (${site})` : q.topic) : q.url) || "Eintrag";
      // Der Fehlertext steht in einem eigenen Element: so übersetzt ihn das Wörterbuch (Prüfung 7)
      const label = failed ? [h("span", { text: `${name} – Fehler:` }), " ", h("span", { class: "queue-error", text: q.error ? String(q.error) : "unbekannt" }), " "] : [h("span", { text: `${name} – ${queueLabel(q, now(), state.settings?.taskAuto === true)} ` })];
      return h("li", { "data-q": String(q.id ?? "") }, q.type === "check" ? h("span", { text: "Probleme und Praxis prüfen: " }) : q.type === "verify" ? h("span", { text: "Unterlage prüfen: " }) : null, ...label,
        failed ? act("Nochmals versuchen", "queue-retry", () => store.retryQueue(q.id)) : null,
        failed ? act("Entfernen", "queue-remove", () => store.removeQueue(q.id)) : null);
    }));
    mapParts.queueTitle.hidden = items.length === 0;
    // Sofort starten lohnt sich nur, wenn etwas wartet.
    mapParts.queueBar.hidden = !items.some((q) => effectiveStatus(q, now()) === "open") && !drainShown; // beim Abarbeiten bleiben Knopf und Stand sichtbar
    const runBtn = mapParts.queueBar.querySelector('[data-act="run-queue"]'), gone = !items.some((q) => effectiveStatus(q, now()) === "open") && !drain?.active();
    const hadFocus = gone && !runBtn.hidden && doc.activeElement === runBtn;
    runBtn.hidden = gone;
    if (hadFocus) spareFocus(); // der Knopf verschwindet: der Fokus geht zur Meldung (Befund 8)
    // Stand der Fokus in der Liste und ist sein Knopf weg («Nochmals versuchen», «Entfernen»): derselbe Knopf im Eintrag oder im nächsten, sonst wie oben (Prüfung 5.12.2026 nachmittags)
    if (held && !mapParts.queue.contains(doc.activeElement)) {
      const lis = [...mapParts.queue.children], at = order.indexOf(held[0]);
      const li = lis.find((x) => x.dataset.q === held[0] && x.querySelector("button")) ?? lis.find((x) => order.indexOf(x.dataset.q) > at && x.querySelector("button")) ?? [...lis].reverse().find((x) => x.querySelector("button"));
      const to = li?.querySelector(`[data-act="${held[1]}"]`) ?? li?.querySelector("button");
      if (to) to.focus(); else spareFocus();
    }
  }
  // Wohin der Fokus geht, wenn ein Knopf der Warteschlange verschwindet: nur zu Sichtbarem (im kompakten Kopf ist das Themenfeld oft zu).
  function spareFocus() {
    const seen = (n) => n?.isConnected && !n.hidden && !n.closest("[hidden]");
    [mapParts.runQueue, mapParts.queueMsg, mapParts.queueTitle, mapParts.topic, mapParts.mapTools.querySelector('[data-act="new-lesson"]'), doc.getElementById("map-search")].find(seen)?.focus?.({ preventScroll: true });
  }

  let backToRound = false;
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
        ? "Die Bilder werden privat in der App gespeichert und zum Erklären an die KI gesendet. Ein einzelner Screenshot ohne Thema reicht: Die App baut daraus eine Lektion zu allem, was darauf zu sehen ist."
        : "Die Bilder werden privat in der App gespeichert. In diesem Fenster kann die App sie nicht an die KI senden, du beschriftest sie selbst." });
      images.addEventListener("change", () => {
        imageList.replaceChildren(...Array.from(images.files ?? []).map((f) => {
          const hold = h("input", { type: "checkbox", class: "img-hold" });
          if (!canSendImages) { hold.checked = true; hold.disabled = true; }
          return h("label", { class: "check" }, hold, `${f.name} – nicht an die KI senden`);
        }));
      });
      imageBox = h("div", { class: "newtopic" }, h("span", { text: "Screenshots (bis zu 8)" }), images, imageList, hint);
    }
    const sources = sourceChips(h, [["Bildern", "images", imageBox], ["Website", "url", url], ["Text", "text", text], ["PDF", "pdf", pdf]]), more = sources.node;
    const length = h("select", { id: "new-length", "aria-label": "Länge der Lektion" },
      h("option", { value: "normal", text: "Normal (5–8 Schritte)" }),
      h("option", { value: "auto", text: "Nach Thema (5–16 Schritte)" }),
      h("option", { value: "long", text: "Lang (10–16 Schritte)" }),
      h("option", { value: "story", text: "Als Geschichte (5–8 Schritte)" }));
    length.value = lessonLength();
    length.addEventListener("change", () => {
      keepSetting({ lessonLength: cleanLength(length.value) });
    });
    const form = h("form", { id: "new-form", class: "newtopic", onsubmit: (ev) => { ev.preventDefault(); createFromInput(); } },
      h("label", { for: "new-topic", class: "hand", text: "Was möchtest du entdecken?" }), h("div", { class: "row" }, topic, length, go), more, msg); // optisch steht der Knopf auf breiten Fenstern ganz links (CSS order; Wunsch vom 29.11.2026), die Tabulator-Reihenfolge bleibt Feld, Länge, Knopf
    const empty = h("div", { class: "empty" }, h("p", { class: "hand", text: "Starte mit deinem ersten Thema" }),
      h("p", { text: "Jede Lektion wird ein Punkt auf deiner Wandtafel. Von dort verzweigst du weiter." }));
    const svg = keptSvg ??= doc.createElementNS(SVG_NS, "svg"), ids = (list) => list.map((x) => x.getAttribute?.("data-id") ?? x.id).sort().join("\n");
    for (const n of svg.querySelectorAll(".node")) n.classList.remove("show-trash", "hit", "dim"); // Stand der letzten Ansicht gilt nicht (Prüfung PR 283)
    if (svg.firstChild && ids([...svg.querySelectorAll(".node")]) !== ids(allLessons())) svg.replaceChildren(); else if (svg.firstChild) win.scrollTo?.(0, 0);
    svg.setAttribute("class", "map"); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", "Wissenslandkarte");
    const queueTitle = h("h3", { class: "hand", text: "Warteschlange", tabindex: "-1" });
    const queue = h("ul", { class: "queue" });
    const queueMsg = h("span", { id: "queue-msg", class: "msg", role: "status", tabindex: "-1" }); // nimmt den Fokus, wenn «Jetzt abarbeiten» verschwindet (Befund 8)
    // Arbeitet die ganze Warteschlange ab, Lauf um Lauf (queue-drain.js); nochmals klicken hält an.
    const runQueue = h("button", { type: "button", "data-act": "run-queue", text: "Jetzt abarbeiten", onclick: async () => {
      // aria-disabled statt disabled: ein gesperrter Knopf verliert den Fokus (Prüfung 5.12.2026, Befund 8)
      if (runQueue.getAttribute("aria-disabled") === "true") return;
      if (drain?.active()) { drain.stop(); return; }
      if (!drain) { runQueue.setAttribute("aria-disabled", "true"); try { queueMsg.textContent = runText(await queueRun.fire(), nextRunText()); } finally { runQueue.setAttribute("aria-disabled", "false"); } return; }
      runQueue.setAttribute("aria-disabled", "true"); queueMsg.textContent = "Der Lauf wird gestartet …";
      try { await drain.start(); } finally { runQueue.setAttribute("aria-disabled", "false"); }
    } });
    const queueBar = h("div", { class: "controls" }, runQueue, queueMsg);
    const tidyBtn = h("button", { type: "button", "data-act": "tidy", text: "Lektionen löschen", "aria-pressed": "false" });
    const tidyHint = h("span", { class: "meta", text: "Klick auf Lektionen, um sie zu markieren. Gelöscht wird erst nach einer Rückfrage." });
    tidyHint.hidden = true; tidyBtn.hidden = true;
    const deleteBox = h("div", { id: "map-delete-box" });
    const bulk = createBulkDelete({ h, box: deleteBox, titleOf: (id) => allLessons().find((l) => l.id === id)?.title ?? "Lektion", remove: removeLesson, say: (t) => { if (Array.isArray(t)) msg.replaceChildren(...t.filter(Boolean).flatMap((x, i) => [...(i ? [" "] : []), h("span", { text: x })])); else msg.textContent = t; }, after: () => { if (mapParts) refreshMap(); if (!allLessons().length) { mapParts?.openForm?.(true); topic.focus?.(); } }, messageOf, returnFocus: tidyBtn, onBusy: (on) => { state.deleting = on; },
      begin: () => { state.bulkRun = true; store.pauseWatch(); return store.deleteContext(); }, end: () => { state.bulkRun = false; store.resumeWatch(); }, // ein Abgleich am Schluss statt nach jeder Lektion; Kanten und Warteschlange einmal gelesen (Prüfung 5, L2)
      backup: downloads && store.ready ? async (ids) => { const r = await saveBackup({ store, downloads, fetchBlob, today }); keepSetting({ lastBackup: now().toISOString() }); return backupSentences(r, ids); } : null,
      onChange: () => { if (mapParts) { bulk.mark(svg, mapParts.tidy); for (const c of listBox.querySelectorAll('input[data-act="pick"]')) c.checked = bulk.has(c.getAttribute("data-id").slice(5)); } } }); // die Markierung auf der Karte folgt jeder Änderung, auch aus der Liste
    const allBtn = bulk.allButton(() => allLessons().map((l) => l.id)); allBtn.hidden = true;
    // Suche, Zoom und Aufräumen für volle Karten
    const search = h("input", { id: "map-search", type: "search", placeholder: "Lektion oder Inhalt suchen", "aria-label": "Lektionen und ihren Inhalt durchsuchen" });
    const searchMsg = h("span", { id: "map-search-msg", class: "meta", role: "status" });
    const searchBox = h("div", { id: "search-box" });
    let inside = [], insideKey = "[]";
    const openHit = (id, step) => openLesson(id, { play: false, startAt: step ?? undefined });
    // Ein Treffer in einem zugeklappten Thema der Liste: für die Suche aufklappen, der eigene Stand (listClosed) bleibt (Prüfung 8, E-2)
    const foldOf = (ul) => ul.parentElement?.querySelector(':scope > .topic-row > [data-act="topic-toggle"]');
    const unfold = (ul, on) => {
      const t = foldOf(ul); ul.hidden = !on; if (on) ul.setAttribute("data-found", ""); else ul.removeAttribute("data-found");
      if (t) { t.setAttribute("aria-expanded", on ? "true" : "false"); t.setAttribute("aria-label", `${t.getAttribute("data-what") ?? "Unterthemen"} ${on ? "verbergen" : "zeigen"}`); /* aus dem deutschen Grundtext, die Übersetzung folgt (Nachprüfung 8) */ t.textContent = on ? "▾" : "▸"; }
    };
    let typed = null; // Inhaltssuche beim Tippen: wartet SEARCH_MS nach dem letzten Zeichen (Prüfung 12, C-14); Titel und Enter sofort
    const applySearch = (scroll, later = false) => { // scroll === true nur bei Enter: beim Tippen springt die Seite nicht
      const q = search.value.trim().toLowerCase();
      // Liste und Tafel werden immer beide markiert: nach «Als Tafel»/«Als Liste» stimmt die Ansicht mit dem Suchfeld überein (Prüfung 8, E-1).
      // Liste: die Zeilen der Lektionen (Titelknopf mit data-id; Wunsch Guy, 7.12.2026). Verweis-Zeilen werden wie alle gedämpft oder
      // hervorgehoben, zählen aber nicht und sind kein Ziel von Enter (E-5).
      const found = [];
      for (const ul of listBox.querySelectorAll("ul[data-found]")) unfold(ul, false);
      for (const b of listBox.querySelectorAll("button.linklike[data-id]")) {
        const r = b.closest(".topic-row, tr") ?? b, hit = !!q && findAt(b.textContent ?? "", q) >= 0;
        r.classList.toggle("hit", hit); r.classList.toggle("dim", !!q && !hit);
        if (!hit) continue;
        if (listOn && !b.closest(".topic-ref")) found.push(b);
        for (let ul = b.closest("ul[hidden]"); ul && listBox.contains(ul); ul = ul.parentElement?.closest("ul[hidden]")) unfold(ul, true);
      }
      for (const g of svg.querySelectorAll(".node")) {
        const hit = !!q && findAt(g.querySelector("title")?.textContent ?? "", q) >= 0; // Wortanfang, wie in den Vorschlägen
        g.classList.toggle("hit", hit); g.classList.toggle("dim", !!q && !hit);
        if (hit && !listOn) found.push(g);
      }
      const hitCount = found.length, first = found[0] ?? null;
      // Suche im Inhalt: Schritte, Befehle, Begriffe, Karten, Praxis, Notizen. Nur neu aufbauen, wenn sich die Treffer ändern.
      clearTimeout(typed); typed = null; const again = () => { if (mapParts?.applySearch === applySearch) applySearch(); }; // nur in der offenen Ansicht
      if (later && q) { searchMsg.textContent = hitCount ? `${hitCount} Treffer` : ""; typed = setTimeout(again, SEARCH_MS); return found; }
      inside = searchContent(allLessons(), state.extras, q);
      const key = JSON.stringify(inside);
      if (key !== insideKey) {
        insideKey = key; const wasOpen = !!searchBox.querySelector(".search-more")?.open;
        // Der Abgleich ändert die Treffer, während der Fokus auf einem steht: derselbe Treffer (Lektion, Art, Stelle), sonst die Überschrift, sonst das Suchfeld (Prüfung 8, E-3)
        const at = searchBox.contains(doc.activeElement) ? doc.activeElement : null, kind = at?.classList.contains("search-hit") ? ".search-hit" : at?.classList.contains("chip") ? ".chip" : "summary";
        const same = (root) => [...root.querySelectorAll(kind)].filter((n) => n.getAttribute("data-id") === at.getAttribute("data-id"));
        const nth = at ? same(searchBox).indexOf(at) : -1;
        searchBox.replaceChildren(renderSearch(doc, inside, openHit));
        const d = searchBox.querySelector(".search-more"); if (d && wasOpen) d.open = true; /* aufgeklappt bleibt beim Weitertippen aufgeklappt */
        if (at) { const peers = same(searchBox); (peers[nth] ?? peers.at(-1) ?? searchBox.querySelector("summary") ?? search).focus({ preventScroll: true }); }
      }
      const n = inside.reduce((k, r) => k + r.hits.length, 0);
      searchMsg.textContent = q ? (hitCount ? `${hitCount} Treffer` : n ? (n === 1 ? "1 Treffer im Inhalt" : `${n} Treffer im Inhalt`) : "Kein Treffer") : "";
      if (scroll === true && first?.scrollIntoView) first.scrollIntoView({ block: "nearest", inline: "nearest" });
      return found;
    };
    // Vorschläge zuerst anmelden: ihre Tasten (Pfeile, Enter, Escape) gehen der Suche vor (kompakt: mit «Neue Lektion zu …»).
    const suggest = attachSuggest({ h, input: search, find: (q) => findLessons(allLessons(), state.extras, q), open: openHit,
      newRow: newTopicRow({ view, win, search, parts: () => mapParts, applySearch, images: !!assets }) });
    const searchWrap = h("span", { class: "search-wrap" }, search, suggest.node); search.addEventListener("input", () => applySearch(false, true));
    search.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter") return;
      ev.preventDefault();
      const found = applySearch(true);
      if (found.length === 1) openLesson(found[0].getAttribute("data-id"), { play: true });
      else if (!found.length && inside.length) openHit(inside[0].id, inside[0].hits[0].step); // nur im Inhalt gefunden: der erste Treffer
    });
    const fitZoom = () => MAP.w / (mapParts?.mapW ?? MAP.w);
    const applyZoom = () => { const z = mapZoom ?? fitZoom(); svg.style.width = `${Math.round(((mapParts?.mapW ?? MAP.w) / MAP.w) * 100 * z)}%`; svg.style.setProperty("--zoom", String(Math.round(z * ((mapParts?.mapW ?? MAP.w) / MAP.w) * 1000) / 1000)); zoomPct.textContent = `${Math.round((z / fitZoom()) * 100)} %`; }; // --zoom: die Mindestbreite auf schmalen Fenstern zoomt mit
    const zoomBy = (f) => { mapZoom = Math.max(Math.min(0.3, fitZoom() * 0.5), Math.min(3, (mapZoom ?? fitZoom()) * f)); /* sehr breite Karte: die Untergrenze liegt unter «ganze Karte» */ applyZoom(); };
    const zoomFit = () => { mapZoom = null; applyZoom(); };
    const arrangeBox = h("div", { id: "map-arrange-box" });
    const arrangeBtn = h("button", { type: "button", "data-act": "arrange", text: "Tafel aufräumen", onclick: () => {
      if (arranging) return; // läuft schon: kein zweiter, paralleler Lauf (Prüfung 7)
      arrangeBox.replaceChildren(h("div", { class: "note" }, h("p", { text: "Alle Punkte neu anordnen? Deine eigene Anordnung geht dabei verloren." }),
        h("div", { class: "controls" },
          h("button", { type: "button", class: "primary", "data-act": "arrange-confirm", text: "Neu anordnen", onclick: async () => {
            if (arranging) return;
            arranging = true; arrangeBtn.disabled = true;
            const had = arrangeBox.contains(doc.activeElement); // der Knopf verschwindet: Fokus auf die Meldung, danach auf «Tafel aufräumen» (Prüfung 14)
            arrangeBox.replaceChildren(h("p", { class: "msg", role: "status", tabindex: "-1", text: "Die Tafel wird aufgeräumt …" })); if (had) arrangeBox.firstChild.focus?.();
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
              mapZoom = null;
              if (mapParts) refreshMap();
            } catch (e) { msg.textContent = messageOf(e); } finally { arranging = false; for (const b of [arrangeBtn, ...doc.querySelectorAll('[data-act="arrange"]')]) b.disabled = false; if (arrangeBox.querySelector(".msg")) arrangeBox.replaceChildren(); const a = doc.activeElement; if (had && (!a || a === doc.body || !a.isConnected)) reachable(doc.querySelector('[data-act="arrange"]') ?? arrangeBtn).focus?.(); }
          } }),
          h("button", { type: "button", text: "Abbrechen", onclick: () => { arrangeBox.replaceChildren(); reachable(arrangeBtn).focus?.(); } }))));
    } });
    arrangeBtn.disabled = arranging; // die Ansicht wurde während des Aufräumens neu gezeichnet
    arrangeBtn.classList.add("icon-btn"); arrangeBtn.title = "Tafel aufräumen"; let reachable = (b) => b; // Symbolknopf (Werkzeugleiste, Guy 7.12.2026); reachable kommt mit dem Menü «…»
    const { node: zoomGroup, pct: zoomPct } = zoomGroupOf(h, { zoomBy, zoomFit });
    const mapTools = h("div", { class: "controls maptools" }, searchWrap, searchMsg, h("span", { class: "grow" }));
    const mapWrap = h("div", { class: "mapwrap" }, svg);
    tidyBtn.addEventListener("click", () => { if (bulk.busy()) return; mapParts.posterClose?.(); /* löschen geht nur auf Tafel oder Liste (Prüfer 3) */ mapParts.tidy = !mapParts.tidy; bulk.clear(); refreshMap(); });
    const tipsList = h("div", { class: "tips" });
    const tipsMsg = h("span", { class: "msg", role: "status" });
    const moreTips = h("button", { type: "button", "data-act": "more-tips", class: "icon-refresh", text: "Neue Tipps" });
    moreTips.hidden = true;
    moreTips.addEventListener("click", async () => {
      if (moreTips.getAttribute("aria-disabled") === "true") return; // aria-disabled statt disabled: der Knopf behält den Fokus (Prüfung 5.12.2026 nachmittags)
      moreTips.setAttribute("aria-disabled", "true"); tipsMsg.textContent = "Tipps werden gesucht …";
      try {
        state.tips = await generateTips(sample, { titles: allLessons().map((l) => l.title), profile: profile(), language: contentLanguage(), clear: clearMode() });
        tipsMsg.textContent = state.tips.length ? "" : "Im Moment gibt es keine neuen Tipps.";
        store.saveTips(state.tips).catch(() => {});
        refreshTips();
      } catch (e) { tipsMsg.textContent = messageOf(e); } finally { moreTips.setAttribute("aria-disabled", "false"); }
    });
    // Legende: woran man recherchierte Lektionen erkennt
    const legendDone = h("span", { class: "legend-item researched" });
    const legendQuick = h("span", { class: "legend-item quick" }), legendOwn = h("span", { class: "legend-item own", hidden: true });
    const legend = h("div", { id: "map-legend", class: "legend" }, legendDone, legendQuick, legendOwn, h("span", { class: "legend-item finished", text: "fertig" }));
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
    // Klick auf ein so aufgeklapptes Thema: es klappt zu (listview.js schaltet den eigenen Stand um; vorher gilt es dort als offen)
    listBox.addEventListener("click", (ev) => { const t = ev.target?.closest?.('[data-act="topic-toggle"]'), ul = t?.closest("li")?.querySelector(":scope > ul[data-found]"); if (ul) { ul.removeAttribute("data-found"); listClosed.delete(t.closest("li").getAttribute("data-id")); } }, true);
    const listSel = h("select", { id: "list-sort", "aria-label": "Liste sortieren nach" }, ...LIST_SORTS.map(([id, label]) => h("option", { value: id, text: label })));
    listSel.value = listSort;
    listSel.addEventListener("change", () => { listSort = listSel.value; try { win.localStorage.setItem("wandtafel.listsort2", listSort); } catch { /* nur Komfort */ } refreshExtras(); });
    const showView = (list) => { mapParts?.posterClose?.(); if (listOn !== list) { listOn = list; arrangeBox.replaceChildren(); try { win.localStorage.setItem("wandtafel.mapview", listOn ? "list" : "map"); } catch { /* nur Komfort */ } } refreshExtras(); applySearch(); }; // Umschalter Tafel · Liste · Poster (Guy 7.12.2026); die Suche gilt in jeder Ansicht (Prüfung 8, E-1)
    const { mapBtn, listBtn, sync: syncViews } = viewButtons(h, showView);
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
    let allPaths = false;
    const weekBox = h("div", { id: "week-box" }), momentsBox = h("section", { id: "moments", "aria-label": "Meine Momente" }); let allMoments = false; // Ideen-Paket 2
    // Zeile «Heute»: fällige Karten und Sicherungs-Hinweis nebeneinander statt untereinander; Prüfungsziel: goal-view.js
    const invite = profileInvite({ ...ctx, h, settingsLoaded }, { onChange: (saved) => { refreshExtras(); if (saved) msg.textContent = "Gespeichert: Vorwissen und Interessen stehen jetzt in den Einstellungen."; } }); // Fragebogen «Was du schon kannst»
    const { plansBox, feelBox, draw: drawLearn } = learnBoxes(ctx, { h, refresh: () => refreshExtras() }), goalStrip = createGoalStrip({ ...ctx, h }, () => refreshExtras()), goalBox = goalStrip.box; const todayBox = h("div", { id: "today", class: "today" }, goalBox, invite.box, dueBox, plansBox, backupHint); todayBox.hidden = true;
    // Beim Neuzeichnen der Kästen bleibt der Tastaturfokus auf dem gleichen Knopf (erkannt an data-id oder data-act).
    const refreshExtras = () => {
      const at = doc.activeElement, home = at?.closest?.("#goal-box, #resume, #due, #plans, #errors-all, #paths, #week, #moments, #lesson-list, #backup-hint, #profile-invite");
      // Wiedererkennen über Attribute (nicht über einen zusammengesetzten Selektor: Kennungen können beliebige Zeichen enthalten).
      // Ohne data-id: gleiche data-act an gleicher Stelle unter ihresgleichen – nicht über den Text, der ist auf Englisch schon übersetzt,
      // der neu gezeichnete noch nicht (Nachprüfung 16).
      const act = at?.getAttribute?.("data-act") ?? null, id = at?.getAttribute?.("data-id") ?? null;
      const peers = (root) => [...(root?.querySelectorAll("button, a, summary") ?? [])].filter((el) => el.getAttribute("data-act") === act);
      const mark = home ? { id: home.id, nth: act !== null ? peers(home).indexOf(at) : -1 } : null;
      drawExtras();
      todayBox.hidden = [...todayBox.children].filter((c) => c.tagName !== "H3").every((c) => c.hidden);
      // Fokus erst jetzt: «Heute» ist sichtbar (im Browser wirkt focus() in einem verborgenen Bereich nicht, Nachprüfung 16)
      if (backToRound) { backToRound = false; (dueBox.querySelector('[data-act="round"]') ?? view).focus?.({ preventScroll: true }); return; }
      // Ein Knopf in einem eben verborgenen Bereich (z. B. «Später erinnern») behält im Browser keinen Fokus (Prüfung 5.12.2026)
      const shown = (n) => !!n && n.isConnected && !n.closest("[hidden]");
      if (!mark || (view.contains(doc.activeElement) && shown(doc.activeElement))) return;
      const box = doc.getElementById(mark.id);
      const to = id !== null ? [...(box?.querySelectorAll("button, a, summary") ?? [])].find((el) => el.getAttribute("data-id") === id) : act !== null ? peers(box)[mark.nth] : null;
      (shown(to) ? to : [...(box?.querySelectorAll("button, a[href], summary") ?? [])].find(shown) ?? [...todayBox.querySelectorAll("button, a[href]")].find(shown) ?? [...view.querySelectorAll("button, a[href], [tabindex='0']")].find(shown) ?? view)?.focus?.({ preventScroll: true });
    };
    const drawExtras = () => {
      const lessons = allLessons().map((l) => ({ ...l, cards: cardsOf(l) })); // mit eigenen Karten, ohne ausgeblendete
      const due = learnMode() ? dueSummary(lessons, state.progress, now()) : [];
      dueBox.hidden = !learnMode() || lessons.length === 0; markDue(doc.querySelector('.topbar a[href="#karten"]'), learnMode() ? due.reduce((n, d) => n + d.due, 0) : 0); // Zahl am Reiter (Handy)
      goalStrip.draw(lessons); drawLearn(lessons); if (!dueBox.hidden) renderDue(h, dueBox, due, { reviewLesson, reviewAll: aid("aidMixed") ? reviewAll : null });
      // Fünf-Minuten-Runde: Karten, eine Tafel und ein Fall gemischt (Modus «Lernen»)
      const start = (round) => { mapParts = null; view.classList.remove("compact-head");
        showRound({ ...ctx, h, view, store, now }, round, { onExit: () => { backToRound = true; showMap(); } }); };
      const data = { lessons, progress: state.progress, extras: state.extras, now: now(), signature, due };
      if (!dueBox.hidden && aid("aidRound")) roundButton(h, dueBox, data, start, refreshExtras);
      // Zurück aus der Runde: der Fokus kommt in refreshExtras wieder auf «5-Minuten-Runde» (Prüfung 16)
      // Lernpfade: die zuletzt benutzten zuerst, höchstens drei offen
      const used = (p) => p.lessons.map((l) => String(state.progress[l.id]?.lastVisit ?? "")).sort().pop() ?? "";
      const paths = [...buildPaths(lessons, state.edges, state.progress), ...routePaths(state.routes ?? [], lessons, state.progress)].map((p) => ({ p, at: used(p) })).sort((a, b) => b.at.localeCompare(a.at)).map((x) => ({ ...x.p, started: x.at !== "" }));
      pathsBox.hidden = paths.length === 0;
      renderPaths(h, pathsBox, paths, { open: (id) => openLesson(id, { play: true }), all: allPaths, onToggle: () => { allPaths = !allPaths; refreshExtras(); pathsBox.querySelector('[data-act="paths-all"]')?.focus({ preventScroll: true }); } });
      // Rückblick auf die letzten 7 Tage
      weekBox.replaceChildren(...(lessons.length ? [renderWeek(doc, weekSummary(lessons, state.progress, paths, now(), state.extras), { learn: learnMode(), open: (id) => openLesson(id, { play: false }) })] : []));
      renderMoments({ ...ctx, h, doc }, momentsBox, { all: allMoments, onToggle: () => { allMoments = !allMoments; refreshExtras(); momentsBox.querySelector('[data-act="moments-all"]')?.focus({ preventScroll: true }); }, onChange: () => refreshExtras() });
      const r = resumeLesson();
      resumeBox.hidden = !r;
      if (r) {
        const rSteps = Array.isArray(r.steps) ? r.steps : []; // ein kaputtes Dokument darf die Wandtafel nicht stören
        const total = mainCount(r); // ohne Abzweigungen, wie im Inhalt (Prüfung 14)
        const firstOpen = rSteps.findIndex((_, i) => !(state.progress[r.id]?.seen ?? []).includes(i));
        resumeBox.replaceChildren(h("span", { class: "meta", text: "Zuletzt:" }), h("span", { class: "resume-title", translate: "no", text: r.title }),
          h("span", { class: "meta", text: firstOpen < 0 ? "Alle Schritte gesehen" : `Schritt ${stepLabel(r, firstOpen)} von ${total}` }),
          h("button", { type: "button", ...(dueBox.hidden || !dueBox.querySelector("button.primary") ? { class: "primary" } : {}), "data-act": "resume", text: "Weiterlernen", onclick: () => openLesson(r.id, { play: true }) })); // gefüllt nur, wenn es der erste offene Punkt ist
      }
      const posterOn = !!mapParts?.posterOn?.();
      syncViews(listOn, posterOn);
      mapParts?.mapTools.classList.toggle("list-on", listOn || posterOn);
      listSel.hidden = !listOn || posterOn; listSel.disabled = !!mapParts?.tidy; // im Löschmodus gilt immer die Liste nach Thema
      listBox.hidden = !listOn || posterOn || lessons.length === 0;
      mapWrap.hidden = listOn || posterOn; // das Poster ist die dritte Ansicht: Tafel und Liste weichen ihm
      zoomGroup.hidden = listOn || posterOn; // die Suche bleibt auch in der Liste (Wunsch Guy, 7.12.2026); der Zoom behält unsichtbar seinen Platz
      arrangeBtn.hidden = listOn || posterOn || !store.ready; arrangeBtn.classList.toggle("keep-space", !!store.ready); // ohne Speicher lässt sich keine Anordnung behalten
      tidyBtn.hidden = lessons.length === 0;
      mapParts?.moreSync?.(); // «…» nur, wenn darin etwas steht (Prüfer 6)
      const openIt = (id) => openLesson(id, { play: true });
      // Im Löschmodus immer die Liste nach Thema, mit einem Kästchen pro Zeile.
      if (listOn && (listSort === "topic" || mapParts?.tidy)) listBox.replaceChildren(buildTopicList(doc, { lessons, edges: state.edges, progress: state.progress, closed: listClosed, pick: mapParts?.tidy ? bulk : null, onDelete: mapParts?.tidy ? null : deleteHere,
        onOpen: mapParts?.tidy ? (id) => { bulk.toggle(id); refreshExtras(); } : openIt, // im Löschmodus markiert auch der Titel, wie auf der Karte
        due: learnMode() ? new Map(due.map((x) => [x.id, x.due])) : null, fade: aid("aidChalk") ? fadeMap(lessons, state.progress, now()) : null, onRefresh: reviewLesson }));
      else if (listOn) listBox.replaceChildren(buildList(doc, { lessons, progress: state.progress, sort: listSort, onOpen: openIt, onDelete: deleteHere }));
      else listBox.replaceChildren();
      if (listOn && search.value.trim()) applySearch(); // neu gezeichnete Liste: Treffer wieder markieren
      // Sicherung
      const ref = [state.settings.lastBackup, state.settings.backupSnooze].map((v) => Date.parse(v || "")).filter(Number.isFinite);
      const last = Date.parse(state.settings.lastBackup || "");
      const backupDue = store.ready && settingsLoaded && lessons.length >= 3 && (!ref.length || now().getTime() - Math.max(...ref) > BACKUP_DAYS * DAY);
      backupHint.hidden = !backupDue; invite.refresh();
      if (backupDue) backupText.textContent = Number.isFinite(last)
        ? `Deine letzte Sicherung ist ${calendarDays(last, now())} Tage her. Die Lektionen liegen sonst nur in dieser App.`
        : "Du hast noch keine Sicherung gemacht. Die Lektionen liegen sonst nur in dieser App.";
    };
    const laterList = h("div", {});
    const laterBox = h("section", { id: "later", "aria-label": "Merkliste" }, h("h3", { class: "hand", text: "Für später gemerkt" }), laterList, h("p", { class: "meta later-hint", text: "Ein Klick erstellt die Lektion; × nimmt sie von der Liste." }));
    const tipsBox = h("section", { id: "tips", "aria-label": "Tipps zum Weiterlernen" },
      h("div", { class: "box-head" }, h("h3", { class: "hand", text: "Das könntest du als Nächstes lernen" }), tipsMsg, moreTips), tipsList);
    mapParts = { legendOwn, svg, empty, queue, queueTitle, msg, go, topic, url, text, pdf, tidy: false, tidyBtn, tidyHint, allBtn, deleteBox, bulk, tipsBox, tipsList, moreTips, tipsMsg, images, imageList, mapTools, applySearch, applyZoom, refreshExtras, suggest, mapW: MAP.w, queueBar, runQueue, queueMsg, laterBox, laterList, legend, legendDone, legendQuick };
    createFromInput.restore?.(mapParts); // Erzeugen läuft noch oder ist inzwischen gescheitert (Prüfung 5.12. Nachmittag, Mittel 7)
    const route = routePart(ctx, { parts: () => mapParts }); mapParts.route = route; // Roter Faden
    const poster = posterPart(ctx, { create: (t) => { mapParts?.openForm?.(true); mapParts.topic.value = t; mapParts.topic.focus(); }, onToggle: () => { if (mapParts?.posterOn?.()) { arrangeBox.replaceChildren(); /* die Rückfrage «Tafel aufräumen» gehört zur Tafel (neunte Prüfung, E5) */ if (mapParts.tidy && !bulk.busy()) { mapParts.tidy = false; bulk.clear(); refreshMap(); } /* Löschen geht nur auf Tafel oder Liste (E6) */ } refreshExtras(); } }); mapParts.posterRefresh = poster.refresh; // Wissensposter (Ideen-Paket 4)
    mapParts.posterOn = poster.isOpen; mapParts.posterClose = poster.closeQuiet;
    route.button.classList.add("icon-btn"); route.button.title = "Weg zeigen";
    const moreMenu = mapMoreMenu(h, win, [{ button: arrangeBtn, box: arrangeBox }, { button: route.button, box: route.box }]); reachable = moreMenu.reachable; mapParts.focusFallback = moreMenu.reachable; mapParts.moreSync = moreMenu.sync; // Menü «…» auf schmalen Fenstern
    mapTools.appendChild(toolGroup(h, { views: [mapBtn, listBtn, poster.button], zoom: zoomGroup, listSel, more: moreMenu.node }));
    // Kopfbereich: ausführlich (Eingabe immer sichtbar) oder kompakt (Einstellungen → Darstellung)
    const compact = state.settings.mapHeader !== "full"; view.classList.toggle("compact-head", compact); // Standard: kompakt
    mapParts.openForm = !compact ? null : compactHead(h, { form, topic, mapTools, todayBox, resumeBox, back: search, open: allLessons().length === 0 });
    const cards = h("div", { class: "map-cards" }, pathsBox, weekBox, feelBox, momentsBox, laterBox, tipsBox); cols?.stop(); cols = cardColumns(cards, win); view.replaceChildren(...(compact ? [mapTools, msg, todayBox] : [form, todayBox, mapTools]), searchBox, arrangeBox, route.box, poster.box, h("div", { class: "frame" }, empty, mapWrap, listBox), h("div", { class: "map-under" }, legend, h("div", { class: "controls tidy-row" }, tidyBtn, tidyHint, allBtn)), deleteBox, cards, queueTitle, queueBar, queue);
    refreshMap(); route.restore(); route.load();
  }

  const createFromInput = createMapCreate(ctx, { parts: () => mapParts, refreshMap, refreshQueue });

  return { show: showMap, refresh: refreshMap, refreshQueue, active: () => !!mapParts, clear: () => { mapParts = null; cols?.stop(); cols = null; view.classList.remove("compact-head"); } };
}

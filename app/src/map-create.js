// Neue Lektion aus der Eingabe der Wandtafel: Thema, Bilder, Website, Text oder PDF. Entscheidet zwischen sofort erzeugen und Warteschlange.
// parts(): die Teile der gerade gezeigten Wandtafel (oder null).
import { normalizeTitle, imageAssetIds } from "./schema.js";
import { kidsMode } from "./pico.js";
import { generateQuick, generateFromImages, progressNote } from "./generate.js";
import { deleteImages } from "./images.js";
import { classifyInput, extractPdfText, tooLong } from "./sources.js";

const NO_TASK = "Kein Recherche-Task eingetragen: Es entsteht die Schnellversion.";
const NO_START = "Der Recherche-Task lässt sich in diesem Fenster nicht starten: Es entsteht die Schnellversion.";
export function createMapCreate(ctx, { parts, refreshMap, refreshQueue }) {
  const { live, messageOf, allLessons, assets, canSendImages, clearMode, contentLanguage, doc, h, keepLesson, lessonLength, now, openLesson, profile, sample, state, store, storeImages, today, startQueue, queueTaskId, mcp, taskTrusted } = ctx;
  let creating = null; // die laufende Erstellung (ein eigenes Objekt je Aufruf): nur sie gibt das Formular wieder frei
  let carry = { topic: "", text: "", error: false }; // Thema und letzte Meldung: für eine neu gezeichnete Wandtafel
  const spans = (list) => list.filter(Boolean).flatMap((t, i) => [...(i ? [" "] : []), h("span", { text: t })]); // je Satz ein Element
  // Gibt es das Thema schon, zuerst fragen statt eine zweite Lektion zu erzeugen.
  function askTwin(p, twin, key) {
    p.msg.replaceChildren(h("span", { text: "Zu diesem Thema gibt es schon eine Lektion." }), " ",
      h("button", { type: "button", class: "primary", "data-act": "dup-open", text: "Vorhandene öffnen", onclick: () => { p.msg.replaceChildren(); p.topic.value = ""; openLesson(twin.id, { play: true }); } }), " ",
      h("button", { type: "button", "data-act": "dup-create", text: "Trotzdem neu erzeugen", onclick: () => { p.dupOk = key; p.msg.replaceChildren(); createFromInput(); } }));
    p.msg.querySelector("button")?.focus?.();
  }
  // «Gründlich»: das Thema wartet schon als Recherche-Auftrag (die Lektion gibt es erst in einigen Minuten). Auch dann zuerst fragen (siebte Prüfung).
  const waiting = (key) => state.queue.find((q) => q.type === "research" && !q.lessonId && ["open", "working"].includes(q.status ?? "open") && normalizeTitle(q.topic) === key);
  function askQueued(p, key) {
    p.msg.replaceChildren(h("span", { text: "Zu diesem Thema läuft schon eine Recherche. Die Lektion erscheint von selbst." }), " ",
      h("button", { type: "button", "data-act": "dup-create", text: "Trotzdem nochmals recherchieren", onclick: () => { p.dupOk = key; p.msg.replaceChildren(); createFromInput(); } }));
    p.msg.querySelector("button")?.focus?.();
  }
  async function createFromInput() {
    const p = parts();
    if (!p) return;
    if (creating) { p.msg.textContent = "Eine Lektion entsteht gerade. Einen Moment noch."; return; }
    // t: ein Satz oder eine Liste von Sätzen (dann je Satz ein Element, damit die englische Oberfläche jeden übersetzt)
    // Die Meldung geht an die gerade gezeigte Wandtafel; ist keine zu sehen, zeigt die nächste sie (Prüfung 5.12. Nachmittag, Mittel 7)
    const say = (t) => { mine.text = t; const q = parts() ?? p; if (Array.isArray(t)) q.msg.replaceChildren(...spans(t)); else q.msg.textContent = t; };
    const me = {}; let failed = false;
    creating = me; const mine = carry = { topic: p.topic.value, text: "", error: false }; // mine: Stand dieses Aufrufs; ein späterer Aufruf ersetzt carry (Prüfung 5.12. Abend)
    try {
      const picked = Array.from(p.images?.files ?? []);
      if (picked.length && p.url.value.trim()) throw { code: "bad_files", message: "Bilder und eine Website-Adresse lassen sich nicht kombinieren. Leere eines der beiden Felder." };
      if (picked.length && (p.text.value.trim() || p.pdf.files?.length)) throw { code: "mixed_sources", message: "Nimm eine Quelle auf einmal: Bilder, Website, Text oder PDF. Leere die anderen Felder." };
      if (picked.length) {
        if (picked.length > 1 && !p.topic.value.trim()) throw { code: "need_topic", message: "Gib bei mehreren Bildern ein Thema an." };
        // Zurückhalten wird pro Datei-Objekt gemerkt; fehlt der Eintrag, wird nicht gesendet.
        const boxes = [...p.imageList.querySelectorAll(".img-hold")];
        const held = new Map(picked.map((f, i) => [f, boxes[i] ? boxes[i].checked : true]));
        const { images: stored, problems } = await storeImages(picked, say);
        const ids = stored.map((im) => im.assetId);
        let id, incomplete = false;
        try {
          say("Die Bilder werden angeschaut und die Tafel vorbereitet …");
          const result = await generateFromImages(sample, { topic: p.topic.value, profile: profile(), today: today(), language: contentLanguage(), clear: clearMode(),
            images: stored.map((im) => ({ assetId: im.assetId, blob: im.blob, send: canSendImages && held.get(im.file) === false })) });
          id = await keepLesson(result.lesson); incomplete = !!result.incomplete;
          // Bilder, die es nicht in die Lektion geschafft haben, bleiben nicht liegen.
          const kept = new Set(imageAssetIds(result.lesson));
          await deleteImages(assets, ids.filter((x) => !kept.has(x)));
        } catch (e) { await deleteImages(assets, ids); throw e; }
        p.images.value = ""; p.imageList.replaceChildren(); p.topic.value = ""; if (parts() !== p) say("");
        if (parts() === p) {
          await openLesson(id, { play: true });
          const note = [...problems, ...(incomplete ? ["Die Lektion ist unvollständig, ein Teil kam nicht an. Lösch sie und erstell sie nochmals, wenn dir Schritte fehlen."] : [])]; // abgeschnittene Antwort (generateFromImages)
          if (note.length && state.current) { const m = doc.getElementById("lesson-msg"); if (m) m.replaceChildren(...spans(note)); }
        }
        else if (parts()) refreshMap();
        return;
      }
      const file = p.pdf.files?.[0];
      let pdfText;
      if (file && (p.url.value.trim() || p.text.value.trim())) throw { code: "mixed_sources", message: "Nimm eine Quelle auf einmal: Website, Text oder PDF. Leere die anderen Felder." };
      if (file) { say("Das PDF wird gelesen …"); pdfText = await extractPdfText(file); }
      const input = { topic: p.topic.value, text: p.text.value, url: p.url.value, pdfText };
      const route = classifyInput(input);
      const body = pdfText ?? (p.text.value.trim() ? p.text.value : undefined);
      if (tooLong(body)) throw { code: "too_long", message: "Der Text ist zu gross (mehr als rund 120 Seiten). Teile ihn auf und lies die Teile einzeln ein." };
      const title = p.topic.value.trim() || (file ? file.name.replace(/\.pdf$/i, "") : "") || (body ? body.trim().split(/\n/)[0].slice(0, 60) : "");
      // Einstellung «Neue Lektion zu einem Thema: Gründlich» (6.12.2026): ein reines Thema geht gleich als Recherche an den Task. Ohne Task entsteht die Schnellversion.
      const kids = kidsMode(state.settings); // Kinder: immer die Schnellversion, nie Recherche oder Websuche (zehnte Prüfung)
      if (kids && route.route === "queue") throw { code: "bad_url", message: "Im Modus «Kinder» entsteht eine Lektion aus einem Thema oder aus eigenem Text. Websites und grosse PDF gehen nur in den anderen Modi." };
      const thorough = !kids && route.route === "quick" && !body && state.settings.newLessons === "thorough";
      // Task eingetragen, aber hier nicht startbar (kein Connector oder ID auf diesem Gerät unbestätigt) und «Nur von Hand»: den Auftrag holte niemand ab.
      // Dann entsteht wie ohne Task die Schnellversion. Bei «Automatisch» bleibt der Auftrag für den nächsten geplanten Lauf.
      const noStart = thorough && !!queueTaskId() && (!mcp || taskTrusted?.() === false) && state.settings.taskAuto !== true;
      const noTask = thorough && (!queueTaskId() || noStart);
      const NOTE = noStart ? NO_START : NO_TASK;
      if (thorough && !noTask) {
        const key = normalizeTitle(title), twin = p.dupOk !== key ? allLessons().find((l) => normalizeTitle(l.title) === key || normalizeTitle(l.topic) === key) : null;
        if (twin) { askTwin(p, twin, key); return; }
        if (p.dupOk !== key && waiting(key)) { askQueued(p, key); return; }
        p.dupOk = null;
      }
      if (route.route === "queue" || (thorough && !noTask)) {
        const item = { type: route.queueType ?? "research" /* «Gründlich» */, first: true /* gezielter Start (4.12.2026) */, topic: title || String(route.url ?? "").split(/[?#]/)[0] /* ohne Abfrageteil und Fragment: dort kann ein geheimer Teil stehen, und das Thema darf in eine Suche gehen (Prüfung 9) */, profile: profile(), length: lessonLength(), language: contentLanguage(), mode: clearMode() ? "clear" : "normal", ...(route.url ? { url: route.url } : {}) };
        const id = await store.enqueue(item, route.queueType === "pdf" ? body : undefined);
        state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
        refreshQueue();
        // Felder leeren und das Formular freigeben, bevor auf den Start des Tasks gewartet wird: der kann dauern,
        // und was inzwischen eingetippt oder erstellt wird, soll weder gelöscht noch als «entsteht gerade» abgewiesen werden.
        p.url.value = ""; p.text.value = ""; p.topic.value = ""; p.pdf.value = "";
        say("In der Warteschlange.");
        const shown = p.msg.firstChild;
        if (creating === me) creating = null;
        const started = await startQueue(); // gleich anstossen statt auf den nächsten Lauf zu warten
        if (parts() === p && p.msg.firstChild === shown) say(["In der Warteschlange.", started]); // nur, wenn Ansicht und Meldung noch dieselben sind
        return;
      }
      // Gibt es das Thema schon, zuerst fragen statt eine zweite Lektion zu erzeugen.
      const key = normalizeTitle(title), twin = !body && p.dupOk !== key ? allLessons().find((l) => normalizeTitle(l.title) === key || normalizeTitle(l.topic) === key) : null;
      if (twin) { askTwin(p, twin, key); return; }
      p.dupOk = null;
      say(noTask ? [NOTE, "Die Tafel wird vorbereitet …"] : "Die Tafel wird vorbereitet …");
      // Sofort starten: beim ersten fertigen Schritt öffnet die Lektion, der Rest wächst hinein (live-create.js).
      const session = live.start({ mayOpen: () => parts() === p });
      let result;
      try {
        result = await generateQuick(sample, { topic: title, sourceText: body, profile: profile(), today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode(),
          onProgress: (pr) => { const t = `Die Tafel wird vorbereitet … ${progressNote(pr)}`; say(noTask ? [NOTE, t] : t); }, onDraft: (l, info) => { session.draft(l, info); } });
      } catch (e) {
        if (!session.hasDraft()) throw e;
        const id = await session.finish(null, { incomplete: true }); // unterwegs abgebrochen: was da ist, bleibt als unvollständige Lektion
        say(""); if (parts() === p) { if (!session.opened()) await openLesson(id, { play: true }); } else if (parts()) refreshMap();
        return;
      }
      const opened = session.opened();
      const id = await session.finish(result.lesson, { incomplete: result.incomplete, noAppendix: result.noAppendix });
      say(""); // auch auf einer inzwischen neu gezeichneten Wandtafel (Prüfer)
      if (opened) { if (parts()) refreshMap(); return; }
      if (parts() === p) {
        await openLesson(id, { play: true });
        if (result.incomplete && state.current) { const m = doc.getElementById("lesson-msg"); if (m) m.textContent = "Die Lektion ist unvollständig, ein Teil kam nicht an. Lösch sie und erstell sie nochmals, wenn dir Schritte fehlen."; }
      } else if (parts()) refreshMap();
    } catch (e) { failed = true; say(messageOf(e)); mine.error = !parts(); } finally { if (creating === me) creating = null; const q = carry === mine ? parts() : null; /* ein neuerer Aufruf läuft: sein Thema und seine Meldung bleiben */ if (q && q !== p && /entsteht gerade/.test(q.msg.textContent)) q.msg.textContent = ""; if (q && q !== p && !failed && carry.topic && q.topic.value === carry.topic) q.topic.value = ""; } // gelungen: das wieder eingesetzte Thema geht weg wie im ursprünglichen Feld (Prüfer) // die Wartemeldung auf einer neu gezeichneten Karte gilt nicht mehr
  }
  // Neu gezeichnete Wandtafel: während des Erzeugens Thema und Stand wieder zeigen, danach einmal die verpasste Fehlermeldung.
  createFromInput.busy = () => !!creating;
  createFromInput.restore = (q) => {
    if (!q) return;
    const show = (t) => { if (Array.isArray(t)) q.msg.replaceChildren(...spans(t)); else q.msg.textContent = t; };
    if (creating) { if (!q.topic.value && carry.topic) q.topic.value = carry.topic; if (carry.text) show(carry.text); }
    else if (carry.error) { carry.error = false; show(carry.text); }
  };
  return createFromInput;
}

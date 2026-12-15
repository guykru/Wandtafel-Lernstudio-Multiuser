// Teile der Lektionsansicht, die für sich stehen: aktuelle Probleme, «In der Praxis», Spickzettel, Rückverweise.
import { generateGuide } from "./generate.js";
import { backlinks } from "./paths.js";
import { buildPractice } from "./practice-view.js";
import { buildSheet, sheetHtml, sheetFilename } from "./sheet.js";
import { FROM_SOURCE, RISK_NOTE } from "./lesson-commands.js";
import { pickCards, renderSelftest } from "./selftest.js";
import { askFeel, keepFeel, feelAfter } from "./feel.js";
import { keepTile } from "./practice-tiles.js";
import { cardKey, rate, ratingLog } from "./review.js";
import { lessonLang } from "./content-lang.js";

// Hinweis zum Stand; ohne Datum ohne «unbekannt».
const standNote = (lesson, quick, formatDate, hint) => {
  // Eine Teil-Aktualisierung hat genau diese Kästen geprüft: ihr Datum gilt, wenn es neuer ist als der Stand der Lektion.
  if (/^\d{4}-\d{2}-\d{2}$/.test(lesson.checkedAt ?? "") && lesson.checkedAt >= (lesson.asOf ?? "")) return `Geprüft am ${formatDate(lesson.checkedAt)} anhand aktueller Quellen.`;
  const dated = /^\d{4}-\d{2}-\d{2}$/.test(lesson.asOf ?? "");
  if (quick) return dated ? `Stand KI-Wissen vom ${formatDate(lesson.asOf)}, evtl. veraltet. ${hint}` : `Stand KI-Wissen, evtl. veraltet. ${hint}`;
  return dated ? `Recherchiert am ${formatDate(lesson.asOf)}.` : "Recherchiert.";
};

export function issuesPart(ctx, lesson, quick, branch) {
  const { h, formatDate } = ctx;
  // Bekannte aktuelle Probleme: ausdrücklich nennen und den Troubleshooting-Weg anbieten
  const issuesBox = lesson.issues?.length ? h("details", { id: "issues", class: "issues" },
    h("summary", { text: lesson.issues.length > 1 ? `${lesson.issues.length} aktuelle Probleme` : "1 aktuelles Problem" }),
    h("p", { class: "meta", text: standNote(lesson, quick, formatDate, "«Gründlich recherchieren» prüft den aktuellen Stand.") }),
    ...lesson.issues.map((x) => {
      // Rückmeldung direkt beim Knopf: die Meldezeile der Lektion liegt weit unten.
      const status = h("span", { class: "msg", role: "status" });
      const b = h("button", { type: "button", "data-act": "troubleshoot", text: "Troubleshooting-Weg erklären", onclick: async () => {
        if (b.getAttribute("aria-disabled") === "true") return;
        b.setAttribute("aria-disabled", "true"); // aria-disabled statt disabled: der Fokus bleibt (Prüfung 15)
        try { await branch(`Troubleshooting: ${x.title}`, (t) => { status.textContent = t; }); } finally { b.setAttribute("aria-disabled", "false"); }
      } });
      return h("div", { class: "issue" }, h("strong", { translate: "no", text: x.title }), x.text ? h("p", { translate: "no", text: x.text }) : null, h("div", { class: "controls" }, b, status));
    })) : null;
  return issuesBox;
}

export function practicePart(ctx, cur, lesson, quick) {
  const { doc, sample, messageOf, profile, languageOf, clearMode, store, state, formatDate } = ctx;
  // In der Praxis: Voraussetzungen, häufige Fehler, Anleitung auf Wunsch (wird in der Lektion gespeichert)
  const practiceBox = buildPractice(doc, {
    practice: lesson.practice, fromSource: ["website", "document"].includes(lesson.sourceType), // Prüfhinweis wie im Reiter «Befehle»
    note: standNote(lesson, quick, formatDate, "«Gründlich recherchieren» prüft gegen aktuelle Quellen."),
    canGenerate: !!sample, messageOf,
    onGenerate: async (via) => {
      const guide = await generateGuide(sample, { lesson, via, profile: profile(lesson), language: languageOf(lesson), clear: clearMode() });
      // Nur die Anleitung speichern, und zwar in die Fassung, die jetzt gilt (die Lektion kann inzwischen ersetzt oder gelöscht sein).
      // guideSaving: der Abgleich hält die eigene, eben gespeicherte Anleitung nicht für eine aus einem anderen Fenster (sync.js).
      cur.guideSaving = true;
      try {
        if (store.ready) await store.saveGuide(cur.id, guide, via);
        else if (state.local.has(cur.id)) state.local.set(cur.id, { ...state.local.get(cur.id), practice: { ...lesson.practice, guide, guideVia: via } });
        lesson.practice = { ...lesson.practice, guide, guideVia: via };
      } finally { cur.guideSaving = false; }
      return guide;
    },
  });
  return practiceBox;
}

export function sheetPart(ctx, lesson, id) {
  const { h, doc, win, downloads, translator, state, view, extrasOf } = ctx;
  // Spickzettel: das Wichtigste auf einer Seite, zum Drucken oder als Datei
  const sheetBox = h("div", { id: "sheet-box" });
  // Die Druckkopie gilt nur für den einen Druck: beim Neuaufbau, Zuklappen und nach dem Drucken kommt sie weg.
  const dropPrint = () => doc.getElementById("print-root")?.remove();
  dropPrint();
  const sheetBtn = h("button", { type: "button", "data-act": "sheet", "aria-pressed": "false", text: "Spickzettel", onclick: () => {
    if (sheetBox.firstChild) { sheetBox.replaceChildren(); sheetBtn.setAttribute("aria-pressed", "false"); dropPrint(); return; }
    const sheetMsg = h("span", { id: "sheet-msg", class: "msg", role: "status" });
    const saveBtn = h("button", { type: "button", "data-act": "sheet-save", text: "Als Datei herunterladen", onclick: async () => {
          if (!downloads) { sheetMsg.textContent = "Herunterladen ist in diesem Fenster nicht möglich. Öffne die App in einem normalen Browserfenster."; return; }
          const L = Object.fromEntries(Object.entries({ outdated: "Seit der Unterlage geändert", steps: "Schritte", terms: "Begriffe", commands: "Befehle", issues: "Aktuelle Probleme", step: "Schritt", asOf: "Stand", practice: "In der Praxis", requirements: "Voraussetzungen und Abhängigkeiten", pitfalls: "Häufige Fehler", guide: "Schritt-für-Schritt-Anleitung", notes: "Meine Notizen", fromSource: FROM_SOURCE, risk: RISK_NOTE }).map(([k, v]) => [k, translator.text(v)]));
          try { await downloads.save({ filename: sheetFilename(lesson.title), data: sheetHtml(lesson, L, state.settings.uiLanguage, extrasOf(id)) }); sheetMsg.textContent = "Spickzettel übergeben."; }
          catch { sheetMsg.textContent = "Der Spickzettel wurde nicht gespeichert. Versuch es nochmals."; }
        } });
    const tools = h("div", { class: "controls sheet-tools" },
      h("button", { type: "button", "data-act": "sheet-print", text: "Drucken", onclick: () => {
        // Eine Kopie direkt unter body: beim Drucken ist nur sie sichtbar (siehe @media print).
        dropPrint();
        const copy = sheetBox.querySelector("#sheet")?.cloneNode(true);
        if (copy) { copy.removeAttribute("id"); doc.body.appendChild(h("div", { id: "print-root" }, copy)); win.addEventListener?.("afterprint", dropPrint, { once: true }); }
        // In claude.ai läuft die App in einem Fenster ohne «allow-modals»: print() wird dann stillschweigend ignoriert, auch «beforeprint» kommt nicht.
        // Kam es nicht, gibt es hier keinen Druckdialog – dann den Spickzettel gleich als Datei übergeben.
        let dialog = false; const seen = () => { dialog = true; };
        win.addEventListener?.("beforeprint", seen, { once: true });
        let failed = false;
        try { if (typeof win.print !== "function") throw new Error("no print"); win.print(); } catch { failed = true; }
        win.removeEventListener?.("beforeprint", seen);
        if (!failed && (dialog || !win.addEventListener)) { sheetMsg.textContent = "Öffnet sich kein Druckdialog, lade den Spickzettel als Datei herunter und druck ihn aus dem Browser."; return; }
        dropPrint();
        sheetMsg.textContent = "Drucken ist in diesem Fenster nicht möglich. Lade den Spickzettel als Datei herunter und druck ihn aus dem Browser.";
        saveBtn.click();
      } }),
      saveBtn,
      h("button", { type: "button", text: "Schliessen", onclick: () => { sheetBox.replaceChildren(); sheetBtn.setAttribute("aria-pressed", "false"); dropPrint(); view.querySelector("#lesson-more summary")?.focus(); } }), sheetMsg);
    sheetBox.replaceChildren(tools, buildSheet(doc, lesson, extrasOf(id)));
    sheetBtn.setAttribute("aria-pressed", "true");
    sheetBox.scrollIntoView?.({ block: "nearest" }); // steht unter der Bedienleiste, oft ausserhalb des Bilds (Fehler 10.12.2026)
  } });
  return { sheetBox, sheetBtn };
}

export function backlinksPart(ctx, cur) {
  const { h, safe, store, onLesson, allLessons, openLesson } = ctx;
  // Rückverweise: wo diese Lektion erwähnt wird
  const backBox = h("section", { id: "backlinks", class: "low-row", "aria-label": "Rückverweise" });
  backBox.hidden = true;
  safe(() => store.listEdges(), []).then((edges) => {
    if (!onLesson(cur)) return;
    const from = backlinks(allLessons(), edges, cur.id);
    backBox.hidden = from.length === 0;
    backBox.replaceChildren(h("span", { class: "meta low-label", text: "Wird erwähnt in:" }), ...from.map((l) => h("button", { type: "button", class: "chip", translate: "no", lang: lessonLang(l) /* Sprache der anderen Lektion (Nachprüfung 16) */, text: l.title, onclick: () => openLesson(l.id, { play: false }) })));
  });
  return backBox;
}

// Zählt eine Antwort im Selbsttest für das Wiederholen? «Gewusst» nur bei einer fälligen Karte (Prüfung 12: sonst stiege eine Karte an einem Tag bis Fach 5), «Nochmals» immer.
export function selftestRating(st, known, now) {
  if (!known) return true;
  const t = Date.parse(st?.due ?? "");
  return !Number.isFinite(t) || t < new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
}

// Selbsttest: drei Fragen aus den Karteikarten. Im Modus «Lernen» zählt die Antwort für das Wiederholen nach Abstand.
export function selftestPart(ctx, cur, lesson) {
  const { h, cardsOf, learnMode, state, store } = ctx;
  const cards = cardsOf(lesson, cur.id);
  if (!cards.length) return null;
  const body = h("div", {});
  let states = { ...(state.progress?.[cur.id]?.cards ?? {}) };
  const saving = ratingLog();
  let asLearn = null; // mit welchem Modus der laufende Test begonnen hat
  // «Gefühl gegen Wirklichkeit» (Lernideen Paket 1): im Modus «Lernen» vorher «Wie sicher bist du?», danach der Vergleich (feel.js)
  const start = (again = false, guess) => {
    if (guess === undefined && learnMode() && store.ready && ctx.aid?.("aidFeel") && cards.length) { asLearn = true; askFeel(ctx, body, (g) => start(again, g), { focus: !!box.contains(ctx.doc?.activeElement ?? null) || again }); return true; }
    return begin(again, guess);
  };
  const unsaved = h("p", { class: "msg rate-unsaved", role: "status" }); // Speichern fehlgeschlagen: steht unter dem Test, bis ein neuer beginnt
  const begin = (again, guess) => (unsaved.textContent = "", renderSelftest)(body, cards, { picks: pickCards(cards, states, 3), learn: (asLearn = learnMode() && store.ready), onAgain: () => start(true), focusFirst: again || guess !== undefined, onDone: (r) => { if (r?.total) keepTile(ctx, cur, "selftest", r);
      if (r?.total && Number.isInteger(guess) && learnMode()) { keepFeel(ctx, cur.id, guess, r); body.insertBefore(ctx.h("p", { class: "meta feel-after", role: "status", text: feelAfter(guess, r.hits, r.total) }), body.querySelector(".controls")); } }, // Entdecken: ohne Bewertung, nichts speichern
    onRate: (i, known) => { if (!learnMode()) return; const key = cardKey(cards[i]); if (!selftestRating(states[key], known, ctx.now())) return; const was = states[key], put = (v) => { if (v === undefined) delete states[key]; else states[key] = v; }; states[key] = rate(was, known, ctx.now(), store.capFor?.(cur.id, ctx.now()));
      saving(key, was, () => store.rateCard(cur.id, key, known), { unsaved: () => { unsaved.textContent = "Die Bewertung wurde nicht gespeichert. Die Karte bleibt fällig."; /* wie in der Runde (elfte Prüfung, C-2) */ }, restore: put, reread: () => store.listProgress({ fresh: true }).then((p) => put(p?.[cur.id]?.cards?.[key])) }); } }); // N-3: review.js ratingLog
  // Beim ersten Aufklappen den Kartenstand frisch lesen: die Wandtafel kann ihn vor längerer Zeit geladen haben.
  const first = async () => {
    // höchstens 1.5 Sekunden warten: antwortet der Speicher nicht, beginnt der Test mit dem bekannten Stand
    if (store.ready) { try { const p = (await Promise.race([store.listProgress({ fresh: true }), new Promise((r) => setTimeout(() => r({}), 1500))]))[cur.id]; if (p?.cards) states = { ...p.cards }; } catch { /* dann mit dem bekannten Stand */ } }
    if (!body.firstChild) start();
  };
  const box = h("details", { id: "selftest", class: "selftest" }, h("summary", { text: cards.length >= 3 ? "Selbsttest: 3 Fragen zur Lektion" : cards.length === 1 ? "Selbsttest: 1 Frage zur Lektion" : `Selbsttest: ${cards.length} Fragen zur Lektion` }), body, unsaved);
  let asked = false;
  box.addEventListener("toggle", () => { if (box.open && !body.firstChild && !asked) { asked = true; first(); } });
  // Moduswechsel mitten im Test: neu beginnen, damit «Gewusst/Nochmals» nur im Modus «Lernen» erscheint und zählt.
  box.noRecommend = () => !(learnMode() && store.ready); // Entdecken: es wird nichts gespeichert, die Kachel bliebe sonst für immer «Empfohlen» (neunte Prüfung, A7)
  box.syncMode = () => { if (body.firstChild && asLearn !== (learnMode() && store.ready)) start(); };
  return box;
}

// Teil-Aktualisierung: nur «Aktuelle Probleme» und «In der Praxis» neu recherchieren. Schritte, Bilder und Fortschritt bleiben.
export function checkPart(ctx, cur, lesson, say) {
  const { h, store, state, pendingFor, languageOf, clearMode, now, messageOf, startQueue } = ctx;
  const b = h("button", { type: "button", "data-act": "check", text: "Nur Probleme und Praxis prüfen", onclick: async () => {
    if (b.getAttribute("aria-disabled") === "true") return;
    if (pendingFor(cur.id)) { say("Für diese Lektion wartet schon ein Auftrag in der Warteschlange."); return; }
    b.setAttribute("aria-disabled", "true"); // aria-disabled statt disabled: der Fokus bleibt (Prüfung 15)
    try {
      const item = { type: "check", first: true /* gezielter Start: dieser Auftrag zuerst (ein Auftrag pro Lauf, 4.12.2026) */, lessonId: cur.id, topic: lesson.topic || lesson.title, language: languageOf(lesson), mode: clearMode() ? "clear" : "normal" };
      const id = await store.enqueue(item);
      state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
      cur.updateResearch?.();
      say("Der Auftrag steht in der Warteschlange. Geprüft werden nur «Aktuelle Probleme» und «In der Praxis»; Schritte, Bilder und dein Fortschritt bleiben.");
      const started = await startQueue(); // sofort ausführen statt auf den nächsten Lauf zu warten
      if (state.lastStart === "started") { (state.kicked ??= new Map()).set(id, now().getTime()); cur.updateResearch?.(); } // Kopf: «Wird jetzt geprüft» mit Ladebalken
      say(`Geprüft werden nur «Aktuelle Probleme» und «In der Praxis»; Schritte, Bilder und dein Fortschritt bleiben. ${started}`);
    } catch (e) { say(messageOf(e)); } finally { b.setAttribute("aria-disabled", "false"); }
  } });
  b.hidden = !store.ready || lesson.sourceType === "document" || lesson.unverified === true || lesson.audience === "kids"; // Kinder: nur «Gründlich recherchieren» (13.12.2026; die Warteschlange lehnt «check» für Kinder ab) // «nicht belegt»: das Ergebnis würde verworfen; hier hilft «Gründlich recherchieren» (Prüfung 14)
  return b;
}

// Dauerhafter Hinweis unter den Bedienknöpfen, wenn nicht die gewählte Natürliche Stimme spricht. Leer, wenn alles so ist wie gewählt.
export function voiceHintText(voice) {
  if (voice.wanted() !== "claude") return "";
  const system = voice.mode() === "system";
  if (!voice.available().includes("claude")) return system ? "In diesem Fenster gibt es die natürliche Stimme nicht. Es spricht die eingebaute Stimme." : "";
  const b = voice.blocked();
  if (!b) return "";
  const d = new Date(b.until), two = (n) => String(n).padStart(2, "0");
  const head = b.code === "rate_limited" ? "Die natürliche Stimme hat ihr Limit erreicht" : "Die natürliche Stimme ist gerade nicht erreichbar";
  const when = b.known ? ` und ist etwa um ${two(d.getHours())}:${two(d.getMinutes())} Uhr wieder frei` : "";
  return `${head}${when}. Bis dahin ${system ? "spricht die eingebaute Stimme" : "läuft die Lektion ohne Ton"}.`;
}

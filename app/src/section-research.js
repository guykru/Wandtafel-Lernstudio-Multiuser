// «Diesen Abschnitt gründlich recherchieren» (Guy, 9.12.2026): Bei einem eigenen Abschnitt (Abzweigung, z. B. 6a) legt der Knopf einen
// Recherche-Auftrag an (Thema der Lektion als Blickwinkel, Titel des Abschnitts). Der Task schreibt daraus eine neue, belegte Unterlektion;
// der Abschnitt selbst bleibt unverändert. Der Auftrag ersetzt keine Lektion, darum greift die Sperre «eigene Abzweigungen» hier nicht.
import { effectiveStatus } from "./queue.js";
import { isResearched, SECTION_KEY, branchProven } from "./schema.js";
import { hideFocused } from "./tabs.js";
import { researchProgress, runningSince, failText } from "./research-progress.js";

const ID = /^[A-Za-z0-9_-]{1,80}$/;
export { SECTION_KEY };
const hash = (s) => { let x = 2166136261; for (const c of String(s)) x = Math.imul(x ^ c.codePointAt(0), 16777619); return (x >>> 0).toString(36); };
const baseKey = (st) => (!st?.branch ? "" : ID.test(String(st.branch.id ?? "")) && String(st.branch.id).length <= 40 ? String(st.branch.id) : st.branch.question ? `q${hash(st.branch.question)}` : "");
// Schlüssel eines Abschnitts: nur eine Kennung, nie der Text der Frage (er ginge sonst an den Task; Prüfung 9.12.2026). Ältere Abzweigungen
// ohne Kennung: Prüfwert der Frage. Hat eine Antwort zwei Schritte (1a, 1b) mit derselben Kennung, trägt der zweite «.2».
export function sectionKey(st, steps = null) {
  const base = baseKey(st); if (!base) return "";
  const list = Array.isArray(steps) ? steps : [], at = list.indexOf(st), n = at < 0 ? 0 : list.slice(0, at).filter((s) => baseKey(s) === base).length;
  return n ? `${base}.${Math.min(99, n + 1)}` : base;
}
// Thema des Auftrags: Thema der Lektion als Blickwinkel (gekürzt, damit der Abschnitt immer Platz hat), dann der Abschnitt.
export const sectionTopic = (lesson, st) => `${String(lesson?.topic || lesson?.title || "").trim().slice(0, 80)}: ${String(st?.title ?? "").trim()}`.slice(0, 200);
// Nur eigene Lektionen aus KI-Wissen oder Recherche: nie Kinder (keine Websuche), nie eigene Unterlagen oder Websites (ihr Titel könnte vertraulich sein).
export const sectionAllowed = (lesson) => lesson?.audience !== "kids" && lesson?.sourceType !== "document" && lesson?.sourceType !== "website";
export const canResearchSection = (lesson, st) => !!st?.branch && !!sectionKey(st, lesson?.steps) && sectionAllowed(lesson);

// Aufträge dieses Abschnitts, neuester zuerst.
export const sectionJobs = (queue, lessonId, key) => (Array.isArray(queue) ? queue : []).filter((q) => q?.type === "research" && q.fromLesson === lessonId && q.fromSection === key)
  .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
// Die fertige Unterlektion: Verbindung in der Karte mit der Kennung des Abschnitts (bleibt bestehen, auch nach dem Übersetzen und bei
// gleich betitelten Abschnitten), sonst der fertige Auftrag, dessen Lektion die Kennung des Auftrags trägt.
export function sectionTarget({ edges, queue, lessons, lessonId, key }) {
  const has = (id) => (Array.isArray(lessons) ? lessons : []).some((l) => l.id === id);
  const e = (Array.isArray(edges) ? edges : []).find((x) => x.from === lessonId && x.section === key && has(x.to));
  if (e) return e.to;
  const q = sectionJobs(queue, lessonId, key).find((x) => x.status === "done" && ID.test(String(x.id)) && has(x.id));
  return q ? q.id : null;
}

// Nach «Ganze Lektion gründlich recherchieren» ist der Abschnitt selbst belegt: dann nicht «keine Quellen» sagen
export const INFO_PROVEN = "Dieser Abschnitt ist mit Quellen belegt. Daraus kann zusätzlich eine eigene, belegte Unterlektion entstehen; das Thema der Lektion dient als Blickwinkel. Thema und Titel des Abschnitts gehen dabei an die Websuche. Dein Abschnitt bleibt unverändert.";
const INFO = "Diesen Abschnitt hast du selbst angehängt; er hat keine Quellen. Daraus entsteht eine belegte Unterlektion; das Thema der Lektion dient als Blickwinkel. Thema und Titel des Abschnitts gehen dabei an die Websuche. Dein Abschnitt bleibt unverändert.";

export function sectionResearch(ctx, cur, lesson, { say, focusTitle = () => {} }) {
  const { h, now, state, store, startQueue, profile, lessonLength, languageOf, clearMode, messageOf, onLesson, openLesson, allLessons } = ctx;
  const kicked = (state.kicked ??= new Map());
  let st = null, topic = "", key = "", asked = null, busy = false;
  const live = (q) => ["open", "working"].includes(effectiveStatus(q, now()));
  const job = () => { const q = sectionJobs(state.queue, cur.id, key).find(live); return q ?? null; }; // ein wartender Auftrag zählt, auch wenn daneben ein gescheiterter liegt
  const failed = () => { const q = sectionJobs(state.queue, cur.id, key)[0]; return q && q.status === "error" ? q : null; };
  const since = (q) => runningSince(q, kicked.get(q.id) ?? null, now());
  const busyElsewhere = (id) => state.queue.some((q) => q.id !== id && effectiveStatus(q, now()) === "working");
  const progress = researchProgress({ h, now, job, since, alive: () => onLesson(cur), refresh: () => update(), id: "section-progress", result: "Die Unterlektion" });
  const title = h("p", { id: "section-research-title", class: "sec-meta" });
  const info = h("p", { class: "meta sec-info", role: "status" });
  const fail = h("p", { class: "msg research-fail", role: "status", hidden: true });
  const button = h("button", { type: "button", "data-act": "section-research", class: "primary" });
  const open = h("button", { type: "button", "data-act": "section-open", class: "primary", hidden: true });
  const el = h("div", { id: "section-research", class: "note section-research", role: "group", "aria-labelledby": "section-research-title", tabindex: "-1", hidden: true }, title, info, progress.el, fail, h("div", { class: "controls" }, button, open));
  const doc = el.ownerDocument;
  const target = () => sectionTarget({ edges: state.edges, queue: state.queue, lessons: allLessons(), lessonId: cur.id, key });
  async function start(id) {
    const text = await startQueue(); // sofort ausführen statt auf den nächsten Lauf zu warten
    const mine = state.lastStart === "started" && !busyElsewhere(id);
    if (mine) kicked.set(id, now().getTime());
    update();
    if (onLesson(cur)) say(mine ? "Wird jetzt recherchiert." : state.lastStart === "started" ? "Als Nächstes an der Reihe: Der Task bearbeitet gerade einen anderen Auftrag." : `Der Auftrag steht in der Warteschlange: Daraus entsteht eine belegte Unterlektion, dein Abschnitt bleibt unverändert. ${text}`);
  }
  button.addEventListener("click", async () => {
    if (busy || !st || cur.draft) return;
    busy = true; button.setAttribute("aria-disabled", "true"); // aria-disabled statt disabled: der Fokus bleibt
    try {
      const k = key, t = topic; // fest für diesen Klick: ein Schrittwechsel während des Wartens ändert den Auftrag nicht (Nachprüfung)
      const waiting = job();
      if (waiting) { if (since(waiting) === null && !busyElsewhere(waiting.id)) await start(waiting.id); return; } // «Jetzt starten»: derselbe Auftrag, kein zweiter
      if (target()) return;
      // der neue Auftrag ersetzt gescheiterte desselben Abschnitts (wie bei «Unterlage prüfen»)
      for (const q of sectionJobs(state.queue, cur.id, k).filter((x) => x.status === "error")) { await store.removeQueue(q.id); state.queue = state.queue.filter((x) => x.id !== q.id); }
      const item = { type: "research", first: true, topic: t, fromLesson: cur.id, fromSection: k, profile: profile(lesson), length: lessonLength(), language: languageOf(lesson), mode: clearMode() ? "clear" : "normal" };
      const id = await store.enqueue(item);
      state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
      update();
      await start(id);
    } catch (e) { say(messageOf(e)); } finally { busy = false; update(); }
  });
  open.addEventListener("click", () => { const id = target(); if (id) openLesson(id, { play: true }); });
  function update() {
    if (!st || cur.draft) { el.hidden = true; return; } // ein Entwurf (Antwort an der Tafel, noch nicht angehängt) ist kein Abschnitt
    const to = target(), q = to ? null : job(), bad = !q && !to ? failed() : null;
    const running = q ? since(q) !== null : false, startable = !!q && !running && !busyElsewhere(q.id);
    el.hidden = false;
    const sub = to ? allLessons().find((l) => l.id === to) : null, proven = isResearched(sub);
    open.textContent = proven ? "Belegte Unterlektion öffnen" : "Unterlektion öffnen (nicht belegt)";
    button.textContent = bad ? "Nochmals versuchen" : startable ? "Jetzt starten" : "Diesen Abschnitt gründlich recherchieren";
    if (!busy) button.setAttribute("aria-disabled", "false");
    // Fokus bleibt im Kasten, wenn ein Knopf verschwindet (Prüfung 9.12.2026)
    const hadBtn = doc.activeElement === button, hadOpen = doc.activeElement === open;
    hideFocused(doc, button, !!to || (!!q && !startable), el); hideFocused(doc, open, !to, el);
    if (to && hadBtn) open.focus({ preventScroll: true }); else if (!to && hadOpen && !button.hidden) button.focus({ preventScroll: true });
    fail.hidden = !bad; if (bad) { const t = failText(bad); if (fail.textContent !== t) fail.textContent = t; }
    const line = to ? (proven ? "Belegte Unterlektion fertig. Dein Abschnitt bleibt, wie er ist." : "Unterlektion fertig, aber nicht belegt: Die Recherche fand zu wenig Quellen, die als Beleg zählen. Dein Abschnitt bleibt, wie er ist.")
      : running ? "Recherche läuft. Dein Abschnitt bleibt unverändert." : startable ? "Der Auftrag wartet in der Warteschlange. «Jetzt starten» startet den Task (braucht KI-Kontingent)." : q ? "Der Auftrag wartet: Der Task bearbeitet gerade einen anderen Auftrag." : branchProven(lesson, (lesson.steps ?? []).indexOf(st)) ? INFO_PROVEN : INFO;
    if (info.textContent !== line) info.textContent = line; // nur bei Änderung: Vorleseprogramme sagen den Stand einmal an
    progress.update();
    // Auftrag fertig: die Verbindungen einmal frisch lesen. Sie tragen das Ziel weiter, wenn der Auftrag aufgeräumt ist (auch aus einem anderen Fenster).
    const done = sectionJobs(state.queue, cur.id, key).find((x) => x.status === "done");
    if (done && asked !== done.id) { asked = done.id; store.listEdges?.({ fresh: true }).then((e) => { if (Array.isArray(e)) { state.edges = e; if (onLesson(cur)) update(); } }).catch(() => {}); }
  }
  // Aufruf beim Schrittwechsel: nur eine Abzweigung zeigt den Kasten.
  function show(i) {
    const s = lesson.steps?.[i], had = el.contains(doc.activeElement) && s !== st;
    if (!store.ready || cur.draft || !canResearchSection(lesson, s)) st = null;
    else { st = s; key = sectionKey(s, lesson.steps); topic = sectionTopic(lesson, s); title.textContent = `Eigener Abschnitt: ${s.title}`; }
    if (had) focusTitle(); // der Fokus bleibt in der Lektion, wenn der Kasten wechselt oder verschwindet
    update();
  }
  return { el, show, update };
}

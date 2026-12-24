// «Diesen Abschnitt gründlich recherchieren» (Guy, 9.12.2026): Bei einem eigenen Abschnitt (Abzweigung, z. B. 6a) legt der Knopf einen
// Recherche-Auftrag an (Thema der Lektion als Blickwinkel, Titel des Abschnitts). Der Task schreibt daraus eine neue, belegte Unterlektion;
// der Abschnitt selbst bleibt unverändert. Der Auftrag ersetzt keine Lektion, darum greift die Sperre «eigene Abzweigungen» hier nicht.
import { effectiveStatus } from "./queue.js";
import { isResearched, SECTION_KEY, branchProven, branchLevel, proves, validateLesson, stepClaimLevel } from "./schema.js";
import { newRule } from "./claims.js";
import { independentCount } from "./source-trust.js";
import { hideFocused } from "./tabs.js";
import { isAsked, oneLine, FIX_PREFIX as FIX } from "./ask-context.js";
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
// Nur eine Quelle (Ampel «unsicher»): weder «belegt» noch «keine Quellen» (Logikprüfung 13.12.2026)
export const INFO_SINGLE = "Dieser Abschnitt hat erst eine Quelle. Daraus entsteht eine belegte Unterlektion; das Thema der Lektion dient als Blickwinkel. Thema und Titel des Abschnitts gehen dabei an die Websuche. Dein Abschnitt bleibt unverändert.";
export const INFO_SINGLE_ASKED = "Diese Antwort hat erst eine Quelle. Die Recherche beantwortet genau deine Frage mit Quellen und prüft die Antwort. Daraus entsteht eine belegte Unterlektion. Die Fachbegriffe deiner Frage, das Thema der Lektion und der Titel des Abschnitts gehen dabei an die Websuche. Dein Abschnitt bleibt unverändert.";
const INFO = "Diesen Abschnitt hast du selbst angehängt; er hat keine Quellen. Daraus entsteht eine belegte Unterlektion; das Thema der Lektion dient als Blickwinkel. Thema und Titel des Abschnitts gehen dabei an die Websuche. Dein Abschnitt bleibt unverändert.";

// Die Frage hinter einem Abschnitt (Guy, 9.12.2026: Fragen genauer übernehmen): Sie geht wörtlich in den Auftrag, zusammen mit der schnellen
// Antwort aus KI-Wissen. Der Task beantwortet genau diese Frage mit Quellen und schreibt ein Urteil über die schnelle Antwort in die Unterlektion
// ("answerCheck"). «Anders erklärt» und «Hineingeschaut» sind keine Fragen. Die Person sieht vorher, dass die Frage an die Websuche geht (INFO_ASKED).
// Eine Antwort kann mehrere Schritte haben (2a, 2b, 2c; dieselbe Kennung): Sie gehören zu einer Frage, mit einem Auftrag und einem Urteil (Prüfung 10.12.2026).
export const answerSteps = (steps, st) => { const b = baseKey(st), list = Array.isArray(steps) ? steps : []; const at = list.indexOf(st);
  if (!b || !isAsked(st) || at < 0) return [st];
  let from = at, to = at; while (from > 0 && baseKey(list[from - 1]) === b) from--; while (to < list.length - 1 && baseKey(list[to + 1]) === b) to++; // nur direkt aufeinanderfolgende Schritte
  return list.slice(from, to + 1); };
export const sectionQuestion = (st) => (isAsked(st) ? oneLine(st.branch.question, 300) : "");
export const sectionQuick = (st, steps = null) => oneLine(answerSteps(steps, st).flatMap((x) => x?.lines ?? []).map((l) => l?.text ?? "").join(" "), 600);
export const INFO_ASKED = "Diese Antwort stammt aus KI-Wissen; sie hat keine Quellen. Die Recherche beantwortet genau deine Frage mit Quellen und prüft die schnelle Antwort. Daraus entsteht eine belegte Unterlektion. Die Fachbegriffe deiner Frage, das Thema der Lektion und der Titel des Abschnitts gehen dabei an die Websuche. Dein Abschnitt bleibt unverändert.";
export const VERDICTS = { confirmed: "Bestätigt", corrected: "Korrigiert", partly: "Teilweise bestätigt", open: "Nicht geklärt" };
// Urteil der Recherche über die schnelle Antwort (aus der Unterlektion), oder null.
// Jede Quelle zählt als eine (Entscheid Guy, 11.12.2026): «Bestätigt» und «Korrigiert» erst mit zwei unabhängigen Quellen der Unterlektion.
// Mit nur einer wird «Bestätigt» zu «Teilweise bestätigt» und «Korrigiert» zu «Nicht geklärt», mit dem Zusatz «nur eine Quelle» (single); keine Korrektur zum Übernehmen.
// Gezählt werden die Quellen der Antwort, also des ersten Schritts (Prüfung 12.12.2026: vorher alle Quellen der Unterlektion, auch solche für Nebenschritte);
// trägt keine Quelle "supports" (ältere Unterlektion), zählen alle; sonst nur Quellen, die Schritt 1 nennen (Logikprüfung 13.12.2026). Auch «Teilweise bestätigt» trägt mit nur einer Quelle den Zusatz und bietet keine Korrektur an.
// Die Unterlektion kommt roh aus der Datenbank: geprüft wird die bereinigte Fassung (Notiz gekürzt und gesäubert, Sperren von jetzt).
const WEAKER = { confirmed: "partly", corrected: "open", partly: "partly" };
export const SINGLE = "(nur eine Quelle)";
export const answerCheckOf = (raw) => {
  if (!raw?.answerCheck || !Object.hasOwn(VERDICTS, String(raw.answerCheck.verdict)) || !isResearched(raw)) return null;
  const sub = validateLesson(raw).lesson, c = sub.answerCheck && isResearched(sub) ? sub.answerCheck : null;
  if (!c || !WEAKER[c.verdict]) return c;
  if (newRule(sub)) return stepClaimLevel(sub, 0) === "ok" ? c : { ...c, verdict: WEAKER[c.verdict], single: true }; // neue Regel: Aussagen der Antwort (A6)
  const all = (Array.isArray(sub.sources) ? sub.sources : []).filter((s) => proves(s, sub) && s.check !== true), marked = all.some((s) => Array.isArray(s.supports)); // trägt keine Quelle supports (ältere Unterlektion), zählen alle
  if (independentCount(marked ? all.filter((s) => Array.isArray(s.supports) && s.supports.includes(1)) : all) >= 2) return c;
  return { ...c, verdict: WEAKER[c.verdict], single: true };
};
export const verdictText = (c) => (c.single ? `${VERDICTS[c.verdict]} ${SINGLE}` : VERDICTS[c.verdict]);
// Wie gründlich Fragen beantwortet werden (Einstellung «Fragen in der Lektion»): off = nur schnelle Antwort, button = Recherche per Knopf, auto = von selbst.
export const askResearchMode = (settings) => (["off", "auto"].includes(settings?.askResearch) ? settings.askResearch : "button");

export function sectionResearch(ctx, cur, lesson, { say, focusTitle = () => {}, saveSteps = null }) {
  const { h, now, state, store, startQueue, profile, lessonProfile = profile, lessonLength, languageOf, clearMode, messageOf, onLesson, openLesson, allLessons } = ctx;
  const kicked = (state.kicked ??= new Map());
  let st = null, group = [], topic = "", key = "", asked = null, busy = false, fixing = false, auto = false, filling = false;
  const live = (q) => ["open", "working"].includes(effectiveStatus(q, now()));
  const job = () => { const q = sectionJobs(state.queue, cur.id, key).find(live); return q ?? null; }; // ein wartender Auftrag zählt, auch wenn daneben ein gescheiterter liegt
  const failed = () => { const q = sectionJobs(state.queue, cur.id, key)[0]; return q && q.status === "error" ? q : null; };
  const since = (q) => runningSince(q, kicked.get(q.id) ?? null, now());
  const busyElsewhere = (id) => state.queue.some((q) => q.id !== id && effectiveStatus(q, now()) === "working");
  const progress = researchProgress({ h, now, job, since, alive: () => onLesson(cur), refresh: () => update(), id: "section-progress", result: "Die Unterlektion" });
  const title = h("p", { id: "section-research-title", class: "sec-meta" });
  const askingText = h("span", { translate: "no" }), asking = h("p", { class: "hand sec-question", hidden: true }, h("span", { text: "Deine Frage:" }), " ", askingText);
  const info = h("p", { class: "meta sec-info", role: "status" });
  const verdictTag = h("b", { class: "sec-tag" }), verdictNote = h("span", { translate: "no" });
  const verdict = h("p", { class: "sec-verdict", role: "status", hidden: true }, verdictTag, " ", verdictNote);
  const fix = h("button", { type: "button", "data-act": "section-fix", text: "Korrektur in den Abschnitt übernehmen", hidden: true });
  const fail = h("p", { class: "msg research-fail", role: "status", hidden: true });
  const button = h("button", { type: "button", "data-act": "section-research", class: "primary" });
  const open = h("button", { type: "button", "data-act": "section-open", class: "primary", hidden: true });
  const el = h("div", { id: "section-research", class: "note section-research", role: "group", "aria-labelledby": "section-research-title", tabindex: "-1", hidden: true }, title, asking, info, verdict, progress.el, fail, h("div", { class: "controls" }, button, open, fix));
  const doc = el.ownerDocument;
  const target = () => sectionTarget({ edges: state.edges, queue: state.queue, lessons: allLessons(), lessonId: cur.id, key });
  async function start(id) {
    const text = await startQueue(); // sofort ausführen statt auf den nächsten Lauf zu warten
    const mine = state.lastStart === "started" && !busyElsewhere(id);
    if (mine) kicked.set(id, now().getTime());
    update();
    const quiet = auto; auto = false; // von selbst angelegt: die Meldung «angehängt als …» bleibt stehen; den Stand sagt der Kasten, «Jetzt starten» steht dort
    if (onLesson(cur) && !quiet) say(mine ? "Wird jetzt recherchiert." : state.lastStart === "started" ? "Als Nächstes an der Reihe: Der Task bearbeitet gerade einen anderen Auftrag." : `Der Auftrag steht in der Warteschlange: Daraus entsteht eine belegte Unterlektion, dein Abschnitt bleibt unverändert. ${text}`);
  }
  button.addEventListener("click", async () => {
    if (busy || !st || cur.draft) return;
    busy = true; button.setAttribute("aria-disabled", "true"); // aria-disabled statt disabled: der Fokus bleibt
    try {
      const k = key, t = topic, s0 = st; // fest für diesen Klick: ein Schrittwechsel während des Wartens ändert den Auftrag nicht (Nachprüfung)
      const waiting = job();
      if (waiting) { if (since(waiting) === null && !busyElsewhere(waiting.id)) await start(waiting.id); return; } // «Jetzt starten»: derselbe Auftrag, kein zweiter
      if (target()) return;
      // der neue Auftrag ersetzt gescheiterte desselben Abschnitts (wie bei «Unterlage prüfen»)
      for (const q of sectionJobs(state.queue, cur.id, k).filter((x) => x.status === "error")) { await store.removeQueue(q.id); state.queue = state.queue.filter((x) => x.id !== q.id); }
      const question = sectionQuestion(s0), quick = question ? sectionQuick(s0, lesson.steps) : "";
      const item = { type: "research", first: true, topic: t, fromLesson: cur.id, fromSection: k, ...(question ? { question, ...(quick ? { quick } : {}) } : {}), profile: lessonProfile(lesson), length: lessonLength(), language: languageOf(lesson), mode: clearMode() ? "clear" : "normal" };
      const id = await store.enqueue(item);
      state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open", createdAt: now().toISOString() }];
      update();
      await start(id);
    } catch (e) { say(messageOf(e)); } finally { busy = false; auto = false; update(); }
  });
  open.addEventListener("click", () => { const id = target(); if (id) openLesson(id, { play: true }); });
  const check = () => { const to = target(); return to ? answerCheckOf(allLessons().find((l) => l.id === to)) : null; };
  const last = () => group[group.length - 1] ?? st;
  const provenHere = () => (group.length ? group : [st]).some((x) => branchProven(lesson, (lesson.steps ?? []).indexOf(x))); // ein belegter Schritt der Antwort genügt
  // Der Abschnitt wurde inzwischen selbst mit Quellen neu geschrieben (auch mit nur einer): Das Urteil galt der alten Antwort (Nachprüfung 12.12.2026).
  const singleHere = () => (group.length ? group : [st]).some((x) => branchLevel(lesson, (lesson.steps ?? []).indexOf(x)) === "unsure");
  const rewrittenHere = () => (group.length ? group : [st]).some((x) => !!branchLevel(lesson, (lesson.steps ?? []).indexOf(x)));
  // nicht, wenn der Abschnitt inzwischen selbst belegt ist, die Lektion gerade neu geschrieben wird oder der Schritt voll ist
  const rewriting = () => state.queue.some((q) => q?.lessonId === cur.id && ["research", "refresh"].includes(q.type) && live(q));
  const fixable = () => { const c = check(); return !!c && !!saveSteps && ["corrected", "partly"].includes(c.verdict) && !c.single && !!c.note && !!st && !group.some((x) => x.branch?.fixed) && !rewrittenHere() && !rewriting() && (last().lines ?? []).length < 20; };
  // «Korrektur in den Abschnitt übernehmen»: Der Satz der Recherche kommt als letzte Zeile in den Abschnitt (einmal; branch.fixed merkt es).
  fix.addEventListener("click", async () => {
    const c = check(), i = (lesson.steps ?? []).indexOf(last());
    if (fixing || !fixable() || i < 0 || cur.draft) return;
    fixing = true; fix.setAttribute("aria-disabled", "true");
    try {
      const steps = lesson.steps.map((s, n) => (n === i ? { ...s, lines: [...(s.lines ?? []), { text: `${FIX[languageOf(lesson) === "en" ? "en" : "de"]} ${c.note}` }], branch: { ...s.branch, fixed: true } } : s));
      cur.flash = "Die Korrektur steht jetzt im Abschnitt, als letzter Satz."; cur.focusPlay = true;
      await saveSteps(steps, i);
    } catch (e) { cur.flash = ""; cur.focusPlay = false; say(messageOf(e)); } finally { fixing = false; fix.setAttribute("aria-disabled", "false"); if (onLesson(cur)) update(); }
  });
  const shownCheck = () => (st && !cur.draft && !rewrittenHere() ? check() : null);
  const noVerdict = () => { verdict.hidden = true; verdictTag.textContent = ""; verdictNote.textContent = ""; };
  function fillVerdict() {
    const c = verdict.hidden ? null : shownCheck(); if (!c) return;
    verdict.dataset.verdict = c.verdict; if (verdictTag.textContent !== verdictText(c)) verdictTag.textContent = verdictText(c); if (verdictNote.textContent !== c.note) verdictNote.textContent = c.note;
  }
  function update() {
    if (!st || cur.draft) { el.hidden = true; noVerdict(); return; } // ein Entwurf (Antwort an der Tafel, noch nicht angehängt) ist kein Abschnitt
    const to = target(), q = to ? null : job(), bad = !q && !to ? failed() : null;
    // «Nur schnelle Antwort»: kein Angebot zur Recherche; was schon läuft oder fertig ist, bleibt sichtbar
    if (askResearchMode(state.settings) === "off" && sectionQuestion(st) && !to && !q && !bad) { const had = el.contains(doc.activeElement); el.hidden = true; noVerdict(); if (had) focusTitle(); return; }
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
      : running ? "Recherche läuft. Dein Abschnitt bleibt unverändert." : startable ? "Der Auftrag wartet in der Warteschlange. «Jetzt starten» startet den Task (braucht KI-Kontingent)." : q ? "Der Auftrag wartet: Der Task bearbeitet gerade einen anderen Auftrag." : provenHere() ? INFO_PROVEN : singleHere() ? (sectionQuestion(st) ? INFO_SINGLE_ASKED : INFO_SINGLE) : sectionQuestion(st) ? INFO_ASKED : INFO;
    // Urteil der Recherche über die schnelle Antwort
    // (nicht mehr, wenn der Abschnitt selbst neu und belegt geschrieben wurde: das Urteil galt der alten Antwort)
    const c = shownCheck(), hadFix = doc.activeElement === fix;
    if (!c) noVerdict();
    else if (verdict.hidden) { verdict.hidden = false; verdict.dataset.verdict = c.verdict; filling = true; setTimeout(() => { filling = false; fillVerdict(); }, 60); } // erst sichtbar, dann der Text: so sagt ein Vorleseprogramm das Urteil an
    else if (!filling) fillVerdict();
    hideFocused(doc, fix, !fixable(), el); if (hadFix && fix.hidden && !open.hidden) open.focus({ preventScroll: true });
    if (info.textContent !== line) info.textContent = line; // nur bei Änderung: Vorleseprogramme sagen den Stand einmal an
    progress.update();
    // Auftrag fertig: die Verbindungen einmal frisch lesen. Sie tragen das Ziel weiter, wenn der Auftrag aufgeräumt ist (auch aus einem anderen Fenster).
    const done = sectionJobs(state.queue, cur.id, key).find((x) => x.status === "done");
    if (done && asked !== done.id) { asked = done.id; store.listEdges?.({ fresh: true }).then((e) => { if (Array.isArray(e)) { state.edges = e; if (onLesson(cur)) update(); } }).catch(() => {}); }
  }
  // Aufruf beim Schrittwechsel: nur eine Abzweigung zeigt den Kasten.
  function show(i) {
    const s = lesson.steps?.[i], had = el.contains(doc.activeElement) && s !== st;
    if (!store.ready || cur.draft || !canResearchSection(lesson, s)) { st = null; group = []; }
    else {
      st = s; group = answerSteps(lesson.steps, s); key = sectionKey(s, lesson.steps); let from = s;
      // Folgeschritt einer Antwort (2b, 2c): Auftrag und Urteil der Frage hängen am ersten Schritt; ein älterer eigener Auftrag des Folgeschritts gilt weiter
      if (group[0] !== s && !sectionJobs(state.queue, cur.id, key).length && !target()) { from = group[0]; key = sectionKey(from, lesson.steps); }
      topic = sectionTopic(lesson, from); title.textContent = `Eigener Abschnitt: ${s.title}`; const q = sectionQuestion(s); asking.hidden = !q; askingText.textContent = q;
    }
    if (had) focusTitle(); // der Fokus bleibt in der Lektion, wenn der Kasten wechselt oder verschwindet
    update();
    // Eben angehängte Antwort auf eine Frage und Einstellung «automatisch»: der Auftrag entsteht von selbst (nur mit eingerichtetem Task, nie doppelt)
    const a = state.autoSection;
    if (a && (a.lesson !== cur.id || st?.branch?.id === a.id)) {
      state.autoSection = null;
      if (a.lesson === cur.id && st && askResearchMode(state.settings) === "auto" && sectionQuestion(st) && String(state.settings?.queueTask ?? "").trim() && !job() && !target() && !failed()) { auto = true; button.click(); }
    }
  }
  return { el, show, update };
}

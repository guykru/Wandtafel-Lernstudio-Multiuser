// Prüfungsziel mit Rückwärtsplan (Idee 10, 9.12.2026): Streifen unter «Heute» auf der Wandtafel (Modus «Lernen») und eigene Ansicht #ziel.
// Logik und Belege in goal.js; Daten in settings/goal (store.getGoal/saveGoal), in der Sicherung als «goal».
// Für alle, besonders mit ADHS oder Autismus: immer nur der nächste kleine Schritt und das Ende, nie eine lange Liste; freie Tage, keine Warnfarben.
import { cleanGoal, coverage, nextStep, phases, phaseAt, dayOf, daysBetween, GOAL_MINUTES, parseTopics, buildTopicsPrompt, readTopicsAnswer, buildMapPrompt, readMapAnswer, guessMap, applyMap } from "./goal.js";
import { flat } from "./explain.js";
import { hostOf } from "./lesson-links.js";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAMES = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const at = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const longDate = (s) => { const d = at(s); return `${DAY_NAMES[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
const shortDate = (s) => { const d = at(s); return `${d.getDate()}. ${MONTHS[d.getMonth()].slice(0, 3)}.`.replace("Mai.", "Mai"); };
export const PHASE = { new: "Neu lernen", buffer: "Puffer", firm: "Festigen", recall: "Nur abrufen", rest: "Frei", exam: "Prüfung" };
const PHASE_HINT = { new: "Fehlende Themen lernen, Abstände wachsen.", buffer: "Reserve für Verpasstes. Pläne werden oft zu knapp geschätzt.", firm: "Lektionen fertig machen, dann nur noch üben: alle Themen gemischt, schwächstes Thema zuerst.", recall: "Keine neuen Themen, nur Abrufen, täglich kurz.", rest: "Der Tag vor der Prüfung ist frei.", exam: "" };
const pctText = (x) => `${Math.round(x * 100)} %`;
const weightText = (t) => (t.hi ? (t.lo === t.hi ? `${t.hi} %` : `${t.lo}–${t.hi} %`) : "");

// Balken sicher / wackelig / offen: Muster statt nur Farbe, Text für Vorleseprogramme
export function coverBar(h, t) {
  const seg = (cls, f) => (f > 0 ? h("span", { class: `goal-seg ${cls}`, style: `flex-grow:${Math.round(f * 1000)}` }) : null);
  return h("div", { class: "goal-bar", role: "img", "aria-label": `${pctText(t.sure)} sicher, ${pctText(t.shaky)} wackelig, ${pctText(t.open)} offen` }, seg("sure", t.sure), seg("shaky", t.shaky), seg("open", t.open));
}
const legend = (h) => h("p", { class: "goal-legend meta" }, h("span", { class: "sure", text: "sicher abgerufen" }), h("span", { class: "shaky", text: "wackelig" }), h("span", { class: "open", text: "offen" }));

// Text des nächsten Schritts (für Streifen und Ansicht)
export function stepText(s, goal) {
  if (!s) return "";
  if (s.kind === "cards") { const cap = goal.minutes * 2; return s.count > cap ? `${s.count} fällige Karten aus dem Prüfungsstoff. Heute ${cap} davon (ca. ${goal.minutes} Min.), schwächstes Thema zuerst.` : `${s.count} ${s.count === 1 ? "fällige Karte" : "fällige Karten"} aus dem Prüfungsstoff, gemischt (ca. ${s.minutes} Min.).`; }
  if (s.kind === "lesson") return `Lektion «${s.title}» weiterlernen (Thema «${s.topic}»).`;
  if (s.kind === "create") return `Für «${s.topic}» gibt es noch keine Lektion. Erstelle eine.`;
  if (s.kind === "free") return "Heute ist ein freier Tag. Nichts zu tun.";
  if (s.kind === "rest") return "Morgen ist die Prüfung. Heute ist frei: Ausruhen gehört zum Plan.";
  if (s.kind === "exam") return "Heute ist die Prüfung. Viel Erfolg!";
  if (s.kind === "past") return "Die Prüfung ist vorbei. Setze ein neues Ziel oder lösche dieses.";
  return "Heute ist nichts fällig. Der nächste Schritt kommt von selbst.";
}

// Knopf zum nächsten Schritt (oder null)
function stepButton(ctx, s, primary = true) {
  const { h, openLesson, reviewAll, win } = ctx, cls = primary ? { class: "primary" } : {};
  if (s?.kind === "cards") return h("button", { type: "button", ...cls, "data-act": "goal-practice", text: "Jetzt üben", onclick: () => reviewAll(Object.assign(new Set(s.lessons), { rank: s.rank, limit: s.limit })) }); // Runde: nur Karten des Ziels, schwächstes Thema zuerst, höchstens Zeit pro Tag
  if (s?.kind === "lesson") return h("button", { type: "button", ...cls, "data-act": "goal-lesson", text: "Weiterlernen", onclick: () => openLesson(s.id, { play: true }) });
  if (s?.kind === "create") return h("button", { type: "button", ...cls, "data-act": "goal-create", text: "Lektion erstellen", onclick: () => prefillNew(ctx, s.topic) });
  if (s?.kind === "past") return h("button", { type: "button", ...cls, "data-act": "goal-edit", text: "Neues Ziel setzen", onclick: () => { win.location.hash = "#ziel"; } });
  return null;
}
// «Lektion erstellen»: zur Wandtafel, das Formular «Neue Lektion» mit dem Thema füllen; erstellt wird erst mit dem Knopf dort.
export function prefillNew({ doc, win }, topic) {
  if (win.location.hash !== "#karte") win.location.hash = "#karte";
  let n = 0;
  const fill = () => {
    const input = doc.getElementById("new-topic");
    if (!input) { if (++n < 40) win.setTimeout(fill, 50); return; }
    if (doc.getElementById("new-form")?.hidden) doc.querySelector('[data-act="new-lesson"]')?.click();
    input.value = topic; input.focus();
  };
  win.setTimeout(fill, 0);
}

// ---------- Streifen auf der Wandtafel ----------
// goal: bereinigtes Ziel oder null; lessons mit ihren Karten (cardsOf). Ohne Ziel nur ein kleiner Knopf «Prüfungsziel setzen».
export function renderGoalStrip(ctx, box, goal, lessons) {
  const { h, state, now, win } = ctx;
  if (!goal) { box.className = "goal-invite"; box.replaceChildren(h("button", { type: "button", "data-act": "goal-set", text: "Prüfungsziel setzen", onclick: () => { win.location.hash = "#ziel"; } }), h("span", { class: "meta", text: " Lernst du auf eine Prüfung hin? Die App plant rückwärts vom Termin." })); return; }
  const t = now(), today = dayOf(t), left = daysBetween(today, goal.date), s = nextStep(goal, lessons, state.progress, t);
  const cov = coverage(goal, lessons, state.progress, t, state.extras);
  const quiet = ["free", "rest", "exam", "past"].includes(s?.kind); // kein «Heute:» davor (sonst «Heute: Heute ist …»)
  const phase = phaseAt(phases(goal), today), until = phases(goal).find((p) => p.id === phase);
  box.className = "note goal-strip today-item";
  box.replaceChildren(
    h("div", { class: "goal-strip-head" },
      h("div", {}, h("h3", { class: "hand", id: "goal-head", text: "Prüfungsziel" }),
        h("p", { class: "goal-title" }, h("span", { translate: "no", text: goal.title }), " · ", h("span", { text: longDate(goal.date) })),
        h("p", { class: "meta" }, ...(goal.showDays && left > 0 ? [h("span", { text: left === 1 ? "Noch 1 Tag" : `Noch ${left} Tage` }), " · "] : []), h("span", { text: PHASE[phase] ? `Phase «${PHASE[phase]}»` : "" }), ...(until && phase !== "exam" && phase !== "rest" ? [" ", h("span", { text: `bis ${shortDate(until.to)}` })] : []))),
      h("div", { class: "goal-strip-cover" }, coverBar(h, { sure: cov.sure / 100, shaky: cov.shaky / 100, open: Math.max(0, 1 - (cov.sure + cov.shaky) / 100) }), h("span", { class: "meta", text: `${cov.sure} % des Stoffs sicher abgerufen` }))),
    h("p", { class: "goal-next" }, quiet ? null : h("b", { text: "Heute:" }), quiet ? null : " ", h("span", { text: stepText(s, goal) })),
    s?.kind === "free" || s?.kind === "rest" ? h("p", { class: "meta", text: "Fällige Karten weiter unten sind heute freiwillig." }) : "", // replaceChildren schreibt null sonst als Text
    h("p", { class: "controls" }, stepButton(ctx, s), h("a", { href: "#ziel", "data-act": "goal-open", text: "Plan und Abdeckung" })));
}

// Kasten für «Heute» auf der Wandtafel: liest das Ziel einmal je Aufbau, sobald der Modus «Lernen» gilt; redraw zeichnet «Heute» neu.
export function createGoalStrip(ctx, redraw) {
  const { h, store, safe, learnMode } = ctx, box = h("section", { id: "goal-box", "aria-label": "Prüfungsziel" });
  box.hidden = true; let goal = null, asked = false;
  const draw = (lessons) => {
    if (!asked && learnMode()) { asked = true; safe(() => store.getGoal(), null).then((g) => { goal = g; if (g && box.isConnected) redraw(); }); }
    box.hidden = !learnMode() || (!goal && lessons.length === 0);
    if (!box.hidden) renderGoalStrip(ctx, box, goal, lessons.filter((l) => l.audience !== "kids"));
  };
  return { box, draw };
}

// ---------- Ansicht #ziel ----------
export async function showGoal(ctx, { edit = false, focus = null } = {}) {
  const { h, view, store, state, safe, allLessons, cardsOf, now, win } = ctx;
  const goal = await safe(() => store.getGoal(), null);
  if ((win.location.hash || "") !== "#ziel") return; // inzwischen anderswo
  const lessons = allLessons().filter((l) => l.audience !== "kids").map((l) => ({ ...l, cards: cardsOf(l) }));
  state.progress = (await safe(() => store.listProgress({ fresh: true }), null)) ?? state.progress;
  if (!goal || edit) return renderForm(ctx, goal, lessons);
  const t = now(), today = dayOf(t), list = phases(goal), phase = phaseAt(list, today), left = daysBetween(today, goal.date);
  const cov = coverage(goal, lessons, state.progress, t, state.extras);
  const s = nextStep(goal, lessons, state.progress, t), byId = new Map(lessons.map((l) => [l.id, l]));
  const msg = h("p", { class: "msg", role: "status" });
  // Nach dem Speichern bleibt der Fokus auf dem gedrückten Knopf (wiedergefunden über data-act und Wert; Regel «Fokus geht nicht verloren»)
  const save = async (patch, ev) => { const el = ev?.currentTarget ?? ev?.target, keep = el ? { act: el.getAttribute("data-act"), day: el.getAttribute("data-day"), nth: byAct(view, el.getAttribute("data-act")).indexOf(el) } : null;
    try { await store.saveGoal({ ...goal, ...patch }); await showGoal(ctx, { focus: keep }); } catch (e) { msg.textContent = e?.message ?? "Speichern ist fehlgeschlagen."; } };
  // Abdeckung je Thema
  const topics = cov.topics.map((tp) => h("div", { class: "goal-topic" },
    h("div", { class: "goal-topic-head" }, h("span", { class: "goal-topic-name", translate: "no", text: tp.title }), h("span", { class: "meta", text: weightText(tp) })),
    coverBar(h, tp),
    h("div", { class: "goal-topic-lessons" }, ...tp.lessons.map((id) => h("button", { type: "button", class: "chip goal-chip", "data-act": "goal-open-lesson", "data-id": id, translate: "no", text: flat(byId.get(id)?.title ?? id), onclick: () => ctx.openLesson(id, { play: false }) })),
      ...(tp.lessons.length ? [] : [h("span", { class: "meta", text: "Noch keine Lektion." }), h("button", { type: "button", "data-act": "goal-create", text: "Lektion erstellen", onclick: () => prefillNew(ctx, tp.title) })]))));
  // Plan als Zeitleiste: jede Phase mit Datum und kurzem Satz, die heutige markiert
  const plan = h("ol", { class: "goal-plan" }, ...list.map((p) => { const n = daysBetween(p.from, p.to); return h("li", { class: `goal-phase ${p.id}${p.id === phase ? " now" : ""}`, ...(p.id === phase ? { "aria-current": "step" } : {}) },
    h("span", { class: "goal-phase-date", text: shortDate(p.from) }),
    h("span", { class: "goal-phase-main" }, h("b", { text: PHASE[p.id] }), p.id !== "exam" ? h("span", { class: "goal-phase-len", text: n === 1 ? " · 1 Tag" : ` · ${n} Tage` }) : null, p.id === phase ? h("span", { class: "goal-now", text: "heute" }) : null,
      PHASE_HINT[p.id] ? h("span", { class: "goal-phase-hint", text: PHASE_HINT[p.id] }) : null)); }));
  const dayBtn = (d) => h("button", { type: "button", class: "goal-day", "data-act": "goal-rest", "data-day": String(d), "aria-label": DAY_NAMES[d], "aria-pressed": goal.rest.includes(d) ? "true" : "false", text: DAYS[d], onclick: (ev) => { if (!goal.rest.includes(d) && goal.rest.length >= 5) { msg.textContent = "Höchstens 5 freie Tage: mindestens zwei Lerntage pro Woche."; return; } save({ rest: goal.rest.includes(d) ? goal.rest.filter((x) => x !== d) : [...goal.rest, d] }, ev); } });
  let sure = false;
  const del = h("button", { type: "button", "data-act": "goal-delete", text: "Ziel löschen", onblur: () => { if (sure) { sure = false; del.textContent = "Ziel löschen"; } }, onclick: async () => { if (!sure) { sure = true; del.textContent = "Wirklich löschen? Nochmals klicken"; msg.textContent = "Wirklich löschen? Nochmals auf den Knopf klicken."; return; } try { await store.saveGoal(null); win.location.hash = "#karte"; } catch (e) { msg.textContent = e?.message ?? "Löschen ist fehlgeschlagen."; } } });
  view.replaceChildren(h("div", { class: "goal-view" },
    h("p", { class: "goal-back" }, h("a", { href: "#karte", text: "← Wandtafel" })),
    h("h2", { class: "goal-h1", tabindex: "-1" }, h("span", { text: "Prüfungsziel: " }), h("span", { translate: "no", text: goal.title })),
    h("p", { class: "meta" }, h("span", { text: `Prüfung am ${longDate(goal.date)}` }), ...(goal.showDays && left > 0 ? [" · ", h("span", { text: left === 1 ? "noch 1 Tag" : `noch ${left} Tage` })] : [])),
    h("section", { class: "goal-card goal-wide", "aria-labelledby": "goal-next-h" }, h("h3", { class: "hand", id: "goal-next-h", text: "Nächster Schritt" }),
      h("p", { class: "goal-next" }, h("span", { text: stepText(s, goal) })), h("p", { class: "controls" }, stepButton(ctx, s))),
    h("section", { class: "goal-card", "aria-labelledby": "goal-cover-h" }, h("div", { class: "goal-card-head" }, h("h3", { class: "hand", id: "goal-cover-h", text: "Abdeckung" }), h("span", { class: "meta", text: `${cov.sure} % sicher (gewichtet)` })),
      ...topics, legend(h),
      h("p", { class: "meta", text: "Zählt nur, was du beim Abrufen gewusst hast, nicht wie oft du etwas angesehen hast. «Sicher» heisst: mindestens dreimal in Folge mit wachsendem Abstand gewusst." }),
      goal.fromAi ? h("p", { class: "meta", text: "Die Themen stammen aus KI-Wissen. Vergleiche sie mit der offiziellen Seite der Prüfung." }) : null,
      goal.source ? h("p", { class: "meta" }, h("span", { text: "Quelle der Themen:" }), " ", ...sourceLink(h, goal.source)) : null),
    h("section", { class: "goal-card", "aria-labelledby": "goal-plan-h" }, h("h3", { class: "hand", id: "goal-plan-h", text: `Plan rückwärts vom ${shortDate(goal.date)}` }), plan,
      h("p", { class: "meta", text: "Die Abstände wachsen wie immer (1, 3, 7 Tage …), aber nie über etwa ein Sechstel bis ein Drittel der Zeit bis zur Prüfung. Jede Karte kommt spätestens in der letzten Woche nochmals." })),
    h("section", { class: "goal-card", "aria-labelledby": "goal-opts-h" }, h("h3", { class: "hand", id: "goal-opts-h", text: "So zeigt der Plan" }),
      h("label", { class: "check" }, h("input", { type: "checkbox", "data-act": "goal-days", ...(goal.showDays ? { checked: true } : {}), onchange: (ev) => save({ showDays: ev.target.checked }, ev) }), " ", h("span", { text: "Tage bis zur Prüfung anzeigen" })),
      h("p", { class: "goal-field-label", text: "Freie Tage" }), h("div", { class: "goal-days", role: "group", "aria-label": "Freie Tage" }, ...WEEK.map(dayBtn)),
      h("p", { class: "goal-field-label", text: "Zeit pro Tag" }), h("div", { class: "goal-days", role: "group", "aria-label": "Zeit pro Tag" }, ...GOAL_MINUTES.map((m) => h("button", { type: "button", class: "goal-day wide", "data-act": "goal-minutes", "aria-pressed": goal.minutes === m ? "true" : "false", text: `${m} Min.`, onclick: (ev) => save({ minutes: m }, ev) }))),
      h("p", { class: "controls" }, h("button", { type: "button", "data-act": "goal-edit", text: "Ziel ändern", onclick: () => showGoal(ctx, { edit: true }) }), del), msg),
    h("details", { class: "goal-card goal-wide goal-why" }, h("summary", { text: "Warum so? Die Belege" }), h("ul", {},
      ...[["Der beste Abstand hängt vom Termin ab: bei 1 Woche etwa 20–40 %, bei 1 Jahr 5–10 % der Zeit bis zum Test. Untersucht wurde ein Abstand zwischen zwei Lernsitzungen; die App nutzt das nur als Obergrenze.", "Cepeda, Vul, Rohrer, Wixted & Pashler 2008, Psychological Science 19(11)"],
        ["Abrufen hält länger als Wiederlesen. Darum zählt die Abdeckung nur Abrufe.", "Roediger & Karpicke 2006, Psychological Science 17(3)"],
        ["Selbsturteile fallen oft zu gut aus. Auch «Gewusst» ist ein Selbsturteil: Vergleiche deine Antwort ehrlich mit der Lösung, am besten schriftlich.", "Dunlosky & Rawson 2012, Learning and Instruction 22(4)"],
        ["Gemischtes Üben hilft, Aufgabentypen auseinanderzuhalten. Belegt für Mathematik-Aufgaben, hier auf Themen übertragen.", "Rohrer & Taylor 2007, Instructional Science 35(6)"],
        ["Pläne werden oft zu knapp geschätzt. Darum gibt es eine Woche Puffer.", "Buehler, Griffin & Ross 1994, Journal of Personality and Social Psychology 67(3)"],
        ["Abrufen hilft Studierenden mit ADHS gleich gut wie ohne. Darum dieselbe Methode für alle.", "Knouse, Rawson, Vaughn & Dunlosky 2016, Clinical Psychological Science 4(1); Minear et al. 2023, Frontiers in Psychology 14"],
        ["Immer nur ein nächster Schritt, ein sichtbares Ende und freie Tage: hilft allen, besonders mit ADHS oder Autismus. Das ist abgeleitet, nicht eigens für Prüfungspläne geprüft.", ""]]
        .map(([a, b]) => h("li", {}, h("span", { text: a }), b ? " " : null, b ? h("i", { translate: "no", text: b }) : null))))));
  const back = focus ? byAct(view, focus.act).find((el, i) => (focus.day !== null ? el.getAttribute("data-day") === focus.day : i === focus.nth)) : null;
  (back ?? view.querySelector(".goal-h1"))?.focus?.({ preventScroll: true });
}
// Knöpfe einer Aktion, ohne Selektor aus Daten (tests/sicherheit.test.js)
const byAct = (root, act) => [...root.querySelectorAll("[data-act]")].filter((el) => el.getAttribute("data-act") === act);
// Link auf die Quelle: Titel und, sichtbar daneben, der Hostname (ein Titel allein könnte eine fremde Seite als offizielle ausgeben)
function sourceLink(h, src) {
  if (!src?.url) return [h("span", { translate: "no", text: src?.title ?? "" })];
  return [h("a", { href: src.url, target: "_blank", rel: "noopener noreferrer", translate: "no", text: src.title || src.url }), " ", h("span", { class: "meta", translate: "no", text: `(${hostOf(src.url)})` })];
}

// ---------- Ziel setzen oder ändern ----------
function renderForm(ctx, goal, lessons) {
  const { h, view, store, sample, now, win } = ctx;
  const msg = h("p", { class: "msg", role: "status" });
  const nameErr = h("p", { id: "goal-name-err", class: "goal-err" }), dateErr = h("p", { id: "goal-date-err", class: "goal-err" });
  // Fehler neben dem Feld, mit aria-invalid und aria-describedby (Vorleseprogramme)
  const fail = (field, box, t) => { field.setAttribute("aria-invalid", "true"); field.setAttribute("aria-describedby", box.id); box.textContent = t; msg.textContent = t; field.focus(); };
  const ok = (field, box) => { field.removeAttribute("aria-invalid"); box.textContent = ""; };
  const name = h("input", { id: "goal-name", type: "text", maxlength: "120", value: goal?.title ?? "", placeholder: "z. B. AZ-140 oder Abschlussprüfung Mathematik" });
  const date = h("input", { id: "goal-date", type: "date", value: goal?.date ?? "", min: dayOf(now()) });
  let minutes = goal?.minutes ?? 15, rest = goal?.rest ?? [0], source = goal?.source ?? null, fromAi = goal?.fromAi ?? false;
  const toggles = (vals, on, label, set, fmt) => h("div", { class: "goal-days", role: "group", "aria-label": label }, ...vals.map((v) => h("button", { type: "button", class: "goal-day" + (fmt ? " wide" : ""), "aria-pressed": on(v) ? "true" : "false", text: fmt ? fmt(v) : DAYS[v], onclick: (ev) => { set(v); for (const b of ev.target.parentNode.children) b.setAttribute("aria-pressed", on(vals[[...ev.target.parentNode.children].indexOf(b)]) ? "true" : "false"); } })));
  const minBox = toggles(GOAL_MINUTES, (m) => m === minutes, "Zeit pro Tag", (m) => { minutes = m; }, (m) => `${m} Min.`);
  const restBox = toggles(WEEK, (d) => rest.includes(d), "Freie Tage", (d) => { rest = rest.includes(d) ? rest.filter((x) => x !== d) : rest.length < 5 ? [...rest, d] : rest; });
  const text = h("textarea", { id: "goal-topics", rows: "6", placeholder: "Ein Thema pro Zeile, Gewicht in Klammern, z. B.\nInfrastruktur planen und umsetzen (40–45 %)" });
  text.value = (goal?.topics ?? []).map((t) => `${t.title}${weightText(t) ? ` (${weightText(t)})` : ""}`).join("\n");
  const srcNote = h("p", { class: "meta goal-src" });
  const showSource = () => { srcNote.replaceChildren(...(fromAi ? [h("span", { text: "Aus KI-Wissen, nicht geprüft. Vergleiche mit der offiziellen Seite. " })] : []), ...(source?.url ? [h("span", { text: "Offizielle Seite: " }), ...sourceLink(h, source)] : [])); };
  showSource();
  // Zuordnung: je Lektion ein Auswahlfeld mit den Themen (nach Titel gemerkt, damit Änderungen an der Liste die Wahl behalten)
  const chosen = new Map(); for (const t of goal?.topics ?? []) for (const id of t.lessons) chosen.set(id, t.title);
  const mapBox = h("div", { class: "goal-map" }), mapCount = h("p", { class: "meta", "aria-live": "polite" });
  const filter = h("input", { id: "goal-filter", type: "search", maxlength: "80", placeholder: "Lektionen filtern", "aria-label": "Lektionen filtern" });
  let lastTitles = (goal?.topics ?? []).map((t) => t.title);
  const drawMap = () => {
    const topics = parseTopics(text.value), titles = new Set(topics.map((t) => t.title));
    // Gleiche Anzahl Zeilen, nur umbenannt: die Zuordnung folgt der Zeile
    if (topics.length === lastTitles.length) for (const [id, old] of chosen) if (!titles.has(old) && lastTitles.includes(old)) chosen.set(id, topics[lastTitles.indexOf(old)].title);
    lastTitles = topics.map((t) => t.title);
    const q = filter.value.trim().toLowerCase(), hit = lessons.filter((l) => !q || flat(l.title ?? "").toLowerCase().includes(q));
    const shown = [...hit.filter((l) => chosen.has(l.id)), ...hit.filter((l) => !chosen.has(l.id))].slice(0, 200); // zugeordnete zuerst
    mapCount.textContent = !lessons.length ? "" : `${chosen.size} von ${lessons.length} Lektionen zugeordnet${hit.length > 200 ? ". Es stehen nur 200 da; filtere, um weitere zu finden." : "."}`;
    mapBox.replaceChildren(...(!lessons.length ? [h("p", { class: "meta", text: "Noch keine Lektionen. Du kannst das Ziel trotzdem speichern und später Lektionen erstellen." })] : topics.length ? shown.map((l) => {
      const sel = h("select", { "data-act": "goal-map", "data-id": l.id, "aria-label": `Thema für ${flat(l.title ?? "")}` }, h("option", { value: "", text: "gehört nicht dazu" }), ...topics.map((t) => h("option", { value: t.title, translate: "no", text: t.title })));
      sel.value = titles.has(chosen.get(l.id)) ? chosen.get(l.id) : ""; sel.addEventListener("change", () => { if (sel.value) chosen.set(l.id, sel.value); else chosen.delete(l.id); drawMissing(); mapCount.textContent = `${chosen.size} von ${lessons.length} Lektionen zugeordnet.`; });
      return h("div", { class: "goal-map-row" }, h("span", { class: "goal-map-title", translate: "no", text: flat(l.title ?? "") }), sel);
    }) : [h("p", { class: "meta", text: "Zuerst die Themen eintragen." })]));
    drawMissing();
  };
  const missing = h("p", { class: "meta goal-missing" });
  const drawMissing = () => { const topics = parseTopics(text.value), used = new Set(chosen.values()), gap = topics.filter((t) => !used.has(t.title)); missing.replaceChildren(...(gap.length ? [h("b", { text: "Ohne Lektion: " }), h("span", { translate: "no", text: gap.map((t) => t.title).join(", ") })] : [])); };
  text.addEventListener("change", drawMap); filter.addEventListener("input", drawMap);
  const busy = (b, on) => { b.setAttribute("aria-disabled", on ? "true" : "false"); };
  const propose = h("button", { type: "button", "data-act": "goal-propose", text: "Themen vorschlagen (KI-Wissen)", onclick: async () => {
    if (propose.getAttribute("aria-disabled") === "true") return;
    const exam = name.value.trim(); if (!exam) { msg.textContent = "Trag zuerst den Namen der Prüfung ein."; name.focus(); return; }
    if (!sample) { msg.textContent = "Die KI ist hier nicht verfügbar. Trag die Themen selbst ein."; return; }
    busy(propose, true); msg.textContent = "Die KI sucht die Themen …";
    try {
      const r = readTopicsAnswer((await sample(buildTopicsPrompt(exam, ctx.contentLanguage?.() ?? "de"), { modelTier: "default", cache: false, usage: "Prüfungsziel" }))?.text);
      if (!r?.topics.length) { msg.textContent = "Die KI kennt diese Prüfung nicht sicher. Trag die Themen selbst ein, am besten von der offiziellen Seite."; return; }
      text.value = r.topics.map((t) => `${t.title}${weightText(t) ? ` (${weightText(t)})` : ""}`).join("\n"); source = r.source ?? null; fromAi = true; showSource(); drawMap();
      msg.textContent = "Themen eingetragen. Prüf sie mit der offiziellen Seite.";
    } catch { msg.textContent = "Die KI hat nicht geantwortet. Versuch es nochmals oder trag die Themen selbst ein."; } finally { busy(propose, false); }
  } });
  text.addEventListener("input", () => { if (fromAi) { fromAi = false; showSource(); } }); // selbst geändert: nicht mehr «aus KI-Wissen»
  const assign = h("button", { type: "button", "data-act": "goal-assign", text: "Zuordnen lassen (KI)", onclick: async () => {
    if (assign.getAttribute("aria-disabled") === "true") return;
    const topics = parseTopics(text.value); if (!topics.length) { msg.textContent = "Zuerst die Themen eintragen."; return; }
    const apply = (map) => { chosen.clear(); for (const [lid, tid] of Object.entries(map)) { const t = topics.find((x) => x.id === tid); if (t) chosen.set(lid, t.title); } drawMap(); };
    if (!sample) { apply(guessMap(topics, lessons)); msg.textContent = "Nach gleichen Wörtern zugeordnet. Prüf die Auswahl."; return; }
    busy(assign, true); msg.textContent = "Die KI ordnet zu …";
    try { const map = readMapAnswer((await sample(buildMapPrompt(topics, lessons), { modelTier: "default", cache: false, usage: "Prüfungsziel" }))?.text, topics, lessons); apply(map ?? guessMap(topics, lessons)); msg.textContent = map ? "Zugeordnet. Du kannst jede Zuordnung ändern." : "Nach gleichen Wörtern zugeordnet. Prüf die Auswahl."; }
    catch { apply(guessMap(topics, lessons)); msg.textContent = "Die KI hat nicht geantwortet. Nach gleichen Wörtern zugeordnet; prüf die Auswahl."; } finally { busy(assign, false); }
  } });
  const saveBtn = h("button", { type: "button", class: "primary", "data-act": "goal-save", text: "Ziel speichern", onclick: async () => {
    const topics = parseTopics(text.value), d = date.value;
    ok(name, nameErr); ok(date, dateErr);
    if (!name.value.trim()) return fail(name, nameErr, "Trag den Namen der Prüfung ein.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < dayOf(now())) return fail(date, dateErr, "Wähl ein Datum ab heute.");
    const map = {}; for (const [lid, title] of chosen) { const t = topics.find((x) => x.title === title); if (t) map[lid] = t.id; }
    const start = goal && goal.date === d && goal.start <= d ? goal.start : dayOf(now()); // gleicher Termin: die Phasen bleiben, wo sie waren
    try { await store.saveGoal(cleanGoal({ title: name.value, date: d, start, minutes, rest, topics: applyMap(topics, map), ...(source ? { source } : {}), fromAi, showDays: goal?.showDays ?? true, updatedAt: now().toISOString() })); await showGoal(ctx); }
    catch (e) { msg.textContent = e?.message ?? "Speichern ist fehlgeschlagen."; }
  } });
  view.replaceChildren(h("div", { class: "goal-view" },
    h("p", { class: "goal-back" }, h("a", { href: "#karte", text: "← Wandtafel" })),
    h("h2", { class: "goal-h1", tabindex: "-1", text: goal ? "Prüfungsziel ändern" : "Prüfungsziel setzen" }),
    h("p", { class: "meta", text: "Freiwillig. Ohne Ziel bleibt alles wie bisher. Die App plant rückwärts vom Termin und zeigt, welche Themen sitzen." }),
    h("section", { class: "goal-card" }, h("h3", { class: "hand", text: "1 · Ziel und Termin" }),
      h("label", { class: "goal-field", for: "goal-name" }, h("span", { text: "Prüfung" })), name, nameErr,
      h("label", { class: "goal-field", for: "goal-date" }, h("span", { text: "Datum" })), date, dateErr,
      h("p", { class: "goal-field-label", text: "Zeit pro Tag" }), minBox, h("p", { class: "goal-field-label", text: "Freie Tage" }), restBox,
      h("p", { class: "meta", text: "Ab 4 Wochen vor dem Termin plant die App eine Woche Puffer ein. Der Tag vor der Prüfung ist immer frei." })),
    h("section", { class: "goal-card" }, h("h3", { class: "hand", text: "2 · Prüfungsthemen" }),
      h("label", { class: "goal-field", for: "goal-topics" }, h("span", { text: "Themen (eintippen oder von der offiziellen Seite einfügen)" })), text,
      h("p", { class: "controls" }, propose), srcNote),
    h("section", { class: "goal-card goal-wide" }, h("h3", { class: "hand", text: "3 · Lektionen den Themen zuordnen" }),
      h("p", { class: "controls" }, assign), ...(lessons.length > 8 ? [filter] : []), mapCount, mapBox, missing,
      h("p", { class: "controls" }, saveBtn, goal ? h("button", { type: "button", "data-act": "goal-cancel", text: "Abbrechen", onclick: () => showGoal(ctx) }) : h("a", { href: "#karte", text: "Abbrechen" })), msg)));
  drawMap();
  view.querySelector(".goal-h1")?.focus?.({ preventScroll: true });
}

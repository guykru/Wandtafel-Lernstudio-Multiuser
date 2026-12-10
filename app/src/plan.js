// «Wenn–dann-Plan» (Lernideen Paket 1, Idee 9, Modus «Lernen»): Am Ende einer Lektion: «Wann und wo wiederholst du das?»
// Der Plan steht danach in der Zeile «Heute». Keine Erinnerung, die drängt; überspringbar, ein Satz.
// Beleg: Gollwitzer & Sheeran 2006, Advances in Experimental Social Psychology 38 (Meta-Analyse, mittlere bis grosse Wirkung auf die Zielerreichung);
// Gawrilow & Gollwitzer 2008, Cognitive Therapy and Research 32(2) (Kinder mit ADHS). Belegt für Verhalten allgemein, nicht eigens für Lernen.
import { PLAN_WHEN, PLAN_WHERE, setPlan } from "./extras.js";
import { calendarDays } from "./days.js";
import { daysText } from "./fade.js";

const SENTENCE = { tonight: "heute Abend", morning: "morgen nach dem Kaffee", weekend: "am Wochenende", laptop: "am Laptop", commute: "unterwegs", home: "zu Hause" };
export const PLAN_STALE_DAYS = 14; // danach verschwindet der Plan von selbst aus «Heute»
const two = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const parseDay = (k) => { const [y, m, d] = String(k).split("-").map(Number); return new Date(y, m - 1, d); };

// Kalendertag (Ortszeit), ab dem der Plan gilt: heute Abend = heute, morgen = morgen, Wochenende = der nächste Samstag (am Wochenende: heute).
export function planDay(when, now) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (when === "morning") d.setDate(d.getDate() + 1);
  else if (when === "weekend") { const wd = d.getDay(); if (wd !== 0 && wd !== 6) d.setDate(d.getDate() + (6 - wd)); }
  return dayKey(d);
}
export const makePlan = (when, where, now) => ({ when, where, day: planDay(when, now), at: now.toISOString() });
export const planText = (plan) => `${SENTENCE[plan?.when] ?? ""}, ${SENTENCE[plan?.where] ?? ""}`.replace(/^, |, $/g, "");

// Satz je nach Tag: am Planungstag «heute nach dem Kaffee», später «war gestern geplant» (der Satz von damals wäre sonst falsch).
const TODAY = { tonight: "heute Abend", morning: "heute nach dem Kaffee", weekend: "am Wochenende" };
export function planTextAt(plan, now) {
  const since = calendarDays(parseDay(plan.day), now);
  return since <= 0 ? `${TODAY[plan.when] ?? ""}, ${SENTENCE[plan.where] ?? ""}` : `war ${daysText(since)} geplant, ${SENTENCE[plan.where] ?? ""}`;
}
// Gilt der Plan noch? Tag erreicht ist keine Bedingung hier; erledigt = seit dem Plan, am oder nach dem Plantag wieder gelernt; abgelaufen = über 14 Tage.
export function planOpen(plan, prog, now) {
  if (!plan || !/^\d{4}-\d{2}-\d{2}$/.test(plan.day ?? "")) return false;
  const since = calendarDays(parseDay(plan.day), now);
  if (since > PLAN_STALE_DAYS) return false;
  const visit = Date.parse(prog?.lastVisit ?? ""), set = Date.parse(plan.at ?? "");
  return !(Number.isFinite(visit) && Number.isFinite(set) && visit > set && visit >= parseDay(plan.day).getTime()); // ein Blick vor dem Plantag erledigt ihn nicht
}
const fromText = (plan, now) => (calendarDays(now, parseDay(plan.day)) === 1 ? "morgen" : (([, m, d]) => `${Number(d)}.${Number(m)}.`)(plan.day.split("-")));

// Pläne, die in «Heute» stehen: Tag erreicht und noch offen (planOpen). Neueste Tage zuerst, höchstens 5.
export function plansDue(lessons, extras, progress, now) {
  const out = [];
  for (const l of lessons ?? []) {
    const plan = extras?.[l.id]?.plan;
    if (!planOpen(plan, progress?.[l.id], now) || calendarDays(parseDay(plan.day), now) < 0) continue;
    out.push({ id: l.id, title: String(l.title ?? ""), plan, text: planTextAt(plan, now), day: plan.day });
  }
  return out.sort((a, b) => b.day.localeCompare(a.day) || a.title.localeCompare(b.title, "de")).slice(0, 5);
}

// Zeile «Heute»: je Plan Lektion, Satz, «Öffnen» und «Plan löschen».
export function renderPlans(h, box, items, { open, clear }) {
  box.hidden = items.length === 0;
  box.replaceChildren(...items.map((it) => h("p", { class: "plan-row" },
    h("span", { class: "meta", text: "Dein Plan:" }), " ", h("span", { translate: "no", text: it.title }), " ", h("span", { class: "meta", text: `wiederholen, ${it.text}` }), " ",
    h("button", { type: "button", "data-act": "plan-open", "data-id": `plan-open:${it.id}`, text: "Öffnen", "aria-label": `Öffnen: ${it.title}`, onclick: () => open(it.id) }), " ",
    h("button", { type: "button", "data-act": "plan-clear", "data-id": `plan-clear:${it.id}`, text: "Plan löschen", "aria-label": `Plan löschen: ${it.title}`, onclick: () => clear(it.id) }))));
}

// Block am Ende der Lektion. ctx: h, now, extrasOf, changeExtras. Zwei Reihen Knöpfe (aria-pressed, Häkchen), «Speichern», «Überspringen».
export function planBlock(ctx, lesson, { onChange = () => {} } = {}) {
  const { h, now, extrasOf, changeExtras, state } = ctx;
  const box = h("div", { class: "plan-block", role: "group", "aria-label": "Wenn–dann-Plan" });
  let when = null, where = null;
  const msg = h("p", { class: "meta", role: "status" });
  const chips = (list, get, set) => h("div", { class: "pq-chips plan-chips" }, ...list.map(([key, label]) => {
    const b = h("button", { type: "button", class: "chip", "aria-pressed": "false", "data-act": `plan-${key}`, text: label });
    b.addEventListener("click", () => { set(get() === key ? null : key); for (const o of b.parentElement.children) o.setAttribute("aria-pressed", String(o === b && get() === key)); save.disabled = !(when && where); });
    return b;
  }));
  const save = h("button", { type: "button", class: "primary", "data-act": "plan-save", text: "Speichern", disabled: "" });
  const draw = () => {
    const plan = extrasOf(lesson.id).plan;
    if (planOpen(plan, state?.progress?.[lesson.id], now())) { // ein erledigter oder abgelaufener Plan zeigt wieder die Auswahl
      const today = calendarDays(parseDay(plan.day), now()) >= 0; // der Plantag ist erreicht: der Plan steht schon in «Heute»
      box.replaceChildren(h("p", { class: "meta", role: "status", text: today ? `Dein Plan: ${planTextAt(plan, now())}. Er steht in der Zeile «Heute».` : `Dein Plan: ${planText(plan)}. Er steht ab ${fromText(plan, now())} in der Zeile «Heute».` }),
        h("div", { class: "controls" }, h("button", { type: "button", "data-act": "plan-change", text: "Ändern", onclick: () => { Promise.resolve(changeExtras(lesson.id, (x) => setPlan(x, null))).then(() => { onChange(); draw(); box.querySelector("button")?.focus?.(); }, () => {}); } })));
      return;
    }
    when = where = null; save.disabled = true;
    const skip = h("button", { type: "button", "data-act": "plan-skip", text: "Überspringen", onclick: () => { box.hidden = true; const head = box.parentElement?.querySelector("#lesson-end-head"); head?.setAttribute("tabindex", "-1"); head?.focus?.(); } }); // der Knopf mit dem Fokus verschwindet: der Fokus geht auf die Überschrift der Karte
    save.onclick = async () => {
      if (!when || !where) return;
      try { await changeExtras(lesson.id, (x) => setPlan(x, makePlan(when, where, now()))); } catch { msg.textContent = "Der Plan konnte nicht gespeichert werden."; return; }
      onChange(); draw(); box.querySelector("button")?.focus?.();
    };
    box.replaceChildren(h("h4", { class: "hand", text: "Wann und wo wiederholst du das?" }),
      h("p", { class: "meta", text: "Ein fester Anlass macht das Beginnen einfacher. Du kannst überspringen." }),
      h("p", { class: "meta", text: "Wann" }), chips(PLAN_WHEN, () => when, (v) => { when = v; }),
      h("p", { class: "meta", text: "Wo" }), chips(PLAN_WHERE, () => where, (v) => { where = v; }),
      h("div", { class: "controls" }, save, skip), msg);
  };
  draw();
  return { box, draw };
}

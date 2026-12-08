import { hostOf } from "./lesson-links.js";
import { cleanReason } from "./schema.js";
import { mainCount } from "./branch-view.js";
// Kopf der Lektion (Variante B, 30.11.2026): Angaben als kleine Abzeichen in einer Zeile.
// «Recherchiert» / «Schnellversion» steht weiter oben rechts; hier nur, was das Abzeichen nicht sagt.
export function headPills(ctx, lesson, { quick, own }) {
  const { h, formatDate } = ctx;
  // Nach einer Änderungsprüfung «unverändert» (4.12.2026): das Datum der Prüfung steht neben dem Stand.
  const confirmed = /^\d{4}-\d{2}-\d{2}$/.test(lesson.confirmedAt ?? "") && lesson.confirmedAt > (lesson.asOf ?? "") ? ` · geprüft am ${formatDate(lesson.confirmedAt)}, unverändert` : "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(lesson.asOf ?? "") ? h("span", { id: "lesson-date", class: "pill", text: `Stand ${formatDate(lesson.asOf)}${confirmed}` }) : null;
  const source = null; // «Aus Website (ungeprüft)» steht seit Prüfung 10 als Abzeichen neben dem Titel
  const plan = h("span", { id: "lesson-plan", class: "pill" });
  const showPlan = () => {
    const words = lesson.steps.reduce((n, st) => n + st.lines.reduce((m, l) => m + l.text.split(/\s+/).filter(Boolean).length, 0), 0), minutes = Math.max(1, Math.round(words / 2.3 / 60));
    const main = mainCount(lesson); // ohne Abzweigungen, wie der Schrittzähler (neunte Prüfung, D9)
    plan.textContent = `${main} ${main === 1 ? "Schritt" : "Schritte"} · ~${minutes} Min.`;
  };
  showPlan();
  // Fand die Recherche keine vertrauenswürdige Quelle, sagt die Lektion das ausdrücklich (statt «Schnellversion»).
  const age = lesson.unverified ? h("span", { id: "lesson-age", class: "pill warn", text: "Nicht belegt: keine vertrauenswürdige Quelle gefunden" })
    : !own && (quick || lesson.cloud) ? h("span", { id: "lesson-age", class: "pill warn", text: lesson.downgraded ? "Keine gültige Quelle: gilt als Schnellversion" : quick ? "Schnellversion: evtl. veraltet" : "Cloud-Thema: ändert sich oft" }) : null;
  return { date, source, plan, showPlan, age, reason: changedBadge(ctx, lesson) };
}

// Reiter «Quellen» und «In der Praxis» im Kopf (Mockup «weitere Teile» 2): der Inhalt einer Klappe kommt in eine Tafel,
// damit er offen unter der ganzen Reiterzeile steht (CSS: details[open] { display: contents }). Nur nach dem Aufbau aufrufen.
export function linkPanel(h, details) {
  if (!details) return details;
  details.appendChild(h("div", { class: "links-panel" }, ...[...details.children].filter((c) => c.tagName !== "SUMMARY")));
  return details;
}

// «Inhalt»: klappt das Inhaltsverzeichnis der Schritte zu und auf. Die Wahl bleibt (Einstellung tocShown; anfangs zu).
export function tocToggle(ctx, stepList) {
  const { h, state, keepSetting, win } = ctx;
  const btn = h("button", { type: "button", class: "pill toc-toggle", "data-act": "toc", "aria-controls": "steps", text: "Inhalt" });
  // toc-closed am Wurzelelement: schmal bleibt dann der Schrittzähler in der Bedienleiste sichtbar (sonst wüsste man nicht, wo man ist).
  const set = (open) => { stepList.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); ctx.doc?.documentElement.classList.toggle("toc-closed", !open); };
  // Schmal (unter 600 px) beginnt es zu, damit die Tafel gleich sichtbar ist; wer es in dieser Sitzung öffnet, behält es offen.
  const narrow = (win?.innerWidth ?? 1200) < 600;
  set(narrow ? !!state.tocNarrowOpen : state.settings?.tocShown === true);
  btn.addEventListener("click", () => { const open = stepList.hidden; set(open); if (narrow) state.tocNarrowOpen = open; else keepSetting({ tocShown: open }); });
  return btn;
}

// Grund einer Neufassung nach der Änderungsprüfung (Paket offene Punkte, Punkt 1): aufklappbar wie «Quellen», nicht vorgelesen.
// Aussage und Befund sind Text aus dem Task: als Text gesetzt, nicht übersetzt; der Link nur mit https (cleanReason).
export function changedBadge(ctx, lesson) {
  const { h, formatDate } = ctx;
  const r = cleanReason(lesson.changedReason, lesson.asOf);
  if (!r) return null;
  const n = r.changed.length, own = (text) => h("span", { translate: "no", text });
  return h("details", { id: "changed-reason", class: "sources changed" },
    h("summary", { text: `Neu geschrieben am ${formatDate(r.at)} · ${n} ${n === 1 ? "Grund" : "Gründe"}` }),
    h("p", { class: "why-head", text: "Die Änderungsprüfung fand Aussagen, die die Quellen heute anders sagen:" }),
    h("ul", {}, ...r.changed.map((c) => h("li", {},
      c.claim ? h("span", { class: "claim" }, h("span", { text: "Lektion bisher:" }), " «", own(c.claim), "»") : null,
      c.finding ? h("span", { class: "now" }, h("span", { text: "Quelle heute:" }), " ", own(c.finding)) : null,
      c.url ? h("a", { href: c.url, target: "_blank", rel: "noopener noreferrer", translate: "no", text: hostOf(c.url) }) : null))));
}

// Einstellungen → Daten und Technik → «Verbrauch dieser App» (Skizze in der Spec 2026-12-04). Zahlen aus usage.js.
// Jeder Satz und jede Zahl mit Wort als eigenes Element: so lässt sich jedes Stück übersetzen (i18n-en.js). Keine Bewegung.
import { costOf, validPrice } from "./usage.js";
import { compareBox } from "./tier-compare-view.js";
const HEAD = [["Funktion"], ["Aufrufe", "num"], ["gesendet", "num wide"], ["empfangen", "num wide"], ["ca. Tokens", "num"],
  ["Ø Tokens je Aufruf", "num wide"]];
const fmt = (n) => (n >= 1000 ? `${Math.round(n / 1000)} k` : String(n));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const TASK_GROUPS = [[["research", "refresh"], "Lektion", "Lektionen"], [["check", "verify"], "Prüfung", "Prüfungen"], [["url"], "Website", "Websites"], [["pdf"], "PDF", "PDFs"]];

// Der Satz zum Recherche-Task als Liste von Stücken: [Text, übersetzbar?]
export function taskParts(task) {
  if (!task?.total) return [["Recherche-Task: keine erledigten Aufträge in diesem Zeitraum.", true]];
  const parts = [[`Recherche-Task: ${plural(task.total, "Auftrag", "Aufträge")}`, true]];
  const groups = TASK_GROUPS.map(([types, one, many]) => [types.reduce((s, t) => s + (task.byType?.[t] ?? 0), 0), one, many]).filter(([n]) => n > 0);
  groups.forEach(([n, one, many], i) => { parts.push([i ? ", " : " (", false], [plural(n, one, many), true]); });
  if (groups.length) parts.push([")", false]);
  parts.push(task.unchanged > 0 ? [`, davon ${task.unchanged} «unverändert».`, true] : [".", false]);
  if (Number.isFinite(task.avgMs)) {
    const min = Math.round(task.avgMs / 60000);
    parts.push([" ", false], [min < 1 ? "Dauer im Mittel unter 1 min." : `Dauer im Mittel ${min} min.`, true]);
  }
  return parts;
}

export function usageBox({ h, usage, sample = null, lessons = () => [], storage = null, rnd = Math.random }) {
  let days = 7;
  const body = h("div", { class: "usage-body" });
  const task = h("p", { id: "usage-task", class: "meta" });
  const status = h("p", { class: "msg", role: "status" });
  const toggles = [7, 30].map((d) => h("button", { type: "button", "data-days": String(d), "aria-pressed": String(d === days), text: `${d} Tage`,
    onclick: () => { days = d; status.textContent = ""; draw(); } }));
  const reset = h("button", { type: "button", "data-act": "usage-reset", text: "Zähler zurücksetzen",
    onclick: (ev) => { usage.reset(); draw(); status.textContent = "Zähler zurückgesetzt."; ev.currentTarget.focus(); } });
  const cell = (tag, text, cls, scope) => h(tag, { ...(cls ? { class: cls } : {}), ...(scope ? { scope } : {}), text });
  const row = (name, r) => h("tr", {}, cell("th", name, null, "row"),
    cell("td", String(r.calls), "num"), cell("td", fmt(r.sent), "num wide"), cell("td", fmt(r.recv), "num wide"), cell("td", fmt(r.tokens), "num"),
    cell("td", fmt(r.avg ?? 0), "num wide"));
  // Preis (Vorschlag 3, 16.12.2026): von Hand eingetragen, nur auf diesem Gerät; daraus Kosten im Zeitraum und je Aufruf «Lektion»
  // (B-5: der Durchschnitt gilt je Aufruf, nicht je fertige Lektion).
  // Textfeld mit Dezimal-Tastatur: ein Zahlenfeld machte aus «3,5» je nach Browser 35 (Prüfung PR 268, C-6)
  const priceInput = h("input", { id: "usage-price", type: "text", inputmode: "decimal", autocomplete: "off",
    "aria-describedby": "usage-price-hint", value: usage.price() ?? "" });
  const priceMsg = h("span", { id: "usage-price-msg", class: "msg usage-price-msg", role: "status" }); // direkt beim Feld (C-11)
  const priceHint = h("span", { id: "usage-price-hint", text: "Zum Beispiel 12.5 oder 12,5. Leer lassen: keine Kosten anzeigen." });
  const describe = (extra) => priceInput.setAttribute("aria-describedby", `${extra}usage-price-hint`);
  // Ungültige Eingabe löscht den gemerkten Preis nicht, sondern meldet sich (Nachprüfung PR 268)
  priceInput.addEventListener("change", () => {
    if (priceInput.value.trim() && !validPrice(priceInput.value)) {
      priceInput.setAttribute("aria-invalid", "true"); describe("usage-price-msg ");
      priceMsg.textContent = "Kein gültiger Preis. Zum Beispiel 12.5 oder 12,5."; return;
    }
    priceInput.removeAttribute("aria-invalid"); describe(""); priceMsg.textContent = ""; status.textContent = "";
    usage.setPrice(priceInput.value); priceInput.value = usage.price() ?? ""; draw();
  });
  const cost = h("p", { id: "usage-cost-box", class: "meta", role: "status" }); // wird nach dem Eintragen angesagt (C-6)
  const fr = (n) => `CHF ${n.toFixed(2)}`; // nicht «Fr.»: sonst steht vor dem Satzpunkt «Fr..» (C-3)
  function drawCost(s) {
    const p = usage.price(), all = costOf(s.total.tokens, p);
    if (all === null) { cost.replaceChildren(); return; }
    const lesson = s.rows.find((r) => r.name === "Lektion");
    cost.replaceChildren(h("span", { text: "Geschätzte Kosten in diesem Zeitraum:" }), " ", h("b", { id: "usage-cost", text: fr(all) }),
      ...(lesson ? [". ", h("span", { text: "Ø je Aufruf «Lektion»:" }), " ", h("b", { id: "usage-lesson", text: fr(costOf(lesson.avg, p)) }), ". "]
        : [". "]),
      h("span", { text: "Der Recherche-Task ist nicht eingerechnet." }));
  }
  function draw() {
    for (const b of toggles) b.setAttribute("aria-pressed", String(Number(b.dataset.days) === days));
    const s = usage.summary(days);
    if (!s.rows.length) body.replaceChildren(h("p", { class: "meta", text: "Noch keine Aufrufe in diesem Zeitraum." }));
    else {
      body.replaceChildren(h("div", { class: "usage-scroll" }, h("table", { class: "usage-table" },
        h("caption", { class: "sr-only", text: "Verbrauch je Funktion, nach geschätzten Tokens sortiert" }),
        h("thead", {}, h("tr", {}, ...HEAD.map(([t, c]) => cell("th", t, c, "col")))),
        h("tbody", {}, ...s.rows.map((r) => row(r.name, r))),
        h("tfoot", {}, row("Summe", s.total)))));
    }
    drawCost(s);
    task.replaceChildren(...taskParts(s.task).map(([t, tr]) => (tr ? h("span", { text: t }) : t)));
  }
  draw();
  const where = usage.persistent() ? "Gezählt auf diesem Gerät." : "Gezählt wird nur diese Sitzung: Der Browser-Speicher ist hier nicht verfügbar.";
  return h("section", { id: "usage", class: "usage", "aria-labelledby": "usage-title" },
    h("div", { class: "usage-head" }, h("h3", { id: "usage-title", text: "Verbrauch dieser App" }),
      h("div", { class: "usage-range", role: "group", "aria-label": "Zeitraum" }, ...toggles)),
    body,
    h("p", { class: "meta" },
      h("label", { for: "usage-price", text: "Preis je 1 Mio. Tokens in Franken (deine Annahme, ein Mischpreis)" }), " ", priceInput, priceMsg, " ", priceHint),
    cost, task,
    h("p", { class: "meta" }, h("span", { text: where }), " ", h("span", { text: "Zeichen sind gemessen, Tokens geschätzt." })),
    h("p", { class: "meta", text: "Den wirklichen Verbrauch zeigt die Nutzungsanzeige deines KI-Anbieters." }),
    h("p", {}, reset), status, sample ? compareBox({ h, sample, lessons, storage, rnd }) : "");
}


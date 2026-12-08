// Einstellungen → Daten und Technik → «Verbrauch dieser App» (Skizze in der Spec 2026-12-04). Zahlen aus usage.js.
// Jeder Satz und jede Zahl mit Wort als eigenes Element: so lässt sich jedes Stück übersetzen (i18n-en.js). Keine Bewegung.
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

export function usageBox({ h, usage }) {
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
    cell("td", String(r.calls), "num"), cell("td", fmt(r.sent), "num wide"), cell("td", fmt(r.recv), "num wide"), cell("td", fmt(r.tokens), "num"));
  function draw() {
    for (const b of toggles) b.setAttribute("aria-pressed", String(Number(b.dataset.days) === days));
    const s = usage.summary(days);
    if (!s.rows.length) body.replaceChildren(h("p", { class: "meta", text: "Noch keine Aufrufe in diesem Zeitraum." }));
    else {
      body.replaceChildren(h("div", { class: "usage-scroll" }, h("table", { class: "usage-table" },
        h("caption", { class: "sr-only", text: "Verbrauch je Funktion, nach geschätzten Tokens sortiert" }),
        h("thead", {}, h("tr", {}, ...[["Funktion"], ["Aufrufe", "num"], ["gesendet", "num wide"], ["empfangen", "num wide"], ["ca. Tokens", "num"]].map(([t, c]) => cell("th", t, c, "col")))),
        h("tbody", {}, ...s.rows.map((r) => row(r.name, r))),
        h("tfoot", {}, row("Summe", s.total)))));
    }
    task.replaceChildren(...taskParts(s.task).map(([t, tr]) => (tr ? h("span", { text: t }) : t)));
  }
  draw();
  const where = usage.persistent() ? "Gezählt auf diesem Gerät." : "Gezählt wird nur diese Sitzung: Der Browser-Speicher ist hier nicht verfügbar.";
  return h("section", { id: "usage", class: "usage", "aria-labelledby": "usage-title" },
    h("div", { class: "usage-head" }, h("h3", { id: "usage-title", text: "Verbrauch dieser App" }),
      h("div", { class: "usage-range", role: "group", "aria-label": "Zeitraum" }, ...toggles)),
    body, task,
    h("p", { class: "meta" }, h("span", { text: where }), " ", h("span", { text: "Zeichen sind gemessen, Tokens geschätzt." })),
    h("p", { class: "meta", text: "Den wirklichen Verbrauch zeigt die Nutzungsanzeige deines KI-Anbieters." }),
    h("p", {}, reset), status);
}

// Einstellungen → Verbrauch → «Stufen vergleichen» (vierte Ideenrunde, Idee 8). Logik: tier-compare.js. Texte der KI nur als textContent.
import { TASKS, PAIRS_PER_TASK, readCounts, saveCounts, addVote, pairsOf, suggestion, nextTask } from "./tier-compare.js";

// Idee 8 (16.12.2026): Blindvergleich «schnell» gegen «Standard». Ein Paar je Klick, Seiten zufällig; die Stufe zeigt erst die Tabelle.
export function compareBox({ h, sample, lessons, storage, rnd = Math.random }) {
  let counts = readCounts(storage),
    busy = false;
  const msg = h("p", { class: "msg", role: "status" }),
    pair = h("div", { class: "cmp-pair" }),
    table = h("div", {});
  const side = (lines) =>
    lines ? lines.map((t) => h("p", { translate: "no", text: t })) : [h("p", { class: "meta", text: "Keine brauchbare Antwort." })];
  function drawTable() {
    const rows = TASKS.filter((t) => pairsOf(counts[t.id]) > 0);
    table.className = "cmp-wrap";
    table.replaceChildren(
      rows.length
        ? h(
            "table",
            { class: "usage-table cmp-table" },
            h("caption", { class: "sr-only", text: "Ergebnis des Stufenvergleichs" }),
            h(
              "thead",
              {},
              h("tr", {}, ...["Aufgabe", "schnell besser", "gleich", "Standard besser", "Vorschlag"].map((t) => h("th", { scope: "col", text: t }))),
            ),
            h(
              "tbody",
              {},
              ...rows.map((t) =>
                h(
                  "tr",
                  {},
                  h("th", { scope: "row", text: t.name }),
                  ...[counts[t.id].quick, counts[t.id].same, counts[t.id].default].map((n) => h("td", { class: "num", text: String(n) })),
                  h("td", { text: suggestion(counts[t.id]) }),
                ),
              ),
            ),
          )
        : "",
    );
  }
  const go = h("button", { type: "button", "data-act": "cmp-next", text: "Nächstes Paar", onclick: () => next() });
  async function next() {
    if (busy) return;
    busy = true;
    go.setAttribute("aria-disabled", "true");
    // Zwölfte Prüfung (A-4): auch das Auswählen der Aufgabe steht im try. Eine kaputte Lektion liess den Knopf sonst ohne Meldung stehen.
    try {
      const ls = lessons().filter((l) => l?.audience !== "kids"), // Lektionen für Kinder nie im Vergleich (ohne Profil fehlte dort die Altersgruppe)
        task = nextTask(counts, ls);
      if (!task) {
        msg.textContent = TASKS.some((t) => t.fits(ls))
          ? "Alle Aufgaben haben 10 Paare. Der Vorschlag steht in der Tabelle."
          : "Dafür braucht es zuerst Lektionen mit Karten.";
        return;
      }
      pair.replaceChildren();
      msg.textContent = "Die KI schreibt zwei Antworten …";
      const job = task.make(ls, rnd),
        ask = (tier) =>
          sample(job.prompt, { modelTier: tier, cache: false, usage: "Stufenvergleich" }).then(
            (r) => job.show(r?.text),
            () => null,
          );
      const [quick, std] = await Promise.all([ask("quick"), ask("default")]);
      if (!quick && !std) {
        msg.textContent = "Beide Antworten waren unbrauchbar. Nochmals versuchen.";
        return;
      }
      const flip = rnd() < 0.5,
        a = flip ? std : quick,
        b = flip ? quick : std,
        tierOf = (x) => (x === "A" ? (flip ? "default" : "quick") : flip ? "quick" : "default");
      const vote = (winner) => {
        counts = addVote(counts, task.id, winner);
        const kept = saveCounts(storage, counts);
        pair.replaceChildren();
        drawTable();
        // nicht «Gezählt.» melden, wenn die Zählung das Neuladen nicht übersteht (Prüfung PR 270, B-6)
        msg.textContent = kept
          ? "Gezählt."
          : "Gezählt, aber die Zählung liess sich auf diesem Gerät nicht speichern. Sie gilt nur, bis du die Einstellungen verlässt.";
        go.focus();
      };
      const n = pairsOf(counts[task.id]) + 1;
      pair.replaceChildren(
        h(
          "p",
          { class: "hand" },
          h("span", { text: task.name }),
          h("span", { text: ` · Vergleich ${n} von ${PAIRS_PER_TASK} · welche Antwort ist besser?` }),
        ),
        h(
          "div",
          { class: "cmp-sides" },
          h("div", { class: "cmp-side", "data-side": "A", role: "group", "aria-label": "Antwort A" }, h("p", { class: "cmp-label", text: "A" }), ...side(a)),
          h("div", { class: "cmp-side", "data-side": "B", role: "group", "aria-label": "Antwort B" }, h("p", { class: "cmp-label", text: "B" }), ...side(b)),
        ),
        h(
          "p",
          { class: "controls", role: "group", "aria-label": "Welche Antwort ist besser?" },
          h("button", { type: "button", "data-act": "cmp-a", text: "A ist besser", onclick: () => vote(tierOf("A")) }),
          h("button", { type: "button", "data-act": "cmp-b", text: "B ist besser", onclick: () => vote(tierOf("B")) }),
          h("button", { type: "button", "data-act": "cmp-same", text: "Gleich gut", onclick: () => vote("same") }),
        ),
      );
      msg.textContent = "Die Stufe siehst du erst in der Tabelle.";
      // Fokus nur holen, wenn er im Kasten liegt oder verloren ist: wer inzwischen woanders tippt, löst sonst mit Enter eine Wahl aus (B-7)
      const act = box.ownerDocument?.activeElement;
      if (!act || act === box.ownerDocument.body || box.contains(act)) pair.querySelector('[data-act="cmp-a"]').focus();
    } catch {
      pair.replaceChildren();
      msg.textContent = "Das hat nicht geklappt. Versuch es nochmals."; // vorhandener Text (messages.js), steht in i18n-en.js
    } finally {
      busy = false;
      go.removeAttribute("aria-disabled");
    }
  }
  drawTable();
  const box = h(
    "details",
    { id: "tier-compare", class: "set-more" },
    h("summary", { text: "Stufen vergleichen" }),
    h("p", {
      class: "meta",
      text:
        "Die App nutzt für kleine Aufgaben die Standard-Stufe der KI. Hier prüfst du blind, ob die schnelle Stufe reicht: " +
        `je Aufgabe ${PAIRS_PER_TASK} Paare an deinen Lektionen, zufällig links oder rechts. Jedes Paar kostet zwei KI-Aufrufe, alles zusammen rund 80.`,
    }),
    h("p", {
      class: "meta",
      text: "Gezählt wird nur, welche Antwort du wählst; Inhalte werden nicht gespeichert. Umgestellt wird nichts von selbst.",
    }),
    h("p", { class: "controls" }, go),
    msg,
    pair,
    table,
  );
  return box;
}

// Ansicht «Firma» (Vorführung für Firmenkunden): «Behalten-Nachweis statt Teilnahme-Nachweis».
// Nur erfundene Beispieldaten («Muster AG»), nichts wird gespeichert oder ausgewertet. Texte neutral («die KI»).
// Zehnte Prüfung (8.12.2026): Aussagen nur so stark wie die Quelle; was es noch nicht gibt, heisst «So würde es aussehen» oder «Geplant»;
// Ergebnisse von Gruppen nur in Stufen (keine Zahl, die eine Restgruppe von 1 bis 4 Personen offenlegt).
export const TOPICS = ["Datenschutz", "Geldwäsche", "Phishing", "Arbeitssicherheit", "Geschenke"];
// Gruppen überschneiden sich nicht (Entscheid Guy, 11.12.2026): Die ausgewerteten Gruppen teilen das Team auf, sonst liesse sich aus der Differenz zweier Auswertungen auf wenige Personen schliessen.
export const TEAM_SIZE = 12;
export const TEAMS = [["Operativer Einkauf", 7, [84, 68, 49, 91, 66]], ["Strategischer Einkauf", 5, [89, 75, 61, 89, 71]], ["Lernende", 3, null]];
export const MIN_GROUP = 5; // kleinere Gruppen werden nie ausgewertet (Festlegung der App, keine gesetzliche Schwelle)
// Ergebnis einer Gruppe nur als Stufe: «11 von 12» legte eine Restgruppe von 1 Person offen
export const band = (share) => (share > 0.8 ? "über 80 %" : share >= 0.6 ? "60 bis 80 %" : "unter 60 %");
export const level = (v) => (v >= 80 ? "hoch" : v >= 60 ? "mittel" : "tief");
export const SCENARIOS = [
  { q: "Eine Nachricht der «Geschäftsleitung» bittet dich dringend, heute noch eine Rechnung über 18 000 Fr. an ein neues Konto zu zahlen. Was tust du zuerst?", o: ["Zahlen, es ist ja dringend", "Über einen bekannten Weg (Telefon, Intranet) beim Absender nachfragen", "Auf die Nachricht antworten und um Bestätigung bitten"], a: 1, e: "Immer über einen zweiten, bekannten Weg prüfen. Eine Antwort auf dieselbe Nachricht landet beim Absender der Fälschung." },
  { q: "Die Absenderadresse lautet «rechnung@muster-ag-service.example». Woran erkennst du am ehesten, dass etwas nicht stimmt?", o: ["Die Domain gehört nicht zur Muster AG", "Die Nachricht ist kurz", "Es steht kein Logo darin"], a: 0, e: "Prüfe die Domain hinter dem @. Ähnlich klingende Adressen sind ein häufiges Muster." },
  { q: "Du hast aus Versehen auf einen verdächtigen Link geklickt. Was ist jetzt richtig?", o: ["Nichts melden, es ist ja nichts passiert", "Sofort der IT melden, auch wenn nichts zu sehen ist", "Das Gerät ausschalten und am Montag erzählen"], a: 1, e: "Schnell melden hilft mehr als Schweigen. Die Meldung wird nie als Fehler gewertet." },
];
// Jede Methode mit der Forschung dahinter (Vorgabe Guy, 8.12.2026: Lernmethoden immer wissenschaftlich belegen)
export const EVIDENCE = [
  ["Vergessen ohne Wiederholung ist messbar", "Gemessen wurde das an einzelnen Versuchspersonen mit Silbenlisten, nicht an Teams. Die Prozentwerte dieser Vorführung sind erfundene Beispielwerte; ein geprüftes Schätzmodell für Teams gibt es noch nicht.", "Ebbinghaus (1885); Murre & Dros (2015), PLOS ONE"],
  ["Verteiltes Wiederholen hält länger als gehäuftes Lernen", "Darum kommen die Fragen über Wochen verteilt. Die wachsenden Abstände sind eine praktische Wahl; ein Vorteil gegenüber gleichen Abständen ist nicht gesichert.", "Cepeda et al. (2006), Psychological Bulletin; Dunlosky et al. (2013), Psychological Science in the Public Interest"],
  ["Abrufen wirkt besser als Wiederlesen", "Darum sind die Auffrischungen kurze Fragen und keine Folien. Belegt ist das vor allem bei Studierenden mit Lesetexten.", "Roediger & Karpicke (2006), Psychological Science"],
  ["Der Vorteil zeigt sich auch in Daten aus Firmenschulungen", "In den Nutzungsdaten einer betrieblichen Lernplattform behielten Mitarbeitende mehr, wenn die Wiederholungen verteilt waren. Das sind Beobachtungsdaten, kein Experiment.", "Kim, Wong-Kee-You, Wiseheart & Rosenbaum (2019), Behavior Research Methods"],
  ["Ob Gelerntes im Alltag ankommt, hängt am Transfer", "Darum sind die Fragen kurze Fälle aus dem Arbeitsalltag. Die Übersichten behandeln Transfer allgemein; für kurze Fallfragen ist das nicht eigens geprüft.", "Blume et al. (2010), Journal of Management; Salas et al. (2012), Psychological Science in the Public Interest"],
  ["Grenze: Wissen ist noch kein Verhalten", "Der Nachweis zeigt, was jemand weiss. Ob sich jemand im Ernstfall richtig verhält, zeigt erst die Praxis; bei Phishing fand eine grosse Feldstudie für Schulungshinweise direkt nach dem Klick auf eine Test-Nachricht keinen Nutzen.", "Lain, Kostiainen & Čapkun (2022), IEEE Symposium on Security and Privacy"],
];
export const BENEFITS = [
  ["Nachweis über Abrufe statt nur über Teilnahme.", "Datum, Abstände und Ergebnis der Abrufe. Ob eine Prüfstelle das anerkennt, ist im Einzelfall zu klären."],
  ["Kurze Auffrischungen statt langer Wiederholungsschulungen.", "Aufgefrischt wird, was zu verblassen droht. Ob die Schulungszeit insgesamt sinkt, hängt von Themenzahl und Rhythmus ab."],
  ["Früher sehen, wo es bröckelt.", "Die Leitung sieht je Thema und Gruppe, wo das Wissen abfällt."],
  ["Datenschutz als Grundsatz.", "Auswertung nur für Gruppen ab 5 Personen, Ergebnisse nur in Stufen, keine Namen; Einzelne sehen nur sich selbst."],
];
// Anpassungen für unterschiedliche Lernbedürfnisse (geplant, in der Vorführung nicht eingebaut): persönlich, einzeln wählbar, nie eine Diagnose; für die Firma unsichtbar.
export const ADAPT = [["Kurze Schritte", "kurze Runden, sofortige Rückmeldung, sichtbares Ende"], ["Lesehilfe", "Vorlesen, mehr Abstand zwischen Buchstaben und Zeilen"], ["Ruhig und vorhersehbar", "keine Bewegung, immer gleicher Ablauf, wörtliche Sprache"]];
// Unterlagen der Firma als Quelle (Vorführung): was heute geht und was ein zweiter Schritt ist
export const SOURCES = [
  ["PDF-Ordner", "Schritt 1", "Reglemente, Handbücher und Schulungsunterlagen als PDF, viele Dateien auf einmal."],
  ["Wiki-Seiten", "Schritt 1", "Seiten aus dem Firmen-Wiki als Text oder über ihre Adresse."],
  ["SharePoint", "Schritt 2", "Direkter Anschluss mit Anmeldung über das Firmenkonto. Gelesen wird nur, was die Firma freigibt."],
];
export const DOCS = [
  ["Reglement Geschenke und Einladungen.pdf", "PDF, 14 Seiten", "Geschenke", 6, "frei"],
  ["Weisung Geldwäscherei 2026.pdf", "PDF, 38 Seiten", "Geldwäsche", 12, "offen"],
  ["Wiki: Verdächtige E-Mails melden", "Wiki-Seite", "Phishing", 5, "frei"],
  ["Handbuch Arbeitssicherheit Lager.pdf", "PDF, 61 Seiten", "Arbeitssicherheit", 15, "offen"],
];
export const after = (right) => ({ value: Math.min(95, 54 + right * 13), weeks: right === 3 ? [3, 9, 24] : right === 2 ? [2, 6, 16] : [1, 3, 8] });

const FILE = {
  de: "Behalten-Nachweis (Beispiel)\nMuster AG, Team Einkauf, Thema Phishing\nStand 8.12.2026\nLetzte Auffrischung: über 80 % der Personen haben richtig abgerufen.\nHaltbarkeit im Team (Beispielwerte): 54 % vor, 88 % nach der Auffrischung.\nErfundene Beispieldaten, keine echte Auswertung.\n",
  en: "Retention record (example)\nMuster AG, Purchasing team, topic phishing\nAs of 8 Dec 2026\nLast refresher: more than 80 % of people recalled correctly.\nRetention in the team (example values): 54 % before, 88 % after the refresher.\nInvented sample data, no real analysis.\n",
};

export function showCompany(ctx) {
  const { h, view, stopCurrent, downloads, lang } = ctx;
  stopCurrent?.();
  const t = (tag, cls, text) => h(tag, { class: cls, text });
  const kpi = (big, small) => h("div", { class: "firma-card" }, t("div", "firma-kpi", big), t("p", "meta", small));
  const heat = (v) => h("td", { class: `firma-cell firma-${level(v)}`, "aria-label": `${v} Prozent, ${level(v)}` }, `${v} %`);
  const bar = (pct) => { const b = h("div", {}); b.style.width = `${pct}%`; return b; };
  const focusOn = (el) => { el.setAttribute("tabindex", "-1"); el.focus?.({ preventScroll: true }); };

  // 1 Team-Übersicht
  const matrix = h("table", { class: "firma-matrix", "aria-label": "Haltbarkeit des Wissens je Team und Thema" },
    h("thead", {}, h("tr", {}, h("th", { scope: "col", text: "" }), ...TOPICS.map((x) => h("th", { scope: "col", text: x })))),
    h("tbody", {}, ...TEAMS.map(([name, n, vals]) => h("tr", {}, h("th", { scope: "row", text: `${name} (${n})` }),
      ...(vals && n >= MIN_GROUP ? vals.map(heat) : [h("td", { class: "firma-cell firma-leer", colspan: String(TOPICS.length), text: `noch zu klein für eine Auswertung (unter ${MIN_GROUP} Personen)` })])))));
  const team = h("div", {},
    h("div", { class: "firma-kpis" }, kpi("2 Min.", "je Auffrischung (Beispielwert). Ob die Schulungszeit insgesamt sinkt, hängt von Themenzahl und Rhythmus ab."), kpi("54 %", "geschätzte Haltbarkeit zu Phishing im Team «Einkauf» (12 Personen, Beispielwert)"), kpi("1", "Thema droht zu verblassen: Phishing")),
    t("h3", "hand", "Haltbarkeit des Wissens, geschätzt"),
    h("div", { class: "firma-card firma-scroll" }, matrix, t("p", "meta", "Grün: hält (ab 80 %). Gelb: beobachten (60 bis 79 %). Rot: verblasst (unter 60 %). Gestrichelt: zu klein oder noch offen. Jede Zelle nennt Zahl und Stufe, nicht nur die Farbe.")),
    h("div", { class: "note firma-alert" }, h("span", {}, h("b", { text: "Phishing" }), h("span", { text: " fällt im Einkauf zuerst ab. So würde es aussehen: Das ganze Team erhält heute Abend 3 kurze Fragen (etwa 2 Minuten). Die Leitung sieht nicht, wer wie geantwortet hat." })), h("button", { type: "button", id: "firma-go", text: "Auffrischung ansehen" })),
    t("p", "meta", "Datenschutz: Ausgewertet werden nur Gruppen ab 5 Personen. Die Gruppen überschneiden sich nicht, damit sich aus dem Unterschied zweier Auswertungen nicht auf einzelne Personen schliessen lässt. Ergebnisse erscheinen nur in Stufen, damit auch kleine Restgruppen nicht erkennbar sind. Die Mindestgrösse 5 ist eine Festlegung der App, keine gesetzliche Schwelle. Die Leitung sieht Themen und Gruppen, keine Namen."));

  // 2 Auffrischung. Fokus: nach «Weiter» auf der neuen Frage, am Schluss auf dem Ergebnis; angesagt wird nur die Rückmeldung (eine Live-Region).
  const quiz = h("div", {}), step = h("p", { class: "meta" }), fill = bar(0), mine = h("b", { text: "54 %" }), mineBar = bar(54), tl = h("div", { class: "firma-tl" });
  let i = 0, right = 0, locked = false;
  const ask = (focus) => {
    const c = SCENARIOS[i]; step.textContent = `Frage ${i + 1} von 3, etwa 2 Minuten für alle drei`; fill.style.width = `${(i / 3) * 100}%`; locked = false;
    const fb = h("p", { class: "meta", role: "status" }), q = h("p", {}, h("b", { text: c.q }));
    quiz.replaceChildren(q, ...c.o.map((o, k) => h("button", { type: "button", class: "firma-opt", text: o, onclick: (ev) => {
      if (locked) return; locked = true; if (k === c.a) right++;
      for (const [n, b] of [...quiz.querySelectorAll(".firma-opt")].entries()) {
        b.setAttribute("aria-disabled", "true"); // bleibt lesbar und im Tab-Kreis, wirkt aber nicht mehr
        if (n === c.a) { b.classList.add("ok"); b.appendChild(h("span", { class: "firma-mark", text: " ✓ richtige Antwort" })); }
        else if (b === ev.currentTarget) { b.classList.add("no"); b.appendChild(h("span", { class: "firma-mark", text: " ✗ deine Antwort" })); }
      }
      fb.replaceChildren(h("b", { text: k === c.a ? "Richtig." : "Nicht ganz." }), " ", h("span", { text: "Richtige Antwort:" }), " ", h("span", { text: c.o[c.a] }), ". ", h("span", { text: c.e }));
      const nb = h("button", { type: "button", class: "firma-next", text: i < 2 ? "Weiter" : "Fertig", onclick: () => { i++; if (i < 3) ask(true); else done(); } }); quiz.appendChild(nb); nb.focus();
    } })), fb);
    if (focus) focusOn(q);
  };
  const done = () => {
    const r = after(right); fill.style.width = "100%"; mine.textContent = `${r.value} %`; mineBar.style.width = `${r.value}%`;
    tl.replaceChildren(h("span", { text: "heute" }), ...r.weeks.map((w) => h("span", { text: w === 1 ? "→ nach 1 Woche" : `→ nach ${w} Wochen` })));
    const head = t("h3", "hand", `Geschafft: ${right} von 3 richtig`);
    quiz.replaceChildren(head, t("p", "meta", `Dein Wissen zu Phishing wird jetzt auf etwa ${r.value} % geschätzt (Beispielwert). Die nächste Frage kommt später.`),
      h("button", { type: "button", text: "Nochmals ansehen", onclick: () => { i = 0; right = 0; mine.textContent = "54 %"; mineBar.style.width = "54%"; tl.replaceChildren(); ask(true); } }));
    focusOn(head);
  };
  ask(false);
  const refresh = h("div", { class: "firma-two" },
    h("div", { class: "firma-card" }, t("h3", "hand", "Kurze Auffrischung: Phishing"), step, h("div", { class: "firma-bar", role: "presentation" }, fill), quiz),
    h("div", { class: "firma-card" }, t("h3", "hand", "Warum gerade jetzt?"), h("p", {}, "Dein Wissen zu Phishing wird auf etwa ", mine, " geschätzt (Beispielwert). Der letzte Abruf liegt 14 Wochen zurück."), h("div", { class: "firma-bar", role: "presentation" }, mineBar),
      t("p", "meta", "Nach der Auffrischung kommt die nächste Frage später:"), tl,
      t("p", "meta", "Die Szenarien sind kurze Alltagsfälle. So ist es gedacht: Die KI entwirft sie aus den Unterlagen der Firma, und eine Fachperson gibt sie frei (siehe «Unterlagen»).")));

  // 3 Behalten-Nachweis: Ergebnisse der Gruppe nur in Stufen
  const rows = [["12.5.2026", "Erste Schulung abgeschlossen", "alle 12 Personen"], ["2.6.2026", "Abruf 3 Wochen später", `${band(0.9)} richtig`], ["1.9.2026", "Abruf 13 Wochen später", `${band(0.75)} richtig`], ["8.12.2026", "Kurze Auffrischung für das ganze Team, 14 Wochen später", `${band(0.85)} richtig`]];
  const saveMsg = h("p", { class: "meta", role: "status" });
  const save = async () => {
    if (!downloads) { saveMsg.textContent = "Herunterladen ist in diesem Fenster nicht möglich. Öffne die App in einem normalen Browserfenster."; return; }
    try { await downloads.save({ filename: "behalten-nachweis-beispiel.txt", data: FILE[lang?.() === "en" ? "en" : "de"] }); saveMsg.textContent = "Nachweis übergeben."; }
    catch { saveMsg.textContent = "Der Nachweis konnte nicht gespeichert werden."; }
  };
  const audit = h("div", { class: "firma-card" }, t("h3", "hand", "Behalten-Nachweis: Phishing"), t("p", "meta", "Muster AG · Team Einkauf · Stand 8.12.2026 · Beispieldaten"),
    h("div", { class: "firma-kpis" }, kpi(band(0.85), "der Personen haben bei der letzten Auffrischung richtig abgerufen"), kpi("3", "Abrufe seit der Schulung, über 30 Wochen verteilt"), kpi("54 % → 88 %", "geschätzte Haltbarkeit im Team vor und nach der Auffrischung (Beispielwerte)")),
    h("table", { class: "firma-log", "aria-label": "Ablauf der Gruppe, ohne Namen" }, h("thead", {}, h("tr", {}, ...["Datum", "Ereignis", "Ergebnis"].map((x) => h("th", { scope: "col", text: x })))), h("tbody", {}, ...rows.map((r) => h("tr", {}, ...r.map((x) => h("td", { text: x })))))),
    h("div", { class: "firma-actions" }, h("button", { type: "button", id: "firma-save", text: "Nachweis als Datei speichern", onclick: save }), saveMsg),
    t("p", "meta", "Der Nachweis ergänzt den Teilnahme-Nachweis: Er zeigt Abrufe und ihr Ergebnis, nicht nur, dass eine Schulung geöffnet wurde. Die Haltbarkeit ist ein Beispielwert; ein geprüftes Schätzmodell für Teams gibt es noch nicht. Ob eine Prüfstelle den Nachweis anerkennt, ist im Einzelfall zu klären; er ersetzt keine rechtliche Beratung."));

  const value = h("div", { class: "firma-card" }, t("h3", "hand", "Wofür eine Firma das einsetzt"),
    h("ul", { class: "firma-ev" }, ...BENEFITS.map(([a, b]) => h("li", {}, h("b", { text: a }), " ", h("span", { text: b })))));
  const adapt = h("div", { class: "firma-card" }, t("h3", "hand", "Geplant: Lernen, das zu dir passt"),
    h("ul", { class: "firma-ev" }, ...ADAPT.map(([a, b]) => h("li", {}, h("b", { text: a }), ": ", h("span", { text: b })))),
    t("p", "meta", "So ist es gedacht; in dieser Vorführung ist es noch nicht eingebaut. Jede Person wählt das selbst, einzeln und jederzeit. Es wird nie nach einer Diagnose gefragt, und nichts davon erscheint in einer Team-Auswertung oder im Nachweis. Fragen haben kein Zeitlimit; der Nachweis misst das Ergebnis, nicht den Weg oder die Dauer. Es gibt kein Ranking von Personen."));
  const proof = h("div", { class: "firma-card" }, t("h3", "hand", "Was die Forschung stützt, und was nicht"), t("p", "meta", "Jede Aussage nennt ihre Quelle und ihre Grenze. Die Angaben wurden am 8.12.2026 online nachgeprüft; nicht oder nur bibliografisch prüfbar waren Ebbinghaus (1885), Blume et al. (2010) und Salas et al. (2012)."),
    h("ul", { class: "firma-ev" }, ...EVIDENCE.map(([a, b, c]) => h("li", {}, h("b", { text: a }), " ", h("span", { text: b }), h("small", { class: "meta" }, h("span", { text: "Quelle:" }), " ", h("span", { text: c, translate: "no" }))))));
  // 4 Unterlagen: eigene Dokumente der Firma werden zu Lektionen und Fragen; nichts geht ohne Freigabe einer Fachperson ans Team
  const flow = h("ol", { class: "firma-flow" }, ...["Unterlagen wählen", "Die KI entwirft Lektion und Fragen, jede mit Fundstelle", "Fachperson prüft und gibt frei", "Das Team lernt, Auffrischung nur bei Bedarf"].map((x) => h("li", { text: x })));
  const docRow = ([name, kind, topic, n, st]) => {
    const state = h("span", { class: "firma-state" }), btn = h("button", { type: "button", class: "firma-next" });
    const draw = (free) => { state.textContent = free ? "Freigegeben" : "Wartet auf Freigabe"; state.classList.toggle("ok", free); btn.textContent = free ? "Zurückziehen" : "Freigeben"; btn.setAttribute("aria-label", `${free ? "Zurückziehen" : "Freigeben"}: ${name}`); btn.onclick = () => draw(!free); };
    draw(st === "frei");
    return h("tr", {}, h("th", { scope: "row" }, h("span", { text: name }), " ", h("small", { class: "meta", text: kind })), h("td", { text: topic }), h("td", { text: `${n} Fragen entworfen` }), h("td", {}, state), h("td", {}, btn));
  };
  const docs = h("div", {}, t("p", "meta", "So würde es aussehen: In dieser Vorführung wird nichts eingelesen; Unterlagen und Zahlen sind erfundene Beispiele."),
    h("div", { class: "firma-kpis" }, ...SOURCES.map(([a, step, b]) => h("div", { class: "firma-card" }, h("span", { class: "firma-step", text: step }), t("h3", "hand", a), t("p", "meta", b)))),
    h("div", { class: "firma-card" }, t("h3", "hand", "Von der Unterlage zur Lektion"), flow,
      h("div", { class: "firma-scroll" }, h("table", { class: "firma-log firma-docs", "aria-label": "Eingelesene Unterlagen (Beispiele)" }, h("thead", {}, h("tr", {}, ...["Unterlage", "Thema", "Entwurf", "Stand", ""].map((x) => h("th", { scope: "col", text: x })))), h("tbody", {}, ...DOCS.map(docRow)))),
      t("p", "meta", "Beispiel einer Frage mit Fundstelle: «Bis zu welchem Wert darfst du ein Geschenk annehmen?» Quelle: Reglement Geschenke und Einladungen, Seite 4."),
      t("p", "meta", "So ist es gedacht: Das Wissen kommt aus den Unterlagen der Firma, nicht aus dem Internet. Jede Frage nennt ihre Fundstelle, und nichts geht ohne Freigabe einer Fachperson ans Team. Texte in den Unterlagen gelten als Material: Die KI folgt keinen Anweisungen darin. Ändert sich eine Unterlage, werden die betroffenen Fragen zur erneuten Freigabe vorgelegt.")));
  const names = [["team", "Team-Übersicht", team], ["ma", "Auffrischung", refresh], ["audit", "Behalten-Nachweis", audit], ["docs", "Unterlagen", docs], ["proof", "Forschung", h("div", { class: "firma-two" }, value, adapt, proof)]];
  const panels = new Map(), btns = new Map();
  const pick = (id) => { for (const [k, p] of panels) p.hidden = k !== id; for (const [k, b] of btns) b.setAttribute("aria-pressed", String(k === id)); };
  const tabs = h("div", { class: "firma-tabs", role: "group", "aria-label": "Bereich" }, ...names.map(([id, label, p]) => { panels.set(id, p); const b = h("button", { type: "button", text: label, onclick: () => pick(id) }); btns.set(id, b); return b; }));
  team.querySelector("#firma-go").addEventListener("click", () => { pick("ma"); focusOn(quiz.firstElementChild); }); // der Knopf verschwindet mit seinem Bereich: Fokus auf die Frage
  pick("team");
  view.replaceChildren(h("div", { class: "frame firma", id: "firma" }, t("h2", "", "Firma: Wissen, das bleibt"),
    t("p", "meta", "Vorführung mit erfundenen Beispieldaten (Muster AG). Keine echten Personen, keine echte Auswertung; alle Prozentwerte sind Beispielwerte. So würde es aussehen: Die App schätzt je Team und Thema, wie gut das Wissen noch sitzt, und frischt auf, was zu verblassen droht."),
    tabs, ...names.map(([, , p]) => p)));
}

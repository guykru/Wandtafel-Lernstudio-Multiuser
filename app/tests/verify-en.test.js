// Recherche für eigene Unterlagen: alle neuen Texte gibt es auf Englisch.
import test from "node:test";
import assert from "node:assert/strict";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { bootDoc, docLesson } from "./verify-helpers.js";
import { waitFor } from "./helpers.js";

const NEW = ["Unterlage mit Recherche prüfen", "Das bleibt", "Die Schritte, Texte und Tafelbilder aus deiner Unterlage. Die Recherche schreibt die Lektion nicht neu.", "Das kommt dazu",
  "Abgleich mit Hersteller-Quellen, Markierung veralteter Stellen, aktuelle Probleme, «In der Praxis» und die Quellen dazu.", "Das geht ins Web: Fachbegriffe",
  "Die Recherche prüft jeden Schritt wie bei einer normalen Lektion. Sie sucht mit Fachbegriffen aus der Unterlage (Produkte, Versionen) und diesen freiwilligen Suchbegriffen. Namen von Personen, Firmen und Kunden, Servernamen, Adressen, Kennwörter und ganze Sätze gehen nie ins Web.", "Zu diesen Schritten nennt keine Quelle der Prüfung einen Beleg. Das heisst nicht, dass sie falsch sind.", "Suchbegriffe", "Suchbegriff", "Begriff ergänzen", "Begriff hinzufügen",
  "Nie vorgeschlagen: Namen von Personen, Firmen und Kunden, Servernamen, Adressen, IP-Adressen, Kennwörter.", "Recherche starten", "Abbrechen",
  "Startet den Recherche-Task und braucht KI-Kontingent.", "Höchstens 8 Suchbegriffe.", "Den Begriff gibt es schon.",
  "Die KI schlägt Suchbegriffe vor …", "Kein Vorschlag. Gib die Suchbegriffe selbst ein.", "Der Begriff ist leer.", "Ein Begriff steht auf einer Zeile.", "Ein Begriff hat höchstens 60 Zeichen.",
  "Adressen und E-Mail-Adressen gehen nicht ins Web.", "IP-Adressen gehen nicht ins Web.", "Reine Zahlen gehen nicht ins Web.", "Pfade gehen nicht ins Web.", "Rechner- und Domänennamen gehen nicht ins Web.", "Keine veraltete Stelle gefunden", "1 Stelle veraltet",
  "3 Stellen veraltet", "Seit deiner Unterlage geändert", "aus der Recherche vom 03.12.2026", "In der Unterlage", "Heute", "Hinweis ausblenden", "Wieder einblenden", "(ausgeblendet)",
  "veraltet", "heute:", "Seit der Unterlage geändert", "Unterlage prüfen:", "Die Unterlage wurde mit der Recherche geprüft.",
  "Die Unterlage wurde mit der Recherche geprüft. Du siehst sie, sobald du die Lektion neu öffnest.", "Der Hinweis wurde nicht gespeichert. Versuch es nochmals.",
  "Eigene Unterlage · recherchiert am 03.12.2026", "Begriff entfernen: Host Pool", "«Host Pool» entfernt.", "2 veraltet", "Schritt 2:", "Schritt 2a:",
  "AVD – eigene Unterlage – recherchiert, 2 veraltet", "AVD – eigene Unterlage – recherchiert", "AVD – eigene Unterlage – recherchiert, 2 veraltet – 1 von 5 Schritten gesehen", "AVD – eigene Unterlage – recherchiert – 1 von 5 Schritten gesehen",
  "Prüfung fehlgeschlagen: Keine Suchbegriffe.", "Keine Suchbegriffe."];

test("alle neuen Texte haben eine englische Fassung", () => {
  for (const t of NEW) assert.ok(lookup(EN, EN_PATTERNS, t), `nicht übersetzt: ${t}`);
});
test("englische Oberfläche: Markierungen sind englisch, die Stelle aus der Unterlage bleibt", async () => {
  const OUT = [{ step: 2, find: "Host Pool", now: "Hostpool", note: "Anders.", element: "b", url: "https://learn.microsoft.com/a" }];
  const { win, $, $$ } = await bootDoc(docLesson({ verifiedAt: "2026-12-03", verifyTerms: ["AVD"], outdated: OUT, sources: [{ title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", check: true }] }), { settings: { uiLanguage: "en" } });
  await waitFor(() => $("#outdated summary")?.textContent === "1 passage outdated");
  assert.equal($(".frame .lesson-meta .badge").textContent, "Own document · researched on 03.12.2026");
  win.document.querySelectorAll("#steps button")[1].click(); await waitFor(() => $("#outdated-box"));
  await waitFor(() => /Changed since your document/.test($("#outdated-box").textContent));
  assert.match($("#outdated-box").textContent, /In the document\s*Host Pool/);
  assert.match($("#outdated-box").textContent, /Hide note/);
  assert.equal($(".spoken .old").textContent, "outdated");
  assert.equal($('svg.board text.outdated-note').textContent, "today: Hostpool");
  await waitFor(() => $$("#steps .old")[0]?.textContent === "outdated");
});

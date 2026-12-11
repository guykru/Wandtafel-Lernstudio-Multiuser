// Erzeugt die englische Wörterliste der Demo-Datei (demo/firma/index.html) aus src/i18n-en.js und schreibt sie zwischen
// /*EN-BEGIN*/ und /*EN-END*/. Aufruf: node demo/firma/build-en.mjs  (--check: nur prüfen, nichts schreiben).
// Die Demo ist eine eigenständige Datei ohne Import; darum wird die Liste eingebettet und mit tests/firma.test.js auf Vollständigkeit geprüft.
import { readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { EN, EN_PATTERNS } from "../../src/i18n-en.js";

const file = new URL("./index.html", import.meta.url);
// Texte, die nur in der Demo vorkommen (die App hat sie nicht oder anders)
export const EXTRA = {
  "Vorführung": "Demo",
  "mit erfundenen Beispieldaten (Muster AG). Keine echten Personen, keine echte Auswertung; alle Prozentwerte sind Beispielwerte.": "with invented sample data (Muster AG). No real people, no real analysis; all percentages are example values.",
  "Modus «Firma» (in der App ein Schalter neben «Entdecken» und «Lernen»)": "“Company” mode (in the app a switch next to “Explore” and “Learn”)",
  "Kreide": "Chalk", "Klar dunkel": "Clear dark", "Klar hell": "Clear light", "Schiefer": "Slate",
  "Design": "Design", "Sprache": "Language", "Bereich": "Section",
  "So würde es aussehen: Die App schätzt je Team und Thema, wie gut das Wissen noch sitzt, und frischt auf, was zu verblassen droht.": "This is how it would look: the app estimates per team and topic how well the knowledge still holds, and refreshes what is about to fade.",
  "So schaltest du es ein": "How to switch it on",
  "Daten­schutz": "Data protection", "Geld­wäsche": "Money laundering", "Arbeits­sicherheit": "Workplace safety", "Ge­schenke": "Gifts",
  "hält (ab 80 %)": "holds (80 % and above)", "beobachten (60 bis 79 %)": "watch (60 to 79 %)", "verblasst (unter 60 %)": "fading (below 60 %)", "zu klein oder noch offen": "too small or still open",
  "Datenschutz: Ausgewertet werden nur Gruppen ab 5 Personen («Lernende» ist mit 3 Personen zu klein und bleibt leer). Die Gruppen überschneiden sich nicht, damit sich aus dem Unterschied zweier Auswertungen nicht auf einzelne Personen schliessen lässt. Ergebnisse erscheinen nur in Stufen, damit auch kleine Restgruppen nicht erkennbar sind. Die Mindestgrösse 5 ist eine Festlegung der App, keine gesetzliche Schwelle. Die Leitung sieht Themen und Gruppen, keine Namen.": "Data protection: only groups of 5 or more people are analysed (“Apprentices” has 3 people, is too small and stays empty). The groups do not overlap, so that the difference between two analyses cannot point to individual people. Results appear only in bands, so that small remaining groups cannot be identified either. The minimum size of 5 is a rule set by the app, not a legal threshold. Management sees topics and groups, no names.",
  "Drucken": "Print", "BEISPIEL": "EXAMPLE",
  "Ablauf der Gruppe, ohne Namen": "Course of the group, without names",
  "Einstellungen · Lernen · Weitere Modi": "Settings · Learning · More modes",
  "Firmen-Modus": "Company mode",
  "Ein Haken zeigt neben «Entdecken» und «Lernen» den Schalter «Firma». Ohne Haken ist der Schalter weg, sonst ändert sich nichts.": "A tick shows the “Company” switch next to “Explore” and “Learn”. Without the tick the switch is gone; nothing else changes.",
  "Nur eine Vorführung: Die Ansicht «Firma» arbeitet mit erfundenen Beispieldaten und speichert nichts.": "A demo only: the “Company” view works with invented sample data and saves nothing.",
  "✓ richtige Antwort": "✓ correct answer", "✗ deine Antwort": "✗ your answer",
  "Pay, it is urgent after all": "Pay, it is urgent after all",
};

const NEUTRAL = new Set(["Deutsch", "English", "fleXunite", "Wandtafel Lernstudio"]); // Namen, in beiden Sprachen gleich
const text = readFileSync(file, "utf8");
const dom = new JSDOM(text, { runScripts: "dangerously", url: "https://demo.invalid/firma/?lang=de" });
const { document } = dom.window;
const need = new Set();
const grab = (root) => {
  const w = document.createTreeWalker(root, 4); let n;
  while ((n = w.nextNode())) {
    const s = n.data.trim();
    if (!s || /^[\d\s%→.:,()–·-]+$/.test(s) || NEUTRAL.has(s) || n.parentElement.closest("script,style,[translate=no]")) continue;
    need.add(s);
  }
  for (const e of root.querySelectorAll("[aria-label]")) need.add(e.getAttribute("aria-label"));
};
const pause = () => new Promise((r) => dom.window.setTimeout(r, 0));
for (const b of [...document.querySelectorAll(".tabs button")]) { b.click(); await pause(); grab(document.body); }
// Auffrischung durchspielen: 3, 2, 1 und 0 richtige; jede Frage mit richtiger und falscher Rückmeldung
const CORRECT = [1, 0, 1];
for (const right of [3, 2, 1, 0]) {
  document.querySelector('[data-t="ma"]').click();
  const again = [...document.querySelectorAll("#quiz button")].find((b) => /Nochmals/.test(b.textContent)); if (again) again.click();
  await pause();
  for (let q = 0; q < 3; q++) {
    const opts = [...document.querySelectorAll(".opt")];
    opts[q < right ? CORRECT[q] : (CORRECT[q] === 0 ? 1 : 0)].click(); await pause(); grab(document.body);
    document.querySelector(".next").click(); await pause();
  }
  grab(document.body);
}
const missing = [], dict = {}, pats = [];
for (const k of need) {
  if (EXTRA[k] != null) { dict[k] = EXTRA[k]; continue; }
  if (EN.has(k)) { dict[k] = EN.get(k); continue; }
  const p = EN_PATTERNS.find(([re]) => new RegExp(re).test(k));
  if (p) { if (!pats.includes(p)) pats.push(p); for (const idx of p[2] ?? []) { const g = new RegExp(p[0]).exec(k)[idx]; if (EN.has(g)) dict[g] = EN.get(g); } continue; }
  missing.push(k);
}
if (missing.length) { console.error("Ohne englischen Text:\n" + missing.map((m) => " - " + m).join("\n")); process.exit(1); }
if (process.argv.includes("--check")) { console.log(`ok: ${Object.keys(dict).length} Texte, ${pats.length} Muster`); process.exit(0); }
const plain = pats.map(([re, to, idx]) => (idx ? [re instanceof RegExp ? re.source : re, to, idx] : [re instanceof RegExp ? re.source : re, to]));
const block = `/*EN-BEGIN*/var DICT = ${JSON.stringify(dict)}, PATS = ${JSON.stringify(plain)};/*EN-END*/`;
writeFileSync(file, text.replace(/\/\*EN-BEGIN\*\/[\s\S]*?\/\*EN-END\*\//, () => block));
console.log(`geschrieben: ${Object.keys(dict).length} Texte, ${pats.length} Muster`);

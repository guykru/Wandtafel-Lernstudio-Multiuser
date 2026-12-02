import test from "node:test";
import assert from "node:assert/strict";
import { createTranslator } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";

const tick = () => new Promise((r) => setTimeout(r, 10));
function setup(html) {
  const w = makeDom(`<!DOCTYPE html><body><div id="r">${html}</div></body>`);
  const root = w.document.getElementById("r");
  return { w, root, tr: createTranslator(root, EN, EN_PATTERNS) };
}
test("feste Texte, Muster und Attribute werden übersetzt; Fremdes bleibt", () => {
  const { root, tr } = setup('<button aria-label="Tafel vergrössern">Speichern</button><p> Schritt 2 / 5 · 1 gesehen </p><input placeholder="Lektion suchen"><p class="x">Host Pool anlegen</p>');
  tr.enable();
  assert.equal(root.querySelector("button").textContent, "Save");
  assert.equal(root.querySelector("button").getAttribute("aria-label"), "Zoom in");
  assert.equal(root.querySelector("p").textContent, " Step 2 / 5 · 1 seen ");
  assert.equal(root.querySelector("input").getAttribute("placeholder"), "Search lessons");
  assert.equal(root.querySelector(".x").textContent, "Host Pool anlegen");
});
test("später eingefügte und geänderte Texte werden von selbst übersetzt", async () => {
  const { w, root, tr } = setup("<p id='m'></p>");
  tr.enable();
  root.querySelector("#m").textContent = "Gespeichert"; await tick();
  assert.equal(root.querySelector("#m").textContent, "Saved");
  const b = w.document.createElement("button"); b.textContent = "Abbrechen"; b.setAttribute("title", "Schliessen"); root.appendChild(b); await tick();
  assert.equal(b.textContent, "Cancel"); assert.equal(b.getAttribute("title"), "Close");
  b.setAttribute("aria-label", "Markierung 3"); await tick();
  assert.equal(b.getAttribute("aria-label"), "Marker 3");
});
test("disable() stellt die deutschen Texte wieder her und übersetzt nichts mehr", async () => {
  const { root, tr } = setup('<button title="Schliessen">Speichern</button>');
  tr.enable(); tr.disable();
  assert.equal(root.querySelector("button").textContent, "Speichern");
  assert.equal(root.querySelector("button").getAttribute("title"), "Schliessen");
  root.querySelector("button").textContent = "Abbrechen"; await tick();
  assert.equal(root.querySelector("button").textContent, "Abbrechen");
});
test("Bereiche mit translate=no bleiben unberührt", () => {
  const { root, tr } = setup('<div translate="no"><p>Speichern</p></div>');
  tr.enable();
  assert.equal(root.querySelector("p").textContent, "Speichern");
});
test("jedes Muster ist ein gültiger Ausdruck und jede Übersetzung nicht leer", () => {
  for (const [re, to] of EN_PATTERNS) { assert.ok(re instanceof RegExp); assert.ok(to.length > 0); }
  for (const [k, v] of EN) { assert.ok(k.trim() === k && v.length > 0, k); }
});

test("Reste: fehlendes Datum und der eingeklappte Problem-Kasten sind übersetzt", () => {
  const { root, tr } = setup("<p>Stand: unbekannt · Quelle: Claude-Wissen</p><summary>3 aktuelle Probleme mit dieser Technologie</summary><summary>1 aktuelles Problem mit dieser Technologie</summary><legend>Stimme und Wiedergabe</legend>");
  tr.enable();
  assert.equal(root.querySelector("p").textContent, "As of: unknown · Source: Claude's knowledge");
  assert.equal(root.querySelectorAll("summary")[0].textContent, "3 current issues with this technology");
  assert.equal(root.querySelectorAll("summary")[1].textContent, "1 current issue with this technology");
  assert.equal(root.querySelector("legend").textContent, "Voice and playback");
});

// ---------- Review 3 ----------
test("entfernte Knoten bleiben nicht im Übersetzer hängen", async () => {
  const { w, root, tr } = setup("");
  tr.enable();
  for (let i = 0; i < 50; i++) {
    const b = w.document.createElement("button"); b.textContent = "Speichern"; b.setAttribute("title", "Schliessen");
    root.replaceChildren(b); await tick();
  }
  assert.ok(tr.size() <= 4, String(tr.size()));
});
test("Sonderzeichen wie $& im Seitentext werden wörtlich übernommen", () => {
  const { root, tr } = setup("<p>Mehr zu «Preis $$ und $& Test»</p>");
  tr.enable();
  assert.equal(root.querySelector("p").textContent, "More about “Preis $$ und $& Test”");
});

test("Einzahl und Mehrzahl bei Lektionen; text() übersetzt nur bei englischer Oberfläche", () => {
  const { root, tr } = setup("<p>1 Lektion eingelesen. Einträge mit derselben Kennung wurden ersetzt.</p><p>3 Lektionen eingelesen, 1 übersprungen. Einträge mit derselben Kennung wurden ersetzt.</p><p>Sicherung mit 1 Lektion übergeben.</p>");
  assert.equal(tr.text("Mehr zu Host Pool"), "Mehr zu Host Pool");
  tr.enable();
  const ps = [...root.querySelectorAll("p")].map((p) => p.textContent);
  assert.equal(ps[0], "1 lesson restored. Entries with the same ID were replaced.");
  assert.equal(ps[1], "3 lessons restored, 1 skipped. Entries with the same ID were replaced.");
  assert.equal(ps[2], "Backup with 1 lesson handed over.");
  assert.equal(tr.text("Mehr zu Host Pool"), "More about Host Pool");
});

test("neue Texte: Weiterlernen, Sicherungs-Erinnerung und Fortschritt auf der Karte sind übersetzt", () => {
  const { root, tr } = setup('<p>Schritt 3 von 5</p><p>Deine letzte Sicherung ist 27 Tage her. Die Lektionen liegen sonst nur in dieser App.</p><button>Schritt wiederholen</button><g aria-label="Host Pool – Schnellversion – 2 von 5 Schritten gesehen"></g>');
  tr.enable();
  assert.equal(root.querySelectorAll("p")[0].textContent, "Step 3 of 5");
  assert.match(root.querySelectorAll("p")[1].textContent, /^Your last backup was 27 days ago\./);
  assert.equal(root.querySelector("button").textContent, "Repeat step");
  assert.equal(root.querySelector("g").getAttribute("aria-label"), "Host Pool – quick version – 2 of 5 steps seen");
});
test("neue Texte: mehrere Lektionen löschen ist übersetzt", async () => {
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const tr = (t) => EN.get(t) ?? EN_PATTERNS.map(([re, to]) => (re.test(t) ? t.replace(re, to) : null)).find(Boolean) ?? null;
  for (const t of ["1 Lektion markiert.", "3 Lektionen markiert.", "1 Lektion löschen", "3 Lektionen löschen", "Auswahl aufheben", "3 Lektionen wirklich löschen? Das lässt sich nicht rückgängig machen. Unterlektionen bleiben erhalten.",
    "1 Lektion gelöscht.", "3 Lektionen gelöscht.", "Zum Löschen markieren", "Klick auf Lektionen, um sie zu markieren. Gelöscht wird erst nach einer Rückfrage."]) assert.ok(tr(t), `nicht übersetzt: ${t}`);
});
test("neue Texte: Liste nach Thema ist übersetzt", async () => {
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const tr = (t) => EN.get(t) ?? EN_PATTERNS.map(([re, to]) => (re.test(t) ? t.replace(re, to) : null)).find(Boolean) ?? null;
  for (const t of ["Nach Thema", "Lektionen nach Thema", "1 Unterthema", "3 Unterthemen", "2 / 4 gesehen", "1 Karte fällig", "3 Karten fällig", "Unterthemen verbergen", "Unterthemen zeigen", "steht schon unter:", "ist schon ein eigenes Hauptthema", "Verweise zeigen", "Verweise verbergen", "(ohne Titel)", "Ganzer Bildschirm", "Browser-Vollbild: verfügbar", "Browser-Vollbild: nicht verfügbar"]) assert.ok(tr(t), `nicht übersetzt: ${t}`);
});
test("neue Texte: Multiple Choice ist übersetzt", async () => {
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const tr = (t) => EN.get(t) ?? EN_PATTERNS.map(([re, to]) => (re.test(t) ? t.replace(re, to) : null)).find(Boolean) ?? null;
  for (const t of ["Multiple Choice", "Auswahlfragen zur Lektion. Claude schreibt sie einmal; danach bleiben sie gespeichert.", "Claude schreibt die Fragen …", "Nochmals versuchen", "Frage 1 von 5", "Richtig.", "Nicht richtig.", "Richtig ist:",
    "Nächste Frage", "Ergebnis zeigen", "3 von 5 richtig.", "Nochmals", "Neue Fragen erzeugen", "Die Lektion wurde seither geändert. Die Fragen passen vielleicht nicht mehr ganz.",
    "Multiple Choice: Auswahlfragen von Claude zur Lektion (ein Aufruf pro Lektion)"]) assert.ok(tr(t), `nicht übersetzt: ${t}`);
});
test("neue Texte: Notizen, Selbsttest, eigene Karten, Rückblick, Sicherung und Teil-Aktualisierung sind übersetzt", async () => {
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const tr = (t) => EN.get(t) ?? EN_PATTERNS.map(([re, to]) => (re.test(t) ? t.replace(re, to) : null)).find(Boolean) ?? null;
  for (const t of ["Meine Notizen", "Als Notiz speichern", "Karten bearbeiten", "Karte hinzufügen", "Vorderseite (Frage)", "Selbsttest: 3 Fragen zur Lektion", "Selbsttest: 2 Fragen zur Lektion", "Frage 2 von 3", "Antwort zeigen",
    "Selbsttest fertig: 2 von 3 gewusst.", "Rückblick: letzte 7 Tage", "3 Lektionen gelernt, davon 1 abgeschlossen.", "12 Karten wiederholt · 4 heute fällig · 6 in den nächsten 7 Tagen fällig.", "2 Lernpfade sind noch offen.",
    "Sicherung mit 3 Lektionen und 2 Bildern übergeben.", "2 Bilder wiederhergestellt.", "3 Einträge der Warteschlange wieder offen.", "Nur Probleme und Praxis prüfen", "Geprüft am 28.11.2026 anhand aktueller Quellen.",
    "4 ausgeblendete Karten wieder zeigen", "Es gibt schon eine Karte mit dieser Vorderseite.", "«Aktuelle Probleme» und «In der Praxis» wurden geprüft."]) assert.ok(tr(t), `nicht übersetzt: ${t}`);
});

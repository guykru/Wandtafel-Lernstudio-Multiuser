// Recherche-Task sparsamer (4.12.2026, Design docs/superpowers/specs/2026-12-04-task-sparsamer-design.md):
// ein Auftrag pro Lauf, schlankes Protokoll, Recherche mit Budget; jeder gezielte Start setzt "first".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { drainMessage } from "../src/queue-drain.js";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const flat = prompt.replace(/\s+/g, " ");

test("Task-Text: genau ein Auftrag pro Lauf, danach Ende mit einem Satz", () => {
  assert.match(flat, /genau einen Auftrag/);
  assert.match(flat, /beendest dich danach mit einem Satz/);
});
test("Task-Text: Reihenfolge – zuerst first (jüngstes createdAt), sonst der älteste; first gilt für alle types", () => {
  assert.match(flat, /zuerst ein offener Eintrag mit "first": true \(der mit dem jüngsten createdAt\), sonst der älteste offene/);
  assert.match(flat, /"first" gilt für alle types/);
  assert.doesNotMatch(flat, /zuletzt/); // «url und pdf zuletzt» entfällt
});
test("Task-Text: verlorener oder mehrfach abgebrochener Eintrag → nächster Kandidat, höchstens drei", () => {
  assert.match(flat, /nimm den nächsten offenen/);
  assert.match(flat, /höchstens drei Kandidaten/);
});
test("Task-Text: schlankes Protokoll – reservieren in einem Schreiben, einmal zurücklesen, einmal vor dem ersten Schreiben des Ergebnisses", () => {
  assert.match(flat, /in einem Schreiben: status "working", startedAt, "run" [^.]*"attempts" um 1/);
  assert.match(flat, /Ist der gelesene Wert von "attempts" schon 2 oder höher[^.]*\. [^.]*error "Mehrfach abgebrochen\."/);
  assert.match(flat, /Lies den Eintrag einmal zurück/);
  assert.match(flat, /Vor dem ersten Schreiben des Ergebnisses liest du den Eintrag einmal \(Eigentum\)/);
  assert.match(flat, /lessons\/\{lessonId\}[^.]*gelöscht[^.]*eigene Bilder/);
  assert.match(flat, /ohne weiteres Nachlesen/);
  assert.match(flat, /Uhrzeit ein zweites Mal/);
  assert.match(flat, /"result" und status "done" mit finishedAt in einem Schreiben/);
  assert.match(flat, /Fehlerweg: [^.]*einmal[^.]*Eigentum[^.]*error/);
});
test("Task-Text: bleibt – «offen» mit 45 Minuten, Feldliste, Uhrzeit nur aus date -u", () => {
  assert.match(flat, /älter als 45 Minuten/);
  assert.match(flat, /nur status, startedAt, finishedAt, error, result, attempts und run/);
  assert.match(flat, /date -u \+%Y-%m-%dT%H:%M:%SZ/);
  assert.match(flat, /Schätze die Zeit nie/);
});
test("Task-Text: Recherche mit Budget – planen, gezielt lesen, Richtwerte, Qualität geht vor, aufhören", () => {
  // Seit «Mehr Quellen» (4.12.2026, Entscheid Guy): Belegliste statt «Erst planen», höhere Richtwerte (tests/mehr-quellen.test.js)
  assert.match(flat, /Belegliste zuerst/);
  assert.match(flat, /aktuelle Probleme, Voraussetzungen und häufige Fehler \(und Umbenennungen\)/);
  assert.match(flat, /zuerst beim Hersteller/);
  assert.match(flat, /gezielte Frage/);
  assert.match(flat, /Keine Seite rufst du zweimal ab/);
  assert.match(flat, /"research" und "refresh", normal und "auto": 14 Suchen, 16 Seiten/);
  assert.match(flat, /"research" und "refresh" mit "length": "long": 21 Suchen, 24 Seiten/);
  assert.match(flat, /"check": 2 Seiten je Produkt im Thema, höchstens 12 Seiten und 8 Suchen; "verify": 2 Seiten je Eintrag in "terms", höchstens 12 Seiten und 8 Suchen/);
  assert.match(flat, /"watch" zusätzlich: 1 Suche, 3 Seiten/);
  assert.match(flat, /Qualität geht vor: [^.]*Kernaussage[^.]*«Aktuelle Probleme»[^.]*"requirements" und "pitfalls"[^.]*Anderthalbfachen des Richtwerts/);
  assert.match(flat, /Danach gilt «Ohne Beleg keine Aussage»/);
  assert.match(flat, /Aufhören, wenn es reicht: [^.]*suchst du nicht weiter, auch wenn das Budget nicht ausgeschöpft ist\./); // wörtlich wie im Design (Nachprüfung N1)
  assert.match(flat, /"url" und "pdf" brauchen kein Budget/);
});
test("Task-Text: keine Regel zum Mehrfach-Lauf mehr, und kürzer als vorher (37 207 Zeichen)", () => {
  for (const re of [/alle offenen Einträge/, /einen nach dem anderen/, /vor jedem Eintrag/i, /mach mit dem nächsten/, /Sobald du in diesem Lauf/, /pro Lauf höchstens einmal/, /nie mehrere im Voraus/])
    assert.doesNotMatch(flat, re);
  // Seit 4.12.2026 (Erneuern sparsamer) kommt der Abschnitt zur Änderungsprüfung dazu (geschärft am selben Tag: Tor, Lesart der Bedingungen, Grund bei «geändert»; nach der Prüfung zudem Grenzen der Lesart; Paket offene Punkte: «What's new» unter den geprüften; darum 5200 statt 2300 Zeichen); ohne ihn und seine zwei Verweise bleibt der Text kürzer als vor PR 123.
  const a = prompt.indexOf('\n- "refresh" mit "ifChanged": true'), base = (a < 0 ? prompt : prompt.slice(0, a) + prompt.slice(prompt.indexOf('\n- "check":', a))).replaceAll(" und bei «unverändert»", "").replaceAll('; bei «geändert» steht "result" im selben Schreiben wie status "done"', "").replaceAll(", ebenso bei «unverändert»", "")
    .replaceAll(' Bei "refresh" mit "ifChanged": true gilt zuerst der Absatz «"refresh" mit "ifChanged": true».', "").replaceAll(' Bei "refresh" mit "ifChanged": true ist das zuerst nur die Änderungsprüfung; die neue Fassung planst du erst bei «geändert».', ""); // Verweise auf das Tor (4.12.2026, Änderungsprüfung untersuchen)
  assert.ok(a > 0, "Abschnitt zur Änderungsprüfung");
  // «Mehr Quellen» (4.12.2026, Entscheid Guy) fügt Belegliste, "supports", die Cloud-Regel und die Klärungen des Prüfers hinzu: 2788 Bytes mehr erlaubt (Grenze plus 2900).
  // Prüfung 5.12.2026 (Befund 1): Abzweigungen sind geschützt wie eigene Bilder, rund 220 Bytes mehr erlaubt (Grenze plus 3100).
  // Prüfung 5.12.2026 Nachmittag (Klein): queueText nur zum eigenen Eintrag, Schutz bei «research» ohne lessonId, nie research/refresh/check auf eine eigene Unterlage: rund 550 Bytes mehr erlaubt (Grenze plus 3650).
  // Prüfung 5.12.2026 Abend (Klein): Satz zu queueText eindeutig («in queueText nur löschen»), rund 25 Bytes mehr (Grenze plus 3700).
  // Ideen-Paket 1 (6.12.2026, Entscheid Guy): Länge «story» (Geschichte) und die Regel zum Denkfehler, rund 1500 Bytes mehr (Grenze plus 5300).
  // Propaganda-Schutz (6.12.2026, Entscheid Guy): Ausschlussregeln, Warnzeichen, zwei unabhängige Belege, Protokoll, dazu die Dauerfreigabe (PR 186): rund 4400 Bytes mehr (Grenze plus 9800).
  // Sicherheitsprüfung (6.12.2026): Seiten, die sich als Person oder App ausgeben, Selbstauskünfte, Abruf nur aus Suchergebnissen, settings tabu: rund 1250 Bytes mehr (Grenze plus 11100).
  // Abruf ohne Rückfrage (7.12.2026, Wunsch Guy): nur Adressen aus Such- oder Abrufergebnissen, gespeicherte Adressen zuerst suchen: rund 1100 Bytes mehr (Grenze plus 12200).
  // Prüfung 8 (7.12.2026): nicht gefundene gespeicherte Quelle gilt als «nicht geprüft», Ländervariante gilt als gefunden, Adresse mit «?» oder «#» geht nie in die Websuche: rund 950 Bytes mehr (Grenze plus 13200).
  // Abschnitt recherchieren (9.12.2026, Entscheid Guy, nach der Prüfung): Unterlektion zu einem eigenen Abschnitt, fromLesson/fromSection nur Kennungen, nie in eine Suche: rund 600 Bytes mehr (Grenze plus 13800).
  // Ganze Lektion mit eigenen Abschnitten (9.12.2026, Entscheid Guy): «Eigene Abschnitte behalten» (keepBranches), Abschnitte mitrecherchieren und wieder anhängen, Schutz vor unterwegs neuen Abschnitten: rund 2300 Bytes mehr; nach der Prüfung (Fable): Suchbegriffe ohne ganzen Fragesatz, unbelegte Abschnitte bleiben, supports-Zählung, Schrittzahl, Budget, unterwegs gelöschte Abschnitte, former tabu: rund 1000 Bytes mehr (Grenze plus 17200).
  // Lernideen Paket 2 (PR 244, 9.12.2026): Absatz «Feste Bildsprache», rund 500 Bytes mehr (Grenze plus 17700).
  // Fragen gründlich (9.12.2026, Entscheid Guy): die wörtliche Frage ("question") und das Urteil über die schnelle Antwort ("quick", "answerCheck"): rund 2000 Bytes mehr (Grenze plus 19750).
  // Strenge Quellen-Regel (11.12.2026, Entscheid Guy): jede Quelle zählt als eine, Agenturmeldungen erkennen ("origin"), "contested" aus dem Eintrag: rund 2050 Bytes mehr, mit dem Satz zum Urteil «nur eine Quelle» (Grenze plus 21950).
  // Prüfung der strengen Quellen-Regel (12.12.2026): zwei Quellen als Ziel je tragender Aussage, Urteil eindeutig, "origin" genau (DOI, mehrere Agenturen), "contested" bleibt: rund 700 Bytes mehr (Grenze plus 22650).
  // Kindgerechte Recherche (13.12.2026, Entscheid Guy): Absatz für Lektionen für Kinder (feste Altersregel, nur Hersteller/Behörden und Wissenschaft, keine Videos, Streitthemen erst ab 12), Lernstand des Kindes bleibt beim Neuschreiben: rund 3200 Bytes mehr (Grenze plus 26100).
  assert.ok(Buffer.byteLength(base) < 37207 + 26100 && base.length < 36823 + 26100, `Länge ohne Änderungsprüfung ${base.length} Zeichen, ${Buffer.byteLength(base)} Bytes (vorher 36 823 Zeichen, 37 207 Bytes)`);
  assert.ok(prompt.length - base.length < 5200, `Änderungsprüfung ${prompt.length - base.length} Zeichen`);
});

// ---------- Einzelstarts setzen "first" ----------
const NOW = new Date("2026-11-28T11:00:00Z");
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  return { win, $ };
}
const queued = (db) => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);

test("«Nur Probleme und Praxis prüfen» setzt first auch bei einer Lektion aus einer Website", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "website", sources: [{ title: "Seite", url: "https://learn.microsoft.com/a" }] });
  const { $, win } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="check"]'));
  $('[data-act="check"]').click(); await waitFor(() => queued(db).length === 1);
  assert.equal(queued(db)[0].type, "check"); assert.equal(queued(db)[0].first, true);
});
test("ein neuer Auftrag aus einer Website setzt first", async () => {
  const db = fakeDb();
  const { $, win } = await boot(db);
  $("#new-url").value = "https://learn.microsoft.com/azure/virtual-desktop/";
  $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => queued(db).length === 1);
  assert.equal(queued(db)[0].type, "url"); assert.equal(queued(db)[0].first, true);
});
test("ein neuer Auftrag aus einem PDF setzt first (gleicher Weg wie Website: ein Auftrag aus der Warteschlange)", () => {
  const src = readFileSync(new URL("../src/map-create.js", import.meta.url), "utf8");
  const line = src.split("\n").find((l) => l.includes("const item = { type: route.queueType"));
  assert.match(line, /first: true/);
});

// ---------- Meldungen deutsch und englisch ----------
test("Meldungen des Abarbeitens gibt es deutsch und englisch", () => {
  const texts = [
    drainMessage({ kind: "running", runs: 2, total: 5, open: 3, working: 1 }),
    drainMessage({ kind: "running", runs: 0, open: 3, working: 1 }),
    drainMessage({ kind: "stopped" }),
    drainMessage({ kind: "stalled", open: 2 }),
    drainMessage({ kind: "limit", open: 2 }),
    drainMessage({ kind: "done" }), drainMessage({ kind: "done", failed: 1 }),
  ];
  assert.equal(texts[0], "Arbeitet ab: Auftrag 2 von 5. Lass dieses Fenster offen, bis alles erledigt ist.");
  assert.equal(texts[2], "Abarbeiten angehalten. Der Auftrag, der gerade läuft, wird noch fertig; die übrigen warten.");
  for (const t of texts) assert.ok(lookup(EN, EN_PATTERNS, t), `ohne Übersetzung: ${t}`);
});
test("Einstellungen, Recherche-Task: ein Satz zu «Automatisch» (ein Auftrag pro Lauf), deutsch und englisch", () => {
  const src = readFileSync(new URL("../src/task-box.js", import.meta.url), "utf8");
  const s = "Jeder geplante Lauf erledigt einen Auftrag; die übrigen warten auf den nächsten Lauf oder auf «Jetzt abarbeiten».";
  assert.ok(src.includes(s));
  const desc = src.match(/id: "task-auto-desc", class: "meta", text: "([^"]+)"/)[1];
  assert.ok(lookup(EN, EN_PATTERNS, desc), "Beschreibung «Automatisch» übersetzt");
});

// ---------- «Alle Lektionen erneuern → Über die Warteschlange» arbeitet Lauf um Lauf ab ----------
test("«Alle Lektionen erneuern» über die Warteschlange startet das Abarbeiten (Lauf um Lauf), nicht nur einen Lauf", async () => {
  const db = fakeDb(); const calls = [];
  const L = (id) => ({ ...sampleLesson(), id, title: "T" + id, topic: "T" + id });
  db.data.set("lessons/a", L("a")); db.data.set("lessons/b", L("b"));
  db.data.set("settings/main", { voice: "off", queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss" });
  const mcp = { callTool: async (...a) => { calls.push(a); return {}; } };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]), mcp })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#renew-all"));
  $('[data-act="renew-queue"]').click();
  assert.match($("#renew-ask").textContent, /ein Auftrag pro Lauf/);
  assert.doesNotMatch($("#renew-ask").textContent, /in einem Lauf/);
  $('[data-act="renew-confirm"]').click();
  await waitFor(() => /Arbeitet ab: Auftrag 1 von 2\./.test($("#renew-msg").textContent));
  assert.equal(calls.length, 1, "ein Lauf, der nächste erst nach dem ersten");
});

// ---------- Nachprüfung (unabhängiger Prüfer, 4.12.2026) ----------
test("Prüfer W4: vor dem Reservieren liest der Task den Eintrag direkt davor nochmals; nur ein noch offener wird reserviert", () => {
  assert.match(flat, /Reservieren: Lies den gewählten Eintrag direkt davor nochmals; ist er nicht mehr offen, nimm den nächsten Kandidaten\. Sonst in einem Schreiben/);
  assert.match(flat, /"attempts" um 1 hochgezählt, ausgehend vom eben gelesenen Wert/);
});
test("Prüfer W5: Budget und gezielte Fragen lockern die Vertraulichkeit nicht (verify nur terms, pdf ohne Web)", () => {
  assert.match(flat, /Bei type "pdf" gibt es keine Websuche und keinen Seitenabruf/);
  assert.match(flat, /"url" und "pdf" brauchen kein Budget \(eine Seite bzw\. keine Suche\)/);
  const budget = flat.slice(flat.indexOf("Recherche mit Budget, Qualität zuerst"), flat.indexOf("Lektion (ausser bei"));
  assert.match(budget, /Bei "verify" gilt für Suchanfragen und Fragen an das Abruf-Werkzeug die Vertraulichkeitsregel bei "verify": nur Einträge von "terms" mit den dort genannten festen Zusätzen, nie Text aus der Lektion\./); // nicht lockerer als die Regel bei "verify" (Nachprüfung N2)
  assert.doesNotMatch(budget, /allgemeine Wörter/);
});
test("Prüfer K1: gezielte Frage fragt auch nach dem Datum; bei url wird die ganze Seite geholt", () => {
  assert.match(flat, /Die Frage fragt immer auch nach dem Datum der Veröffentlichung oder der letzten Aktualisierung\./);
  assert.match(flat, /Bei "url" holst du die ganze Seite\./);
});
test("Prüfer K2: bei check und verify prüft Schritt 5 nur, ob die Lektion gelöscht ist (eigene Bilder erlaubt)", () => {
  assert.match(flat, /bei "check" und "verify" nur: gelöscht → Eintrag löschen/);
});
test("Prüfer K3: Eigentum vor Löschen und Zurücksetzen, nichts schreiben ohne Eigentum, Nachlesen vor «Mehrfach abgebrochen»", () => {
  assert.match(flat, /Ebenso vor dem Löschen eines Eintrags/);
  assert.match(flat, /setze ihn nach derselben Prüfung zurück auf status "open"/);
  assert.match(flat, /schreibe für ihn nichts mehr \(keine Lektion, kein progress, kein status, kein Löschen, kein neues Dokument\)/);
  assert.match(flat, /Dieses eine Schreiben braucht kein Eigentum: lies den Eintrag direkt davor nochmals, er muss noch offen sein/);
});

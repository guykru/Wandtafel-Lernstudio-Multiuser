// Änderungsprüfung untersuchen (4.12.2026): Abnahme von PR 126 nicht bestanden. Ursache: «Im Zweifel gilt «geändert»» griff bei
// Dingen, die keine Änderung belegen (dieselbe Seite unter anderem Pfad, Hinweis aus unzulässiger Quelle, andere Beispiele), und der
// Task recherchierte vor dem Urteil schon für eine neue Fassung. Siehe docs/superpowers/plans/2026-12-04-aenderungspruefung-untersuchen.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const flat = md.replace(/\s+/g, " ");
const part = () => { const a = flat.indexOf('- "refresh" mit "ifChanged": true'); return a < 0 ? "" : flat.slice(a, flat.indexOf('- "check":', a)); };

test("Tor: zuerst nur prüfen, keine Recherche für eine neue Fassung, bevor das Urteil feststeht", () => {
  const p = part();
  const gate = p.indexOf("Zuerst nur prüfen:");
  assert.ok(gate > 0 && gate < p.indexOf("Rufe die gespeicherten Quellen"), "das Tor steht vor dem Abrufen");
  assert.match(p, /Zuerst nur prüfen: Bis das Urteil feststeht, rufst du nur gespeicherte Quellen der Lektion ab und suchst nur nach Neuem wie unten; keine andere Suche und kein anderer Abruf\./);
  // der allgemeine Absatz und das Budget verweisen auf das Tor
  assert.match(flat, /- "research" und "refresh": Bei "refresh" mit "ifChanged": true gilt zuerst der Absatz «"refresh" mit "ifChanged": true»\./);
  assert.match(flat, /Bei "refresh" mit "ifChanged": true ist das zuerst nur die Änderungsprüfung; die neue Fassung planst du erst bei «geändert»\./);
});

test("Bedingungen bleiben wörtlich, im Zweifel weiterhin «geändert»", () => {
  const p = part();
  for (const s of ["«Unverändert» gilt nur, wenn alles zutrifft:",
    "(1) jede geprüfte Quelle ist erreichbar und am selben Ort (keine Umleitung auf eine andere Seite oder ein anderes Produkt);",
    "(2) keine geprüfte Quelle widerspricht einer Aussage der Lektion;",
    "(3) die Suche zeigt keine Umbenennung, Abkündigung, kein geändertes Vorgehen und keine geänderte Voraussetzung, die eine Aussage der Lektion betrifft;",
    "(4) mindestens eine Quelle mit \"kind\" \"vendor\" oder \"science\" wurde in diesem Lauf abgerufen und gelesen.",
    "Im Zweifel gilt «geändert».", "Ein neueres Datum allein ohne inhaltliche Änderung zählt nicht als geändert.",
    "Eine Quelle, deren Abruf scheitert, ist geprüft und nicht erreichbar."]) assert.ok(p.includes(s), s);
  assert.doesNotMatch(flat, /Im Zweifel gilt «unverändert»/);
});

test("Lesart: dieselbe Seite unter anderem Sprachteil oder neuem Pfad mit demselben Titel ist «am selben Ort»", () => {
  const p = part();
  assert.match(p, /«Am selben Ort» ist eine Seite auch unter einer anderen Ländervariante derselben Sprache in ihrer Adresse \(etwa \/en-us\/ statt \/en-au\/ oder ganz ohne\) und unter einem neuen Pfad, wenn dort derselbe Artikel steht: derselbe Titel wie auf der Seite gelesen, dasselbe Produkt \(ein anderer Produktname im Pfad ist ein anderes Produkt\), kein Archiv- oder Vorgängerpfad und kein Hinweis auf eine Abkündigung; sonst ist es eine andere Seite\./);
  // Prüfer, Befund 4 und 11: Archiv, Vorgängerprodukt und Übersetzungen gelten nicht als «am selben Ort»
  assert.doesNotMatch(p, /andere Sprachvariante/);
});

test("Lesart: was ein Widerspruch ist und was Zweifel auslöst", () => {
  const p = part();
  assert.match(p, /Ein Widerspruch ist eine Stelle, die eine Aussage der Lektion als falsch oder überholt zeigt; ein anderes Beispiel oder eine andere Formulierung ist keiner, ebenso wenig, dass eine Seite eine Aussage nicht erwähnt, die sich auf eine andere Seite stützt\./);
  // Prüfer, Befund 1: eine Aussage, die aus ihrer Quelle verschwunden ist, heisst «geändert»
  assert.match(p, /Steht eine Aussage, die sich auf eine geprüfte Seite stützt, dort nicht mehr, gilt «geändert»\./);
  // Prüfer, Befund 2: Herstellerseiten zählen immer; die Liste wörtlich wie in «Quellen und Aktualität»
  assert.match(p, /Zweifel braucht einen Anlass aus einer Quelle, die nach «Quellen und Aktualität» als Beleg zählt; Herstellerseiten \(ausser Foren und Frage-Antwort-Seiten\) zählen immer, auch ohne Autorin, Autor oder Datum\. Ein Hinweis nur aus einer dort ausgeschlossenen Quelle \(Forum oder Frage-Antwort-Seite, Blog oder Artikel ohne erkennbare Autorin oder Autor oder ohne Datum, Inhaltsfarm, KI-Sammelseite\) ist kein Anlass\./);
  assert.doesNotMatch(p, /Seite ohne Autorin oder Autor oder ohne Datum/);
  // Prüfer, Befund 3: ein Treffer einer Herstellerseite genügt, auch ohne Abruf
  assert.match(p, /Ein Treffer der Suche nach Neuem auf einer Herstellerseite, der eine Umbenennung, Abkündigung, ein geändertes Vorgehen, eine geänderte Voraussetzung oder sonst eine Aussage der Lektion als überholt nennt \(etwa «Preview» statt allgemein verfügbar\), ist ein Anlass, auch wenn nur sein Ausschnitt vorliegt\./);
  // Prüfer, Befund 10
  assert.match(p, /Neue Funktionen, die keine Aussage der Lektion betreffen, machen sie nicht «geändert»; löst eine neue Funktion das beschriebene Vorgehen als empfohlenen Weg ab, ist das ein geändertes Vorgehen\./);
});

test("Prüfer, Befund 5: nach «unverändert» keine weitere Recherche, Mindestzahlen gelten nicht", () => {
  assert.match(part(), /Bei «unverändert» keine weitere Suche und kein weiterer Abruf: "issues", "requirements" und "pitfalls" enthalten, was die gelesenen Seiten belegen; die Mindestzahlen gelten hier nicht\./);
});

test("Prüfer, Befund 8: Schritt 5 nennt auch «geändert» mit result", () => {
  assert.match(flat, /Bei type "check" und "verify" schreibst du "result" und status "done" mit finishedAt in einem Schreiben, ebenso bei «unverändert»; bei «geändert» steht "result" im selben Schreiben wie status "done"\./);
});

test("Suche nach Neuem auch bei heutigem asOf", () => {
  assert.match(part(), /Mindestens 1 und höchstens 2 Suchen nach Neuem seit "asOf" \(ist "asOf" heute: zum aktuellen Stand\): Release Notes, Known Issues, Abkündigungen, Umbenennungen zum Thema\./);
});

test("Geändert: Grund im Eintrag (result mit unchanged false), im selben Schreiben wie status done", () => {
  const p = part();
  assert.match(p, /Lege dabei im selben Schreiben wie status "done" im Eintrag "result": \{ "unchanged": false, "checkedAt": das heutige Datum als JJJJ-MM-TT, "changed": \[ \{ "url": die geprüfte Quelle oder der Suchtreffer, "claim": die betroffene Aussage der Lektion, kurz, "finding": was die Quelle heute sagt, ein Satz, oder "nicht erreichbar" \} \] \} ab, mit mindestens einem und höchstens 5 Einträgen;/);
  // result ist ein Feld, das der Task schon schreiben darf: die Liste der erlaubten Felder bleibt gleich
  assert.match(flat, /Ändere bei bestehenden Einträgen nur status, startedAt, finishedAt, error, result, attempts und run/);
});

test("Verweis bei guide zeigt auf die richtige Stelle", () => {
  assert.doesNotMatch(flat, /unverändert übernimmst \(siehe Schritt 3\)/);
  assert.match(flat, /unverändert übernimmst \(siehe oben\)/); // die Regel steht oben bei «"research" und "refresh"»
});

// ---------- App ----------
const NOW = new Date("2026-12-04T11:00:00Z");
const lesson = () => ({ ...sampleLesson(), status: "researched", asOf: "2026-12-04", sourceType: "research", cloud: true,
  sources: [{ title: "Doku neu", url: "https://learn.microsoft.com/neu", kind: "vendor", date: "2026-11-30" }] });
const changed = { unchanged: false, checkedAt: "2026-12-04", changed: [{ url: "https://learn.microsoft.com/a", claim: "Heisst Windows Virtual Desktop.", finding: "Heisst heute Azure Virtual Desktop." }] };

test("App: ein refresh «geändert» mit Grund ist kein Prüfergebnis – die neu geschriebene Lektion bleibt, kein Fehler, der Eintrag wird aufgeräumt", async () => {
  for (const entry of [{ ifChanged: true }, {}]) {
    const db = fakeDb(), s = createStore(db, { now: () => NOW });
    db.data.set("lessons/l1", lesson());
    db.data.set("queue/q1", { id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", status: "done", result: changed, ...entry });
    const before = structuredClone(db.data.get("lessons/l1"));
    assert.deepEqual(await s.applyChecks(), [], "nichts zu übernehmen");
    assert.equal(db.data.get("queue/q1")?.status ?? "weg", "weg", "kein Fehler, gleich aufgeräumt (Paket offene Punkte, Prüfer Befund 3)");
    const { changedReason, ...rest } = db.data.get("lessons/l1");
    assert.deepEqual(rest, before, "Lektion sonst unverändert (Paket offene Punkte: nur der Grund kommt dazu, wenn die Fassung neu ist)");
    void changedReason;
    const dump = await s.exportAll();
    assert.equal(dump.queue.some((q) => q.id === "q1"), false, "geht nicht als Prüfergebnis in die Sicherung");
    await s.pruneQueue();
    assert.equal(db.data.has("queue/q1"), false, "aufgeräumt wie ein gewöhnlicher erledigter Auftrag");
  }
});

test("Prüfer, Befund 7: ein Grund ohne sauberes unchanged false (changed vorhanden) ist ebenfalls kein Prüfergebnis; Unbrauchbares bleibt ein Fehler", async () => {
  for (const res of [{ checkedAt: "2026-12-04", changed: changed.changed }, { ...changed, unchanged: "false" }]) {
    const db = fakeDb(), s = createStore(db, { now: () => NOW });
    db.data.set("lessons/l1", lesson());
    db.data.set("queue/q1", { id: "q1", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "done", result: res });
    assert.deepEqual(await s.applyChecks(), []);
    assert.notEqual(db.data.get("queue/q1")?.status, "error", JSON.stringify(res));
  }
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", lesson());
  db.data.set("queue/q1", { id: "q1", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "done", result: { unchanged: "ja" } });
  await s.applyChecks();
  assert.equal(db.data.get("queue/q1").status, "error", "unbrauchbar, ohne Grund");
  // ausdrücklich «unverändert» geht vor einem überzähligen Feld "changed": applyChecks bearbeitet es (übernimmt es oder meldet einen Fehler), überspringt es nie still
  const c = fakeDb(), u = createStore(c, { now: () => NOW });
  c.data.set("lessons/l1", lesson());
  c.data.set("queue/q1", { id: "q1", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "done", result: { unchanged: true, checkedAt: "2026-12-04", changed: [] } });
  const got = await u.applyChecks();
  assert.ok(got.includes("l1") || c.data.get("queue/q1")?.status === "error", "nicht still übersprungen");
});

test("Sicherung: ein erledigter refresh «geändert» wird beim Einlesen übersprungen", async () => {
  const a = fakeDb(), s = createStore(a, { now: () => NOW });
  a.data.set("lessons/l1", lesson());
  const dump = await s.exportAll();
  dump.queue = [{ id: "q9", type: "refresh", ifChanged: true, lessonId: "l1", topic: "AVD", status: "done", result: changed }];
  const b = fakeDb(), t = createStore(b, { now: () => NOW });
  await t.importAll(dump);
  assert.equal(b.data.has("queue/q9"), false);
});

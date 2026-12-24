// Strenge Quellen-Regel (Entscheid Guy, 11.12.2026): Jede einzelne Quelle zählt nur als eine Quelle, auch Hersteller, Behörde und Wissenschaft.
// «Belegt» erst ab zwei unabhängigen Quellen. Dieselbe Agenturmeldung, Pressemitteilung oder Studie auf mehreren Seiten zählt als eine.
// Politik und andere umstrittene Themen: der Auftrag trägt "contested": true, auch wenn die Recherche-KI das nicht selbst erkennt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stepLevels, originOf, independentCount, contestedTopic, cleanOrigin } from "../src/source-trust.js";
import { validateLesson, coverage } from "../src/schema.js";
import { createStore, DEFAULT_SETTINGS } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const lv = (src, opts) => stepLevels(src, [0], opts)[0].level;

test("Eine einzelne Quelle ist nie «belegt», auch nicht Hersteller, Behörde oder Wissenschaft", () => {
  for (const kind of ["vendor", "science", "expert", "press", ""]) assert.equal(lv([{ url: "https://learn.microsoft.com/a", kind, supports: [1] }]), "unsure", kind);
  assert.equal(lv([{ url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] }, { url: "https://support.microsoft.com/b", kind: "vendor", supports: [1] }]), "unsure", "zwei Seiten desselben Herausgebers");
  assert.equal(lv([{ url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] }, { url: "https://www.nist.gov/b", kind: "vendor", supports: [1] }]), "ok");
});

test("Agenturmeldung: dieselbe Meldung auf zwei Zeitungsseiten zählt als eine", () => {
  const a = { url: "https://www.nzz.ch/a", kind: "press", supports: [1], origin: "Keystone-SDA" };
  assert.equal(lv([a, { url: "https://www.tagesanzeiger.ch/b", kind: "press", supports: [1], origin: "SDA" }]), "unsure", "Namen der Agentur in zwei Schreibweisen");
  assert.equal(lv([a, { url: "https://www.keystone-sda.ch/x", kind: "press", supports: [1] }]), "unsure", "die Agentur selbst");
  assert.equal(lv([{ url: "https://www.spiegel.de/a", supports: [1], origin: "dpa" }, { url: "https://www.zeit.de/b", supports: [1], origin: "Deutsche Presse-Agentur" }]), "unsure");
  assert.equal(lv([{ url: "https://www.bbc.com/a", supports: [1], origin: "Reuters" }, { url: "https://www.reuters.com/b", supports: [1] }]), "unsure");
  assert.equal(lv([{ url: "https://www.bbc.com/a", supports: [1], origin: "Associated Press" }, { url: "https://apnews.com/b", supports: [1] }]), "unsure");
  assert.equal(lv([{ url: "https://www.lemonde.fr/a", supports: [1], origin: "AFP" }, { url: "https://www.lefigaro.fr/b", supports: [1], origin: "Agence France-Presse" }]), "unsure");
  // Zwei verschiedene Agenturen oder eine eigene Recherche: unabhängig
  assert.equal(lv([a, { url: "https://www.spiegel.de/b", supports: [1], origin: "dpa" }]), "ok");
  assert.equal(lv([a, { url: "https://www.srf.ch/b", supports: [1] }]), "ok");
});

test("Agentur im Titel erkannt, auch ohne Feld origin", () => {
  assert.equal(lv([{ url: "https://www.bbc.com/a", title: "Vote count delayed (Reuters)", supports: [1] }, { url: "https://www.cnn.com/b", title: "Reuters: vote count delayed", supports: [1] }]), "unsure");
  assert.equal(lv([{ url: "https://www.nzz.ch/a", title: "Bundesrat beschliesst X | Keystone-SDA", supports: [1] }, { url: "https://www.blick.ch/b", title: "Bundesrat beschliesst X (sda)", supports: [1] }]), "unsure");
  assert.equal(originOf({ url: "https://example.org/a", title: "Mit Daten vom Statistikamt" }), "", "kein Agenturname");
  assert.equal(originOf({ url: "https://example.org/a", title: "Leitlinie der APA" }), "", "«APA» im Titel bleibt mehrdeutig");
});

test("Dieselbe Pressemitteilung oder Studie: gleicher Ursprung zählt einmal; Adresse als Ursprung = deren Herausgeber", () => {
  assert.equal(lv([{ url: "https://a-zeitung.ch/a", supports: [1], origin: "Medienmitteilung BAG 3.12.2026" }, { url: "https://b-zeitung.ch/b", supports: [1], origin: "medienmitteilung  bag 3.12.2026" }]), "unsure");
  assert.equal(lv([{ url: "https://a-zeitung.ch/a", supports: [1], origin: "https://www.bag.admin.ch/news/1" }, { url: "https://www.bag.admin.ch/x", kind: "vendor", supports: [1] }]), "unsure");
  assert.equal(lv([{ url: "https://news.example.org/a", supports: [1], origin: "doi.org/10.1136/bmj.g7015" }, { url: "https://www.bmj.com/content/349/bmj.g7015", kind: "science", supports: [1] }]), "unsure", "Bericht über eine Studie und die Studie selbst sind eine Quelle (Prüfung 12.12.2026; vorher zwei)");
});

test("Ursprung kann nur verbinden, nie trennen: zwei Seiten desselben Herausgebers bleiben eine", () => {
  assert.equal(lv([{ url: "https://blog-a.ch/x", supports: [1], origin: "eigene Recherche" }, { url: "https://www.blog-a.ch/y", supports: [1], origin: "andere Recherche" }]), "unsure");
  // Kette: A und B teilen die Agentur, B und C den Herausgeber: alles eine Gruppe
  const chain = [{ url: "https://a.ch/1", supports: [1], origin: "dpa" }, { url: "https://b.ch/1", supports: [1], origin: "dpa" }, { url: "https://b.ch/2", supports: [1] }];
  assert.equal(independentCount(chain), 1);
  assert.equal(independentCount([...chain, { url: "https://c.ch/1", supports: [1] }]), 2);
});

test("contested ändert nichts mehr an der Ampel (eine Quelle ist immer unsicher)", () => {
  const src = [{ url: "https://regierung.example/a", kind: "vendor", supports: [1] }];
  assert.equal(lv(src), "unsure"); assert.equal(lv(src, { contested: true }), "unsure");
});

test("origin wird bereinigt gespeichert: Text, kurz, ohne Steuerzeichen; Unsinn fällt weg", () => {
  assert.equal(cleanOrigin("  Keystone-SDA\u0000 "), "Keystone-SDA");
  assert.equal(cleanOrigin(42), ""); assert.equal(cleanOrigin("x".repeat(500)).length, 100);
  const l = sampleLesson(); l.status = "researched"; l.sourceType = "research";
  l.sources = [{ title: "A", url: "https://www.nzz.ch/a", kind: "press", supports: [1], origin: "SDA" }, { title: "B", url: "https://www.blick.ch/b", kind: "press", supports: [1], origin: "Keystone-SDA" }, { title: "C", url: "https://www.srf.ch/c", kind: "press", supports: [2], origin: { x: 1 } }];
  const v = validateLesson(l).lesson;
  assert.equal(v.sources[0].origin, "SDA"); assert.equal(v.sources[2].origin, undefined);
  assert.equal(coverage(v).levels[0].level, "unsure", "zwei Zeitungen, eine Agenturmeldung");
});

test("Politik und Zeitgeschehen erkannt: der Auftrag trägt contested", async () => {
  for (const t of ["Abstimmung vom 8. März 2026", "Wahlen in den USA", "Krieg in der Ukraine", "Migrationspolitik der EU", "Impfpflicht", "Klimapolitik der Schweiz", "Nahostkonflikt", "Bundesrat und Parlament", "US election 2028", "Sanktionen gegen Russland", "Parteien im Nationalrat"])
    assert.equal(contestedTopic(t), true, t);
  assert.equal(contestedTopic("Was heisst das?", "Warum hat das Parlament das Gesetz abgelehnt?"), true, "auch die Frage eines Abschnitts");
  for (const t of ["Citrix StoreFront einrichten", "Photosynthese", "Excel Pivot-Tabellen", "Spanisch für Anfänger", "Wahlweise Tastenkürzel in Word"]) assert.equal(contestedTopic(t), false, t);
  const store = createStore(fakeDb());
  await store.saveSettings({ ...DEFAULT_SETTINGS });
  const a = await store.enqueue({ type: "research", topic: "Abstimmung über die AHV" });
  const b = await store.enqueue({ type: "research", topic: "PowerShell Grundlagen" });
  const c = await store.enqueue({ type: "check", topic: "Bundestagswahl 2025", lessonId: "x", contested: false });
  const d = await store.enqueue({ type: "url", topic: "Wahlen", url: "https://example.org/a" });
  const q = Object.fromEntries((await store.listQueue()).map((x) => [x.id, x]));
  assert.equal(q[a].contested, true); assert.equal(q[b].contested, undefined); assert.equal(q[c].contested, true); assert.equal(q[d].contested, undefined);
});

test("Task-Text: keine Ausnahme mehr für eine Primärquelle, Agenturen erkennen, origin, Politik streng", () => {
  assert.doesNotMatch(prompt, /Ausnahme: die Primärquelle/);
  assert.match(prompt, /Unabhängig: verschiedene Herausgeber und Autoren|verschiedene Herausgeber und Autoren/);
  assert.match(prompt, /"origin"/);
  for (const w of ["Reuters", "Keystone-SDA", "dpa", "AFP"]) assert.ok(prompt.includes(w), w);
  assert.match(prompt, /Steht im Eintrag "contested": true/);
});

test("Urteil zur Frage: «Bestätigt»/«Korrigiert» erst mit zwei unabhängigen Quellen, sonst schwächer mit «nur eine Quelle»", async () => {
  const { answerCheckOf, verdictText } = await import("../src/section-research.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const { lookup } = await import("../src/i18n.js");
  const one = [{ title: "RFC", url: "https://www.rfc-editor.org/rfc/rfc1035", kind: "science" }];
  const sub = (verdict, sources) => ({ ...sampleLesson(), id: "s", status: "researched", sourceType: "research", sources, answerCheck: { verdict, note: "x" } });
  let c = answerCheckOf(sub("confirmed", one)); assert.equal(c.verdict, "partly"); assert.equal(c.single, true); assert.equal(verdictText(c), "Teilweise bestätigt (nur eine Quelle)");
  c = answerCheckOf(sub("corrected", one)); assert.equal(c.verdict, "open"); assert.equal(verdictText(c), "Nicht geklärt (nur eine Quelle)");
  // zwei Seiten mit derselben Agenturmeldung sind eine Quelle
  c = answerCheckOf(sub("confirmed", [{ url: "https://www.nzz.ch/a", origin: "SDA" }, { url: "https://www.blick.ch/b", origin: "Keystone-SDA" }])); assert.equal(c.single, true);
  c = answerCheckOf(sub("confirmed", [...one, { url: "https://www.cloudflare.com/learning/dns/ttl/", kind: "expert" }])); assert.equal(c.verdict, "confirmed"); assert.equal(c.single, undefined); assert.equal(verdictText(c), "Bestätigt");
  assert.equal(answerCheckOf(sub("open", one)).single, undefined, "open bleibt, wie es ist"); assert.equal(answerCheckOf(sub("partly", one)).single, true, "auch «Teilweise bestätigt» nennt «nur eine Quelle» (Prüfung 12.12.2026)");
  assert.equal(lookup(EN, EN_PATTERNS, "Teilweise bestätigt (nur eine Quelle)"), "Partly confirmed (only one source)");
  assert.equal(lookup(EN, EN_PATTERNS, "Nicht geklärt (nur eine Quelle)"), "Not settled (only one source)");
});

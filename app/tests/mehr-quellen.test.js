// Mehr Quellen, Belege pro Aussage (4.12.2026, Plan docs/superpowers/plans/2026-12-04-mehr-quellen.md):
// Belegliste im Task-Text, höheres Budget, "supports" je Quelle, Anzeige «N von M Schritten belegt», nicht geprüfte Schritte bei «verify».
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson, cleanSupports, coverage, moveSupports } from "../src/schema.js";
import { sourcesPart, sourceMeta } from "../src/lesson-links.js";
import { createStore } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { makeDom } from "./dom.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { bootDoc, docLesson } from "./verify-helpers.js";
const noLv = ({ levels: _levels, ...rest }) => rest; // die Ampel je Schritt prüft tests/propaganda.test.js

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const flat = prompt.replace(/\s+/g, " ");
const before = readFileSync(new URL("./data/quellenregeln-vor-pr-mehr-quellen.txt", import.meta.url), "utf8").split("\n").filter(Boolean);
const en = (t) => lookup(EN, EN_PATTERNS, t);

// ---------- Task-Text ----------
test("Task-Text: Quellenregeln und alle Bedingungen für «unverändert» stehen wörtlich wie vorher", () => {
  assert.ok(before.length >= 7);
  for (const line of before) assert.ok(prompt.includes(line), `fehlt oder geändert: ${line.slice(0, 80)}`);
});
test("Task-Text: Belegliste vor der ersten Suche, jede Kernaussage belegt, Kern und Voraussetzungen zweifach", () => {
  assert.match(flat, /Belegliste zuerst: Lege vor der ersten Suche eine Belegliste an/);
  assert.match(flat, /bei "research" und "refresh" je Schritt die tragenden Aussagen, dazu aktuelle Probleme, Voraussetzungen und häufige Fehler/);
  // Seit der neuen Vertrauenslogik (24.12.2026): Ziel ist «Belegt» nach (a), (b) oder (c), nicht mehr fest zwei Quellen
  assert.match(flat, /Jede tragende Aussage der Belegliste soll nach «Belegt» unter «Quellen und Aktualität» belegt sein/);
  assert.match(flat, /Bei "check" und "verify" je Produkt im Thema mindestens eine Herstellerquelle/);
  assert.match(flat, /bei "verify" je prüfbarem Schritt die tragenden Aussagen\./);
  assert.match(flat, /Sind alle geplanten Aussagen nach «Belegt» belegt, suchst du nicht weiter/); // «Aufhören, wenn es reicht» bleibt
});
test("Task-Text: gezielte Abrufe mit Frage nach den Aussagen der Belegliste und dem Datum; verify ohne Sonderregel (14.12.2026)", () => {
  assert.match(flat, /welche Aussagen der Belegliste die Seite belegt/);
  assert.match(flat, /Die Frage fragt immer auch nach dem Datum der Veröffentlichung oder der letzten Aktualisierung/);
  assert.match(flat, /Bei "url" holst du die ganze Seite/);
  assert.doesNotMatch(flat, /Bei "verify" nennt die Frage keine Aussage der Belegliste|Vertraulichkeitsregel bei "verify"/);
});
test("Task-Text: neue Richtwerte; Änderungsprüfung und «Qualität geht vor» unverändert", () => {
  assert.match(flat, /"research" und "refresh", normal und "auto", sowie "verify": 14 Suchen, 16 Seiten; "research" und "refresh" mit "length": "long": 21 Suchen, 24 Seiten; "check": 2 Seiten je Produkt im Thema, höchstens 12 Seiten und 8 Suchen; "watch" zusätzlich: 1 Suche, 3 Seiten\./);
  assert.doesNotMatch(flat, /6 Suchen, 5 Seiten|10 Suchen, 8 Seiten|4 Suchen, 3 Seiten/);
  assert.match(flat, /höchstens bis zum Anderthalbfachen des Richtwerts/);
  assert.match(flat, /Rufe die gespeicherten Quellen der Lektion mit "kind" "vendor" oder "science" erneut ab, höchstens 5/);
  assert.match(flat, /Mindestens 1 und höchstens 2 Suchen nach Neuem seit "asOf"/);
});
test("Task-Text: jede Quelle sagt mit \"supports\", was sie belegt (Lektion, check, verify)", () => {
  assert.match(flat, /"supports": Liste aus Schritt-Indizes ab 1 \(der erste Eintrag von "steps" ist 1\) und den Wörtern "issues", "requirements", "pitfalls"/);
  assert.match(flat, /"sources": Liste aus \{ "title", "url", "date", "kind", "supports" \}/);
  assert.match(flat, /"sources": \[ \{ "title", "url", "date", "kind", "supports" \} \]/);
  assert.match(flat, /Bei "verify" nennt "supports" die Schritte, deren Aussagen die Seite bestätigt/);
});
test("Task-Text: Cloud – nur eine Quelle älter als 12 Monate → gezielt eine neuere suchen", () => {
  assert.match(flat, /Bei Cloud- und SaaS-Themen nimm eine Quelle, die älter als 12 Monate ist, nur, wenn es keine neuere zur selben Aussage gibt\./);
  assert.match(flat, /Findest du zu einer Aussage nur eine solche Quelle, suchst du gezielt eine neuere/);
});

// ---------- Schema ----------
test("cleanSupports: nur Schritt-Indizes 1…n und die drei Wörter; doppelt, ungültig und Unbekanntes fällt weg; sortiert", () => {
  assert.deepEqual(cleanSupports([5, "issues", 2, 2, 0, 6, -1, "2", 1.5, "x", null, {}, "pitfalls", "requirements", "issues"], 5), [2, 5, "issues", "requirements", "pitfalls"]);
  assert.equal(cleanSupports("issues", 5), undefined);
  // Eine leere Liste ist das neue Format («belegt nichts»), nicht eine alte Lektion (Prüfer, Befund 1)
  assert.deepEqual(cleanSupports([], 5), []);
  assert.deepEqual(cleanSupports([9, "<img>"], 5), []);
  assert.deepEqual(cleanSupports(Array(1000).fill("x").concat([1]), 5), [], "nur die ersten 40 Einträge zählen");
});
test("validateLesson: \"supports\" bleibt geprüft; ohne Feld (alte Lektion) fehlt es; Quellen einer Prüfung ebenso", () => {
  const l = { ...sampleLesson(), status: "researched", sourceType: "research", sources: [
    { title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1, 3, 99, "issues", "<b>"] },
    { title: "B", url: "https://learn.microsoft.com/b", kind: "vendor" },
    { title: "C", url: "https://learn.microsoft.com/c", kind: "vendor", check: true, supports: ["pitfalls", 2] }] };
  const v = validateLesson(l).lesson;
  assert.deepEqual(v.sources[0].supports, [1, 3, "issues"]);
  assert.equal("supports" in v.sources[1], false);
  assert.deepEqual(v.sources[2].supports, [2, "pitfalls"]);
  assert.deepEqual(validateLesson(v).lesson.sources, v.sources, "stabil beim zweiten Durchgang");
});
test("coverage: N von M ohne Bild- und Abzweigungsschritte; gesperrte Quellen belegen nichts; ohne \"supports\" keine Zählung", () => {
  const l = sampleLesson();
  l.steps[1] = { ...l.steps[1], image: { assetId: "asset1", alt: "x", spots: [] } };
  l.steps[3] = { ...l.steps[3], branch: { question: "Was, wenn?" } };
  l.sources = [{ url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1, 2, 4] }, { url: "https://www.nist.gov/a", kind: "vendor" /* zweite, unabhängige: erst dann «belegt» (11.12.2026; Prüfung 7: n zählt nur grün) */, supports: [1] }, { url: "https://www.reddit.com/r/x", blocked: true, supports: [3, 5] }];
  assert.deepEqual(noLv(coverage(l)), { n: 1, m: 3, open: [2, 4] }); // Schritte 1, 3, 5 zählen; belegt nur 1 (3 und 5 nur von einer gesperrten Quelle)
  l.sources.push({ url: "https://learn.microsoft.com/b", kind: "vendor", supports: [5, "issues"] });
  assert.deepEqual(noLv(coverage(l)), { n: 1, m: 3, open: [2] }, "Schritt 5 nur von einem Herausgeber: unsicher");
  l.sources.push({ url: "https://www.nist.gov/b", kind: "vendor", supports: [5] });
  assert.deepEqual(noLv(coverage(l)), { n: 2, m: 3, open: [2] });
  assert.equal(coverage({ ...l, sources: [{ url: "https://learn.microsoft.com/a" }] }), null);
});
test("moveSupports: Schrittnummern wandern mit ihrem Schritt, weggefallene fallen weg, Wörter bleiben", () => {
  const map = (i) => (i === 1 ? undefined : i < 1 ? i : i + 1); // Schritt 2 gelöscht, danach ein neuer Schritt eingefügt
  assert.deepEqual(moveSupports([{ url: "u", supports: [1, 2, 3, "issues"] }, { url: "v" }], map), [{ url: "u", supports: [1, 4, "issues"] }, { url: "v" }]);
  assert.deepEqual(moveSupports([{ url: "u", supports: [2] }], map), [{ url: "u", supports: [] }], "letzter Beleg weg: das Feld bleibt als leere Liste");
});

// ---------- Übernahme ----------
test("applyChecks verify: \"supports\" der neuen Quellen kommt geprüft an die Lektion; ohne Feld bleibt es weg", async () => {
  const NOW = new Date("2026-12-04T11:00:00Z");
  for (const [sup, want] of [[[1, 2, 9, "issues", "x"], [1, 2, "issues"]], [undefined, undefined]]) {
    const db = fakeDb(), s = createStore(db, { now: () => NOW });
    db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "document", status: "quick", asOf: "2022-03-14" });
    db.data.set("queue/q1", { id: "q1", type: "verify", lessonId: "l1", terms: ["Azure Virtual Desktop"], status: "done",
      result: { checkedAt: "2026-12-04", outdated: [], issues: [], requirements: [], pitfalls: [], sources: [{ title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", ...(sup ? { supports: sup } : {}) }] } });
    assert.deepEqual(await s.applyChecks(), ["l1"]);
    assert.deepEqual(db.data.get("lessons/l1").sources[0].supports, want);
  }
});
test("applyChecks: liest eine Prüfung eine schon bekannte Quelle, kommen ihre Belege zu den bisherigen dazu", async () => {
  const NOW = new Date("2026-12-04T11:00:00Z"), db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-11-01",
    sources: [{ title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", supports: [1, 2] }] });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done",
    result: { checkedAt: "2026-12-04", issues: [], requirements: ["Lizenz."], pitfalls: [], sources: [{ title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", supports: ["requirements", 2] }] } });
  await s.applyChecks();
  assert.deepEqual(db.data.get("lessons/l1").sources[0].supports, [1, 2, "requirements"]);
});

// ---------- Anzeige ----------
const h = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else el.setAttribute(k, v); }
  for (const c of kids) if (c) el.appendChild(typeof c === "string" ? doc.createTextNode(c) : c); return el; };

test("Quellenliste: Kopf «N von M Schritten belegt» mit Balken, unter jeder Quelle, was sie belegt", () => {
  const w = makeDom(), steps = sampleLesson().steps;
  const box = sourcesPart(h(w.document), [
    { title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1, 2, 5, "issues", "pitfalls"] },
    { title: "B", url: "https://www.nist.gov/b", kind: "vendor", supports: [1, 2, 5] },
    { title: "C", url: "https://learn.microsoft.com/c", kind: "vendor" }], { steps });
  assert.equal(box.querySelector(".src-cover-text").textContent, "3 von 5 Schritten belegt");
  const bar = box.querySelector(".src-bar");
  assert.equal(bar.getAttribute("aria-hidden"), "true"); assert.equal(bar.firstChild.getAttribute("style"), "width: 60%");
  const sup = [...box.querySelectorAll("li")].map((li) => li.querySelector(".src-supports")?.textContent ?? null);
  assert.deepEqual(sup, ["stützt Schritt 1, 2, 5 · Probleme · Häufige Fehler", "stützt Schritt 1, 2, 5", null]);
});
test("Quellenliste ohne \"supports\" (alte Lektion) wie bisher: kein Kopf, kein Zusatz", () => {
  const w = makeDom();
  const box = sourcesPart(h(w.document), [{ title: "A", url: "https://learn.microsoft.com/a", kind: "vendor" }], { steps: sampleLesson().steps });
  assert.equal(box.querySelector(".src-cover"), null); assert.equal(box.querySelector(".src-supports"), null);
});
test("Cloud-Thema: Quelle älter als 12 Monate trägt «älter als 12 Monate» als Text in Warnfarbe; ohne Cloud nie", () => {
  const o = { cloud: true, today: "2026-12-04" };
  assert.equal(sourceMeta({ kind: "vendor", date: "2025-10" }, o), "Hersteller · 10/2025 · älter als 12 Monate");
  assert.equal(sourceMeta({ kind: "vendor", date: "2025-10" }, { ...o, cloud: false }), "Hersteller · 10/2025");
  const w = makeDom(), box = sourcesPart(h(w.document), [{ title: "A", url: "https://x.example/a", kind: "vendor", date: "2024-01-01" }], o);
  assert.equal(box.querySelector(".src-old").textContent, "älter als 12 Monate");
});

// ---------- verify: nicht geprüfte Schritte ----------
const SRC = (supports) => [{ title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", check: true, ...(supports ? { supports } : {}) }];
test("verify: nicht belegte Schritte einzeln «Schritt N (Titel): nicht geprüft», ohne Haken; mit Sprung zum Schritt", async () => {
  const lesson = docLesson({ verifiedAt: "2026-12-04", verifyTerms: ["Azure Virtual Desktop"], outdated: [], sources: SRC([1, 2, 3]) });
  lesson.steps = lesson.steps.map((s, i) => ({ ...s, title: `Teil ${i + 1}` }));
  const { $, $$ } = await bootDoc(lesson);
  assert.equal($("#outdated-none"), null);
  assert.equal($("#unchecked summary").textContent, "Keine veraltete Stelle gefunden · 2 Schritte nicht geprüft");
  assert.deepEqual($$('#unchecked [data-act="unchecked-go"]').map((b) => b.textContent), ["Schritt 4 (Teil 4): nicht geprüft", "Schritt 5 (Teil 5): nicht geprüft"]);
  $('#unchecked [data-act="unchecked-go"]').click(); await waitFor(() => $(".step-title").textContent === "Teil 4");
});
test("verify: «nicht geprüft» sagt, dass keine Quelle den Schritt belegt, nicht dass er falsch ist (14.12.2026)", async () => {
  const { $ } = await bootDoc(docLesson({ verifiedAt: "2026-12-04", outdated: [], sources: SRC([1, 2, 3]) }));
  assert.equal($("#unchecked .unchecked-why").textContent, "Zu diesen Schritten nennt keine Quelle der Prüfung einen Beleg. Das heisst nicht, dass sie falsch sind.");
  assert.ok(lookup(EN, EN_PATTERNS, $("#unchecked .unchecked-why").textContent));
});
test("verify: alle geprüften Schritte belegt → Haken; ohne \"supports\" wie bisher", async () => {
  let { $ } = await bootDoc(docLesson({ verifiedAt: "2026-12-04", outdated: [], sources: SRC([1, 2, 3, 4, 5]) }));
  assert.match($("#outdated-none").textContent, /✓/); assert.equal($("#unchecked"), null);
  ({ $ } = await bootDoc(docLesson({ verifiedAt: "2026-12-04", outdated: [], sources: SRC() })));
  assert.equal($("#outdated-none").textContent.replace("✓", ""), "Keine veraltete Stelle gefunden"); assert.equal($("#unchecked"), null);
});
test("verify: mit veralteten Stellen zusätzlich «N Schritte nicht geprüft»; 1 Schritt in der Einzahl", async () => {
  const OUT = [{ step: 2, find: "Host Pool", now: "Hostpool", note: "x", url: "https://learn.microsoft.com/avd" }];
  const l = docLesson({ verifiedAt: "2026-12-04", outdated: OUT, sources: SRC([1, 2, 3, 4]) });
  l.steps[1].lines[0].text = "Ein Host Pool ist eine Gruppe.";
  const { $ } = await bootDoc(l);
  assert.equal($("#outdated summary").textContent, "1 Stelle veraltet");
  assert.equal($("#unchecked summary").textContent, "1 Schritt nicht geprüft");
});
test("Texte sind übersetzt", () => {
  for (const [de, want] of [["3 von 5 Schritten belegt", "3 of 5 steps supported"], ["stützt Schritt 2, 5", "supports step 2, 5"], ["älter als 12 Monate", "older than 12 months"],
    ["Probleme", "Issues"], ["Keine veraltete Stelle gefunden · 2 Schritte nicht geprüft", "No outdated passage found · 2 steps not checked"],
    ["1 Schritt nicht geprüft", "1 step not checked"], ["2 Schritte nicht geprüft", "2 steps not checked"], [": nicht geprüft", ": not checked"], ["Schritt 4", "Step 4"]]) assert.equal(en(de), want, de);
});

// ---------- Nachprüfung (Prüfer, Befunde 1–7) ----------
test("Befund 1: verify mit leeren \"supports\" zeigt «5 Schritte nicht geprüft» statt den Haken", async () => {
  const { $ } = await bootDoc(docLesson({ verifiedAt: "2026-12-04", outdated: [], sources: SRC([]) }));
  assert.equal($("#outdated-none"), null);
  assert.equal($("#unchecked summary").textContent, "Keine veraltete Stelle gefunden · 5 Schritte nicht geprüft");
});
test("Befund 2: Quellen einer Teil-Aktualisierung («check») belegen bei einer recherchierten Lektion keine Schritte; bei einer Unterlage schon", () => {
  const l = { ...sampleLesson(), sourceType: "research", sources: [{ url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] }, { url: "https://www.nist.gov/a", kind: "vendor", supports: [1] }, { url: "https://learn.microsoft.com/c", check: true, supports: [1, 2, 3, 4, 5] }] };
  assert.deepEqual(noLv(coverage(l)), { n: 1, m: 5, open: [1, 2, 3, 4] });
  assert.deepEqual(noLv(coverage({ ...l, sourceType: "document" })), { n: 5, m: 5, open: [], free: [] }); // free: «braucht keinen Beleg» (14.12.2026)
  const w = makeDom(), box = sourcesPart(h(w.document), l.sources, { steps: l.steps, sourceType: "research" });
  assert.equal(box.querySelector(".src-cover-text").textContent, "1 von 5 Schritten belegt");
  assert.match(flat, /Bei "check" stehen in "supports" nur "issues", "requirements" und "pitfalls"/);
});
test("Befund 3 (seit 14.12.2026 ohne Sonderregel für verify): Belegliste und Cloud-Satz", () => {
  assert.match(flat, /Suche gezielt danach, zuerst beim Hersteller\./);
  assert.match(flat, /suchst du gezielt eine neuere \(zuerst beim Hersteller: aktuelle Dokumentation, Release Notes\)/);
});
test("Befund 4: ohne zweite unabhängige Quelle genügt die eine; Obergrenze bei check und verify mit «Qualität geht vor» klar", () => {
  assert.match(flat, /Findest du keine, bleibt die Aussage mit der einen Quelle als Angabe dieser Quelle\. Nimm dafür keine schwächere Quelle/);

});
test("Befund 5: ein Schritt mit veralteter Stelle gilt als geprüft", async () => {
  const OUT = [{ step: 2, find: "Host Pool", now: "Hostpool", note: "x", url: "https://learn.microsoft.com/avd" }];
  const l = docLesson({ verifiedAt: "2026-12-04", outdated: OUT, sources: SRC([1, 3, 4, 5]) });
  l.steps[1].lines[0].text = "Ein Host Pool ist eine Gruppe.";
  const { $ } = await bootDoc(l);
  assert.equal($("#outdated summary").textContent, "1 Stelle veraltet"); assert.equal($("#unchecked"), null);
});
test("Befund 6: gesperrte Quelle zeigt keinen Beleg; Junk vor gültigen Belegen derselben Adresse verdrängt sie nicht", async () => {
  const w = makeDom(), steps = sampleLesson().steps;
  const box = sourcesPart(h(w.document), [{ title: "W", url: "https://de.wikipedia.org/wiki/X", blocked: true, supports: [1, 2] }, { title: "A", url: "https://learn.microsoft.com/a", supports: [3] }], { steps });
  assert.equal(box.querySelectorAll(".src-supports").length, 1);
  const NOW = new Date("2026-12-04T11:00:00Z"), db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "document", status: "quick", asOf: "2022-03-14" });
  const src = (supports) => ({ title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", supports });
  db.data.set("queue/q1", { id: "q1", type: "verify", lessonId: "l1", terms: ["AVD"], status: "done", result: { checkedAt: "2026-12-04", outdated: [], issues: [], requirements: [], pitfalls: [], sources: [src(Array(40).fill("junk")), src([1, 2, 2, 5])] } });
  await s.applyChecks();
  assert.deepEqual(db.data.get("lessons/l1").sources[0].supports, [1, 2, 5]);
});
test("Befund 7c: saveEdit verschiebt die Belege des gespeicherten Stands mit (Schritt 2 gelöscht)", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => new Date("2026-12-04T11:00:00Z") });
  const l = { ...sampleLesson(), id: "l1", sources: [{ title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [2, 3, "issues"] }] };
  db.data.set("lessons/l1", l);
  const map = (i) => (i === 1 ? undefined : i < 1 ? i : i - 1);
  const written = await s.saveEdit({ ...l, steps: l.steps.filter((_, i) => i !== 1) }, { supports: (list) => moveSupports(list, map) });
  assert.deepEqual(validateLesson(written).lesson.sources[0].supports, [2, "issues"]);
});
test("Befund 7d: refresh «unverändert» – Belege kommen zu den eigenen Quellen dazu, die Lektion bleibt sonst unberührt", async () => {
  const NOW = new Date("2026-12-04T11:00:00Z"), db = fakeDb(), s = createStore(db, { now: () => NOW });
  const own = { title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", supports: [1, 2, 3, 4, 5] }, second = { title: "NIST", url: "https://www.nist.gov/avd", kind: "vendor", supports: [1, 2, 3, 4, 5] }; // zwei unabhängige Quellen je Schritt: sonst wird neu recherchiert (13.12.2026)
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-11-01", sources: [own, second] });
  const before = structuredClone(db.data.get("lessons/l1"));
  db.data.set("queue/q1", { id: "q1", type: "refresh", ifChanged: true, lessonId: "l1", status: "done",
    result: { unchanged: true, checkedAt: "2026-12-04", issues: [], requirements: [], pitfalls: [], sources: [{ ...own, supports: ["issues"] }] } });
  await s.applyChecks();
  const l = db.data.get("lessons/l1");
  assert.deepEqual(l.sources[0].supports, [1, 2, 3, 4, 5, "issues"]); assert.deepEqual(l.steps, before.steps); assert.equal(l.asOf, "2026-11-01"); assert.equal(l.confirmedAt, "2026-12-04");
});
test("Befund 7g: englische Oberfläche zeigt die Belege übersetzt", async () => {
  const lesson = { ...docLesson({ verifiedAt: "2026-12-04", outdated: [], sources: SRC([1, 2, "issues"]) }) };
  const { $ } = await bootDoc(lesson, { settings: { uiLanguage: "en" } });
  await waitFor(() => $(".src-supports")?.textContent === "supports step 1, 2 · Issues");
  await waitFor(() => $("#unchecked summary")?.textContent === "No outdated passage found · 3 steps not checked");
  assert.equal($('#unchecked [data-act="unchecked-go"]').textContent, "Step 3 (Schritt 3): not checked");
});

// ---------- Nachprüfung 2 (N1–N5) ----------
const checkRun = async (lesson, q) => {
  const NOW = new Date("2026-12-04T11:00:00Z"), db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", lesson); db.data.set(`queue/${q.id}`, q); await s.applyChecks(); return db.data.get("lessons/l1");
};
const research = (sources) => ({ ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-11-01", sources });
const chk = (sources) => ({ id: "q1", type: "check", lessonId: "l1", status: "done", result: { checkedAt: "2026-12-04", issues: [], requirements: ["Lizenz."], pitfalls: [], sources } });
test("N1: alte Lektion nach einer Teil-Aktualisierung zeigt keine Zählung (nur Quellen einer Prüfung tragen \"supports\")", async () => {
  for (const sup of [[], ["issues"], [1, 2]]) {
    const l = await checkRun(research([{ title: "A", url: "https://learn.microsoft.com/a", kind: "vendor" }]), chk([{ title: "N", url: "https://learn.microsoft.com/n", kind: "vendor", supports: sup }]));
    assert.equal(coverage(validateLesson(l).lesson), null, JSON.stringify(sup));
  }
});
test("N2: ein check-Ergebnis zur Adresse einer eigenen Quelle bringt nur Wörter, keine Schrittnummern", async () => {
  const A = { title: "A", url: "https://learn.microsoft.com/a", kind: "vendor" };
  const l = await checkRun(research([{ ...A, supports: [1] }]), chk([{ ...A, supports: [1, 2, 3, 4, 5, "requirements"] }]));
  assert.deepEqual(l.sources.find((x) => x.url === A.url).supports, [1, "requirements"]);
});
test("N3/N4: Presse-Regel bleibt; «Qualität geht vor» bei check: Anderthalbfaches, höchstens 18 Seiten und 12 Suchen", () => {
  assert.match(flat, /Nimm dafür keine schwächere Quelle \(die Regel für "press" mit mindestens zwei unabhängigen bleibt\)\./);
  assert.match(flat, /Bei "check" gilt für «Qualität geht vor» das Anderthalbfache des Richtwerts, höchstens 18 Seiten und 12 Suchen\./);
});
test("N5: ein neues verify ersetzt die Schrittbelege früherer Prüfungen («nicht geprüft» zeigt den letzten Lauf)", async () => {
  const X = { title: "X", url: "https://learn.microsoft.com/x", kind: "vendor", check: true, supports: [1, 2, 3, 4, 5, "issues"] };
  const doc = { ...sampleLesson(), id: "l1", sourceType: "document", status: "quick", asOf: "2022-03-14", verifiedAt: "2026-12-01", sources: [X] };
  const q = { id: "q1", type: "verify", lessonId: "l1", terms: ["AVD"], status: "done", result: { checkedAt: "2026-12-04", outdated: [], issues: [], requirements: [], pitfalls: [], sources: [{ title: "Y", url: "https://learn.microsoft.com/y", kind: "vendor", supports: [1] }] } };
  const l = await checkRun(doc, q);
  assert.deepEqual(l.sources.find((x) => x.url === X.url).supports, ["issues"]);
  assert.deepEqual(coverage(validateLesson(l).lesson).open, [1, 2, 3, 4]);
});
test("Nachprüfung 2: bei einer Recherche zeigt eine Quelle einer Prüfung nur, welche Teile sie belegt, keine Schritte", () => {
  const w = makeDom(), box = sourcesPart(h(w.document), [{ title: "A", url: "https://learn.microsoft.com/a", supports: [1] }, { title: "C", url: "https://learn.microsoft.com/c", check: true, supports: [2, "issues"] }], { steps: sampleLesson().steps, sourceType: "research" });
  assert.deepEqual([...box.querySelectorAll(".src-supports")].map((x) => x.textContent), ["stützt Schritt 1", "stützt Probleme"]);
});

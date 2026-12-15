// Logikprüfung der Recherche (13.12.2026, Stand PR 258): je Befund ein Test.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore, DEFAULT_SETTINGS } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { canSkipRewrite } from "../src/renew-policy.js";
import { standPlan } from "../src/renew-all.js";
import { answerCheckOf, INFO_SINGLE, INFO_SINGLE_ASKED } from "../src/section-research.js";
import { independentCount, setOwnLists } from "../src/source-trust.js";
import { trustFields } from "../src/trust-settings.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { readFileSync } from "node:fs";

const NOW = new Date("2026-12-13T09:00:00Z");
const sup = (url, ...steps) => ({ title: "x", url, kind: "vendor", date: "2026-10-01", supports: steps });
// Lektion mit 2 Schritten; jeder Schritt nur von einer Herstellerquelle gestützt («unsicher»)
const single = (o = {}) => ({ ...sampleLesson(), id: "s1", title: "Einfach", topic: "Einfach", status: "researched", sourceType: "research", asOf: "2026-10-01", cloud: true,
  sources: sampleLesson().steps.map((_, i) => sup(`https://learn.microsoft.com/a${i}`, i + 1)), ...o });
const proven = (o = {}) => ({ ...single(), id: "p1", title: "Belegt", sources: sampleLesson().steps.map((_, i) => [sup(`https://learn.microsoft.com/b${i}`, i + 1), sup(`https://www.nist.gov/b${i}`, i + 1)]).flat(), ...o });

// ---------- Befund 1: «Auf Stand bringen» recherchiert einfach gestützte Lektionen neu ----------
test("standPlan: einfach gestützte Lektion wird nicht übersprungen, sondern zum Neu-Recherchieren eingeplant", () => {
  assert.equal(canSkipRewrite(single()), false);
  const p = standPlan([single(), proven()], { today: "2026-12-13", all: true });
  assert.deepEqual(p.check.map((l) => l.id).sort(), ["p1", "s1"]);
  assert.equal(p.skipped.noVendor, 0);
  assert.equal(p.rewrite, 1, "eine davon wird neu recherchiert");
  // nur Fachblog, alle Schritte belegt: weiterhin «ohne Hersteller- oder Wissenschaftsquelle»
  const blog = { ...proven(), id: "b1", sources: proven().sources.map((s) => ({ ...s, kind: "expert", url: s.url.replace("learn.microsoft.com", "blog.example.com") })) };
  assert.equal(standPlan([blog], { today: "2026-12-13", all: true }).skipped.noVendor, 1);
});

test("Einstellungen: «Prüfen» legt für einfach gestützte Lektionen refresh ohne ifChanged an und nennt sie", async () => {
  const { startApp } = await import("../src/app.js");
  const { noWait } = await import("./fakes.js");
  const db = fakeDb();
  for (const l of [single(), proven()]) db.data.set(`lessons/${l.id}`, l);
  db.data.set("settings/main", { voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#renew-all"));
  assert.match($("#renew-count").textContent, /^2 von 2 Lektionen werden geprüft\. Davon 1 neu recherchiert, weil Schritte nur eine Quelle haben \(braucht mehr KI-Kontingent\)\.$/);
  $('[data-act="renew-check"]').click();
  await waitFor(() => [...db.data.keys()].filter((k) => k.startsWith("queue/")).length === 2);
  const qs = Object.fromEntries([...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => [v.lessonId, v]));
  assert.equal(qs.p1.ifChanged, true); assert.equal(qs.s1.ifChanged, undefined); assert.equal(qs.s1.type, "refresh");
  for (const t of ["Davon 1 neu recherchiert, weil Schritte nur eine Quelle haben (braucht mehr KI-Kontingent).", "Davon 3 neu recherchiert, weil Schritte nur eine Quelle haben (braucht mehr KI-Kontingent)."])
    assert.ok(lookup(EN, EN_PATTERNS, t), t);
});

// ---------- Befund 2: Urteil der Unterlektion zählt nur Quellen der Antwort ----------
const subOf = (verdict, sources) => ({ ...sampleLesson(), id: "sub", status: "researched", sourceType: "research", sources, answerCheck: { verdict, note: "Korrektur." } });
test("answerCheckOf: Quellen nur für andere Schritte belegen die Antwort nicht", () => {
  const c = answerCheckOf(subOf("corrected", [sup("https://learn.microsoft.com/a", 2, 3), sup("https://www.nist.gov/b", 2, 4)]));
  assert.equal(c.verdict, "open"); assert.equal(c.single, true);
  const d = answerCheckOf(subOf("confirmed", [sup("https://learn.microsoft.com/a", 1), { title: "y", url: "https://www.nist.gov/b", kind: "vendor" }]));
  assert.equal(d.verdict, "partly", "eine Quelle ohne supports zählt nicht, wenn andere supports tragen"); assert.equal(d.single, true);
  const e = answerCheckOf(subOf("confirmed", [sup("https://learn.microsoft.com/a", 1), sup("https://www.nist.gov/b", 1, 2)]));
  assert.equal(e.verdict, "confirmed"); assert.equal(e.single, undefined);
  const old = answerCheckOf(subOf("confirmed", [{ title: "a", url: "https://learn.microsoft.com/a", kind: "vendor" }, { title: "b", url: "https://www.nist.gov/b", kind: "vendor" }]));
  assert.equal(old.verdict, "confirmed", "ältere Unterlektion ohne supports: alle zählen");
});

// ---------- Befund 3: ifChanged nur, wenn die Lektion belegt ist ----------
test("Speicher: enqueue und «Nochmals versuchen» lassen ifChanged weg, wenn die Lektion nicht ganz belegt ist", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  await s.saveSettings({ ...DEFAULT_SETTINGS });
  db.data.set("lessons/s1", single()); db.data.set("lessons/p1", proven());
  const a = await s.enqueue({ type: "refresh", lessonId: "s1", topic: "Einfach", ifChanged: true });
  const b = await s.enqueue({ type: "refresh", lessonId: "p1", topic: "Belegt", ifChanged: true });
  assert.equal(db.data.get(`queue/${a}`).ifChanged, undefined);
  assert.equal(db.data.get(`queue/${b}`).ifChanged, true);
  db.data.set("queue/old", { id: "old", type: "refresh", lessonId: "s1", topic: "Einfach", ifChanged: true, status: "error", error: "x" });
  await s.retryQueue("old");
  assert.equal(db.data.get("queue/old").ifChanged, undefined);
  assert.equal(db.data.get("queue/old").status, "open");
});
test("applyChecks: «unverändert» für eine nicht ganz belegte Lektion meldet einen zutreffenden Grund", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/s1", single());
  db.data.set("queue/q1", { id: "q1", type: "refresh", ifChanged: true, lessonId: "s1", topic: "x", status: "done", createdAt: "2026-12-13T08:00:00Z",
    result: { unchanged: true, checkedAt: "2026-12-13", issues: [], requirements: [], pitfalls: [], sources: [{ title: "a", url: "https://learn.microsoft.com/a0", kind: "vendor" }] } });
  await s.applyChecks();
  const q = db.data.get("queue/q1");
  assert.equal(q.status, "error");
  assert.equal(q.error, "Die Lektion hat Schritte mit nur einer oder keiner Quelle. «Nochmals versuchen» recherchiert sie neu.");
  assert.ok(lookup(EN, EN_PATTERNS, q.error));
});

// ---------- Befund 4: ganze Lektion mit einfach gestütztem Abschnitt ----------
test("Ganze Lektion: ein eigener Abschnitt mit nur einer Quelle schaltet die Änderungsprüfung ab", () => {
  const src = readFileSync(new URL("../src/research-progress.js", import.meta.url), "utf8");
  assert.match(src, /branchSteps\(lesson\)\.some\(\(i\) => branchLevel\(lesson, i\) !== "ok"\)/);
});

// ---------- Befund 5: DOI mit Version, Anhang oder «/» ist dieselbe Arbeit ----------
test("independentCount: Versionen, Anhänge und Schrägstriche einer DOI zählen als eine Arbeit", () => {
  const n = (...l) => independentCount(l);
  assert.equal(n({ url: "https://www.nzz.ch/a", origin: "doi:10.1101/2020.03.22.002386" }, { url: "https://www.biorxiv.org/content/10.1101/2020.03.22.002386v1.full" }), 1);
  assert.equal(n({ url: "https://www.medrxiv.org/content/10.1101/2021.01.01.123456v2" }, { url: "https://doi.org/10.1101/2021.01.01.123456" }), 1);
  assert.equal(n({ url: "https://doi.org/10.1056/NEJMoa2034577/" }, { url: "https://doi.org/10.1056/NEJMoa2034577" }), 1);
  assert.equal(n({ url: "https://www.nejm.org/doi/10.1056/NEJMoa2034577/suppl_file/x.pdf" }, { url: "https://doi.org/10.1056/NEJMoa2034577" }), 1);
  assert.equal(n({ url: "https://onlinelibrary.wiley.com/doi/10.1002/abc.123/full" }, { url: "https://doi.org/10.1002/abc.123" }), 1);
  assert.equal(n({ url: "https://doi.org/10.1056/NEJMoa2034577" }, { url: "https://doi.org/10.1056/NEJMoa2034578" }), 2, "verschiedene Arbeiten bleiben zwei");
});

// ---------- Befund 6: Abschnittsauftrag übernimmt «umstritten» der Lektion ----------
test("Speicher: Abschnittsauftrag trägt contested, wenn die Lektion umstritten ist", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  await s.saveSettings({ ...DEFAULT_SETTINGS });
  db.data.set("lessons/g1", { ...sampleLesson(), id: "g1", title: "Glyphosat", topic: "Glyphosat", status: "researched", sourceType: "research", contested: true });
  const id = await s.enqueue({ type: "research", topic: "Glyphosat: Grenzwerte", fromLesson: "g1", fromSection: "b1" });
  assert.equal(db.data.get(`queue/${id}`).contested, true);
});

// ---------- Altfehler: eigene Sperre wird nicht dauerhaft gespeichert ----------
test("applyChecks: eine eigene Sperre landet nicht als blocked in der gespeicherten Lektion", async () => {
  setOwnLists({ trustHosts: "", blockHosts: "nist.gov" }, { confirm: true });
  try {
    const db = fakeDb(), s = createStore(db, { now: () => NOW });
    db.data.set("lessons/p1", proven());
    db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "p1", topic: "x", status: "done", createdAt: "2026-12-13T08:00:00Z",
      result: { checkedAt: "2026-12-13", issues: [{ title: "P", text: "t" }], requirements: ["a"], pitfalls: [], sources: [{ title: "n", url: "https://learn.microsoft.com/neu", kind: "vendor" }] } });
    await s.applyChecks();
    const saved = db.data.get("lessons/p1").sources;
    assert.ok(saved.some((x) => /nist\.gov/.test(x.url)));
    assert.ok(saved.every((x) => x.blocked !== true), "blocked wird beim Anzeigen neu berechnet");
  } finally { setOwnLists({ trustHosts: "", blockHosts: "" }, { confirm: true }); }
});

// ---------- Kleinigkeiten ----------
test("Abschnitt mit genau einer Quelle sagt «erst eine Quelle», nicht «keine Quellen»", () => {
  assert.match(INFO_SINGLE, /^Dieser Abschnitt hat erst eine Quelle\./); assert.match(INFO_SINGLE_ASKED, /^Diese Antwort hat erst eine Quelle\./);
  assert.ok(EN.get(INFO_SINGLE)); assert.ok(EN.get(INFO_SINGLE_ASKED));
  const src = readFileSync(new URL("../src/section-research.js", import.meta.url), "utf8");
  assert.match(src, /singleHere\(\) \? \(sectionQuestion\(st\) \? INFO_SINGLE_ASKED : INFO_SINGLE\)/);
});
test("answerCheckOf: die Notiz ist bereinigt und gekürzt wie in schema.js", () => {
  const two = [sup("https://learn.microsoft.com/a", 1), sup("https://www.nist.gov/b", 1)];
  const long = answerCheckOf({ ...subOf("corrected", two), answerCheck: { verdict: "corrected", note: `A‮${"x".repeat(2000)}` } });
  assert.ok(long.note.length <= 400); assert.doesNotMatch(long.note, /‮/);
  const obj = answerCheckOf({ ...subOf("corrected", two), answerCheck: { verdict: "corrected", note: { a: 1 } } });
  assert.equal(obj.note, "");
  assert.equal(validateLesson(subOf("corrected", two)).lesson.answerCheck.note, "Korrektur.");
});
test("Quellenlisten: «nochmals geändert» bleibt sichtbar und behält den Fokus, auch wenn nichts mehr aussteht", async () => {
  const w = makeDom(); let p = { trustNew: ["boese.example"], trustGone: [], blockNew: [], blockGone: [], blockHeld: [] };
  const h = (tag, attrs = {}, ...kids) => { const e = w.document.createElement(tag); for (const [k, v] of Object.entries(attrs ?? {})) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ""); else if (v != null && v !== false) e.setAttribute(k, v); } for (const c of kids.flat()) if (c) e.append(c); return e; };
  const f = trustFields(h, { trustHosts: "", blockHosts: "" }, { pending: () => p, accept: async () => { p = null; return { again: true }; } });
  w.document.body.append(f.box);
  const hint = f.box.querySelector("#set-lists-pending");
  hint.querySelector("#set-lists-accept").click();
  await waitFor(() => /nochmals geändert/.test(hint.textContent));
  assert.equal(hint.hidden, false); assert.equal(w.document.activeElement, hint);
});
test("independentCount: derselbe Blogspot-Blog unter einer Länderendung ist ein Herausgeber", () => {
  assert.equal(independentCount([{ url: "https://alice.blogspot.com/2026/x.html" }, { url: "https://alice.blogspot.ch/2026/y.html" }]), 1);
  assert.equal(independentCount([{ url: "https://alice.blogspot.com/x" }, { url: "https://bob.blogspot.ch/y" }]), 2);
});

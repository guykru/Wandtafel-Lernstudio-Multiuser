// Prüfung 10 (1.12.2026), Paket A: Recherche und Datenvertrag.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createStore } from "../src/store.js";
import { validateLesson, isResearched, blockedSource, publicHttps } from "../src/schema.js";
import { sourceParts } from "../src/lesson-links.js";
import { classifyInput } from "../src/sources.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const NOW = new Date("2026-12-01T11:00:00Z");
const good = [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", date: "2026-10-01" }];
const les = (o) => ({ ...sampleLesson(), id: "l1", status: "researched", asOf: "2026-11-30", sourceType: "research", sources: good, ...o });
const prompt = execFileSync("node", ["task/build-prompt.js"], { cwd: new URL("..", import.meta.url), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

test("Sperrliste: Wikipedia, Reddit, Stack Overflow und Quora zählen nie als Beleg", () => {
  for (const u of ["https://de.wikipedia.org/wiki/X", "https://www.reddit.com/r/x", "https://stackoverflow.com/q/1", "https://superuser.com/q/1", "https://x.stackexchange.com/q", "https://www.quora.com/x"]) assert.equal(blockedSource(u), true, u);
  for (const u of ["https://learn.microsoft.com/a", "https://notwikipedia.org/", "https://example.com/reddit.com"]) assert.equal(blockedSource(u), false, u);
  const raw = les({ sources: [{ title: "Wiki", url: "https://de.wikipedia.org/wiki/X", kind: "vendor" }] });
  assert.equal(isResearched(raw), false);
  const v = validateLesson(raw).lesson;
  assert.equal(v.status, "quick");
  assert.equal(v.sources[0].blocked, true); assert.equal(v.sources[0].kind, "");
  assert.ok(sourceParts(v.sources[0], {}).includes("kein Beleg"));
  const mixed = validateLesson(les({ sources: [...good, { title: "Forum", url: "https://www.reddit.com/r/x", kind: "expert" }] })).lesson;
  assert.equal(mixed.status, "researched"); assert.equal(mixed.sources[1].blocked, true); assert.equal(mixed.sources[0].blocked, undefined);
});
test("«Recherchiert» ohne Quelle gibt es nicht, auch wenn sourceType fehlt oder falsch ist", () => {
  for (const sourceType of [undefined, "Research", "claude"]) {
    const raw = les({ sourceType, sources: [] });
    assert.equal(isResearched(raw), false, String(sourceType)); assert.equal(validateLesson(raw).lesson.status, "quick");
  }
  assert.equal(validateLesson(les({ sourceType: undefined })).lesson.status, "researched", "mit Quelle bleibt es recherchiert");
  assert.equal(isResearched(les({ sourceType: "document", sources: [] })), true, "eigene Unterlage braucht keine Quelle");
});
test("Website-Lektion ist nie «Recherchiert», behält aber ihre Seite und die Links zum Ansehen", () => {
  const raw = les({ sourceType: "website", sources: [{ title: "Forum", url: "https://www.reddit.com/r/x" }], watch: [{ title: "Video", url: "https://youtube.com/v", kind: "video" }] });
  assert.equal(isResearched(raw), false);
  const v = validateLesson(raw).lesson;
  assert.equal(v.status, "quick"); assert.equal(v.sources[0].blocked, undefined, "die Seite selbst ist die Quelle"); assert.equal(v.watch.length, 1);
});
test("Lektion ohne Schritte ist nie «Recherchiert»; «nicht belegt» trägt keine Quellen", () => {
  assert.equal(validateLesson(les({ steps: [] })).lesson.status, "quick");
  const v = validateLesson(les({ unverified: true })).lesson;
  assert.deepEqual(v.sources, []);
});
test("Datum: nur echte Kalendertage, Stand nicht in der Zukunft; «Redaktion» als Art", () => {
  const today = new Date().toISOString().slice(0, 10);
  assert.equal(validateLesson(les({ asOf: "2026-13-45" })).lesson.asOf, "");
  assert.equal(validateLesson(les({ asOf: "2026-02-31" })).lesson.asOf, "");
  assert.equal(validateLesson(les({ asOf: "2999-01-01" })).lesson.asOf, "");
  assert.equal(validateLesson(les({ asOf: today })).lesson.asOf, today);
  assert.equal(validateLesson(les({ checkedAt: "2999-01-01" })).lesson.checkedAt, "");
  assert.equal(validateLesson(les({ sources: [{ ...good[0], date: "2026-02-31" }] })).lesson.sources[0].date, "");
  const v = validateLesson(les({ sources: [{ ...good[0], kind: "press" }] })).lesson;
  assert.equal(v.sources[0].kind, "press"); assert.ok(sourceParts(v.sources[0], {}).includes("Redaktion"));
});
test("«evtl. veraltet» misst an heute; eine Quelle nur mit Jahr gilt als Januar", () => {
  const o = (today) => ({ cloud: true, asOf: "2024-07-01", today });
  assert.ok(sourceParts({ date: "2024-06-01" }, o("2026-12-01")).includes("evtl. veraltet"), "alte Lektion: Quelle ist heute veraltet");
  assert.ok(sourceParts({ date: "2025" }, o("2026-12-01")).includes("evtl. veraltet"));
  assert.ok(!sourceParts({ date: "2025-12-01" }, o("2026-12-01")).includes("evtl. veraltet"), "genau 12 Monate gilt nicht");
  assert.ok(!sourceParts({ date: "2020-01-01" }, { cloud: false, today: "2026-12-01" }).includes("evtl. veraltet"));
});
const checkSetup = async (result) => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", les({ issues: [{ title: "Alt", text: "x" }], sources: Array.from({ length: 11 }, (_, i) => ({ title: `Quelle ${i}`, url: `https://learn.microsoft.com/${i}` })) }));
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", topic: "AVD", status: "done", result });
  return { db, s };
};
test("applyChecks: ohne neue brauchbare Quelle bleibt die Lektion, der Eintrag zeigt den Fehler", async () => {
  for (const sources of [[], [{ title: "Wiki", url: "https://de.wikipedia.org/wiki/X", kind: "vendor" }], [{ title: "x", url: "http://a.b" }]]) {
    const { db, s } = await checkSetup({ checkedAt: "2026-12-01", issues: [{ title: "Erfunden", text: "x" }], requirements: [], pitfalls: [], sources });
    assert.deepEqual(await s.applyChecks(), []);
    assert.equal(db.data.get("lessons/l1").issues[0].title, "Alt");
    assert.equal(db.data.get("queue/q1").status, "error"); assert.equal(db.data.get("queue/q1").error, "Das Ergebnis der Prüfung war unbrauchbar.");
  }
});
test("applyChecks: bisherige Quellen bleiben (bis 30); ein Datum in der Zukunft wird zu heute", async () => {
  const { db, s } = await checkSetup({ checkedAt: "2031-01-01", issues: [], requirements: [], pitfalls: [], sources: Array.from({ length: 4 }, (_, i) => ({ title: `Neu ${i}`, url: `https://learn.microsoft.com/n${i}` })) });
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  const l = db.data.get("lessons/l1");
  assert.equal(l.sources.length, 15); assert.ok(l.sources.some((x) => x.title === "Quelle 10"));
  assert.equal(l.checkedAt, "2026-12-01");
});
test("Website-Auftrag: nur öffentliche https-Adressen, höchstens 2000 Zeichen", async () => {
  for (const u of ["https://192.168.1.1/admin", "https://localhost/", "https://intranet/", "https://nas.local/", "https://user:pw@example.com/", "https://169.254.169.254/", "https://[::1]/", "https://x.internal/", "https://box.fritz.box/", "http://example.com/", `https://example.com/${"a".repeat(2000)}`]) {
    assert.equal(publicHttps(u), false, u);
    assert.throws(() => classifyInput({ url: u }), (e) => e.code === "bad_url", u);
  }
  assert.equal(publicHttps("https://learn.microsoft.com/de-de/azure"), true);
  assert.equal(classifyInput({ url: "https://learn.microsoft.com/a" }).queueType, "url");
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  await assert.rejects(() => s.enqueue({ type: "url", url: "https://192.168.1.1/", topic: "x" }), (e) => e.code === "bad_url");
  db.data.set("queue/q9", { id: "q9", type: "url", url: "https://intranet/", status: "error", error: "x" });
  await assert.rejects(() => s.retryQueue("q9"), (e) => e.code === "bad_url");
});
test("Task-Text: belegt statt «sicher weisst», gelesene Quellen, keine Websuche bei Unterlagen, Grenzen", () => {
  const rules = prompt.slice(prompt.indexOf("Format der Lektion"));
  assert.ok(!/Nenne nur, was du sicher weisst/.test(rules), "kein Auffüllen aus eigenem Wissen bei issues und practice");
  assert.equal((rules.match(/Nenne nur, was eine Quelle aus "sources" belegt/g) ?? []).length, 2);
  assert.match(prompt, /die du in diesem Lauf abgerufen und gelesen hast/);
  assert.match(prompt, /Bei type "pdf" gibt es keine Websuche und keinen Seitenabruf/);
  assert.match(prompt, /nur, was in der Seite bzw\. in der Unterlage steht/);
  assert.match(prompt, /mehr als 12 Textteile/);
  assert.match(prompt, /höchstens einmal an/);
  assert.match(prompt, /"press"/);
  assert.match(prompt, /mindestens 1 und höchstens 16 Schritte/);
});

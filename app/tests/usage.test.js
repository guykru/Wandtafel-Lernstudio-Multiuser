// Verbrauchsanzeige (Spec 2026-12-04, Festlegung 3): Zähler, Hülle um sample, Recherche-Task, Anzeige in den Einstellungen.
import test from "node:test";
import assert from "node:assert/strict";
import { createUsage, meter, USAGE_KEY } from "../src/usage.js";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const startApp = (o) => startStepwise(startAppRaw, o);
const memStorage = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };
const throwing = () => ({ getItem() { throw new Error("blockiert"); }, setItem() { throw new Error("blockiert"); }, removeItem() { throw new Error("blockiert"); } });
const at = (s) => () => new Date(s);

// ---------- Hülle ----------
test("meter: zählt Aufrufe, Zeichen, Bilder je Funktion und Stufe; «usage» kommt beim echten sample nicht an; limits bleibt", async () => {
  const seen = [];
  const raw = async (prompt, opts) => { seen.push(opts); return { text: "abcde", truncated: false }; };
  raw.limits = async () => ({ images: { max: 3 } });
  const usage = createUsage({ storage: memStorage(), now: at("2026-12-04T10:00:00") });
  const sample = meter(raw, usage);
  assert.deepEqual(await sample.limits(), { images: { max: 3 } });
  await sample("1234567890", { modelTier: "default", cache: false, usage: "Frage" });
  await sample("12345", { modelTier: "complex", cache: false, usage: "Bild-Lektion", images: ["a", "b"] });
  await sample({ a: 1 }, { modelTier: "default", cache: false, usage: "Frage" });
  assert.deepEqual(seen[0], { modelTier: "default", cache: false });
  assert.ok(seen.every((o) => !("usage" in o)));
  const s = usage.summary(7);
  const frage = s.rows.find((r) => r.name === "Frage"), bild = s.rows.find((r) => r.name === "Bild-Lektion");
  assert.equal(frage.calls, 2); assert.equal(frage.sent, 10 + JSON.stringify({ a: 1 }).length); assert.equal(frage.recv, 10); assert.equal(frage.errors, 0);
  assert.deepEqual(frage.tiers, { default: 2 });
  assert.equal(bild.images, 2); assert.deepEqual(bild.tiers, { complex: 1 });
  assert.equal(frage.tokens, Math.round((frage.sent + frage.recv) / 3.5));
  assert.equal(s.total.calls, 3);
});
test("meter: ein Fehler wird gezählt und weitergeworfen; meter(null) ist null", async () => {
  const usage = createUsage({ storage: memStorage(), now: at("2026-12-04T10:00:00") });
  const sample = meter(async () => { throw { code: "rate_limited" }; }, usage);
  await assert.rejects(sample("x", { modelTier: "quick", usage: "Quiz" }), (e) => e.code === "rate_limited");
  const row = usage.summary(7).rows.find((r) => r.name === "Quiz");
  assert.equal(row.calls, 1); assert.equal(row.errors, 1); assert.equal(row.recv, 0);
  assert.equal(meter(null, usage), null);
});
test("nie Inhalte im Speicher: Prompt, Antwort, Thema und Titel fehlen; unbekannter Name wird «Andere»", async () => {
  const storage = memStorage();
  const usage = createUsage({ storage, now: at("2026-12-04T10:00:00") });
  const sample = meter(async () => ({ text: "Antwortwort Zebrafink" }), usage);
  await sample("Promptwort Quokka zum Thema Kakaobaum, Titel Zitronenfalter", { modelTier: "default", usage: "Frage" });
  await sample("x", { modelTier: "default", usage: "Geheimes Thema Kakaobaum" });
  await sample("x", { modelTier: "Kakaobaum", usage: "Frage" });
  usage.recordQueue([{ id: "q1", type: "research", status: "done", topic: "Kakaobaum", lessonId: "Zitronenfalter", startedAt: 1, finishedAt: 2, result: { title: "Quokka" } }]);
  const json = storage.m.get(USAGE_KEY);
  assert.ok(json);
  for (const w of ["Quokka", "Zebrafink", "Kakaobaum", "Zitronenfalter", "Promptwort", "Antwortwort", "Geheimes"]) assert.ok(!json.includes(w), `${w} gespeichert`);
  const names = usage.summary(7).rows.map((r) => r.name);
  assert.ok(names.includes("Andere"));
  assert.ok(!names.some((n) => /Kakao/.test(n)));
});

// ---------- Speicher ----------
test("Speicher, der bei jedem Zugriff wirft, oder kein Speicher: zählt für die Sitzung, persistent() ist false", async () => {
  for (const storage of [throwing(), null, undefined]) {
    const usage = createUsage({ storage, now: at("2026-12-04T10:00:00") });
    const sample = meter(async () => ({ text: "ok" }), usage);
    await sample("abc", { modelTier: "default", usage: "Frage" });
    await sample("abc", { modelTier: "default", usage: "Frage" });
    assert.equal(usage.persistent(), false);
    assert.equal(usage.summary(7).rows[0].calls, 2);
    usage.recordQueue([{ id: "a", type: "check", status: "done" }]);
    assert.equal(usage.summary(7).task.total, 1);
  }
  assert.equal(createUsage({ storage: memStorage(), now: at("2026-12-04T10:00:00") }).persistent(), true);
});
test("30 Tage: ältere Tage fallen beim Schreiben weg; die 7-Tage-Summe zählt nur die letzten 7 Tage", async () => {
  const storage = memStorage();
  let t = new Date("2026-10-20T10:00:00");
  const usage = createUsage({ storage, now: () => t });
  const sample = meter(async () => ({ text: "" }), usage);
  await sample("a", { modelTier: "default", usage: "Frage" }); // 45 Tage vor dem 4.12.
  t = new Date("2026-11-20T10:00:00"); await sample("a", { modelTier: "default", usage: "Frage" }); // 14 Tage vorher
  t = new Date("2026-11-28T10:00:00"); await sample("a", { modelTier: "default", usage: "Frage" }); // 6 Tage vorher: in den 7 Tagen
  t = new Date("2026-11-27T10:00:00"); await sample("a", { modelTier: "default", usage: "Frage" }); // 7 Tage vorher: nicht mehr
  t = new Date("2026-12-04T23:30:00"); await sample("a", { modelTier: "default", usage: "Frage" });
  const days = Object.keys(JSON.parse(storage.m.get(USAGE_KEY)).days).sort();
  assert.ok(!days.includes("2026-10-20"), "älter als 30 Tage verworfen");
  assert.deepEqual(days, ["2026-11-20", "2026-11-27", "2026-11-28", "2026-12-04"]);
  assert.equal(usage.summary(7).total.calls, 2);
  assert.equal(usage.summary(30).total.calls, 4);
  // ein anderer Zähler mit demselben Speicher liest den Stand (anderes Fenster)
  assert.equal(createUsage({ storage, now: () => t }).summary(30).total.calls, 4);
  usage.reset();
  assert.equal(usage.summary(30).total.calls, 0);
  assert.equal(createUsage({ storage, now: () => t }).summary(30).total.calls, 0);
});
test("summary: Zeilen nach Tokens absteigend, Summe über alle", async () => {
  const usage = createUsage({ storage: memStorage(), now: at("2026-12-04T10:00:00") });
  const sample = meter(async (p) => ({ text: p.length > 100 ? "y".repeat(500) : "z" }), usage);
  await sample("a".repeat(50), { modelTier: "quick", usage: "Quiz" });
  await sample("a".repeat(2000), { modelTier: "complex", usage: "Lektion" });
  await sample("a".repeat(300), { modelTier: "default", usage: "Frage" });
  const s = usage.summary(7);
  assert.deepEqual(s.rows.map((r) => r.name), ["Lektion", "Frage", "Quiz"]);
  assert.equal(s.total.sent, 2350); assert.equal(s.total.recv, 1001);
  assert.equal(s.total.tokens, Math.round(3351 / 3.5));
});

// ---------- Recherche-Task ----------
test("recordQueue: jeder erledigte Auftrag genau einmal, «unverändert» gezählt, Mittel der Dauer", () => {
  const usage = createUsage({ storage: memStorage(), now: at("2026-12-04T10:00:00") });
  const min = 60000, base = Date.parse("2026-12-04T08:00:00");
  const list = [
    { id: "a", type: "research", status: "done", startedAt: new Date(base).toISOString(), finishedAt: new Date(base + 4 * min).toISOString() },
    { id: "b", type: "refresh", status: "done", startedAt: base, finishedAt: base + 2 * min, result: { unchanged: true } },
    { id: "c", type: "refresh", status: "done", startedAt: base, finishedAt: base + 6 * min, result: { unchanged: false } },
    { id: "d", type: "check", status: "done", startedAt: "kaputt", finishedAt: base },
    { id: "e", type: "url", status: "working", startedAt: base },
    { id: "f", type: "pdf", status: "error" },
  ];
  usage.recordQueue(list); usage.recordQueue(list);
  let t = usage.summary(7).task;
  assert.equal(t.total, 4);
  assert.deepEqual(t.byType, { research: 1, refresh: 2, check: 1 });
  assert.equal(t.unchanged, 1);
  assert.equal(t.avgMs, 4 * min);
  usage.recordQueue([...list, { ...list[4], status: "done", finishedAt: base + 8 * min }]);
  t = usage.summary(7).task;
  assert.equal(t.total, 5); assert.equal(t.byType.url, 1);
});

// ---------- Anzeige ----------
async function bootSettings({ url = "https://wandtafel.test/", sample = fakeSample([]), prepare, settings } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', url ? { url } : {});
  if (prepare) prepare(win);
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  if (settings) db.data.set("settings/main", settings);
  const caps = { db, sample };
  await startApp({ claude: { use: async (n) => caps[n] ?? null }, document: win.document, now: () => new Date("2026-12-04T11:00:00"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  return { win, db, $, $$ };
}
const seed = (win, days) => win.localStorage.setItem(USAGE_KEY, JSON.stringify({ v: 1, days, seen: [] }));
const fn = (calls, sent, recv, extra = {}) => ({ calls, sent, recv, images: 0, errors: 0, tiers: { default: calls }, ...extra });

test("Einstellungen → Daten und Technik: Verbrauch als Tabelle, sortiert, mit Summe, Umschalter und Hinweisen", async () => {
  const { win, $, $$ } = await bootSettings({ prepare: (w) => seed(w, {
    "2026-12-04": { fn: { Frage: fn(31, 88000, 12000), Lektion: fn(10, 150000, 70000) }, task: { research: { n: 5, ms: 5 * 240000, timed: 5 }, check: { n: 2, ms: 0, timed: 0 }, verify: { n: 1, ms: 0, timed: 0 }, url: { n: 1, ms: 0, timed: 0 }, refresh: { n: 0, ms: 0, timed: 0, unchanged: 0 } } },
    "2026-11-20": { fn: { Lektion: fn(4, 60000, 26000), Quiz: fn(6, 31000, 9000) }, task: {} },
  }) });
  win.location.hash = "#profil";
  await waitFor(() => $("#usage table"));
  const box = $("#usage");
  assert.ok($("#set-tech").contains(box));
  assert.equal(box.querySelector("h3").textContent, "Verbrauch dieser App");
  const table = box.querySelector("table");
  assert.ok(table.querySelector("caption").textContent.length > 0);
  assert.deepEqual([...table.querySelectorAll("thead th")].map((t) => [t.textContent, t.getAttribute("scope")]),
    [["Funktion", "col"], ["Aufrufe", "col"], ["gesendet", "col"], ["empfangen", "col"], ["ca. Tokens", "col"], ["Ø Tokens je Aufruf", "col"]]);
  const rows = () => [...$("#usage table").querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent));
  assert.deepEqual(rows().shift(), ["Recherche", "9", "–", "–", "30.4 M", "3.4 M"]);
  assert.deepEqual(rows().slice(1), [["Lektion", "10", "150 k", "70 k", "63 k", "6 k"], ["Frage", "31", "88 k", "12 k", "29 k", "922"]]);
  assert.ok([...table.querySelectorAll("tbody th")].every((t) => t.getAttribute("scope") === "row"));
  assert.deepEqual([...table.querySelectorAll("tfoot tr > *")].map((c) => c.textContent), ["Summe", "50", "238 k", "82 k", "30.5 M", "609 k"]);
  assert.equal(table.querySelector("tfoot th").getAttribute("scope"), "row");
  // Umschalter
  const [b7, b30] = $$("#usage [data-days]");
  assert.equal(b7.getAttribute("aria-pressed"), "true"); assert.equal(b30.getAttribute("aria-pressed"), "false");
  b30.focus(); b30.click();
  await waitFor(() => rows().length === 4);
  assert.deepEqual(rows().map((r) => r[0]), ["Recherche", "Lektion", "Frage", "Quiz"]);
  assert.deepEqual(rows()[1], ["Lektion", "14", "210 k", "96 k", "87 k", "6 k"]);
  assert.equal(b30.getAttribute("aria-pressed"), "true"); assert.equal(b7.getAttribute("aria-pressed"), "false");
  assert.equal(win.document.activeElement, b30, "der Fokus bleibt auf dem Umschalter");
  // Task und Hinweise
  assert.equal($("#usage-task").textContent, "Recherche-Task: 9 Aufträge (5 Lektionen, 3 Prüfungen, 1 Website). Dauer im Mittel 4 min.");
  assert.match(box.textContent, /Gezählt auf diesem Gerät\. Zeichen sind gemessen, Tokens geschätzt\./);
  assert.match(box.textContent, /Den wirklichen Verbrauch zeigt die Nutzungsanzeige deines KI-Anbieters\./);
  assert.doesNotMatch(box.textContent, /nur diese Sitzung/);
  // Zurücksetzen: Fokus bleibt auf dem Knopf
  const reset = $('#usage [data-act="usage-reset"]');
  assert.equal(reset.textContent, "Zähler zurücksetzen"); assert.equal(reset.type, "button");
  reset.focus(); reset.click();
  await waitFor(() => !$("#usage table"));
  assert.match($("#usage").textContent, /Noch keine Aufrufe in diesem Zeitraum\./);
  assert.match($("#usage-task").textContent, /keine erledigten Aufträge/);
  assert.equal(win.document.activeElement, reset);
  assert.equal(JSON.parse(win.localStorage.getItem(USAGE_KEY) ?? "{\"days\":{}}").days["2026-12-04"], undefined);
});
test("Task-Satz nennt «unverändert» nur, wenn es welche gibt; kurze Dauer und Einzahl", async () => {
  const { win, $ } = await bootSettings({ prepare: (w) => seed(w, {
    "2026-12-04": { fn: {}, task: { refresh: { n: 3, ms: 3 * 20000, timed: 3, unchanged: 2 }, pdf: { n: 1, ms: 0, timed: 0 } } },
  }) });
  win.location.hash = "#profil";
  await waitFor(() => $("#usage-task"));
  assert.equal($("#usage-task").textContent, "Recherche-Task: 4 Aufträge (3 Lektionen, 1 PDF), davon 2 «unverändert». Dauer im Mittel unter 1 min.");
});
test("ohne Browser-Speicher sagt die Anzeige, dass nur diese Sitzung zählt", async () => {
  const { win, $ } = await bootSettings({ url: null });
  win.location.hash = "#profil";
  await waitFor(() => $("#usage"));
  assert.match($("#usage").textContent, /Gezählt wird nur diese Sitzung/);
  assert.doesNotMatch($("#usage").textContent, /Gezählt auf diesem Gerät/);
});
test("ein echter Aufruf (Frage an die Lektion) erscheint in der Zählung als «Frage»", async () => {
  const sample = fakeSample(["Ein Host Pool ist eine Gruppe."]);
  const { win, $, $$ } = await bootSettings({ sample });
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="ask-send"]'));
  $("#ask-input").value = "Was ist ein Host Pool?"; $('[data-act="ask-send"]').click();
  await waitFor(() => $(".note .answer"));
  assert.ok(sample.calls.every((c) => !("usage" in (c.opts ?? {}))), "usage kommt nicht beim sample an");
  const stored = JSON.parse(win.localStorage.getItem(USAGE_KEY));
  assert.equal(stored.days["2026-12-04"].fn.Frage.calls, 1);
  assert.ok(!JSON.stringify(stored).includes("Host Pool"));
  win.location.hash = "#profil";
  await waitFor(() => $("#usage table"));
  // Eine Frage geht zuerst an die Tafel (board-answer.js); ohne Tafel-Antwort folgt die Textantwort: zwei Aufrufe, zwei Namen.
  assert.equal(stored.days["2026-12-04"].fn["Tafel-Antwort"].calls, 1);
  assert.deepEqual($$("#usage tbody th").map((t) => t.textContent).sort(), ["Frage", "Tafel-Antwort"]);
});
test("englische Oberfläche: die Verbrauchsanzeige ist ganz übersetzt", async () => {
  const { win, $ } = await bootSettings({ settings: { uiLanguage: "en", autoPlay: false }, prepare: (w) => seed(w, {
    "2026-12-04": { fn: { Frage: fn(3, 8000, 1200), "Erklär es selbst": fn(1, 10, 10), Anhang: fn(1, 5, 5) }, task: { research: { n: 1, ms: 300000, timed: 1 }, refresh: { n: 1, ms: 0, timed: 0, unchanged: 1 } } },
  }) });
  win.location.hash = "#profil";
  await waitFor(() => /Usage of this app/.test($("#usage h3")?.textContent ?? ""));
  const text = $("#usage").textContent;
  for (const en of ["Usage of this app", "7 days", "30 days", "Function", "Calls", "sent", "received", "approx. tokens", "Total", "Question", "Reset counters",
    "Counted on this device.", "Characters are measured, tokens estimated.", "The actual usage is shown by your AI provider's usage display."]) assert.ok(text.includes(en), `fehlt: ${en}`);
  assert.equal($("#usage-task").textContent, "Research task: 2 jobs (2 lessons), 1 of them “unchanged”. Average duration 5 min.");
  for (const de of ["Funktion", "Aufrufe", "gesendet", "Summe", "Zähler", "Gezählt", "Recherche", "Aufträge", "Erklär", "Anhang", "Frage"]) assert.ok(!text.includes(de), `nicht übersetzt: ${de}`);
});
test("alle festen Texte der Verbrauchsanzeige haben eine Übersetzung", () => {
  const de = ["Verbrauch dieser App", "7 Tage", "30 Tage", "Zeitraum", "Funktion", "Aufrufe", "gesendet", "empfangen", "ca. Tokens", "Summe", "Verbrauch je Funktion, nach geschätzten Tokens sortiert",
    "Noch keine Aufrufe in diesem Zeitraum.", "Gezählt auf diesem Gerät.", "Gezählt wird nur diese Sitzung: Der Browser-Speicher ist hier nicht verfügbar.", "Zeichen sind gemessen, Tokens geschätzt.",
    "Den wirklichen Verbrauch zeigt die Nutzungsanzeige deines KI-Anbieters.", "Zähler zurücksetzen", "Zähler zurückgesetzt.", "Recherche-Task: keine erledigten Aufträge in diesem Zeitraum.",
    "Recherche-Task: 1 Auftrag", "Recherche-Task: 12 Aufträge", "1 Lektion", "4 Lektionen", "1 Prüfung", "3 Prüfungen", "1 Website", "2 Websites", "2 PDFs", ", davon 1 «unverändert».", ", davon 3 «unverändert».",
    "Dauer im Mittel 4 min.", "Dauer im Mittel unter 1 min.",
    "Lektion", "Anhang", "Frage", "Tafel-Antwort", "Quiz", "Störfall", "Was wäre wenn", "Vergleich", "Lernpfad", "Tipps", "Anleitung", "Bild-Lektion", "Suchbegriffe", "Erklär es selbst", "Andere"];
  for (const t of de) assert.ok(lookup(EN, EN_PATTERNS, t) !== null, `nicht übersetzt: ${t}`);
});

test("Prüfer, Befund 6: Tage in der Zukunft und übergrosse Zahlen aus dem Speicher zählen nicht; Zurücksetzen hält auch ohne removeItem", () => {
  const st = memStorage();
  st.setItem(USAGE_KEY, JSON.stringify({ v: 1, seen: [], days: { "2099-01-01": { fn: { Frage: { calls: 5, sent: 10, recv: 10 } } }, "2026-12-04": { fn: { Frage: { calls: 1e15, sent: 10, recv: 10 } } } } }));
  const u = createUsage({ storage: st, now: at("2026-12-04T10:00:00") });
  const s = u.summary(7);
  assert.ok(s.total.calls <= 1e6, `gedeckelt: ${s.total.calls}`);
  assert.ok(!JSON.parse(st.getItem(USAGE_KEY) ?? "{}").days?.["2099-01-01"] || u.summary(30).total.calls <= 1e6);
  u.record({ name: "Frage", tier: "default", sent: 1, recv: 1 });
  assert.equal(JSON.parse(st.getItem(USAGE_KEY)).days["2099-01-01"], undefined, "Zukunft beim Schreiben verworfen");
  const st2 = { ...memStorage() }; const inner = memStorage(); st2.getItem = inner.getItem; st2.setItem = inner.setItem; st2.removeItem = () => { throw new Error("nein"); };
  const u2 = createUsage({ storage: st2, now: at("2026-12-04T10:00:00") });
  u2.record({ name: "Frage", tier: "default", sent: 5, recv: 5 });
  u2.reset();
  const u3 = createUsage({ storage: st2, now: at("2026-12-04T10:00:00") });
  assert.equal(u3.summary(7).total.calls, 0, "nach dem Zurücksetzen bleiben die alten Zahlen weg");
});

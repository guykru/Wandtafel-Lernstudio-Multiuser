// Prüfung 8, Daten und Sicherung: a-4 (Warteschlange über 50), a-6 (Erinnerung «letzte Sicherung»), c-3 (verwaiste Bilder),
// a-2 (aufbewahrter Wortlaut übersteht eine eigene Änderung), b-5 (Prüfdatum vor dem Auftrag).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { translateLesson } from "../src/translate.js";
import { toBase64 } from "../src/backup.js";
import { EN_PATTERNS, EN } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeAssets, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = () => new Date("2026-12-07T10:00:00Z");
const PNG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);

async function sixty() {
  const a = fakeDb(), A = createStore(a, { storage: null, now: NOW });
  for (let i = 0; i < 60; i++) { const id = `l${i}`; await A.saveLesson({ ...sampleLesson(), id, title: `T${i}`, topic: `T${i}` }); await A.enqueue({ type: "research", lessonId: id, topic: `T${i}`, language: "de", mode: "clear" }); }
  return JSON.parse(JSON.stringify(await A.exportAll()));
}

test("a-4: 60 offene Aufträge einlesen – 50 kommen zurück, die 10 weggelassenen nennt das Ergebnis", async () => {
  const dump = await sixty();
  assert.equal(dump.queue.length, 60);
  const B = createStore(fakeDb(), { storage: null, now: NOW });
  const res = await B.importAll(dump);
  assert.equal(res.queue, 50); assert.equal(res.queueDropped, 10);
  assert.equal((await B.listQueue()).length, 50);
});

test("a-4: erst aussortieren, dann begrenzen – 60 unbrauchbare Einträge vor 5 brauchbaren verdrängen diese nicht", async () => {
  const dump = await sixty();
  dump.queue = [...Array.from({ length: 60 }, (_, i) => ({ id: `x${i}`, type: "unbekannt", status: "open" })), ...dump.queue.slice(0, 5)];
  const B = createStore(fakeDb(), { storage: null, now: NOW });
  const res = await B.importAll(dump);
  assert.equal(res.queue, 5); assert.equal(res.queueDropped, undefined);
});

test("a-4: die Meldung zu den weggelassenen Aufträgen ist übersetzt", () => {
  for (const s of ["1 weiterer Auftrag wurde nicht eingelesen (höchstens 50).", "10 weitere Aufträge wurden nicht eingelesen (höchstens 50)."]) {
    const en = lookup(EN, EN_PATTERNS, s); assert.ok(en && !/[äöü]|Auftr/.test(en), `${s} → ${en}`);
  }
});

async function boot(db, assets) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]), assets })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("svg.map") || $("#lesson-list"));
  return { win, $ };
}
async function feed(win, $, dump) {
  win.location.hash = "#profil"; win.dispatchEvent(new win.HashChangeEvent("hashchange"));
  await waitFor(() => $("#backup-file"));
  const input = $("#backup-file");
  Object.defineProperty(input, "files", { value: [{ size: 10, text: async () => JSON.stringify(dump) }], configurable: true });
  input.dispatchEvent(new win.Event("change"));
  await waitFor(() => /Lektion(en)? eingelesen/.test($("#backup-msg")?.textContent ?? ""), { timeout: 8000 });
}
const withImage = (id, img) => ({ ...sampleLesson(), id, steps: [{ title: "Bild", image: { assetId: img, alt: "", spots: [] }, lines: [{ text: "Schau.", language: "de" }] }, ...sampleLesson().steps] });

test("c-3: Bilder von Lektionen, die das Einlesen überspringt, bleiben nicht im Bildspeicher", async () => {
  const db = fakeDb(), assets = fakeAssets();
  db.data.set("settings/main", { autoPlay: false, voice: "off", lastBackup: "2026-12-06T09:00:00.000Z" });
  const { win, $ } = await boot(db, assets);
  const dump = { app: "wandtafel-lernstudio", lessons: [withImage("gut", "bild1"), withImage("../boese kennung", "bild2"), withImage("__proto__", "bild3")],
    images: ["bild1", "bild2", "bild3"].map((id) => ({ id, type: "image/png", data: toBase64(PNG.buffer) })) };
  await feed(win, $, dump);
  assert.match($("#backup-msg").textContent, /1 Lektion eingelesen, 2 übersprungen/);
  assert.equal(assets.uploads.length, 3);
  const used = new Set(JSON.stringify(db.data.get("lessons/gut")).match(/asset\d+/g));
  const orphans = assets.uploads.map((u) => u.id).filter((id) => !used.has(id) && !assets.deleted.includes(id));
  assert.deepEqual(orphans, []);
  assert.equal(assets.deleted.length, 2);
  assert.equal(assets.deleted.some((id) => used.has(id)), false, "das Bild der eingelesenen Lektion bleibt");
});

test("a-6: Einlesen einer Datei, in der eine Lektion der App fehlt, stellt «letzte Sicherung» nicht zurück", async () => {
  const db = fakeDb();
  db.data.set("settings/main", { autoPlay: false, voice: "off", lastBackup: "2026-11-01T09:00:00.000Z" });
  db.data.set("lessons/nur-hier", { ...sampleLesson(), id: "nur-hier", title: "Nur hier" });
  const { win, $ } = await boot(db, null);
  await feed(win, $, { app: "wandtafel-lernstudio", lessons: [{ ...sampleLesson(), id: "aus-datei", title: "Aus der Datei" }] });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(db.data.get("settings/main").lastBackup, "2026-11-01T09:00:00.000Z");
});

test("a-6: steht jede Lektion der App in der Datei, gilt sie als Sicherung von jetzt", async () => {
  const db = fakeDb();
  db.data.set("settings/main", { autoPlay: false, voice: "off", lastBackup: "2026-11-01T09:00:00.000Z" });
  const { win, $ } = await boot(db, null);
  await feed(win, $, { app: "wandtafel-lernstudio", lessons: [{ ...sampleLesson(), id: "aus-datei", title: "Aus der Datei" }] });
  await waitFor(() => db.data.get("settings/main").lastBackup === NOW().toISOString());
});

test("a-2: eine eigene Änderung ohne neuen Text behält den aufbewahrten Wortlaut – «zurück» geht ohne Claude", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  const de = validateLesson({ ...sampleLesson(), steps: [...sampleLesson().steps, { title: "Bild", image: { assetId: "asset001", alt: "Portal", spots: [{ id: "s1", x: 10, y: 10, w: 20, h: 20, label: "Knopf", text: "Hier klicken" }] }, lines: [{ text: "Das Portal.", reveal: ["s1"] }] }] }).lesson;
  const sample = async (input) => { const obj = JSON.parse(/<<<TEXTE([\s\S]*)TEXTE>>>/.exec(input)[1]); return { text: JSON.stringify({ t: Object.fromEntries(Object.entries(obj).map(([k, t]) => [k, `E ${t}`])) }), truncated: false }; };
  const r = await translateLesson(sample, de, "en", {});
  await s.saveLesson({ ...r.lesson, id: "l1", original: { language: r.from, texts: r.texts, of: r.of } });
  const view = { ...validateLesson(await s.getLesson("l1")).lesson, id: "l1" };
  const steps = view.steps.map((st) => (st.image ? { ...st, image: { ...st.image, spots: st.image.spots.map((sp) => ({ ...sp, x: 30 })) } } : st));
  await s.saveEdit({ ...view, steps, editedAt: "2026-12-07T10:00:00Z" });
  const after = await s.getLesson("l1");
  assert.ok(after.original, "der aufbewahrte Wortlaut ist noch da");
  const back = await translateLesson(null, validateLesson(after).lesson, "de", { original: after.original });
  assert.equal(back.restored, true);
});

test("a-2: ändert die eigene Änderung einen Text, passt der Fingerabdruck nicht mehr – «zurück» nimmt den alten Wortlaut nicht", async () => {
  const db = fakeDb(), s = createStore(db, { storage: null });
  const de = validateLesson(sampleLesson()).lesson;
  const sample = async (input) => { const obj = JSON.parse(/<<<TEXTE([\s\S]*)TEXTE>>>/.exec(input)[1]); return { text: JSON.stringify({ t: Object.fromEntries(Object.entries(obj).map(([k, t]) => [k, `E ${t}`])) }), truncated: false }; };
  const r = await translateLesson(sample, de, "en", {});
  await s.saveLesson({ ...r.lesson, id: "l1", original: { language: r.from, texts: r.texts, of: r.of } });
  const view = { ...validateLesson(await s.getLesson("l1")).lesson, id: "l1" };
  await s.saveEdit({ ...view, steps: view.steps.map((st, i) => (i ? st : { ...st, title: "Changed title" })), editedAt: "2026-12-07T10:00:00Z" });
  const after = await s.getLesson("l1");
  let calls = 0;
  const back = await translateLesson(async (input) => { calls++; return sample(input); }, validateLesson(after).lesson, "de", { original: after.original });
  assert.notEqual(back.restored, true); assert.equal(calls, 1);
});

const researched = (extra = {}) => ({ ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-12-01", sources: [{ title: "MS", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] }], ...extra });
const result = (checkedAt) => ({ ...(checkedAt ? { checkedAt } : {}), issues: [], requirements: ["a", "b"], pitfalls: [], sources: [{ title: "N", url: "https://docs.citrix.com/n", kind: "vendor", supports: ["requirements"] }] });
async function check(checkedAt, createdAt = "2026-12-07T09:00:00Z") {
  const db = fakeDb(), store = createStore(db, { storage: null, now: NOW });
  await db.doc("lessons/l1").set(researched());
  await db.doc("queue/q1").set({ id: "q1", type: "check", lessonId: "l1", status: "done", createdAt, result: result(checkedAt) });
  await store.applyChecks();
  return db.data.get("lessons/l1").checkedAt;
}
test("b-5: ein Prüfdatum vor dem Anlegen des Auftrags wird nicht übernommen – es gilt heute", async () => {
  const today = ((d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`)(NOW());
  assert.equal(await check("1999-01-01"), today);
  assert.equal(await check("2026-12-05"), today);
});
test("b-5: ein Prüfdatum ab dem Tag des Auftrags bleibt (auch ein Auftrag von gestern, heute geprüft)", async () => {
  assert.equal(await check("2026-12-07"), "2026-12-07");
  assert.equal(await check("2026-12-06", "2026-12-06T20:00:00Z"), "2026-12-06");
});

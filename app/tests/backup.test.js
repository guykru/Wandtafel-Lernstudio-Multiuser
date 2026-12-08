import test from "node:test";
import assert from "node:assert/strict";
import { collectImages, restoreImages, toBase64, fromBase64 } from "../src/backup.js";
import { createStore } from "../src/store.js";
import { addNote, addCard } from "../src/extras.js";
import { fakeDb, fakeAssets } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const withImage = (id, assetId) => { const l = { ...sampleLesson(), id }; l.steps = [...l.steps, { title: "Bild", image: { assetId, alt: "x", width: 10, height: 10, spots: [] }, lines: [{ text: "Ein Bild.", reveal: [] }] }]; return l; };
const bytes = (n) => Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, ...Array.from({ length: n }, (_, i) => (i * 7) % 256)]); // beginnt wie ein echtes PNG

test("toBase64 und fromBase64 sind verlustfrei, auch über Blockgrenzen", () => {
  for (const n of [0, 1, 2, 3, 50000]) assert.deepEqual([...fromBase64(toBase64(bytes(n).buffer))], [...bytes(n)]);
});
test("collectImages: jedes Bild einmal, mit Typ und Inhalt; nicht lesbare werden gezählt", async () => {
  const lessons = [withImage("a", "img1"), withImage("b", "img1"), withImage("c", "img2")];
  const r = await collectImages(lessons, async (id) => { if (id === "img2") throw new Error("weg"); return new Blob([bytes(5)], { type: "image/png" }); });
  assert.deepEqual(r.images, [{ id: "img1", type: "image/png", data: toBase64(bytes(5).buffer) }]);
  assert.equal(r.missing, 1);
});
test("collectImages: ohne Bilder leer", async () => {
  assert.deepEqual(await collectImages([{ ...sampleLesson(), id: "a" }], async () => { throw new Error("nie"); }), { images: [], missing: 0 });
});
test("restoreImages: fehlende Bilder werden hochgeladen und die Lektionen zeigen auf die neue Kennung", async () => {
  const assets = fakeAssets();
  const dump = { lessons: [withImage("a", "old1")], images: [{ id: "old1", type: "image/png", data: toBase64(bytes(4).buffer) }] };
  const r = await restoreImages(dump, assets);
  assert.equal(r.restored, 1); assert.equal(r.failed, 0);
  assert.equal(assets.uploads.length, 1);
  assert.equal(assets.uploads[0].blob.type, "image/png");
  assert.equal(r.dump.lessons[0].steps.at(-1).image.assetId, assets.uploads[0].id);
  assert.equal(dump.lessons[0].steps.at(-1).image.assetId, "old1", "die übergebene Sicherung bleibt unverändert");
});
test("restoreImages: ein Bild, das es in der App noch gibt, wird nicht doppelt hochgeladen", async () => {
  const assets = fakeAssets(); assets.list = async () => ({ assets: [{ id: "old1" }], usage: {} });
  const r = await restoreImages({ lessons: [withImage("a", "old1")], images: [{ id: "old1", type: "image/png", data: toBase64(bytes(4).buffer) }] }, assets);
  assert.equal(assets.uploads.length, 0);
  assert.equal(r.restored, 0);
  assert.equal(r.dump.lessons[0].steps.at(-1).image.assetId, "old1");
});
test("restoreImages: unbrauchbare Einträge und Bilder ohne Lektion werden übergangen, ein Fehler beim Hochladen gezählt", async () => {
  const assets = fakeAssets(); assets.upload = async () => { throw new Error("voll"); };
  const r = await restoreImages({ lessons: [withImage("a", "old1")], images: [{ id: "old1", type: "image/png", data: toBase64(bytes(4).buffer) }, { id: "frei", type: "image/png", data: "iVBORw0KGgo=" }, { id: "x", type: "text/html", data: "iVBORw0KGgo=" }, "kaputt"] }, assets);
  assert.equal(r.failed, 1);
  const none = await restoreImages({ lessons: [withImage("a", "old1")], images: [{ id: "old1", type: "text/html", data: "iVBORw0KGgo=" }] }, fakeAssets());
  assert.equal(none.restored, 0);
});
test("restoreImages: ohne Bilder in der Datei oder ohne Bildspeicher bleibt alles, wie es ist", async () => {
  const dump = { lessons: [withImage("a", "old1")] };
  assert.equal((await restoreImages(dump, fakeAssets())).dump, dump);
  const withPics = { lessons: [withImage("a", "old1")], images: [{ id: "old1", type: "image/png", data: "iVBORw0KGgo=" }] };
  const r = await restoreImages(withPics, null);
  assert.equal(r.failed, 1);
});

// ---------- Speicher: vollständige Sicherung ----------
test("exportAll enthält Notizen und eigene Karten, offene Warteschlange mit Text und Tipps", async () => {
  const s = createStore(fakeDb());
  await s.saveLesson({ ...sampleLesson(), id: "l1" });
  await s.changeExtras("l1", (x) => addCard(addNote(x, { step: 0, question: "Q", answer: "A" }, new Date()), [], "V", "H"));
  const qid = await s.enqueue({ type: "pdf", topic: "Doku" }, "x".repeat(25000));
  await s.saveTips([{ topic: "FSLogix", why: "passt" }]);
  const dump = await s.exportAll();
  assert.equal(dump.version, 2);
  assert.equal(dump.extras[0].id, "l1");
  assert.equal(dump.extras[0].notes.length, 1);
  assert.equal(dump.queue.length, 1);
  assert.equal(dump.queue[0].id, qid);
  assert.equal(dump.queueText.length, 2);
  assert.deepEqual(dump.tips, [{ topic: "FSLogix", why: "passt" }]);
});
test("importAll stellt Notizen, eigene Karten, Warteschlange mit Text und Tipps wieder her", async () => {
  const a = createStore(fakeDb());
  await a.saveLesson({ ...sampleLesson(), id: "l1" });
  await a.changeExtras("l1", (x) => addCard(x, [], "V", "H"));
  const qid = await a.enqueue({ type: "pdf", topic: "Doku" }, "x".repeat(25000));
  await a.enqueue({ type: "refresh", lessonId: "l1", topic: "AVD" });
  await a.saveTips([{ topic: "FSLogix", why: "passt" }]);
  const dump = JSON.parse(JSON.stringify(await a.exportAll()));
  const db = fakeDb(), b = createStore(db);
  const res = await b.importAll(dump);
  assert.deepEqual((await b.getExtras("l1")).cards, [{ front: "V", back: "H" }]);
  const queue = await b.listQueue();
  assert.equal(queue.length, 2);
  // Sicherheit (Prüfung 5): eingelesene Aufträge laufen nicht von selbst, sie warten auf «Nochmals versuchen»
  assert.ok(queue.every((q) => q.status === "error" && /Sicherung/.test(q.error)));
  assert.equal(db.data.get(`queueText/${qid}_1`).text.length, 5000);
  assert.deepEqual(await b.getTips(), [{ topic: "FSLogix", why: "passt" }]);
  assert.equal(res.queue, 2);
});
test("importAll: Warteschlange ohne passende Lektion, mit schon vorhandener Lektion oder in Arbeit", async () => {
  const db = fakeDb(), b = createStore(db);
  await b.saveLesson({ ...sampleLesson(), id: "schonda" });
  await b.saveTips([{ topic: "Eigener Tipp", why: "" }]);
  await b.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "l1" }],
    queue: [
      { id: "q1", type: "refresh", lessonId: "fehlt", topic: "x", status: "open" },
      { id: "schonda", type: "research", topic: "x", status: "open" },
      { id: "q3", type: "research", topic: "Neu", status: "working", startedAt: "2026-11-28T10:00:00Z", createdAt: "2026-11-27T10:00:00.000Z" },
      { id: "q4", type: "research", topic: "Fertig", status: "done" },
      { id: "../x", type: "research", topic: "böse", status: "open" },
      { id: "q6", type: "unbekannt", topic: "x", status: "open" },
      { id: "q7", type: "research", topic: "Fehler", status: "error", error: "ging nicht" },
    ], tips: [{ topic: "Fremder Tipp", why: "" }] });
  const queue = await b.listQueue();
  assert.deepEqual(queue.map((q) => q.id).sort(), ["q3", "q7"]);
  const q3 = queue.find((q) => q.id === "q3");
  assert.equal(q3.status, "error"); assert.match(q3.error, /Sicherung/); assert.equal(q3.startedAt, undefined); assert.equal(q3.createdAt, "2026-11-27T10:00:00.000Z");
  assert.equal(queue.find((q) => q.id === "q7").status, "error");
  assert.deepEqual((await b.getTips()).map((t) => t.topic), ["Eigener Tipp"], "eigene Tipps bleiben");
});
test("importAll: Notizen nur zu eingelesenen Lektionen, unbrauchbare werden bereinigt", async () => {
  const b = createStore(fakeDb());
  await b.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "l1" }],
    extras: [{ id: "l1", notes: [{ question: "Q", answer: "A" }, { question: "", answer: "x" }] }, { id: "fremd", cards: [{ front: "V", back: "H" }] }, "kaputt"] });
  assert.deepEqual(Object.keys(await b.listExtras({ fresh: true })), ["l1"]);
  assert.equal((await b.getExtras("l1")).notes.length, 1);
});
test("collectImages: über der Gesamtgrenze kommen weitere Bilder nicht mehr in die Datei und werden gezählt", async () => {
  const lessons = [withImage("a", "img1"), withImage("b", "img2")];
  const r = await collectImages(lessons, async () => new Blob([bytes(60)], { type: "image/png" }), 100);
  assert.equal(r.images.length, 1); assert.equal(r.tooBig, 1); assert.equal(r.missing, 0); // Prüfung 12: «zu gross», nicht «nicht lesbar»
});
test("restoreImages: kaputte Lektionsliste wirft nicht; hochgeladene Kennungen werden gemeldet", async () => {
  assert.equal((await restoreImages({ lessons: "x", images: [{ id: "a", type: "image/png", data: "iVBORw0KGgo=" }] }, fakeAssets())).restored, 0);
  const assets = fakeAssets();
  const r = await restoreImages({ lessons: [withImage("a", "old1")], images: [{ id: "old1", type: "image/png", data: "iVBORw0KGgo=" }] }, assets);
  assert.deepEqual(r.uploaded, [assets.uploads[0].id]);
});
test("importAll: Warteschlange aus der Datei ist begrenzt und geprüft (Adresse, Text nur bei PDF, Prüfauftrag nur mit Lektion)", async () => {
  const db = fakeDb(), b = createStore(db);
  await b.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [{ ...sampleLesson(), id: "l1" }],
    queue: [{ id: "u1", type: "url", url: "javascript:alert(1)", status: "open" }, { id: "u2", type: "url", url: "https://learn.microsoft.com/x", status: "open" },
      { id: "c1", type: "check", topic: "ohne Lektion", status: "open" }, { id: "r1", type: "research", topic: "mit Text", status: "open" }, { id: "c2", type: "check", lessonId: "l1", topic: "AVD", status: "open" }],
    queueText: Array.from({ length: 300 }, (_, i) => ({ queueId: "r1", part: i, text: "x" })) });
  assert.deepEqual((await b.listQueue()).map((q) => q.id).sort(), ["c2", "r1", "u2"]);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queueText/")).length, 0);
});
test("restoreImages: ein Bild, das bei einem früheren Einlesen schon hochgeladen wurde, wird wiederverwendet statt nochmals hochgeladen", async () => {
  const assets = fakeAssets(); assets.list = async () => ({ assets: [{ id: "neu1" }], usage: {} });
  const dump = { lessons: [withImage("a", "old1"), withImage("b", "old2")], images: [{ id: "old1", type: "image/png", data: "iVBORw0KGgo=" }, { id: "old2", type: "image/png", data: "iVBORw0KGgo=" }] };
  const r = await restoreImages(dump, assets, { old1: "neu1", old2: "gibtsnichtmehr" });
  assert.equal(assets.uploads.length, 1, "nur old2 wird hochgeladen");
  assert.equal(r.dump.lessons[0].steps.at(-1).image.assetId, "neu1");
  assert.equal(r.dump.lessons[1].steps.at(-1).image.assetId, assets.uploads[0].id);
  assert.deepEqual(r.uploaded, [assets.uploads[0].id]);
  assert.deepEqual(r.moved, { old1: "neu1", old2: assets.uploads[0].id });
  assert.equal(r.restored, 1);
});

test("Sicherung: Auswahlfragen überstehen Export und Import; Unbrauchbares fällt beim Einlesen weg", async () => {
  const { setQuiz } = await import("../src/extras.js");
  const good = { q: "Frage?", options: ["A", "B", "C", "D"], correct: 1, why: "weil" };
  const a = createStore(fakeDb());
  await a.saveLesson({ ...sampleLesson(), id: "l1" });
  await a.changeExtras("l1", (x) => setQuiz(x, [good], "sig"));
  const dump = JSON.parse(JSON.stringify(await a.exportAll()));
  const entry = Array.isArray(dump.extras) ? dump.extras.find((e) => e.quiz) : dump.extras.l1;
  entry.quiz.push({ q: "kaputt", options: ["A"], correct: 9 });
  const b = createStore(fakeDb());
  await b.importAll(dump);
  const got = await b.getExtras("l1");
  assert.deepEqual(got.quiz, [good]);
  assert.equal(got.quizSig, "sig");
});

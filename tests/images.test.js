import test from "node:test";
import assert from "node:assert/strict";
import { checkFiles, targetSize, uploadImage, deleteImages, MAX_IMAGES, MAX_EDGE } from "../src/images.js";

const f = (name, type, size = 1000) => ({ name, type, size });
test("checkFiles: erlaubte Typen bleiben, andere werden mit Namen abgelehnt", () => {
  const r = checkFiles([f("a.png", "image/png"), f("b.gif", "image/gif"), f("c.pdf", "application/pdf"), f("d.jpg", "image/jpeg"), f("e.webp", "image/webp")], {});
  assert.deepEqual(r.ok.map((x) => x.name), ["a.png", "d.jpg", "e.webp"]);
  assert.match(r.problems.join(" "), /b\.gif/); assert.match(r.problems.join(" "), /c\.pdf/);
});
test("checkFiles: höchstens 8 Bilder, oder weniger, wenn die Plattform weniger erlaubt", () => {
  const many = Array.from({ length: 10 }, (_, i) => f(i + ".png", "image/png"));
  assert.equal(MAX_IMAGES, 8);
  assert.equal(checkFiles(many, {}).ok.length, 8);
  assert.match(checkFiles(many, {}).problems.join(" "), /höchstens 8/);
  assert.equal(checkFiles(many, { maxCount: 5 }).ok.length, 5);
});
test("checkFiles: zu grosse Datei wird abgelehnt", () => {
  const r = checkFiles([f("gross.png", "image/png", 25 * 1024 * 1024)], {});
  assert.equal(r.ok.length, 0); assert.match(r.problems[0], /gross\.png/);
});
test("targetSize verkleinert auf höchstens 2000 Pixel Kantenlänge und lässt kleine Bilder", () => {
  assert.equal(MAX_EDGE, 2000);
  assert.deepEqual(targetSize(4000, 2000), { w: 2000, h: 1000, scaled: true });
  assert.deepEqual(targetSize(1000, 3000), { w: 667, h: 2000, scaled: true });
  assert.deepEqual(targetSize(1920, 1080), { w: 1920, h: 1080, scaled: false });
});
test("uploadImage liefert assetId und url; ohne assets Fehler 'no_assets'", async () => {
  const assets = { upload: async (blob) => ({ id: "abc123", url: "/_blob/abc123", sizeBytes: blob.size, contentType: "image/png" }) };
  assert.deepEqual(await uploadImage(assets, { size: 5 }), { assetId: "abc123", url: "/_blob/abc123" });
  await assert.rejects(uploadImage(null, {}), { code: "no_assets" });
  await assert.rejects(uploadImage({ upload: async () => { throw new Error("x"); } }, {}), { code: "upload_failed" });
});
test("deleteImages löscht jede id einmal und überlebt Fehler", async () => {
  const gone = []; const assets = { delete: async (id) => { if (id === "b") throw new Error("x"); gone.push(id); } };
  await deleteImages(assets, ["a", "b", "a", "c"]);
  assert.deepEqual(gone, ["a", "c"]);
  await deleteImages(null, ["a"]);
});
test("checkFiles beachtet die Grössengrenze der Plattform", () => {
  const r = checkFiles([f("gross.png", "image/png", 15 * 1024 * 1024)], { maxInputBytes: 5 * 1024 * 1024 });
  assert.equal(r.ok.length, 0); assert.match(r.problems[0], /gross\.png/);
});

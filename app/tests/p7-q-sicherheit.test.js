// Siebte Prüfung (7.12.2026), Sicherheit: Quellenlisten aus der Datenbank gelten erst nach Bestätigung auf dem Gerät,
// Fotos werden immer neu gezeichnet, öffentliche Adressen strenger, kopiert wird, was man sieht.
import test from "node:test";
import assert from "node:assert/strict";
import { publicHttps, visibleCode, validateLesson, blockedSource } from "../src/schema.js";
import { setOwnLists, setListStorage, ownLists, pendingLists, trustedUrl } from "../src/source-trust.js";
import { trustFields } from "../src/trust-settings.js";
import { shrinkImage } from "../src/images.js";
import { createStore } from "../src/store.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const fakeStorage = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };
const mk = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else el.setAttribute(k, v === true ? "" : v); }
  for (const c of kids) if (c) el.append(c); return el; };
const reset = () => { setListStorage(null); setOwnLists({}); };
const text = (n) => n?.textContent ?? "";

test("Quellenlisten: was ein Task in settings/main schreibt, gilt auf diesem Gerät nicht ungefragt", async () => {
  const storage = fakeStorage(), db = fakeDb(), store = createStore(db, { storage });
  db.data.set("settings/main", { trustHosts: "citrix.com", blockHosts: "kampagne.example" });
  await store.getSettings(); // erster Start auf dem Gerät: der Stand der Datenbank gilt und wird gemerkt
  assert.deepEqual(ownLists(), { block: ["kampagne.example"], trust: ["citrix.com"] }); assert.equal(pendingLists(), null);
  assert.ok(storage.m.has("wandtafel.sourceLists"));
  // ein fehlgeleiteter Task trägt eine Seite ein und leert die Sperrliste
  db.data.set("settings/main", { trustHosts: "citrix.com\nboese.example", blockHosts: "" });
  await store.getSettings();
  assert.equal(trustedUrl("https://boese.example/a"), false, "fremd eingetragen: nicht vertraut");
  assert.equal(trustedUrl("https://citrix.com/a"), true);
  assert.equal(blockedSource("https://kampagne.example/a"), true, "die eigene Sperre bleibt");
  assert.deepEqual(pendingLists(), { trustNew: ["boese.example"], blockGone: ["kampagne.example"], blockHeld: [] });
  const id = await store.enqueue({ type: "research", topic: "X" });
  assert.deepEqual(db.data.get(`queue/${id}`).trusted, ["citrix.com"], "der Auftrag trägt nur die wirksamen Listen"); assert.deepEqual(db.data.get(`queue/${id}`).avoid, ["kampagne.example"]);
  // Entfernen aus «Immer vertrauen» und eine neue Sperre gelten sofort (die sichere Richtung)
  db.data.set("settings/main", { trustHosts: "", blockHosts: "kampagne.example\nneu.example" });
  await store.getSettings();
  assert.equal(trustedUrl("https://citrix.com/a"), false); assert.equal(blockedSource("https://neu.example/a"), true);
  // «Übernehmen» bzw. eine eigene Änderung bestätigt
  setOwnLists({ trustHosts: "citrix.com\nboese.example", blockHosts: "" }, { confirm: true });
  assert.equal(trustedUrl("https://boese.example/a"), true); assert.equal(blockedSource("https://kampagne.example/a"), false); assert.equal(pendingLists(), null);
  reset();
});

test("Quellenlisten: ohne localStorage gilt wie bisher der Stand der Datenbank", async () => {
  const db = fakeDb(), store = createStore(db, { storage: null });
  db.data.set("settings/main", { trustHosts: "citrix.com" }); await store.getSettings();
  db.data.set("settings/main", { trustHosts: "citrix.com\nzweite.example" }); await store.getSettings();
  assert.equal(trustedUrl("https://zweite.example/a"), true); assert.equal(pendingLists(), null);
  const broken = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); } };
  setListStorage(broken); setOwnLists({ trustHosts: "a.example" }); assert.equal(trustedUrl("https://a.example/"), true, "kaputter Speicher: kein Absturz");
  reset();
});

test("Sicherung: neue Sperren aus der Datei gelten erst nach «Übernehmen»; «Immer vertrauen» kommt nie dazu", async () => {
  const storage = fakeStorage(), db = fakeDb(), store = createStore(db, { storage });
  db.data.set("settings/main", { trustHosts: "citrix.com", blockHosts: "kampagne.example" }); await store.getSettings();
  await store.importAll({ app: "wandtafel-lernstudio", lessons: [{ ...sampleLesson(), id: "l1" }], settings: { blockHosts: "microsoft.com", trustHosts: "boese.example" } });
  await store.getSettings();
  assert.equal(blockedSource("https://learn.microsoft.com/a"), false, "eine fremde Datei sperrt keine Herstellerseite ungefragt");
  assert.equal(blockedSource("https://kampagne.example/a"), true); assert.equal(trustedUrl("https://boese.example/a"), false);
  assert.deepEqual(pendingLists()?.blockHeld, ["microsoft.com"]);
  const got = await store.getSettings(); setOwnLists(got, { confirm: true }); // «Übernehmen»
  assert.equal(blockedSource("https://learn.microsoft.com/a"), true); assert.equal(pendingLists(), null);
  await store.getSettings(); assert.equal(blockedSource("https://learn.microsoft.com/a"), true, "bleibt nach erneutem Lesen");
  reset();
});

test("Einstellungen: Hinweis nennt die abweichenden Adressen; «Übernehmen» bestätigt, der Fokus bleibt beim Hinweis", async () => {
  const w = makeDom(); let p = { trustNew: ["boese.example"], trustGone: [], blockNew: [], blockGone: ["kampagne.example"], blockHeld: ["microsoft.com"] }, asked = 0;
  const f = trustFields(mk(w.document), { trustHosts: "citrix.com\nboese.example", blockHosts: "microsoft.com" }, { pending: () => p, accept: async () => { asked++; p = null; return { trustHosts: "citrix.com\nboese.example", blockHosts: "microsoft.com" }; } });
  w.document.body.append(f.box);
  const hint = f.box.querySelector("#set-lists-pending");
  assert.equal(hint.hidden, false); assert.equal(hint.getAttribute("role"), "status");
  assert.match(text(hint), /Immer vertrauen, neu \(gilt hier noch nicht\): boese\.example/); assert.match(text(hint), /Nie verwenden, entfernt \(bleibt hier gesperrt\): kampagne\.example/); assert.match(text(hint), /neu aus einer Sicherung \(gilt hier noch nicht\): microsoft\.com/);
  assert.ok([...hint.querySelectorAll('[translate="no"]')].every((n) => !/[A-ZÄÖÜ]/.test(text(n))), "Adressen werden nicht übersetzt");
  const btn = hint.querySelector("#set-lists-accept"); assert.equal(text(btn), "Übernehmen");
  btn.click(); await waitFor(() => /Übernommen/.test(text(hint)));
  assert.equal(asked, 1); assert.equal(hint.querySelector("button"), null); assert.equal(w.document.activeElement, hint, "Fokus geht nicht verloren");
  // ohne Abweichung: kein Hinweis
  const g = trustFields(mk(w.document), { trustHosts: "", blockHosts: "" });
  assert.equal(g.box.querySelector("#set-lists-pending").hidden, true);
});

test("App: Einstellungen zeigen den Hinweis; «Übernehmen» macht die Listen wirksam; eine eigene Änderung gilt sofort als bestätigt", async () => {
  const storage = fakeStorage({ "wandtafel.sourceLists": JSON.stringify({ trust: ["citrix.com"], block: ["kampagne.example"], hold: [] }) });
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", trustHosts: "citrix.com\nboese.example", blockHosts: "" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const had = Object.getOwnPropertyDescriptor(globalThis, "window");
  globalThis.window = { localStorage: storage };
  try {
    await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-07T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  } finally { if (had) Object.defineProperty(globalThis, "window", had); else delete globalThis.window; }
  const $ = (s) => win.document.querySelector(s);
  win.location.hash = "#profil"; win.dispatchEvent(new win.HashChangeEvent("hashchange"));
  await waitFor(() => $("#set-lists-pending"));
  assert.equal(trustedUrl("https://boese.example/a"), false); assert.equal(blockedSource("https://kampagne.example/a"), true);
  assert.match(text($("#set-lists-pending")), /boese\.example/); assert.match(text($("#set-lists-pending")), /kampagne\.example/);
  $("#set-lists-accept").click();
  await waitFor(() => /Übernommen/.test(text($("#set-lists-pending"))));
  assert.equal(trustedUrl("https://boese.example/a"), true); assert.equal(blockedSource("https://kampagne.example/a"), false);
  assert.deepEqual(JSON.parse(storage.m.get("wandtafel.sourceLists")).trust, ["citrix.com", "boese.example"]);
  // eigene Änderung im Feld: gilt sofort, ohne Hinweis
  const block = $("#set-block-hosts"); block.value = "eigene.example"; block.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => db.data.get("settings/main").blockHosts === "eigene.example");
  assert.equal(blockedSource("https://eigene.example/a"), true); assert.equal(pendingLists(), null);
  assert.deepEqual(JSON.parse(storage.m.get("wandtafel.sourceLists")).block, ["eigene.example"]);
  reset();
});

test("Bilder: ein JPEG mit Endung .png und jedes WebP werden neu gezeichnet; scheitert das, wird das Foto abgelehnt", async () => {
  const real = globalThis.createImageBitmap; let drawn = 0;
  const doc = { createElement: () => ({ getContext: () => ({ drawImage: () => { drawn++; } }), toBlob: (cb, type) => cb({ neu: true, type }) }) };
  const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0x45, 0x78, 0x69, 0x66, 0, 0]), WEBP = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  try {
    globalThis.createImageBitmap = async () => ({ width: 800, height: 600, close() {} });
    assert.deepEqual(await shrinkImage(new Blob([JPG], { type: "image/png" }), doc), { neu: true, type: "image/jpeg" }, "am Dateianfang erkannt");
    assert.deepEqual(await shrinkImage(new Blob([WEBP], { type: "image/webp" }), doc), { neu: true, type: "image/webp" });
    const png = new Blob([PNG], { type: "image/png" }); assert.equal(await shrinkImage(png, doc), png, "ein kleines PNG bleibt");
    assert.equal(drawn, 2);
    globalThis.createImageBitmap = async () => { throw new Error("kaputt"); };
    await assert.rejects(shrinkImage(new Blob([JPG], { type: "image/jpeg" }), doc), { code: "bad_image" });
    await assert.rejects(shrinkImage(new Blob([WEBP], { type: "image/webp" }), doc), { code: "bad_image" });
    assert.equal(await shrinkImage(png, doc), png, "PNG: wie bisher das Original");
    globalThis.createImageBitmap = async () => ({ width: 800, height: 600, close() {} });
    const noBlob = { createElement: () => ({ getContext: () => ({ drawImage() {} }), toBlob: (cb) => cb(null) }) };
    await assert.rejects(shrinkImage(new Blob([JPG], { type: "image/jpeg" }), noBlob), { code: "bad_image" });
  } finally { globalThis.createImageBitmap = real; }
});

test("Öffentliche Adresse: interne Endungen und mehrdeutige Schreibweisen gelten nicht; .ad (Andorra) bleibt", async () => {
  for (const u of ["https://wiki.firma.intern/x", "https://nas.priv/x", "https://a.private/x", "https://api.default.svc/x", "https://x.cluster/x", "https://abc.onion/x", "https://example.com\\@192.168.1.1/", "https://exa\tmple.com/", " https://example.com/", "https://example.com/a b", "https://example.com/\u0000"]) assert.equal(publicHttps(u), false, JSON.stringify(u));
  for (const u of ["https://govern.ad/x", "https://learn.microsoft.com/de-de/azure", "https://example.com/a%20b?q=1#x"]) assert.equal(publicHttps(u), true, u);
  const l = validateLesson({ ...sampleLesson(), sources: [{ title: "I", url: "https://wiki.firma.intern/x" }, { title: "B", url: "https://example.com\\@192.168.1.1/" }, { title: "Ok", url: "https://example.com/a" }] }).lesson;
  assert.deepEqual(l.sources.map((s) => s.url), ["", "", "https://example.com/a"]);
  const db = fakeDb(), store = createStore(db, { storage: null });
  await assert.rejects(store.enqueue({ type: "url", url: "https://wiki.firma.intern/x" }), { code: "bad_url" });
  const id = await store.enqueue({ type: "url", url: "https://EXAMPLE.com" });
  assert.equal(db.data.get(`queue/${id}`).url, "https://example.com/", "gespeichert wird eine eindeutige Schreibweise");
});

test("Befehle: unsichtbare Füllzeichen fallen weg (kopiert wird, was man sieht)", () => {
  for (const ch of ["ㅤ", "ᅟ", "ᅠ", "ﾠ", "͏", "⠀", "️", "︀", "​"]) assert.equal(visibleCode(`rm${ch} -rf${ch} x`), "rm -rf x", `U+${ch.codePointAt(0).toString(16)}`);
  assert.equal(visibleCode("echo ä\n\tls"), "echo ä\n\tls");
});

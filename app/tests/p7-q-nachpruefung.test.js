// Siebte Prüfung, Nachprüfung (7.12.2026): Quellenlisten bestätigen nichts still, die Merkliste folgt nur der sicheren Richtung,
// Übersetzen speichert keine Herabstufung aus der eigenen Sperre, Kurzlinks und tief verschachtelte Kopien.
import test from "node:test";
import assert from "node:assert/strict";
import { blockedSource, validateLesson } from "../src/schema.js";
import { setOwnLists, setListStorage, pendingLists, trustedUrl, deviceLists, siteOf, stepLevels, shortenerHost } from "../src/source-trust.js";
import { trustFields } from "../src/trust-settings.js";
import { translateAndSave } from "../src/lesson-translate.js";
import { createStore } from "../src/store.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const fakeStorage = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); } }; };
const mk = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else el.setAttribute(k, v === true ? "" : v); }
  for (const c of kids) if (c) el.append(c); return el; };
const reset = () => { setListStorage(null); setOwnLists({}); };
const text = (n) => n?.textContent ?? "";
const MEM = "wandtafel.sourceLists";

async function app(storage, db) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const had = Object.getOwnPropertyDescriptor(globalThis, "window");
  globalThis.window = { localStorage: storage };
  try { await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-12-07T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 }); }
  finally { if (had) Object.defineProperty(globalThis, "window", had); else delete globalThis.window; }
  const $ = (s) => win.document.querySelector(s);
  win.location.hash = "#profil"; win.dispatchEvent(new win.HashChangeEvent("hashchange"));
  await waitFor(() => $("#set-lists-pending"));
  return { win, $ };
}
const foreign = () => { const storage = fakeStorage({ [MEM]: JSON.stringify({ trust: ["citrix.com"], block: ["kampagne.example"], hold: [] }) }), db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", trustHosts: "citrix.com\nboese.example", blockHosts: "" }); // ein Task hat eingetragen und die Sperre entfernt
  return { storage, db }; };

test("Einstellungen: die Felder zeigen die Listen dieses Geräts, nicht die fremden Einträge der Datenbank", async () => {
  const { storage, db } = foreign(), { $ } = await app(storage, db);
  assert.equal($("#set-trust-hosts").value, "citrix.com"); assert.equal($("#set-block-hosts").value, "kampagne.example");
  assert.match(text($("#set-lists-pending")), /boese\.example/);
  reset();
});

test("Nur «Nie verwenden» geändert: die fremde Vertrauensliste gilt weiter nicht, der Hinweis bleibt", async () => {
  const { storage, db } = foreign(), { win, $ } = await app(storage, db);
  const block = $("#set-block-hosts"); block.value = "kampagne.example\neigene.example"; block.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => db.data.get("settings/main").blockHosts === "kampagne.example\neigene.example");
  assert.equal(trustedUrl("https://boese.example/a"), false, "nicht still bestätigt");
  assert.equal(blockedSource("https://kampagne.example/a"), true, "die unbestätigt entfernte Sperre bleibt und steht wieder in der Datenbank");
  assert.equal(blockedSource("https://eigene.example/a"), true);
  assert.deepEqual(pendingLists()?.trustNew, ["boese.example"]); assert.match(text($("#set-lists-pending")), /boese\.example/);
  assert.deepEqual(JSON.parse(storage.m.get(MEM)).trust, ["citrix.com"]);
  reset();
});

test("Nur «Immer vertrauen» geändert: bestätigt wird, was Guy sieht; der unbestätigte fremde Eintrag bleibt in der Datenbank und im Hinweis (Prüfung 8, a-1), die entfernte Sperre bleibt offen", async () => {
  const { storage, db } = foreign(), { win, $ } = await app(storage, db);
  const trust = $("#set-trust-hosts"); trust.value = "citrix.com\nmicrosoft.com"; trust.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => db.data.get("settings/main").trustHosts === "citrix.com\nmicrosoft.com\nboese.example");
  assert.equal(trustedUrl("https://boese.example/a"), false); assert.equal(trustedUrl("https://microsoft.com/a"), true);
  assert.equal(blockedSource("https://kampagne.example/a"), true, "die Sperrliste wurde nicht mitbestätigt");
  assert.deepEqual(pendingLists(), { trustNew: ["boese.example"], blockGone: ["kampagne.example"], blockHeld: [] });
  assert.equal($("#set-trust-hosts").value, "citrix.com\nmicrosoft.com", "das Feld zeigt weiter nur die Liste dieses Geräts");
  reset();
});

test("Merkliste folgt der sicheren Richtung: entfernt bleibt entfernt, gesperrt bleibt gesperrt", async () => {
  const storage = fakeStorage(), db = fakeDb(), store = createStore(db, { storage });
  db.data.set("settings/main", { trustHosts: "citrix.com\nx.example", blockHosts: "" }); await store.getSettings();
  db.data.set("settings/main", { trustHosts: "citrix.com", blockHosts: "sperre.example" }); await store.getSettings(); // Gerät A entfernt X und sperrt
  assert.deepEqual(JSON.parse(storage.m.get(MEM)), { trust: ["citrix.com"], block: ["sperre.example"], hold: [] });
  db.data.set("settings/main", { trustHosts: "citrix.com\nx.example", blockHosts: "" }); await store.getSettings(); // ein Task stellt den alten Stand her
  assert.equal(trustedUrl("https://x.example/a"), false, "wieder eingetragen: erst nach Bestätigung");
  assert.equal(blockedSource("https://sperre.example/a"), true, "die Sperre fällt nicht still weg");
  assert.deepEqual(pendingLists(), { trustNew: ["x.example"], blockGone: ["sperre.example"], blockHeld: [] });
  assert.deepEqual(deviceLists(), { trustHosts: "citrix.com", blockHosts: "sperre.example" });
  reset();
});

test("«Übernehmen» bestätigt nur, was der Hinweis zeigte: steht inzwischen anderes da, kommt der Hinweis neu", async () => {
  const { storage, db } = foreign(), { $ } = await app(storage, db);
  db.data.set("settings/main", { ...db.data.get("settings/main"), trustHosts: "citrix.com\nboese.example\nnoch-eine.example" }); // zwischen Anzeige und Klick
  $("#set-lists-accept").click();
  await waitFor(() => /nochmals geändert/.test(text($("#set-lists-pending"))));
  assert.equal(trustedUrl("https://boese.example/a"), false); assert.equal(trustedUrl("https://noch-eine.example/a"), false);
  assert.match(text($("#set-lists-pending")), /noch-eine\.example/); assert.ok($("#set-lists-accept"), "der Knopf ist wieder da");
  $("#set-lists-accept").click();
  await waitFor(() => /Übernommen/.test(text($("#set-lists-pending"))));
  assert.equal(trustedUrl("https://noch-eine.example/a"), true); assert.equal($("#set-trust-hosts").value, "citrix.com\nboese.example\nnoch-eine.example");
  reset();
});

test("Hinweis (Einheit): «again» zeigt den Hinweis neu und hält den Fokus", async () => {
  const w = makeDom(); let n = 0;
  const f = trustFields(mk(w.document), { trustHosts: "", blockHosts: "" }, { pending: () => ({ trustNew: ["a.example"], blockGone: [], blockHeld: [] }), accept: async (seen) => { n++; assert.deepEqual(seen.trustNew, ["a.example"]); return { again: true }; } });
  w.document.body.append(f.box);
  const hint = f.box.querySelector("#set-lists-pending"); hint.querySelector("#set-lists-accept").click();
  await waitFor(() => /nochmals geändert/.test(text(hint)));
  assert.equal(n, 1); assert.ok(hint.querySelector("#set-lists-accept")); assert.equal(w.document.activeElement, hint);
});

test("Übersetzen unter einer eigenen Sperre stuft die Lektion nicht dauerhaft herab", async () => {
  const textsOf = (p) => Object.values(JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>"))));
  const sample = async (p) => ({ text: JSON.stringify({ t: Object.fromEntries(textsOf(p).map((x, i) => [i + 1, `EN:${x}`])) }) });
  const db = fakeDb(), store = createStore(db, { storage: null, now: () => new Date("2026-12-06T10:00:00") });
  db.data.set("lessons/l1", structuredClone({ ...sampleLesson(), id: "l1", language: "de", status: "researched", sourceType: "research", sources: [{ title: "B", url: "https://blog-a.ch/x", kind: "expert", supports: [1] }], watch: [{ title: "Demo", url: "https://blog-a.ch/demo", kind: "doc" }] }));
  setOwnLists({ blockHosts: "blog-a.ch" });
  const state = { local: new Map(), lessons: [], extras: {}, signatures: new Map(), settings: {} };
  await translateAndSave({ store, state, sample, signature: (l) => JSON.stringify(l.steps), pendingFor: () => null, changeExtras: async () => {} }, "l1", "en");
  const saved = db.data.get("lessons/l1");
  assert.equal(saved.status, "researched"); assert.notEqual(saved.downgraded, true); assert.equal(saved.watch.length, 1);
  assert.equal(validateLesson(saved).lesson.status, "quick", "solange die Sperre gilt, zeigt die App die Schnellversion");
  setOwnLists({});
  assert.equal(validateLesson(saved).lesson.status, "researched", "nach der Freigabe wieder recherchiert"); assert.equal(validateLesson(saved).lesson.watch.length, 1);
  reset();
});

test("Kurzlinks: weitere Dienste zählen nie als Beleg", () => {
  for (const h of ["bitly.com", "lnkd.in", "cutt.ly", "rb.gy", "tiny.cc", "bit.ly", "t.co"]) assert.equal(shortenerHost(h), true, h);
  const l = validateLesson({ ...sampleLesson(), status: "researched", sourceType: "research", sources: [{ title: "K", url: "https://lnkd.in/abc", kind: "expert", supports: [1] }] }).lesson;
  assert.equal(l.sources[0].blocked, true);
});

test("Kopien: beliebig tief verschachtelt bleibt es dieselbe Seite; zu tief zählt gar nicht als Seite", () => {
  const wrap = (u, n) => { let x = u; for (let i = 0; i < n; i++) x = `https://web.archive.org/web/2026/${x}`; return x; };
  for (const n of [1, 3, 5, 8]) assert.equal(siteOf(wrap("https://blog.ch/a", n)), "blog.ch", `Tiefe ${n}`);
  assert.equal(siteOf(wrap("https://blog.ch/a", 9)), "", "über der Obergrenze: keine eigene Seite «archive.org»");
  const lv = stepLevels([{ url: "https://blog.ch/a", supports: [1] }, { url: wrap("https://blog.ch/a", 4), supports: [1] }], [0])[0];
  assert.equal(lv.level, "unsure", "eine Seite unter zwei Adressen ist ein Beleg");
  const deep = stepLevels([{ url: "https://blog.ch/a", supports: [1] }, { url: wrap("https://blog.ch/a", 12), supports: [1] }], [0])[0];
  assert.equal(deep.level, "unsure");
  const t0 = Date.now(); siteOf(wrap("https://blog.ch/a", 40)); assert.ok(Date.now() - t0 < 200);
});

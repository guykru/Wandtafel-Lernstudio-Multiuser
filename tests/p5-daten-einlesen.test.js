// Fünfte Prüfung (6.12.2026), Teil Daten: Einlesen. L3 (Schreiben in Gruppen von 8), L1 (ein Abgleich statt einer je Lektion),
// F4 (Meldung nach einem Abbruch mittendrin).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { EN_PATTERNS, EN } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = () => new Date("2026-12-06T09:00:00Z");
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
function source(n) {
  const db = fakeDb();
  for (let i = 0; i < n; i++) { const id = `l${String(i).padStart(2, "0")}`;
    db.data.set(`lessons/${id}`, { ...sampleLesson(), id, title: `Lektion ${i}`, topic: `T${i}` });
    db.data.set(`progress/${id}`, { lessonId: id, seen: [0, 1], lastVisit: "2026-12-01T10:00:00.000Z", cards: { c_0123abcd: { box: 2, due: "2026-12-09T10:00:00.000Z" } } });
    db.data.set(`map/${id}`, { x: 40 + i * 10, y: 50 });
    db.data.set(`extras/${id}`, { lessonId: id, notes: [{ id: "n1", step: 1, stepTitle: "x", question: `Frage ${i}?`, answer: "Antwort" }] });
    if (i > 0) db.data.set(`edges/l00_${id}`, { from: "l00", to: id, term: `B${i}` });
  }
  return db;
}
const dumpOf = async (n) => JSON.parse(JSON.stringify(await createStore(source(n), { now: NOW }).exportAll()));
// Schreiben dauert einen Augenblick: so zeigt sich, wie viele gleichzeitig laufen
function slow(db) {
  const c = { max: {}, open: {}, order: [] }, doc0 = db.doc.bind(db);
  db.doc = (p) => { const d = doc0(p), kind = p.split("/")[0]; return { ...d, set: async (v) => { c.open[kind] = (c.open[kind] ?? 0) + 1; c.max[kind] = Math.max(c.max[kind] ?? 0, c.open[kind]); if (!c.order.includes(kind)) c.order.push(kind); await new Promise((r) => setTimeout(r, 1)); try { return await d.set(v); } finally { c.open[kind]--; } } }; };
  return c;
}

test("L3: das Einlesen schreibt in Gruppen von 8 gleichzeitig; Reihenfolge der Sammlungen und Ergebnis bleiben", async () => {
  const dump = await dumpOf(20);
  const plain = fakeDb(); // Vergleich: dieselbe Datei ohne Verzögerung
  await createStore(plain, { now: NOW }).importAll(structuredClone(dump));
  const db = fakeDb(), c = slow(db);
  const res = await createStore(db, { now: NOW }).importAll(structuredClone(dump));
  assert.deepEqual(res, { lessons: 20, skipped: 0, queue: 0 });
  for (const kind of ["lessons", "edges", "map", "progress", "extras"]) assert.equal(c.max[kind], 8, `${kind}: ${c.max[kind]}`);
  assert.deepEqual(c.order.filter((k) => k !== "settings"), ["lessons", "edges", "map", "progress", "extras"]);
  const strip = (m) => JSON.stringify([...m.entries()].map(([k, v]) => [k, k.startsWith("lessons/") ? { ...v, editedAt: "" } : v]).sort((a, b) => a[0].localeCompare(b[0])));
  assert.equal(strip(db.data), strip(plain.data));
  assert.equal(db.data.get("progress/l03").cards.c_0123abcd.box, 2);
  assert.equal(db.data.get("edges/l00_l07").term, "B7");
});

test("L3: doppelte Einträge in der Datei: wie bisher gilt je Lektion und Verbindung der letzte, Notizen kommen zusammen", async () => {
  const dump = await dumpOf(3);
  dump.lessons.push({ ...dump.lessons[1], title: "Zweite Fassung" });
  dump.edges.push({ from: "l00", to: "l01", term: "Später" });
  dump.extras.push({ id: "l01", notes: [{ id: "n2", step: 2, stepTitle: "y", question: "Noch eine?", answer: "Ja" }] });
  const db = fakeDb(); slow(db);
  const res = await createStore(db, { now: NOW }).importAll(dump);
  assert.equal(res.lessons, 3);
  assert.equal(db.data.get("lessons/l01").title, "Zweite Fassung");
  assert.equal(db.data.get("edges/l00_l01").term, "Später");
  assert.deepEqual(db.data.get("extras/l01").notes.map((n) => n.id).sort(), ["n1", "n2"]);
});

test("L3/F4: scheitert ein Schreiben, bricht das Einlesen ab und meldet, wie viele Lektionen schon geschrieben sind", async () => {
  const dump = await dumpOf(20);
  const db = fakeDb(), doc0 = db.doc.bind(db); let sets = 0;
  db.doc = (p) => { const d = doc0(p); return { ...d, set: async (v) => { if (p.startsWith("lessons/") && ++sets === 11) throw { code: "unavailable" }; return d.set(v); } }; };
  const told = [];
  await assert.rejects(createStore(db, { now: NOW }).importAll(dump, { onLesson: (n) => told.push(n) }), { code: "unavailable" });
  const written = [...db.data.keys()].filter((k) => k.startsWith("lessons/")).length;
  assert.equal(written, 15); // die angefangene Gruppe läuft zu Ende, danach nichts mehr
  assert.equal(told.at(-1), 15);
  assert.equal([...db.data.keys()].some((k) => /^(edges|map|progress|extras)\//.test(k)), false);
});

async function boot(db) {
  db.data.set("settings/main", { autoPlay: false, voice: "off" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: NOW, wait: noWait, shrink: async (f) => f });
  await tick(60);
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
async function feed(win, $, dump) {
  win.location.hash = "#profil"; win.dispatchEvent(new win.HashChangeEvent("hashchange"));
  await waitFor(() => $("#backup-file"));
  const input = $("#backup-file");
  Object.defineProperty(input, "files", { value: [{ size: 10, text: async () => JSON.stringify(dump) }], configurable: true });
  input.dispatchEvent(new win.Event("change"));
}
const en = (t) => { if (EN.has(t)) return EN.get(t); for (const [re, to] of EN_PATTERNS) if (re.test(t)) return t.replace(re, to); return null; };

test("L1: beim Einlesen in der App kommt der Abgleich der Lektionen einmal am Schluss, nicht je Lektion", async () => {
  const dump = await dumpOf(20);
  const db = fakeDb(), coll0 = db.collection.bind(db); let snaps = 0; const read = new Set();
  // Zugestellt ist ein Snapshot, wenn der Abgleich seine Dokumente liest (data()).
  db.collection = (name) => { const k = coll0(name); return name !== "lessons" ? k : { ...k, onSnapshot: (cb, err) => k.onSnapshot((s) => { const no = ++snaps; cb({ docs: s.docs.map((d) => ({ id: d.id, data: () => { read.add(no); return d.data(); } })) }); }, err) }; };
  const { win, $, $$ } = await boot(db);
  try {
    snaps = 0; read.clear();
    await feed(win, $, dump);
    await waitFor(() => /20 Lektionen eingelesen\./.test($("#backup-msg")?.textContent ?? ""), { timeout: 8000 });
    assert.equal(snaps, 20);
    assert.equal(read.size, 1);
    go(win, "#karte"); await waitFor(() => $$("svg.map .node").length === 20);
    // danach läuft der Abgleich wieder
    await db.doc("lessons/l00").update({ title: "Aus dem anderen Fenster" });
    await waitFor(() => $$("svg.map .node").some((n) => /Aus dem anderen Fenster/.test(n.getAttribute("aria-label"))));
  } finally { win.close(); }
});
const go = (win, hash) => { win.location.hash = hash; win.dispatchEvent(new win.HashChangeEvent("hashchange")); };

test("F4: bricht das Einlesen mittendrin ab, sagt die Meldung, wie viele Lektionen schon ersetzt sind und was zu tun ist (auch englisch); der Abgleich läuft wieder", async () => {
  const dump = await dumpOf(20);
  const db = fakeDb(), doc0 = db.doc.bind(db); let sets = 0, fail = true;
  db.doc = (p) => { const d = doc0(p); return { ...d, set: async (v) => { if (fail && p.startsWith("lessons/") && ++sets === 11) throw { code: "unavailable" }; return d.set(v); } }; };
  const { win, $, $$ } = await boot(db);
  try {
    await feed(win, $, dump);
    await waitFor(() => /ersetzt/.test($("#backup-msg")?.textContent ?? ""), { timeout: 8000 });
    const parts = [...$("#backup-msg").querySelectorAll("span")].map((s) => s.textContent);
    assert.deepEqual(parts.slice(-2), ["15 von 20 Lektionen sind schon ersetzt, der Rest fehlt noch.", "Lies die Datei nochmals ein, damit alles vollständig ist."]);
    assert.ok(parts.length === 3 && parts[0].length > 5, parts.join("|")); // davor der Grund
    assert.equal(en(parts[1]), "15 of 20 lessons have already been replaced, the rest is still missing.");
    assert.equal(en(parts[2]), "Restore the file again so that everything is complete.");
    assert.equal(en("1 von 20 Lektionen ist schon ersetzt, der Rest fehlt noch."), "1 of 20 lessons has already been replaced, the rest is still missing.");
    assert.doesNotMatch(parts.join(" "), /ß/);
    // Der Abgleich ist nicht angehalten geblieben: die Karte zeigt die schon geschriebenen und spätere Änderungen
    fail = false; go(win, "#karte"); await waitFor(() => $$("svg.map .node").length === 15);
    await db.doc("lessons/neu").set({ ...sampleLesson(), id: "neu", title: "Neu" });
    await waitFor(() => $$("svg.map .node").length === 16);
  } finally { win.close(); }
});

test("F4: scheitert das Einlesen, bevor eine Lektion geschrieben ist, bleibt die bisherige Meldung", async () => {
  const dump = await dumpOf(3);
  const db = fakeDb(), doc0 = db.doc.bind(db);
  db.doc = (p) => { const d = doc0(p); return { ...d, set: async (v) => { if (p.startsWith("lessons/")) throw { code: "unavailable" }; return d.set(v); } }; };
  const { win, $ } = await boot(db);
  try {
    await feed(win, $, dump);
    await waitFor(() => { const t = $("#backup-msg")?.textContent ?? ""; return t && !/wird eingelesen/.test(t); }, { timeout: 8000 });
    assert.doesNotMatch($("#backup-msg").textContent, /ersetzt/);
  } finally { win.close(); }
});

test("Einlesen: der aufbewahrte Wortlaut vor dem Übersetzen (original) bleibt erhalten, Unbrauchbares fällt weg", async () => {
  const dump = await dumpOf(3);
  dump.lessons[0].original = { language: "de", texts: ["Eins", "Zwei"] };
  dump.lessons[1].original = { language: "xx", texts: ["Eins"] };
  dump.lessons[2].original = { language: "en", texts: ["Eins", 7] };
  const db = fakeDb();
  await createStore(db, { now: NOW }).importAll(dump);
  assert.deepEqual(db.data.get("lessons/l00").original, { language: "de", texts: ["Eins", "Zwei"] });
  assert.equal(db.data.get("lessons/l01").original, undefined);
  assert.equal(db.data.get("lessons/l02").original, undefined);
});

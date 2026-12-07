// Vertiefte Prüfung vom 5.12.2026 (Nachmittag): je Befund ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp as rawApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-05T10:00:00Z");
async function boot({ lessons = { l1: { ...sampleLesson(), id: "l1" } }, settings = {}, db = fakeDb(), caps = {}, hash = "", now = () => NOW } = {}) {
  for (const [id, l] of Object.entries(lessons)) db.data.set(`lessons/${id}`, l);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null }, document: win.document, now, wait: noWait, shrink: async (f) => f });
  const doc = win.document, $ = (s) => doc.querySelector(s);
  return { win, doc, db, $ };
}

// ---------- H1: Minuten-Zeitgeber von «Jetzt abarbeiten» ----------
test("H1: nach 10 Minuten «in Arbeit» läuft genau ein Minuten-Zeitgeber des Abarbeitens", async (t) => {
  const pending = []; const orig = globalThis.setTimeout;
  globalThis.setTimeout = function (fn, ms, ...a) { if (fn?.name === "drainPoll") { const h = { fn, unref() {} }; pending.push(h); return h; } return orig(fn, ms, ...a); };
  const origClear = globalThis.clearTimeout;
  globalThis.clearTimeout = function (h) { const i = pending.indexOf(h); if (i >= 0) { pending.splice(i, 1); return; } return origClear(h); };
  t.after(() => { globalThis.setTimeout = orig; globalThis.clearTimeout = origClear; });
  let clock = NOW.getTime();
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "open", createdAt: "2026-12-05T09:00:00.000Z" });
  const mcp = { callTool: async () => ({ payload: {} }) };
  const { $ } = await boot({ db, settings: { queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss" }, caps: { mcp }, now: () => new Date(clock) });
  await waitFor(() => $('[data-act="run-queue"]') && !$('[data-act="run-queue"]').hidden);
  $('[data-act="run-queue"]').click();
  await waitFor(() => /Arbeitet ab/.test($("#queue-msg").textContent));
  await db.doc("queue/q1").set({ ...db.data.get("queue/q1"), status: "working", startedAt: new Date(clock).toISOString() });
  await waitFor(() => pending.length >= 1);
  for (let m = 0; m < 10; m++) {
    clock += 60000;
    const due = pending.splice(0); for (const h of due) h.fn();
    await new Promise((r) => orig(r, 5));
  }
  assert.equal(pending.length, 1, `genau ein Zeitgeber (waren ${pending.length})`);
});

// ---------- Vollbild: Escape, Ansicht der Lektion, Protokoll ----------
import { fakeFullscreen } from "./fakes.js";
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
function fakeKeyboard(win, { deny = false } = {}) {
  const k = { locked: [], unlocks: 0 };
  Object.defineProperty(win.navigator, "keyboard", { configurable: true, value: { lock: async (keys) => { if (deny) throw new Error("NotAllowedError"); k.locked.push(keys); }, unlock: () => { k.unlocks++; } } });
  return k;
}
async function bootFs({ kb = {}, storage = null, hash = "" } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  const mem = new Map(Object.entries(storage ?? {}));
  const ss = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); }, get length() { return mem.size; }, key: (i) => [...mem.keys()][i] ?? null };
  Object.defineProperty(win, "sessionStorage", { configurable: true, value: ss });
  if (hash) win.location.hash = hash;
  const fake = fakeFullscreen(win); const keys = fakeKeyboard(win, kb);
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const doc = win.document;
  return { win, doc, fake, keys, $: (s) => doc.querySelector(s), log: () => JSON.parse(win.sessionStorage.getItem("wandtafel.jumps") ?? "[]").map((e) => e.text) };
}
const openL1 = async ($, win) => { await waitFor(() => $('svg.map [data-id="l1"]')); $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => win.location.hash === "#lektion" && $('[data-act="next"]')); await tick(10); };

test("Vollbild a: nach dem Eintritt sperrt die App Escape für den Browser (keyboard.lock), beim Verlassen gibt sie es frei", async () => {
  const { $, keys, fake } = await bootFs();
  $('.topbar [data-act="fullscreen"]').click();
  await waitFor(() => keys.locked.length === 1);
  assert.deepEqual(keys.locked[0], ["Escape"]);
  $('.topbar [data-act="fullscreen"]').click();
  await waitFor(() => fake.calls.exit === 1 && keys.unlocks >= 1);
  fake.leave(); // auch ein Ende von aussen gibt frei
  assert.ok(keys.unlocks >= 1);
});
test("Vollbild a: ist keyboard.lock nicht erlaubt (eingebetteter Rahmen), läuft das Vollbild still weiter", async () => {
  const { $, fake, doc, log } = await bootFs({ kb: { deny: true } });
  $('.topbar [data-act="fullscreen"]').click();
  await waitFor(() => doc.fullscreenElement);
  await tick();
  assert.equal(fake.calls.exit, 0);
  assert.ok(log().some((t) => /Escape-Sperre nicht möglich/.test(t)), log().join(" | "));
});
test("Vollbild b: beendet der Browser das Vollbild von aussen, bleibt die Vollbild-Ansicht der Lektion stehen und das Menü «Mehr» schliesst", async () => {
  const { $, win, doc, fake } = await bootFs();
  await openL1($, win);
  $('[data-act="focus"]').click(); await waitFor(() => doc.fullscreenElement);
  const more = $("#lesson-more"); more.open = true; more.querySelector("summary").focus();
  fake.leave(); await tick();
  assert.ok(doc.documentElement.classList.contains("focus-mode"), "die Ansicht der Lektion bleibt");
  assert.equal(more.open, false, "das Menü ist zu");
  assert.equal($('[data-act="focus"]').textContent, "Vollbild beenden");
  $('[data-act="focus"]').click(); await tick(); // beenden geht wie gewohnt
  assert.equal(doc.documentElement.classList.contains("focus-mode"), false);
});
test("Vollbild b: Schnellsuche, Anleitung und Begriffs-Dialog schliessen, wenn das Vollbild von aussen endet", async () => {
  const { $, win, doc, fake } = await bootFs();
  await openL1($, win);
  $('.topbar [data-act="fullscreen"]').click(); await waitFor(() => doc.fullscreenElement);
  doc.dispatchEvent(new win.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  await waitFor(() => $("#quick-open") && !$("#quick-open").hidden);
  fake.leave(); await tick();
  assert.ok(!$("#quick-open") || $("#quick-open").hidden, "Schnellsuche zu");
  $('.topbar [data-act="fullscreen"]').click(); await waitFor(() => doc.fullscreenElement);
  $('[data-act="intro"]').click(); await waitFor(() => $("#intro"));
  fake.leave(); await tick();
  assert.equal($("#intro"), null, "Anleitung zu");
});
test("Vollbild c: das Protokoll nennt den Auslöser (Taste kurz davor oder ohne Taste in der Seite)", async () => {
  const { $, win, doc, fake, log } = await bootFs();
  $('.topbar [data-act="fullscreen"]').click(); await waitFor(() => doc.fullscreenElement);
  fake.leave(); await tick();
  assert.ok(log().some((t) => /von aussen beendet.*ohne Taste in der Seite/.test(t)), log().join(" | "));
  $('.topbar [data-act="fullscreen"]').click(); await waitFor(() => doc.fullscreenElement);
  doc.body.dispatchEvent(new win.KeyboardEvent("keydown", { key: "F11", bubbles: true })); // ein Escape, das die Seite sieht, beendet das Vollbild jetzt selbst (Entscheid Guy, 5.12. Abend)
  fake.leave(); await tick();
  assert.ok(log().some((t) => /von aussen beendet.*Taste F11/.test(t)), log().join(" | "));
});
test("Vollbild c: ein Neuladen im Vollbild steht im Protokoll", async () => {
  const a = await bootFs();
  a.$('.topbar [data-act="fullscreen"]').click(); await waitFor(() => a.doc.fullscreenElement);
  a.win.dispatchEvent(new a.win.Event("pagehide"));
  const kept = {}; for (let i = 0; i < a.win.sessionStorage.length; i++) { const k = a.win.sessionStorage.key(i); kept[k] = a.win.sessionStorage.getItem(k); }
  const b = await bootFs({ storage: kept });
  assert.ok(b.log().some((t) => /Browser-Vollbild durch Neuladen beendet/.test(t)), b.log().join(" | "));
  const c = await bootFs({ storage: Object.fromEntries(Object.entries(kept).filter(([k]) => !/fullscreen/i.test(k))) });
  assert.ok(!c.log().some((t) => /durch Neuladen beendet/.test(t)));
});
test("Vollbild d: die Bedienung sagt, dass Escape im Browser immer das Vollbild beendet", () => {
  const s = readFileSync(new URL("../docs/Stand-und-Bedienung.md", import.meta.url), "utf8");
  assert.match(s, /Escape beendet im Browser immer das Vollbild/);
});

// ---------- Mittel 1: Task-ID bei «Automatisch» geleert ----------
import { EN } from "../src/i18n-en.js";
test("Mittel 1: wird die Task-ID bei «Automatisch» geleert, nennt ein Hinweis den alten Task, der weiterläuft", async () => {
  const db = fakeDb();
  const { $, win } = await boot({ db, settings: { queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss", taskAuto: true }, caps: { mcp: { callTool: async () => ({ payload: {} }) } }, hash: "#profil" });
  await waitFor(() => $("#set-queue-task"));
  $("#set-queue-task").value = "";
  $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => db.data.get("settings/main").queueTask === "");
  const note = $("#set-queue-task-old");
  await waitFor(() => note && !note.hidden);
  assert.match(note.textContent, /Task-ID geleert/);
  assert.match(note.textContent, /trig_01SsHqvTyHF6WwJgvdBoimss/);
  assert.ok(EN.has("Task-ID geleert: Der Zeitplan steht jetzt auf «Nur von Hand». Der bisherige Task läuft weiter alle 3 Stunden und braucht Kontingent:"));
});

// ---------- Mittel 2: Lektion vom Task aus Website/PDF bringt Prüf-Abzeichen mit ----------
import { createStore } from "../src/store.js";
test("Mittel 2: beim Wegräumen eines Website- oder PDF-Auftrags verliert die Lektion selbst gesetzte Prüf-Abzeichen", async () => {
  for (const type of ["url", "pdf"]) {
    const db = fakeDb(), s = createStore(db);
    const forged = { ...sampleLesson(), id: "q7", status: "researched", checkedAt: "2026-12-01", verifiedAt: "2026-12-01", confirmedAt: "2026-12-01",
      outdated: [{ step: 1, find: "Benutzer", now: "Kunde", note: "x", url: "https://learn.microsoft.com/x" }],
      sources: [{ title: "A", url: "https://learn.microsoft.com/a", supports: [1, 2, 3, 4, 5] }] };
    db.data.set("lessons/q7", forged);
    db.data.set("queue/q7", { id: "q7", type, topic: "T", url: "https://learn.microsoft.com/a", status: "done", createdAt: "2026-12-05T09:00:00Z" });
    await s.pruneQueue();
    const l = db.data.get("lessons/q7");
    assert.equal(l.status, "quick", type);
    for (const k of ["checkedAt", "verifiedAt", "confirmedAt"]) assert.ok(!l[k], `${type}: ${k}`);
    assert.deepEqual(l.outdated ?? [], [], type);
    assert.equal(l.sources[0].supports, undefined, type);
    assert.equal(l.sources[0].url, "https://learn.microsoft.com/a", "die Quelle selbst bleibt");
    assert.equal(l.sourceType, { url: "website", pdf: "document" }[type]);
  }
});

// ---------- Mittel 3: Belege verrutschen bei jeder Prüfung mit kaputtem Schritt ----------
test("Mittel 3: enthält die gespeicherte Lektion einen kaputten Schritt, bleiben die Belege bei wiederholten Prüfungen stehen", async () => {
  const T = new Date("2026-12-05T11:00:00Z"), db = fakeDb(), s = createStore(db, { now: () => T });
  const l = { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-11-01" };
  l.steps = [l.steps[0], null, l.steps[1], l.steps[2], l.steps[3], l.steps[4]];
  l.sources = [{ title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", supports: [4] }];
  db.data.set("lessons/l1", l);
  for (let i = 0; i < 3; i++) {
    db.data.set(`queue/q${i}`, { id: `q${i}`, type: "check", lessonId: "l1", status: "done",
      result: { checkedAt: "2026-12-05", issues: [], requirements: [], pitfalls: [], sources: [{ title: "N", url: `https://learn.microsoft.com/n${i}`, kind: "vendor" }] } });
    await s.applyChecks();
    const src = db.data.get("lessons/l1").sources.find((x) => x.url === "https://learn.microsoft.com/avd");
    assert.deepEqual(src.supports, [4], `Prüfung ${i + 1}: der Beleg zeigt weiter auf den gespeicherten Schritt 4`);
  }
});

// ---------- Mittel 4: weitere Umgehungen der Sperrliste ----------
import { isProof, blockedSource } from "../src/schema.js";
test("Mittel 4: Archive, Übersetzer, Lesedienste, Proxys, Spiegel und Vollbreite-Zeichen zählen nicht als Beleg", () => {
  for (const u of [
    "https://wayback.archive.org/web/2024/https://en.wikipedia.org/wiki/X",
    "https://wayback.archive.org/web/2024/en.wikipedia.org/wiki/X",
    "https://archive.md/2024.01.01/https://en.wikipedia.org/wiki/X",
    "https://archive.today/newest/en.wikipedia.org/wiki/X",
    "https://translate.yandex.com/translate?url=https://en.wikipedia.org/wiki/X&lang=en-de",
    "https://translate.yandex.ru/translate?url=en.wikipedia.org/wiki/X",
    "https://r.jina.ai/en.wikipedia.org:443/wiki/X",
    "https://www.12ft.io/en.wikipedia.org/wiki/X",
    "https://r.jina.ai/en.ｗｉｋｉｐｅｄｉａ.org/wiki/X",
    "https://www.google.com/url?q=en.wikipedia.org/wiki/X",
    "https://en.wikipedia.org.ezproxy.uni.edu/wiki/X",
    "https://reddit.com.translate.goog/r/x",
    "https://www.wikizero.com/en/X", "https://wikimili.com/en/X", "https://dewiki.de/Lexikon/X", "https://wiki2.org/en/X", "https://wikiless.org/wiki/X",
    "https://redlib.example.net/r/x", "https://teddit.net/r/x", "https://libreddit.example.org/r/x",
  ]) assert.equal(isProof({ url: u }), false, u);
});
test("Mittel 4: localhost und IP-Adressen zählen nicht als Beleg; gewöhnliche Herstellerseiten weiter schon", () => {
  for (const u of ["https://localhost/x", "https://127.0.0.1/x", "https://10.0.0.5/docs", "https://[::1]/x", "https://intranet/x", "https://docs.corp/x"]) assert.equal(isProof({ url: u }), false, u);
  for (const u of ["https://learn.microsoft.com/en-us/azure/virtual-desktop/overview", "https://docs.citrix.com/en-us/citrix-daas/install.html?ref=search",
    "https://www.vmware.com/products/horizon.html", "https://techcommunity.microsoft.com/blog/x/y/123", "https://docs.aws.amazon.com/redshift/latest/dg/c_redshift-and-postgres-sql.html",
    "https://cloud.google.com/architecture/framework", "https://www.redhat.com/en/topics/containers"]) assert.equal(isProof({ url: u }), true, u);
});

// ---------- Mittel 5: Frist der eingebauten Stimme läuft in der Pause weiter ----------
import { createVoice } from "../src/voice.js";
import { fakeSynth, FakeUtterance, fakeTimer, fakeTts } from "./fakes.js";
test("Mittel 5: die Frist eines Satzes hält in der Pause an und läuft danach mit dem Rest weiter", async () => {
  const synth = fakeSynth(); synth.auto = false; const timer = fakeTimer(); let cancels = 0;
  const oc = synth.cancel?.bind(synth); synth.cancel = () => { cancels++; oc?.(); };
  const v = createVoice({ Utterance: FakeUtterance, synth, mode: "system", wait: noWait, timer });
  v.speak([{ text: "Kurz.", language: "de" }, { text: "Zwei.", language: "de" }], { onLine() {} });
  await waitFor(() => synth.spoken.length === 1); // Frist 8000 ms
  timer.advance(2000); v.pause();
  timer.advance(11000); // Pause 11 s
  v.resume(); await Promise.resolve();
  timer.advance(3000); await new Promise((r) => setTimeout(r, 5));
  assert.equal(cancels, 0, "3 s nach der Pause ist die Frist (noch 6 s) nicht um");
  assert.equal(synth.spoken.length, 1);
  timer.advance(3500); await waitFor(() => synth.spoken.length === 2);
  assert.equal(cancels, 1, "nach dem Rest der Frist geht es weiter");
});

// ---------- Mittel 6: «Überspringen», während eine Bewertung speichert ----------
test("Mittel 6: «Überspringen» während des Speicherns einer Bewertung überspringt keine Karte ungesehen", async () => {
  const { showRound } = await import("../src/round.js");
  const win = makeDom('<!DOCTYPE html><body><div id="v"></div></body>'); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v != null) n.setAttribute(k, v); } n.append(...kids.filter((x) => x != null && x !== "")); return n; };
  let release; const card = (k) => ({ kind: "card", lessonId: "l1", title: "L", key: "c_0000000" + k, card: { front: { text: "F" + k }, back: { text: "B" + k } } });
  showRound({ h, view: doc.getElementById("v"), store: { rateCard: () => new Promise((r) => { release = r; }) }, now: () => new Date(0), doc }, [card(1), card(2), card(3)], { onExit() {} });
  const $ = (s) => doc.querySelector(s);
  $('[data-act="round-start"]').click(); $('[data-act="round-flip"]').click(); $('[data-act="round-known"]').click();
  $('[data-act="round-skip"]').click(); // noch während des Speicherns
  release(); await new Promise((r) => setImmediate(r));
  assert.match($("#round .meta").textContent, /Karte 2 von 3/, "Karte 2 ist zu sehen, nicht übersprungen");
  assert.match($("#round .round-big").textContent, /F2/);
});

// ---------- Mittel 7: Erzeugen läuft, Ansicht gewechselt ----------
test("Mittel 7: wer während des Erzeugens weggeht, sieht beim Zurückkehren Thema und Stand, und eine Fehlermeldung geht nicht verloren", async () => {
  let fail; const sample = async () => new Promise((_, rej) => { fail = () => rej({ code: "rate_limit", message: "Das Limit ist erreicht." }); });
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#new-topic"));
  $("#new-topic").value = "Scaling Plan";
  $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => fail);
  win.location.hash = "#profil"; await waitFor(() => $("#settings-form"));
  win.location.hash = "#karte"; await waitFor(() => $("#new-topic"));
  assert.equal($("#new-topic").value, "Scaling Plan", "das Thema steht wieder im Feld");
  assert.notEqual($("#new-msg").textContent, "", "der Stand ist zu sehen");
  win.location.hash = "#profil"; await waitFor(() => $("#settings-form"));
  fail(); await tick(20);
  win.location.hash = "#karte"; await waitFor(() => $("#new-topic"));
  await waitFor(() => /Limit|Kontingent|später/i.test($("#new-msg").textContent), { timeout: 1000 }).catch(() => {});
  assert.ok($("#new-msg").textContent && !/Tafel wird vorbereitet|entsteht/.test($("#new-msg").textContent), `Fehlermeldung sichtbar: «${$("#new-msg").textContent}»`);
});

// ---------- Mittel 8: Unterlektion vorbereiten und Ansicht neu aufgebaut ----------
test("Mittel 8: «Begriff vertiefen» überlebt einen Neuaufbau der Lektion: kein zweiter Aufruf, Stand und Fehler bleiben sichtbar", async () => {
  let calls = 0, fail; const sample = async () => { calls++; return new Promise((_, rej) => { fail = () => rej({ code: "rate_limit", message: "Das Limit ist erreicht." }); }); };
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s), chip = () => [...win.document.querySelectorAll("button.chip")].find((b) => b.textContent === "Scaling Plan");
  await openL1($, win);
  chip().click(); await waitFor(() => calls === 1);
  win.location.hash = "#karte"; await waitFor(() => $("#new-topic"));
  await openL1($, win);
  assert.match($("#lesson-msg").textContent, /Scaling Plan.*vorbereitet/, "der Stand ist wieder zu sehen");
  chip().click(); await tick(20);
  assert.equal(calls, 1, "keine zweite Erzeugung");
  fail(); await waitFor(() => !/vorbereitet/.test($("#lesson-msg").textContent));
  assert.ok($("#lesson-msg").textContent.length > 0, "die Fehlermeldung steht in der Lektion");
});

// ---------- Mittel 9: offene Lektion wird von aussen neu aufgebaut ----------
test("Mittel 9: baut eine Änderung von aussen die offene Lektion neu auf, bleibt der Fokus beim selben Knopf", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await openL1($, win);
  const old = $('[data-act="next"]'); old.focus();
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", title: "Azure Virtual Desktop (neu)", status: "researched", sources: [{ title: "A", url: "https://learn.microsoft.com/a" }] });
  await waitFor(() => !old.isConnected);
  await tick(20);
  const a = win.document.activeElement;
  assert.ok(a && a !== win.document.body && a.isConnected, "der Fokus fällt nicht auf die Seite");
  assert.equal(a.getAttribute("data-act"), "next", "derselbe Knopf in der neuen Ansicht");
});

// ---------- Mittel 10: gezielter Auftrag hinter einem hängenden Lauf ----------
import { joinMessage } from "../src/queue-drain.js";
import { EN_PATTERNS } from "../src/i18n-en.js";
test("Mittel 10: hängt der laufende Auftrag schon lange, sagt die Meldung, wie lange der gezielte Auftrag höchstens wartet", () => {
  const t = Date.parse("2026-12-05T10:00:00Z");
  assert.equal(joinMessage([], t), "Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon.");
  assert.equal(joinMessage([{ startedAt: new Date(t - 5 * 60000).toISOString() }], t), "Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon.");
  const m = joinMessage([{ startedAt: new Date(t - 20 * 60000).toISOString() }], t);
  assert.equal(m, "Kommt an die Reihe, sobald der laufende Auftrag fertig ist. Er läuft schon seit 20 Minuten; hängt er, geht es spätestens in 26 Minuten weiter.");
  assert.ok(EN_PATTERNS.some(([re]) => new RegExp(re).test(m)), "übersetzt");
});

// ---------- Mittel 11: «Alle erneuern» während «Jetzt abarbeiten» ----------
import { createDrain } from "../src/queue-drain.js";
test("Mittel 11: kommen während des Abarbeitens viele Aufträge dazu (Alle erneuern), wächst die Grenze mit", async () => {
  let t = 0; const timers = []; const fires = [];
  const items = [{ id: "a0", st: "open" }];
  const ids = (st) => items.filter((x) => x.st === st).map((x) => x.id);
  const counts = () => ({ open: ids("open").length, working: ids("working").length, error: 0, openIds: ids("open"), workingIds: ids("working") });
  const d = createDrain({ fire: async () => { fires.push(t); const x = items.find((i) => i.st === "open"); if (x) x.st = "working"; return "started"; }, counts, now: () => t, later: (fn, ms) => timers.push({ at: t + ms, fn }), onState: () => {} });
  const advance = async (ms) => { const end = t + ms; for (;;) { timers.sort((a, b) => a.at - b.at); const x = timers[0]; if (!x || x.at > end) break; timers.shift(); t = x.at; await x.fn(); } t = end; };
  await d.start(); // Grenze: 1 offen + 3
  for (let i = 1; i <= 8; i++) items.push({ id: "b" + i, st: "open" });
  await d.start(); // «Alle erneuern» startet das Abarbeiten, das schon läuft
  for (let k = 0; k < 20 && d.active(); k++) {
    await advance(60000); const w = items.find((x) => x.st === "working"); if (w) w.st = "done"; await d.update(); await advance(30000); await d.update();
  }
  assert.equal(items.filter((x) => x.st !== "done").length, 0, `alle erledigt (Starts: ${fires.length})`);
});

// ---------- Mittel 12: Blättern ruft je Schritt die natürliche Stimme auf ----------
test("Mittel 12: schnelles Blättern (gehaltene Pfeiltaste) startet die natürliche Stimme nur für den Schritt, bei dem man stehen bleibt", async () => {
  const tts = fakeTts(); const waits = [];
  const v = createVoice({ tts, mode: "claude", wait: (ms) => { waits.push(ms); return new Promise((r) => setTimeout(r, ms >= 200 ? 30 : 0)); } });
  for (let i = 0; i < 10; i++) { v.speak([{ text: `Schritt ${i}.`, language: "de" }], { onLine() {} }); await tick(10); } // Tastenwiederholung
  await waitFor(() => tts.calls.length >= 1);
  await tick(80);
  assert.equal(tts.calls.length, 2, "der erste Schritt sofort, danach nur der, bei dem man stehen bleibt (statt zehn)");
  assert.match(JSON.stringify(tts.calls[1]), /Schritt 9/);
  assert.ok(waits.some((ms) => ms >= 200 && ms <= 400), "kurze Verzögerung vor dem Start");
});
test("Mittel 12: wird während der Verzögerung angehalten, beginnt die natürliche Stimme erst mit «Wiedergabe»", async () => {
  const tts = fakeTts();
  const v = createVoice({ tts, mode: "claude", wait: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 20))) });
  v.speak([{ text: "Null.", language: "de" }], { onLine() {} }); await tick(5);
  v.speak([{ text: "Eins.", language: "de" }], { onLine() {} }); // gleich danach: mit Verzögerung
  v.pause(); await tick(60);
  assert.equal(tts.calls.length, 1, "nur der erste Satz");
  v.resume(); await waitFor(() => tts.calls.length === 2);
});

// ---------- Nachprüfung (unabhängiger Prüfer) ----------
test("Prüfer 1: Website/PDF wird schon in der Sitzung aufgeräumt; eine spätere echte Prüfung übersteht den nächsten Start", async () => {
  const T = new Date("2026-12-05T11:00:00Z"), db = fakeDb(), s = createStore(db, { now: () => T });
  db.data.set("lessons/p1", { ...sampleLesson(), id: "p1", sourceType: "claude", status: "quick", verifiedAt: "2026-12-01", outdated: [{ step: 1, find: "Benutzer", now: "x", note: "x", url: "https://learn.microsoft.com/x" }] });
  db.data.set("queue/p1", { id: "p1", type: "pdf", topic: "Handbuch", status: "done", createdAt: "2026-12-05T09:00:00Z" });
  await s.tidyTaskLessons([db.data.get("queue/p1")]);
  let l = db.data.get("lessons/p1");
  assert.equal(l.sourceType, "document"); assert.ok(!l.verifiedAt); assert.deepEqual(l.outdated, []);
  assert.equal(db.data.get("queue/p1").tidied, true);
  // echte Prüfung in derselben Sitzung
  db.data.set("queue/v1", { id: "v1", type: "verify", lessonId: "p1", terms: ["Azure Virtual Desktop"], status: "done",
    result: { checkedAt: "2026-12-05", outdated: [], issues: [], requirements: [], pitfalls: [], sources: [{ title: "AVD", url: "https://learn.microsoft.com/avd", kind: "vendor", supports: [1, 2] }] } });
  await s.applyChecks();
  assert.equal(db.data.get("lessons/p1").verifiedAt, "2026-12-05");
  await s.pruneQueue(); // nächster Start
  l = db.data.get("lessons/p1");
  assert.equal(l.verifiedAt, "2026-12-05", "das Abzeichen der echten Prüfung bleibt");
  assert.deepEqual(l.sources.find((x) => x.url === "https://learn.microsoft.com/avd").supports, [1, 2]);
  assert.equal(db.data.get("queue/p1"), undefined, "der Auftrag ist weggeräumt");
});
test("Prüfer 1: die App räumt einen erledigten Website-Auftrag auf, sobald er in der Warteschlange erscheint", async () => {
  const db = fakeDb();
  const { $ } = await boot({ db });
  await waitFor(() => $("#new-topic"));
  db.data.set("lessons/w1", { ...sampleLesson(), id: "w1", status: "researched", checkedAt: "2026-12-01" });
  await db.doc("queue/w1").set({ id: "w1", type: "url", topic: "W", url: "https://learn.microsoft.com/w", status: "done", createdAt: "2026-12-05T09:00:00Z" });
  await waitFor(() => db.data.get("queue/w1")?.tidied === true);
  const l = db.data.get("lessons/w1");
  assert.equal(l.status, "quick"); assert.ok(!l.checkedAt); assert.equal(l.sourceType, "website");
});
test("Prüfer 2: gelingt das Erzeugen nach einem Ansichtswechsel, bleiben Thema und «wird vorbereitet» nicht stehen", async () => {
  let ok; const sample = async () => new Promise((r) => { ok = () => r({ text: JSON.stringify(sampleLesson()) }); });
  const db = fakeDb(); db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#new-topic"));
  $("#new-topic").value = "Scaling Plan";
  $("#new-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => ok);
  win.location.hash = "#profil"; await waitFor(() => $("#settings-form"));
  win.location.hash = "#karte"; await waitFor(() => $("#new-topic"));
  assert.equal($("#new-topic").value, "Scaling Plan");
  ok(); await waitFor(() => db.data.get("lessons") || [...db.data.keys()].some((k) => k.startsWith("lessons/"))); await tick(50);
  assert.equal(win.location.hash, "#karte", "bleibt auf der Wandtafel");
  assert.equal($("#new-topic").value, "", "Thema weg");
  assert.ok(!/vorbereitet/.test($("#new-msg").textContent), `Meldung weg: «${$("#new-msg").textContent}»`);
});
test("Prüfer 3: gelingt «Begriff vertiefen» nach einem Neuaufbau der Lektion, öffnet sich die Unterlektion", async () => {
  let ok; const sub = { ...sampleLesson(), title: "Scaling Plan" };
  const sample = async () => new Promise((r) => { ok = () => r({ text: JSON.stringify(sub) }); });
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s), chip = () => [...win.document.querySelectorAll("button.chip")].find((b) => b.textContent === "Scaling Plan");
  await openL1($, win);
  chip().click(); await waitFor(() => ok);
  win.location.hash = "#karte"; await waitFor(() => $("#new-topic"));
  await openL1($, win);
  ok();
  await waitFor(() => /Scaling Plan/.test($(".frame h2, .frame .head")?.textContent ?? ""), { timeout: 2000 }).catch(() => {});
  assert.ok(!/wird vorbereitet/.test($("#lesson-msg")?.textContent ?? ""), "keine hängende Meldung");
  assert.match($(".frame")?.textContent ?? "", /Scaling Plan/);
  assert.notEqual(win.document.querySelector(".frame h2")?.textContent, "Azure Virtual Desktop", "die Unterlektion ist offen");
});
test("Prüfer 4: EZproxy in der Bindestrich-Form zählt nicht als Beleg", () => {
  for (const u of ["https://en-wikipedia-org.ezproxy.uni.edu/wiki/X", "https://en.wikipedia-org.ezproxy.uni.edu/wiki/X", "https://www-reddit-com.proxy.lib.example.edu/r/x"]) assert.equal(isProof({ url: u }), false, u);
  assert.equal(isProof({ url: "https://learn-microsoft-com.ezproxy.uni.edu/x" }), true);
});

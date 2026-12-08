// Vollbild-Hinweis (5.12.2026, Entscheid Guy): endet das Browser-Vollbild während der natürlichen Stimme ohne Taste, einmal je Sitzung F11 / Ctrl+Cmd+F nennen.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as rawApp } from "../src/app.js";
import { FS_HINT } from "../src/fullscreen.js";
import { EN } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait, fakeFullscreen, fakeTts } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function bootFs({ voice = "claude", ss = new Map() } = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice, autoPlay: false, autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  Object.defineProperty(win, "sessionStorage", { configurable: true, value: { getItem: (k) => (ss.has(k) ? ss.get(k) : null), setItem: (k, v) => { ss.set(k, String(v)); }, removeItem: (k) => { ss.delete(k); }, get length() { return ss.size; }, key: (i) => [...ss.keys()][i] ?? null } });
  const fake = fakeFullscreen(win); const tts = fakeTts();
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample: fakeSample([]), tts })[n] ?? null }, document: win.document, now: () => new Date("2026-12-05T10:00:00Z"), wait: noWait });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="next"]'));
  return { win, $, fake, doc: win.document, ss, tts };
}

test("Hinweis: endet das Vollbild der Lektion ohne Taste, während die natürliche Stimme spricht, nennt die App beide Tasten – einmal je Sitzung", async () => {
  const a = await bootFs();
  a.$('[data-act="play"]').click(); await waitFor(() => a.tts.calls.length >= 1); // die natürliche Stimme spricht (Aufruf eben)
  a.$('[data-act="focus"]').click(); await waitFor(() => a.doc.fullscreenElement);
  a.fake.leave(); await tick();
  const box = a.$("#fs-hint");
  assert.ok(box, "Hinweis da");
  assert.match(box.textContent, /Windows: F11/); assert.match(box.textContent, /macOS: Ctrl\+Cmd\+F/);
  assert.ok(a.doc.documentElement.classList.contains("focus-mode"), "die Ansicht bleibt");
  const ok = a.$('[data-act="fs-hint-ok"]'); ok.focus(); ok.click();
  assert.equal(a.$("#fs-hint"), null);
  assert.ok(a.doc.activeElement && a.doc.activeElement !== a.doc.body, "Fokus bleibt in der Lektion");
  a.$('[data-act="focus"]').click(); await tick(); a.$('[data-act="focus"]').click(); await waitFor(() => a.doc.fullscreenElement);
  a.fake.leave(); await tick();
  assert.equal(a.$("#fs-hint"), null, "nur einmal je Sitzung");
});
test("Hinweis: nicht ohne Natürliche Stimme, nicht nach Escape und nicht ohne Vollbild-Ansicht der Lektion", async () => {
  const b = await bootFs({ voice: "off" }); // ohne Natürliche Stimme (die Test-DOM hat keine eingebaute)
  b.$('[data-act="focus"]').click(); await waitFor(() => b.doc.fullscreenElement);
  b.fake.leave(); await tick();
  assert.equal(b.$("#fs-hint"), null, "ohne Natürliche Stimme");
  const c = await bootFs();
  c.$('[data-act="focus"]').click(); await waitFor(() => c.doc.fullscreenElement);
  c.doc.body.dispatchEvent(new c.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  c.fake.leave(); await tick();
  assert.equal(c.$("#fs-hint"), null, "Escape");
  const d = await bootFs();
  d.$('.topbar [data-act="fullscreen"]').click(); await waitFor(() => d.doc.fullscreenElement);
  d.fake.leave(); await tick();
  assert.equal(d.$("#fs-hint"), null, "nur Kopf-Vollbild");
});
test("Hinweis: englisch übersetzt", () => {
  assert.ok(EN.has(FS_HINT)); assert.ok(EN.has("Verstanden"));
});
// Prüfung 5.12.2026 Abend, M1: Natürliche Stimme gewählt, aber sie spricht nicht (pausiert, der letzte Aufruf liegt über 2 s zurück):
// kein Hinweis, und der Merker «einmal je Sitzung» bleibt für den echten Fall.
test("Hinweis: nicht, wenn die gewählte Natürliche Stimme pausiert ist und länger schweigt; der echte Fall danach zeigt ihn noch", async (t) => {
  const a = await bootFs();
  const real = Date.now; let skew = 0; Date.now = () => real() + skew; t.after(() => { Date.now = real; });
  a.$('[data-act="focus"]').click(); await waitFor(() => a.doc.fullscreenElement);
  if (!a.tts.calls.length) a.$('[data-act="play"]').click();
  await waitFor(() => a.tts.calls.length >= 1);
  if (a.$('[data-act="play"]').textContent === "Pause") a.$('[data-act="play"]').click();
  await waitFor(() => a.$('[data-act="play"]').textContent === "Wiedergabe");
  skew = 5000;
  a.fake.leave(); await tick();
  assert.equal(a.$("#fs-hint"), null, "Stimme schweigt");
  assert.equal(a.ss.get("wandtafel.fsHint"), undefined, "Merker nicht verbraucht");
  skew += 1000; // die App schliesst beim ersten Beenden die Vorschlagslisten mit einem Escape: das zählt hier nicht als Taste
  const n = a.tts.calls.length; a.$('[data-act="play"]').click(); await waitFor(() => a.tts.calls.length > n);
  a.$('[data-act="focus"]').click(); await tick(); a.$('[data-act="focus"]').click(); await waitFor(() => a.doc.fullscreenElement);
  a.fake.leave(); await tick();
  assert.ok(a.$("#fs-hint"), "jetzt der echte Fall");
});
// Prüfung 5.12.2026 Abend, Klein: endet das Vollbild mit F11 oder durch die natürliche Stimme, war es kein Escape: die Schnellsuche bleibt offen.
test("ohne Escape beendet (F11, Natürliche Stimme): Schnellsuche bleibt offen", async () => {
  const a = await bootFs();
  a.$('.topbar [data-act="fullscreen"]').click(); await waitFor(() => a.doc.fullscreenElement);
  a.doc.body.dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true })); await tick();
  assert.equal(a.$("#quick-open").hidden, false);
  a.doc.body.dispatchEvent(new a.win.KeyboardEvent("keydown", { key: "F11", bubbles: true })); a.fake.leave(); await tick();
  assert.equal(a.$("#quick-open").hidden, false, "F11");
  const b = await bootFs();
  b.$('[data-act="play"]').click(); await waitFor(() => b.tts.calls.length >= 1);
  b.$('[data-act="focus"]').click(); await waitFor(() => b.doc.fullscreenElement);
  b.doc.body.dispatchEvent(new b.win.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true })); await tick();
  b.fake.leave(); await tick();
  assert.equal(b.$("#quick-open").hidden, false, "Natürliche Stimme");
});

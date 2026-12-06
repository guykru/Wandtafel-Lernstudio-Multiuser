// Siebte Prüfung: Erzeugen in Teilen mit Plan, Bild-Lektion ohne gesendete Bilder, «Vergleichen» ohne zweiten Aufruf.
import test from "node:test";
import assert from "node:assert/strict";
import { generateQuick, generateFromImages } from "../src/generate.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const base = sampleLesson();
const mkStep = (n) => ({ ...JSON.parse(JSON.stringify(base.steps[0])), title: `Schritt ${n}` });
const all = [1, 2, 3, 4, 5, 6].map(mkStep), outline = all.map((s) => s.title);
const partSample = (second) => async (prompt) => {
  if (/Liefere nur \{"terms"/.test(prompt)) return { text: JSON.stringify({ terms: base.terms, cards: base.cards, next: [], issues: [] }), truncated: false };
  if (/gibt es schon/.test(prompt)) return { text: JSON.stringify({ steps: second }), truncated: false };
  const full = JSON.stringify({ title: "T", topic: "T", cloud: false, outline, steps: all });
  return { text: full.slice(0, full.indexOf('{"title":"Schritt 4"') + 30), truncated: true }; // Schritte 1 bis 3 vollständig, dann abgeschnitten
};

test("Lektion in Teilen mit Plan: wiederholt der Folge-Teil schon geschriebene Schritte, stehen sie nicht doppelt da", async () => {
  const r = await generateQuick(partSample(all), { topic: "T", today: "2026-12-06" }); // alle sechs statt nur 4 bis 6
  assert.deepEqual(r.lesson.steps.map((s) => s.title), outline);
});

test("Lektion in Teilen mit Plan: der Folge-Teil mit genau den verlangten Schritten bleibt unverändert", async () => {
  const r = await generateQuick(partSample(all.slice(3)), { topic: "T", today: "2026-12-06" });
  assert.deepEqual(r.lesson.steps.map((s) => s.title), outline);
  assert.equal(!!r.incomplete, false);
});

test("Nachprüfung: ein wiederholter Anfang mit höchstens den vorhandenen Schritten wird nicht doppelt angehängt, auch nicht im Entwurf", async () => {
  for (const rep of [all.slice(0, 3), all.slice(0, 2), all.slice(0, 4)]) {
    const drafts = [];
    const r = await generateQuick(partSample(rep), { topic: "T", today: "2026-12-06", onDraft: (d) => drafts.push((d?.steps ?? []).map((s) => s.title)) });
    const titles = r.lesson.steps.map((s) => s.title);
    assert.deepEqual(titles, outline.slice(0, Math.max(3, rep.length)), `Folgeteil mit ${rep.length} Schritten`);
    assert.equal(r.incomplete, true, "es fehlen Schritte: die Lektion gilt als unvollständig");
    for (const d of drafts) assert.equal(new Set(d).size, d.length, "kein Entwurf zeigt einen Schritt doppelt");
  }
});

test("Bilder zurückgehalten und abgeschnittene Antwort: generateFromImages meldet «unvollständig»", async () => {
  const full = JSON.stringify({ ...sampleLesson(), outline: sampleLesson().steps.map((s) => s.title) });
  const sample = async (prompt) => (/Liefere nur \{"terms"/.test(prompt) ? { text: "{}", truncated: false } : /gibt es schon/.test(prompt) ? Promise.reject({ code: "rate_limited" }) : { text: full.slice(0, Math.floor(full.length / 2)), truncated: true });
  const q = await generateQuick(sample, { topic: "X", today: "2026-12-06" });
  assert.equal(q.incomplete, true, "Vorbedingung: die Schnellversion ist unvollständig");
  const r = await generateFromImages(sample, { topic: "X", today: "2026-12-06", images: [{ assetId: "img1", blob: {}, send: false }] });
  assert.equal(r.incomplete, true);
});

test("Vergleich: läuft der Aufruf noch, löst Verlassen, Zurückkehren und nochmals «Vergleichen» keinen zweiten Aufruf aus", async () => {
  const lesson = (id, title) => ({ ...sampleLesson(), id, title, topic: title });
  const db = fakeDb();
  db.data.set("lessons/k", lesson("k", "Kerberos")); db.data.set("lessons/af", lesson("af", "Azure Files"));
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true });
  let n = 0, release; const gate = new Promise((r) => { release = r; });
  const sample = async (prompt) => { if (!/Vergleiche «/.test(prompt)) return { text: "{}" }; n++; await gate; return { text: JSON.stringify({ left: "Kerberos", right: "Azure Files", common: ["Anmeldung"], leftOnly: ["Tickets"], rightOnly: ["Freigabe"], takeaway: "Merksatz." }) }; };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (x) => ({ db, sample })[x] ?? null }, document: win.document, now: () => new Date("2026-12-01T12:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("svg.map [data-id]"));
  const go = (hash) => { win.location.hash = hash; win.dispatchEvent(new win.HashChangeEvent("hashchange")); };
  const open = async () => { await waitFor(() => $('[data-act="compare"]')); $('[data-act="compare"]').click(); $("#compare-with").value = "af"; $('[data-act="compare-go"]').click(); };
  $('svg.map [data-id="k"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await open();
  await waitFor(() => n === 1);
  go("#karte"); await waitFor(() => !$("#compare-box")?.isConnected);
  go("#lektion");
  await open();
  await waitFor(() => /Claude vergleicht/.test($("#compare-box").textContent));
  release();
  await waitFor(() => !/Claude vergleicht/.test($("#compare-box").textContent));
  assert.equal(n, 1);
});

// Nachprüfung der elften Prüfung, N-7 und N-8: «Weg zeigen» und die KI-Aufträge in einer freigegebenen Lektion der Erwachsenen
// tragen im Modus «Kinder» die feste Alters- und Inhaltsregel der eingestellten Altersgruppe, nie das Profil der Erwachsenen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { startApp } from "../src/app.js";
import { buildRoutePrompt } from "../src/route.js";
import { AUDIENCE_PROFILE, audienceToken } from "../src/pico.js";

const RULE = /Feste Regel der App \(Zielgruppe/;
const lessons = [{ ...sampleLesson(), id: "k", title: "Raupen", audience: "kids" }, { ...sampleLesson(), id: "m", title: "Schmetterlinge", audience: "kids" }];

test("N-7: buildRoutePrompt trägt für Kinder die Regel mit der Altersgruppe; ohne Profil und für Erwachsene bleibt der Auftrag gleich", () => {
  const base = buildRoutePrompt({ lessons, from: "k", to: "m" });
  assert.doesNotMatch(base, /Zielgruppe|Feste Regel/);
  assert.equal(buildRoutePrompt({ lessons, from: "k", to: "m", profile: "" }), base);
  assert.equal(buildRoutePrompt({ lessons, from: "k", to: "m", profile: "Citrix-Admin. Besondere Interessen: Whisky" }), base, "das Profil der Erwachsenen geht nicht mit");
  for (const age of ["6-8", "9-12", "12-18"]) {
    const p = buildRoutePrompt({ lessons, from: "k", to: "m", profile: audienceToken(age) });
    assert.match(p, RULE); assert.ok(p.includes(AUDIENCE_PROFILE[age]), age); assert.match(p, /nichts Verstörendes/);
    assert.doesNotMatch(p, /Zielgruppe-Kinder:/);
    assert.equal(p.replace(/\nFeste Regel der App[^\n]*/, ""), base, "sonst unverändert");
  }
});

async function boot(settings, hash) {
  const db = fakeDb(), sample = fakeSample(Array(6).fill("{}"));
  db.data.set("settings/main", { autoPlay: false, voice: "off", profile: "Citrix-Admin", profileOn: true, interests: "Whisky", ...settings });
  for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  db.data.set("lessons/a", { ...sampleLesson(), id: "a", title: "FSLogix" });
  const dom = new JSDOM('<!DOCTYPE html><body><div id="app"></div></body>', { pretendToBeVisual: true, url: `https://app.test/${hash}` }), win = dom.window;
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-15T10:00:00"), wait: noWait, shrink: async (f) => f });
  return { db, win, sample, $: (s) => win.document.querySelector(s) };
}
const KIDS = { kidsOn: true, purpose: "kids", kidsAge: "9-12" };

test("N-7: «Weg zeigen» im Modus «Kinder» schickt die Regel der eingestellten Altersgruppe mit", async () => {
  const { $, sample } = await boot(KIDS, "#karte");
  await waitFor(() => $('[data-act="route"]') && $('svg.map [data-id="k"]'));
  $('[data-act="route"]').click();
  await waitFor(() => $('[data-act="route-show"]'));
  $("#route-from").value = "k"; $("#route-to").value = "m";
  $('[data-act="route-show"]').click();
  await waitFor(() => sample.calls.length === 1);
  const p = sample.calls[0].input;
  assert.match(p, /Lege einen Lernweg/); assert.match(p, RULE); assert.ok(p.includes(AUDIENCE_PROFILE["9-12"]));
  assert.doesNotMatch(p, /Citrix-Admin|Whisky|Zielgruppe-Kinder:/);
});

const askIn = async (settings, open) => {
  const { $, win, sample } = await boot(settings, "#kinder");
  await open({ $, win });
  await waitFor(() => win.location.hash === "#lektion" && /FSLogix/.test($("#view").textContent) && $('[data-act="ask-send"]'));
  const field = $('[data-act="ask-send"]').closest("form, .ask, div").querySelector("textarea, input[type=text], input:not([type])");
  field.value = "Warum ist das so?"; field.dispatchEvent(new win.Event("input", { bubbles: true }));
  $('[data-act="ask-send"]').click();
  await waitFor(() => sample.calls.length >= 1);
  const first = sample.calls.length;
  await waitFor(() => $('[data-act="playground"]'));
  $('[data-act="playground"]').click();
  await waitFor(() => sample.calls.length > first);
  return sample.calls.map((c) => String(c.input));
};

test("N-8: Modus «Kinder», freigegebene Lektion der Erwachsenen: «Frage» und «Regler-Spielwiese» tragen die Altersregel, kein Profil der Erwachsenen", async () => {
  const prompts = await askIn({ ...KIDS, kidsAllLessons: true }, async ({ $ }) => { await waitFor(() => $('[data-act="pico-teach"][data-id="a"]')); $('[data-act="pico-teach"][data-id="a"]').click(); });
  assert.ok(prompts.length >= 2 && prompts.some((p) => /Spielwiese|Regler/.test(p)));
  for (const p of prompts) {
    assert.match(p, RULE, p.slice(0, 80)); assert.ok(p.includes(AUDIENCE_PROFILE["9-12"]), p.slice(0, 80));
    assert.doesNotMatch(p, /Citrix-Admin|Whisky|Zielgruppe-Kinder:/, p.slice(0, 80));
  }
});

test("N-8 Gegenprobe: im Modus «Entdecken» bleibt dieselbe Lektion ohne Regel, mit dem Vorwissen in «Frage»", async () => {
  const prompts = await askIn({ purpose: "explore" }, async ({ $, win }) => { win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="a"]')); $('svg.map [data-id="a"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); });
  assert.ok(prompts.some((p) => /Spielwiese|Regler/.test(p)));
  for (const p of prompts) assert.doesNotMatch(p, RULE);
  assert.match(prompts[0], /Citrix-Admin/);
});

test("N-8: Erneuern und Recherche behalten die Zielgruppe der Lektion (zehnte Prüfung), die Hilfen in der Lektion bekommen die des Modus", () => {
  const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), app = read("app.js");
  assert.match(app, /readerProfile = \(l\) => profileOf\(state\.settings, kidsMode\(state\.settings\) \? null : l\)/);
  for (const name of ["cardsCtx", "lessonCtx"]) assert.match(app.split("\n").find((l) => l.includes(`const ${name} = {`)), /[{,] profile: readerProfile,/, name);
  assert.match(app.split("\n").find((l) => l.includes("const lessonCtx = {")), /[{,] lessonProfile: profile,/);
  for (const [f, call] of [["lesson-regen.js", "generateQuick(sample, { topic: lesson.topic"], ["research-progress.js", "const item = { type: quick ?"], ["section-research.js", 'const item = { type: "research"'], ["lesson-view.js", "generateImageStep(sample,"]]) {
    const src = read(f), at = src.indexOf(call); assert.ok(at >= 0, `${f}: ${call}`);
    assert.match(src.slice(at, src.indexOf("\n", at)), /profile: lessonProfile\(lesson\)/, f);
  }
  assert.ok(app.split("\n").length - 1 < 450);
});

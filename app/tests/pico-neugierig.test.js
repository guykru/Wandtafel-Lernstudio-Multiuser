// «Pico ist neugierig» (Guy, 24.12.2026): nach den Fragen des Tages schlägt Pico die nächsten Lektionen vor. Die Grenze der
// Wiederholungsfragen am Tag bleibt; neue Lektionen haben keine Grenze (Entscheid Guy per Karte).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { nextOffers } from "../src/pico-more.js";
import { makeLock } from "../src/kids-lock.js";
import { createTranslator } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { topicStep, weekView } from "../src/ideen4.js";
import { cardKey } from "../src/review.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait, fakeTts } from "./fakes.js";
import { sampleLesson, waitFor, startKids } from "./helpers.js";

const NOW = () => new Date("2026-12-24T21:00:00Z");
const S = sampleLesson();
const T = (topic) => ({ topic, why: `Warum ${topic}` });
const NEXT = ["Zahlen von 1 bis 20", "Farben", "Sich vorstellen", "Fragewörter", "Alphabet"].map(T);
const kid = (id, title, more = {}) => ({ ...sampleLesson(), id, title, topic: title, audience: "kids", next: NEXT, ...more });
// Schon einmal gefragt und heute fällig: diese Karte fragt Pico auch, wenn die Lektion noch nicht ganz gesehen ist (pico-seen.js)
const ASKED = { [cardKey(S.cards[0])]: { box: 1, due: "2026-12-24T08:00:00.000Z" } };
const DONE = { lessonId: "en", seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-24T20:00:00.000Z" };

// Antwortet wie die KI: Schritte und Anhang. gate: hält die Antwort an, bis der Test sie freigibt; fail: scheitert.
function ai({ fail = false } = {}) {
  let open; const gate = new Promise((r) => { open = r; });
  const fn = async (prompt) => {
    fn.prompts.push(String(prompt)); await gate;
    if (fn.fail) throw { code: "failed" };
    if (/Alle Schritte gibt es schon/.test(prompt)) return { text: JSON.stringify({ terms: S.terms, cards: S.cards, next: [] }), truncated: false };
    return { text: JSON.stringify({ title: "Von der KI", topic: "x", outline: S.steps.map((s) => s.title), steps: S.steps }), truncated: false };
  };
  return Object.assign(fn, { prompts: [], open, fail });
}
async function boot({ lessons = [kid("en", "Englisch")], progress = [DONE], settings = {}, sample = ai(), tts = null } = {}) {
  const db = fakeDb();
  for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  for (const p of progress) db.data.set(`progress/${p.lessonId}`, p);
  db.data.set("settings/main", { autoPlay: false, voice: "off", kidsOn: true, purpose: "kids", kidsAge: "9-12", kidsMoved: true, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample, ...(tts ? { tts } : {}) })[n] ?? null }, document: win.document, now: NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await startKids($);
  return { win, db, sample, tts, $, $$ };
}
const finish = async ({ $ }) => { // die eine Karte der Beispiel-Lektion beantworten
  await waitFor(() => $('[data-act="pico-explain"]'));
  $('[data-act="pico-explain"]').click(); $('[data-act="pico-yes"]').click(); $('[data-act="pico-next"]').click();
};
const labels = ($$) => $$("#pico-more [data-act]").map((b) => b.querySelector("strong")?.textContent);

test("Vorschläge: angefangene Lektion zuerst, dann höchstens 4 Folgethemen ohne schon vorhandene, abwechselnd aus den Lektionen", () => {
  const a = kid("a", "Englisch"), b = kid("b", "Planeten", { next: [T("Mond"), T("farben"), T("Englisch")] });
  const progress = { a: { seen: [0], lastVisit: "2026-12-24T10:00:00Z" }, b: { seen: [0, 1, 2, 3, 4], lastVisit: "2026-12-20T10:00:00Z" } };
  const o = nextOffers([a, b, kid("c", "Alphabet")], progress);
  assert.deepEqual(o.map((x) => [x.kind, x.title]), [["open", "Englisch"], ["new", "Zahlen von 1 bis 20"], ["new", "Mond"], ["new", "Farben"], ["new", "Sich vorstellen"]]);
  assert.equal(o[2].from.id, "b");
});
test("Vorschläge: nichts aus nicht angefangenen Lektionen und nichts aus Lektionen der Erwachsenen (auch wenn sie freigegeben sind)", () => {
  assert.deepEqual(nextOffers([kid("a", "Englisch")], {}), []);
  assert.deepEqual(nextOffers([{ ...kid("a", "Citrix"), audience: undefined }], { a: { seen: [0], lastVisit: "2026-12-24T10:00:00Z" } }), []);
});
test("nach der letzten Frage: Auswahl mit Folgethemen und eigenem Thema, die Tagesgrenze bleibt", async () => {
  const a = await boot(); assert.equal(a.$("#pico-more"), null, "während der Fragen lenkt nichts ab");
  await finish(a); await waitFor(() => a.$("#pico-more"));
  assert.match(a.$("#pico-say").textContent, /Was zeigst du mir als Nächstes\?/);
  assert.match(a.$(".pico-done").textContent, /Du darfst aufhören oder weiterlernen/);
  assert.deepEqual(labels(a.$$), ["Zahlen von 1 bis 20", "Farben", "Sich vorstellen", "Fragewörter", "Etwas ganz anderes"]);
  assert.equal(a.$('[data-act="pico-explain"]'), null, "keine weitere Wiederholungsfrage");
  assert.equal(a.sample.prompts.length, 0, "ohne Tippen kein KI-Aufruf");
});
test("Thema antippen: Kinder-Lektion mit Altersregel und Bezug entsteht, wird verbunden und öffnet sich", async () => {
  const a = await boot(); await finish(a); await waitFor(() => a.$("#pico-more"));
  const b = a.$('[data-act="pico-new"]'); b.click(); b.click();
  await waitFor(() => a.$("#pico-making")); assert.match(a.$("#pico-say").textContent, /Zahlen von 1 bis 20/);
  assert.equal(a.$("#pico-more"), null); assert.equal(a.win.document.activeElement, a.$("#pico-making"), "der Fokus geht nicht verloren");
  a.sample.open(); await waitFor(() => a.win.location.hash === "#lektion");
  const made = [...a.db.data.entries()].filter(([k, l]) => k.startsWith("lessons/") && l.title === "Zahlen von 1 bis 20");
  assert.equal(made.length, 1, "Doppelklick erzeugt nur eine"); assert.equal(made[0][1].audience, "kids");
  assert.ok(a.sample.prompts.every((p) => /9 bis 12 Jahren/.test(p)));
  assert.match(a.sample.prompts.find((p) => !/<<<THEMA/.test(p)), /Englisch/); // der erste Auftrag ist die Ratefrage
  await waitFor(() => a.db.data.has(`edges/en_${made[0][1].id}`));
});
test("ein Titel, den es nur bei den Erwachsenen gibt, öffnet deren Lektion nicht", async () => {
  const a = await boot({ lessons: [kid("en", "Englisch"), { ...sampleLesson(), id: "gross", title: "Zahlen von 1 bis 20" }] });
  await finish(a); await waitFor(() => a.$("#pico-more")); a.sample.open(); a.$('[data-act="pico-new"]').click();
  await waitFor(() => a.win.location.hash === "#lektion");
  assert.equal(a.db.data.has("edges/en_gross"), false);
  assert.equal([...a.db.data.values()].filter((l) => l?.title === "Zahlen von 1 bis 20").length, 2);
});
test("eigenes Thema: leer bleibt beim Feld, sonst entsteht die Lektion; ein vorhandenes Thema öffnet sich ohne KI", async () => {
  const a = await boot(); await finish(a); await waitFor(() => a.$("#pico-more"));
  a.$('[data-act="pico-own"]').click(); const f = a.$("#pico-topic"); assert.equal(a.win.document.activeElement, f);
  const send = () => a.$("#pico-own-form").dispatchEvent(new a.win.Event("submit", { bubbles: true, cancelable: true }));
  send(); assert.equal(a.$("#pico-making"), null);
  f.value = " englisch "; send(); await waitFor(() => a.win.location.hash === "#lektion"); assert.equal(a.sample.prompts.length, 0);
  const b = await boot(); await finish(b); await waitFor(() => b.$("#pico-more")); b.sample.open();
  b.$('[data-act="pico-own"]').click(); b.$("#pico-topic").value = "Dinosaurier";
  b.$("#pico-own-form").dispatchEvent(new b.win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => [...b.db.data.values()].some((l) => l?.audience === "kids" && l.topic === "Dinosaurier"));
});
test("scheitert das Erstellen: Meldung, die Auswahl kommt zurück", async () => {
  const a = await boot({ sample: ai({ fail: true }) }); await finish(a); await waitFor(() => a.$("#pico-more"));
  a.sample.open(); a.$('[data-act="pico-new"]').click();
  await waitFor(() => a.$("#pico-more-msg")?.textContent); assert.ok(a.$('[data-act="pico-new"]'));
  assert.equal(a.win.location.hash, "#kinder".slice(0, a.win.location.hash.length));
});
test("weggegangen, während sie entsteht: die Ansicht springt nicht; bei der Rückkehr wartet Pico weiter", async () => {
  const a = await boot(); await finish(a); await waitFor(() => a.$("#pico-more")); a.$('[data-act="pico-new"]').click();
  const go = (h) => { a.win.location.hash = h; a.win.dispatchEvent(new a.win.HashChangeEvent("hashchange")); };
  go("#karten"); await waitFor(() => !a.$("#pico-say")); go("#kinder"); await waitFor(() => a.$("#pico-making"));
  go("#karten"); await waitFor(() => !a.$("#pico-say")); a.sample.open();
  await waitFor(() => [...a.db.data.values()].some((l) => l?.title === "Zahlen von 1 bis 20"));
  await new Promise((r) => setTimeout(r, 40)); assert.equal(a.win.location.hash, "#karten");
});
test("mit Eltern-Sperre: angefangene Lektion ja, neue Lektionen nein", async () => {
  const a = await boot({ settings: await makeLock("1234"), progress: [{ ...DONE, seen: [0], kidsCards: ASKED }] });
  await finish(a); await waitFor(() => a.$("#pico-more"));
  assert.deepEqual(labels(a.$$), ["Englisch"]);
  a.$('[data-act="pico-continue"]').click(); await waitFor(() => a.win.location.hash === "#lektion");
});
test("ohne KI-Zugriff und ohne Angefangenes bleibt der Schluss wie bisher", async () => {
  const a = await boot({ sample: null }); await finish(a); await waitFor(() => a.$(".pico-done"));
  assert.equal(a.$("#pico-more"), null); assert.match(a.$(".pico-done").textContent, /Heute geschafft/);
});
test("Eltern lesen, dass neue Lektionen ohne Grenze entstehen; alle neuen Texte haben eine englische Fassung", async () => {
  const a = await boot(); assert.match(a.$("#pico-parents").textContent, /ohne Grenze/);
  const src = readFileSync(new URL("../src/pico-more.js", import.meta.url), "utf8");
  const list = [...src.matchAll(/"([^"\n]*(?: [a-zäöü]|[a-zäöüß]\.)[^"\n]*)"/g)].map((m) => m[1]).filter((t) => /^[A-ZÄÖÜ]/.test(t));
  assert.ok(list.length >= 6);
  const w = makeDom(`<!DOCTYPE html><body><div id="r"></div></body>`), r = w.document.getElementById("r");
  for (const t of [...list, a.$("#pico-more-parents").textContent]) { const p = w.document.createElement("p"); p.textContent = t; r.append(p); }
  createTranslator(r, EN, EN_PATTERNS).enable();
  const left = [...r.children].map((p) => p.textContent).filter((t) => list.includes(t) || /entsteht|Grenze/.test(t));
  assert.deepEqual(left, []);
});
test("Sicherheit: die Auswahl nutzt weder Recherche noch Warteschlange und geht nur mit der Zielgruppe an die KI", () => {
  const src = readFileSync(new URL("../src/pico-more.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /enqueue|startQueue|fetch\(|innerHTML/); assert.match(src, /audienceOf\(/);
});

// Guy, 24.12.2026: «Frag doch mal beim Essen: Welches Wort passt: a oder an? Wort: dog» klang seltsam (wörtliche Karteikarte)
const step = (title, ...lines) => ({ title, lines: lines.map((text) => ({ text })) });
const ENGLISH = { id: "e", title: "Englisch", audience: "kids", steps: [
  step("Das Gesamtbild", "Der erste Teil sind Wörter, zum Beispiel «dog» für Hund."),
  step("Begrüssen auf Englisch", "Das englische Wort «Hello» bedeutet Hallo.", "«Good morning» bedeutet Guten Morgen."),
  step("Die Wörter a und an", "Das Wort «an» steht vor einem Selbstlaut, zum Beispiel «an apple».", "Das Wort «a» steht sonst, zum Beispiel «a dog»."),
  step("Die Mehrzahl mit s", "Aus «cat» wird «cats».", "Nach derselben Regel wird aus «book» das Wort «books»."),
  step("Das Verb to be", "Mit «I» heisst es «I am», das bedeutet ich bin.", "Mit «you» heisst es «you are», das bedeutet du bist."),
  step("Alles zusammen", "Vor einem Nomen steht «a» oder «an».", "Die Mehrzahl hat ein «s».")] };
const Q = (front, back) => ({ front: { text: front, language: "de" }, back: { text: back, language: "de" } });
test("Einladung zum Erklären: der Schritt passt zur gewussten Karte, nie das Gesamtbild oder der Schluss", () => {
  const title = (c) => ENGLISH.steps[topicStep(c, ENGLISH)]?.title;
  assert.equal(title(Q("Welches Wort passt: a oder an? Wort: dog", "a dog")), "Die Wörter a und an");
  assert.equal(title(Q("Wie bildet man bei cat die Mehrzahl?", "cats")), "Die Mehrzahl mit s");
  assert.equal(title(Q("Wie sagt man auf Englisch «Du bist»?", "You are")), "Das Verb to be");
  assert.equal(title(Q("Wie sagt man auf Englisch «Hallo»?", "Hello")), "Begrüssen auf Englisch");
  assert.equal(topicStep(Q("Xylophon?", "Quark"), ENGLISH), null);
});
test("Für Eltern: «Lass dir erklären: «Die Wörter a und an»» statt der wörtlichen Karte", async () => {
  const c = Q("Welches Wort passt: a oder an? Wort: dog", "a dog"), l = { ...ENGLISH, cards: [c] };
  const cards = { [cardKey(c)]: { box: 1, due: "2026-12-25T20:00:00Z", rated: "2026-12-24T20:00:00Z" } };
  const { ask } = weekView([l], { e: { cards } }, NOW());
  assert.deepEqual([ask.topic, ask.lesson, ask.q, ask.a], ["Die Wörter a und an", "Englisch", "Welches Wort passt: a oder an? Wort: dog", "a dog"]);
});

test("«Ruhig und vorhersehbar»: die neue Lektion öffnet sich, startet aber nicht von selbst; kein «Mit Vergleich» (Prüfung PR 304)", async () => {
  for (const kidsLiteral of [false, true]) {
    const a = await boot({ lessons: [kid("en", "Englisch")], settings: { kidsLiteral, autoPlay: true, voice: "claude" }, tts: fakeTts() });
    await finish(a);
    await waitFor(() => a.$("#pico-more"));
    a.$(`[data-act="pico-new"]`).click(); a.sample.open();
    await waitFor(() => a.$('[data-act="other-simple"]'));
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(a.tts.calls.length > 0, !kidsLiteral, "Ton ohne Knopfdruck nur ohne die Einstellung");
    assert.equal(!!a.$('[data-act="other-analogy"]'), !kidsLiteral);
  }
});

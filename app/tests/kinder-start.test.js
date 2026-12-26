// Kindermodus: Startseite, Quiz, Karten, Selber legen und die neue Lektion ab dem ersten Schritt (25.12.2026), in der ganzen App
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeLock } from "../src/kids-lock.js";
import { createLive } from "../src/live-create.js";
import { setQuiz } from "../src/extras.js";
import { cardKey } from "../src/review.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait, fakeTts } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = () => new Date("2026-12-25T10:00:00Z");
const de = (text) => ({ text, language: "de" }), card = (f, b) => ({ front: de(f), back: de(b) });
const step = (title, text) => ({ ...sampleLesson().steps[0], title, lines: [de(text)] });
const falter = { ...sampleLesson(), id: "k", title: "Vom Ei zum Schmetterling", topic: "Schmetterling", audience: "kids", next: [],
  steps: [step("Das Ei", "Aus dem Ei schlüpft eine kleine Raupe."), step("Die Raupe", "Die Raupe frisst grüne Blätter."), step("Die Puppe", "In der Puppe entsteht der Schmetterling.")],
  cards: [card("Was schlüpft aus dem Ei?", "Eine kleine Raupe"), card("Was frisst die Raupe?", "Grüne Blätter"), card("Wo entsteht der Falter?", "In der Puppe"), card("Was macht der Falter?", "Er legt neue Eier")] };
const vulkan = { ...falter, id: "v", title: "Vulkane", topic: "Vulkane" };
const SEEN = { lessonId: "k", seen: [0, 1, 2], lastVisit: "2026-12-24T20:00:00.000Z" };
const ORDER = { q: "Was kommt zuerst?", items: ["Ei", "Raupe", "Puppe", "Schmetterling"], why: "Danach beginnt es von vorn." };
const Q = [1, 2, 3, 4].map((n) => ({ q: `KI-Frage ${n}?`, options: ["Richtig", "A", "B", "C"].map((t) => `${t} ${n}`), correct: 0, why: `Darum ${n}.` }));
const GUESS = { q: "Was kommt aus einem Vulkan?", options: ["Heisses Gestein", "Wasser", "Holz"], correct: 0, why: "Man nennt es Lava." };

async function boot({ lessons = [falter, vulkan], progress = [SEEN], settings = {}, sample = null, tts = null, extras = null, now = NOW } = {}) {
  const db = fakeDb();
  for (const l of lessons) db.data.set(`lessons/${l.id}`, l);
  for (const p of progress) db.data.set(`progress/${p.lessonId}`, p);
  if (extras) db.data.set("extras/k", extras);
  db.data.set("settings/main", { autoPlay: false, voice: "off", kidsOn: true, purpose: "kids", kidsAge: "9-12", kidsMoved: true, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample, ...(tts ? { tts } : {}) })[n] ?? null }, document: win.document, now, wait: noWait });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $("#kids-home"));
  return { win, db, $, $$, act: (a) => $(`#kids-home [data-act="${a}"]`), text: (s) => $(s)?.textContent ?? "" };
}

// Was die App nach dem ersten Quiz ablegt: Fragen und Reihenfolge der KI zu dieser Fassung und Altersgruppe
async function kept(kidsAge, more = {}) {
  const a = await boot({ ...more, settings: { kidsAge, ...more.settings }, sample: async () => ({ text: JSON.stringify({ questions: Q, order: ORDER }) }) });
  a.act("kids-quiz").click(); await waitFor(() => a.db.data.get("extras/k")?.kids);
  return a.db.data.get("extras/k");
}

test("Start: Aktivitäten und Bilder statt sofort einer Frage; «Pico fragt» beginnt die Runde, zurück geht es weiter, wo sie war", async () => {
  const a = await boot();
  assert.match(a.text("#kids-home h2"), /Womit fangen wir an/); assert.ok(a.$("#kids-home .pico-figure")); assert.ok(a.$("#kids-home .k-land"));
  assert.ok(a.$(".pico").hidden, "noch keine Frage"); assert.match(a.act("kids-ask").textContent, /Pico fragt.*4 Fragen für heute/);
  assert.deepEqual(a.$$("#kids-home [data-act]").map((b) => b.getAttribute("data-act")), ["kids-ask", "kids-quiz", "kids-cards", "kids-watch"]);
  a.act("kids-ask").click();
  assert.ok(!a.$(".pico").hidden); assert.ok(a.$("#kids-home").hidden); assert.ok(a.$(".pico-wall").hidden, "beim Fragen lenkt nichts ab");
  a.$('[data-act="pico-explain"]').click(); a.$('[data-act="pico-yes"]').click();
  a.$('.pico [data-act="kids-back"]').click();
  assert.ok(!a.$("#kids-home").hidden); assert.match(a.act("kids-ask").textContent, /noch 3 Fragen/i);
  a.act("kids-ask").click(); assert.match(a.text(".pico-count"), /Frage 2 von 4/);
});
test("Wand: Bilder zum Antippen wählen das Thema; Ungesehenes öffnet sich direkt", async () => {
  const a = await boot({ progress: [SEEN, { ...SEEN, lessonId: "v", lastVisit: "2026-12-20T20:00:00.000Z" }] });
  const pics = () => a.$$('[data-act="kids-topic"]');
  assert.deepEqual(pics().map((b) => b.getAttribute("aria-pressed")), ["true", "false"]); assert.match(a.text("#kids-topic-name"), /Schmetterling/);
  pics()[1].focus(); pics()[1].click();
  assert.deepEqual(pics().map((b) => b.getAttribute("aria-pressed")), ["false", "true"]); assert.match(a.text("#kids-topic-name"), /Vulkane/);
  assert.equal(a.win.document.activeElement, pics()[1], "der Fokus bleibt auf dem Bild");
  const b = await boot(); b.$('[data-act="pico-teach"]').click(); await waitFor(() => b.win.location.hash === "#lektion");
});
test("Quiz 9–12: eine Antwort löst auf, mit Begründung; nichts wird gespeichert, Picos Tageszahl bleibt", async () => {
  const a = await boot({ extras: await kept("9-12") }), before = JSON.stringify([...a.db.data]);
  a.act("kids-quiz").click();
  for (let i = 1; i <= 4; i++) {
    const opts = a.$$('[data-act="kids-answer"]'); assert.equal(opts.length, 4); assert.ok(opts.every((o) => o.querySelector("svg.k-mark")));
    opts.find((o) => (i === 1 ? !/Richtig/.test(o.textContent) : /Richtig/.test(o.textContent))).click();
    assert.match(a.text(".k-feedback"), /Darum/); if (i === 1) assert.match(a.text(".k-feedback"), /Richtig ist: ?Richtig/);
    const next = a.$('[data-act="kids-next"]'); assert.equal(a.win.document.activeElement, next); next.click();
  }
  assert.match(a.text("#kids-end"), /3 von 4 auf Anhieb richtig/);
  a.$('[data-act="kids-home"]').click(); assert.ok(!a.$("#kids-home").hidden); assert.match(a.act("kids-ask").textContent, /4 Fragen/);
  assert.equal(JSON.stringify([...a.db.data]), before);
});
test("Quiz 6–8: drei Antworten, nochmals probieren, der Fokus bleibt auf der falschen Antwort", async () => {
  const a = await boot({ settings: { kidsAge: "6-8" } }); a.act("kids-quiz").click();
  const opts = a.$$('[data-act="kids-answer"]'), wrong = opts.find((o) => o.dataset.right !== "true"); assert.equal(opts.length, 3);
  wrong.focus(); wrong.click();
  assert.equal(a.$('[data-act="kids-next"]'), null); assert.equal(wrong.getAttribute("aria-disabled"), "true"); assert.equal(a.win.document.activeElement, wrong);
  opts.find((o) => o.dataset.right === "true").click(); assert.ok(a.$('[data-act="kids-next"]'));
});
test("Karten: umdrehen, «Noch nicht gewusst» legt sie zurück, am Schluss ist der Stapel leer", async () => {
  const a = await boot(); a.act("kids-cards").click();
  const flip = () => a.$('[data-act="kids-flip"]'), first = flip().textContent;
  assert.equal(a.$('[data-act="kids-knew"]'), null, "erst überlegen"); assert.doesNotMatch(first, /Eine kleine Raupe|Grüne Blätter|In der Puppe|neue Eier/, "die Antwort steht nicht schon da");
  flip().click(); assert.match(a.text(".k-flipped"), /\S/); a.$('[data-act="kids-again"]').click(); assert.match(a.text(".pico-play .pico-count"), /Noch 4 Karten/);
  for (let i = 0; i < 4; i++) { flip().click(); a.$('[data-act="kids-knew"]').click(); }
  assert.match(a.text("#kids-end"), /Der Stapel ist leer/);
});
test("Selber legen: nur mit Reihenfolge; falsch gelegt lässt sich wegnehmen, richtig zeigt den Grund", async () => {
  assert.equal((await boot()).act("kids-order"), null);
  const a = await boot({ extras: await kept("9-12") }); a.act("kids-order").click();
  const put = (t) => a.$$('[data-act="kids-put"]').find((b) => b.textContent.includes(t)).click();
  for (const t of ["Raupe", "Ei", "Puppe", "Schmetterling"]) put(t);
  assert.match(a.text(".pico-play .pico-bubble"), /Noch nicht ganz/); assert.equal(a.$('[data-act="kids-home"]'), null);
  a.$$('[data-act="kids-take"]')[0].click(); a.$$('[data-act="kids-take"]')[0].click(); assert.equal(a.$$('[data-act="kids-put"]').length, 2);
  a.$$('[data-act="kids-take"]').forEach(() => a.$('[data-act="kids-take"]').click());
  for (const t of ORDER.items) put(t);
  assert.match(a.text(".pico-play"), /Danach beginnt es von vorn/); assert.ok(a.$('[data-act="kids-home"]'));
});
test("12–18: kein Pico, weder als Bild noch im Text; «Ruhig und vorhersehbar»: keine Landschaft, wörtlich", async () => {
  const a = await boot({ settings: { kidsAge: "12-18" }, extras: await kept("12-18") });
  for (const x of [null, "kids-quiz", "kids-cards", "kids-order"]) {
    if (x) a.act(x).click();
    assert.doesNotMatch(a.$("#view").textContent, /Pico/, x ?? "Start"); assert.equal(a.$(".pico-figure"), null); assert.equal(a.$(".k-land"), null);
    if (x) a.$('.pico-play [data-act="kids-back"]').click();
  }
  const b = await boot({ settings: { kidsLiteral: true } }); assert.equal(b.$(".k-land"), null); assert.match(b.text("#kids-home h2"), /Was möchtest du tun/);
});
test("Quiz einer bestehenden Lektion: beim ersten Mal entstehen im Hintergrund bessere Fragen, einmal; gesperrt nie", async () => {
  let n = 0; const sample = async () => { n++; return { text: JSON.stringify({ questions: Q, order: ORDER }) }; };
  const a = await boot({ sample }); assert.equal(n, 0, "ohne Tippen kein KI-Aufruf");
  a.act("kids-quiz").click(); await waitFor(() => a.db.data.get("extras/k")?.kids?.order); assert.equal(n, 1);
  a.$('.pico-play [data-act="kids-back"]').click(); assert.ok(a.act("kids-order")); a.act("kids-quiz").click(); assert.match(a.text(".pico-play"), /KI-Frage/); assert.equal(n, 1);
  const lock = await makeLock("1234"), b = await boot({ sample, settings: { ...lock } });
  assert.equal(b.$('[data-act="kids-new"]'), null); b.act("kids-quiz").click(); await new Promise((r) => setTimeout(r, 30)); assert.equal(n, 1);
});

// Antwortet Schritt um Schritt (Stream) bzw. auf die Ratefrage; open() gibt die Lektion frei
function maker({ guess = true, fail = false } = {}) {
  let first, rest; const one = new Promise((r) => { first = r; }), all = new Promise((r) => { rest = r; });
  const S = sampleLesson(), full = JSON.stringify({ title: "Vulkane der Erde", topic: "x", outline: S.steps.map((s) => s.title), steps: S.steps }), cut = full.indexOf('{"title":"Schritt 3"');
  const fn = async (prompt, o = {}) => {
    fn.prompts.push(String(prompt));
    if (/<<<THEMA/.test(prompt)) { if (!guess) throw { code: "failed" }; return { text: JSON.stringify(GUESS) }; }
    if (/"order"/.test(prompt)) return { text: JSON.stringify({ questions: Q, order: null }) };
    if (/Alle Schritte gibt es schon/.test(prompt)) return { text: JSON.stringify({ terms: S.terms, cards: S.cards, next: [] }) };
    await one; o.onText?.({ text: full.slice(0, cut) }); await all; if (fail) throw { code: "failed" };
    return { text: full, truncated: false };
  };
  return Object.assign(fn, { prompts: [], first: () => first(), rest: () => rest() });
}
const order = async (a) => { a.$('[data-act="kids-new"]').click(); a.$("#pico-topic").value = "Lava"; a.$("#pico-own-form").querySelector("button").click(); await waitFor(() => a.$("#pico-making")); };

test("Neue Lektion mit Ratefrage: der Knopf «Schritt 1 ansehen» kommt, sobald ein Schritt da ist; nichts springt von selbst", async () => {
  const sample = maker(), a = await boot({ sample }); await order(a);
  await waitFor(() => a.$('[data-act="kids-guess"]')); assert.equal(a.$('[data-act="kids-first"]'), null);
  a.$$('[data-act="kids-guess"]').find((b) => /Wasser/.test(b.textContent)).click(); assert.match(a.text("#kids-guess"), /Lava/);
  sample.first(); await waitFor(() => a.$('[data-act="kids-first"]')); // die übrigen Schritte fehlen noch
  assert.notEqual(a.win.location.hash, "#lektion"); a.$('[data-act="kids-first"]').click(); await waitFor(() => a.win.location.hash === "#lektion");
  sample.rest(); await waitFor(() => sample.prompts.some((p) => /"order"/.test(p))); assert.ok(sample.prompts.filter((p) => /<<<THEMA/.test(p)).length === 1);
});
test("Neue Lektion ohne Ratefrage öffnet sich von selbst", async () => {
  const sample = maker({ guess: false }), a = await boot({ sample }); await order(a); sample.first();
  await waitFor(() => a.win.location.hash === "#lektion"); sample.rest(); assert.equal([...a.db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 3);
});
test("live-create: onReady nennt die Kennung vor dem Öffnen, play lässt sich ausschalten", async () => {
  const log = [], live = createLive({ state: {}, keepLesson: async () => "neu", openLesson: async (id, o) => { log.push([id, o]); }, signature: () => "", stopCurrent() {}, showLesson() {}, onLessonView: () => false, incompleteText: "", hasStore: () => false });
  const s = live.start({ play: false, onReady: (id) => log.push(id) }); await s.draft({ steps: [{}] });
  assert.deepEqual(log, ["neu", ["neu", { play: false }]]);
});
test("Vorlesen: 6–8 hört die Frage von selbst, jede Antwort hat einen eigenen Knopf", async () => {
  const tts = fakeTts(), a = await boot({ tts, settings: { voice: "auto", kidsAge: "6-8" } }); a.act("kids-quiz").click();
  assert.equal(a.$$('.pico-play [data-act="kids-ear"]').length, 3); assert.ok(a.$$('.pico-play [data-act="kids-ear"]').every((b) => b.getAttribute("aria-label")));
});
test("CSS: die Karte dreht nur, wenn Bewegung erlaubt ist (Ruhe, Animationen aus, «Bewegung reduzieren»)", async () => {
  const css = (await import("node:fs")).readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const lines = css.split("\n").filter((l) => /\.k-card/.test(l) && /transition|animation/.test(l));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^@media \(prefers-reduced-motion: no-preference\) \{ :root:not\(\.calm\):not\(\.no-anim\) \.pico-page:not\(\.still\) \.k-card \{/);
});

// ---------- Befunde der unabhängigen Prüfung (PR 311, Fable 5.2, 25.12.2026) ----------
const day = (a, id = "k") => Object.values(a.db.data.get(`progress/${id}`)?.kidsCards ?? {});
test("B-1: 6–8: «Zurück» löscht eine falsche Antwort nicht; sie bleibt gesperrt und die Karte gilt als nicht gewusst", async () => {
  const a = await boot({ settings: { kidsAge: "6-8" } }); a.act("kids-ask").click();
  const wrong = a.$('.pico [data-act="pico-choice"][data-right="false"]'), text = wrong.textContent; wrong.click();
  a.$('.pico [data-act="kids-back"]').click(); a.act("kids-ask").click();
  const shut = a.$$('.pico [data-act="pico-choice"][aria-disabled="true"]'); assert.deepEqual(shut.map((b) => b.textContent), [text]); assert.notEqual(a.win.document.activeElement, shut[0]);
  a.$('.pico [data-act="pico-choice"][data-right="true"]').click(); await waitFor(() => day(a).length); assert.equal(day(a)[0].misses, 1);
});
test("B-1: 12–18: die Schätzung steht nach «Zurück» fest", async () => {
  const a = await boot({ settings: { kidsAge: "12-18" } }); a.act("kids-ask").click(); a.$$('[data-act="mirror-sure"]')[2].click();
  a.$('.pico [data-act="kids-back"]').click(); a.act("kids-ask").click(); assert.equal(a.$('[data-act="mirror-sure"]'), null); assert.match(a.text("#pico-answer"), /Deine Schätzung: Sicher/);
});
test("B-2, B-3: spielt das Kind inzwischen ein Quiz, öffnet sich die neue Lektion nicht; die Wand zeigt sie danach", async () => {
  const sample = maker({ guess: false }), a = await boot({ sample }); await order(a);
  a.$('.pico [data-act="kids-back"]').click(); a.act("kids-quiz").click(); sample.first(); sample.rest();
  await waitFor(() => [...a.db.data.values()].some((l) => l?.title === "Lava" && !l.building)); await new Promise((r) => setTimeout(r, 40));
  assert.notEqual(a.win.location.hash, "#lektion"); assert.match(a.text(".pico-play .pico-count"), /Frage 1/);
  a.$('.pico-play [data-act="kids-back"]').click(); assert.match(a.text(".pico-wall"), /Lava/);
});
test("B-3: steht die Wand schon da, erscheint die fertige Lektion von selbst", async () => {
  const sample = maker({ guess: false }), a = await boot({ sample }); await order(a); a.$('.pico [data-act="kids-back"]').click(); sample.first(); sample.rest();
  await waitFor(() => /Lava/.test(a.text(".pico-wall"))); assert.notEqual(a.win.location.hash, "#lektion");
});
test("B-7: scheitert das Erstellen, steht die Meldung auch nach «Zurück» und «Etwas Neues» da", async () => {
  const S = maker({ guess: false }), boom = () => async (p, o) => { if (/<<<THEMA|"order"/.test(p)) return S(p, o); await gate; throw { code: "rate_limited" }; };
  let open, gate = new Promise((r) => { open = r; }); const a = await boot({ sample: boom() }); await order(a);
  a.$('.pico [data-act="kids-back"]').click(); a.$('[data-act="kids-new"]').click(); assert.ok(a.$("#pico-making")); open();
  await waitFor(() => /zu viele Anfragen/.test(a.text("#pico-more-msg")));
  gate = new Promise((r) => { open = r; }); a.$("#pico-topic").value = "Eis"; a.$("#pico-own-form").querySelector("button").click(); await waitFor(() => a.$("#pico-making"));
  a.$('.pico [data-act="kids-back"]').click(); open(); await new Promise((r) => setTimeout(r, 40));
  a.$('[data-act="kids-new"]').click(); assert.match(a.text("#pico-more-msg"), /zu viele Anfragen/, "auch wenn das Kind gerade woanders war");
});
test("A-3, B-8: bricht die KI ab, heisst die Lektion nicht «fertig»", async () => {
  const sample = maker({ fail: true }), a = await boot({ sample }); await order(a); await waitFor(() => a.$('[data-act="kids-guess"]'));
  sample.first(); await waitFor(() => a.$('[data-act="kids-first"]')); sample.rest(); await waitFor(() => /Ein Teil der Lektion ist da/.test(a.text("#pico-making")));
  assert.ok(a.$$(".k-steps li").length > a.$$(".k-steps li.on").length, "fehlende Schritte sind nicht abgehakt");
});
test("A-2, B-4: das Quiz der Erwachsenen bleibt ihres; das Kind sieht nur Fragen mit Altersregel", async () => {
  const mine = setQuiz(null, Q.map((x) => ({ ...x, q: `Erwachsene ${x.q}` })), ""), adult = { ...falter, audience: undefined };
  const a = await boot({ lessons: [adult], settings: { kidsAllLessons: true }, extras: mine, sample: async () => ({ text: JSON.stringify({ questions: Q, order: ORDER }) }) });
  a.act("kids-quiz").click(); assert.doesNotMatch(a.text(".pico-play"), /Erwachsene/); await waitFor(() => a.db.data.get("extras/k")?.kids);
  assert.deepEqual(a.db.data.get("extras/k").quiz, mine.quiz); a.$('.pico-play [data-act="kids-back"]').click(); assert.ok(a.act("kids-order"), "B-5: auch die Reihenfolge entsteht");
});
test("B-9: über Nacht offen: neue Runde; hat ein anderes Fenster gefragt, zählt es nach der Rückkehr", async () => {
  let t = "2026-12-25T10:00:00Z"; const a = await boot({ now: () => new Date(t) }); a.act("kids-ask").click(); a.$('[data-act="pico-explain"]').click(); a.$('[data-act="pico-yes"]').click();
  await waitFor(() => a.db.data.get("settings/main").kidsDay); a.$('.pico [data-act="kids-back"]').click(); assert.match(a.act("kids-ask").textContent, /Noch 3/);
  const all = a.db.data.get("settings/main"), keys = falter.cards.map((c) => `k/${cardKey(c)}`); a.db.data.set("settings/main", { ...all, kidsDay: `2026-12-25|${keys.join(",")}` });
  a.win.dispatchEvent(new a.win.Event("focus")); await waitFor(() => /Für heute fertig/.test(a.act("kids-ask")?.textContent ?? ""));
  const title = () => a.win.document.activeElement === a.$("#kids-home h2"); await waitFor(title);
  t = "2026-12-28T10:00:00Z"; a.act("kids-ask").focus(); a.act("kids-ask").click(); await waitFor(() => /[1-9] Fragen? für heute/.test(a.act("kids-ask")?.textContent ?? "")); await waitFor(title); // N-1
});
test("C-2: zweimal schnell am selben Ort getippt zählt einmal; Tastatur und langsame Tipps zählen immer", async () => {
  const { noDoubleTap } = await import("../src/kids-home.js"), win = makeDom("<body><div><button></button></div></body>"), root = win.document.querySelector("div"), btn = root.querySelector("button");
  let n = 0; btn.addEventListener("click", () => { n++; }); noDoubleTap(root);
  const tap = (t, x, detail = 1) => { const ev = new win.MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: 10, detail }); Object.defineProperty(ev, "timeStamp", { value: t }); btn.dispatchEvent(ev); };
  tap(1000, 10); tap(1090, 12); assert.equal(n, 1); tap(1100, 200); assert.equal(n, 2, "anderer Ort"); tap(1500, 200); assert.equal(n, 3); tap(1510, 200, 0); tap(1520, 200, 0); assert.equal(n, 5, "Tastatur");
});
test("C-8, C-12: Teile sagen, ob sie richtig liegen; jeder Vorlesen-Knopf nennt seine Antwort", async () => {
  const a = await boot({ extras: await kept("9-12") }); a.act("kids-order").click();
  for (const t of ["Raupe", "Ei", "Puppe", "Schmetterling"]) a.$$('[data-act="kids-put"]').find((b) => b.textContent.includes(t)).click();
  assert.deepEqual(a.$$('[data-act="kids-take"]').map((b) => /liegt (richtig|noch falsch)/.exec(b.textContent)?.[1]), ["noch falsch", "noch falsch", "richtig", "richtig"]);
  assert.equal(a.$(".k-pieces"), null);
  const b = await boot({ tts: fakeTts(), settings: { voice: "auto", kidsAge: "6-8" } }); b.act("kids-quiz").click();
  const names = b.$$('[data-act="kids-ear"]').map((x) => x.getAttribute("aria-label")); assert.equal(new Set(names).size, 3); assert.ok(names.every((x) => /^Vorlesen: \S/.test(x)));
});
// Nachprüfung (Fable 5.2, 25.12.2026)
test("N-2: Fragen für 9–12 gelten nicht für 6–8; sie entstehen neu", async () => {
  let n = 0; const extras = await kept("9-12"), a = await boot({ extras, settings: { kidsAge: "6-8" }, sample: async () => { n++; return { text: JSON.stringify({ questions: Q, order: ORDER }) }; } });
  assert.equal(a.act("kids-order"), null); a.act("kids-quiz").click(); assert.doesNotMatch(a.text(".pico-play"), /KI-Frage/);
  await waitFor(() => a.db.data.get("extras/k").kids.sig.startsWith("6-8|")); assert.equal(n, 1);
});
test("N-3: ein Doppeltipp auf «Quiz» wählt keine Antwort", async () => {
  const a = await boot(), tap = (el) => el.dispatchEvent(new a.win.MouseEvent("click", { bubbles: true, cancelable: true, clientX: 50, clientY: 50, detail: 1 }));
  tap(a.act("kids-quiz")); tap(a.$('[data-act="kids-answer"]')); assert.equal(a.$(".pico-play [data-done]"), null);
  a.$('[data-act="kids-answer"]').click(); assert.ok(a.$(".pico-play [data-done]"));
});
test("N-4, N-5: Startseite und Wand zeigen Neues auch, wenn der Fokus dort liegt; er bleibt, wo er war", async () => {
  let give; const wait = new Promise((r) => { give = r; }), a = await boot({ sample: async () => { await wait; return { text: JSON.stringify({ questions: Q, order: ORDER }) }; } });
  a.act("kids-quiz").click(); a.$('.pico-play [data-act="kids-back"]').click(); assert.equal(a.act("kids-order"), null); give();
  await waitFor(() => a.act("kids-order")); assert.equal(a.win.document.activeElement, a.$("#kids-home h2"));
  const sample = maker({ guess: false }), b = await boot({ sample }); await order(b); b.$('.pico [data-act="kids-back"]').click();
  b.$('[data-act="kids-topic"]').focus(); sample.first(); sample.rest(); await waitFor(() => /Lava/.test(b.text(".pico-wall"))); assert.equal(b.win.document.activeElement, b.$('[data-act="kids-topic"]'));
});
test("N-6: die beantwortete Ratefrage bleibt nach «Zurück» aufgelöst", async () => {
  const a = await boot({ sample: maker() }); await order(a); await waitFor(() => a.$('[data-act="kids-guess"]')); a.$$('[data-act="kids-guess"]')[1].click();
  a.$('.pico [data-act="kids-back"]').click(); a.$('[data-act="kids-new"]').click(); assert.match(a.text("#kids-guess"), /Lava/); assert.ok(a.$("#kids-guess .nope"));
});

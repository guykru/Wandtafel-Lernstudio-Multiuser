// Prüfung 5 (Erzeugen/Lernen) in der App: Begriffe nach dem Übersetzen (E1), «Sofort erneuern» mit Speicherfehler (E2),
// Meldungen (E5, E6), Bewertung während einer Übersetzung (Ln1), Befehlskarten (Ln2), Karten als blosser Text (Ln5).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { cardKey } from "../src/review.js";
import { commandCards } from "../src/command-cards.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
const lessonWith = (id, title, more = {}) => ({ ...sampleLesson(), id, title, topic: title, language: "de", ...more });
async function boot({ settings = {}, lessons, hash = "", sample, extraDb = {}, db = fakeDb(), now = NOW } = {}) {
  for (const l of lessons ?? [lessonWith("l1", "Erste")]) db.data.set("lessons/" + l.id, l);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", purpose: "learn", ...settings });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" + hash });
  await startApp({ claude: { use: async (n) => ({ db, sample: sample ?? fakeSample([]) })[n] ?? null }, document: win.document, now: () => now, wait: noWait, shrink: async (f) => f, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}
async function openLesson(app, id = "l1") {
  if (!app.$("svg.map")) { app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map")); }
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]') && app.$("#lesson-msg"));
  await tick(20);
}
const texts = (p) => Object.values(JSON.parse(p.slice(p.indexOf("<<<TEXTE") + 8, p.indexOf("TEXTE>>>"))));
// Übersetzt mit «EN:» davor; hold: jeder Aufruf wartet, bis go() gerufen wird (fail(e): scheitert dann).
function translator({ hold = false, map = (x) => `EN:${x}` } = {}) {
  let go, fail; const gate = new Promise((res, rej) => { go = res; fail = rej; }); gate.catch(() => {});
  const fn = async (input) => { fn.calls.push(input); if (hold) await gate; return { text: JSON.stringify({ t: Object.fromEntries(texts(input).map((x, i) => [i + 1, map(x)])) }) }; };
  fn.calls = []; fn.go = () => go(); fn.fail = (e) => fail(e); return fn;
}
const seenBoth = { "progress/l1": { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString() }, "progress/l2": { lessonId: "l2", seen: [0], lastVisit: NOW.toISOString() } };
const oneCard = (id, title, q) => lessonWith(id, title, { cards: [{ front: { text: q, language: "de" }, back: { text: "Antwort", language: "de" } }] });

test("E1: nach dem Übersetzen zeigt die Kante der Lektion auf den übersetzten Begriff", async () => {
  const DICT = { "Bedingter Zugriff": "Conditional Access" };
  const sample = translator({ map: (x) => DICT[x] ?? `EN:${x}` });
  const l1 = lessonWith("l1", "Microsoft Entra ID", { terms: [{ term: "Bedingter Zugriff", hint: "Regeln für die Anmeldung" }] });
  const app = await boot({ lessons: [l1, lessonWith("l2", "Bedingter Zugriff")], extraDb: { "edges/l1_l2": { from: "l1", to: "l2", term: "Bedingter Zugriff" }, "edges/l2_l1": { from: "l2", to: "l1", term: "Bedingter Zugriff" } }, sample, settings: { language: "en", keepLang: ["l2"] } });
  await openLesson(app, "l1");
  app.$('#lesson-more [data-act="translate"]').click();
  await waitFor(() => app.db.data.get("lessons/l1").language === "en");
  assert.equal(app.db.data.get("lessons/l1").terms[0].term, "Conditional Access");
  await waitFor(() => app.db.data.get("edges/l1_l2").term === "Conditional Access");
  assert.equal(app.db.data.get("edges/l2_l1").term, "Bedingter Zugriff", "die Kante der anderen Lektion bleibt");
});

test("E2: «Sofort erneuern» – scheitert das Speichern, bleibt der Fortschritt auch nach dem nächsten Abgleich", async () => {
  const L = (id) => lessonWith(id, `Lektion ${id}`, { sourceType: "claude", status: "quick" });
  const db = fakeDb();
  const sample = async (prompt, opts) => { const l = sampleLesson(); l.steps.forEach((s, i) => { s.title = `Neu ${i}`; }); const t = JSON.stringify({ ...l, outline: [] }); opts?.onText?.({ text: t }); return { text: t, truncated: false }; };
  const doc = db.doc.bind(db); let failed = 0;
  db.doc = (path) => { const d = doc(path); if (path === "lessons/a") { const set = d.set; d.set = async (v) => { if (!failed) { failed++; throw { code: "unavailable", message: "Speichern ging nicht." }; } return set(v); }; } return d; };
  const app = await boot({ db, lessons: [L("a"), L("b")], hash: "#profil", sample, extraDb: { "progress/a": { lessonId: "a", seen: [0, 1, 2], lastVisit: "2026-11-29T10:00:00Z" } } });
  await waitFor(() => app.$("#renew-all"));
  app.$('input[name="renew-why"][value="fresh"]').click();
  app.$('[data-act="renew-now"]').click(); app.$('[data-act="renew-confirm"]').click();
  await waitFor(() => /Abgebrochen|Fertig/.test(app.$("#renew-msg").textContent), { timeout: 5000 });
  assert.equal(failed, 1);
  assert.notEqual(db.data.get("lessons/a").steps[0].title, "Neu 0", "die Lektion ist unverändert");
  await db.doc("lessons/b").update({ editedAt: "x1" }); // löst den nächsten Abgleich aus
  await tick(300);
  assert.deepEqual(db.data.get("progress/a")?.seen, [0, 1, 2]);
});

test("E5: scheitert das Übersetzen nach dem Verlassen der Lektion, steht die Meldung beim nächsten Öffnen da", async () => {
  const sample = translator({ hold: true });
  const app = await boot({ sample, settings: { language: "en" } });
  await openLesson(app);
  app.$('[data-act="translate-hint"]').click();
  await waitFor(() => sample.calls.length === 1);
  app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map")); await tick(30);
  sample.fail({ code: "rate_limited" }); await tick(60);
  await openLesson(app);
  assert.equal(app.db.data.get("lessons/l1").language, "de");
  assert.match(app.$("#lesson-msg").textContent, /Claude hat gerade sein Limit erreicht/);
  // nur einmal
  app.win.location.hash = "#karte"; await waitFor(() => app.$("svg.map")); await tick(30);
  await openLesson(app);
  assert.equal(app.$("#lesson-msg").textContent, "");
});

test("E6: «Neu erzeugen» bestätigt während einer Übersetzung: Rückfrage zu, Meldung, Fokus bleibt", async () => {
  const sample = translator({ hold: true });
  const app = await boot({ sample, settings: { language: "en" } });
  await openLesson(app);
  app.$('[data-act="translate-hint"]').click();
  await waitFor(() => sample.calls.length === 1);
  app.$('[data-act="regenerate"]').click(); await waitFor(() => app.$('[data-act="regenerate-confirm"]'));
  app.$('[data-act="regenerate-confirm"]').focus();
  app.$('[data-act="regenerate-confirm"]').click(); await tick(40);
  assert.equal(sample.calls.length, 1, "kein weiterer Claude-Aufruf");
  assert.equal(app.$('[data-act="regenerate-confirm"]'), null, "Rückfrage geschlossen");
  assert.equal(app.$("#lesson-msg").textContent, "Für diese Lektion läuft schon eine Arbeit. Warte, bis sie fertig ist.");
  assert.equal(app.doc.activeElement, app.$('[data-act="regenerate"]'));
  sample.go();
});

test("Ln1: Bewertung in der 5-Minuten-Runde, während die Lektion übersetzt wird, landet bei der übersetzten Karte", async () => {
  const sample = translator({ hold: true });
  const app = await boot({ lessons: [oneCard("l1", "Erste", "Frage eins?"), oneCard("l2", "Zweite", "Frage zwei?")], extraDb: seenBoth, sample, settings: { language: "en", aidMixed: true } });
  await openLesson(app, "l1");
  app.$('#lesson-more [data-act="translate"]').click(); await waitFor(() => sample.calls.length === 1);
  const oldKey = cardKey({ front: "Frage eins?" }), newKey = cardKey({ front: "EN:Frage eins?" });
  app.win.location.hash = "#karte"; await waitFor(() => app.$('[data-act="round"]'));
  app.$('[data-act="round"]').click(); await waitFor(() => app.$('[data-act="round-start"]'));
  app.$('[data-act="round-start"]').click(); await waitFor(() => app.$(".round-stage .round-big"));
  for (let i = 0; i < 4 && !/Frage eins/.test(app.$(".round-stage").textContent); i++) { app.$('[data-act="round-skip"]').click(); await tick(20); }
  assert.match(app.$(".round-stage .round-big").textContent, /Frage eins/);
  sample.go(); await waitFor(() => app.db.data.get("lessons/l1").language === "en"); await tick(60);
  app.$('[data-act="round-flip"]').click(); await waitFor(() => app.$('[data-act="round-known"]'));
  app.$('[data-act="round-known"]').click();
  await waitFor(() => app.db.data.get("progress/l1")?.cards?.[newKey]);
  const cards = app.db.data.get("progress/l1").cards;
  assert.equal(cards[oldKey], undefined, "nichts am alten Schlüssel");
  assert.ok(cards[newKey].box >= 1);
});

test("Ln1: Bewertung in der gemischten Wiederholung, während die Lektion übersetzt wird", async () => {
  const sample = translator({ hold: true });
  const app = await boot({ lessons: [oneCard("l1", "Erste", "Frage eins?"), oneCard("l2", "Zweite", "Frage zwei?")], extraDb: seenBoth, sample, settings: { language: "en", aidMixed: true } });
  await openLesson(app, "l1");
  app.$('#lesson-more [data-act="translate"]').click(); await waitFor(() => sample.calls.length === 1);
  const oldKey = cardKey({ front: "Frage eins?" }), newKey = cardKey({ front: "EN:Frage eins?" });
  await openLesson(app, "l2");
  app.win.location.hash = "#karte"; await waitFor(() => app.$('[data-act="review-all"]'));
  app.$('[data-act="review-all"]').click(); await waitFor(() => app.$(".card"));
  for (let i = 0; i < 3 && !/Frage eins/.test(app.$(".card").textContent); i++) { app.$('[data-act="review-reveal"]').click(); app.$('[data-act="review-again"]').click(); await tick(30); }
  assert.match(app.$(".card").textContent, /Frage eins/);
  sample.go(); await waitFor(() => app.db.data.get("lessons/l1").language === "en"); await tick(60);
  app.$('[data-act="review-reveal"]').click(); app.$('[data-act="review-known"]').click();
  await waitFor(() => app.db.data.get("progress/l1")?.cards?.[newKey]?.box >= 1);
  assert.equal(app.db.data.get("progress/l1").cards[oldKey]?.box ?? 0, 0, "kein «Gewusst» am alten Schlüssel");
});

test("Ln2: Übersetzen nimmt Stand und «Ausgeblendet» der Befehlskarten mit", async () => {
  const steps = sampleLesson().steps.slice(0, 2);
  steps[0] = { ...steps[0], commands: [{ shell: "PowerShell", code: "Get-AzWvdHostPool", note: "Host Pools auflisten" }, { shell: "PowerShell", code: "Get-AzWvdSessionHost", note: "Session Hosts auflisten" }] };
  const l1 = lessonWith("l1", "Erste", { steps, cards: [{ front: { text: "Host Pool?", language: "de" }, back: { text: "Gruppe", language: "de" } }] });
  const [c1, c2] = commandCards(l1), k1 = cardKey(c1), k2 = cardKey(c2), future = "2026-12-20T10:00:00.000Z";
  const app = await boot({ lessons: [l1], sample: translator(), settings: { language: "en" }, extraDb: {
    "progress/l1": { lessonId: "l1", seen: [0], lastVisit: NOW.toISOString(), cards: { [k1]: { box: 3, due: future } } },
    "extras/l1": { lessonId: "l1", hidden: [k2] } } });
  await openLesson(app, "l1");
  app.$('#lesson-more [data-act="translate"]').click();
  await waitFor(() => app.db.data.get("lessons/l1").language === "en");
  const [n1, n2] = commandCards(app.db.data.get("lessons/l1")), nk1 = cardKey(n1), nk2 = cardKey(n2);
  assert.notEqual(nk1, k1);
  await waitFor(() => app.db.data.get("progress/l1").cards[nk1]);
  assert.equal(app.db.data.get("progress/l1").cards[nk1].box, 3);
  assert.equal(app.db.data.get("progress/l1").cards[k1], undefined);
  await waitFor(() => (app.db.data.get("extras/l1")?.hidden ?? []).includes(nk2));
  assert.deepEqual(app.db.data.get("extras/l1").hidden, [nk2]);
});

test("Ln5: die gemischte Wiederholung zeigt Karten, deren Seiten als blosser Text gespeichert sind", async () => {
  const l1 = lessonWith("l1", "Erste", { cards: [{ front: "Was ist ein Host Pool?", back: "Gruppe von Session Hosts" }] });
  const l2 = lessonWith("l2", "Zweite", { cards: [{ front: "Wozu FSLogix?", back: "Profile als VHDX" }] });
  const app = await boot({ lessons: [l1, l2], extraDb: seenBoth, settings: { aidMixed: true } });
  await waitFor(() => app.$('[data-act="review-all"]'));
  app.$('[data-act="review-all"]').click(); await waitFor(() => app.$(".card"));
  const card = app.$(".card");
  assert.match(card.textContent, /Host Pool\?|FSLogix\?/);
  assert.match(card.getAttribute("aria-label"), /^Vorderseite: (Was ist ein Host Pool\?|Wozu FSLogix\?)$/);
  card.click();
  assert.match(card.textContent, /Gruppe von Session Hosts|Profile als VHDX/);
});

// Prüfung 16 (3.12.2026): Befunde der unabhängigen Prüfer, je ein Test, der den Fehler zeigt.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as rawApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { validateLesson, blockedSource } from "../src/schema.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, startStepwise, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-03T10:00:00Z");
async function boot({ lessons = { l1: { ...sampleLesson(), id: "l1" } }, settings = {}, sample = fakeSample([]), db = fakeDb(), caps = {}, hash = "" } = {}) {
  for (const [id, l] of Object.entries(lessons)) db.data.set(`lessons/${id}`, l);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings, ...(db.data.get("settings/main") ?? {}) });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  await startStepwise(rawApp, { claude: { use: async (n) => ({ db, sample, ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const doc = win.document, $ = (s) => doc.querySelector(s), $$ = (s) => [...doc.querySelectorAll(s)];
  const open = async (id = "l1") => { await waitFor(() => $(`svg.map [data-id="${id}"]`)); $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#steps button")); };
  return { win, doc, db, $, $$, open };
}

// Lektion, wie sie der Recherche-Task speichert: nicht durch validateLesson gegangen (ohne colSpan, language, demo …)
const rawLesson = () => ({ id: "l1", title: "AVD", topic: "AVD", status: "quick", steps: [
  { title: "Weg", scene: { elements: [{ type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" },
    { type: "box", id: "s", col: 2, row: 0, label: "Session Host" }, { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] },
    lines: [{ text: "Der Benutzer kommt über das Gateway auf den Session Host.", reveal: ["u", "g", "a1", "s", "a2"] }] },
  { title: "Zwei", scene: { elements: [{ type: "box", id: "k", col: 0, row: 0, label: "K" }] }, lines: [{ text: "K." }] }] });
const answer = JSON.stringify({ steps: [{ title: "Warum es dauert", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "VHDX einhängen" }, { type: "arrow", id: "b1", from: "s", to: "n1" }] },
  lines: [{ text: "Beim Anmelden hängt der Session Host das Profil ein.", reveal: ["n1", "b1"], focus: "s" }] }] });

test("P16-C1: «Als Abzweigung anhängen» klappt auch bei einer Lektion, die nicht in der Form von validateLesson gespeichert ist (Recherche-Task)", async () => {
  assert.notDeepEqual(validateLesson(rawLesson()).lesson.steps, rawLesson().steps, "Voraussetzung: validateLesson ergänzt etwas");
  const a = await boot({ lessons: { l1: rawLesson() }, sample: fakeSample([answer], { board: true }) });
  await a.open();
  a.$("#steps button").click();
  a.$("#ask-input").value = "Warum dauert die Anmeldung?"; a.$('[data-act="ask-send"]').click();
  await waitFor(() => a.$("#draft-bar"));
  a.$('[data-act="branch-keep"]').click();
  await waitFor(() => a.db.data.get("lessons/l1").steps.length === 3 || /inzwischen geändert/.test(a.doc.body.textContent));
  assert.doesNotMatch(a.doc.body.textContent, /inzwischen geändert/);
  assert.equal(a.db.data.get("lessons/l1").steps[1].title, "Warum es dauert");
});

test("P16-C1b: ein Störfall zur aktuellen Fassung kommt in die Runde, auch wenn die Lektion nicht in der Form von validateLesson gespeichert ist", async () => {
  const { planRound } = await import("../src/round.js");
  const sig = (x) => { const t = JSON.stringify(x.steps); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${h >>> 0}.${t.length}`; }; // wie app.js: kurze Prüfsumme der Schritte
  assert.notEqual(sig(rawLesson()), sig(validateLesson(rawLesson()).lesson), "Voraussetzung: die beiden Formen unterscheiden sich");
  const raw = { ...rawLesson(), practice: { pitfalls: [{ symptom: "S", cause: "C", fix: "F" }] } };
  const inc = { step: 0, situation: "S", rounds: [{ question: "Q", options: [{ label: "a", el: "", finding: "", verdict: "cause", explain: "x" }, { label: "b", el: "", finding: "", verdict: "ok", explain: "y" }] }], cause: "C" };
  const extras = { l1: { incident: inc, incidentSig: sig(validateLesson(raw).lesson) } }; // aids-view speichert die Kennung der gezeigten (geprüften) Fassung
  const tasks = planRound({ lessons: [raw], progress: { l1: { seen: [0], lastVisit: "x" } }, extras, now: NOW, rnd: () => 0, signature: sig });
  assert.ok(tasks.some((t) => t.kind === "incident"), JSON.stringify(tasks.map((t) => t.kind)));
});

// ---------- Daten, Speicher und Sprache ----------
test("P16-A1: «Neu erzeugen» und «Gründlich recherchieren» behalten die Sprache der Lektion (nicht die für neue Lektionen)", async () => {
  for (const [lessonLang, setLang] of [["de", "en"], ["en", "de"]]) {
    const prompts = [];
    const sample = async (p) => { prompts.push(typeof p === "string" ? p : JSON.stringify(p)); return { text: JSON.stringify({ ...sampleLesson(), language: lessonLang }) }; };
    const a = await boot({ lessons: { l1: { ...sampleLesson(), id: "l1", language: lessonLang } }, sample, settings: { language: setLang, uiLanguage: setLang } });
    await a.open();
    a.$('[data-act="regenerate"]').click(); a.$('[data-act="regenerate-confirm"]').click();
    await waitFor(() => prompts.length);
    assert.ok(prompts[0].includes(`"language": "${lessonLang}",\n  "steps"`), `Neu erzeugen, Lektion ${lessonLang}`); // die Vorlage im Auftrag nennt die Sprache (generate.js)
    const b = await boot({ lessons: { l1: { ...sampleLesson(), id: "l1", language: lessonLang } }, settings: { language: setLang, uiLanguage: setLang } });
    await b.open();
    b.$('[data-act="research"]').click();
    await waitFor(() => [...b.db.data.keys()].some((k) => k.startsWith("queue/")));
    const q = [...b.db.data.entries()].find(([k]) => k.startsWith("queue/"))[1];
    assert.equal(q.language, lessonLang, `Recherche, Lektion ${lessonLang}`);
  }
});

test("P16-A2: eigene Abzweigungen gehen nicht durch «Gründlich recherchieren» verloren", async () => {
  // a) Lektion mit eigener Abzweigung: «Gründlich recherchieren» ersetzt sie nicht ungefragt
  const withBranch = validateLesson({ ...rawLesson(), steps: [...rawLesson().steps.slice(0, 1), { title: "Antwort", builds: true, branch: { question: "Warum?", id: "k1" }, scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "N" }] }, lines: [{ text: "Darum.", reveal: ["n1"] }] }, rawLesson().steps[1]] }).lesson;
  // Seit 9.12.2026 (Entscheid Guy): der Knopf ist da, fragt aber zuerst nach und sichert die Lektion (ganze-lektion-recherche.test.js); ohne Bestätigen kein Auftrag
  const a = await boot({ lessons: { l1: { ...withBranch, id: "l1" } } });
  await a.open();
  assert.equal(a.$('[data-act="research"]').hidden, false);
  a.$('[data-act="research"]').click(); await waitFor(() => a.$("#whole-confirm"));
  assert.equal([...a.db.data.keys()].some((k) => k.startsWith("queue/")), false, "kein Auftrag ohne Bestätigen");
  // b) wartet eine Recherche, lässt sich keine Abzweigung anhängen (wie «Bild hinzufügen»)
  const db = fakeDb(); db.data.set("queue/q1", { id: "q1", type: "research", lessonId: "l1", topic: "AVD", status: "open", createdAt: NOW.toISOString() });
  const b = await boot({ db, lessons: { l1: rawLesson() }, sample: fakeSample([answer], { board: true }) });
  await b.open();
  b.$("#steps button").click();
  b.$("#ask-input").value = "Warum?"; b.$('[data-act="ask-send"]').click();
  await waitFor(() => b.$("#draft-bar"));
  b.$('[data-act="branch-keep"]').click();
  await waitFor(() => /läuft eine Recherche/.test(b.doc.body.textContent));
  assert.match(b.doc.body.textContent, /Speichere die Antwort stattdessen als Notiz/, "ein Rat, der danach auch klappt (Nachprüfung 16: «danach anhängen» scheitert, wenn die Recherche die Lektion ersetzt hat)");
  assert.equal(b.db.data.get("lessons/l1").steps.length, 2, "nichts angehängt");
});

test("P16-A3: ein hängendes Speichern der Einstellungen blockiert spätere Speicherungen und das Lesen nicht", async (t) => {
  const db = fakeDb(); db.data.set("settings/main", { theme: "chalk" });
  const orig = db.doc.bind(db); let armed = true;
  db.doc = (path) => { const ref = orig(path); if (path !== "settings/main") return ref;
    return { ...ref, update: (v) => { if (armed) { armed = false; return new Promise(() => {}); } return ref.update(v); } }; };
  const s = createStore(db, { now: () => NOW });
  const first = s.patchSettings({ theme: "light" }); first.catch(() => {}); // hängt für immer
  const second = s.patchSettings({ rate: 1.15 });
  const r = await Promise.race([second.then(() => "ok", () => "fehler"), new Promise((res) => { const x = setTimeout(() => res("hängt"), 9000); t.after(() => clearTimeout(x)); })]);
  assert.equal(r, "ok", "das zweite Speichern kommt durch");
  assert.equal(db.data.get("settings/main").rate, 1.15);
  await assert.rejects(first, (e) => e.code === "timeout", "das hängende meldet ein Zeitlimit");
  assert.equal((await s.readSettings()).rate, 1.15);
});

test("P16-A4: scheitert das Löschen der Lektion, bleiben Notizen, eigene Karten und Fortschritt", async () => {
  const db = fakeDb(); const s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("extras/l1", { notes: [{ id: "n1", step: 0, question: "Q?", answer: "A.", at: NOW.toISOString() }] });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], cards: { c_0000000a: { box: 3, due: NOW.toISOString() } } });
  const orig = db.doc.bind(db);
  db.doc = (path) => { const ref = orig(path); return path === "lessons/l1" ? { ...ref, delete: async () => { throw { code: "unavailable" }; } } : ref; };
  await assert.rejects(s.deleteLesson("l1"));
  assert.ok(db.data.has("lessons/l1"));
  assert.ok(db.data.has("extras/l1"), "Notizen und eigene Karten bleiben");
  assert.ok(db.data.has("progress/l1"), "Kartenstand und gesehene Schritte bleiben");
  db.doc = orig;
  await s.deleteLesson("l1"); // klappt es, ist alles weg
  for (const k of ["lessons/l1", "extras/l1", "progress/l1"]) assert.equal(db.data.has(k), false, k);
});

test("P16-A5: Sperrliste: wikipedia.com, AMP-Cache, Google Übersetzer und Reddit-Nebenadressen zählen nie als Beleg", () => {
  for (const u of ["https://en.wikipedia.com/wiki/X", "https://wikipedia.com/wiki/X", "https://en-m-wikipedia-org.cdn.ampproject.org/c/s/en.m.wikipedia.org/wiki/X",
    "https://www-reddit-com.cdn.ampproject.org/c/s/www.reddit.com/r/x", "https://translate.google.com/translate?u=https://en.wikipedia.org/wiki/X&hl=de",
    "https://translate.google.com/translate?u=https%3A%2F%2Fwww.reddit.com%2Fr%2Fx", "https://www.redditmedia.com/x", "https://reddit.app.link/abc"]) assert.equal(blockedSource(u), true, u);
  for (const u of ["https://learn.microsoft.com-de.cdn.ampproject.org/c/s/learn.microsoft.com/x", "https://translate.google.com/translate?u=https://learn.microsoft.com/x", "https://learn.microsoft.com/x"]) assert.equal(blockedSource(u), false, u);
});

// ---------- Lernen, Üben und Barrierefreiheit ----------
async function learnBoot(extra = {}) {
  const db = fakeDb();
  for (const id of ["l1", "hp"]) db.data.set("progress/" + id, { lessonId: id, seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" });
  return boot({ db, lessons: { l1: { ...sampleLesson(), id: "l1" }, hp: { ...sampleLesson(), id: "hp", title: "Host Pool", topic: "Host Pool" } }, settings: { purpose: "learn" }, ...extra });
}
test("P16-B1: Fünf-Minuten-Runde: beim Öffnen liegt der Fokus auf «Runde starten», nach «Zur Wandtafel» wieder auf «5-Minuten-Runde»", async () => {
  const a = await learnBoot();
  await waitFor(() => a.$('[data-act="round"]'));
  const go = a.$('[data-act="round"]'); go.focus(); go.click();
  await waitFor(() => a.$('[data-act="round-start"]'));
  assert.equal(a.doc.activeElement, a.$('[data-act="round-start"]'));
  const out = a.$('[data-act="round-exit"]'); out.focus(); out.click();
  await waitFor(() => a.$('[data-act="round"]') && a.doc.activeElement !== a.doc.body);
  assert.equal(a.doc.activeElement, a.$('[data-act="round"]'));
});

test("P16-B2: ein Neuzeichnen der Wandtafel lässt den Fokus auf «N Lektionen zeigen» in «Heute»", async () => {
  const a = await learnBoot();
  await waitFor(() => a.$("#due summary"));
  a.$("#due summary").focus();
  await a.db.doc("lessons/hp").set({ ...a.db.data.get("lessons/hp"), title: "Host Pool (neu)" }); // ein anderes Fenster oder der Task schreibt
  await waitFor(() => /Host Pool \(neu\)/.test(a.doc.body.textContent));
  await waitFor(() => a.doc.activeElement === a.$("#due summary"));
});

test("P16-B3: wird der fokussierte Reiter gesperrt (Schritt ohne Befehle), geht der Fokus auf den gewählten Reiter", async () => {
  const { createTabs } = await import("../src/tabs.js");
  const doc = makeDom().window.document;
  const h = (tag, props = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === null || v === undefined) continue; if (k === "text") n.textContent = v; else if (k === "onclick") n.onclick = v; else n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const tabs = createTabs(h, [["text", "Erklärung"], ["commands", "Befehle"]]);
  doc.body.append(tabs.bar, tabs.panel("text", h("p", { text: "x" })), tabs.panel("commands", h("p", { text: "y" })));
  tabs.pick("commands", { focus: true });
  assert.equal(doc.activeElement.id, "tab-commands");
  tabs.enable("commands", false); // nächster Schritt ohne Befehle
  assert.equal(doc.activeElement.id, "tab-text", "der Fokus geht mit (im Browser fiele er sonst auf die Seite)");
  tabs.enable("commands", true); tabs.enable("commands", false); // ohne Fokus darauf: niemandem den Fokus wegnehmen
  assert.equal(doc.activeElement.id, "tab-text");
});

test("P16-B4: Lektionsinhalte in Üben, Notizen, Karteikarten und Runde tragen die Sprache der Lektion (Vorleseprogramme)", async () => {
  const { keepLang } = await import("../src/content-lang.js");
  const doc = makeDom().window.document;
  const root = doc.createElement("div"); doc.body.appendChild(root);
  const p = (text, attrs = {}) => { const e = doc.createElement("p"); e.textContent = text; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const q = p("What is a host pool?", { translate: "no" }), ui = p("Bedienung"), own = p("Eigene Seite", { translate: "no", lang: "de" });
  root.append(q, ui, own);
  keepLang(root, "en");
  assert.equal(q.getAttribute("lang"), "en");
  assert.equal(ui.hasAttribute("lang"), false, "Bedienung bleibt in der Sprache der Oberfläche");
  assert.equal(own.getAttribute("lang"), "de", "eine eigene Angabe bleibt");
  const later = p("Later", { translate: "no" }); root.appendChild(later); // später gezeichnet (z. B. nächste Frage)
  await waitFor(() => later.getAttribute("lang") === "en");
  // in der App: englische Lektion, deutsche Oberfläche; Notiz und Karteikarten
  const db = fakeDb();
  db.data.set("extras/l1", { notes: [{ id: "n1", step: 0, stepTitle: "", question: "What is it?", answer: "It is.", at: NOW.toISOString() }] });
  const en = { ...sampleLesson(), id: "l1", language: "en" };
  en.cards = en.cards.map((c) => ({ front: typeof c.front === "string" ? c.front : c.front.text, back: typeof c.back === "string" ? c.back : c.back.text })); // ohne eigene Sprache: gilt die der Lektion
  const a = await boot({ db, lessons: { l1: en } });
  await a.open();
  await waitFor(() => a.$$(".note [translate='no']").length);
  const notes = a.$$(".note [translate='no']");
  assert.ok(notes.every((n) => n.closest("[lang]")?.getAttribute("lang") === "en"), "Notiz");
  a.win.location.hash = "#karten"; await waitFor(() => a.$("#card-edit"));
  const cards = a.$$("#view [translate='no']");
  const off = cards.filter((n) => n.closest("[lang]")?.getAttribute("lang") !== "en").map((n) => `${n.tagName}.${n.className}:${n.closest("[lang]")?.getAttribute("lang")}:${n.textContent.slice(0, 20)}`);
  assert.ok(cards.length && !off.length, `Karteikarten: ${off.join(" | ")}`);
});

test("P16-B4b: Fünf-Minuten-Runde: jede Aufgabe trägt die Sprache ihrer Lektion", async () => {
  const { showRound } = await import("../src/round.js");
  const win = makeDom(); const doc = win.document; const view = doc.createElement("main"); doc.body.appendChild(view);
  const h = (tag, props = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === null || v === undefined || v === false) continue; if (k === "text") n.textContent = v; else if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? "" : String(v)); } for (const c of kids) if (c) n.append(c); return n; };
  const en = { ...rawLesson(), language: "en" };
  showRound({ h, doc, view, store: { rateCard: async () => {} }, now: () => NOW }, [{ kind: "trouble", lesson: en, pitfall: { symptom: "Login is slow", cause: "Storage far away", fix: "Use private link" } }, { kind: "trouble", lesson: rawLesson(), pitfall: { symptom: "Anmeldung langsam", cause: "Speicher weit weg", fix: "Privater Zugang" } }], { onExit() {} });
  view.querySelector('[data-act="round-start"]').click();
  await waitFor(() => [...view.querySelectorAll("#round [translate='no']")].some((n) => n.getAttribute("lang") === "en"));
  view.querySelector('[data-act="round-next"], [data-act="round-skip"]').click();
  await waitFor(() => /Anmeldung langsam/.test(view.textContent));
  const de = [...view.querySelectorAll("#round [translate='no']")].filter((n) => /Anmeldung/.test(n.textContent));
  assert.ok(de.length && de.every((n) => n.closest("[lang]")?.getAttribute("lang") === "de"));
});

test("P16-B5: Karteikarten: Umdrehen, nächste Karte und Weiterblättern werden in einer Statuszeile angesagt (englisch übersetzbar)", async () => {
  const { renderReview, renderCards } = await import("../src/cards.js");
  const { lookup } = await import("../src/i18n.js");
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const doc = makeDom().window.document;
  const cards = [{ front: { text: "What is A?", language: "en" }, back: { text: "A is a.", language: "en" } }, { front: { text: "What is B?", language: "en" }, back: { text: "B is b.", language: "en" } }];
  const el = doc.createElement("div"); doc.body.appendChild(el);
  renderReview(el, cards, { due: [0, 1] });
  const live = () => el.querySelector("[role='status'].sr-only");
  assert.ok(live(), "Statuszeile da");
  assert.equal(live().textContent, "", "beim ersten Zeigen keine Ansage (Nachprüfung 16)");
  const card = el.querySelector("button.card");
  // über «Antwort zeigen»: der Fokus springt auf die Karte, das Vorleseprogramm liest sie – keine zweite Ansage
  const rv = el.querySelector('[data-act="review-reveal"]'); rv.focus(); rv.click();
  assert.equal(doc.activeElement, card); assert.equal(live().textContent, "", "keine doppelte Ansage");
  // Fokus schon auf der Karte (Tastatur: G): nur ihr Name änderte sich – jetzt ansagen
  el.querySelector('[data-act="review-known"]').click();
  assert.match(live().textContent, /Vorderseite: What is B\?/);
  assert.equal(live().querySelector("[translate='no']").getAttribute("lang"), "en");
  card.click(); // umdrehen auf der Karte selbst
  assert.match(live().textContent, /Rückseite: B is b\./);
  const box = doc.createElement("div"); doc.body.appendChild(box);
  renderCards(box, cards);
  [...box.querySelectorAll("button")].find((b) => b.textContent === "Weiter").click();
  const st = box.querySelector("[role='status'].sr-only");
  assert.match(st.textContent, /Karte 2 von 2/); assert.match(st.textContent, /What is B\?/);
  for (const t of ["Vorderseite:", "Rückseite:"]) assert.ok(lookup(EN, EN_PATTERNS, t), t);
});

test("P16-B7/B8: «Weg zeigen» meldet von Anfang an, dass es aufklappt; zwei kleine Tafeln haben keine gleiche id", async () => {
  const { routePart } = await import("../src/route.js");
  const { miniBoard } = await import("../src/board-mini.js");
  const doc = makeDom().window.document;
  const h = (tag, props = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === null || v === undefined || v === false) continue; if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, String(v)); } for (const c of kids) if (c) n.append(c); return n; };
  const part = routePart({ h, doc, sample: async () => ({ text: "{}" }), store: {}, state: {}, allLessons: () => [], messageOf: String, clearMode: () => false, contentLanguage: () => "de" }, { parts: () => null });
  const btn = [part.button, part.el, part.box].filter(Boolean).flatMap((x) => (x.matches?.('[data-act="route"]') ? [x] : [...(x.querySelectorAll?.('[data-act="route"]') ?? [])]))[0];
  assert.ok(btn, "Knopf «Weg zeigen»");
  assert.equal(btn.getAttribute("aria-expanded"), "false");
  const scene = { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: "b", col: 2, row: 0, label: "B" }, { type: "arrow", id: "p", from: "a", to: "b" }] };
  doc.body.append(miniBoard(doc, scene, "Tafel 1"), miniBoard(doc, scene, "Tafel 2"));
  const ids = [...doc.querySelectorAll("[id]")].map((n) => n.id);
  assert.equal(new Set(ids).size, ids.length, `doppelte ids: ${ids.join(", ")}`);
  for (const line of doc.querySelectorAll("line[marker-end]")) { const id = /url\(#(.+)\)/.exec(line.getAttribute("marker-end"))[1]; assert.ok(line.ownerSVGElement.querySelector(`#${id}`), "die Pfeilspitze gehört zur eigenen Tafel"); }
});

// ---------- Stimme und Hinweisbänder ----------
test("P16-C4: Probehören, das die Plattform ablehnt (invalid_argument), endet sofort mit dem Hinweis fürs Probehören", async () => {
  const { createVoice } = await import("../src/voice.js");
  const { fakeTts, fakeSynth, FakeUtterance, noWait: nw } = await import("./fakes.js");
  const notes = [];
  const v = createVoice({ tts: fakeTts({ fail: "invalid_argument" }), synth: fakeSynth(), Utterance: FakeUtterance, mode: "claude", wait: nw, onNotice: (c) => notes.push(c) });
  const r = await v.speak([{ text: "So klingt diese Stimme.", language: "de" }], { mode: "claude", probe: true });
  assert.deepEqual(notes, ["probe"], "kein Hinweis für eine Lektion («Er läuft ohne Ton weiter»)");
  assert.notEqual(r, "done");
});

test("P16-C2/C3: ein Hinweisband schliessen lässt den Fokus in der Seite; das Stimmen-Band verschwindet beim Wechsel der Ansicht", async () => {
  const { fakeTts } = await import("./fakes.js");
  const a = await boot({ hash: "#profil", caps: { tts: fakeTts({ fail: "rate_limited" }) } });
  await waitFor(() => a.$('[data-act="preview-claude-voice"]'));
  a.$('[data-act="preview-claude-voice"]').click();
  await waitFor(() => a.$("#voice-band"));
  const close = a.$("#voice-band button"); close.focus(); close.click();
  assert.equal(a.$("#voice-band"), null);
  assert.ok(a.doc.activeElement && a.doc.activeElement !== a.doc.body, "Fokus nicht auf der Seite");
  a.$('[data-act="preview-claude-voice"]').click();
  await waitFor(() => a.$("#voice-band"));
  a.win.location.hash = "#karte";
  await waitFor(() => a.$("svg.map"));
  assert.equal(a.$("#voice-band"), null, "der Hinweis gehörte zu den Einstellungen");
});

test("P16-K1: Erzählmodus: die Pfeilspitze erscheint mit dem fertigen Strich (im Browser gemessen: vorher 32 Bilder mit Spitze ohne Strich)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.el-arrow\.draw \.stroke \{ animation: draw var\(--draw-ms, \.6s\) linear var\(--draw-wait, 0s\) backwards, draw-head var\(--draw-ms, \.6s\) linear var\(--draw-wait, 0s\) backwards; \}/);
  assert.match(css, /@keyframes draw-head \{ from, 95% \{ marker-end: none; \} \}/);
  // nur im Erzählmodus mit Bewegung: in den ruhigen Modi gibt es keine Animation, die Spitze steht sofort
  const rule = css.split("\n").find((l) => l.includes("draw-head var("));
  assert.match(rule, /prefers-reduced-motion: no-preference\) \{ :root:not\(\.calm\)/);
});

// ---------- Nachprüfung ----------
test("P16-N-I1: nach der Runde wird der Fokus erst gesetzt, wenn «Heute» sichtbar ist (im Browser wirkt focus() in einem verborgenen Bereich nicht)", async () => {
  const a = await learnBoot();
  await waitFor(() => a.$('[data-act="round"]'));
  const proto = a.win.HTMLElement.prototype, real = proto.focus, inHidden = [];
  proto.focus = function (...x) { if (this.closest?.("[hidden]")) { inHidden.push(this.getAttribute("data-act")); return; } return real.apply(this, x); }; // wie Chrome
  try {
    a.$('[data-act="round"]').focus(); a.$('[data-act="round"]').click();
    await waitFor(() => a.$('[data-act="round-exit"]'));
    a.$('[data-act="round-exit"]').click();
    await waitFor(() => a.$('[data-act="round"]'));
    await waitFor(() => a.doc.activeElement === a.$('[data-act="round"]'));
  } finally { proto.focus = real; }
  assert.deepEqual(inHidden, [], "kein Fokus in einem verborgenen Bereich");
});

test("P16-N-I2: auch mit englischer Oberfläche bleibt der Fokus auf «Show 2 lessons», wenn die Wandtafel neu zeichnet", async () => {
  const a = await learnBoot({ settings: { purpose: "learn", uiLanguage: "en" } });
  await waitFor(() => a.$("#due summary") && a.$("#due summary").textContent === "Show 2 lessons");
  a.$("#due summary").focus();
  await a.db.doc("lessons/hp").set({ ...a.db.data.get("lessons/hp"), title: "Host Pool (new)" });
  await waitFor(() => /Host Pool \(new\)/.test(a.doc.body.textContent));
  await waitFor(() => a.doc.activeElement === a.$("#due summary"));
});

test("P16-N-M1: kommt ein abgelaufenes Speichern der Einstellungen spät doch an, gilt danach wieder der neuere Wert", async () => {
  const db = fakeDb(); db.data.set("settings/main", { rate: 1 });
  const orig = db.doc.bind(db); let armed = true, landed = false;
  db.doc = (path) => { const ref = orig(path); if (path !== "settings/main") return ref;
    return { ...ref, update: (v) => { if (armed) { armed = false; return new Promise((res) => setTimeout(() => { landed = true; res(ref.update(v)); }, 6000)); } return ref.update(v); } }; };
  const s = createStore(db, { now: () => NOW });
  const first = s.patchSettings({ rate: 1.2 }); first.catch(() => {});
  await s.patchSettings({ rate: 1.4 });
  assert.equal(db.data.get("settings/main").rate, 1.4);
  await waitFor(() => landed, { timeout: 8000 }); // das alte Schreiben (1.2) landet spät doch
  await waitFor(() => db.data.get("settings/main").rate === 1.4, { timeout: 3000 }); // der neuere Wunsch gilt wieder
});

test("P16-N-M2: Inhalte anderer Lektionen in der Lektionsansicht tragen deren Sprache (Rückverweis-Chip, Auswahl im Vergleich)", async () => {
  const en = { ...sampleLesson(), id: "l1", title: "Host Pools", topic: "Host Pools", language: "en" };
  const de = { ...sampleLesson(), id: "l2", title: "Anmeldung am Server", topic: "Anmeldung", language: "de", next: [{ topic: "Host Pools", why: "weil" }] };
  const a = await boot({ lessons: { l1: en, l2: de }, sample: fakeSample([]) });
  await a.open("l1");
  await waitFor(() => a.$("#backlinks .chip"));
  assert.equal(a.$("#backlinks .chip").getAttribute("lang"), "de", "Chip der deutschen Lektion");
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/compare.js", import.meta.url), "utf8");
  assert.match(src, /h\("option", \{ value: l\.id, text: String\(l\.title \?\? ""\), translate: "no", lang: lessonLang\(l\) \}\)/, "Auswahl im Vergleich");
  const wi = readFileSync(new URL("../src/what-if.js", import.meta.url), "utf8");
  assert.doesNotMatch(wi, /translate: "no", text: names\.length \? `\$\{tr\("Gewählt:"\)\}/, "«Gewählt:» ist Bedienungstext, nicht Lektionsinhalt");
});

test("P16-N-M5: nie eine gelöschte Lektion mit einem wartenden Auftrag (der Task verbrauchte dafür einen ganzen Lauf)", async () => {
  const db = fakeDb(); const s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("queue/q1", { id: "q1", type: "refresh", lessonId: "l1", topic: "AVD", status: "open", createdAt: NOW.toISOString() });
  const orig = db.doc.bind(db);
  db.doc = (path) => { const ref = orig(path); return path === "queue/q1" ? { ...ref, delete: async () => { throw { code: "unavailable" }; } } : ref; };
  await s.deleteLesson("l1").catch(() => {});
  assert.ok(db.data.has("lessons/l1") || !db.data.has("queue/q1"), "Lektion weg, Auftrag noch da");
});

test("P16-N-M6: Sperrliste: Google Übersetzer mit Länder-Domain und Google-AMP-Adressen", () => {
  for (const u of ["https://translate.google.de/translate?u=https://en.wikipedia.org/wiki/X", "https://translate.google.ch/translate?sl=en&u=https%3A%2F%2Fwww.reddit.com%2Fr%2Fx",
    "https://www.google.com/amp/s/www.reddit.com/r/x", "https://www.google.de/amp/s/en.m.wikipedia.org/wiki/X",
    "https://www.google.com/search?q=reddit" /* Trefferliste: seit der fünfzehnten Prüfung (A-1) kein Beleg */]) assert.equal(blockedSource(u), true, u);
  for (const u of ["https://translate.google.de/translate?u=https://learn.microsoft.com/x", "https://www.google.com/amp/s/learn.microsoft.com/x", "https://www.google.com/search/howsearchworks/?q=reddit"]) assert.equal(blockedSource(u), false, u);
});

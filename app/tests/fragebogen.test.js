// Fragebogen «Was du schon kannst» (6.12.2026, Mockup von Guy freigegeben).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { createStore } from "../src/store.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { buildProfile, mergeText, cleanAnswers, readAnswers, emptyAnswers, areasOf } from "../src/profile-quiz.js";
import { findActions } from "../src/quick-open.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");

async function boot({ settings = {}, hash = "" } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: `https://x.test/${hash}` });
  const sample = fakeSample([]);
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, sample, doc: win.document, db, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)], saved: () => db.data.get("settings/main") };
}
const press = (app, key, opts = {}) => app.doc.activeElement.dispatchEvent(new app.win.KeyboardEvent("keydown", { key, bubbles: true, ...opts }));
const pick = (app, name) => app.$$("#profile-quiz [data-pick]").find((b) => b.getAttribute("data-pick") === name).click();
const act = (app, a) => app.$(`#profile-quiz [data-act="${a}"]`).click();
// Alle fünf Fragen: Consultant, Citrix (sehr gut) und Azure (Grundlagen) plus FSLogix, Kochen plus Velofahren, «Rein technisch»
function answerAll(app) {
  pick(app, "Consultant"); act(app, "pq-next");
  pick(app, "Citrix"); pick(app, "Azure");
  const extra = app.$("#pq-areas-extra"); extra.value = "FSLogix"; extra.dispatchEvent(new app.win.Event("input")); act(app, "pq-next");
  const lv = app.$$("#profile-quiz .pq-level");
  assert.deepEqual(lv.map((f) => f.querySelector("legend").textContent), ["Citrix", "Azure", "FSLogix"]);
  lv[0].querySelector('input[value="expert"]').click(); lv[1].querySelector('input[value="basic"]').click(); act(app, "pq-next");
  pick(app, "Kochen"); const h = app.$("#pq-hobbies-extra"); h.value = "Velofahren, kochen"; h.dispatchEvent(new app.win.Event("input")); act(app, "pq-next");
  app.$('#profile-quiz input[value="technical"]').click(); act(app, "pq-next");
}

// ---------- Text bauen ----------
test("Fragebogen: Antworten werden zu Vorwissen und Interessen, gruppiert nach Stufe, ohne Doppelte; die Art setzt den Schalter", () => {
  const a = { ...emptyAnswers(), role: "Consultant", areas: ["Citrix", "Azure"], areasExtra: "FSLogix, citrix", levels: { Citrix: "expert", Azure: "basic" }, hobbies: ["Kochen"], hobbiesExtra: "Velofahren; kochen", style: "compare" };
  assert.deepEqual(areasOf(a), ["Citrix", "Azure", "FSLogix"]);
  assert.deepEqual(buildProfile(a), { profile: "Consultant. Sehr gut: Citrix. Grundlagen: Azure. Kennt: FSLogix", interests: "Kochen, Velofahren", profileOn: true });
  assert.deepEqual(buildProfile({ ...a, style: "technical" }, "en"), { profile: "Consultant. Very good: Citrix. Basics: Azure. Knows: FSLogix", interests: "Cooking, Cycling", profileOn: false });
  assert.equal("profileOn" in buildProfile({ ...a, style: "" }), false); // nicht beantwortet: der Schalter bleibt, wie er ist
  assert.deepEqual(buildProfile(emptyAnswers()), { profile: "", interests: "" });
  assert.equal(buildProfile({ ...emptyAnswers(), role: "other", roleOther: "x".repeat(900) }).profile.length, 80);
});

test("Fragebogen: «Ergänzen» hängt nur Neues an; gekürzt auf 500 Zeichen", () => {
  assert.equal(mergeText("Citrix-/FSLogix-Admin", "Consultant. Sehr gut: Citrix", ". "), "Citrix-/FSLogix-Admin. Consultant. Sehr gut: Citrix");
  assert.equal(mergeText("Citrix-/FSLogix-Admin.", "citrix-/fslogix-admin", ". "), "Citrix-/FSLogix-Admin.");
  assert.equal(mergeText("Kochen", "kochen, Velofahren", ", "), "Kochen, Velofahren");
  assert.equal(mergeText("", "Wandern", ", "), "Wandern");
  assert.equal(mergeText("Lesen", "", ", "), "Lesen");
  assert.equal(mergeText("a".repeat(490), "Neues Gebiet", ". ").length, 500);
  // Eintrag für Eintrag: ein Gebiet unter anderer Stufe kommt nicht doppelt; ein Wortteil zählt nicht als vorhanden
  assert.equal(mergeText("Consultant. Sehr gut: Citrix, Azure", "Consultant. Im Alltag: Citrix, Azure, Linux. Kennt: FSLogix", ". "), "Consultant. Sehr gut: Citrix, Azure. Im Alltag: Linux. Kennt: FSLogix");
  assert.equal(mergeText("Musiktheorie, Kochen", "Musik, kochen", ", "), "Musiktheorie, Kochen, Musik");
});

test("Fragebogen: gespeicherte Antworten gelten nur in bekannter Form (auch aus einer Sicherung)", async () => {
  assert.equal(cleanAnswers(null), null); assert.equal(cleanAnswers([1]), null); assert.equal(cleanAnswers("x"), null);
  const c = cleanAnswers({ role: "Chef", roleOther: 5, areas: ["Citrix", 3, "citrix", "<b>"], levels: { Citrix: "expert", Linux: "expert", "<b>": "god" }, hobbies: "Kochen", style: "laut", evil: true });
  assert.deepEqual(c, { ...emptyAnswers(), areas: ["Citrix", "<b>"], levels: { Citrix: "expert" } });
  // Sicherung einlesen: profileQuiz bereinigt, Unsinn verworfen
  const a = createStore(fakeDb());
  await a.patchSettings({ profileQuiz: JSON.stringify({ role: "Consultant", areas: ["Citrix"], levels: { Citrix: "daily" }, junk: 1 }), profileAsk: false });
  const dump = JSON.parse(JSON.stringify(await a.exportAll()));
  const b = createStore(fakeDb());
  await b.importAll(dump);
  const s = await b.getSettings();
  assert.deepEqual(readAnswers(s.profileQuiz), { ...emptyAnswers(), role: "Consultant", areas: ["Citrix"], levels: { Citrix: "daily" } });
  assert.equal(JSON.parse(s.profileQuiz).junk, undefined);
  assert.equal(s.profileAsk, false);
  const c2 = createStore(fakeDb());
  await c2.importAll({ ...dump, settings: { ...dump.settings, profileQuiz: "{kaputt" } });
  assert.equal((await c2.getSettings()).profileQuiz, "");
  assert.equal(readAnswers(["x"]), null); assert.equal(readAnswers("x".repeat(30000)), null);
});

// ---------- Einladung auf der Wandtafel ----------
test("Einladung: steht in «Heute»; «Später» blendet sie bis zum nächsten Start aus, ohne zu speichern", async () => {
  const app = await boot();
  const box = app.$("#profile-invite");
  assert.ok(box && !box.hidden);
  assert.equal(box.parentElement, app.$("#today"));
  assert.ok(!app.$("#today").hidden);
  app.$('[data-act="profile-invite-later"]').focus();
  app.$('[data-act="profile-invite-later"]').click();
  await tick();
  assert.ok(app.$("#profile-invite").hidden);
  assert.equal(app.saved().profileAsk, undefined);
  assert.ok(app.doc.activeElement && app.doc.activeElement !== app.doc.body && !app.doc.activeElement.closest("[hidden]")); // Fokus nicht verloren
  const again = await boot();
  assert.ok(!again.$("#profile-invite").hidden);
});

test("Einladung: «Nicht mehr fragen» speichert das; ohne gespeicherte Einstellungen gibt es keine Einladung", async () => {
  const app = await boot();
  app.$('[data-act="profile-invite-never"]').click();
  await waitFor(() => app.saved().profileAsk === false);
  assert.ok(app.$("#profile-invite").hidden);
  const later = await boot({ settings: { profileAsk: false } });
  assert.ok(later.$("#profile-invite").hidden);
  // ohne Speicher: nichts anbieten (es liesse sich nichts übernehmen)
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  await startApp({ claude: { use: async () => null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  assert.ok(!win.document.querySelector("#profile-invite") || win.document.querySelector("#profile-invite").hidden);
});

// ---------- Fenster ----------
test("Fragebogen: fünf Fragen, dann Zusammenfassung; «Übernehmen» speichert Felder, Antworten und keine weitere Einladung", async () => {
  const app = await boot();
  app.$('[data-act="profile-invite-start"]').click();
  const dlg = app.$("#profile-quiz");
  assert.equal(dlg.getAttribute("role"), "dialog"); assert.equal(dlg.getAttribute("aria-modal"), "true");
  assert.equal(app.$("#pq-count").textContent, "Frage 1 von 5");
  assert.equal(app.doc.activeElement, app.$("#pq-title")); // die Frage wird vorgelesen
  assert.ok(app.$('[data-act="pq-back"]').disabled);
  answerAll(app);
  assert.equal(app.$("#pq-count").textContent, "Zusammenfassung");
  assert.equal(app.$("#pq-profile").value, "Consultant. Sehr gut: Citrix. Grundlagen: Azure. Kennt: FSLogix");
  assert.equal(app.$("#pq-interests").value, "Kochen, Velofahren");
  assert.equal(app.$("#pq-profile-on").checked, false); // «Rein technisch»
  assert.match(app.$("#profile-quiz .pq-body").textContent, /Bisher: «Citrix-\/FSLogix-Admin»/);
  app.$("#pq-interests").value = "Kochen, Velofahren, Jassen"; // änderbar
  act(app, "pq-take");
  await waitFor(() => app.saved().profileAsk === false);
  const s = app.saved();
  assert.equal(s.profile, "Consultant. Sehr gut: Citrix. Grundlagen: Azure. Kennt: FSLogix");
  assert.equal(s.interests, "Kochen, Velofahren, Jassen");
  assert.equal(s.profileOn, false);
  assert.equal(typeof s.profileQuiz, "string"); // flach gespeichert
  assert.deepEqual(readAnswers(s.profileQuiz).areas, ["Citrix", "Azure"]); assert.equal(readAnswers(s.profileQuiz).style, "technical");
  assert.match(app.$("#new-msg").textContent, /^Gespeichert/); // Vorleseprogramm erfährt es
  assert.equal(app.$("#profile-quiz"), null);
  assert.ok(app.$("#profile-invite").hidden);
  assert.ok(app.doc.activeElement && app.doc.activeElement !== app.doc.body);
});

test("Fragebogen: «Ergänzen» hängt an das Bisherige; «Verwerfen» speichert nur, dass nicht mehr gefragt wird", async () => {
  const app = await boot({ settings: { interests: "Lesen" } });
  app.$('[data-act="profile-invite-start"]').click();
  answerAll(app);
  act(app, "pq-add");
  await waitFor(() => app.saved().profileAsk === false);
  assert.equal(app.saved().profile, "Citrix-/FSLogix-Admin. Consultant. Sehr gut: Citrix. Grundlagen: Azure. Kennt: FSLogix");
  assert.equal(app.saved().interests, "Lesen, Kochen, Velofahren");
  const other = await boot();
  other.$('[data-act="profile-invite-start"]').click();
  answerAll(other);
  act(other, "pq-discard");
  await waitFor(() => other.saved().profileAsk === false);
  assert.equal(other.saved().profile, undefined); assert.equal(other.saved().profileQuiz, undefined);
  assert.equal(other.$("#profile-quiz"), null);
});

test("Fragebogen: Überspringen löscht die Antwort der Frage; Escape bricht ohne Speichern ab und die Einladung bleibt", async () => {
  const app = await boot();
  app.$('[data-act="profile-invite-start"]').click();
  pick(app, "Consultant"); act(app, "pq-skip");
  assert.equal(app.$("#pq-count").textContent, "Frage 2 von 5");
  act(app, "pq-back");
  assert.equal(app.$$('#profile-quiz [aria-pressed="true"]').length, 0);
  act(app, "pq-next"); act(app, "pq-next");
  assert.match(app.$("#profile-quiz .pq-body").textContent, /keine Gebiete gewählt/);
  // eigene Rolle statt Auswahl
  act(app, "pq-back"); act(app, "pq-back");
  const own = app.$("#pq-role-other"); own.value = "Teamleiter"; own.dispatchEvent(new app.win.Event("input"));
  for (let i = 0; i < 5; i++) act(app, "pq-next");
  assert.equal(app.$("#pq-profile").value, "Teamleiter");
  // Tab bleibt im Fenster
  app.$('[data-act="pq-take"]').focus(); press(app, "Tab");
  assert.ok(app.$("#profile-quiz").contains(app.doc.activeElement));
  press(app, "Escape");
  assert.equal(app.$("#profile-quiz"), null);
  await tick();
  assert.equal(app.saved().profileAsk, undefined); assert.equal(app.saved().profile, undefined);
  assert.ok(!app.$("#profile-invite").hidden);
  assert.equal(app.doc.activeElement, app.$('[data-act="profile-invite-start"]'));
});

test("Fragebogen in den Einstellungen: vorausgefüllt mit den letzten Antworten; «Übernehmen» füllt die Felder und speichert", async () => {
  const app = await boot({ hash: "#profil", settings: { profileAsk: false, profileQuiz: JSON.stringify({ role: "Support", areas: ["Linux"], levels: { Linux: "daily" }, hobbies: ["Musik"] }) } });
  await waitFor(() => app.$('[data-act="profile-quiz"]'));
  app.$('[data-act="profile-quiz"]').click();
  assert.equal(app.$('#profile-quiz [aria-pressed="true"]').getAttribute("data-pick"), "Support");
  for (let i = 0; i < 5; i++) act(app, "pq-next");
  assert.equal(app.$("#pq-profile").value, "Support. Im Alltag: Linux");
  act(app, "pq-take");
  await waitFor(() => app.$("#set-profile").value === "Support. Im Alltag: Linux"); // liest zuerst, was gespeichert ist (Prüfung 6)
  assert.equal(app.$("#set-interests").value, "Musik");
  await waitFor(() => app.saved().profile === "Support. Im Alltag: Linux" && app.saved().interests === "Musik");
  assert.equal(app.doc.activeElement, app.$('[data-act="profile-quiz"]'));
});

test("Fragebogen: Cmd+K findet ihn, wo der Knopf da ist; alle Texte haben eine englische Fassung", async () => {
  const app = await boot();
  assert.deepEqual(findActions(app.doc, "frageb").map((a) => a.title), ["Fragebogen ausfüllen"]);
  app.$('[data-act="profile-invite-start"]').click();
  answerAll(app);
  const en = (t) => lookup(EN, EN_PATTERNS, t);
  const texts = ["Frage 3 von 5", "Was ist deine Rolle?", "Welche Gebiete kennst du gut?", "Wie gut kennst du sie?", "Was machst du gerne in der Freizeit?", "Wie soll erklärt werden?", "Fragebogen ausfüllen",
    "Erzählst du kurz, was du schon kannst? Dann überspringen Lektionen Bekanntes und knüpfen an deine Hobbies an. 5 Fragen, rund 2 Minuten.", "Fragebogen starten", "Später", "Nicht mehr fragen",
    ...app.$$("#profile-quiz button, #profile-quiz label, #profile-quiz .meta span, #profile-quiz h2").map((n) => [...n.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join(" ").trim()).filter(Boolean)];
  for (const t of texts) if (!/^«/.test(t)) assert.ok(en(t), `ohne Englisch: ${t}`);
});

test("Fragebogen in den Einstellungen: Übernehmen wartet auf ein laufendes Speichern und überholt es nicht", async () => {
  const app = await boot({ hash: "#profil", settings: { profileAsk: false } });
  await waitFor(() => app.$('[data-act="profile-quiz"]'));
  // ein langsames Speichern läuft noch (eigener Text im Feld)
  const orig = app.db.doc;
  let release; const gate = new Promise((r) => { release = r; });
  app.db.doc = (path) => { const d = orig.call(app.db, path); if (path !== "settings/main") return d; return { ...d, set: async (v) => { await gate; return d.set(v); }, update: async (v) => { await gate; return d.update(v); } }; };
  const field = app.$("#set-profile"); field.value = "Eigener Text"; field.dispatchEvent(new app.win.Event("change", { bubbles: true }));
  await tick();
  app.$('[data-act="profile-quiz"]').click();
  app.$('#profile-quiz [data-pick="Support"]').click();
  for (let i = 0; i < 5; i++) act(app, "pq-next");
  act(app, "pq-take");
  release();
  await waitFor(() => app.saved().profile === "Support");
  await tick(30);
  assert.equal(app.saved().profile, "Support");
  app.db.doc = orig;
  // was ab jetzt an Claude geht, trägt den neuen Text (nicht den überholten aus dem langsamen Speichern)
  app.win.location.hash = "#karte";
  await waitFor(() => app.$("#new-topic"));
  app.$("#new-topic").value = "Netzwerk";
  app.$("#new-form").dispatchEvent(new app.win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => app.sample.calls.length > 0);
  assert.match(app.sample.calls[0].input, /Vorwissen der lernenden Person: Support/);
});

test("Fragebogen: englische Oberfläche zeigt die Gebiete der dritten Frage englisch; ohne geladene Einstellungen ist der Knopf gesperrt", async () => {
  const app = await boot({ settings: { uiLanguage: "en", profileAsk: true } });
  app.$('[data-act="profile-invite-start"]').click();
  act(app, "pq-next"); pick(app, "Netzwerke"); act(app, "pq-next");
  assert.equal(app.$("#profile-quiz .pq-level legend").textContent, "Networking");
  // Einstellungen nicht geladen: kein Fragebogen
  const db = fakeDb(); db.doc = ((orig) => (path) => (path === "settings/main" ? { ...orig.call(db, path), get: async () => { throw { code: "unavailable" }; } } : orig.call(db, path)))(db.doc);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await waitFor(() => win.document.querySelector('[data-act="profile-quiz"]'));
  assert.equal(win.document.querySelector('[data-act="profile-quiz"]').disabled, true);
  assert.ok(!win.document.querySelector("#profile-invite") || win.document.querySelector("#profile-invite").hidden);
});

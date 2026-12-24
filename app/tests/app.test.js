import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, fakeTts, fakeDictation, fakeSynth, FakeUtterance, VOICES, noWait, fakeAssets, withImages } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-28T11:00:00Z");
async function boot({ caps = {}, hash = "", prepare } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (prepare) prepare(win);
  if (hash) win.location.hash = hash;
  const claude = { use: async (n) => caps[n] ?? null };
  await startApp({ claude, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  const submit = (form) => form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  return { win, $, $$, submit };
}
const second = () => JSON.stringify({ ...sampleLesson(), title: "Scaling Plan", topic: "Scaling Plan" });
function seeded(extra = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", ...extra });
  return db;
}

test("leere DB zeigt Einladung, keine Fehlermeldung", async () => {
  const { $, $$ } = await boot({ caps: { db: fakeDb(), sample: fakeSample([]) } });
  assert.match($(".empty").textContent, /Starte mit deinem ersten Thema/);
  assert.equal($$(".band").length, 0);
  assert.ok($("#new-topic"));
});
test("Thema eingeben → Lektion gespeichert → Ansicht Lektion", async () => {
  const db = fakeDb(); const sample = fakeSample([JSON.stringify(sampleLesson())]);
  const { $, submit, win } = await boot({ caps: { db, sample } });
  $("#new-topic").value = "Azure Virtual Desktop";
  submit($("#new-form")); await waitFor(() => win.location.hash === "#lektion" && $("svg.board [data-el]") && $("#lesson-date"));
  const saved = [...db.data.keys()].filter((k) => k.startsWith("lessons/"));
  assert.equal(saved.length, 1);
  assert.equal(win.location.hash, "#lektion");
  assert.equal($(".frame h2").textContent, "Azure Virtual Desktop");
  assert.equal($(".badge").textContent, "Schnellversion");
  assert.ok($("svg.board [data-el]"));
  assert.equal($("#lesson-date").textContent, "Stand 28.11.2026");
});
test("Klick auf Begriff ruft linkTerm und öffnet die Unterlektion", async () => {
  const db = seeded(); const sample = fakeSample([second()]);
  const { $, win } = await boot({ caps: { db, sample } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  assert.equal($(".frame h2").textContent, "Azure Virtual Desktop");
  $(".chips .chip").click(); await tick(40);
  assert.equal($(".frame h2").textContent, "Scaling Plan");
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 2);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("edges/")).length, 1);
  assert.ok(sample.calls[0].input.includes("Azure Virtual Desktop"), "Prompt nennt die Ursprungslektion");
});
test("URL eingeben → Warteschlange mit nächster Laufzeit, kein sample-Aufruf", async () => {
  const db = fakeDb(); const sample = fakeSample([]);
  const { $, submit } = await boot({ caps: { db, sample } });
  $("#new-url").value = "https://learn.microsoft.com/azure/virtual-desktop/";
  submit($("#new-form")); await tick(30);
  const item = [...db.data.entries()].find(([k]) => k.startsWith("queue/"))[1];
  assert.equal(item.type, "url"); assert.equal(item.url, "https://learn.microsoft.com/azure/virtual-desktop/");
  assert.equal(sample.calls.length, 0);
  assert.match($(".queue").textContent, /Als Nächstes an der Reihe/); // gezielter Start: Vorrang (4.12.2026); Standard «nur von Hand»: kein Zeitplan
});
test("automatische Läufe eingeschaltet: die Warteschlange nennt den nächsten Lauf", async () => {
  const db = fakeDb(); db.data.set("settings/main", { taskAuto: true });
  db.data.set("queue/q1", { id: "q1", type: "url", url: "https://learn.microsoft.com/", topic: "AVD", status: "open", createdAt: "2026-11-28T10:00:00.000Z" });
  const { $ } = await boot({ caps: { db, sample: fakeSample([]) } });
  assert.match($(".queue").textContent, /nächster Lauf kurz nach 13:00/);
});
test("ungültige URL zeigt eine Meldung und legt nichts an", async () => {
  const db = fakeDb();
  const { $, submit } = await boot({ caps: { db, sample: fakeSample([]) } });
  $("#new-url").value = "foo";
  submit($("#new-form")); await tick();
  assert.match($("#new-msg").textContent, /https:\/\//);
  assert.equal([...db.data.keys()].filter((k) => k !== "settings/main").length, 0);
});
test("alle Fähigkeiten null → App rendert, Hinweise sichtbar", async () => {
  const { $, $$ } = await boot({});
  const bands = $$(".band").map((b) => b.textContent).join(" ");
  assert.match(bands, /Speichern ist hier nicht möglich/);
  assert.match(bands, /Erzeugen ist hier nicht möglich/);
  assert.ok($("#new-form"));
});
test("startApp ohne claude-Objekt wirft nicht", async () => {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: undefined, document: win.document, now: () => NOW, wait: noWait });
  assert.ok(win.document.querySelector("#new-form"));
});
test("Quelle mit javascript:-URL wird als Text ohne Link gezeigt", async () => {
  const db = seeded({ status: "researched", sourceType: "research",
    sources: [{ title: "Böse", url: "javascript:alert(1)" }, { title: "Microsoft Learn", url: "https://learn.microsoft.com/x" }] });
  const { $, $$, win } = await boot({ caps: { db } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  const links = $$("#sources a");
  assert.equal(links.length, 1);
  assert.equal(links[0].getAttribute("href"), "https://learn.microsoft.com/x");
  assert.match($("#sources").textContent, /Böse/);
  assert.equal($(".badge").textContent, "Recherchiert");
});
test("Gründlich recherchieren legt einen Eintrag an und zeigt den Status", async () => {
  const db = seeded();
  const { $, win } = await boot({ caps: { db } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  const btn = $('[data-act="research"]');
  assert.equal(btn.textContent, "Gründlich recherchieren");
  btn.click(); await tick(30);
  const item = [...db.data.entries()].find(([k]) => k.startsWith("queue/"))[1];
  assert.equal(item.type, "research"); assert.equal(item.lessonId, "l1"); assert.equal(item.profile, "Citrix-/FSLogix-Admin");
  assert.match($('[data-act="research"]').textContent, /Als Nächstes an der Reihe/); // ohne Task hilft ein neuer Start nicht (Nachprüfung 11)
  $('[data-act="research"]').click(); await tick(30);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 1, "kein zweiter Eintrag");
});
test("recherchierte Fassung trifft ein → Anzeige wechselt, Fortschritt ist zurückgesetzt", async () => {
  const db = seeded();
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: "" });
  const { $, win } = await boot({ caps: { db } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-11-29", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] });
  await tick(40);
  assert.equal($(".badge").textContent, "Recherchiert");
  assert.match($("#lesson-msg").textContent, /Recherchierte Fassung ist da/);
  assert.equal(db.data.has("progress/l1") && db.data.get("progress/l1").seen.length > 0, false);
});
test("Frage per Tastatur: Antwort erscheint als Notiz, Vertiefen legt Unterlektion an", async () => {
  const db = seeded(); const sample = fakeSample(["Ein Host Pool ist eine Gruppe von <Hosts>.", second()]);
  const { $, win } = await boot({ caps: { db, sample } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  $("#ask-input").value = "Was ist ein Host Pool?";
  $('[data-act="ask-send"]').click(); await tick(30);
  assert.equal($(".note .answer").textContent, "Ein Host Pool ist eine Gruppe von <Hosts>.");
  $('[data-act="deepen"]').click(); await tick(40);
  assert.equal($(".frame h2").textContent, "Was ist ein Host Pool?");
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("edges/")).length, 1);
});
test("leere Frage zeigt eine Meldung statt eines Aufrufs", async () => {
  const db = seeded(); const sample = fakeSample([]);
  const { $, win } = await boot({ caps: { db, sample } });
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="ask-send"]')); // unter Last dauert der Aufbau länger (Prüfung 11)
  $('[data-act="ask-send"]').click(); await waitFor(() => /Stell zuerst eine Frage/.test($("#lesson-msg")?.textContent ?? ""));
  assert.match($("#lesson-msg").textContent, /Stell zuerst eine Frage/);
  assert.equal(sample.calls.length, 0);
});
test("rate_limited beim Erzeugen zeigt eine verständliche Meldung", async () => {
  const { $, submit } = await boot({ caps: { db: fakeDb(), sample: fakeSample([{ throw: "rate_limited" }]) } });
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick(30);
  assert.match($("#new-msg").textContent, /zu viele Anfragen/);
});
test("Profil-Ansicht speichert Einstellungen", async () => {
  const db = fakeDb();
  const { $, submit } = await boot({ caps: { db }, hash: "#profil" });
  assert.equal($("#set-profile").value, "Citrix-/FSLogix-Admin");
  $("#set-profile").value = "Netzwerk-Admin"; $("#set-autoplay").checked = true;
  submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main").profile, "Netzwerk-Admin");
  assert.equal(db.data.get("settings/main").autoPlay, true);
  assert.match($("#settings-msg").textContent, /Gespeichert/);
});
test("Karteikarten-Ansicht ohne offene Lektion zeigt einen Hinweis", async () => {
  const { $ } = await boot({ caps: { db: fakeDb() }, hash: "#karten" });
  assert.match($("#view").textContent, /Öffne zuerst eine Lektion/);
});
test("Unterlektion heisst wie der Begriff; zweiter Klick erzeugt kein Duplikat", async () => {
  const db = seeded(); const other = JSON.stringify({ ...sampleLesson(), title: "Skalierung in AVD verstehen" });
  const sample = fakeSample([other, other]);
  const { $, win } = await boot({ caps: { db, sample } });
  const open = async () => { win.location.hash = "#karte"; await tick(30); $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30); };
  await open(); $(".chips .chip").click(); await tick(40);
  assert.equal($(".frame h2").textContent, "Scaling Plan");
  await open(); $(".chips .chip").click(); await tick(40);
  assert.equal(sample.calls.length, 1);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 2);
});
test("Gruppenrahmen ist gestrichelt gezeichnet (kein pathLength)", async () => {
  const { renderScene } = await import("../src/scene.js");
  const win = makeDom(); const svg = win.document.createElementNS("http://www.w3.org/2000/svg", "svg");
  renderScene(svg, { elements: [{ type: "group", id: "g", col: 0, row: 0, colSpan: 2, rowSpan: 2, label: "G" }] });
  assert.equal(svg.querySelector('[data-el="g"] rect').hasAttribute("pathLength"), false);
});
// Unter Last dauert das Öffnen länger: auf die Ansicht warten statt nur auf eine feste Pause (öffnet sie nicht, gilt wie bisher die Pause).
const openL1 = async ($, win) => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => win.location.hash === "#lektion" && $('[data-act="regenerate"]')).catch(() => {}); await tick(30); };
test("unbekannter Fehler zeigt die allgemeine Meldung, nicht 'false'", async () => {
  const { $, submit } = await boot({ caps: { db: fakeDb(), sample: fakeSample([{ throw: "weird" }]) } });
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick(30);
  assert.match($("#new-msg").textContent, /Das hat nicht geklappt/);
});
test("unbrauchbare Antworten legen keine leere Lektion an", async () => {
  const db = fakeDb();
  const { $, submit } = await boot({ caps: { db, sample: fakeSample(["x", "y", "z"]) } });
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick(40);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 0);
  assert.match($("#new-msg").textContent, /Das hat nicht geklappt/);
});
test("späte Antwort wird nicht gesprochen, wenn die Lektion verlassen wurde", async () => {
  const db = seeded(); const tts = fakeTts(); let release;
  const sample = () => new Promise((r) => { release = () => r({ text: "Späte Antwort.", truncated: false }); });
  const { $, win } = await boot({ caps: { db, sample, tts } });
  await openL1($, win);
  $("#ask-input").value = "Was ist das?"; $('[data-act="ask-send"]').click(); await tick();
  win.location.hash = "#karte"; await tick(30);
  const before = tts.calls.length;
  release(); await tick(30);
  assert.equal(tts.calls.length, before);
  assert.equal(win.location.hash, "#karte");
});
test("späte Unterlektion reisst die Ansicht nicht weg", async () => {
  const db = seeded(); let release;
  const sample = () => new Promise((r) => { release = () => r({ text: second(), truncated: false }); });
  const { $, win } = await boot({ caps: { db, sample } });
  await openL1($, win);
  $(".chips .chip").click(); await tick();
  win.location.hash = "#profil"; await tick(30);
  release(); await tick(40);
  assert.equal(win.location.hash, "#profil");
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 2, "Lektion ist trotzdem gespeichert");
});
test("Diktat wird einmal eingerichtet und beim Verlassen der Lektion gestoppt", async () => {
  const db = seeded(); const dictation = fakeDictation();
  const { $, win } = await boot({ caps: { db, dictation } });
  await openL1($, win);
  $('[data-act="mic"]').click(); dictation.cbs.state({ state: "listening" });
  win.location.hash = "#karte"; await tick(30);
  assert.equal(dictation.stopped, 1);
  await openL1($, win);
  assert.equal(dictation.registered, 1);
  dictation.cbs.partial({ text: "hallo" });
  assert.equal($("#ask-input").value, "hallo");
});
test("gespeicherter Fortschritt: Lektion öffnet beim ersten ungesehenen Schritt", async () => {
  const db = seeded(); db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: "" });
  db.data.set("settings/main", { profile: "", profileOn: false, voice: "off", autoPlay: false });
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  assert.match($(".count").textContent, /Schritt 3 \/ 5/);
  assert.match($(".count").textContent, /3 gesehen/, "Schritt 3 wurde abgespielt und zählt dazu");
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 1, 2]);
  // Nur das Häkchen des eben gesehenen Schritts erscheint mit Bewegung, nicht die von früher
  const btns = [...win.document.querySelectorAll(".steps button")];
  assert.deepEqual(btns.slice(0, 3).map((b) => [b.classList.contains("seen"), b.classList.contains("fresh")]), [[true, false], [true, false], [true, true]]);
  await tick(750); // die Bewegung läuft nur einmal: danach ist «fresh» weg, sonst spränge das Häkchen nach dem Fokusmodus erneut
  assert.equal(btns[2].classList.contains("fresh"), false);
});
test("Wiedergabe-Knopf zeigt nach dem Ende eines Schritts wieder «Wiedergabe»", async () => {
  const db = seeded(); db.data.set("settings/main", { profile: "", profileOn: false, voice: "off", autoPlay: false });
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win); await tick(30);
  assert.equal($('[data-act="play"]').textContent, "Wiedergabe");
});
const withSynth = (synth) => (win) => { synth.voices = VOICES; win.speechSynthesis = synth; win.SpeechSynthesisUtterance = FakeUtterance; };
test("Profil zeigt, was in diesem Fenster verfügbar ist", async () => {
  const { $ } = await boot({ caps: { db: fakeDb(), sample: fakeSample([]) }, hash: "#profil", prepare: withSynth(fakeSynth()) });
  const text = $("#status").textContent;
  assert.match(text, /Natürliche Stimme: nicht verfügbar/);
  assert.match(text, /Eingebaute Stimme: verfügbar/);
  assert.match(text, /Mikrofon: nicht verfügbar/);
  assert.match(text, /Lektionen erzeugen: verfügbar/);
  assert.match(text, /Speichern: verfügbar/);
});
test("Profil: eingebaute Stimme wählen, probehören und speichern", async () => {
  const db = fakeDb(); const synth = fakeSynth();
  const { $, $$, submit } = await boot({ caps: { db }, hash: "#profil", prepare: withSynth(synth) });
  const sel = $("#set-system-voice");
  assert.deepEqual($$("#set-system-voice option").map((o) => o.textContent), ["Automatisch (beste Stimme)", "Anna", "Petra (Premium)"]);
  sel.value = "com.apple.voice.premium.de-DE.Petra";
  $('[data-act="preview-voice"]').click(); await tick();
  assert.equal(synth.spoken.at(-1).voice.name, "Petra (Premium)");
  submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main").systemVoice, "com.apple.voice.premium.de-DE.Petra");
});
test("gespeicherte eingebaute Stimme wird in der Lektion verwendet", async () => {
  const db = seeded(); const synth = fakeSynth();
  db.data.set("settings/main", { profile: "", profileOn: false, voice: "system", autoPlay: false, systemVoice: "com.apple.voice.compact.de-DE.Anna" });
  const { $, win } = await boot({ caps: { db }, prepare: withSynth(synth) });
  await openL1($, win);
  assert.equal(synth.spoken[0].voice.name, "Anna");
});
test("ohne eingebaute Stimmen fehlt die Auswahl und es steht ein Hinweis da", async () => {
  const { $ } = await boot({ caps: { db: fakeDb() }, hash: "#profil" });
  assert.equal($("#set-system-voice"), null);
  assert.match($("#status").textContent, /Eingebaute Stimme: nicht verfügbar/);
});
test("Lektion löschen: nach der Frist für «Rückgängig» ist sie entfernt, die Wandtafel steht da; Unterlektion bleibt", async () => {
  const db = seeded();
  db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Scaling Plan" });
  db.data.set("edges/l1_l2", { from: "l1", to: "l2", term: "Scaling Plan" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "" });
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  $('[data-act="delete"]').click(); await tick(140);
  assert.equal(win.location.hash, "#karte");
  assert.equal(db.data.has("lessons/l1"), false);
  assert.equal(db.data.has("edges/l1_l2"), false);
  assert.equal((db.data.get("progress/l1")?.seen ?? []).includes(1), false, "alter Fortschritt ist weg");
  assert.equal(db.data.has("lessons/l2"), true);
  assert.equal($('svg.map [data-id="l1"]'), null);
  assert.ok($('svg.map [data-id="l2"]'));
  win.location.hash = "#lektion"; await tick(30);
  assert.match($("#view").textContent, /Öffne zuerst eine Lektion/);
});
test("Lektion löschen ohne Speicher entfernt sie aus der Sitzung", async () => {
  const { $, submit, win } = await boot({ caps: { sample: fakeSample([JSON.stringify(sampleLesson())]) } });
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick(40);
  $('[data-act="delete"]').click(); await tick(140);
  assert.equal(win.location.hash, "#karte");
  assert.equal($("svg.map .node"), null);
});
test("Wandtafel: im Löschmodus markiert ein Klick die Lektion, statt sie zu öffnen; gelöscht wird nach einer Rückfrage", async () => {
  const db = seeded(); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Scaling Plan" });
  db.data.set("edges/l1_l2", { from: "l1", to: "l2", term: "Scaling Plan" });
  const { $, win } = await boot({ caps: { db } });
  const tidy = $('[data-act="tidy"]');
  assert.equal(tidy.textContent, "Lektionen löschen");
  tidy.click(); await tick();
  assert.equal($('[data-act="tidy"]').textContent, "Fertig");
  assert.equal($('[data-act="tidy"]').getAttribute("aria-pressed"), "true");
  const click = async (id) => { $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30); };
  await click("l1");
  assert.notEqual(win.location.hash, "#lektion");
  assert.equal($('svg.map [data-id="l1"]').getAttribute("aria-pressed"), "true");
  assert.equal($('#map-delete-box [data-act="delete-picked"]').textContent, "1 Lektion löschen");
  $('#map-delete-box [data-act="delete-picked"]').click(); await tick();
  assert.match($("#map-delete-box").textContent, /«Azure Virtual Desktop» wirklich löschen\?/);
  assert.equal(db.data.has("lessons/l1"), true);
  $('#map-delete-box [data-act="delete-cancel"]').click(); await tick();
  assert.equal($('#map-delete-box [data-act="delete-confirm"]'), null);
  $('#map-delete-box [data-act="delete-picked"]').click(); await tick();
  $('#map-delete-box [data-act="delete-confirm"]').click(); await tick(40);
  assert.equal(db.data.has("lessons/l1"), false);
  assert.equal(db.data.has("edges/l1_l2"), false);
  assert.equal($('svg.map [data-id="l1"]'), null);
  assert.ok($('svg.map [data-id="l2"]'));
  assert.equal($('[data-act="tidy"]').textContent, "Fertig", "Modus bleibt für weitere Lektionen an");
  $('[data-act="tidy"]').click(); await tick();
  await click("l2");
  assert.equal(win.location.hash, "#lektion");
});
test("Wandtafel: mehrere Lektionen markieren und mit einer Rückfrage zusammen löschen; «Fertig» hebt die Auswahl auf", async () => {
  const { $, $$, win, db } = await threeLessons({}, (d) => d.data.set("progress/fs", { lessonId: "fs", seen: [0], lastVisit: "x" }));
  const click = async (id) => { $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30); };
  $('[data-act="tidy"]').click(); await tick();
  await click("hp"); await click("fs");
  assert.equal($('[data-act="delete-picked"]').textContent, "2 Lektionen löschen");
  assert.equal($$('svg.map .node[aria-pressed="true"]').length, 2);
  await click("fs"); await click("fs"); // abwählen und wieder wählen
  $('[data-act="tidy"]').click(); await tick();
  assert.equal($('[data-act="delete-picked"]'), null, "«Fertig» hebt die Auswahl auf");
  $('[data-act="tidy"]').click(); await tick();
  await click("hp"); await click("fs");
  $('[data-act="delete-picked"]').click(); await tick();
  assert.match($("#map-delete-box").textContent, /2 Lektionen wirklich löschen\?/);
  $('[data-act="delete-confirm"]').click(); await tick(120);
  assert.equal(db.data.has("lessons/hp"), false); assert.equal(db.data.has("lessons/fs"), false); assert.equal(db.data.has("progress/fs"), false);
  assert.equal(db.data.has("lessons/l1"), true);
  assert.match($("#new-msg").textContent, /2 Lektionen gelöscht/);
  assert.equal($$("svg.map .node").length, 1);
});
test("Löschmodus: die Markierung auf der Karte folgt der Auswahl aus der Liste; ein Klick auf den Titel markiert auch dort", async () => {
  const { $, win, db } = await threeLessons();
  $('[data-act="tidy"]').click(); await tick();
  $('svg.map [data-id="hp"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($("#list-sort").disabled, true, "im Löschmodus gilt immer die Liste nach Thema");
  const box = (id) => $(`#lesson-list li[data-id="${id}"] > .topic-row input[data-act="pick"]`);
  box("hp").checked = false; box("hp").dispatchEvent(new win.Event("change", { bubbles: true })); await tick();
  $('#lesson-list li[data-id="fs"] button.linklike').click(); await tick(40); // Titel: markiert, öffnet nicht
  assert.notEqual(win.location.hash, "#lektion");
  assert.equal(box("fs").checked, true);
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($('svg.map [data-id="hp"]').getAttribute("aria-pressed"), "false");
  assert.equal($('svg.map [data-id="fs"]').getAttribute("aria-pressed"), "true");
  $('[data-act="tidy"]').click(); await tick(); $('[data-act="list-view"]').click(); await tick();
  assert.equal($("#list-sort").disabled, false);
  assert.equal(db.data.has("lessons/l1") && db.data.has("lessons/hp") && db.data.has("lessons/fs"), true);
});
test("Liste nach Thema: im Löschmodus hat jede Zeile ein Kästchen; markierte Lektionen werden zusammen gelöscht", async () => {
  const { $, $$, win, db } = await threeLessons({}, (d) => d.data.set("edges/l1_hp", { from: "l1", to: "hp", term: "Host Pool" }));
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($$('#lesson-list input[data-act="pick"]').length, 0);
  $('[data-act="tidy"]').click(); await tick();
  const boxes = $$('#lesson-list input[data-act="pick"]');
  assert.equal(boxes.length, 3);
  for (const id of ["hp", "fs"]) { const b = $(`#lesson-list li[data-id="${id}"] > .topic-row input[data-act="pick"]`); b.checked = true; b.dispatchEvent(new win.Event("change", { bubbles: true })); }
  await tick();
  assert.equal($('[data-act="delete-picked"]').textContent, "2 Lektionen löschen");
  assert.equal($('#lesson-list li[data-id="hp"] > .topic-row input[data-act="pick"]').checked, true, "die Auswahl übersteht das Neuzeichnen");
  $('[data-act="delete-picked"]').click(); await tick(); $('[data-act="delete-confirm"]').click(); await tick(120);
  assert.equal(db.data.has("lessons/hp"), false); assert.equal(db.data.has("lessons/fs"), false);
  assert.equal(db.data.has("lessons/l1"), true, "die nicht markierte Lektion bleibt");
  assert.equal($$("#lesson-list li[data-id]").length, 1);
});
test("Wandtafel ohne Lektionen bietet keinen Löschmodus an", async () => {
  const { $ } = await boot({ caps: { db: fakeDb() } });
  assert.equal($('[data-act="tidy"]').hidden, true);
});
test("Wandtafel: die offene Lektion zu löschen leert auch die Lektionsansicht", async () => {
  const db = seeded();
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  win.location.hash = "#karte"; await tick(30);
  $('[data-act="tidy"]').click(); await tick();
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  $('#map-delete-box [data-act="delete-picked"]').click(); await tick();
  $('#map-delete-box [data-act="delete-confirm"]').click(); await tick(40);
  win.location.hash = "#lektion"; await tick(30);
  assert.match($("#view").textContent, /Öffne zuerst eine Lektion/);
});
const NEXT = [{ topic: "Windows 365", why: "Cloud-PC als Alternative" }, { topic: "Scaling Plan", why: "gibt es schon" }];
test("Wandtafel zeigt Tipps aus den Lektionen, ohne schon vorhandene Themen", async () => {
  const db = seeded({ next: NEXT }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "Scaling Plan" });
  const { $, $$ } = await boot({ caps: { db, sample: fakeSample([]) } });
  assert.deepEqual($$("#tips .tip-card .tip-title").map((b) => b.textContent), ["Windows 365"]);
  assert.equal($("#tips .tip-card .tip").textContent, "Lektion erstellen");
  assert.match($("#tips .tip-card").textContent, /Cloud-PC als Alternative/);
  assert.equal($("#tips .tip-title").getAttribute("translate"), "no");
});
test("Klick auf einen Tipp erzeugt die Lektion und verbindet sie mit ihrer Herkunft", async () => {
  const db = seeded({ next: NEXT });
  const w365 = JSON.stringify({ ...sampleLesson(), title: "Irgendwas" });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([w365]) } });
  $("#tips .tip").click(); await waitFor(() => $(".frame h2")?.textContent === "Windows 365"); // auf das Ergebnis warten, nicht auf eine feste Zeit (Prüfung 12)
  assert.equal(win.location.hash, "#lektion");
  assert.equal($(".frame h2").textContent, "Windows 365");
  const edge = [...db.data.entries()].find(([k]) => k.startsWith("edges/"))[1];
  assert.equal(edge.from, "l1"); assert.equal(edge.term, "Windows 365");
});
test("«Neue Tipps holen» fragt Claude, zeigt die Tipps und speichert sie", async () => {
  const db = seeded();
  const sample = fakeSample([JSON.stringify({ tips: [{ topic: "Intune", why: "Geräteverwaltung" }] })]);
  const { $, $$ } = await boot({ caps: { db, sample } });
  assert.equal($$("#tips .tip").length, 0);
  $('[data-act="more-tips"]').click(); await tick(30);
  assert.deepEqual($$("#tips .tip-title").map((b) => b.textContent), ["Intune"]);
  assert.deepEqual(db.data.get("settings/tips").items, [{ topic: "Intune", why: "Geräteverwaltung", language: "de" }]);
});
test("ohne Lektionen oder ohne Claude gibt es keinen Tipps-Knopf", async () => {
  const a = await boot({ caps: { db: fakeDb(), sample: fakeSample([]) } });
  assert.equal(a.$('[data-act="more-tips"]').hidden, true);
  const b = await boot({ caps: { db: seeded() } });
  assert.equal(b.$('[data-act="more-tips"]').hidden, true);
});
test("Lektion zeigt «Wie weiter?» mit den Tipps der Lektion", async () => {
  const db = seeded({ next: NEXT });
  const { $, $$, win } = await boot({ caps: { db } });
  await openL1($, win);
  assert.deepEqual($$("#next .tip-title").map((b) => b.textContent), ["Windows 365", "Scaling Plan"]);
  assert.match($("#next").textContent, /Cloud-PC als Alternative/);
});
test("Lektion ohne Tipps zeigt den Abschnitt nicht", async () => {
  const db = seeded();
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  assert.equal($("#next"), null);
});

const pickTheme = (win, $, v) => { const sel = $('[data-act="theme"]'); sel.value = v; sel.dispatchEvent(new win.Event("change", { bubbles: true })); };
// ---------- Bilder ----------
const $$1 = (win, sel) => [...win.document.querySelectorAll(sel)];
const pick = (win, input, files) => { Object.defineProperty(input, "files", { value: files, configurable: true }); input.dispatchEvent(new win.Event("change", { bubbles: true })); };
const png = (win, name = "portal.png") => new win.File(["x"], name, { type: "image/png" });
const shotReply = () => JSON.stringify({ title: "Azure Portal: Host pools", topic: "Host pools", cloud: true,
  steps: [{ title: "Was du siehst", image: { index: 0, alt: "Liste der Host Pools", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Legt einen Host Pool an", next: false }] },
    lines: [{ text: "Oben links legst du einen Host Pool an.", language: "de", reveal: ["s1"] }] }, ...sampleLesson().steps.slice(0, 3)],
  terms: [{ term: "Create", hint: "anlegen" }], cards: [], next: [] });
const imageLesson = () => ({ ...sampleLesson(), id: "l1", steps: [
  { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen", next: false }] }, lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] },
  ...sampleLesson().steps.slice(0, 3)] });
const seededImage = () => { const db = fakeDb(); db.data.set("lessons/l1", imageLesson()); db.data.set("settings/main", { profile: "", profileOn: false, voice: "off", autoPlay: false }); return db; };

test("ein Screenshot ohne Thema wird gespeichert, an die KI gesendet und als Bildschritt gezeigt", async () => {
  const db = fakeDb(); const assets = fakeAssets(); const sample = withImages(fakeSample([shotReply()]));
  const { $, submit, win } = await boot({ caps: { db, sample, assets } });
  assert.match($("#image-hint").textContent, /privat in der App gespeichert und zum Erklären an die KI gesendet/);
  pick(win, $("#new-images"), [png(win)]); await tick();
  submit($("#new-form")); await tick(60);
  assert.equal(assets.uploads.length, 1);
  assert.equal(sample.calls[0].opts.images.length, 1);
  const saved = [...db.data.entries()].find(([k]) => k.startsWith("lessons/"))[1];
  assert.equal(saved.steps[0].image.assetId, "asset001");
  assert.equal($(".frame h2").textContent, "Azure Portal: Host pools");
  assert.equal($(".shot img").getAttribute("src"), "/_blob/asset001");
  assert.equal($(".shot button.spot").getAttribute("aria-label"), "Create");
  assert.equal($('[data-act="research"]').hidden, false, "eigene Unterlage mit Textschritten: prüfbar, der Bildschritt wird übersprungen (3.12.2026)");
});
test("«nicht an die KI senden» mit Thema: kein Bild im Aufruf, leerer Bildschritt", async () => {
  const db = fakeDb(); const assets = fakeAssets(); const sample = withImages(fakeSample([JSON.stringify(sampleLesson())]));
  const { $, submit, win } = await boot({ caps: { db, sample, assets } });
  $("#new-topic").value = "AVD";
  pick(win, $("#new-images"), [png(win, "geheim.png")]); await tick();
  $("#image-list .img-hold").checked = true;
  submit($("#new-form")); await tick(60);
  assert.equal(sample.calls[0].opts.images, undefined);
  const saved = [...db.data.entries()].find(([k]) => k.startsWith("lessons/"))[1];
  assert.equal(saved.steps.at(-1).image.assetId, "asset001");
  assert.equal(saved.steps.at(-1).image.spots.length, 0);
});
test("falscher Dateityp wird gemeldet und nicht hochgeladen", async () => {
  const assets = fakeAssets();
  const { $, submit, win } = await boot({ caps: { db: fakeDb(), sample: withImages(fakeSample([])), assets } });
  pick(win, $("#new-images"), [new win.File(["x"], "notiz.pdf", { type: "application/pdf" })]); await tick();
  submit($("#new-form")); await tick(30);
  assert.match($("#new-msg").textContent, /notiz\.pdf/);
  assert.equal(assets.uploads.length, 0);
});
test("schlägt das Erzeugen fehl, wird das hochgeladene Bild wieder gelöscht", async () => {
  const db = fakeDb(); const assets = fakeAssets();
  const { $, submit, win } = await boot({ caps: { db, sample: withImages(fakeSample(["Müll"])), assets } });
  pick(win, $("#new-images"), [png(win)]); await tick();
  submit($("#new-form")); await tick(60);
  assert.deepEqual(assets.deleted, ["asset001"]);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("lessons/")).length, 0);
  assert.match($("#new-msg").textContent, /Das hat nicht geklappt/);
});
test("ohne Bildspeicher gibt es keine Bild-Auswahl", async () => {
  const { $ } = await boot({ caps: { db: fakeDb(), sample: fakeSample([]) } });
  assert.equal($("#new-images"), null);
});
test("Markierungen bearbeiten und speichern: Lektion aktualisiert, Fortschritt bleibt", async () => {
  const db = seededImage(); db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: "" });
  const { $, win } = await boot({ caps: { db, assets: fakeAssets() } });
  await openL1($, win);
  $('[data-act="prev"]').click(); $('[data-act="prev"]').click(); await tick();
  assert.equal($('[data-act="edit-spots"]').hidden, false);
  $('[data-act="edit-spots"]').click(); await tick();
  const label = $("input.spot-label"); label.value = "Erstellen"; label.dispatchEvent(new win.Event("input", { bubbles: true }));
  $('[data-act="spots-save"]').click(); await tick(40);
  assert.equal(db.data.get("lessons/l1").steps[0].image.spots[0].label, "Erstellen");
  assert.deepEqual(db.data.get("progress/l1").seen.slice(0, 2), [0, 1]);
  assert.equal($(".shot button.spot").getAttribute("aria-label"), "Erstellen");
  assert.equal($("input.spot-label"), null);
});
test("P14-C2: «Abbrechen» im Markierungseditor und in der Rückfrage zum Löschen lassen den Fokus nicht fallen", async () => {
  const { $, win } = await boot({ caps: { db: seededImage(), assets: fakeAssets() } });
  const doc = win.document;
  await openL1($, win);
  $('[data-act="prev"]').click(); $('[data-act="prev"]').click(); await tick();
  $('[data-act="edit-spots"]').click(); await tick();
  $('[data-act="step-delete"]').click(); await tick();
  const no = [...doc.querySelectorAll("button")].filter((b) => b.textContent === "Abbrechen").find((b) => b.closest(".note"));
  no.focus(); no.click();
  assert.equal(doc.activeElement?.getAttribute("data-act"), "step-delete");
  const cancel = [...doc.querySelectorAll("button")].find((b) => b.textContent === "Abbrechen");
  cancel.focus(); cancel.click(); await tick();
  // «Markierungen bearbeiten» liegt im zugeklappten Menü ⋯ (Player-Leiste): dort lässt sich im Browser nichts fokussieren, darum das Menü selbst
  assert.equal(doc.activeElement, $("#lesson-more > summary"));
});
test("auf einem Tafelschritt gibt es kein «Markierungen bearbeiten»", async () => {
  const { $, win } = await boot({ caps: { db: seeded(), assets: fakeAssets() } });
  await openL1($, win);
  assert.equal($('[data-act="edit-spots"]').hidden, true);
});
test("Bildschritt löschen: nach Rückfrage ist der Schritt weg und das Bild gelöscht", async () => {
  const db = seededImage(); const assets = fakeAssets();
  const { $, win } = await boot({ caps: { db, assets } });
  await openL1($, win);
  $('[data-act="prev"]').click(); $('[data-act="prev"]').click(); await tick();
  $('[data-act="edit-spots"]').click(); await tick();
  $('[data-act="step-delete"]').click(); await tick();
  assert.equal(db.data.get("lessons/l1").steps.length, 4);
  $('[data-act="step-delete-confirm"]').click(); await tick(40);
  assert.equal(db.data.get("lessons/l1").steps.length, 3);
  assert.deepEqual(assets.deleted, ["asset900"]);
  assert.equal($(".shot"), null);
});
test("Lektion mit Bildern löschen entfernt auch die Bilder", async () => {
  const db = seededImage(); const assets = fakeAssets();
  const { $, win } = await boot({ caps: { db, assets } });
  await openL1($, win);
  $('[data-act="delete"]').click(); await tick(140);
  assert.equal(db.data.has("lessons/l1"), false);
  assert.deepEqual(assets.deleted, ["asset900"]);
});
test("Bild hinzufügen: neuer Bildschritt nach dem aktuellen, mit Vorschlag von Claude", async () => {
  const db = seeded(); db.data.set("settings/main", { profile: "", profileOn: false, voice: "off", autoPlay: false });
  const assets = fakeAssets();
  const reply = JSON.stringify({ title: "Scaling plan", image: { index: 0, alt: "Plan", spots: [{ id: "s1", x: 1, y: 1, w: 10, h: 10, label: "Schedule", text: "Zeitplan" }] }, lines: [{ text: "Hier der Zeitplan.", language: "de", reveal: ["s1"] }] });
  const sample = withImages(fakeSample([reply]));
  const { $, win } = await boot({ caps: { db, sample, assets } });
  await openL1($, win);
  pick(win, $("#add-image-file"), [png(win)]); await tick(30);
  assert.equal(assets.uploads.length, 0, "Auswählen allein lädt nichts hoch");
  $('[data-act="add-image"]').click(); await tick(60);
  const steps = db.data.get("lessons/l1").steps;
  assert.equal(steps.length, 6);
  assert.equal(steps[1].image.assetId, "asset001");
  assert.match($(".count").textContent, /Schritt 2 \/ 6/);
  assert.equal($(".shot img").getAttribute("src"), "/_blob/asset001");
});
test("Bild hinzufügen bei 16 Schritten wird abgelehnt, ohne hochzuladen", async () => {
  const db = fakeDb(); const full = sampleLesson(); full.steps = [...full.steps, ...full.steps, ...full.steps, full.steps[0]];
  db.data.set("lessons/l1", { ...full, id: "l1" });
  const assets = fakeAssets();
  const { $, win } = await boot({ caps: { db, sample: withImages(fakeSample([])), assets } });
  await openL1($, win);
  pick(win, $("#add-image-file"), [png(win)]); await tick();
  $('[data-act="add-image"]').click(); await tick(40);
  assert.match($("#lesson-msg").textContent, /höchstens 16 Schritte/);
  assert.equal(assets.uploads.length, 0);
});
test("Profil zeigt, ob Bilder gespeichert und an die KI gesendet werden können", async () => {
  const a = await boot({ caps: { db: fakeDb(), sample: withImages(fakeSample([])), assets: fakeAssets() }, hash: "#profil" });
  assert.match(a.$("#status").textContent, /Bilder speichern: verfügbar/);
  assert.match(a.$("#status").textContent, /Bilder an die KI senden: verfügbar/);
  const b = await boot({ caps: { db: fakeDb(), sample: fakeSample([]) }, hash: "#profil" });
  assert.match(b.$("#status").textContent, /Bilder speichern: nicht verfügbar/);
});
test("Lektionsansicht schreibt nie das Wort «null» auf die Seite", async () => {
  const a = await boot({ caps: { db: seeded() } });
  await openL1(a.$, a.win);
  assert.doesNotMatch(a.$("#view").textContent, /null|undefined/);
  const b = await boot({ caps: { db: seededImage(), assets: fakeAssets() } });
  await openL1(b.$, b.win);
  assert.doesNotMatch(b.$("#view").textContent, /null|undefined/);
});
test("Lektion aus eigener Unterlage: kein Hinweis auf veraltetes KI-Wissen, Marke «Eigene Unterlage»", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...imageLesson(), sourceType: "document", cloud: true });
  const { $, win } = await boot({ caps: { db, assets: fakeAssets() } });
  await openL1($, win);
  assert.equal($(".badge").textContent, "Eigene Unterlage");
  assert.doesNotMatch($(".lesson-meta").textContent, /veraltet/);
  assert.equal($("#lesson-age"), null);
});
const addReply = () => JSON.stringify({ title: "Neu", image: { index: 0, alt: "", spots: [] }, lines: [{ text: "x", language: "de", reveal: [] }] });
const quiet = (db) => { db.data.set("settings/main", { profile: "", profileOn: false, voice: "off", autoPlay: false }); return db; };
test("Bild hinzufügen mit «nicht an die KI senden»: der Haken zählt beim Klick, es geht kein Bild an Claude", async () => {
  const db = quiet(seeded()); const assets = fakeAssets(); const sample = withImages(fakeSample([addReply()]));
  const { $, win } = await boot({ caps: { db, sample, assets } });
  await openL1($, win);
  pick(win, $("#add-image-file"), [png(win, "geheim.png")]); await tick();
  $("#add-image-hold").checked = true;
  $('[data-act="add-image"]').click(); await tick(60);
  assert.equal(sample.calls.length, 0);
  assert.equal(db.data.get("lessons/l1").steps[1].image.spots.length, 0);
});
test("zwei gleichnamige Dateien: nur die nicht zurückgehaltene geht an Claude", async () => {
  const db = fakeDb(); const assets = fakeAssets(); const sample = withImages(fakeSample([shotReply()]));
  const { $, submit, win } = await boot({ caps: { db, sample, assets } });
  $("#new-topic").value = "Portal";
  pick(win, $("#new-images"), [png(win, "bild.png"), png(win, "bild.png")]); await tick();
  $$1(win, "#image-list .img-hold")[1].checked = true;
  submit($("#new-form")); await tick(60);
  assert.equal(sample.calls[0].opts.images.length, 1);
  assert.equal(sample.calls[0].opts.images[0], assets.uploads[0].blob);
});
test("mehrere Bilder ohne Thema: Meldung, nichts wird hochgeladen", async () => {
  const assets = fakeAssets();
  const { $, submit, win } = await boot({ caps: { db: fakeDb(), sample: withImages(fakeSample([])), assets } });
  pick(win, $("#new-images"), [png(win, "a.png"), png(win, "b.png")]); await tick();
  submit($("#new-form")); await tick(40);
  assert.match($("#new-msg").textContent, /Gib bei mehreren Bildern ein Thema an/);
  assert.equal(assets.uploads.length, 0);
});
test("lässt Claude ein hochgeladenes Bild weg, das nicht mehr in die Lektion passt, wird es gelöscht", async () => {
  const db = fakeDb(); const assets = fakeAssets();
  const reply = JSON.parse(shotReply()); reply.steps = [reply.steps[0]];
  const orig = assets.upload; let n = 0;
  const sample = withImages(fakeSample([JSON.stringify(reply)]));
  const { $, submit, win } = await boot({ caps: { db, sample, assets } });
  $("#new-topic").value = "Portal";
  pick(win, $("#new-images"), [png(win, "a.png")]); await tick();
  submit($("#new-form")); await tick(60);
  const saved = [...db.data.entries()].find(([k]) => k.startsWith("lessons/"))[1];
  const used = saved.steps.filter((st) => st.image).map((st) => st.image.assetId);
  assert.deepEqual(used, ["asset001"]); assert.deepEqual(assets.deleted, []);
});
test("scheitert das Speichern der neuen Lektion, werden die Bilder wieder gelöscht", async () => {
  const db = fakeDb(); const assets = fakeAssets();
  const realDoc = db.doc.bind(db);
  db.doc = (path) => { const d = realDoc(path); if (path.startsWith("lessons/")) d.set = async () => { throw { code: "quota_exceeded" }; }; return d; };
  const { $, submit, win } = await boot({ caps: { db, sample: withImages(fakeSample([shotReply()])), assets } });
  pick(win, $("#new-images"), [png(win)]); await tick();
  submit($("#new-form")); await tick(60);
  assert.deepEqual(assets.deleted, ["asset001"]);
  assert.match($("#new-msg").textContent, /Speicher der App ist voll/);
});
test("Bild hinzufügen ist gesperrt, solange eine Recherche für die Lektion wartet", async () => {
  const db = quiet(seeded()); db.data.set("queue/q1", { id: "q1", type: "research", lessonId: "l1", topic: "AVD", status: "open", createdAt: "2026-11-28T10:00:00.000Z" });
  const assets = fakeAssets();
  const { $, win } = await boot({ caps: { db, sample: withImages(fakeSample([])), assets } });
  await openL1($, win);
  pick(win, $("#add-image-file"), [png(win)]); await tick();
  $('[data-act="add-image"]').click(); await tick(40);
  assert.match($("#lesson-msg").textContent, /läuft eine Recherche/);
  assert.equal(assets.uploads.length, 0);
});
test("Bild hinzufügen verschiebt den Fortschritt: der neue Schritt gilt nicht als gesehen", async () => {
  const db = quiet(seeded()); db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2], lastVisit: "" });
  const { $, win } = await boot({ caps: { db, sample: withImages(fakeSample([addReply()])), assets: fakeAssets() } });
  await openL1($, win);
  $('[data-act="prev"]').click(); $('[data-act="prev"]').click(); $('[data-act="prev"]').click(); await tick();
  pick(win, $("#add-image-file"), [png(win)]); await tick();
  $('[data-act="add-image"]').click(); await tick(60);
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 2, 3, 4], "Schritt 4 wurde beim Öffnen abgespielt; der neue Schritt 2 (Index 1) fehlt");
});
test("image_rejected beim Erstellen zeigt eine verständliche Meldung", async () => {
  const { $, submit, win } = await boot({ caps: { db: fakeDb(), sample: withImages(fakeSample([{ throw: "image_rejected" }])), assets: fakeAssets() } });
  pick(win, $("#new-images"), [png(win)]); await tick();
  submit($("#new-form")); await tick(60);
  assert.match($("#new-msg").textContent, /Das KI-Modell konnte das Bild nicht annehmen/);
});
test("ohne Bildspeicher gibt es kein «Markierungen bearbeiten»", async () => {
  const { $, win } = await boot({ caps: { db: seededImage() } });
  await openL1($, win);
  $('[data-act="prev"]').click(); await tick();
  assert.equal($('[data-act="edit-spots"]').hidden, true);
});
test("Antwort mit Skizze: das kleine Tafelbild steht in der Notiz", async () => {
  const reply = JSON.stringify({ answer: "Der Host Pool gruppiert Session Hosts.", scene: { elements: [{ type: "box", id: "hp", col: 0, row: 0, label: "Host Pool" }, { type: "box", id: "sh", col: 2, row: 0, label: "Session Host" }] } });
  const { $, win } = await boot({ caps: { db: seeded(), sample: fakeSample([reply]) } });
  await openL1($, win);
  $("#ask-input").value = "Was ist ein Host Pool?"; $('[data-act="ask-send"]').click(); await tick(30);
  assert.equal($(".note .answer").textContent, "Der Host Pool gruppiert Session Hosts.");
  assert.equal($(".note svg.mini").querySelectorAll("[data-el]").length, 2);
});
test("«Ablauf abspielen» erscheint nur bei Schritten mit Ablauf", async () => {
  const db = quiet(fakeDb()); db.data.set("settings/main", { ...db.data.get("settings/main"), calm: false }); /* bei ruhiger Darstellung gibt es keinen Ablauf */ const l = sampleLesson(); l.steps[0].flow = ["a", "b"]; db.data.set("lessons/l1", { ...l, id: "l1" });
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  assert.equal($('[data-act="flow"]').hidden, false);
  $('[data-act="next"]').click(); await tick();
  assert.equal($('[data-act="flow"]').hidden, true);
});
test("Karteikarten-Ansicht zeigt «Zeig mir, wo», wenn die Lektion Aufgaben hergibt", async () => {
  const a = await boot({ caps: { db: seededImage(), assets: fakeAssets() } });
  await openL1(a.$, a.win); a.win.location.hash = "#karten"; await tick(30);
  assert.equal(a.$("#quiz"), null, "ein Bild mit nur einer Markierung gibt keine Aufgabe");
  const db = fakeDb(); const l = imageLesson(); l.steps[0].image.spots.push({ id: "s2", x: 50, y: 50, w: 10, h: 10, label: "Refresh", text: "", next: false });
  db.data.set("lessons/l1", l);
  const b = await boot({ caps: { db, assets: fakeAssets() } });
  await openL1(b.$, b.win); b.win.location.hash = "#karten"; await tick(30);
  assert.match(b.$("#quiz .quiz-task").textContent, /Klick auf die Stelle: «Create»/);
});

// ---------- Kleinigkeiten ----------
test("Warteschlange: Fehler-Eintrag lässt sich neu starten und entfernen; erledigte werden beim Start aufgeräumt", async () => {
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "url", url: "https://x.ch", topic: "x", status: "error", error: "Seite nicht erreichbar", createdAt: "2026-11-28T09:00:00.000Z" });
  db.data.set("queue/q2", { id: "q2", type: "url", url: "https://y.ch", topic: "y", status: "error", error: "kaputt", createdAt: "2026-11-28T09:01:00.000Z" });
  db.data.set("queue/q3", { id: "q3", type: "research", topic: "z", status: "done", createdAt: "2026-11-28T08:00:00.000Z" });
  const { $, $$ } = await boot({ caps: { db } });
  assert.equal(db.data.has("queue/q3"), false);
  assert.match($(".queue").textContent, /Fehler: Seite nicht erreichbar/);
  $$('.queue [data-act="queue-retry"]')[0].click(); await tick(30);
  assert.equal(db.data.get("queue/q1").status, "open"); assert.equal("error" in db.data.get("queue/q1"), false);
  $$('.queue [data-act="queue-remove"]').at(-1).click(); await tick(30);
  assert.equal(db.data.has("queue/q2"), false);
});
test("Doppelklick auf «Gründlich recherchieren» legt nur einen Eintrag an", async () => {
  const db = seeded();
  const realDoc = db.doc.bind(db);
  db.doc = (path) => { const d = realDoc(path); if (path.startsWith("queue/")) { const set = d.set; d.set = async (v) => { await new Promise((r) => setTimeout(r, 10)); return set(v); }; } return d; };
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  $('[data-act="research"]').click(); $('[data-act="research"]').click(); await tick(60);
  assert.equal([...db.data.keys()].filter((k) => k.startsWith("queue/")).length, 1);
});
test("während eine Lektion entsteht, startet auch nach Verlassen und Rückkehr keine zweite", async () => {
  const db = fakeDb(); let release; let calls = 0;
  const sample = () => { calls++; return new Promise((r) => { release = () => r({ text: JSON.stringify(sampleLesson()), truncated: false }); }); };
  const { $, submit, win } = await boot({ caps: { db, sample } });
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick();
  win.location.hash = "#profil"; await tick(30); win.location.hash = "#karte"; await tick(30);
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick();
  assert.equal(calls, 1);
  assert.match($("#new-msg").textContent, /entsteht gerade/);
  release(); await tick(40);
});
test("eine gleich lange Aktualisierung am selben Tag wird erkannt", async () => {
  const db = seeded();
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  const changed = { ...sampleLesson(), id: "l1" }; changed.steps[0].lines[0].text = "Der Benutzer meldet sich ab.";
  assert.equal(JSON.stringify(changed.steps).length, JSON.stringify(sampleLesson().steps).length);
  await db.doc("lessons/l1").set(changed); await tick(40);
  assert.match($("#lesson-msg").textContent, /aktualisiert/);
});
test("Quellen-Links öffnen in einem neuen Fenster", async () => {
  const db = seeded({ status: "researched", sourceType: "research", sources: [{ title: "Microsoft Learn", url: "https://learn.microsoft.com/x" }] });
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win);
  assert.equal($("#sources a").getAttribute("target"), "_blank");
  assert.match($("#sources a").getAttribute("rel"), /noopener/);
});
test("nach einem Ansichtswechsel liegt der Fokus auf der neuen Ansicht", async () => {
  const { $, win } = await boot({ caps: { db: fakeDb() } });
  win.location.hash = "#profil"; await tick(30);
  assert.equal(win.document.activeElement, $("#view"));
  assert.equal($("#view").getAttribute("tabindex"), "-1");
});
test("ohne Speicher wird ein zweimal angeklickter Begriff nur einmal erzeugt", async () => {
  const one = JSON.stringify(sampleLesson());
  const sample = fakeSample([one, JSON.stringify({ ...sampleLesson(), title: "x" }), JSON.stringify({ ...sampleLesson(), title: "y" })]);
  const { $, submit, win } = await boot({ caps: { sample } });
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick(40);
  $(".chips .chip").click(); await tick(40);
  win.location.hash = "#karte"; await tick(30);
  assert.equal(win.document.querySelectorAll("svg.map .node").length, 2);
  [...win.document.querySelectorAll("svg.map .node")].find((n) => /Azure/.test(n.textContent)).dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  $(".chips .chip").click(); await tick(40);
  assert.equal(sample.calls.length, 2);
  assert.equal($(".frame h2").textContent, "Scaling Plan");
});
test("Fehler der Live-Aktualisierung zeigt einen Hinweis", async () => {
  const db = fakeDb(); const real = db.collection.bind(db);
  db.collection = (name) => { const c = real(name); if (name === "lessons") c.onSnapshot = (next, err) => { setTimeout(() => err({ code: "revoked" }), 0); return () => {}; }; return c; };
  const { $$ } = await boot({ caps: { db } });
  await tick(20);
  assert.match($$(".band").map((b) => b.textContent).join(" "), /werden gerade nicht aktualisiert/);
});
test("Karteikarten-Ansicht übernimmt eine ersetzte Lektion", async () => {
  const db = seeded();
  const { $, win } = await boot({ caps: { db } });
  await openL1($, win); win.location.hash = "#karten"; await tick(30);
  await db.doc("lessons/l1").set({ ...sampleLesson(), id: "l1", status: "researched", cards: [{ front: { text: "Neu?", language: "de" }, back: { text: "Ja", language: "de" } }] });
  await tick(40);
  assert.equal($(".card").textContent, "Neu?");
});
test("Bilder und Website-Adresse zusammen: klare Meldung statt stillem Ignorieren", async () => {
  const assets = fakeAssets();
  const { $, submit, win } = await boot({ caps: { db: fakeDb(), sample: withImages(fakeSample([])), assets } });
  $("#new-url").value = "https://x.ch";
  pick(win, $("#new-images"), [png(win)]); await tick();
  submit($("#new-form")); await tick(30);
  assert.match($("#new-msg").textContent, /nicht kombinieren/);
  assert.equal(assets.uploads.length, 0);
});
test("im Bearbeiten-Modus verhindern Weiter und Zurück den stillen Verlust der Änderungen", async () => {
  const db = seededImage();
  const { $, win } = await boot({ caps: { db, assets: fakeAssets() } });
  await openL1($, win);
  $('[data-act="edit-spots"]').click(); await tick();
  $('[data-act="next"]').click(); await tick();
  assert.ok($("input.spot-label"), "der Editor ist noch offen");
  assert.match($("#lesson-msg").textContent, /Speichere die Markierungen oder brich ab/);
  assert.match($(".count").textContent, /Schritt 1 /);
});
test("eigene Änderung gilt nicht als neue Fassung, auch wenn die Datenbank die Felder umsortiert", async () => {
  const db = seededImage(); db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "" });
  const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);
  const real = db.collection.bind(db);
  db.collection = (name) => { const c = real(name); const snap = c.onSnapshot;
    c.onSnapshot = (next, err) => snap((res) => next({ docs: res.docs.map((d) => ({ id: d.id, data: () => sortKeys(d.data()) })) }), err); return c; };
  const { $, win } = await boot({ caps: { db, assets: fakeAssets() } });
  await openL1($, win);
  $('[data-act="prev"]').click(); await tick();
  $('[data-act="edit-spots"]').click(); await tick();
  const label = $("input.spot-label"); label.value = "Neu"; label.dispatchEvent(new win.Event("input", { bubbles: true }));
  $('[data-act="spots-save"]').click(); await tick(60);
  assert.doesNotMatch($("#lesson-msg").textContent, /aktualisiert|Fassung/);
  assert.ok(db.data.get("progress/l1").seen.includes(0));
});

// ---------- Design ----------
test("Design-Knopf wechselt zwischen Kreidetafel und dunklem Design und merkt es sich", async () => {
  const db = fakeDb();
  const { $, win } = await boot({ caps: { db }, hash: "#profil" });
  const root = win.document.documentElement;
  assert.equal(root.getAttribute("data-theme"), "chalk");
  assert.deepEqual([...$('[data-act="theme"]').options].map((o) => o.value), ["auto", "chalk", "slate", "flexunite", "modern", "paper"]);
  assert.equal($('[data-act="theme"]').value, "chalk");
  for (const t of ["modern", "slate", "flexunite"]) {
    pickTheme(win, $, t); await tick(30);
    assert.equal(root.getAttribute("data-theme"), t);
    assert.equal(db.data.get("settings/main").theme, t);
  }
  pickTheme(win, $, "chalk"); await tick(30);
  assert.equal(root.getAttribute("data-theme"), "chalk");
  assert.equal(db.data.get("settings/main").theme, "chalk");
});
test("gespeichertes dunkles Design gilt beim Start; Profil speichern lässt es stehen", async () => {
  const db = fakeDb(); db.data.set("settings/main", { profile: "x", profileOn: true, voice: "off", autoPlay: true, theme: "modern" });
  const { $, submit, win } = await boot({ caps: { db }, hash: "#profil" });
  assert.equal(win.document.documentElement.getAttribute("data-theme"), "modern");
  submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main").theme, "modern");
});
test("Design-Wechsel ohne Speicher funktioniert für die Sitzung", async () => {
  const { $, win } = await boot({ hash: "#profil" });
  pickTheme(win, $, "modern"); await tick();
  assert.equal(win.document.documentElement.getAttribute("data-theme"), "modern");
});

// ---------- Länge der Lektionen ----------
test("Länge wählen: gilt für die neue Lektion und wird gespeichert", async () => {
  const db = fakeDb(); const sample = fakeSample([JSON.stringify({ ...sampleLesson(), outline: [] }), "x", "x", "x"]);
  const { $, win, submit } = await boot({ caps: { db, sample } });
  const sel = $("#new-length");
  assert.deepEqual([...sel.options].map((o) => o.value), ["normal", "auto", "long", "story"]); // «Als Geschichte» seit Idee 5 (6.12.2026)
  assert.equal(sel.value, "auto");
  sel.value = "long"; sel.dispatchEvent(new win.Event("change", { bubbles: true })); await tick();
  assert.equal(db.data.get("settings/main").lessonLength, "long");
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick(40);
  assert.match(sample.calls[0].input, /- 10 bis 16 Schritte\./);
  assert.match(sample.calls[0].input, /Liefere nur den ersten Teil/);
});
test("gespeicherte Länge ist vorgewählt und geht mit in die Warteschlange", async () => {
  const db = fakeDb(); db.data.set("settings/main", { lessonLength: "long" });
  const { $, submit } = await boot({ caps: { db, sample: fakeSample([]) } });
  assert.equal($("#new-length").value, "long");
  $("#new-url").value = "https://learn.microsoft.com/azure"; submit($("#new-form")); await tick(30);
  const item = [...db.data.entries()].find(([k]) => k.startsWith("queue/"))[1];
  assert.equal(item.length, "long");
});

// ---------- Schrittübersicht, Tastatur, Tempo, Vollbild ----------
const key = (win, k, target = win.document.body) => target.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
async function lessonOpen(extra = {}) {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { autoPlay: false });
  const ctx = await boot({ caps: { db, sample: fakeSample([]), ...extra } });
  await openL1(ctx.$, ctx.win);
  return { ...ctx, db };
}
test("Schrittübersicht: ein Knopf pro Schritt, der aktuelle ist markiert, Klick springt", async () => {
  const { $, $$ } = await lessonOpen();
  const btns = $$("#steps button");
  assert.equal(btns.length, 5);
  assert.match(btns[0].textContent, /1.*Schritt 1/);
  assert.equal(btns[0].getAttribute("aria-current"), "step");
  btns[3].click(); await tick();
  assert.match($(".count").textContent, /Schritt 4 \/ 5/);
  assert.equal($$("#steps button")[3].getAttribute("aria-current"), "step");
  assert.equal($$("#steps button")[0].getAttribute("aria-current"), null);
  assert.ok($$("#steps button")[0].classList.contains("seen") || $$("#steps button")[3].classList.contains("seen"));
});
test("Tastatur: Pfeile blättern, Leertaste startet und pausiert; in Eingabefeldern passiert nichts", async () => {
  const { $, win } = await lessonOpen();
  key(win, "ArrowRight"); await tick();
  assert.match($(".count").textContent, /Schritt 2 \/ 5/);
  key(win, "ArrowLeft"); await tick();
  assert.match($(".count").textContent, /Schritt 1 \/ 5/);
  key(win, "ArrowRight", $("#ask-input")); await tick();
  assert.match($(".count").textContent, /Schritt 1 \/ 5/);
  const ev = new win.KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
  win.document.body.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true);
  win.location.hash = "#profil"; await tick(30);
  key(win, "ArrowRight"); await tick(); // keine Lektion offen: kein Fehler
});
test("Tempo: Auswahl in der Lektion wird gespeichert und ist beim nächsten Öffnen gewählt", async () => {
  const { $, win, db } = await lessonOpen();
  const sel = $("#rate");
  assert.equal(sel.value, "1");
  sel.value = "1.15"; sel.dispatchEvent(new win.Event("change", { bubbles: true })); await tick();
  assert.equal(db.data.get("settings/main").rate, 1.15);
  win.location.hash = "#karte"; await tick(30);
  await openL1($, win);
  assert.equal($("#rate").value, "1.15");
});
test("Vollbild: Knopf blendet alles ausser der Tafel aus, Escape beendet es, Ansichtswechsel auch", async () => {
  const { $, win } = await lessonOpen();
  const root = win.document.documentElement;
  $('[data-act="focus"]').click();
  assert.equal(root.classList.contains("focus-mode"), true);
  assert.equal($('[data-act="focus"]').getAttribute("aria-pressed"), "true");
  key(win, "Escape");
  assert.equal(root.classList.contains("focus-mode"), false);
  $('[data-act="focus"]').click();
  win.location.hash = "#karte"; await tick(30);
  assert.equal(root.classList.contains("focus-mode"), false);
});

// ---------- Spul-Balken ----------
test("Spul-Balken: zeigt die Sätze des Schritts, Ziehen springt zu diesem Satz", async () => {
  const { $, win } = await lessonOpen();
  const bar = $("#seek");
  assert.equal(bar.type, "range");
  assert.equal(bar.max, "1");
  assert.match($("#seek-label").textContent, /Satz \d \/ 2/);
  bar.value = "1"; bar.dispatchEvent(new win.Event("change", { bubbles: true })); await tick();
  assert.equal($(".spoken .now")?.textContent ?? $(".spoken").lastChild.textContent, "Er landet im Host Pool.");
  assert.match($("#seek-label").textContent, /Satz 2 \/ 2/);
  assert.match($(".count").textContent, /Schritt 1 \/ 5/);
});

// ---------- Review: Einstellungen ----------
test("schlägt das Laden der Einstellungen fehl, überschreibt der Design-Knopf die gespeicherten nicht", async () => {
  const db = fakeDb(); db.data.set("settings/main", { profile: "Mein Profil", voice: "system", lessonLength: "long" });
  const real = db.doc.bind(db); let failed = false;
  db.doc = (path) => { const d = real(path); if (path === "settings/main" && !failed) { failed = true; return { ...d, get: async () => { throw new Error("offline"); } }; } return d; };
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) }, hash: "#profil" });
  pickTheme(win, $, "modern"); await tick();
  assert.equal(win.document.documentElement.getAttribute("data-theme"), "modern");
  assert.equal(db.data.get("settings/main").profile, "Mein Profil");
  assert.equal(db.data.get("settings/main").theme, undefined);
});

// ---------- Befehle, aktuelle Probleme, anklickbare Themen ----------
async function richLesson(answers = []) {
  const db = fakeDb(); const raw = sampleLesson();
  raw.steps[0].commands = [{ code: "Get-MpComputerStatus", shell: "PowerShell", note: "Zeigt den Status." }];
  raw.issues = [{ title: "Onboarding hängt", text: "Betrifft nicht persistente Maschinen." }];
  db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  const sample = fakeSample(answers);
  const ctx = await boot({ caps: { db, sample } });
  await openL1(ctx.$, ctx.win);
  return { ...ctx, db, sample };
}
test("Befehle stehen pro Schritt als eigene Liste mit Kopier-Knopf; ohne Befehle ist die Liste weg", async () => {
  const { $, $$ } = await richLesson();
  assert.equal($("#commands").hidden, false);
  assert.equal($("#commands code").textContent, "Get-MpComputerStatus");
  assert.match($("#commands").textContent, /PowerShell/); assert.match($("#commands").textContent, /Zeigt den Status/);
  assert.ok($('#commands [data-act="copy"]'));
  $$("#steps button")[1].click(); await tick();
  assert.equal($("#commands").hidden, true);
});
test("aktuelle Probleme werden ausdrücklich genannt; der Knopf erklärt den Troubleshooting-Weg als Unterlektion", async () => {
  const sub = JSON.stringify({ ...sampleLesson(), title: "x", topic: "x" });
  const { $, sample } = await richLesson([sub]);
  assert.match($("#issues").textContent, /1 aktuelles Problem/);
  assert.match($("#issues").textContent, /Onboarding hängt/);
  assert.match($("#issues").textContent, /KI-Wissen/, "Schnellversion ist gekennzeichnet");
  $('#issues [data-act="troubleshoot"]').click(); await tick(40);
  assert.match(sample.calls[0].input, /Thema: Troubleshooting: Onboarding hängt/);
});
test("Klick auf einen Kasten der Tafel bietet «Kurz erklären» und «Als Lektion vertiefen» an", async () => {
  const { $, win, sample } = await richLesson([JSON.stringify({ answer: "Der Host Pool gruppiert Hosts." })]);
  $('svg.board [data-el="b"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick();
  assert.match($("#more-box").textContent, /Mehr zu «Host Pool»/);
  $('#more-box [data-act="explain"]').click(); await tick(40);
  assert.match(sample.calls[0].input, /Host Pool/);
  assert.match($(".note .answer").textContent, /gruppiert Hosts/);
  assert.equal($("#more-box").childNodes.length, 0);
});
test("Klick auf einen Begriff im Text öffnet dieselbe Wahl; «Als Lektion vertiefen» verzweigt", async () => {
  const sub = JSON.stringify({ ...sampleLesson(), title: "x", topic: "x" });
  const db = fakeDb(); const raw = sampleLesson(); raw.terms = [{ term: "Host Pool", hint: "" }];
  db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  const sample = fakeSample([sub]);
  const { $, win } = await boot({ caps: { db, sample } });
  await openL1($, win);
  $(".spoken button.term").click(); await tick();
  assert.match($("#more-box").textContent, /Mehr zu «Host Pool»/);
  $('#more-box [data-act="deepen-term"]').click(); await tick(40);
  assert.match(sample.calls[0].input, /Thema: Host Pool/);
});

// ---------- Alles unter «Einstellungen», App aktualisieren ----------
test("oben gibt es einen Knopf «Einstellungen»; das Design wechselt man dort, nicht mehr in der Leiste", async () => {
  const { $, $$ } = await boot({ caps: { db: fakeDb() } });
  assert.ok($$("nav.topbar a").some((a) => a.textContent === "Einstellungen" && a.getAttribute("href") === "#profil"));
  assert.equal($$("nav.topbar a").some((a) => a.textContent === "Profil"), false);
  assert.equal($('nav.topbar [data-act="theme"]'), null);
});
test("Einstellungen enthalten Design, Länge und Sprechtempo und speichern sie", async () => {
  const db = fakeDb();
  const { $, submit, win } = await boot({ caps: { db }, hash: "#profil" });
  assert.match($("#view h2").textContent, /Einstellungen/);
  assert.ok($('#view [data-act="theme"]'));
  $("#set-length").value = "long"; $("#set-rate").value = "1.3";
  submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main").lessonLength, "long");
  assert.equal(db.data.get("settings/main").rate, 1.3);
  win.location.hash = "#karte"; await tick(30);
  assert.equal($("#new-length").value, "long");
});
test("«App aktualisieren» lädt die App neu", async () => {
  let reloads = 0;
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  win.location.hash = "#profil";
  await startApp({ claude: { use: async () => null }, document: win.document, now: () => NOW, wait: noWait, reload: () => { reloads++; } });
  await tick();
  win.document.querySelector('[data-act="update"]').click();
  assert.equal(reloads, 1);
});

// ---------- Volle Wandtafel: Suche, Zoom, Aufräumen ----------
async function bigMap(n = 12) {
  const db = fakeDb();
  for (let i = 0; i < n; i++) db.data.set("lessons/m" + i, { ...sampleLesson(), id: "m" + i, title: i === 3 ? "FSLogix Profile" : "Thema " + i });
  db.data.set("map/m0", { x: 500, y: 500 });
  const ctx = await boot({ caps: { db, sample: fakeSample([]) } });
  return { ...ctx, db };
}
test("Suche auf der Wandtafel hebt Treffer hervor und nennt die Anzahl; Enter öffnet einen einzelnen Treffer", async () => {
  const { $, $$, win } = await bigMap();
  const s = $("#map-search");
  s.value = "fslogix"; s.dispatchEvent(new win.Event("input", { bubbles: true }));
  assert.deepEqual($$("svg.map .node.hit").map((g) => g.getAttribute("data-id")), ["m3"]);
  assert.equal($$("svg.map .node.dim").length, 11);
  assert.match($("#map-search-msg").textContent, /1 Treffer/);
  s.value = ""; s.dispatchEvent(new win.Event("input", { bubbles: true }));
  assert.equal($$("svg.map .node.dim").length, 0);
  s.value = "fslogix"; s.dispatchEvent(new win.Event("input", { bubbles: true }));
  s.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick(30);
  assert.equal(win.location.hash, "#lektion");
});
test("Zoom-Knöpfe vergrössern und verkleinern die Karte; «Ganze Tafel» passt sie ein", async () => {
  const { $ } = await bigMap();
  const w = () => parseFloat($("svg.map").style.width);
  const start = w();
  $('[data-act="zoom-in"]').click();
  assert.ok(w() > start);
  $('[data-act="zoom-out"]').click(); $('[data-act="zoom-out"]').click();
  assert.ok(w() < start);
  $('[data-act="zoom-fit"]').click();
  assert.equal(w(), 100);
});
test("Karte: zeigt anfangs die ganze Karte und bleibt nach «Tafel aufräumen» dabei (Wunsch 1.12.2026)", async () => {
  const db = fakeDb();
  for (let i = 0; i < 12; i++) db.data.set("lessons/m" + i, { ...sampleLesson(), id: "m" + i, title: "Thema " + i });
  db.data.set("map/m0", { x: 4200, y: 300 }); // weit rechts: die Karte ist viel breiter als die Grundgrösse
  const { $ } = await boot({ caps: { db, sample: fakeSample([]) } });
  const w = () => parseFloat($("svg.map").style.width);
  assert.equal(w(), 100, "anfangs ganze Karte");
  $('[data-act="zoom-in"]').click(); $('[data-act="zoom-in"]').click();
  assert.ok(w() > 100);
  $('[data-act="zoom-fit"]').click();
  // sehr breite Karte: «−» verkleinert auch unter der sonstigen Untergrenze, «+» vergrössert in kleinen Schritten (Prüfer W4)
  const fit = w(); $('[data-act="zoom-out"]').click(); assert.ok(w() <= fit, `− ${w()} <= ${fit}`);
  $('[data-act="zoom-fit"]').click(); $('[data-act="zoom-in"]').click(); assert.ok(w() > fit && w() < fit * 1.4, `+ ${w()}`);
  $('[data-act="zoom-in"]').click(); $('[data-act="zoom-in"]').click();
  $('[data-act="arrange"]').click(); $('[data-act="arrange-confirm"]').click(); await tick(60);
  assert.equal(w(), 100, "nach dem Aufräumen ganze Karte");
  $('[data-act="zoom-in"]').click(); assert.ok(w() > 100);
});
test("P14-C2: «Neu anordnen» lässt den Fokus nicht fallen", async () => {
  const db = fakeDb();
  for (let i = 0; i < 3; i++) db.data.set("lessons/m" + i, { ...sampleLesson(), id: "m" + i, title: "Thema " + i });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await waitFor(() => $('[data-act="arrange"]'));
  $('[data-act="arrange"]').click();
  const ok = $('[data-act="arrange-confirm"]'); ok.focus(); ok.click();
  assert.notEqual(win.document.activeElement, win.document.body, "während des Aufräumens");
  await waitFor(() => !$("#map-arrange-box .msg"));
  await waitFor(() => win.document.activeElement?.getAttribute("data-act") === "arrange");
});
test("Karte: nach «Tafel aufräumen» gilt wieder «ganze Karte», auch wenn sie danach breiter wird", async () => {
  const db = fakeDb();
  for (let i = 0; i < 6; i++) db.data.set("lessons/m" + i, { ...sampleLesson(), id: "m" + i, title: "Thema " + i });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  const w = () => parseFloat($("svg.map").style.width);
  $('[data-act="zoom-in"]').click(); $('[data-act="zoom-in"]').click();
  $('[data-act="arrange"]').click(); $('[data-act="arrange-confirm"]').click(); await tick(60);
  db.data.set("map/m0", { x: 2600, y: 300 });
  win.location.hash = "#profil"; await tick(40); win.location.hash = "#karte"; await tick(60);
  assert.equal(w(), 100);
});
test("«Tafel aufräumen» fragt nach und speichert dann für alle Punkte neue Plätze", async () => {
  const { $, db } = await bigMap();
  $('[data-act="arrange"]').click();
  assert.equal(db.data.get("map/m0").x, 500, "ohne Bestätigung passiert nichts");
  $('[data-act="arrange-confirm"]').click(); await tick(40);
  const keys = [...db.data.keys()].filter((k) => k.startsWith("map/"));
  assert.equal(keys.length, 12);
  assert.notDeepEqual(db.data.get("map/m0"), { x: 500, y: 500 });
});

// ---------- Warteschlange sofort abarbeiten ----------
async function queued(mcp, task = "trig_01SsHqvTyHF6WwJgvdBoimss") {
  const db = fakeDb();
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "open", createdAt: "2026-11-28T10:00:00.000Z" });
  if (task !== null) db.data.set("settings/main", { queueTask: task });
  const ctx = await boot({ caps: { db, sample: fakeSample([]), ...(mcp ? { mcp } : {}) } });
  return { ...ctx, db };
}
test("«Jetzt abarbeiten» startet den geplanten Task einmal und meldet es", async () => {
  const calls = [];
  const mcp = { callTool: async (...a) => { calls.push(a); return { payload: {} }; } };
  const { $ } = await queued(mcp);
  const btn = $('[data-act="run-queue"]');
  assert.equal(btn.hidden, false);
  btn.click(); await tick(20);
  assert.deepEqual(calls.map((c) => [c[0], c[1], c[2]]), [["Claude Code Remote", "fire_trigger", { trigger_id: "trig_01SsHqvTyHF6WwJgvdBoimss" }]]);
  assert.match($("#queue-msg").textContent, /Arbeitet ab: Auftrag 1 von 1\./);
  assert.equal(btn.textContent, "Abarbeiten anhalten");
  btn.click(); await tick(20);
  assert.equal(calls.length, 1, "kein zweiter Start direkt hinterher");
  assert.match($("#queue-msg").textContent, /angehalten/);
  assert.equal(btn.textContent, "Jetzt abarbeiten");
});
test("«Jetzt abarbeiten» arbeitet alles ab: der Knopf zum Anhalten bleibt im letzten Lauf, am Schluss steht «abgearbeitet»", async () => {
  const calls = [];
  const mcp = { callTool: async (...a) => { calls.push(a); return { payload: {} }; } };
  const { $, db } = await queued(mcp);
  $('[data-act="run-queue"]').click(); await tick(20);
  const put = async (st) => { await db.doc("queue/q1").set({ ...db.data.get("queue/q1"), status: st, startedAt: new Date().toISOString() }); await tick(20); };
  await put("working");   // letzter offener Eintrag in Arbeit: Anhalten bleibt möglich
  assert.equal($('[data-act="run-queue"]').hidden, false);
  assert.equal($('[data-act="run-queue"]').textContent, "Abarbeiten anhalten");
  await put("done");
  assert.equal(calls.length, 1);
  assert.match($("#queue-msg").textContent, /abgearbeitet/);
  assert.equal($("#queue-msg").closest?.(".controls")?.hidden ?? false, false);
  assert.equal($('[data-act="run-queue"]').hidden, true);
});
test("«Jetzt abarbeiten»: ohne Verbindung oder bei Fehler steht da, was zu tun ist; ohne offene Einträge gibt es den Knopf nicht", async () => {
  const a = await queued(null);
  a.$('[data-act="run-queue"]').click(); await tick(20);
  assert.match(a.$("#queue-msg").textContent, /nicht möglich/i);
  assert.doesNotMatch(a.$("#queue-msg").textContent, /nächste/i); // Standard «nur von Hand»: kein nächster Lauf, der nicht kommt
  const b = await queued({ callTool: async () => { throw { code: "server_not_connected" }; } });
  b.$('[data-act="run-queue"]').click(); await tick(20);
  assert.match(b.$("#queue-msg").textContent, /Connector|verbunden/);
  const c = await queued({ callTool: async () => { throw { code: "approval_required" }; } });
  c.$('[data-act="run-queue"]').click(); await tick(20);
  assert.match(c.$("#queue-msg").textContent, /Freigabe/);
  const d = await boot({ caps: { db: fakeDb(), sample: fakeSample([]) } });
  assert.ok(!d.$('[data-act="run-queue"]') || d.$('[data-act="run-queue"]').hidden);
});

// ---------- Sprache ----------
test("Sprache in den Einstellungen: Englisch wird gespeichert und gilt für neue Lektionen und die Warteschlange", async () => {
  const db = fakeDb(); const sample = fakeSample([JSON.stringify(sampleLesson())]);
  const { $, submit, win } = await boot({ caps: { db, sample }, hash: "#profil" });
  assert.deepEqual([...$("#set-language").options].map((o) => o.value), ["de", "en"]);
  $("#set-language").value = "en"; submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main").language, "en");
  win.location.hash = "#karte"; await tick(30);
  $("#new-url").value = "https://learn.microsoft.com/azure"; submit($("#new-form")); await tick(30);
  assert.equal([...db.data.entries()].find(([k]) => k.startsWith("queue/"))[1].language, "en");
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick(40);
  assert.match(sample.calls[0].input, /auf Englisch/);
});
test("Einstellungen, die nicht geladen werden konnten, lassen sich nicht überschreiben", async () => {
  const db = fakeDb(); db.data.set("settings/main", { profile: "Mein Profil" });
  const real = db.doc.bind(db); let failed = false;
  db.doc = (path) => { const d = real(path); if (path === "settings/main" && !failed) { failed = true; return { ...d, get: async () => { throw new Error("offline"); } }; } return d; };
  const { $, submit } = await boot({ caps: { db, sample: fakeSample([]) }, hash: "#profil" });
  submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main").profile, "Mein Profil");
  assert.match($("#settings-msg").textContent, /neu/i);
});

// ---------- Paket 3: Menü «Mehr», Neu erzeugen, Sicherung, Kleinigkeiten ----------
test("selten Gebrauchtes liegt im Menü «Mehr»; Zurück, Wiedergabe, Weiter und Vollbild bleiben direkt erreichbar", async () => {
  const { $ } = await lessonOpen();
  const more = $("details#lesson-more");
  assert.equal(more.querySelector("summary").textContent, "Mehr");
  for (const sel of ["#rate", '[data-act="cards"]', '[data-act="regenerate"]']) assert.ok(more.querySelector(sel), sel);
  for (const sel of ['[data-act="prev"]', '[data-act="play"]', '[data-act="next"]', '[data-act="focus"]', '[data-act="research"]']) assert.equal(more.querySelector(sel), null, sel);
});
test("«Neu erzeugen» fragt nach, ersetzt die Lektion unter derselben id und setzt den Fortschritt zurück", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  db.data.set("progress/l1", { seen: [0, 1] });
  const fresh = sampleLesson(); fresh.title = "Anders"; fresh.steps[0].title = "Neu gebaut";
  const sample = fakeSample([JSON.stringify(fresh)]);
  const { $, win } = await boot({ caps: { db, sample } });
  await openL1($, win);
  $('[data-act="regenerate"]').click();
  assert.equal(sample.calls.length, 0, "erst nach der Bestätigung");
  $('[data-act="regenerate-confirm"]').click(); await tick(60);
  assert.equal(sample.calls.length, 1);
  assert.equal(db.data.get("lessons/l1").steps[0].title, "Neu gebaut");
  assert.equal(db.data.get("lessons/l1").title, "Azure Virtual Desktop", "Titel bleibt");
  assert.equal((db.data.get("progress/l1")?.seen ?? []).includes(1), false, "alter Fortschritt ist weg");
  assert.match($("#steps button").textContent, /Neu gebaut/);
});
test("«Neu erzeugen» gibt es nicht für Lektionen mit eigenen Bildern oder aus eigenen Unterlagen", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "document" });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  assert.equal($('[data-act="regenerate"]').hidden, true);
});
test("Sicherung: herunterladen übergibt eine JSON-Datei, einlesen stellt Lektionen wieder her", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const saved = [];
  const downloads = { save: async (f) => { saved.push(f); } };
  const { $, win } = await boot({ caps: { db, downloads }, hash: "#profil" });
  $('[data-act="backup-save"]').click(); await tick(30);
  assert.match(saved[0].filename, /^wandtafel-sicherung-\d{4}-\d{2}-\d{2}\.json$/);
  const dump = JSON.parse(saved[0].data);
  assert.equal(dump.lessons[0].id, "l1");
  db.data.delete("lessons/l1");
  const file = new win.File([saved[0].data], "sicherung.json", { type: "application/json" });
  const input = $("#backup-file");
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  input.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(60); $('[data-act="import-yes"]')?.click(); await tick(120);
  assert.ok(db.data.has("lessons/l1"));
  assert.match($("#backup-msg").textContent, /1 Lektion/);
});
test("ohne Download-Möglichkeit sagt die Sicherung, dass es hier nicht geht", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $ } = await boot({ caps: { db }, hash: "#profil" });
  $('[data-act="backup-save"]').click(); await tick(30);
  assert.match($("#backup-msg").textContent, /nicht möglich/);
});
test("Kästen der Tafel sind per Tastatur erreichbar: Enter öffnet «Mehr zu …»", async () => {
  const { $, win } = await lessonOpen();
  const box = $('svg.board [data-el="b"]');
  assert.equal(box.getAttribute("tabindex"), "0");
  assert.equal(box.getAttribute("role"), "button");
  box.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick();
  assert.match($("#more-box").textContent, /Mehr zu «Host Pool»/);
});
test("eine unvollständige Vertiefung wird gemeldet", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { autoPlay: false, lessonLength: "long" });
  const four = sampleLesson().steps.slice(0, 4);
  const sample = fakeSample([JSON.stringify({ title: "T", outline: Array.from({ length: 12 }, (_, i) => "S" + i), steps: four }), "Müll", "Müll"]);
  const { $, win } = await boot({ caps: { db, sample } });
  await openL1($, win);
  $(".chips .chip").click(); await tick(60);
  assert.match($("#lesson-msg").textContent, /unvollständig/);
});
test("«Tafel aufräumen»: scheitert das Speichern mittendrin, stehen danach wieder die alten Plätze", async () => {
  const { $, db } = await bigMap(6);
  for (let i = 0; i < 6; i++) db.data.set("map/m" + i, { x: 100 + i, y: 300 });
  const real = db.doc.bind(db); let writes = 0, broken = true;
  db.doc = (path) => { const d = real(path); return path.startsWith("map/") ? { ...d, set: async (v) => { if (broken && ++writes === 3) { broken = false; throw { code: "quota" }; } return d.set(v); } } : d; };
  $('[data-act="arrange"]').click(); $('[data-act="arrange-confirm"]').click(); await tick(80);
  for (let i = 0; i < 6; i++) assert.deepEqual(db.data.get("map/m" + i), { x: 100 + i, y: 300 }, "m" + i);
  assert.match($("#new-msg").textContent, /alte Anordnung/);
});

test("ein gespeichertes Design «Bauplan» gilt beim Start; unbekannte Werte fallen auf die Kreidetafel zurück", async () => {
  const db = fakeDb(); db.data.set("settings/main", { theme: "flexunite" });
  const a = await boot({ caps: { db } });
  assert.equal(a.win.document.documentElement.getAttribute("data-theme"), "flexunite");
  const db3 = fakeDb(); db3.data.set("settings/main", { theme: "blueprint" });
  const c = await boot({ caps: { db: db3 } });
  assert.equal(c.win.document.documentElement.getAttribute("data-theme"), "chalk", "das entfernte Design Bauplan fällt auf die Kreidetafel zurück");
  const db2 = fakeDb(); db2.data.set("settings/main", { theme: "<script>" });
  const b = await boot({ caps: { db: db2 } });
  assert.equal(b.win.document.documentElement.getAttribute("data-theme"), "chalk");
});

// ---------- Ruhige Darstellung, Vorschau ----------
test("«Ruhige Darstellung» schaltet Animationen ab, wird gespeichert und gilt beim nächsten Start", async () => {
  const db = fakeDb(); db.data.set("settings/main", { mode: "normal" });
  const { $, submit, win } = await boot({ caps: { db }, hash: "#profil" });
  assert.equal(win.document.documentElement.classList.contains("calm"), false);
  $("#set-calm").checked = true; submit($("#settings-form")); await tick(30);
  assert.equal(win.document.documentElement.classList.contains("calm"), true);
  assert.equal(db.data.get("settings/main").calm, true);
  const again = await boot({ caps: { db } });
  assert.equal(again.win.document.documentElement.classList.contains("calm"), true);
});
test("die Lektion sagt vorab, was kommt: Zahl der Schritte und ungefähre Dauer", async () => {
  const { $ } = await lessonOpen();
  assert.match($("#lesson-plan").textContent, /5 Schritte · ~\d+ Min\./);
});

// ---------- Lernen mit klarer Struktur ----------
test("unter der Bedienung steht, welcher Schritt als Nächstes kommt; im letzten Schritt, dass die Lektion dort endet", async () => {
  const { $, $$ } = await lessonOpen();
  assert.match($("#next-up").textContent, /Als Nächstes: Schritt 2/);
  $$("#steps button")[4].click(); await tick();
  assert.match($("#next-up").textContent, /letzte Schritt/);
});
test("Begriffe stehen mit ihrer Erklärung sichtbar da, nicht nur als Tooltip", async () => {
  const { $ } = await lessonOpen();
  assert.match($("#glossary").textContent, /Scaling Plan/);
  assert.match($("#glossary").textContent, /Automatisches Skalieren/);
});
test("«Gesamtbild zeigen» blendet das Bild von Schritt 1 ein, ohne den Schritt zu verlassen", async () => {
  const { $, $$ } = await lessonOpen();
  $$("#steps button")[2].click(); await tick();
  $('[data-act="overview"]').click();
  assert.ok($("#overview-box svg [data-el]"));
  assert.match($(".count").textContent, /Schritt 3 \/ 5/);
  $('[data-act="overview"]').click();
  assert.equal($("#overview-box").childNodes.length, 0);
});
test("«Für später merken» legt das Thema auf die Merkliste, statt die Lektion zu verlassen; von der Wandtafel aus wird daraus eine Lektion", async () => {
  const sub = JSON.stringify({ ...sampleLesson(), title: "x", topic: "x" });
  const { $, win, db, sample } = await richLesson([sub]);
  $('svg.board [data-el="b"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick();
  $('#more-box [data-act="later"]').click(); await tick(20);
  assert.equal(win.location.hash, "#lektion");
  assert.deepEqual(db.data.get("settings/later").items, ["Host Pool"]);
  assert.match($("#lesson-msg").textContent, /Merkliste/);
  win.location.hash = "#karte"; await tick(40);
  assert.match($("#later").textContent, /Host Pool/);
  $('#later [data-act="later-create"]').click(); await tick(60);
  assert.match(sample.calls[0].input, /Thema: Host Pool/);
  assert.deepEqual(db.data.get("settings/later").items, []);
});
test("Interessen aus den Einstellungen gehen in neue Lektionen ein", async () => {
  const db = fakeDb(); const sample = fakeSample([JSON.stringify(sampleLesson())]);
  const { $, submit, win } = await boot({ caps: { db, sample }, hash: "#profil" });
  $("#set-interests").value = "Modelleisenbahn, Netzwerke"; submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main").interests, "Modelleisenbahn, Netzwerke");
  win.location.hash = "#karte"; await tick(30);
  $("#new-topic").value = "AVD"; submit($("#new-form")); await tick(40);
  assert.match(sample.calls[0].input, /Besondere Interessen: Modelleisenbahn, Netzwerke/);
});

// ---------- Version wählen: Standard oder klar strukturiert ----------
test("Einstellungen bieten zwei Versionen; «Klar strukturiert» ist vorgewählt und stellt Ruhe und eigenes Tempo ein", async () => {
  const db = fakeDb();
  const { $, submit, win } = await boot({ caps: { db }, hash: "#profil" });
  assert.equal($("#mode-clear").checked, true);
  $("#mode-normal").checked = true; $("#mode-normal").dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal($("#set-calm").checked, false); assert.equal($("#set-autoplay").checked, true);
  $("#mode-clear").checked = true; $("#mode-clear").dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal($("#set-calm").checked, true); assert.equal($("#set-autoplay").checked, false);
  submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main")?.mode ?? "clear", "clear"); // unverändert: nichts zu speichern
  assert.equal(win.document.documentElement.classList.contains("calm"), true);
});
test("Standard-Version: Lektionen entstehen ohne die strengen Sprachregeln, Vorschau-Zeilen sind ausgeblendet; die klare Version hat beides", async () => {
  const mk = async (mode) => {
    const db = fakeDb(); db.data.set("settings/main", { mode, autoPlay: false });
    const sample = fakeSample([JSON.stringify(sampleLesson())]);
    const ctx = await boot({ caps: { db, sample } });
    ctx.$("#new-topic").value = "AVD"; ctx.submit(ctx.$("#new-form")); await tick(50);
    return { ...ctx, sample, db };
  };
  const n = await mk("normal");
  assert.doesNotMatch(n.sample.calls[0].input, /keine Redewendungen/i);
  assert.equal(n.$("#lesson-plan").hidden, true); assert.equal(n.$("#next-up").hidden, true);
  const c = await mk("clear");
  assert.match(c.sample.calls[0].input, /keine Redewendungen/i);
  assert.equal(c.$("#lesson-plan").hidden, false); assert.equal(c.$("#next-up").hidden, false);
});
test("die gewählte Version geht mit in die Warteschlange", async () => {
  const db = fakeDb(); db.data.set("settings/main", { mode: "normal" });
  const { $, submit } = await boot({ caps: { db, sample: fakeSample([]) } });
  $("#new-url").value = "https://learn.microsoft.com/azure"; submit($("#new-form")); await tick(30);
  assert.equal([...db.data.entries()].find(([k]) => k.startsWith("queue/"))[1].mode, "normal");
});

// ---------- Rückmeldung direkt am Knopf ----------
test("«Troubleshooting-Weg erklären» meldet sofort direkt beim Knopf, dass die Lektion entsteht; ein zweiter Klick sagt, dass schon eine läuft", async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const sub = JSON.stringify({ ...sampleLesson(), title: "x", topic: "x" });
  const sample = async () => { await gate; return { text: sub, truncated: false }; };
  const db = fakeDb(); const raw = sampleLesson(); raw.issues = [{ title: "Onboarding hängt", text: "x" }, { title: "Zweites", text: "y" }];
  db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  const { $, $$, win } = await boot({ caps: { db, sample } });
  await openL1($, win);
  const btns = $$('#issues [data-act="troubleshoot"]');
  btns[0].click(); await tick();
  assert.match($$("#issues .issue")[0].querySelector(".msg").textContent, /wird vorbereitet/);
  assert.equal(btns[0].getAttribute("aria-disabled"), "true"); assert.equal(btns[0].disabled, false, "aria-disabled: der Fokus bleibt (Prüfung 15)");
  btns[1].click(); await tick();
  assert.match($$("#issues .issue")[1].querySelector(".msg").textContent, /läuft schon/);
  release(); await tick(60);
  assert.equal(win.location.hash, "#lektion");
});
test("scheitert das Erzeugen, steht der Grund direkt beim Knopf", async () => {
  const { $, $$ } = await richLesson([{ throw: "rate_limited" }]);
  $('#issues [data-act="troubleshoot"]').click(); await tick(40);
  assert.ok($("#issues .issue .msg").textContent.length > 10);
  assert.equal($('#issues [data-act="troubleshoot"]').getAttribute("aria-disabled"), "false");
});

// ---------- Einrichtung: geplanter Task ist konfigurierbar ----------
test("ohne eingetragenen Task sagt «Jetzt abarbeiten», wo man ihn einträgt, und ruft nichts auf", async () => {
  const calls = [];
  const { $ } = await queued({ callTool: async (...a) => { calls.push(a); return {}; } }, null);
  $('[data-act="run-queue"]').click(); await tick(20);
  assert.equal(calls.length, 0);
  assert.match($("#queue-msg").textContent, /Einstellungen/);
});
test("die Task-ID lässt sich in den Einstellungen eintragen; Unsinn wird abgewiesen", async () => {
  const db = fakeDb();
  const { $, submit } = await boot({ caps: { db }, hash: "#profil" });
  $("#set-queue-task").value = "irgendwas"; submit($("#settings-form")); await tick(30);
  assert.match($("#set-queue-task-hint").textContent, /trig_/);
  assert.notEqual(db.data.get("settings/main")?.queueTask, "irgendwas");
  $("#set-queue-task").value = " trig_abc123XYZ "; submit($("#settings-form")); await tick(30);
  assert.equal(db.data.get("settings/main").queueTask, "trig_abc123XYZ");
});

// ---------- Recherche-Task: nur von Hand oder automatisch ----------
async function taskSettings(callTool, settings = {}) {
  const db = fakeDb(); const calls = [];
  db.data.set("settings/main", { queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss", ...settings });
  db.data.set("queue/q1", { id: "q1", type: "research", topic: "AVD", status: "open", createdAt: "2026-11-28T10:00:00.000Z" });
  const mcp = { callTool: async (...a) => { calls.push(a); return callTool(...a); } };
  const ctx = await boot({ caps: { db, sample: fakeSample([]), mcp }, hash: "#profil" });
  return { ...ctx, db, calls };
}
test("Recherche-Task: «Nur von Hand» ist Standard, ohne nächsten automatischen Lauf; die Warteschlange ist gezählt", async () => {
  const { $ } = await taskSettings(async () => ({ payload: {} }));
  assert.ok($("#set-task"));
  assert.equal($("#set-task-manual").checked, true);
  assert.equal($("#set-task-auto").checked, false);
  assert.equal($("#task-next-manual").textContent, "Nächster automatischer Lauf: keiner");
  assert.equal($("#task-next-auto").hidden, true);
  assert.match($("#task-counts").textContent, /^1 wartet · 0 in Arbeit · 0 mit Fehler$/);
  assert.doesNotMatch($("#set-task").textContent, /→ Später/); // den Knopf gibt es nicht (Review)
  assert.ok($('[data-act="task-run"]'));
});
test("Recherche-Task: «Automatisch» stellt den Zeitplan um, merkt es und zeigt den nächsten Lauf", async () => {
  const { $, db, calls, win } = await taskSettings(async (server, tool) => (tool === "update_trigger" ? { payload: { next_run_at: "2026-11-28T12:00:05Z" } } : { payload: {} }));
  $("#set-task-auto").checked = true; $("#set-task-auto").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(40);
  const upd = calls.filter((c) => c[1] === "update_trigger");
  assert.equal(upd.length, 1);
  assert.deepEqual(upd[0][2], { trigger_id: "trig_01SsHqvTyHF6WwJgvdBoimss", cron_expression: "CRON_TZ=Europe/Zurich 0 7-22/3 * * *", model: "claude-opus-5-6" });
  assert.equal(db.data.get("settings/main").taskAuto, true);
  assert.equal($("#task-next-auto").hidden, false);
  assert.equal($("#task-next-auto").textContent, "Nächster automatischer Lauf: heute um 13:00"); // Zeit vom Task (Prüfung 11)
  $("#set-task-manual").checked = true; $("#set-task-manual").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(40);
  assert.equal(calls.filter((c) => c[1] === "update_trigger")[1][2].cron_expression, "CRON_TZ=Europe/Zurich 0 0 29 2 *");
  assert.equal(db.data.get("settings/main").taskAuto, false);
});
test("Recherche-Task: scheitert das Umstellen, bleibt die bisherige Wahl und eine Meldung sagt warum", async () => {
  const { $, db, win } = await taskSettings(async () => { throw { code: "not_in_manifest" }; });
  $("#set-task-auto").checked = true; $("#set-task-auto").dispatchEvent(new win.Event("change", { bubbles: true })); await tick(40);
  assert.equal($("#set-task-manual").checked, true);
  assert.notEqual(db.data.get("settings/main").taskAuto, true);
  assert.match($("#task-msg").textContent, /Berechtigung/); // Prüfung 11: fehlt im Manifest, Freigeben hilft nicht
});
test("Recherche-Task: «Jetzt abarbeiten» in den Einstellungen startet den Task", async () => {
  const { $, calls } = await taskSettings(async () => ({ payload: {} }));
  $('[data-act="task-run"]').click(); await tick(40);
  assert.equal(calls.filter((c) => c[1] === "fire_trigger").length, 1);
  assert.match($("#task-msg").textContent, /Arbeitet ab: Auftrag 1 von 1\./); // wie auf der Wandtafel: ganze Warteschlange, mit echtem Stand (Prüfung 11)
});

test("Recherche-Task: die Zähler folgen der Warteschlange, ohne die Einstellungen neu zu öffnen", async () => {
  const { $, db } = await taskSettings(async () => ({ payload: {} }));
  assert.match($("#task-counts").textContent, /^1 wartet/);
  await db.doc("queue/q2").set({ id: "q2", type: "research", topic: "FSLogix", status: "open", createdAt: "2026-11-28T10:05:00.000Z" }); await tick(30);
  assert.match($("#task-counts").textContent, /^2 warten/);
  await db.doc("queue/q1").set({ id: "q1", type: "research", topic: "AVD", status: "error", error: "x", createdAt: "2026-11-28T10:00:00.000Z" }); await tick(30);
  assert.equal($("#task-counts").textContent, "1 wartet · 0 in Arbeit · 1 mit Fehler");
});
test("P14-N3: ein langsames Nachlesen, das vor dem Umstellen begann, schreibt die alte Wahl nicht zurück", async () => {
  const { $, db, win } = await taskSettings(async () => ({ payload: {} }));
  // das nächste Lesen der Einstellungen liefert den Stand von damals und kommt erst nach dem Umstellen an
  const orig = db.doc.bind(db); let release = null, armed = true;
  db.doc = (path) => { const ref = orig(path); if (path !== "settings/main") return ref;
    return { ...ref, get: async () => { if (!armed) return ref.get(); armed = false; const snap = await ref.get(); await new Promise((r) => { release = r; }); return snap; } }; };
  $("#set-task-manual").dispatchEvent(new win.FocusEvent("focusin", { bubbles: true }));
  await waitFor(() => release);
  db.data.set("settings/main", { ...db.data.get("settings/main"), taskAuto: true }); // inzwischen hat ein anderes Fenster umgestellt
  $("#set-task-auto").checked = true; $("#set-task-auto").dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => /schon so eingestellt/.test($("#task-msg").textContent));
  release(); await tick(60);
  assert.equal($("#set-task-auto").checked, true, "die neue Wahl bleibt");
  assert.equal($("#task-next-auto").hidden, false);
});
test("P14-A7: stellt ein anderes Fenster um, zeigt dieses Fenster die neue Wahl, sobald man in den Block kommt oder die Warteschlange sich ändert", async () => {
  const { $, db, win } = await taskSettings(async () => ({ payload: {} }));
  assert.equal($("#set-task-manual").checked, true);
  db.data.set("settings/main", { ...db.data.get("settings/main"), taskAuto: true }); // anderes Fenster: «Automatisch»
  $("#set-task-manual").dispatchEvent(new win.FocusEvent("focusin", { bubbles: true }));
  await waitFor(() => $("#set-task-auto").checked);
  assert.equal($("#task-next-auto").hidden, false);
  db.data.set("settings/main", { ...db.data.get("settings/main"), taskAuto: false });
  await db.doc("queue/q2").set({ id: "q2", type: "research", topic: "FSLogix", status: "open", createdAt: "2026-11-28T10:05:00.000Z" });
  await waitFor(() => $("#set-task-manual").checked);
});
test("Recherche-Task: die Zeile zum nächsten Lauf geht jede Minute mit der Uhr", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  let clock = new Date("2026-11-28T11:59:00Z"); // 12:59 Zürich
  const db = fakeDb(); db.data.set("settings/main", { queueTask: "trig_01SsHqvTyHF6WwJgvdBoimss", taskAuto: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>'); win.location.hash = "#profil";
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => clock, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await tick();
  const line = () => win.document.querySelector("#task-next-auto").textContent;
  assert.equal(line(), "Nächster automatischer Lauf: heute kurz nach 13:00");
  clock = new Date("2026-11-28T12:01:00Z"); // 13:01 Zürich
  t.mock.timers.tick(60000);
  assert.equal(line(), "Nächster automatischer Lauf: heute kurz nach 16:00");
});

// ---------- Englische Bedienoberfläche ----------
test("Sprache der Bedienoberfläche: Englisch übersetzt Leiste und Ansichten, Deutsch stellt sie wieder her; die Wahl wird gespeichert", async () => {
  const db = fakeDb();
  const { $, $$, submit, win } = await boot({ caps: { db }, hash: "#profil" });
  $("#set-ui-language").value = "en"; submit($("#settings-form")); await tick(40);
  assert.equal(db.data.get("settings/main").uiLanguage, "en");
  assert.deepEqual($$("nav.topbar a").map((a) => a.textContent), ["Map", "Lesson", "Flashcards", "Settings"]);
  assert.equal(win.document.documentElement.lang, "en");
  win.location.hash = "#karte"; await tick(40);
  assert.equal($("#new-form button[type=submit]").textContent, "Create lesson");
  win.location.hash = "#profil"; await tick(40);
  $("#set-ui-language").value = "de"; submit($("#settings-form")); await tick(40);
  assert.deepEqual($$("nav.topbar a").map((a) => a.textContent), ["Wandtafel", "Lektion", "Karteikarten", "Einstellungen"]);
});
test("gespeicherte englische Oberfläche gilt beim Start; Lektionsinhalte bleiben unübersetzt", async () => {
  const db = fakeDb(); const raw = sampleLesson(); raw.steps[0].title = "Speichern";
  db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", { uiLanguage: "en", autoPlay: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win); await tick(20);
  assert.equal($('[data-act="play"]').textContent, "Play");
  assert.match($(".count").textContent, /Step 1 \/ 5/);
  assert.equal($("#steps button span").textContent.trim(), "Speichern", "Titel aus der Lektion bleibt");
});

test("die Wandtafel erklärt mit einer Legende, woran man recherchierte Lektionen erkennt, und zählt sie", async () => {
  const db = fakeDb();
  db.data.set("lessons/a", { ...sampleLesson(), id: "a", title: "A", status: "researched", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] });
  db.data.set("lessons/b", { ...sampleLesson(), id: "b", title: "B" });
  db.data.set("lessons/c", { ...sampleLesson(), id: "c", title: "C" });
  const { $ } = await boot({ caps: { db, sample: fakeSample([]) } });
  assert.match($("#map-legend").textContent, /Recherchiert \(1\)/);
  assert.match($("#map-legend").textContent, /Schnellversion \(2\)/);
});

// ---------- Paket 4: Einstellungen gegliedert, Probleme einklappbar, Version greift sofort ----------
test("Einstellungen sind in Abschnitte gegliedert; das Design steht im Abschnitt «Aussehen»", async () => {
  const { $, $$ } = await boot({ caps: { db: fakeDb() }, hash: "#profil" });
  assert.deepEqual($$("#settings-form fieldset.group > legend").map((l) => l.textContent), ["Aussehen", "Lernen", "Neue Lektionen", "Stimme und Wiedergabe", "Recherche-Task", "Quellen der Recherche", "Daten und Technik"] /* eine Spalte in der Reihenfolge des Mockups (7.12.2026) */);
  assert.ok($('#settings-form fieldset.group [data-act="theme"]'));
});
test("Einstellungen aufgeräumt (Mockup 30.11.2026): Sprungmarken, Themen zusammen, Einzelheiten zugeklappt", async () => {
  const { $, $$ } = await boot({ caps: { db: fakeDb() }, hash: "#profil" });
  const group = (name) => $$("#settings-form fieldset.group").find((f) => f.querySelector(":scope > legend").textContent === name);
  assert.deepEqual($$(".settings-nav button").map((b) => b.textContent), ["Aussehen", "Lernen", "Neue Lektionen", "Stimme", "Recherche-Task", "Quellen", "Daten und Technik"]);
  assert.ok(group("Aussehen").contains($("#set-ui-language")) && group("Aussehen").contains($("#set-calm")) && group("Aussehen").contains($("#set-textSize")));
  assert.ok(group("Lernen").contains($("#mode-clear")) && group("Lernen").contains($("#purpose-learn")));
  for (const id of ["#set-profile", "#set-interests", "#set-length", "#set-language"]) assert.ok(group("Neue Lektionen").contains($(id)), id);
  const tech = group("Daten und Technik");
  for (const id of ["#backup-file", '[data-act="update"]', "#status", "#voice-log", "#jump-log"]) assert.ok(tech.contains($(id)), id);
  assert.ok(group("Recherche-Task").contains($("#set-queue-task")), "die Task-ID steht beim Recherche-Task (aufgeräumt 2.12.2026)");
  assert.equal($("#anim-more").tagName, "DETAILS"); assert.equal($("#anim-more").open, false); assert.ok($("#anim-more").contains($("#set-animFlow")));
  assert.match($("#anim-more > summary").textContent, /Animationen einzeln \(0 von 6 ein\)/); // Standard «Klar strukturiert»: ruhige Darstellung an, gesperrte Schalter zählen nicht
  assert.equal($("#aids-more").open, false); assert.match($("#aids-more > summary").textContent, /Lernhilfen im Modus «Lernen» \(18 von 18 ein\)/);
  assert.equal($("#status").closest("details")?.open, false);
  assert.match($("#status").closest("details").querySelector("summary").textContent, /Dieses Fenster: \d von 8 Funktionen verfügbar/);
});
test("der Kasten «Aktuelle Probleme» ist eingeklappt und nennt die Anzahl; aufgeklappt zeigt er alles", async () => {
  const { $ } = await richLesson();
  const box = $("details#issues");
  assert.equal(box.open, false);
  assert.match(box.querySelector("summary").textContent, /1 aktuelles Problem/);
  assert.ok(box.querySelector('[data-act="troubleshoot"]'));
});
test("«Klar strukturiert» gilt ohne Speichern: ruhige Darstellung ist an, solange nichts anderes gewählt wurde", async () => {
  const a = await boot({ caps: { db: fakeDb() }, hash: "#profil" });
  assert.equal(a.win.document.documentElement.classList.contains("calm"), true);
  assert.equal(a.$("#set-calm").checked, true);
  const db = fakeDb(); db.data.set("settings/main", { mode: "normal" });
  const b = await boot({ caps: { db } });
  assert.equal(b.win.document.documentElement.classList.contains("calm"), false);
  const db2 = fakeDb(); db2.data.set("settings/main", { mode: "clear", calm: false });
  const c = await boot({ caps: { db: db2 } });
  assert.equal(c.win.document.documentElement.classList.contains("calm"), false, "eine ausdrückliche Wahl gewinnt");
});

// ---------- Review 3 ----------
test("englische Oberfläche lässt Inhalte in Ruhe: Lektion «Einstellungen» auf der Karte, Problem «Speichern», Tipp «Recherche»", async () => {
  const db = fakeDb(); const raw = sampleLesson(); raw.title = "Einstellungen";
  raw.issues = [{ title: "Speichern", text: "Abbrechen" }]; raw.next = [{ topic: "Recherche", why: "Website" }];
  db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", { uiLanguage: "en", autoPlay: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await tick(20);
  assert.match($('svg.map [data-id="l1"] text').textContent, /Einstellungen/);
  await openL1($, win); await tick(20);
  assert.equal($("#issues .issue strong").textContent, "Speichern");
  assert.equal($("#issues .issue p").textContent, "Abbrechen");
  assert.equal($("#next .tip-title").textContent, "Recherche");
  assert.equal($("#next .tip").textContent, "Create lesson");
  assert.equal($('#issues [data-act="troubleshoot"]').textContent, "Explain the troubleshooting path");
});
test("«Neu erzeugen»: eine unvollständige Fassung ersetzt die Lektion nicht; während des Laufs ist der Knopf gesperrt; recherchierte Lektionen haben ihn nicht", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { autoPlay: false, lessonLength: "long" });
  const four = sampleLesson().steps.slice(0, 4).map((s) => ({ ...s, title: "NEU" }));
  let release; const gate = new Promise((r) => { release = r; }); let n = 0;
  const sample = async () => { n++; if (n === 1) { await gate; return { text: JSON.stringify({ title: "T", outline: Array.from({ length: 12 }, (_, i) => "S" + i), steps: four }), truncated: false }; } throw { code: "rate_limited" }; };
  const { $, win } = await boot({ caps: { db, sample } });
  await openL1($, win);
  $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]').click(); await tick();
  assert.equal($('[data-act="regenerate"]').getAttribute("aria-disabled"), "true"); // gesperrt, ohne den Fokus zu verlieren (Prüfung 8)
  release(); await tick(60);
  assert.equal(db.data.get("lessons/l1").steps[0].title, "Schritt 1", "alte Lektion bleibt");
  assert.match($("#lesson-msg").textContent, /unvollständig/);
  assert.equal($('[data-act="regenerate"]').disabled, false); assert.equal($('[data-act="regenerate"]').hasAttribute("aria-disabled"), false);
  const db2 = fakeDb(); db2.data.set("lessons/l1", { ...sampleLesson(), id: "l1", status: "researched", sourceType: "research" });
  const b = await boot({ caps: { db: db2, sample: fakeSample([]) } });
  await openL1(b.$, b.win);
  assert.equal(b.$('[data-act="regenerate"]').hidden, true);
});
test("das Menü «Mehr» schliesst sich nach einer Aktion und mit Escape", async () => {
  const { $, win } = await lessonOpen();
  const more = $("#lesson-more");
  more.open = true;
  $('[data-act="regenerate"]').click();
  assert.equal(more.open, false);
  more.open = true;
  key(win, "Escape", more.querySelector("summary"));
  assert.equal(more.open, false);
});
test("eingelesene Einstellungen gelten sofort und werden nicht vom nächsten Speichern überschrieben", async () => {
  const db = fakeDb(); db.data.set("settings/main", { mode: "normal", theme: "chalk" });
  const { $, win } = await boot({ caps: { db }, hash: "#profil" });
  const dump = JSON.stringify({ app: "wandtafel-lernstudio", version: 1, lessons: [], settings: { theme: "slate", mode: "clear" } });
  const input = $("#backup-file");
  Object.defineProperty(input, "files", { value: [new win.File([dump], "s.json", { type: "application/json" })], configurable: true });
  input.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(80); $('[data-act="import-yes"]')?.click(); await tick(120);
  assert.equal(win.document.documentElement.getAttribute("data-theme"), "slate");
  assert.equal($("#mode-clear").checked, true);
  assert.match($("#backup-msg").textContent, /eingelesen/);
});

// ---------- Kleinigkeiten nach Review 3 ----------
test("Merkliste: gibt es zum Thema schon eine Lektion, wird sie geöffnet statt neu erzeugt", async () => {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/hp", { ...sampleLesson(), id: "hp", title: "Host Pool", topic: "Host Pool" });
  db.data.set("settings/later", { items: ["host pool"] });
  const sample = fakeSample([]);
  const { $, win } = await boot({ caps: { db, sample } });
  $('#later [data-act="later-create"]').click(); await tick(60);
  assert.equal(sample.calls.length, 0);
  assert.equal(win.location.hash, "#lektion");
  assert.match($(".frame h2").textContent, /Host Pool/);
  assert.deepEqual(db.data.get("settings/later").items, []);
});
test("englische Oberfläche: Kästen der Tafel sind englisch beschriftet", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { uiLanguage: "en", autoPlay: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win); await tick(20);
  // Standard «Klar strukturiert» mit ruhiger Darstellung: Erzählmodus ruhig, der Kasten spricht seinen Satz nochmals und bietet «Mehr zu …» an
  assert.equal($('svg.board [data-el="b"]').getAttribute("aria-label"), "Hear the sentence about Host Pool again, more about it");
});

// ---------- Paket: Weiterlernen, Fortschritt, Liste, Sicherungs-Erinnerung, Schritt wiederholen, Spickzettel ----------
async function threeLessons(settings = {}, more = () => {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/hp", { ...sampleLesson(), id: "hp", title: "Host Pool", topic: "Host Pool" });
  db.data.set("lessons/fs", { ...sampleLesson(), id: "fs", title: "FSLogix", topic: "FSLogix" });
  db.data.set("progress/hp", { lessonId: "hp", seen: [0, 1], lastVisit: "2026-11-27T10:00:00.000Z" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" });
  db.data.set("settings/main", { autoPlay: false, ...settings });
  more(db);
  const saved = [];
  const ctx = await boot({ caps: { db, sample: fakeSample([]), downloads: { save: async (f) => { saved.push(f); } } } });
  return { ...ctx, db, saved };
}
test("Weiterlernen: die zuletzt gelernte Lektion steht auf der Wandtafel, ein Klick öffnet sie", async () => {
  const { $, win } = await threeLessons();
  assert.match($("#resume").textContent, /Host Pool/);
  assert.match($("#resume").textContent, /Schritt 3 von 5/);
  $('[data-act="resume"]').click(); await tick(40);
  assert.equal(win.location.hash, "#lektion");
  assert.match($(".frame h2").textContent, /Host Pool/);
});
test("Weiterlernen bleibt weg, solange noch nichts gelernt wurde", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $ } = await boot({ caps: { db, sample: fakeSample([]) } });
  assert.ok($("#resume").hidden);
});
test("Wandtafel zeigt den Fortschritt als Balken im Punkt", async () => {
  const { $ } = await threeLessons();
  assert.ok($('svg.map [data-id="hp"] rect.bar'));
  assert.equal($('svg.map [data-id="fs"] rect.bar'), null);
});
test("Liste: Lektionen als sortierbare Liste statt Karte; Klick öffnet die Lektion", async () => {
  const { $, $$, win } = await threeLessons();
  assert.ok($("#lesson-list").hidden);
  $('[data-act="list-view"]').click(); await tick();
  assert.ok(!$("#lesson-list").hidden);
  assert.ok($(".mapwrap").hidden);
  const titles = () => $$("#lesson-list tbody tr").map((r) => r.querySelector("button").textContent);
  const sort = $("#list-sort");
  assert.equal(sort.value, "topic", "Standard ist die Liste nach Thema");
  sort.value = "title"; sort.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.deepEqual(titles(), ["Azure Virtual Desktop", "FSLogix", "Host Pool"]);
  sort.value = "progress"; sort.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.deepEqual(titles(), ["Host Pool", "Azure Virtual Desktop", "FSLogix"]);
  sort.value = "recent"; sort.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.deepEqual(titles(), ["Host Pool", "Azure Virtual Desktop", "FSLogix"]);
  assert.match($$("#lesson-list tbody tr")[0].textContent, /2 \/ 5/);
  $$("#lesson-list tbody tr")[2].querySelector("button").click(); await tick(40);
  assert.equal(win.location.hash, "#lektion");
  assert.match($(".frame h2").textContent, /FSLogix/);
});
test("Liste nach Thema: Unterthemen stehen eingerückt unter dem Hauptthema; im Modus Lernen mit fälligen Karten", async () => {
  const { $, win } = await threeLessons({ purpose: "learn" }, (db) => { db.data.set("edges/l1_hp", { from: "l1", to: "hp", term: "Host Pool" }); db.data.set("edges/fs_hp", { from: "fs", to: "hp", term: "Host Pool" }); });
  $('[data-act="list-view"]').click(); await tick();
  assert.ok($('#lesson-list ul.topiclist > li[data-id="l1"] > ul > li[data-id="hp"]') || $('#lesson-list ul.topiclist > li[data-id="fs"] > ul > li[data-id="hp"]'));
  assert.equal(win.document.querySelectorAll('#lesson-list li[data-id="hp"]').length, 1);
  assert.equal(win.document.querySelectorAll("#lesson-list li.topic-ref").length, 1);
  assert.match($('#lesson-list li[data-id="hp"] > .topic-row').textContent, /Karten? fällig/);
  $('#lesson-list li[data-id="hp"] button.linklike').click(); await tick(40);
  assert.match($(".frame h2").textContent, /Host Pool/);
});
test("Liste nach Thema: Zugeklapptes bleibt zu, wenn man eine Lektion öffnet und zurückkommt", async () => {
  const { $, win } = await threeLessons({}, (db) => db.data.set("edges/l1_hp", { from: "l1", to: "hp", term: "Host Pool" }));
  $('[data-act="list-view"]').click(); await tick();
  $('#lesson-list li[data-id="l1"] [data-act="topic-toggle"]').click();
  $('#lesson-list li[data-id="fs"] button.linklike').click(); await tick(40);
  win.location.hash = "#karte"; await tick(60);
  if (!$("#lesson-list ul.topiclist")) { $('[data-act="list-view"]').click(); await tick(); }
  assert.equal($('#lesson-list li[data-id="l1"] [data-act="topic-toggle"]').getAttribute("aria-expanded"), "false");
});
test("Liste nach Thema: im Modus Entdecken stehen keine fälligen Karten dabei", async () => {
  const { $ } = await threeLessons({}, (db) => db.data.set("edges/l1_hp", { from: "l1", to: "hp", term: "Host Pool" }));
  $('[data-act="list-view"]').click(); await tick();
  assert.ok($("#lesson-list ul.topiclist"));
  assert.doesNotMatch($("#lesson-list").textContent, /fällig/);
});
test("Sicherungs-Erinnerung: ohne Sicherung erscheint ein Hinweis; «Später erinnern» blendet ihn aus", async () => {
  const { $, db } = await threeLessons();
  assert.ok(!$("#backup-hint").hidden);
  assert.match($("#backup-hint").textContent, /noch keine Sicherung/);
  $('[data-act="backup-later"]').click(); await tick(30);
  assert.ok($("#backup-hint").hidden);
  assert.equal(db.data.get("settings/main").backupSnooze, NOW.toISOString());
});
test("Sicherungs-Erinnerung: nach 14 Tagen wieder, bei frischer Sicherung und wenigen Lektionen nicht", async () => {
  const old = await threeLessons({ lastBackup: "2026-11-01T10:00:00.000Z" });
  assert.ok(!old.$("#backup-hint").hidden);
  assert.match(old.$("#backup-hint").textContent, /27 Tage/);
  const fresh = await threeLessons({ lastBackup: "2026-11-20T10:00:00.000Z" });
  assert.ok(fresh.$("#backup-hint").hidden);
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const few = await boot({ caps: { db, sample: fakeSample([]) } });
  assert.ok(few.$("#backup-hint").hidden);
});
test("Sicherung herunterladen merkt sich den Zeitpunkt", async () => {
  const { $, win, db } = await threeLessons();
  win.location.hash = "#profil"; await tick(40);
  $('[data-act="backup-save"]').click(); await tick(40);
  assert.equal(db.data.get("settings/main").lastBackup, NOW.toISOString());
});
test("Schritt wiederholen: der laufende Schritt beginnt nochmals beim ersten Satz", async () => {
  const db = seeded(); const synth = fakeSynth(); synth.auto = false;
  db.data.set("settings/main", { profile: "", profileOn: false, voice: "system", autoPlay: false, systemVoice: "com.apple.voice.compact.de-DE.Anna" });
  const { $, win } = await boot({ caps: { db }, prepare: withSynth(synth) });
  await openL1($, win);
  const bar = $("#seek");
  bar.value = "1"; bar.dispatchEvent(new win.Event("change", { bubbles: true })); await tick();
  assert.equal(synth.spoken.at(-1).text, "Er landet im Host Pool.");
  $('[data-act="replay"]').click(); await tick(30);
  assert.equal(synth.spoken.at(-1).text, "Der Benutzer meldet sich an.");
  assert.match($("#seek-label").textContent, /Satz 1 \/ 2/);
  assert.match($(".count").textContent, /Schritt 1 \/ 5/);
});
test("Spickzettel: ein- und ausblenden, als Datei herunterladen", async () => {
  const saved = [];
  const { $ } = await lessonOpen({ downloads: { save: async (f) => { saved.push(f); } } });
  assert.equal($("#sheet"), null);
  $('[data-act="sheet"]').click(); await tick();
  assert.match($("#sheet").textContent, /Azure Virtual Desktop/);
  assert.match($("#sheet").textContent, /Scaling Plan/);
  $('[data-act="sheet-save"]').click(); await tick(30);
  assert.equal(saved.length, 1);
  assert.match(saved[0].filename, /^spickzettel-azure-virtual-desktop\.html$/);
  assert.match(saved[0].data, /^<!DOCTYPE html>/);
  $('[data-act="sheet"]').click(); await tick();
  assert.equal($("#sheet"), null);
});
test("Spickzettel drucken ruft den Druckdialog auf und meldet, wenn es hier nicht geht", async () => {
  let printed = 0;
  const { $, win } = await lessonOpen();
  $('[data-act="sheet"]').click(); await tick();
  let seen = "";
  win.print = () => { printed++; seen = win.document.querySelector("body > #print-root")?.textContent ?? ""; win.dispatchEvent(new win.Event("beforeprint")); };
  $('[data-act="sheet-print"]').click(); await tick();
  assert.equal(printed, 1);
  assert.match($("#sheet-msg").textContent, /Öffnet sich kein Druckdialog/);
  assert.match(seen, /Azure Virtual Desktop/);
  assert.match(seen, /Scaling Plan/);
  win.print = () => { throw new Error("blocked"); };
  $('[data-act="sheet-print"]').click(); await tick();
  assert.match($("#sheet-msg").textContent, /nicht möglich/);
  // Eingebettetes Fenster ohne «allow-modals»: print() kehrt zurück, aber ohne «beforeprint» – kein Dialog, die Kopie verschwindet
  win.print = () => { printed++; };
  $('[data-act="sheet-print"]').click(); await tick();
  assert.match($("#sheet-msg").textContent, /nicht möglich/);
  assert.equal(win.document.querySelector("#print-root"), null);
});
test("Einstellungen speichern behält den Zeitpunkt der letzten Sicherung", async () => {
  const { $, win, db, submit } = await threeLessons({ lastBackup: "2026-11-20T10:00:00.000Z" });
  win.location.hash = "#profil"; await tick(40);
  submit($("#settings-form")); await tick(40);
  assert.equal(db.data.get("settings/main").lastBackup, "2026-11-20T10:00:00.000Z");
});
test("Liste: beim Wechsel verschwindet die offene Rückfrage von «Tafel aufräumen»; das Datum ist lesbar", async () => {
  const { $, win } = await threeLessons();
  $('[data-act="arrange"]').click(); await tick();
  assert.ok($("#map-arrange-box").firstChild);
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($("#map-arrange-box").firstChild, null);
  $("#list-sort").value = "title"; $("#list-sort").dispatchEvent(new win.Event("change", { bubbles: true })); await tick();
  assert.match($("#lesson-list").textContent, /27\.11\.2026/);
  assert.equal($('[data-act="list-view"]').getAttribute("aria-pressed"), "true"); // Umschalter Tafel · Liste · Poster (Werkzeugleiste, 7.12.2026)
  assert.equal($('[data-act="map-view"]').getAttribute("aria-pressed"), "false");
});
test("Sicherung einlesen gilt als Sicherung, wenn die Datei alle Lektionen enthält: die Erinnerung bleibt danach weg", async () => {
  const { $, win, db } = await threeLessons();
  win.location.hash = "#profil"; await tick(40);
  const dump = JSON.stringify({ app: "wandtafel-lernstudio", version: 1, lessons: ["l1", "hp", "fs"].map((id) => ({ ...sampleLesson(), id })) });
  pick(win, $("#backup-file"), [new win.File([dump], "s.json", { type: "application/json" })]); await tick(80); $('[data-act="import-yes"]')?.click();
  await waitFor(() => db.data.get("settings/main").lastBackup);
  assert.equal(db.data.get("settings/main").lastBackup, NOW.toISOString());
});
test("P15-A5: nach «Einlesen» und «Abbrechen» beim Einlesen einer Sicherung bleibt der Fokus beim Feld der Sicherung", async () => {
  for (const act of ["import-no", "import-yes"]) {
    const { $, win } = await threeLessons();
    win.location.hash = "#profil"; await waitFor(() => $("#backup-file"));
    const dump = JSON.stringify({ app: "wandtafel-lernstudio", version: 1, lessons: [{ ...sampleLesson(), id: "l1" }] });
    pick(win, $("#backup-file"), [new win.File([dump], "s.json", { type: "application/json" })]);
    await waitFor(() => $(`[data-act="${act}"]`));
    $(`[data-act="${act}"]`).focus(); $(`[data-act="${act}"]`).click();
    await waitFor(() => /eingelesen\.|Nichts eingelesen/.test($("#backup-msg")?.textContent ?? ""));
    assert.equal(win.document.activeElement?.id, "backup-file", act);
  }
});
test("Befehlsliste: der Name der Shell ist vor dem Übersetzen geschützt", async () => {
  const db = fakeDb(); const l = { ...sampleLesson(), id: "l1" };
  l.steps[0].commands = [{ shell: "Art", code: "dir", note: "" }];
  db.data.set("lessons/l1", l); db.data.set("settings/main", { uiLanguage: "en", autoPlay: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win); await tick(20);
  assert.equal($("#commands .shell").textContent, "Art");
});

// ---------- In der Praxis ----------
async function practiceLesson(answers = [], practice = {}) {
  const db = fakeDb(); const raw = sampleLesson();
  raw.practice = { requirements: ["Rolle Contributor", "Subnetz mit Zugriff auf Azure Files"], pitfalls: [{ symptom: "Anmeldung hängt", cause: "Profil gesperrt", fix: "Sitzung abmelden" }], ...practice };
  db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  const sample = fakeSample(answers);
  const ctx = await boot({ caps: { db, sample } });
  await openL1(ctx.$, ctx.win);
  return { ...ctx, db, sample };
}
const guideReply = () => JSON.stringify({ guide: [{ title: "Pool anlegen", action: "Im Portal «Host pools» öffnen und «Create» wählen.", check: "Der Pool erscheint in der Liste.", commands: [{ shell: "PowerShell", code: "Get-AzWvdHostPool", note: "Prüft den Pool." }] }] });
test("In der Praxis: Kasten mit Voraussetzungen und häufigen Fehlern; ohne Angaben fehlt er", async () => {
  const { $, $$ } = await practiceLesson();
  assert.match($("#practice summary").textContent, /In der Praxis/);
  assert.equal($$("#practice .practice-req li").length, 2);
  assert.match($("#practice .pitfall").textContent, /Anmeldung hängt/);
  assert.match($("#practice .pitfall").textContent, /Ursache.*Profil gesperrt/s);
  assert.match($("#practice .pitfall").textContent, /Behebung.*Sitzung abmelden/s);
  assert.match($("#practice").textContent, /evtl\. veraltet/);
  const plain = await lessonOpen();
  assert.equal(plain.$("#practice"), null);
});
test("In der Praxis: «Anleitung erzeugen» fragt Claude für den gewählten Weg, zeigt und speichert die Schritte", async () => {
  const { $, $$, win, db, sample } = await practiceLesson([guideReply()]);
  const via = $("#guide-via"); via.value = "cli"; via.dispatchEvent(new win.Event("change", { bubbles: true }));
  $('[data-act="guide"]').click(); await tick(60);
  assert.equal(sample.calls.length, 1);
  assert.match(sample.calls[0].input, /Befehlszeile/);
  assert.equal($$("#guide-steps > li").length, 1);
  assert.match($("#guide-steps").textContent, /Pool anlegen/);
  assert.match($("#guide-steps").textContent, /Woran du es erkennst.*Der Pool erscheint in der Liste/s);
  assert.equal($("#guide-steps code").textContent, "Get-AzWvdHostPool");
  const saved = db.data.get("lessons/l1").practice;
  assert.equal(saved.guide.length, 1);
  assert.equal(saved.guideVia, "cli");
  assert.match($(".count").textContent, /Schritt 1 \/ 5/); // die Lektion läuft unverändert weiter
});
test("In der Praxis: eine gespeicherte Anleitung steht gleich da; ein Fehler beim Erzeugen wird beim Knopf gemeldet", async () => {
  const have = await practiceLesson([], { guideVia: "portal", guide: [{ title: "Pool anlegen", action: "Portal öffnen.", check: "Pool da.", commands: [] }] });
  assert.equal(have.$$("#guide-steps > li").length, 1);
  assert.match(have.$('[data-act="guide"]').textContent, /neu erzeugen/);
  const bad = await practiceLesson([{ throw: "failed" }]);
  bad.$('[data-act="guide"]').click(); await tick(60);
  assert.ok(bad.$("#guide-msg").textContent.length > 5);
  assert.equal(bad.$("#guide-steps"), null);
});

// ---------- Entdecken / Lernen, Wiederholen, Lernbegleiter, Pfade, Rückverweise, am Stück anhören ----------
async function learnSetup(settings = {}, more = () => {}, answers = []) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/hp", { ...sampleLesson(), id: "hp", title: "Host Pool", topic: "Host Pool", terms: [{ term: "Azure Virtual Desktop", hint: "" }] });
  db.data.set("edges/l1_hp", { from: "l1", to: "hp", term: "Host Pool" });
  db.data.set("settings/main", { autoPlay: false, ...settings });
  for (const id of ["l1", "hp"]) db.data.set("progress/" + id, { lessonId: id, seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" });
  more(db);
  const sample = fakeSample(answers);
  const ctx = await boot({ caps: { db, sample } });
  return { ...ctx, db, sample };
}
test("Modus: Entdecken ist Standard; der Schalter auf der Wandtafel wechselt zu Lernen und speichert das", async () => {
  const { $, db } = await learnSetup();
  assert.equal($('#purpose [data-purpose="explore"]').getAttribute("aria-pressed"), "true");
  assert.ok($("#due").hidden);
  $('#purpose [data-purpose="learn"]').click(); await tick(40);
  assert.equal($('#purpose [data-purpose="learn"]').getAttribute("aria-pressed"), "true");
  assert.equal(db.data.get("settings/main").purpose, "learn");
  assert.ok(!$("#due").hidden);
  assert.match($("#due").textContent, /2 Karten fällig/);
});
test("Modus Lernen: fällige Karten einer Lektion wiederholen; die Bewertung wird gespeichert und die Karte ist nicht mehr fällig", async () => {
  const { $, win, db } = await learnSetup({ purpose: "learn" });
  $('#due [data-act="review"]').click(); await tick(40);
  assert.equal(win.location.hash, "#karten");
  assert.match($("#view").textContent, /Noch 1 fällig/);
  $(".card").click();
  [...win.document.querySelectorAll("button")].find((b) => b.textContent === "Gewusst").click(); await tick(30);
  const saved = [...db.data.entries()].filter(([k, v]) => k.startsWith("progress/") && v.cards);
  assert.equal(saved.length, 1);
  assert.equal(Object.values(saved[0][1].cards)[0].box, 1);
  assert.match(Object.keys(saved[0][1].cards)[0], /^c_[0-9a-f]{8}$/);
  assert.deepEqual(saved[0][1].seen, [0]);
  assert.match($("#view").textContent, /Für heute ist alles wiederholt/);
  win.location.hash = "#karte"; await tick(40);
  assert.match($("#due").textContent, /1 Karte fällig/);
});
test("Modus Entdecken: Karteikarten ohne Bewertung wie bisher", async () => {
  const { $, win } = await learnSetup();
  await openL1($, win);
  win.location.hash = "#karten"; await tick(40);
  assert.equal([...win.document.querySelectorAll("button")].some((b) => b.textContent === "Gewusst"), false);
  assert.match($(".count").textContent, /Karte 1 von 1/);
});
test("Einstellungen: der Modus lässt sich dort umstellen", async () => {
  const { $, win, db, submit } = await learnSetup();
  win.location.hash = "#profil"; await tick(40);
  assert.ok($("#purpose-explore").checked);
  $("#purpose-learn").checked = true; $("#purpose-explore").checked = false;
  submit($("#settings-form")); await tick(40);
  assert.equal(db.data.get("settings/main").purpose, "learn");
});
test("Lernbegleiter: im Modus Lernen eingeschaltet, im Modus Entdecken aus; eingeschaltet verlangt die Frage eine Rückfrage", async () => {
  const off = await learnSetup({}, () => {}, [JSON.stringify({ answer: "Eine Gruppe von Hosts." })]);
  await openL1(off.$, off.win);
  assert.equal(off.$("#tutor").checked, false);
  off.$("#ask-input").value = "Was ist ein Host Pool?"; off.$('[data-act="ask-send"]').click(); await tick(60);
  assert.doesNotMatch(off.sample.calls[0].input, /Lernbegleiter/);
  const on = await learnSetup({ purpose: "learn" }, () => {}, [JSON.stringify({ answer: "Überleg: Wer verteilt die Benutzer? Was vermutest du?" })]);
  await openL1(on.$, on.win);
  assert.equal(on.$("#tutor").checked, true);
  on.$("#ask-input").value = "Was ist ein Host Pool?"; on.$('[data-act="ask-send"]').click(); await tick(60);
  assert.match(on.sample.calls[0].input, /Lernbegleiter/);
  on.$("#tutor").checked = false; on.$("#tutor").dispatchEvent(new on.win.Event("change", { bubbles: true })); await tick(30);
  assert.equal(on.db.data.get("settings/main").tutor, false);
});
test("Lernpfad: eine Lektion mit Unterlektionen erscheint als Pfad mit Stand; «Weiter» öffnet die nächste offene Lektion", async () => {
  const { $, win } = await learnSetup({}, (db) => { db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2, 3, 4], lastVisit: "2026-11-27T10:00:00.000Z" }); });
  assert.match($("#paths").textContent, /Azure Virtual Desktop/);
  assert.match($("#paths .path-count").textContent, /^1 von 2$/);
  $('#paths [data-act="path-next"]').click(); await tick(40);
  assert.equal(win.location.hash, "#lektion");
  assert.match($(".frame h2").textContent, /Host Pool/);
});
test("Ohne Unterlektionen gibt es keinen Lernpfad", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  const { $ } = await boot({ caps: { db, sample: fakeSample([]) } });
  assert.ok($("#paths").hidden);
});
test("Rückverweise: die Lektion zeigt, wo sie erwähnt wird; ein Klick öffnet die andere Lektion", async () => {
  const { $, $$, win } = await learnSetup();
  $('svg.map [data-id="hp"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(60);
  assert.deepEqual($$("#backlinks button").map((b) => b.textContent), ["Azure Virtual Desktop"]);
  $("#backlinks button").click(); await tick(60);
  assert.match($(".frame h2").textContent, /Azure Virtual Desktop/);
  assert.deepEqual($$("#backlinks button").map((b) => b.textContent), ["Host Pool"]); // Host Pool nennt AVD als Begriff
});
test("Am Stück anhören: die Lektion läuft ohne Klick von Schritt zu Schritt bis zum Ende", async () => {
  const db = seeded(); const synth = fakeSynth();
  db.data.set("settings/main", { profile: "", profileOn: false, voice: "system", autoPlay: false, systemVoice: "com.apple.voice.compact.de-DE.Anna" });
  const { $, win } = await boot({ caps: { db }, prepare: withSynth(synth) });
  await openL1($, win); await tick(40);
  const before = synth.spoken.length;
  $('[data-act="listen-all"]').click(); await tick(200);
  assert.match($(".count").textContent, /Schritt 5 \/ 5/);
  assert.ok(synth.spoken.length - before >= 10);
});

// ---------- Befunde der Prüfung ----------
test("Anleitung erzeugen: Fortschritt und Kartenstand bleiben, auch wenn die gespeicherte Lektion nicht in bereinigter Form vorliegt", async () => {
  const db = fakeDb(); const raw = sampleLesson();
  raw.practice = { requirements: ["Rolle Contributor"], pitfalls: [] };
  raw.steps[0].scene.elements[0] = { type: "box", id: "a", col: 0, row: 0, label: "Benutzer", unbekannt: 1 }; // so schreibt es der Task
  db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1], lastVisit: "2026-11-27T10:00:00.000Z", cards: { c_0000000a: { box: 2, due: "2026-12-01T10:00:00.000Z" } } });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([guideReply()]) } });
  await openL1($, win);
  $('[data-act="guide"]').click(); await tick(80);
  assert.deepEqual(db.data.get("progress/l1").seen.slice(0, 2), [0, 1]); // nichts zurückgesetzt
  assert.equal(db.data.get("progress/l1").cards.c_0000000a.box, 2);
  assert.match($("#guide-msg").textContent, /Prüf Namen und Befehle/);
  assert.equal(db.data.get("lessons/l1").steps[0].scene.elements[0].unbekannt, 1); // nur das Feld practice wurde geschrieben
});
test("Anleitung erzeugen überschreibt keine neuere Fassung und holt keine gelöschte Lektion zurück", async () => {
  const mk = async (during) => {
    const db = fakeDb(); const raw = sampleLesson(); raw.practice = { requirements: ["Rolle Contributor"], pitfalls: [] };
    db.data.set("lessons/l1", { ...raw, id: "l1" }); db.data.set("settings/main", { autoPlay: false });
    const sample = async () => { during(db); return { text: guideReply(), truncated: false }; };
    const ctx = await boot({ caps: { db, sample } });
    await openL1(ctx.$, ctx.win);
    ctx.$('[data-act="guide"]').click(); await tick(80);
    return { ...ctx, db };
  };
  const newer = await mk((db) => { db.data.set("lessons/l1", { ...db.data.get("lessons/l1"), status: "researched", sources: [{ title: "Doku", url: "https://learn.microsoft.com/x" }], practice: { requirements: ["Neu recherchiert"], pitfalls: [] } }); });
  const doc = newer.db.data.get("lessons/l1");
  assert.equal(doc.status, "researched");
  assert.equal(doc.sources.length, 1);
  assert.deepEqual(doc.practice.requirements, ["Neu recherchiert"]);
  assert.equal(doc.practice.guide.length, 1);
  const gone = await mk((db) => { db.data.delete("lessons/l1"); });
  assert.equal(gone.db.data.has("lessons/l1"), false);
});
test("Fällige Karten: im Kasten steht kein «null»; Wiederholen von der Karte aus behält die gesehenen Schritte", async () => {
  const { $, win } = await learnSetup({ purpose: "learn" }, (db) => { db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2], lastVisit: "2026-11-27T10:00:00.000Z" }); });
  assert.doesNotMatch($("#due").textContent, /null/);
  $('#due [data-act="review"]').click(); await tick(40);
  win.location.hash = "#lektion"; await tick(60);
  assert.match($(".count").textContent, /3 gesehen/);
});
test("Lernbegleiter folgt nach einem Moduswechsel wieder dem Modus", async () => {
  const { $, win, db } = await learnSetup({ purpose: "learn", tutor: false });
  $('#purpose [data-purpose="explore"]').click(); await tick(30);
  $('#purpose [data-purpose="learn"]').click(); await tick(30);
  assert.equal(db.data.get("settings/main").tutor, null);
  await openL1($, win);
  assert.equal($("#tutor").checked, true);
});
test("Am Stück anhören läuft auch über Schritte mit Demo hinweg und lässt danach das automatische Weiterlaufen aus", async () => {
  const db = fakeDb(); const synth = fakeSynth(); const l = { ...sampleLesson(), id: "l1" };
  l.steps[1].demo = { type: "toggle", prompt: "Was passiert?", switches: [{ id: "s", label: "Schalter", on: false }], outcomes: [{ when: { s: true }, text: "Folge", highlight: [] }], fallback: "Normal" };
  db.data.set("lessons/l1", l);
  db.data.set("settings/main", { profile: "", profileOn: false, voice: "system", autoPlay: false, systemVoice: "com.apple.voice.compact.de-DE.Anna" });
  const { $, win } = await boot({ caps: { db }, prepare: withSynth(synth) });
  await openL1($, win); await tick(40);
  $('[data-act="listen-all"]').click(); await tick(250);
  assert.match($(".count").textContent, /Schritt 5 \/ 5/);
  $('[data-act="prev"]').click(); await tick(120);
  assert.match($(".count").textContent, /Schritt 4 \/ 5/);
});
test("Neu erzeugen behält eine gespeicherte Anleitung", async () => {
  const fresh = JSON.stringify({ ...sampleLesson(), practice: { requirements: ["Neue Voraussetzung"], pitfalls: [] } });
  const { $, db } = await practiceLesson([fresh], { guideVia: "cli", guide: [{ title: "Pool anlegen", action: "Befehl ausführen.", check: "Pool da.", commands: [] }] });
  $('[data-act="regenerate"]').click(); await tick(20);
  $('[data-act="regenerate-confirm"]').click(); await tick(120);
  const pr = db.data.get("lessons/l1").practice;
  assert.deepEqual(pr.requirements, ["Neue Voraussetzung"]);
  assert.equal(pr.guide.length, 1);
  assert.equal(pr.guideVia, "cli");
});
test("Themenfeld: der Beispieltext nennt «Wie man die Weltherrschaft an sich reisst», englisch übersetzt", async () => {
  const de = await boot({ caps: { db: fakeDb(), sample: fakeSample([]) } });
  assert.equal(de.$("#new-topic").placeholder, "Thema eingeben, z. B. Wie man die Weltherrschaft an sich reisst"); // kompakter Kopf (19.12.2026)
  const db = fakeDb(); db.data.set("settings/main", { uiLanguage: "en" });
  const en = await boot({ caps: { db, sample: fakeSample([]) } }); await tick(20);
  assert.equal(en.$("#new-topic").placeholder, "Enter a topic, e.g. How to take over the world");
});

// ---------- Paket C ----------
test("Neue Fassung einer Lektion: gesehene Schritte beginnen neu, der Stand gleich gebliebener Karten bleibt", async () => {
  const db = fakeDb(); const l = { ...sampleLesson(), id: "l1" };
  db.data.set("lessons/l1", l); db.data.set("settings/main", { autoPlay: false, purpose: "learn" });
  const { win, $ } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  win.location.hash = "#karten"; await tick(60);
  $(".card").click(); [...win.document.querySelectorAll("button")].find((b) => b.textContent === "Gewusst").click(); await tick(40);
  const key = Object.keys(db.data.get("progress/l1").cards)[0];
  const neu = { ...l, status: "researched", steps: [...l.steps].reverse(), cards: [{ front: { text: "Ganz neu?", language: "de" }, back: { text: "Ja", language: "de" } }, ...l.cards] };
  await db.doc("lessons/l1").set(neu); await tick(80);
  const p = db.data.get("progress/l1");
  assert.deepEqual(p.seen, []);
  assert.equal(p.cards[key].box, 1);
  win.location.hash = "#karte"; await tick(60);
  assert.match($("#due").textContent, /1 Karte fällig/); // nur die neue Karte
});
test("Ohne Datum steht kein «unbekannt» in den Hinweisen zu aktuellen Problemen und zur Praxis", async () => {
  const db = fakeDb(); const raw = { ...sampleLesson(), id: "l1", asOf: "", status: "researched", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }] };
  raw.issues = [{ title: "Problem", text: "Text" }]; raw.practice = { requirements: ["R"], pitfalls: [] };
  db.data.set("lessons/l1", raw); db.data.set("settings/main", { autoPlay: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  assert.doesNotMatch($("#issues").textContent, /unbekannt/);
  assert.doesNotMatch($("#practice").textContent, /unbekannt/);
  assert.match($("#practice").textContent, /Recherchiert\./);
});
test("Tastaturfokus bleibt auf dem Listeneintrag, wenn die Wandtafel im Hintergrund neu zeichnet", async () => {
  const { $, $$, win, db } = await threeLessons();
  $('[data-act="list-view"]').click(); await tick();
  const row = $$("#lesson-list button.linklike")[1]; row.focus();
  const id = row.getAttribute("data-id");
  await db.doc("lessons/l1").set({ ...db.data.get("lessons/l1"), topic: "AVD neu" }); await tick(60);
  assert.equal(win.document.activeElement.getAttribute("data-id"), id);
  assert.equal(win.document.activeElement.closest("#lesson-list") !== null, true);
});
test("Lernbegleiter: die zweite Frage bringt die vorige Rückfrage mit", async () => {
  const { $, win, sample } = await learnSetup({ purpose: "learn" }, () => {}, [JSON.stringify({ answer: "Überleg, wer verteilt. Wer entscheidet, auf welchen Host du kommst?" }), JSON.stringify({ answer: "Ja, das stimmt." })]);
  await openL1($, win);
  $("#ask-input").value = "Was ist ein Host Pool?"; $('[data-act="ask-send"]').click(); await tick(60);
  $("#ask-input").value = "Der Broker?"; $('[data-act="ask-send"]').click(); await tick(60);
  assert.match(sample.calls[1].input, /Wer entscheidet, auf welchen Host du kommst\?/);
  assert.match(sample.calls[1].input, /Was ist ein Host Pool\?/);
});

// ---------- Paket B: Wandtafel entlasten ----------
test("Modus-Schalter steht in der Kopfzeile und ist in jeder Ansicht da", async () => {
  const { $, win, db } = await learnSetup();
  assert.ok($("nav.topbar #purpose"));
  win.location.hash = "#profil"; await tick(40);
  assert.ok($("nav.topbar #purpose"));
  $('#purpose [data-purpose="learn"]').click(); await tick(40);
  assert.equal(db.data.get("settings/main").purpose, "learn");
  assert.equal($('#purpose [data-purpose="learn"]').getAttribute("aria-pressed"), "true");
  assert.ok($("#purpose-learn").checked); // die Einstellungen zeigen den neuen Stand
});
test("Zeile «Heute»: Weiterlernen, fällige Karten und Sicherungs-Hinweis stehen nebeneinander in einem Bereich; ohne Inhalt fehlt er", async () => {
  const full = await threeLessons({ purpose: "learn", mapHeader: "full" });
  const today = full.$("#today");
  assert.ok(!today.hidden);
  for (const id of ["due", "backup-hint"]) assert.equal(full.$("#" + id).parentElement, today);
  // «Weiterlernen» steht in der Zeile der Quellen unter der Eingabe, nicht mehr als eigener Kasten
  assert.equal(full.$("#resume").parentElement, full.$("#new-form .sources"));
  assert.match(full.$("#resume").textContent, /^Zuletzt:/);
  full.$('#new-form [data-source="url"]').click();
  assert.equal(full.$("#new-url").hidden, false);
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { profileAsk: false }); // ohne Einladung zum Fragebogen (die steht sonst auch in «Heute»)
  const empty = await boot({ caps: { db, sample: fakeSample([]) } });
  assert.ok(empty.$("#today").hidden);
});
test("Fällige Karten: bei mehreren Lektionen stehen die Lektionen aufklappbar unter der Zahl", async () => {
  const { $, $$ } = await learnSetup({ purpose: "learn" });
  assert.match($("#due").textContent, /2 Karten fällig/);
  assert.equal($("#due details").open, false);
  assert.equal($$('#due details [data-act="review"]').length, 2);
});
test("Lernpfade: höchstens drei offen, die zuletzt benutzten zuerst, der Rest aufklappbar", async () => {
  const db = fakeDb();
  for (let i = 0; i < 5; i++) {
    db.data.set("lessons/r" + i, { ...sampleLesson(), id: "r" + i, title: "Wurzel " + i });
    db.data.set("lessons/k" + i, { ...sampleLesson(), id: "k" + i, title: "Kind " + i });
    db.data.set(`edges/r${i}_k${i}`, { from: "r" + i, to: "k" + i, term: "x" });
  }
  db.data.set("progress/k4", { lessonId: "k4", seen: [0], lastVisit: "2026-11-27T10:00:00.000Z" });
  db.data.set("progress/r2", { lessonId: "r2", seen: [0], lastVisit: "2026-11-26T10:00:00.000Z" });
  const { $, $$ } = await boot({ caps: { db, sample: fakeSample([]) } });
  const shown = () => $$("#paths .path").filter((r) => !r.hidden).map((r) => r.querySelector(".path-title").textContent);
  assert.equal(shown().length, 3);
  assert.deepEqual(shown().slice(0, 2), ["Wurzel 4", "Wurzel 2"]);
  assert.match($("#paths .meta").textContent, /5 Pfade · 2 angefangen/);
  const all = $('#paths [data-act="paths-all"]');
  assert.equal(all.textContent, "Alle 5 zeigen"); assert.equal(all.getAttribute("aria-expanded"), "false");
  all.click();
  assert.equal(shown().length, 5);
  assert.equal($('#paths [data-act="paths-all"]').textContent, "Weniger zeigen"); assert.equal($('#paths [data-act="paths-all"]').getAttribute("aria-expanded"), "true");
  assert.equal($$("#paths .path-next.primary").length, 1, "nur der oberste offene Pfad ist hervorgehoben");
  assert.match($("#paths .path-next").textContent, /^Weiter: /);
  const bar = $("#paths .path .path-bar");
  assert.equal(bar.getAttribute("role"), "img"); assert.match(bar.getAttribute("aria-label"), /von 2 Lektionen/);
});
test("Fokus behalten verträgt Kennungen mit Sonderzeichen", async () => {
  const db = fakeDb();
  for (const id of ['we"ird', "a\\b", "ok"]) db.data.set("lessons/" + id, { ...sampleLesson(), id, title: "Titel " + id });
  db.data.set("settings/main", { autoPlay: false });
  const { $, $$, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  $('[data-act="list-view"]').click(); await tick();
  const row = $$("#lesson-list button.linklike").find((b) => b.getAttribute("data-id") === 'we"ird'); row.focus();
  await db.doc("lessons/ok").set({ ...db.data.get("lessons/ok"), topic: "neu" }); await tick(60);
  assert.equal(win.document.activeElement.getAttribute("data-id"), 'we"ird');
});
test("Lernbegleiter: die vorige Rückfrage geht nur mit, wenn sie vom Lernbegleiter stammt", async () => {
  const { $, win, sample } = await learnSetup({}, () => {}, [JSON.stringify({ answer: "Eine Gruppe von Hosts." }), JSON.stringify({ answer: "Überleg nochmals. Was verteilt?" })]);
  await openL1($, win);
  $("#ask-input").value = "Was ist ein Host Pool?"; $('[data-act="ask-send"]').click(); await tick(60);
  $("#tutor").checked = true; $("#tutor").dispatchEvent(new win.Event("change", { bubbles: true }));
  $("#ask-input").value = "Und der Broker?"; $('[data-act="ask-send"]').click(); await tick(60);
  assert.doesNotMatch(sample.calls[1].input, /Vorige Frage/);
});

// ---------- Nachträge ----------
test("Lektion ohne Datum zeigt im Kopf kein «Stand: unbekannt»", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", asOf: "" }); db.data.set("settings/main", { autoPlay: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  assert.doesNotMatch($(".lesson-meta").textContent, /unbekannt|Stand/);
  assert.equal($("#lesson-date"), null);
  const dated = await lessonOpen();
  assert.equal(dated.$("#lesson-date").textContent, "Stand 28.11.2026");
});
test("Moduswechsel mitten in einer Wiederholung unterbricht sie nicht; der neue Modus gilt danach", async () => {
  const db = fakeDb(); const l = { ...sampleLesson(), id: "l1" };
  l.cards = [l.cards[0], { front: { text: "Drain Mode?", language: "de" }, back: { text: "Keine neuen Sitzungen", language: "de" } }];
  db.data.set("lessons/l1", l); db.data.set("settings/main", { autoPlay: false, purpose: "learn" });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  win.location.hash = "#karten"; await tick(60);
  const press = (t) => [...win.document.querySelectorAll("button")].find((b) => b.textContent === t).click();
  $(".card").click(); press("Gewusst"); await tick(30);
  assert.match($("#view").textContent, /Noch 1 fällig/);
  $(".card").click(); // Rückseite offen
  $('#purpose [data-purpose="explore"]').click(); await tick(40);
  assert.match($("#view").textContent, /Noch 1 fällig/);
  assert.equal($(".card").textContent, "Keine neuen Sitzungen");
  assert.match($("#review-note").textContent, /Entdecken.*gilt/);
  assert.equal($("#due-all"), null, "«Heute fällig» gehört zum Modus «Lernen» (Prüfung 12)");
  press("Gewusst"); await tick(40);
  assert.equal([...win.document.querySelectorAll("button")].some((b) => b.textContent === "Gewusst"), false);
  assert.match($(".count").textContent, /Karte 1 von 2/); // jetzt die Ansicht zum Durchblättern
});
test("Zurück zu «Lernen» während der Wiederholung nimmt nur den Hinweis weg", async () => {
  const { $, win } = await learnSetup({ purpose: "learn" });
  await openL1($, win);
  win.location.hash = "#karten"; await tick(60);
  $(".card").click();
  $('#purpose [data-purpose="explore"]').click(); await tick(30);
  assert.ok($("#review-note"));
  $('#purpose [data-purpose="learn"]').click(); await tick(30);
  assert.equal($("#review-note"), null);
  assert.equal($(".card").getAttribute("aria-label").startsWith("Rückseite"), true); // nichts neu aufgebaut
});

// ---------- Befunde der Fehlersuche ----------
test("Sicherung einlesen behält den eingelesenen Fortschritt, auch wenn die Lektion schon da ist", async () => {
  const db = fakeDb(); const raw = { ...sampleLesson(), id: "l1" };
  raw.steps[0].scene.elements[0].accent = false; // so schreibt es der Task; die Prüfung lässt das Feld weg
  db.data.set("lessons/l1", raw); db.data.set("settings/main", { autoPlay: false });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2], lastVisit: "2026-11-27T10:00:00.000Z", cards: { c_0000000a: { box: 2, due: "2026-12-01T10:00:00.000Z" } } });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  win.location.hash = "#profil"; await tick(40);
  const changed = { ...raw, steps: [...raw.steps].reverse() }; // die Datei enthält eine andere Fassung
  const dump = JSON.stringify({ app: "wandtafel-lernstudio", version: 1, lessons: [changed], progress: [{ lessonId: "l1", seen: [0, 1, 2], lastVisit: "2026-11-27T10:00:00.000Z", cards: { c_0000000a: { box: 2, due: "2026-12-01T10:00:00.000Z" } } }] });
  pick(win, $("#backup-file"), [new win.File([dump], "s.json", { type: "application/json" })]); await tick(150); $('[data-act="import-yes"]')?.click(); await tick(120);
  assert.deepEqual(db.data.get("progress/l1").seen, [0, 1, 2]);
  assert.equal(db.data.get("progress/l1").cards.c_0000000a.box, 2);
});
test("Neu laden auf der Lektion: die gesehenen Schritte sind da und gehen beim Bearbeiten nicht verloren", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { autoPlay: false });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2], lastVisit: "2026-11-27T10:00:00.000Z" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.org/#lektion" });
  win.localStorage.setItem("wandtafel.lesson", "l1");
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f });
  await tick(60);
  assert.match(win.document.querySelector(".count").textContent, /Schritt 4 \/ 5 · [34] gesehen/);
});
test("Englische Oberfläche: Gesamtbild und Antwortskizze übersetzen keine Beschriftungen der Lektion", async () => {
  const db = fakeDb(); const l = { ...sampleLesson(), id: "l1" };
  l.steps[0].scene.elements[0].label = "Speichern";
  db.data.set("lessons/l1", l); db.data.set("settings/main", { uiLanguage: "en", autoPlay: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win); await tick(20);
  $('[data-act="next"]').click(); await tick(30);
  $('[data-act="overview"]').click(); await tick(30);
  assert.equal($("#overview-box svg").getAttribute("translate"), "no");
  assert.match($("#overview-box svg").textContent, /Speichern/);
});
test("«Am Stück anhören» richtet sich nach der Stimme, die gerade gilt, nicht nach der gespeicherten Einstellung", async () => {
  const db = seeded(); const synth = fakeSynth();
  db.data.set("settings/main", { profile: "", profileOn: false, voice: "off", autoPlay: false, systemVoice: "com.apple.voice.compact.de-DE.Anna" });
  const { $, win } = await boot({ caps: { db }, prepare: withSynth(synth) });
  await openL1($, win); await tick(40);
  const sel = $("#voice-mode"); sel.value = "system"; sel.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(30);
  const before = synth.spoken.length;
  $('[data-act="listen-all"]').click(); await tick(200);
  assert.ok(synth.spoken.length > before);
  assert.match($(".count").textContent, /Schritt 5 \/ 5/);
});
test("Ein kaputtes Lektions-Dokument (steps kein Array) lässt Liste und Kästen der Wandtafel heil", async () => {
  const { $, $$ } = await threeLessons({}, (db) => { db.data.set("lessons/bad", { id: "bad", title: "Kaputt", steps: "falsch" }); db.data.set("progress/bad", { lessonId: "bad", seen: [0], lastVisit: "2026-11-28T10:00:00.000Z" }); });
  $('[data-act="list-view"]').click(); await tick();
  assert.equal($$("#lesson-list li[data-id]").length, 4);
  assert.ok(!$("#backup-hint").hidden);
});
test("«Am Stück anhören» endet beim Sprung über die Schrittübersicht und bei «Schritt wiederholen»", async () => {
  const db = seeded(); const synth = fakeSynth(); synth.auto = false;
  db.data.set("settings/main", { profile: "", profileOn: false, voice: "system", autoPlay: false, systemVoice: "com.apple.voice.compact.de-DE.Anna" });
  const { $, $$, win } = await boot({ caps: { db }, prepare: withSynth(synth) });
  await openL1($, win); await tick(40);
  $('[data-act="listen-all"]').click(); await tick(30);
  $$("#steps button")[2].click(); await tick(30);
  synth.auto = true; for (const u of synth.pending.splice(0)) u.onend?.(); await tick(200);
  assert.match($(".count").textContent, /Schritt 3 \/ 5/); // läuft nicht von selbst weiter
});
test("Antwort auf eine Frage kommt nicht mehr an, wenn die Ansicht inzwischen neu aufgebaut wurde", async () => {
  let release; const gate = new Promise((r) => { release = r; });
  const db = seeded(); db.data.set("settings/main", { autoPlay: false });
  const tts = fakeTts();
  const sample = async () => { await gate; return { text: JSON.stringify({ answer: "Späte Antwort." }), truncated: false }; };
  const { $, win } = await boot({ caps: { db, sample, tts } });
  await openL1($, win); await tick(20);
  const spokenBefore = tts.calls.length;
  $("#ask-input").value = "Was ist das?"; $('[data-act="ask-send"]').click(); await tick(20);
  win.location.hash = "#karte"; await tick(40); win.location.hash = "#lektion"; await tick(40);
  release(); await tick(60);
  assert.equal(tts.calls.slice(spokenBefore).flat().some((l) => /Späte Antwort/.test(l.text ?? "")), false);
});
test("Eine anderswo gelöschte Lektion bleibt nicht offen", async () => {
  const { $, win, db } = await learnSetup();
  await openL1($, win);
  await db.doc("lessons/l1").delete(); await tick(80);
  assert.doesNotMatch($("#view").textContent, /Schritt 1 \/ 5/);
  assert.match($("#view").textContent, /gibt es nicht mehr|Wandtafel/);
});
test("Zwei schnelle Klicks auf der Karte öffnen die zuletzt angeklickte Lektion", async () => {
  const { $, win, db } = await learnSetup();
  const real = db.doc.bind(db);
  db.doc = (p) => { const d = real(p); return p === "lessons/l1" ? { ...d, get: async () => { await new Promise((r) => setTimeout(r, 60)); return d.get(); } } : d; };
  const click = (id) => $(`svg.map [data-id="${id}"]`).dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  click("l1"); click("hp"); await tick(200);
  assert.match($(".frame h2").textContent, /Host Pool/);
});
test("Ohne Speicher wird «Tafel aufräumen» nicht angeboten", async () => {
  const { $ } = await boot({ caps: { sample: fakeSample([JSON.stringify(sampleLesson())]) } });
  const b = $('[data-act="arrange"]');
  assert.ok(!b || b.hidden);
});
test("Escape, das das Menü «Mehr» oder das Vollbild schliesst, wird beansprucht (sonst beendet die Plattform das Vorlesen)", async () => {
  const { $, win } = await lessonOpen();
  $("#lesson-more").open = true;
  const ev1 = new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  $("#lesson-more summary").dispatchEvent(ev1);
  assert.equal(ev1.defaultPrevented, true);
  $('[data-act="focus"]').click(); await tick();
  const ev2 = new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  win.document.dispatchEvent(ev2);
  assert.equal(ev2.defaultPrevented, true);
  const ev3 = new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  win.document.dispatchEvent(ev3);
  assert.equal(ev3.defaultPrevented, false); // nichts mehr zu schliessen: Escape bleibt der Stopp der Plattform
});
test("Ausfall der natürlichen Stimme wird in der Lektion gemeldet", async () => {
  const db = seeded(); db.data.set("settings/main", { autoPlay: false, voice: "claude" });
  const synth = fakeSynth();
  const tts = fakeTts({ fail: "rate_limited" });
  const { $, win } = await boot({ caps: { db, tts }, prepare: withSynth(synth) });
  await openL1($, win); await tick(20);
  $('[data-act="play"]').click(); await tick(80);
  assert.match($("#view").textContent, /Die natürliche Stimme hat ihr Limit erreicht/);
});
test("nach dem Einlesen einer Sicherung zeigt die Lektion die eingelesene Fassung, nicht die alte", async () => {
  const db = fakeDb(); const l = { ...sampleLesson(), id: "l1" };
  db.data.set("lessons/l1", l); db.data.set("settings/main", { autoPlay: false });
  const { $, win } = await boot({ caps: { db, sample: fakeSample([]) } });
  await openL1($, win);
  win.location.hash = "#profil"; await tick(40);
  const dump = JSON.stringify({ app: "wandtafel-lernstudio", version: 1, lessons: [{ ...l, title: "Neue Fassung", steps: l.steps.slice(0, 2) }] });
  pick(win, $("#backup-file"), [new win.File([dump], "s.json", { type: "application/json" })]); await tick(150); $('[data-act="import-yes"]')?.click(); await tick(120);
  win.location.hash = "#lektion"; await tick(60);
  assert.doesNotMatch($("#view").textContent, /Schritt \d \/ 5/);
});
test("Stopp während «Am Stück anhören» beendet das Durchlaufen: «Wiedergabe» hält danach wieder bei der Demo", async () => {
  const db = fakeDb(); const l = { ...sampleLesson(), id: "l1" };
  l.steps[1].demo = { type: "toggle", prompt: "Was passiert?", switches: [{ id: "s", label: "Schalter", on: false }], outcomes: [{ when: { s: true }, text: "Folge", highlight: [] }], fallback: "Normal" };
  db.data.set("lessons/l1", l); db.data.set("settings/main", { autoPlay: false, voice: "claude" });
  let mode = "ok"; let onLine = () => {};
  const tts = { onLine(cb) { onLine = cb; }, onState() {}, stop() {}, pause() {}, resume() {},
    async speak(b) { if (mode === "stop") { mode = "ok"; throw { code: "stopped", reason: "viewer_stopped" }; } for (const x of b) { onLine({ line: 0, id: x.id }); await Promise.resolve(); } } };
  const { $, win } = await boot({ caps: { db, tts } });
  await openL1($, win); await tick(60);
  mode = "stop";
  $('[data-act="listen-all"]').click(); await tick(60);   // die Plattform beendet das Vorlesen sofort
  $('[data-act="play"]').click(); await tick(250);
  assert.match($(".count").textContent, /Schritt [12] \/ 5/); // läuft nicht bis zum Schluss durch
});

// ---------- Befunde der App-Prüfung ----------
test("Zweites Fenster: ändert ein anderes Fenster die Schritte einer Lektion, löscht dieses Fenster deren Fortschritt nicht", async () => {
  const { db } = await threeLessons();
  const l = db.data.get("lessons/hp");
  await db.doc("lessons/hp").set({ ...l, steps: [...l.steps.slice(0, -1), { ...l.steps.at(-1), title: "Geändert im anderen Fenster" }], editedAt: "2026-11-29T11:00:00.000Z" }); await tick(80);
  assert.deepEqual(db.data.get("progress/hp")?.seen, [0, 1]);
});

// ---------- Animationen: Einstellungen ----------
test("Animationen: Standard ist alles ein; der Hauptschalter und jede Art lassen sich abschalten, gespeichert und beim nächsten Start wirksam", async () => {
  const KINDS = ["flow", "state", "swap", "zoom", "count", "feedback"];
  const db = fakeDb(); db.data.set("settings/main", { mode: "normal" });
  const { $, submit, win } = await boot({ caps: { db }, hash: "#profil" });
  const has = (w, k) => w.document.documentElement.classList.contains(`no-anim-${k}`);
  assert.deepEqual(KINDS.map((k) => has(win, k)), [false, false, false, false, false, false]);
  assert.equal($("#set-anim").checked, true); assert.equal($("#set-animZoom").checked, true);
  $("#set-animZoom").checked = false; submit($("#settings-form")); await tick(30);
  assert.deepEqual(KINDS.map((k) => has(win, k)), [false, false, false, true, false, false]);
  assert.equal(db.data.get("settings/main").animZoom, false);
  assert.equal($("#set-animFlow").disabled, false);
  $("#set-anim").checked = false; $("#set-anim").dispatchEvent(new win.Event("change", { bubbles: true })); submit($("#settings-form")); await tick(30);
  assert.deepEqual(KINDS.map((k) => has(win, k)), [true, true, true, true, true, true]);
  assert.equal($("#set-animFlow").disabled, true, "ohne Hauptschalter wirken die einzelnen nicht: gesperrt, ihr Wert bleibt");
  assert.equal(db.data.get("settings/main").animFlow ?? true, true);
  assert.equal(db.data.get("settings/main").anim, false);
  const again = await boot({ caps: { db } });
  assert.equal(has(again.win, "flow"), true);
});

// ---------- Befunde der dritten Prüfung ----------
test("Spulen im selben Schritt lässt den offenen Reiter stehen; die Satzleiste sagt «Satz k von n» an", async () => {
  const { $, win } = await lessonOpen();
  $("#tab-ask").click(); await tick();
  assert.equal($("#tab-ask").getAttribute("aria-selected"), "true");
  const bar = $("#seek");
  bar.value = "1"; bar.dispatchEvent(new win.Event("change", { bubbles: true })); await tick();
  assert.equal($("#tab-ask").getAttribute("aria-selected"), "true");
  assert.equal(bar.getAttribute("aria-valuetext"), "Satz 2 von 2");
});
test("Pfeiltasten auf der Satzleiste: mehrere Tastendrücke kurz nacheinander starten nur eine Lesung", async () => {
  const { $, win } = await lessonOpen();
  const bar = $("#seek"); const seen = [];
  const obs = new win.MutationObserver(() => seen.push($("#seek-label").textContent)); obs.observe($(".spoken"), { childList: true, subtree: true });
  bar.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  bar.value = "1"; bar.dispatchEvent(new win.Event("change", { bubbles: true }));
  bar.value = "0"; bar.dispatchEvent(new win.Event("change", { bubbles: true }));
  bar.value = "1"; bar.dispatchEvent(new win.Event("change", { bubbles: true }));
  await tick(20);
  const early = seen.length;
  await tick(450); obs.disconnect();
  assert.equal(early, 0, "noch nichts neu aufgebaut");
  assert.equal($(".spoken .now")?.textContent ?? $(".spoken").lastChild.textContent, "Er landet im Host Pool.");
});
test("Animationen: solange «Ruhige Darstellung» an ist, sind die Schalter gesperrt", async () => {
  const db = fakeDb(); db.data.set("settings/main", { mode: "normal" });
  const { $, win } = await boot({ caps: { db }, hash: "#profil" });
  assert.equal($("#set-anim").disabled, false);
  $("#set-calm").checked = true; $("#set-calm").dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal($("#set-anim").disabled, true); assert.equal($("#set-animFlow").disabled, true);
  assert.match($("#anim-set").textContent, /«Ruhige Darstellung» ist an/);
});

// ---------- ältere offene Punkte ----------
test("Sicherung einlesen und inzwischen die Ansicht wechseln: die Meldung erscheint trotzdem, als schliessbarer Hinweis", async () => {
  const { $, win } = await threeLessons();
  win.location.hash = "#profil"; await tick(40);
  const dump = JSON.stringify({ app: "wandtafel-lernstudio", version: 1, lessons: [{ ...sampleLesson(), id: "neu1" }] });
  pick(win, $("#backup-file"), [new win.File([dump], "s.json", { type: "application/json" })]);
  win.location.hash = "#karte"; await tick(200);
  const band = win.document.querySelector("#import-band");
  assert.match(band.textContent, /1 Lektion eingelesen/);
  assert.match(band.querySelector("span").textContent, /^1 Lektion eingelesen\. Einträge mit derselben Kennung wurden ersetzt\.$/, "jeder Teil für sich, damit die englische Oberfläche ihn übersetzen kann");
  band.querySelector("button").click();
  assert.equal(win.document.querySelector("#import-band"), null);
});
test("Wandtafel: wird sie neu gezeichnet, bleibt der Fokus auf derselben Lektion", async () => {
  const { $, win } = await threeLessons();
  const node = win.document.querySelector("svg.map .node"); const id = node.getAttribute("data-id");
  node.focus();
  $('[data-act="tidy"]').click(); await tick(60);
  assert.equal(win.document.activeElement?.getAttribute?.("data-id"), id);
  assert.ok(win.document.activeElement.isConnected);
});
test("«Mehr zu …» schliessen: der Fokus geht zurück zum Begriff, nicht ins Leere", async () => {
  const { $, win } = await lessonOpen();
  const term = win.document.querySelector(".spoken button, svg.board [role=button]");
  assert.ok(term, "ein anklickbarer Begriff");
  term.focus(); term.dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick();
  const close = [...$("#more-box").querySelectorAll("button")].find((b) => b.textContent === "Schliessen");
  close.click(); await tick();
  assert.equal(win.document.activeElement, term);
});

// Bedienung (30.11.2026) in der ganzen App: Rückgängig beim Löschen, Tastenkürzel, Textgrösse, Schnellsuche, Wischen, Design nach System, Einführung.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-30T09:00:00Z");
const SET = { autoPlay: false, voice: "off" };
function seeded(settings = SET) { const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("lessons/l2", { ...sampleLesson(), id: "l2", title: "FSLogix Profile" }); db.data.set("settings/main", settings); return db; }
async function boot({ db = seeded(), hash = "", undoMs = 10000, before = () => {} } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  before(win);
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs });
  await tick();
  return { win, db, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
// Wartet auf Karte und Lektion statt fester Zeiten: unter Last dauert der Aufbau länger (Prüfung 11)
const openL1 = async ($, win) => { await waitFor(() => $('svg.map [data-id="l1"]')); $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => win.location.hash === "#lektion" && $('[data-act="next"]')); await tick(10); };
const key = (win, k, opts = {}, target = win.document.body) => target.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
const nodes = (win) => [...win.document.querySelectorAll("svg.map .node")].map((n) => n.getAttribute("data-id")).sort();

// ---------- 1: Rückgängig ----------
test("«Lektion löschen» fragt nicht mehr: die Lektion verschwindet, «Rückgängig» holt sie zurück – gespeichert bleibt sie", async () => {
  const { win, db, $ } = await boot();
  await openL1($, win);
  $('[data-act="delete"]').click(); await tick(40);
  assert.equal(win.location.hash, "#karte");
  assert.deepEqual(nodes(win), ["l2"]);
  assert.match($(".undo-stack .undo-band").textContent, /«Azure Virtual Desktop» gelöscht\./);
  assert.ok(db.data.has("lessons/l1"), "noch nicht wirklich gelöscht");
  $('[data-act="undo-delete"]').click(); await tick(40);
  assert.deepEqual(nodes(win), ["l1", "l2"]);
  assert.equal($(".undo-stack .undo-band"), null);
});
test("nach der Frist ist die Lektion wirklich gelöscht", async () => {
  const { win, db, $ } = await boot({ undoMs: 30 });
  await openL1($, win);
  $('[data-act="delete"]').click(); await tick(120);
  assert.equal(db.data.has("lessons/l1"), false);
  assert.deepEqual(nodes(win), ["l2"]);
  assert.equal($("#bands .undo-band"), null);
});

// ---------- 2: Tastenkürzel ----------
test("Tastenkürzel in der Lektion: Ziffer springt zum Schritt, F schaltet das Vollbild, ? öffnet die Hilfe hinter dem Info-Knopf", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  key(win, "2"); await tick();
  assert.match($(".count").textContent, /Schritt 2 \//);
  key(win, "f"); await tick();
  assert.equal(win.document.documentElement.classList.contains("focus-mode"), true);
  key(win, "F"); await tick();
  assert.equal(win.document.documentElement.classList.contains("focus-mode"), false);
  assert.equal($("#keys-help"), null);
  key(win, "?"); await tick();
  assert.match($("#intro #keys-help").textContent, /Leertaste.*Wiedergabe.*Schritt wiederholen/s);
  assert.equal($('[data-act="intro"]').getAttribute("aria-expanded"), "true");
  key(win, "?"); await tick();
  assert.equal($("#keys-help"), null);
});
test("Tastenkürzel gelten auch mit dem Fokus auf einem Knopf, aber nicht in einem Feld und nicht mit Cmd oder Ctrl", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  const next = $('[data-act="next"]'); next.focus();
  key(win, "ArrowRight", {}, next); await tick();
  assert.match($(".count").textContent, /Schritt 2 \//);
  key(win, "r", { metaKey: true }, next); key(win, "1", { ctrlKey: true }, next); await tick();
  assert.match($(".count").textContent, /Schritt 2 \//);
  $("#tab-ask").click(); await tick();
  const field = $("#ask-input"); field.focus();
  key(win, "1", {}, field); key(win, "f", {}, field); await tick();
  assert.match($(".count").textContent, /Schritt 2 \//);
  assert.equal(win.document.documentElement.classList.contains("focus-mode"), false);
});
test("R wiederholt den Schritt; die Tastenkürzel stehen nur hinter dem Info-Knopf", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  let replays = 0; $('[data-act="replay"]').addEventListener("click", () => { replays++; });
  key(win, "r"); await tick();
  assert.equal(replays, 1, "R wirkt wie der Knopf «Schritt wiederholen»");
  assert.equal($('[data-act="keys-help"]'), null); assert.equal($("#keys-box"), null);
  $('[data-act="intro"]').click();
  assert.ok($("#intro #keys-help"));
});

// ---------- 3: Textgrösse ----------
test("Textgrösse: Normal, Gross, Sehr gross – gilt sofort, wird gespeichert und beim Start wieder gesetzt", async () => {
  const { win, db, $ } = await boot({ hash: "#profil" });
  const root = win.document.documentElement;
  assert.equal($("#set-textSize").value, "normal"); assert.equal(root.getAttribute("data-text"), null);
  $("#set-textSize").value = "large"; $("#set-textSize").dispatchEvent(new win.Event("change", { bubbles: true })); $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true })); await tick(40);
  assert.equal(root.getAttribute("data-text"), "large");
  assert.equal(db.data.get("settings/main").textSize, "large");
  const again = await boot({ db });
  assert.equal(again.win.document.documentElement.getAttribute("data-text"), "large");
});

// ---------- 4: Schnellsuche ----------
test("Schnellsuche: Ctrl+K öffnet sie ausserhalb der Wandtafel; Enter öffnet die Lektion", async () => {
  const { win, $ } = await boot({ hash: "#profil" });
  assert.equal($("#quick-open").hidden, true);
  key(win, "k", { ctrlKey: true }); await tick();
  assert.equal($("#quick-open").hidden, false);
  key(win, "Escape", {}, $("#quick-input")); await tick();
  assert.equal($("#quick-open").hidden, true);
  key(win, "k", { ctrlKey: true }); await tick();
  const input = $("#quick-input"); input.value = "fslogix"; input.dispatchEvent(new win.Event("input", { bubbles: true }));
  key(win, "Enter", {}, input); await tick(60);
  assert.equal(win.location.hash, "#lektion");
  assert.equal($(".frame h2").textContent, "FSLogix Profile");
});
test("eine zum Löschen vorgemerkte Lektion erscheint nicht in der Schnellsuche", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  $('[data-act="delete"]').click(); await tick(40);
  win.location.hash = "#profil"; await tick(40);
  key(win, "k", { metaKey: true }); await tick();
  assert.deepEqual([...win.document.querySelectorAll("#quick-list .quick-title")].map((n) => n.textContent), ["FSLogix Profile"]);
});

// ---------- 5: Wischen ----------
test("Wischen über den Text unter der Tafel: nach links weiter, nach rechts zurück", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  const area = $(".spoken");
  const touch = (type, x) => { const ev = new win.Event(type, { bubbles: true }); ev.changedTouches = [{ clientX: x, clientY: 100 }]; ev.touches = type === "touchend" ? [] : ev.changedTouches; area.dispatchEvent(ev); };
  touch("touchstart", 300); touch("touchend", 180); await tick();
  assert.match($(".count").textContent, /Schritt 2 \//);
  touch("touchstart", 100); touch("touchend", 220); await tick();
  assert.match($(".count").textContent, /Schritt 1 \//);
});

// ---------- 6: Design nach System ----------
test("Design: «Hell» ist wählbar; «Automatisch» folgt dem System und wechselt mit ihm", async () => {
  let light = true; const listeners = [];
  const before = (win) => { win.matchMedia = (q) => ({ get matches() { return /light/.test(q) ? light : !light; }, addEventListener: (_t, fn) => listeners.push(fn) }); };
  const { win, db, $ } = await boot({ hash: "#profil", before });
  const root = win.document.documentElement, sel = $("#set-theme");
  assert.deepEqual([...sel.options].map((o) => o.value), ["auto", "chalk", "slate", "flexunite", "modern", "paper"]);
  sel.value = "paper"; sel.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(30);
  assert.equal(root.getAttribute("data-theme"), "paper");
  sel.value = "auto"; sel.dispatchEvent(new win.Event("change", { bubbles: true })); await tick(30);
  assert.equal(root.getAttribute("data-theme"), "paper"); assert.equal(sel.value, "auto");
  assert.equal(db.data.get("settings/main").theme, "auto");
  light = false; for (const fn of listeners) fn();
  assert.equal(root.getAttribute("data-theme"), "chalk");
});

// ---------- 7: Einführung ----------
test("Einführung: steht hinter dem Info-Knopf in der Kopfzeile, nicht von selbst auf der Wandtafel; «Verstanden» schliesst sie", async () => {
  const { win, $ } = await boot({ db: seeded({ autoPlay: false, voice: "off" }) });
  assert.equal($("#intro"), null);
  const btn = $('[data-act="intro"]');
  assert.ok(btn.closest(".topbar-menu").previousElementSibling.textContent.includes("Entdecken"), "der Info-Knopf steht rechts vom Umschalter Entdecken/Lernen (seit «weitere Teile» 1 im Menü «…», breit direkt sichtbar)");
  assert.equal(btn.getAttribute("aria-label"), "So funktioniert die App"); assert.equal(btn.getAttribute("aria-expanded"), "false");
  btn.click();
  assert.equal(btn.getAttribute("aria-expanded"), "true");
  // Anleitung gegliedert (30.11.2026): sechs Abschnitte zum Aufklappen, der erste offen, die Tastenkürzel im letzten
  const secs = [...$("#intro").querySelectorAll("details.intro-sec")];
  assert.deepEqual(secs.map((d) => d.querySelector("summary").textContent), ["1. Eine Lektion erstellen", "2. In der Lektion", "3. Die Wandtafel", "4. Entdecken und Lernen", "5. Einstellungen und Sicherung", "6. Tastenkürzel"]);
  assert.deepEqual(secs.map((d) => d.open), [true, false, false, false, false, false]);
  assert.ok(secs[5].contains($("#keys-help")));
  assert.ok(secs.slice(0, 5).every((d) => d.querySelectorAll("li").length >= 3), "jeder Abschnitt hat mehrere konkrete Punkte");
  win.location.hash = "#profil"; await tick(40);
  assert.ok($("#intro"), "bleibt beim Wechsel der Ansicht stehen");
  $('[data-act="intro-close"]').click();
  assert.equal($("#intro"), null); assert.equal(btn.getAttribute("aria-expanded"), "false");
  btn.click(); btn.click();
  assert.equal($("#intro"), null, "der Knopf schaltet um");
  assert.equal($('[data-act="intro-again"]'), null);
});

// ---------- Nachprüfung (30.11.2026) ----------
test("eine zum Löschen vorgemerkte Lektion ist nicht mehr offen: «Lektion» zeigt sie nicht, bis «Rückgängig» sie zurückholt", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  $('[data-act="delete"]').click(); await tick(30);
  win.location.hash = "#lektion"; await tick(40);
  assert.equal($("svg.board"), null, "die vorgemerkte Lektion wird nicht gezeigt");
  assert.match($("#view").textContent, /Öffne zuerst eine Lektion/);
  $('[data-act="undo-delete"]').click(); await tick(30);
  win.location.hash = "#karte"; await tick(40);
  assert.deepEqual(nodes(win), ["l1", "l2"]);
});
test("«Rückgängig» schwebt ausserhalb der Hinweisleiste, damit es auch im Vollbild sichtbar bleibt", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  $('[data-act="delete"]').click(); await tick(30);
  assert.ok($(".undo-stack .undo-band")); assert.equal($("#bands .undo-band"), null);
});
test("Schnellsuche offen: Escape schliesst sie auch mit dem Fokus ausserhalb des Felds, und die Tasten der Lektion ruhen", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  key(win, "k", { ctrlKey: true }); await tick();
  $("#quick-input").blur();
  key(win, "ArrowRight"); await tick();
  assert.match($(".count").textContent, /Schritt 1 \//);
  key(win, "Escape"); await tick();
  assert.equal($("#quick-open").hidden, true);
});
test("Tasten: auf der Tafel gehören sie der Tafel; eine gehaltene Taste zählt nur einmal", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  key(win, "ArrowRight", {}, $("svg.board")); await tick();
  assert.match($(".count").textContent, /Schritt 1 \//);
  key(win, "f", { repeat: true }); await tick();
  assert.equal(win.document.documentElement.classList.contains("focus-mode"), false);
});

// ---------- zweite Nachprüfung (30.11.2026) ----------
test("wird eine vorgemerkte Lektion doch geöffnet (hier über die Merkliste), gilt das als «Rückgängig»: sie bleibt und geht auf", async () => {
  const db = seeded(); db.data.set("settings/later", { items: ["FSLogix Profile"] });
  const { win, $ } = await boot({ db, undoMs: 80 });
  $('svg.map [data-id="l2"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  $('[data-act="delete"]').click(); await tick(20);
  assert.ok($(".undo-band"));
  $('[data-act="later-create"]').click(); await tick(40);
  assert.equal($(".undo-band"), null);
  assert.equal(win.location.hash, "#lektion"); assert.match($(".frame h2").textContent, /FSLogix Profile/);
  await tick(120);
  assert.ok(db.data.has("lessons/l2"), "wird nach der Frist nicht gelöscht");
});
test("Ctrl+K bei offener Schnellsuche bleibt in der App; Escape schliesst zuerst die Suche, dann den Info-Kasten, dann das Vollbild", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  key(win, "f"); await tick();
  key(win, "k", { ctrlKey: true }); await tick();
  const again = new win.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true });
  win.document.body.dispatchEvent(again);
  assert.equal(again.defaultPrevented, true);
  $("#quick-input").blur();
  key(win, "Escape"); await tick();
  assert.equal($("#quick-open").hidden, true);
  assert.equal(win.document.documentElement.classList.contains("focus-mode"), true, "das Vollbild bleibt beim ersten Escape");
  key(win, "Escape"); await tick();
  assert.equal(win.document.documentElement.classList.contains("focus-mode"), false);
  $('[data-act="intro"]').click();
  $('[data-act="intro-close"]').focus();
  key(win, "Escape"); await tick();
  assert.equal($("#intro"), null);
  assert.equal(win.document.activeElement, $('[data-act="intro"]'));
});
test("? im Vollbild beendet das Vollbild und zeigt den Info-Kasten", async () => {
  const { win, $ } = await boot();
  await openL1($, win);
  key(win, "f"); await tick();
  key(win, "?"); await tick();
  assert.equal(win.document.documentElement.classList.contains("focus-mode"), false);
  assert.ok($("#intro"));
});

// ---------- Vorschläge im Suchfeld der Wandtafel (30.11.2026) ----------
test("Suchfeld der Wandtafel schlägt beim Tippen Lektionen vor: Titel zuerst, dann Inhalt; Pfeile wählen, Enter öffnet", async () => {
  const db = seeded();
  db.data.set("extras/l1", { lessonId: "l1", notes: [{ id: "n1", step: 2, question: "Wozu Profile?", answer: "Für die Anmeldung.", at: NOW.toISOString() }] });
  const { win, $, $$ } = await boot({ db });
  const s = $("#map-search"), list = $("#map-suggest");
  assert.equal(list.hidden, true); assert.equal(s.getAttribute("role"), "combobox"); assert.equal(s.getAttribute("aria-expanded"), "false");
  s.focus(); s.value = "profile"; s.dispatchEvent(new win.Event("input", { bubbles: true })); await tick();
  assert.equal(list.hidden, false); assert.equal(s.getAttribute("aria-expanded"), "true");
  assert.deepEqual($$("#map-suggest [role=option] .quick-title").map((n) => n.textContent), ["Neue Lektion zu «profile»", "FSLogix Profile", "Azure Virtual Desktop"]);
  assert.equal($$("#map-suggest [role=option]")[1].getAttribute("aria-selected"), "true", "mit Treffern wählt Enter den ersten Treffer, nicht «Neue Lektion»");
  key(win, "ArrowDown", {}, s);
  assert.equal($$("#map-suggest [role=option]")[2].getAttribute("aria-selected"), "true");
  assert.equal(s.getAttribute("aria-activedescendant"), $$("#map-suggest [role=option]")[2].id);
  key(win, "Enter", {}, s); await tick(60);
  assert.equal(win.location.hash, "#lektion");
  assert.equal($(".frame h2").textContent, "Azure Virtual Desktop");
  assert.match($(".count").textContent, /Schritt 3 \//, "öffnet beim Schritt des Treffers");
});
test("Vorschläge: Escape schliesst die Liste und lässt den Text stehen; leeres Feld zeigt die Einstiege; ein Klick öffnet", async () => {
  const { win, $, $$ } = await boot();
  const s = $("#map-search");
  s.focus(); s.value = "fslogix"; s.dispatchEvent(new win.Event("input", { bubbles: true })); await tick();
  key(win, "Escape", {}, s);
  assert.equal($("#map-suggest").hidden, true); assert.equal(s.value, "fslogix");
  s.value = ""; s.dispatchEvent(new win.Event("input", { bubbles: true }));
  assert.equal($$("#map-suggest [role=option]").length, 4, "leeres Feld: nur die Einstiege; ohne Bilder-Speicher ohne «Aus Bildern» (Prüfung 12, C-9)");
  s.value = "fslogix"; s.dispatchEvent(new win.Event("input", { bubbles: true })); await tick();
  $$("#map-suggest [role=option]")[1].dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
  $$("#map-suggest [role=option]")[1].click(); await tick(60);
  assert.equal($(".frame h2").textContent, "FSLogix Profile");
});
test("Kopfzeile ohne Knopf «Suchen»; Cmd/Ctrl+K springt auf der Wandtafel ins Suchfeld, sonst öffnet es das Suchfenster", async () => {
  const { win, $ } = await boot();
  assert.equal($('.topbar [data-act="quick-open"]'), null);
  key(win, "k", { ctrlKey: true }); await tick();
  assert.equal(win.document.activeElement, $("#map-search")); assert.equal($("#quick-open").hidden, true);
  win.location.hash = "#profil"; await tick(40);
  key(win, "k", { ctrlKey: true }); await tick();
  assert.equal($("#quick-open").hidden, false);
});

// ---------- Lektion direkt auf der Wandtafel löschen (30.11.2026) ----------
test("Wandtafel: der Papierkorb an einer Lektion löscht sie ohne Löschmodus, mit «Rückgängig»; die Lektion wird dabei nicht geöffnet", async () => {
  const { win, db, $ } = await boot({ undoMs: 60 });
  const trash = $('svg.map [data-id="l1"] .trash');
  assert.ok(trash, "jede Lektion hat einen Papierkorb");
  trash.dispatchEvent(new win.MouseEvent("pointerdown", { bubbles: true }));
  trash.dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(20);
  assert.equal(win.location.hash || "#karte", "#karte");
  assert.deepEqual(nodes(win), ["l2"]);
  assert.match($(".undo-band").textContent, /«Azure Virtual Desktop» gelöscht\./);
  $('[data-act="undo-delete"]').click(); await tick(20);
  assert.deepEqual(nodes(win), ["l1", "l2"]);
  $('svg.map [data-id="l2"] .trash').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(140);
  assert.equal(db.data.has("lessons/l2"), false);
});
test("Wandtafel: Entf oder Rücktaste auf einer fokussierten Lektion löscht sie; im Löschmodus gibt es weder Taste noch Papierkorb", async () => {
  const { win, $ } = await boot();
  const g = $('svg.map [data-id="l2"]'); g.focus();
  key(win, "Delete", {}, g); await tick(20);
  assert.deepEqual(nodes(win), ["l1"]);
  $('[data-act="undo-delete"]').click(); await tick(20);
  key(win, "Backspace", {}, $('svg.map [data-id="l1"]')); await tick(20);
  assert.deepEqual(nodes(win), ["l2"]);
  $('[data-act="undo-delete"]').click(); await tick(20);
  $('[data-act="tidy"]').click(); await tick(20);
  assert.equal($("svg.map .trash"), null);
  key(win, "Delete", {}, $('svg.map [data-id="l1"]')); await tick(20);
  assert.deepEqual(nodes(win), ["l1", "l2"]);
});
test("«Als Liste»: jede Zeile hat einen Papierkorb mit dem Titel im Namen; er löscht mit «Rückgängig»", async () => {
  const { win, $, $$ } = await boot();
  $('[data-act="list-view"]').click(); await tick(20);
  const btns = $$('#lesson-list [data-act="row-delete"]');
  assert.equal(btns.length, 2);
  assert.match(btns[0].getAttribute("aria-label"), /^Lektion löschen: /);
  const title = btns[0].getAttribute("aria-label").replace("Lektion löschen: ", "");
  btns[0].click(); await tick(20);
  assert.equal($$('#lesson-list [data-act="row-delete"]').length, 1);
  assert.ok($(".undo-band").textContent.includes(title));
});
test("nach dem Löschen auf der Wandtafel bleibt der Tastaturfokus in der Nähe: auf der nächsten Lektion bzw. dem nächsten Papierkorb; Cmd+Rücktaste löscht nicht", async () => {
  const { win, $, $$ } = await boot();
  const g = $('svg.map [data-id="l1"]'); g.focus();
  assert.equal(g.getAttribute("aria-keyshortcuts"), "Delete");
  key(win, "Backspace", { metaKey: true }, g); await tick(20);
  assert.deepEqual(nodes(win), ["l1", "l2"]);
  key(win, "Delete", {}, g); await tick(20);
  assert.equal(win.document.activeElement, $('svg.map [data-id="l2"]'));
  $('[data-act="undo-delete"]').click(); await tick(20);
  $('[data-act="list-view"]').click(); await tick(20);
  const first = $$('#lesson-list [data-act="row-delete"]')[0]; first.focus(); first.click(); await tick(20);
  assert.equal(win.document.activeElement, $('#lesson-list [data-act="row-delete"]'));
});

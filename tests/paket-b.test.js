// Paket B (30.11.2026, alle in Variante A): Abschluss der Lektion, «Heute», Tafel und Text, Karteikarten.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
async function boot(db, { hash = "" } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" + hash });
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick();
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}
const lessonWith = (extra = {}) => ({ ...sampleLesson(), id: "l1", next: [{ topic: "Machine Catalogs", why: "Grundlage." }], ...extra });
async function finish(settings) {
  const db = fakeDb(); db.data.set("lessons/l1", lessonWith()); db.data.set("settings/main", { voice: "off", mode: "normal", pauseAtDemo: false, ...settings });
  const r = await boot(db);
  r.$('svg.map [data-id="l1"]').dispatchEvent(new r.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => r.$("#lesson-end") && !r.$("#lesson-end").hidden);
  return { ...r, db };
}

// ---------- 1A Abschlusskarte ----------
test("nach dem letzten Schritt: Abschlusskarte mit allen Schritten, Fragen und nächstem Thema", async () => {
  const { $, $$ } = await finish({ purpose: "learn" });
  const end = $("#lesson-end");
  assert.match(end.querySelector("h3").textContent, /^Lektion fertig: /);
  assert.equal(end.querySelectorAll("ol li").length, sampleLesson().steps.length);
  assert.ok(end.querySelector('[data-act="end-test"]'));
  assert.match(end.querySelector('[data-act="end-next"]').textContent, /Machine Catalogs/);
  assert.match(end.textContent, /Karten? dieser Lektion (ist|sind) jetzt in der Wiederholung/);
  end.querySelector('[data-act="end-test"]').click(); await tick();
  assert.equal($("#tab-test").getAttribute("aria-selected"), "true");
  assert.equal($$("#selftest[open]").length, 1);
});
test("Abschlusskarte im Modus Entdecken: einmaliges Angebot, die Karten wiederkommen zu lassen; «Ja» schaltet auf Lernen", async () => {
  const { $, db } = await finish({ purpose: "explore" });
  const end = $("#lesson-end");
  assert.match(end.textContent, /Soll(en)? die (\d+ )?Karten? dieser Lektion in die Wiederholung kommen\?/);
  end.querySelector('[data-act="end-learn-yes"]').click(); await tick(30);
  assert.equal(db.data.get("settings/main").purpose, "learn");
});
test("«Nicht mehr fragen» merkt sich die Wahl", async () => {
  const { $, db } = await finish({ purpose: "explore" });
  $('#lesson-end [data-act="end-learn-never"]').click(); await tick(30);
  assert.equal(db.data.get("settings/main").learnOffer, false);
  assert.doesNotMatch($("#lesson-end").textContent, /wiederkommen\?/);
});
test("ein Schritt zurück blendet die Abschlusskarte aus", async () => {
  const { $ } = await finish({});
  $('[data-act="prev"]').click(); await tick(30);
  assert.equal($("#lesson-end").hidden, true);
});

// ---------- 2A «Heute» als nummerierte Liste ----------
import { renderDue } from "../src/due-box.js";
test("fällige Karten: Kopfzeile mit Anzahl Lektionen und Zeit; die erste Aktion ist hervorgehoben", () => {
  const win = makeDom(); const doc = win.document;
  const h = (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else if (k === "onclick") el.addEventListener("click", v); else el.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) el.append(c); return el; };
  const box = doc.createElement("section");
  renderDue(h, box, [{ id: "a", title: "A", due: 4 }, { id: "b", title: "B", due: 2 }], { reviewLesson: () => {}, reviewAll: () => {} });
  assert.equal(box.querySelector(".today-head").textContent, "6 Karten fällig aus 2 Lektionen · ca. 3 Min.");
  renderDue(h, box, [{ id: "a", title: "A", due: 1 }], { reviewLesson: () => {}, reviewAll: null });
  assert.equal(box.querySelector(".today-head").textContent, "1 Karte fällig · ca. 1 Min.");
  assert.ok(box.querySelector('[data-act="review"]').classList.contains("primary"));
});
test("Wandtafel, Modus Lernen: «Heute» nummeriert – zuerst fällige Karten, dann Weiterlernen; nur der erste Knopf gefüllt", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lessonWith()); db.data.set("settings/main", { voice: "off", purpose: "learn" });
  db.data.set("progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-11-29T10:00:00Z", cards: {} });
  const { $ } = await boot(db);
  const today = $("#today");
  assert.equal(today.querySelector("h3").textContent, "Heute");
  const items = [...today.querySelectorAll(":scope > .today-item")].filter((e) => !e.hidden).map((e) => e.id);
  assert.deepEqual(items, ["due", "resume"]);
  assert.equal($('#resume [data-act="resume"]').classList.contains("primary"), false);
});

// ---------- 3A Tafel niedriger, Text darunter ----------
test("die Tafel ist auf breiten Fenstern höchstens rund 55 % der Fensterhöhe hoch (ausser im Vollbild)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /@media \(min-width: 601px\) \{ :root:not\(\.focus-mode\) \.boardwrap > svg\.board \{ width: min\(100%, calc\(55vh \* 960 \/ 520\)\); margin-inline: auto; \} \}/);
});

// ---------- 4A Karteikarten: «Heute fällig» zuoberst, Antwort freiwillig eintippen ----------
function twoLessons(db) {
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("lessons/hp", { ...sampleLesson(), id: "hp", title: "Host Pool", topic: "Host Pool" });
  for (const id of ["l1", "hp"]) db.data.set("progress/" + id, { lessonId: id, seen: [0], lastVisit: "2026-11-20T10:00:00.000Z" });
}
test("Karteikarten im Modus Lernen: zuoberst «Heute fällig» über alle Lektionen mit «Wiederholen»", async () => {
  const db = fakeDb(); twoLessons(db); db.data.set("settings/main", { voice: "off", purpose: "learn" });
  const { $, win } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  win.location.hash = "#karten"; await waitFor(() => $("#due-all"));
  assert.match($("#due-all").textContent, /Heute fällig: 2 Karten aus 2 Lektionen · ca\. 1 Min\./);
  $('#due-all [data-act="due-all-review"]').click(); await tick(30);
  assert.ok($("#mixed-from"), "gemischte Wiederholung über alle Lektionen");
});
test("P14-B6: «Heute fällig» geht nach dem Wiederholen mit (vorher blieb die alte Zahl stehen)", async () => {
  const db = fakeDb(); twoLessons(db); db.data.set("settings/main", { voice: "off", purpose: "learn" });
  const { $, win } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  win.location.hash = "#karten"; await waitFor(() => $("#due-all") && !$("#due-all").hidden && $('[data-act="review-reveal"]'));
  assert.match($("#due-all").textContent, /2 Karten aus 2 Lektionen/);
  $('[data-act="review-reveal"]').click(); $('[data-act="review-known"]').click();
  await waitFor(() => /Heute fällig: 1 Karte ·/.test($("#due-all").textContent));
  assert.equal(db.data.get("progress/l1").cards[Object.keys(db.data.get("progress/l1").cards)[0]].box, 1);
});
test("P14-N4: ein älteres Neuzeichnen von «Heute fällig», das später ankommt, überschreibt das neuere nicht", async () => {
  const db = fakeDb(); twoLessons(db); db.data.set("settings/main", { voice: "off", purpose: "learn" });
  const { $, win } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  win.location.hash = "#karten"; await waitFor(() => $("#due-all") && !$("#due-all").hidden && $('[data-act="review-reveal"]'));
  // ab jetzt hängt das nächste Lesen des Fortschritts (Stand von damals: 2 fällig)
  const orig = db.collection.bind(db); let release = null, armed = true;
  db.collection = (name) => { const c = orig(name); if (name !== "progress") return c;
    return { ...c, get: async () => { if (!armed) return c.get(); armed = false; const snap = await c.get(); await new Promise((r) => { release = r; }); return snap; } }; };
  $('[data-act="review-reveal"]').click(); $('[data-act="review-again"]').click();
  await waitFor(() => release);
  await waitFor(() => $('[data-act="review-reveal"]') && !$('[data-act="review-reveal"]').hidden);
  $('[data-act="review-reveal"]').click(); $('[data-act="review-known"]').click();
  await waitFor(() => /Heute fällig: 1 Karte ·/.test($("#due-all").textContent));
  release(); await tick(40);
  assert.match($("#due-all").textContent, /Heute fällig: 1 Karte ·/, "die alte Zahl kommt nicht zurück");
});
test("P15-B4/B8: «Wiederholen» in «Heute fällig» und das Ende einer Wiederholung nach dem Wechsel zu «Entdecken» lassen den Fokus in der Ansicht", async () => {
  const db = fakeDb(); twoLessons(db); db.data.set("settings/main", { voice: "off", purpose: "learn" });
  const { $, win } = await boot(db);
  const doc = win.document;
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  win.location.hash = "#karten"; await waitFor(() => $("#due-all") && !$("#due-all").hidden && $('[data-act="review-reveal"]'));
  const go = $('#due-all [data-act="due-all-review"]'); go.focus(); go.click();
  await waitFor(() => doc.activeElement && doc.activeElement !== doc.body);
  assert.ok($("#view").contains(doc.activeElement) || doc.activeElement === $("#view"), "nach «Wiederholen»");
  // eine Wiederholung in der Kartenansicht, Moduswechsel, dann fertig
  $('[data-act="mixed-leave"]').click(); // zu den Karten der offenen Lektion
  await waitFor(() => $('#view [data-act="review-reveal"]') && !$("#mixed-from"));
  doc.querySelector('[data-purpose="explore"]').click();
  const reveal = $('#view [data-act="review-reveal"]'); assert.ok(reveal, "die laufende Wiederholung bleibt (data-review)");
  reveal.click(); $('#view [data-act="review-known"]').focus(); $('#view [data-act="review-known"]').click();
  await waitFor(() => !$('#view [data-act="review-known"]') && doc.activeElement && doc.activeElement !== doc.body);
  assert.ok($("#view").contains(doc.activeElement) || doc.activeElement === $("#view"), "nach dem Ende der Wiederholung");
});
test("Karteikarten ohne offene Lektion: «Heute fällig» steht trotzdem da", async () => {
  const db = fakeDb(); twoLessons(db); db.data.set("settings/main", { voice: "off", purpose: "learn" });
  const { $ } = await boot(db, { hash: "#karten" });
  await waitFor(() => $("#due-all"));
  assert.match($("#due-all").textContent, /2 Karten aus 2 Lektionen/);
});
test("Wiederholen: freiwillige Antwort wird nach dem Aufdecken neben der richtigen gezeigt, Abweichungen markiert", () => {
  const win = makeDom(); const el = win.document.createElement("div"); win.document.body.appendChild(el);
  renderReview(el, [{ front: { text: "Cmdlet für Delivery Groups?" }, back: { text: "Get-BrokerDesktopGroup" } }], { due: [0] });
  const field = el.querySelector("#review-answer");
  assert.equal(field.getAttribute("aria-label"), "Deine Antwort (freiwillig)");
  field.value = "Get-BrokerDeliveryGroup";
  field.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  const cmp = el.querySelector(".review-compare");
  assert.match(cmp.textContent, /Deine Antwort: Get-BrokerDeliveryGroup/);
  assert.equal(cmp.querySelector("mark").textContent, "Get-BrokerDeliveryGroup");
  assert.equal(field.hidden, true);
});
test("Wiederholen: gleiche Antwort (Gross/Klein, Leerzeichen egal) gilt als übereinstimmend; ohne Eingabe kein Vergleich", () => {
  const win = makeDom(); const el = win.document.createElement("div"); win.document.body.appendChild(el);
  renderReview(el, [{ front: { text: "F" }, back: { text: "Get-Service  Sense" } }, { front: { text: "G" }, back: { text: "x" } }], { due: [0, 1] });
  el.querySelector("#review-answer").value = "get-service sense";
  el.querySelector('[data-act="review-reveal"]').click();
  assert.match(el.querySelector(".review-compare").textContent, /stimmt überein/);
  el.querySelector('[data-act="review-known"]').click();
  el.querySelector('[data-act="review-reveal"]').click();
  assert.equal(el.querySelector(".review-compare").hidden, true);
});
import { renderReview } from "../src/cards.js";
import { commandCards } from "../src/command-cards.js";
test("aus Befehlen eines Schritts entstehen Karten: Vorderseite fragt nach dem Befehl, Rückseite ist der Befehl", () => {
  const l = sampleLesson(); l.steps[1].commands = [{ shell: "PowerShell", code: "Get-BrokerDesktopGroup", note: "Listet alle Delivery Groups auf." }, { shell: "cmd", code: "gpupdate /force", note: "" }];
  const c = commandCards(l);
  assert.equal(c.length, 1);
  assert.equal(c[0].front.text, "Welcher Befehl (PowerShell)? Listet alle Delivery Groups auf.");
  assert.equal(c[0].back.text, "Get-BrokerDesktopGroup");
  assert.equal(commandCards({ ...l, language: "en" })[0].front.text, "Which command (PowerShell)? Listet alle Delivery Groups auf.");
});

// ---------- Erklär es selbst mit Leitfragen ----------
import { guideQuestions, buildExplainPrompt } from "../src/explain.js";
test("Leitfragen: drei konkrete Fragen; mit Vorwissen der Vergleich mit der eigenen Umgebung", () => {
  const l = { ...sampleLesson(), title: "Azure Virtual Desktop", terms: [{ term: "Host Pool", hint: "" }] };
  const q = guideQuestions(l, "Citrix-/FSLogix-Admin");
  assert.equal(q.length, 3);
  assert.equal(q[0], "Wozu braucht es Azure Virtual Desktop? Welches Problem löst es?");
  assert.equal(q[1], "Was passiert, wenn Host Pool fehlt oder falsch eingerichtet ist?");
  assert.equal(q[2], "Was entspricht dem in deiner Umgebung (Citrix-/FSLogix-Admin), und was ist anders?");
  assert.match(guideQuestions(l, "")[2], /^Wie erklärst du Azure Virtual Desktop/);
  assert.match(guideQuestions({ ...l, language: "en" }, "")[0], /^Why is Azure Virtual Desktop needed\?/);
});
test("die gewählte Leitfrage steht im Auftrag an Claude", () => {
  const p = buildExplainPrompt({ lesson: sampleLesson(), text: "Meine Erklärung in eigenen Worten.", question: "Wozu braucht es X? Welches Problem löst es?" });
  assert.match(p, /Die Person beantwortet diese Leitfrage: Wozu braucht es X\? Welches Problem löst es\?/);
});
test("«Erklär es selbst» zeigt die Leitfragen zur Auswahl; die gewählte geht mit", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lessonWith({ terms: [{ term: "Host Pool", hint: "" }] })); db.data.set("settings/main", { voice: "off", purpose: "learn", autoPlay: false });
  const prompts = [];
  const sample = async (p) => { prompts.push(p); return { text: '{"right":["ok"],"gaps":[],"wrong":[],"step":0}' }; };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/" });
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  await tick();
  const $ = (s) => win.document.querySelector(s);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(40);
  const radios = [...win.document.querySelectorAll('#explain input[name="explain-q"]')];
  assert.equal(radios.length, 3); assert.equal(radios[0].checked, true);
  radios[1].checked = true; radios[1].dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.match($("#explain-input").getAttribute("placeholder"), /Was passiert, wenn Host Pool/);
  $("#explain-input").value = "Wenn der Host Pool fehlt, gibt es keine Sitzungen für die Benutzer.";
  $('[data-act="explain-send"]').click(); await tick(40);
  assert.match(prompts.at(-1), /Leitfrage: Was passiert, wenn Host Pool fehlt/);
});

// ---------- Löschen nicht auf der Hauptfläche ----------
test("«Lektionen löschen» steht wieder unter der Karte, nicht in der Werkzeugzeile (Wunsch von Guy)", async () => {
  const db = fakeDb(); db.data.set("lessons/l1", lessonWith()); db.data.set("settings/main", { voice: "off" });
  const { $ } = await boot(db);
  const b = $('[data-act="tidy"]');
  assert.equal(b.closest(".maptools"), null);
  assert.ok(b.closest(".tidy-row"), "unter der Karte");
});

// ---------- Nachprüfung ----------
import { createStore } from "../src/store.js";
test("Sicherung einlesen behält autoPlay (auch false), autoChosen und learnOffer", async () => {
  const db = fakeDb(); const store = createStore(db);
  await store.importAll({ app: "wandtafel-lernstudio", lessons: [], settings: { autoPlay: false, autoChosen: true, learnOffer: false } });
  const s = db.data.get("settings/main");
  assert.equal(s.autoPlay, false); assert.equal(s.autoChosen, true); assert.equal(s.learnOffer, false);
});
test("Begriff nachschlagen: ohne Treffer in der Liste aus dem Speicher wird vor dem Erzeugen doch die Datenbank gelesen", async () => {
  const db = fakeDb(); db.data.set("lessons/x", { ...sampleLesson(), id: "x", title: "Neu entstanden" });
  const store = createStore(db);
  assert.equal(await store.findByTitle("Neu entstanden", []), "x");
});
test("Befehlskarte im Karten-Editor ausblenden: sie verschwindet und bleibt weg", async () => {
  const db = fakeDb(); const l = { ...sampleLesson(), id: "l1" }; l.steps[1].commands = [{ shell: "PowerShell", code: "Get-BrokerDesktopGroup", note: "Listet alle Delivery Groups auf." }];
  db.data.set("lessons/l1", l); db.data.set("settings/main", { voice: "off", autoPlay: false });
  const { $, $$, win } = await boot(db);
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await tick(30);
  win.location.hash = "#karten"; await waitFor(() => $("#card-edit"));
  const row = $$(".card-row").find((r) => /Get-BrokerDesktopGroup/.test(r.textContent));
  row.querySelector('[data-act="card-remove"]').click();
  await waitFor(() => !$$(".card-row").some((r) => /Get-BrokerDesktopGroup/.test(r.textContent)));
  assert.deepEqual(db.data.get("extras/l1")?.hidden?.length, 1);
});
test("«Heute fällig» in den Karteikarten: ohne «Gemischte Wiederholung» wiederholt der Knopf die erste fällige Lektion", async () => {
  const db = fakeDb(); twoLessons(db); db.data.set("settings/main", { voice: "off", purpose: "learn", aidMixed: false });
  const { $ } = await boot(db, { hash: "#karten" });
  await waitFor(() => $("#due-all") && !$("#due-all").hidden);
  $('#due-all [data-act="due-all-review"]').click(); await tick(40);
  assert.equal($("#mixed-from"), null);
  assert.match($(".frame h2")?.textContent ?? "", /^Karteikarten: /);
});
test("«Heute» ohne Nummern vor den Punkten (Wunsch von Guy)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /counter\(today\)/);
});

// «Nächstes Thema»: Rückmeldung direkt beim Knopf (Rückmeldung Guy, 1.12.2026: «es entsteht keine neue Sublektion»)
test("Nächstes Thema: der Knopf meldet sich sofort bei sich selbst, ist gesperrt, solange die Lektion entsteht, und zeigt Fehler dort", async () => {
  const { $ } = await finish({ purpose: "explore" });
  const btn = $('[data-act="end-next"]');
  btn.click();
  assert.equal(btn.getAttribute("aria-disabled"), "true", "gesperrt, solange sie entsteht (aria-disabled: der Fokus bleibt, Prüfung 14)");
  assert.equal(btn.getAttribute("aria-busy"), "true");
  assert.match($("#lesson-end .end-status").textContent, /«Machine Catalogs» wird vorbereitet/);
  await waitFor(() => $('[data-act="end-next"]').getAttribute("aria-disabled") === "false");
  assert.notEqual($("#lesson-end .end-status").textContent, "", "der Fehler steht beim Knopf");
  assert.doesNotMatch($("#lesson-end .end-status").textContent, /wird vorbereitet/);
  assert.equal($("#lesson-end .end-status").getAttribute("role"), "status");
});

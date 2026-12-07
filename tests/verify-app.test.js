// Recherche für eigene Unterlagen in der App: Knopf, Dialog mit Suchbegriffen, Auftrag; Anzeige nach Variante B.
import test from "node:test";
import assert from "node:assert/strict";
import { waitFor } from "./helpers.js";

import { bootDoc, docLesson, NOW } from "./verify-helpers.js";
const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const queued = (db) => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
const key = (win, el, k) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true }));

// ---------- Knopf ----------
test("Unterlage: «Gründlich recherchieren» steht in der Kopfzeile, auch mit eigenem Bildschritt; als Website nicht", async () => {
  let { $ } = await bootDoc();
  assert.equal($('[data-act="research"]').hidden, false);
  assert.equal($('[data-act="research"]').textContent, "Gründlich recherchieren");
  const img = docLesson(); img.steps[1] = { title: "Portal", image: { assetId: "asset900", alt: "Portal", spots: [{ id: "s1", x: 5, y: 10, w: 20, h: 6, label: "Create", text: "Anlegen", next: false }] }, lines: [{ text: "Schau.", language: "de", reveal: ["s1"] }] };
  ({ $ } = await bootDoc(img)); assert.equal($('[data-act="research"]').hidden, false);
  ({ $ } = await bootDoc(docLesson({ sourceType: "website" }))); assert.equal($('[data-act="research"]').hidden, true);
});
test("Unterlage nach einer Prüfung: Knopf heisst «Aktualisieren», die bestätigten Begriffe sind vorbelegt (ohne neuen Vorschlag)", async () => {
  const { $, $$, sample } = await bootDoc(docLesson({ verifiedAt: "2026-12-01", verifyTerms: ["Host Pool"], outdated: [] }));
  assert.equal($('[data-act="research"]').textContent, "Aktualisieren");
  $('[data-act="research"]').click(); await tick(30);
  assert.deepEqual($$('#verify-dialog [data-term]').map((b) => b.getAttribute("data-term")), ["Host Pool"]);
  assert.equal(sample.calls.length, 0);
});

// ---------- Dialog ----------
test("Dialog: öffnet mit Fokus, zeigt Vorschlag, Escape schliesst und gibt den Fokus an den Knopf zurück", async () => {
  const { win, $, $$ } = await bootDoc();
  $('[data-act="research"]').click();
  await waitFor(() => $$('#verify-dialog [data-term]').length === 2);
  const dlg = $("#verify-dialog");
  assert.equal(dlg.getAttribute("role"), "dialog");
  assert.ok(dlg.contains(win.document.activeElement), "Fokus im Dialog");
  assert.match(dlg.textContent, /Unterlage mit Recherche prüfen/);
  assert.match(dlg.textContent, /Das bleibt/); assert.match(dlg.textContent, /Das kommt dazu/);
  assert.match(dlg.textContent, /Das geht ins Web: nur diese Suchbegriffe/);
  assert.match(dlg.textContent, /Claude-Kontingent/);
  assert.equal($$('#verify-dialog [data-act="term-remove"]')[0].getAttribute("aria-label"), "Begriff entfernen: Azure Virtual Desktop");
  key(win, dlg, "Escape"); await tick();
  assert.equal($("#verify-dialog"), null);
  assert.equal(win.document.activeElement, $('[data-act="research"]'));
});
test("Dialog: Begriffe entfernen und ergänzen; Adressen werden mit Grund abgewiesen", async () => {
  const { win, $, $$ } = await bootDoc();
  $('[data-act="research"]').click(); await waitFor(() => $$('#verify-dialog [data-term]').length === 2);
  $$('#verify-dialog [data-act="term-remove"]')[0].click(); await tick();
  assert.deepEqual($$('#verify-dialog [data-term]').map((b) => b.getAttribute("data-term")), ["FSLogix Profile Container"]);
  assert.ok($("#verify-dialog").contains(win.document.activeElement), "Fokus bleibt im Dialog");
  const input = $("#verify-term");
  input.value = "https://intern.firma.ch"; $('[data-act="term-add"]').click(); await tick();
  assert.match($("#verify-msg").textContent, /Adressen/);
  assert.equal($$('#verify-dialog [data-term]').length, 1);
  input.value = "MSOnline PowerShell"; key(win, input, "Enter"); await tick();
  assert.deepEqual($$('#verify-dialog [data-term]').map((b) => b.getAttribute("data-term")), ["FSLogix Profile Container", "MSOnline PowerShell"]);
  assert.equal(input.value, "");
});
test("Dialog: ohne Begriff startet nichts; scheitert der Vorschlag, ist die Liste leer", async () => {
  const { db, $, $$ } = await bootDoc(docLesson(), { answers: [] });
  $('[data-act="research"]').click(); await tick(40);
  assert.equal($$('#verify-dialog [data-term]').length, 0);
  $('[data-act="verify-start"]').click(); await tick(30);
  assert.match($("#verify-msg").textContent, /Gib mindestens einen Suchbegriff an\./);
  assert.equal(queued(db).length, 0);
});
test("Recherche starten: Auftrag verify mit genau den bestätigten Begriffen, ohne Text der Unterlage; Dialog zu, Fokus auf dem Knopf", async () => {
  const { db, win, $, $$ } = await bootDoc();
  $('[data-act="research"]').click(); await waitFor(() => $$('#verify-dialog [data-term]').length === 2);
  $$('#verify-dialog [data-act="term-remove"]')[1].click(); await tick();
  $('[data-act="verify-start"]').click(); await waitFor(() => queued(db).length === 1);
  const q = queued(db)[0];
  assert.equal(q.type, "verify"); assert.equal(q.first, true); assert.equal(q.lessonId, "l1");
  assert.deepEqual(q.terms, ["Azure Virtual Desktop"]);
  assert.deepEqual(Object.keys(q).filter((k) => !["id", "status", "createdAt"].includes(k)).sort(), ["first", "language", "lessonId", "mode", "terms", "type"]);
  await tick(30);
  assert.equal($("#verify-dialog"), null);
  assert.equal(win.document.activeElement, $('[data-act="research"]'));
  assert.notEqual($('[data-act="research"]').textContent, "Gründlich recherchieren", "wartet oder läuft");
});
test("gescheiterte Prüfung: der Grund steht in der Lektion, «Nochmals versuchen» öffnet den Dialog mit denselben Begriffen (Prüfer 3.12.2026)", async () => {
  const fail = { id: "q9", type: "verify", lessonId: "l1", terms: ["AVD"], status: "error", error: "Keine vertrauenswürdige Quelle gefunden.", createdAt: NOW.toISOString() };
  const { db, $ } = await bootDoc(docLesson(), { queue: [fail] });
  assert.equal($('[data-act="research"]').textContent, "Nochmals versuchen");
  assert.match($("#research-fail").textContent, /^Prüfung fehlgeschlagen: Keine vertrauenswürdige Quelle gefunden\./);
  $('[data-act="research"]').click(); await waitFor(() => $("#verify-dialog [data-term]"));
  assert.deepEqual([...$("#verify-dialog").querySelectorAll("[data-term]")].map((b) => b.getAttribute("data-term")), ["AVD"]);
  assert.equal(db.data.get("queue/q9").status, "error", "noch nichts gestartet");
});
test("Warteschlange auf der Wandtafel: der Auftrag heisst «Unterlage prüfen» mit dem Titel der Lektion", async () => {
  const q = { id: "q9", type: "verify", lessonId: "l1", terms: ["AVD"], status: "open", createdAt: NOW.toISOString() };
  const { win, $ } = await bootDoc(docLesson(), { queue: [q] });
  win.location.hash = "#karte"; await waitFor(() => $('[data-q="q9"]'));
  assert.match($('[data-q="q9"]').textContent, /^Unterlage prüfen: AVD-Betriebshandbuch – /);
});

// ---------- Anzeige nach Variante B ----------
const SRC = [{ title: "Hostpools", url: "https://learn.microsoft.com/avd/host-pool", kind: "vendor", check: true }];
const OUT = [{ step: 2, find: "Host Pool", now: "Hostpool", note: "Microsoft schreibt es seit 2024 zusammen.", element: "b", url: "https://learn.microsoft.com/avd/host-pool" },
  { step: 4, find: "Benutzer", now: "Benutzerkonto", note: "Anderer Begriff.", url: "https://learn.microsoft.com/avd/host-pool" }];
const checked = (o = {}) => docLesson({ verifiedAt: "2026-12-03", verifyTerms: ["Azure Virtual Desktop"], outdated: OUT, sources: SRC, ...o });
const toStep = async (win, $, n) => { win.document.querySelectorAll("#steps button")[n - 1].click(); await waitFor(() => $(".step-title").textContent === `Schritt ${n}`); await tick(); };

test("Kopf: Abzeichen mit Datum, «2 Stellen veraltet» mit Sprung zum Schritt; ohne Stelle «Keine veraltete Stelle gefunden»", async () => {
  let { $, $$ } = await bootDoc(checked());
  assert.equal($(".frame .lesson-meta .badge").textContent, "Eigene Unterlage · geprüft am 03.12.2026");
  assert.equal($("#outdated summary").textContent, "2 Stellen veraltet");
  const go = $$('#outdated [data-act="outdated-go"]');
  assert.deepEqual(go.map((b) => b.textContent), ["Schritt 2: Host Pool → Hostpool", "Schritt 4: Benutzer → Benutzerkonto"]);
  go[1].click(); await waitFor(() => $(".step-title").textContent === "Schritt 4");
  ({ $ } = await bootDoc(checked({ outdated: [OUT[0]] }))); assert.equal($("#outdated summary").textContent, "1 Stelle veraltet");
  ({ $ } = await bootDoc(checked({ outdated: [] })));
  assert.equal($("#outdated"), null); assert.equal($("#outdated-none").textContent.replace("✓", ""), "Keine veraltete Stelle gefunden");
  ({ $ } = await bootDoc(docLesson())); assert.equal($("#outdated"), null); assert.equal($("#outdated-none"), null);
  assert.equal($(".frame .lesson-meta .badge").textContent, "Eigene Unterlage");
});
test("Schrittliste: «veraltet» am betroffenen Schritt", async () => {
  const { $$ } = await bootDoc(checked());
  assert.deepEqual($$("#steps li").map((li) => !!li.querySelector(".old")), [false, true, false, true, false]);
  assert.equal($$("#steps li")[1].querySelector(".old").textContent, "veraltet");
});
test("Unter der Tafel, an der Tafel und im Text: nur beim betroffenen Schritt", async () => {
  const { win, $, $$ } = await bootDoc(checked());
  await toStep(win, $, 1);
  assert.equal($("#outdated-box"), null); assert.equal($$("svg.board .outdated-mark").length, 0); assert.equal($$(".spoken .outdated").length, 0);
  await toStep(win, $, 2);
  const box = $("#outdated-box");
  assert.match(box.textContent, /Seit deiner Unterlage geändert/); assert.match(box.textContent, /aus der Recherche vom 03\.12\.2026/);
  assert.match(box.textContent, /In der Unterlage\s*Host Pool/); assert.match(box.textContent, /Heute\s*Hostpool/);
  assert.match(box.textContent, /seit 2024 zusammen/);
  assert.equal(box.querySelector("a").getAttribute("href"), "https://learn.microsoft.com/avd/host-pool");
  assert.match(box.querySelector("a").textContent, /learn\.microsoft\.com · Hersteller/);
  const g = $('svg.board [data-el="b"]');
  assert.ok(g.classList.contains("outdated"));
  assert.equal(g.querySelector("text.outdated-note").textContent, "heute: Hostpool");
  assert.match(g.querySelector("text.outdated-note").getAttribute("data-avoid"), /^[\d.-]+ [\d.-]+ [\d.]+ 28$/, "meldet ihre Fläche, damit die Satz-Notiz ausweicht");
  assert.ok(g.querySelector("rect.outdated-frame"));
  const mark = $(".spoken span.outdated");
  assert.equal(mark.textContent, "Host Pool");
  assert.equal(mark.nextElementSibling.textContent, "veraltet"); assert.equal(mark.nextElementSibling.getAttribute("data-extra"), "");
  await toStep(win, $, 4);
  assert.equal($$("svg.board .outdated-mark").length, 0, "ohne element keine Markierung an der Tafel");
  assert.equal($(".spoken span.outdated").textContent, "Benutzer");
});
test("Hinweis ausblenden: Markierungen weg, Fokus auf dem Schritttitel, im Kopf «Wieder einblenden»; gespeichert", async () => {
  const { db, win, $, $$ } = await bootDoc(checked());
  await toStep(win, $, 2);
  $('#outdated-box [data-act="outdated-hide"]').click();
  await waitFor(() => db.data.get("lessons/l1").outdated[0].hidden === true);
  await tick(40);
  assert.equal($("#outdated-box"), null);
  assert.equal($$("svg.board .outdated-mark").length, 0); assert.equal($$(".spoken .outdated").length, 0);
  assert.equal($$("#steps li")[1].querySelector(".old"), null);
  assert.equal(win.document.activeElement, $(".step-title"));
  assert.doesNotMatch($("#lesson-msg").textContent, /geprüft/, "eigene Änderung ist keine neue Prüfung");
  assert.equal($("#outdated summary").textContent, "2 Stellen veraltet");
  const again = $('#outdated [data-act="outdated-show"]');
  assert.ok(again); assert.match(again.closest("li").textContent, /ausgeblendet/);
  again.click(); await waitFor(() => db.data.get("lessons/l1").outdated[0].hidden === undefined); await tick(40);
  assert.ok($("#outdated-box"));
  assert.ok(win.document.activeElement?.closest?.("#outdated"), "Fokus bleibt im Kopf");
});
test("Stimme und Erzählmodus: das «veraltet» im Text ist kein gesprochenes Wort", async () => {
  const { win, $, $$ } = await bootDoc(checked(), { settings: { narration: "story" } });
  await toStep(win, $, 2);
  assert.ok($(".spoken span.outdated"));
  assert.equal($$(".spoken [data-extra] .w").length, 0, "nicht in Wörter zerlegt");
  const p = $$(".spoken p")[1];
  const words = [...p.querySelectorAll(".w")].map((s) => s.textContent).join(" ");
  assert.equal(words, "Er landet im Host Pool", "Wörter stimmen mit dem Satz überein");
});
test("Stelle über einen anklickbaren Begriff hinweg: keine Textmarkierung, Kasten und Tafel bleiben", async () => {
  const l = checked({ outdated: [{ ...OUT[0], find: "im Host Pool" }] }); l.terms = [{ term: "Host Pool", hint: "Gruppe" }];
  const { win, $ } = await bootDoc(l);
  await toStep(win, $, 2);
  assert.equal($(".spoken .outdated"), null);
  assert.ok($(".spoken button.term"));
  assert.ok($("#outdated-box")); assert.ok($('svg.board [data-el="b"].outdated'));
});
test("Spickzettel: «Seit der Unterlage geändert» am Schluss, ohne ausgeblendete", async () => {
  const { sheetData, sheetHtml } = await import("../src/sheet.js");
  const l = checked({ outdated: [OUT[0], { ...OUT[1], hidden: true }] });
  assert.deepEqual(sheetData(l).outdated, [{ step: "2", find: "Host Pool", now: "Hostpool", note: "Microsoft schreibt es seit 2024 zusammen." }]);
  const html = sheetHtml(l);
  assert.match(html, /<h2>Seit der Unterlage geändert<\/h2>.*Host Pool.*Hostpool/s);
  const { $ } = await bootDoc(l);
  $('[data-act="sheet"]').click(); await tick();
  assert.match($("#sheet .sheet-outdated").textContent, /Seit der Unterlage geändert.*Host Pool/s);
});
test("Wandtafel: geprüfte Unterlage mit gelbem Rahmen und «2 veraltet» am Blatt-Symbol", async () => {
  const { win, $ } = await bootDoc(checked());
  win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="l1"]'));
  const g = $('svg.map [data-id="l1"]');
  assert.ok(g.classList.contains("researched"));
  assert.equal(g.querySelector(".old-mark text").textContent, "2 veraltet");
  assert.match(g.getAttribute("aria-label"), /eigene Unterlage – geprüft, 2 veraltet/);
});
test("Ruhige Darstellung: an den Markierungen ist keine Animation und kein Übergang", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const rules = css.split("}").filter((r) => /outdated|\.old\b|old-mark/.test(r));
  assert.ok(rules.length > 0);
  for (const r of rules) assert.doesNotMatch(r, /animation|transition/, r);
});
test("«veraltet» auf dem aktiven Schritt: Farbe des Knopfs statt Akzent (Kontrast im echten Chrome 1.2:1)", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.steps button\[aria-current="step"\] \.old\s*\{[^}]*color:\s*inherit;[^}]*border-color:\s*currentColor/);
});
test("Wandtafel: «2 veraltet» unter dem Punkt (berührt Titel und Balken nicht); Legende und Liste zählen die geprüfte Unterlage als recherchiert", async () => {
  const { MAP } = await import("../src/map.js");
  const { win, $ } = await bootDoc(checked());
  win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="l1"]'));
  const g = $('svg.map [data-id="l1"]');
  const tx = g.querySelector(".old-mark text");
  const y = Number(tx.getAttribute("y")) + Number((g.querySelector(".old-mark").getAttribute("transform") || "").match(/translate\([\d.]+ ([\d.]+)\)/)?.[1] ?? 0);
  assert.match(tx.getAttribute("style") ?? "", /font-size:\s*11px/, "fest 11px: die Design-Regel für Kartentitel (15px) würde die Plakette sprengen");
  assert.ok(y - 9 >= MAP.nodeH, `Oberkante ${y - 9} liegt unter dem Punkt (${MAP.nodeH})`);
  assert.equal($("#map-legend .researched").textContent, "Recherchiert (1)");
  assert.equal($("#map-legend .quick").textContent, "Schnellversion (0)");
});

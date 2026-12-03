// Recherche für eigene Unterlagen: Befunde des unabhängigen Prüfers (3.12.2026), je mit einem Test, der den Fehler zuerst zeigte.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createStore } from "../src/store.js";
import { cleanOutdated, termProblem, cleanTerms } from "../src/verify.js";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { bootDoc, docLesson, NOW } from "./verify-helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const URL1 = "https://learn.microsoft.com/avd/host-pool";
const SRC = [{ title: "Hostpools", url: URL1, kind: "vendor", check: true }];
const OUT = [{ step: 2, find: "Host Pool", now: "Hostpool", note: "Neu.", element: "b", url: URL1 },
  { step: 4, find: "Benutzer", now: "Benutzerkonto", note: "Anders.", url: URL1 }];
const checked = (o = {}) => docLesson({ verifiedAt: "2026-12-03", verifyTerms: ["AVD"], outdated: OUT, sources: SRC, ...o });

test("1: nach «Als Abzweigung anhängen» wandern die veralteten Stellen mit ihrem Schritt", async () => {
  const answer = JSON.stringify({ steps: [{ title: "Antwort", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "Neu" }] }, lines: [{ text: "Darum.", reveal: ["n1"] }] }] });
  const db = fakeDb(); db.data.set("lessons/l1", checked({ outdated: [OUT[0]] }));
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([answer], { board: true }) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#ask-input"));
  $$("#steps button")[0].click(); await tick(30);
  $("#ask-input").value = "Warum?"; $('[data-act="ask-send"]').click();
  await waitFor(() => $("#draft-bar"));
  await waitFor(() => $$("#steps li").length === 6);
  assert.deepEqual($$("#steps li").map((li) => !!li.querySelector(".old")), [false, false, true, false, false, false], "A (Nachprüfung): auch während des offenen Entwurfs am richtigen Schritt");
  $('[data-act="branch-keep"]').click();
  await waitFor(() => db.data.get("lessons/l1").steps.length === 6);
  await waitFor(() => db.data.get("lessons/l1").outdated[0].step === 3);
  await waitFor(() => $$("#steps li").length === 6);
  assert.deepEqual($$("#steps li").map((li) => !!li.querySelector(".old")), [false, false, true, false, false, false]);
});

test("2: saveEdit behält ein inzwischen übernommenes Prüfergebnis", async () => {
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  const base = { ...sampleLesson(), id: "l1", sourceType: "document" };
  db.data.set("lessons/l1", { ...base, outdated: [OUT[0]], verifiedAt: "2026-12-03", verifyTerms: ["AVD"], checkedAt: "2026-12-03" });
  await s.saveEdit({ ...base, outdated: [], verifiedAt: "", verifyTerms: [] });
  const l = db.data.get("lessons/l1");
  assert.equal(l.outdated.length, 1); assert.equal(l.verifiedAt, "2026-12-03"); assert.deepEqual(l.verifyTerms, ["AVD"]);
});

test("3: eine Stelle, deren Wortlaut nicht im Schritt steht, wird verworfen", () => {
  const L = sampleLesson(), src = [{ url: URL1, kind: "vendor", title: "t" }];
  assert.deepEqual(cleanOutdated([{ step: 1, find: "Satz, der nirgends steht", now: "a", note: "b", url: URL1 }], L, src), []);
  assert.deepEqual(cleanOutdated([{ step: 1, find: "", now: "a", note: "b", url: URL1 }], L, src), [], "ohne Wortlaut kein Zitat");
  assert.equal(cleanOutdated([{ step: 2, find: "Host Pool", now: "a", note: "b", url: URL1 }], L, src).length, 1);
});

test("4: «Wieder einblenden» lässt die Liste im Kopf offen (sonst fällt der Fokus im Browser auf body)", async () => {
  const { db, $ } = await bootDoc(checked({ outdated: [{ ...OUT[0], hidden: true }, OUT[1]] }));
  $("#outdated").open = true;
  $('#outdated [data-act="outdated-show"]').click();
  await waitFor(() => db.data.get("lessons/l1").outdated[0].hidden === undefined); await tick(30);
  assert.equal($("#outdated").open, true);
});

test("5: Begriffsprüfung: Rechnernamen, Domänen, Pfade, Telefonnummern, Vollbreite und unsichtbare Zeichen", () => {
  for (const t of ["srv-ctx01.firma.local", "intranet.firma.ch", "firma.ch/intern", "\\\\fs01\\profiles$", "+41 44 123 45 67", "(044) 123 45 67",
    "guy＠firma.ch", "１０.０.０.１", "10.0.0.​1", "192.168.1.​10 Server"]) assert.ok(termProblem(t), `durchgelassen: ${JSON.stringify(t)}`);
  for (const t of ["Azure Virtual Desktop", "Node.js", "ASP.NET Core", "FSLogix Profile Container", "Windows Server 2025", "Citrix DaaS"]) assert.equal(termProblem(t), "", t);
  assert.deepEqual(cleanTerms(["Host​ Pool", "A‮z", "ＡＶＤ"]), ["Host Pool", "Az", "AVD"]);
});

test("6: Task-Text: verify recherchiert Probleme und Praxis nur mit den Begriffen aus terms", () => {
  const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  const v = md.split("\n").find((l) => l.includes('- "verify":'));
  assert.doesNotMatch(v, /Recherchiere ausserdem wie bei "check"/);
  assert.match(v, /mit denselben Suchbegriffen aus "terms"/);
  assert.match(v, /status "error" und error "Keine Suchbegriffe\."/);
});

test("7: Abgleich: eine Neuprüfung am selben Tag mit anderen Stellen meldet sich, auch wenn die Ansicht warten muss", async () => {
  const { db, $ } = await bootDoc(checked());
  $("#ask-input").value = "Halb getippt";
  await db.doc("lessons/l1").set({ ...db.data.get("lessons/l1"), outdated: [OUT[1]] }); await tick(60);
  assert.match($("#lesson-msg").textContent, /Die Unterlage wurde mit der Recherche geprüft\. Du siehst sie, sobald du die Lektion neu öffnest\./);
});

test("8: Wandtafel zählt nur eingeblendete Stellen; sind alle ausgeblendet, steht nichts", async () => {
  let { win, $ } = await bootDoc(checked({ outdated: [{ ...OUT[0], hidden: true }, OUT[1]] }));
  win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="l1"]'));
  assert.equal($('svg.map [data-id="l1"] .old-mark text').textContent, "1 veraltet");
  assert.match($('svg.map [data-id="l1"]').getAttribute("aria-label"), /geprüft, 1 veraltet/);
  ({ win, $ } = await bootDoc(checked({ outdated: OUT.map((x) => ({ ...x, hidden: true })) })));
  win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="l1"]'));
  assert.equal($('svg.map [data-id="l1"] .old-mark'), null);
});

test("9: nach einem gescheiterten verify-Auftrag öffnet der Knopf den Dialog mit den Begriffen; Start ersetzt den gescheiterten Auftrag", async () => {
  const bad = { id: "qbad", type: "verify", lessonId: "l1", terms: ["Citrix DaaS"], status: "error", error: "Keine Suchbegriffe.", createdAt: "2026-12-03T10:00:00Z" };
  const { db, $ } = await bootDoc(docLesson(), { queue: [bad] });
  $('[data-act="research"]').click(); await waitFor(() => $("#verify-dialog"));
  assert.deepEqual([...$("#verify-dialog").querySelectorAll("[data-term]")].map((b) => b.getAttribute("data-term")), ["Citrix DaaS"]);
  $('[data-act="verify-start"]').click();
  await waitFor(() => !db.data.has("queue/qbad"));
  const mine = [...db.data.entries()].filter(([k, v]) => k.startsWith("queue/") && v.type === "verify");
  assert.equal(mine.length, 1); assert.deepEqual(mine[0][1].terms, ["Citrix DaaS"]);
});

test("10: ein offener Dialog wird vom Abgleich nicht weggeräumt, auch wenn der Fokus nicht im Eingabefeld steht", async () => {
  const { db, $ } = await bootDoc(docLesson());
  $('[data-act="research"]').click(); await waitFor(() => $("#verify-dialog [data-term]"));
  $("#verify-title").focus();
  await db.doc("lessons/l1").set({ ...db.data.get("lessons/l1"), verifiedAt: "2026-12-03", verifyTerms: ["AVD"], outdated: [], sources: SRC }); await tick(80);
  assert.ok($("#verify-dialog"), "Dialog bleibt");
  assert.match($("#lesson-msg").textContent, /Du siehst sie, sobald du die Lektion neu öffnest/);
});

async function withDraft(lesson) {
  const answer = JSON.stringify({ steps: [{ title: "Antwort", scene: { elements: [{ type: "box", id: "n1", col: 2, row: 2, label: "Neu" }] }, lines: [{ text: "Darum.", reveal: ["n1"] }] }] });
  const db = fakeDb(); db.data.set("lessons/l1", lesson);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([answer], { board: true }) })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await tick();
  const $ = (q) => win.document.querySelector(q), $$ = (q) => [...win.document.querySelectorAll(q)];
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $("#ask-input"));
  $$("#steps button")[0].click(); await tick(30);
  $("#ask-input").value = "Warum?"; $('[data-act="ask-send"]').click();
  await waitFor(() => $("#draft-bar")); await waitFor(() => $$("#steps li").length === 6);
  return { db, win, $, $$ };
}
test("P108 (Prüfer): Ergebnis kommt während eines offenen Entwurfs; nach «Verwerfen» bleibt es sichtbar, der Knopf heisst «Aktualisieren»", async () => {
  const { db, $, $$ } = await withDraft(docLesson());
  await db.doc("lessons/l1").update({ verifiedAt: "2026-12-03", verifyTerms: ["AVD"], checkedAt: "2026-12-03", sources: SRC, outdated: [OUT[0]] });
  await tick(60);
  $('[data-act="branch-drop"]').click(); await waitFor(() => !$("#draft-bar")); await tick(80);
  assert.deepEqual($$("#steps li").map((li) => !!li.querySelector(".old")), [false, true, false, false, false]);
  assert.equal($('[data-act="research"]').textContent, "Aktualisieren");
});
test("N1 (Nachprüfung): im Entwurf ausgeblendet, dann «Verwerfen»: der Hinweis bleibt ausgeblendet", async () => {
  const { db, win, $, $$ } = await withDraft(checked({ outdated: [OUT[0]] }));
  win.document.querySelectorAll("#steps button")[2].click(); await waitFor(() => $("#outdated-box"));
  $('#outdated-box [data-act="outdated-hide"]').click();
  await waitFor(() => db.data.get("lessons/l1").outdated[0].hidden === true);
  $('[data-act="branch-drop"]').click(); await waitFor(() => !$("#draft-bar")); await tick(80);
  assert.deepEqual($$("#steps li").map((li) => !!li.querySelector(".old")), [false, false, false, false, false]);
  assert.match($("#outdated").textContent, /ausgeblendet/);
});
test("N2 (Nachprüfung): «Schritt N:» im Kopf nennt die Nummer im Inhalt, nicht die Stelle in der Liste", async () => {
  const l = checked({ outdated: [{ ...OUT[0], step: 3 }] });
  l.steps.splice(1, 0, { ...l.steps[0], title: "Abzweigung", branch: { question: "Warum?" }, lines: [{ text: "Nebenbei.", language: "de", reveal: ["a"] }] });
  l.steps[2].lines[1].text = "Er landet im Host Pool.";
  const { $ } = await bootDoc(l);
  assert.match($('#outdated [data-act="outdated-go"]').textContent, /^Schritt 2: Host Pool/);
});
test("N3 (Nachprüfung): .NET-Namensräume bleiben erlaubt, weitere verschleierte Domänen nicht", () => {
  for (const t of ["System.IO", "System.Net", "Socket.IO"]) assert.equal(termProblem(t), "", t);
  for (const t of ["firma.gmbh", "firma。ch", "firma[.]ch"]) assert.ok(termProblem(t), `durchgelassen: ${t}`);
});
test("B–E (Nachprüfung): Grossschreibung, weitere Endungen, Satzzeichen, Pfade mit Schrägstrich, Versionsnummern, unsichtbare Zeichen, ™", () => {
  for (const t of ["SRV-CTX01.firma.local", "Firma.ch", "FIRMA.CH", "intranet.Firma.ch", "firma.swiss", "firma.ch.", "firma.ch;", "//fs01/share", "/home/guy",
    "Host Pool", "AVD firmaㅤ.ch"]) assert.ok(termProblem(t), `durchgelassen: ${JSON.stringify(t)}`);
  for (const t of ["PowerShell 7.4.1", "Citrix Workspace 2.9.1", "VDA 7.15.8000", "FSLogix 2.9.8884", "ASP.NET Core", "VB.NET", ".NET 8", "Node.js", "Microsoft.Graph.Authentication",
    "Az.Accounts", "System.Net.Http", "TCP/IP", "CI/CD", "TLS 1.3", "802.1X", "Windows 11 24H2"]) assert.equal(termProblem(t), "", t);
  assert.deepEqual(cleanTerms(["Windows™ 11", "AVD\u{E0066}\u{E0069}\u{E0072}\u{E006D}\u{E0061}", "Citrix®"]), ["Windows 11", "AVD", "Citrix"], "unsichtbare Tag-Zeichen gehen nicht mit");
});

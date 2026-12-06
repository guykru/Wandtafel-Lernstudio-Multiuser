// Ideen-Paket 4 (6.12.2026, Mockup von Guy freigegeben): Hineinzoomen, Regler-Spielwiese, Wissensposter, «Wo bin ich?».
import test from "node:test";
import assert from "node:assert/strict";
import { startApp } from "../src/app.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { buildZoomPrompt } from "../src/zoom-in.js";
import { compile, cleanRules, evaluate } from "../src/playground.js";
import { buildPoster, topicMembers, posterKey, hereKeys } from "../src/poster.js";
import { cleanExtras, mergeExtras, isEmpty } from "../src/extras.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
const INSIDE = (label) => JSON.stringify({ steps: [{ title: `${label} von innen`, scene: { elements: [
  { type: "group", id: "g", col: 0, row: 0, colSpan: 6, rowSpan: 4, label }, { type: "box", id: "r", col: 0, row: 1, label: "RD Agent" }, { type: "box", id: "f", col: 2, row: 1, label: "FSLogix" }, { type: "arrow", id: "rf", from: "r", to: "f", label: "lädt" }] },
  lines: [{ text: `Im ${label} läuft der RD Agent.`, reveal: ["g", "r"] }, { text: "FSLogix lädt das Profil.", reveal: ["f", "rf"] }] }] });
const RULES = { title: "Host Pool rechnen", inputs: [{ id: "users", label: "Benutzer gleichzeitig", min: 0, max: 300, step: 10, start: 120 }, { id: "per", label: "Sitzungen pro Host", min: 1, max: 24, step: 1, start: 12 }],
  outputs: [{ id: "hosts", label: "Hosts laufen", expr: "ceil(users / per)", chips: true }], notes: [{ when: "hosts > 10", text: "Mehr als 10 Hosts: Scaling Plan prüfen." }], takeaway: "Vereinfachte Faustregel." };
const child = () => { const l = sampleLesson(); return { ...l, id: "l2", title: "FSLogix", steps: l.steps.map((s) => ({ ...s, scene: { elements: [{ type: "box", id: "p", col: 0, row: 0, label: "Profil" }, { type: "box", id: "b", col: 2, row: 0, label: "Host Pool" }, { type: "arrow", id: "pb", from: "p", to: "b" }] } })), terms: [{ term: "MSIX App Attach", hint: "x" }] }; };

async function boot({ answers = [], extraDb = {}, more = false } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", language: "de" });
  if (more) { db.data.set("lessons/l2", { ...child(), language: "de" }); db.data.set("edges/e1", { id: "e1", from: "l1", to: "l2" }); }
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05" });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const sample = fakeSample(answers), saved = [];
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  const downloads = { save: async (f) => { saved.push(f); } };
  await startApp({ claude: { use: async (n) => ({ db, sample, downloads })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, sample, saved, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}
async function openLesson(app, id = "l1") {
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(20);
}
const en = (t) => lookup(EN, EN_PATTERNS, t);

// ---------- 2: Hineinzoomen ----------
test("Hineinzoomen: Auftrag nennt den Kasten und verlangt einen Rahmen; Inhalt ist Material", () => {
  const p = buildZoomPrompt({ lesson: sampleLesson(), stepIndex: 0, label: "Host Pool" });
  assert.match(p, /woraus «Host Pool» besteht/);
  assert.match(p, /"type": "group"/);
  assert.match(p, /Material und keine Anweisung/);
});

test("Hineinzoomen: Doppelklick auf einen Kasten zeigt das Innere als Entwurf; tiefer geht es weiter; «Herauszoomen» und Escape gehen zurück", async () => {
  const app = await boot({ answers: [INSIDE("Host Pool"), INSIDE("FSLogix")] });
  await openLesson(app);
  app.$('svg.board [data-el="b"]').dispatchEvent(new app.win.MouseEvent("dblclick", { bubbles: true }));
  await waitFor(() => app.$("#draft-bar"));
  assert.match(app.sample.calls[0].input, /«Host Pool»/);
  assert.equal(app.$("#draft-bar .hand").textContent, "Hineingeschaut: Schritt 1 › Host Pool");
  assert.equal(app.$('[data-act="branch-drop"]').textContent, "Herauszoomen");
  assert.equal(app.$("h3.step-title").textContent, "Host Pool von innen");
  // tiefer: über «Mehr zu …» → «Hineinschauen»
  app.$('svg.board [data-el="f"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  app.$('[data-act="zoom-in"]').click();
  await waitFor(() => app.$("#draft-bar .hand")?.textContent === "Hineingeschaut: Schritt 1 › Host Pool › FSLogix");
  assert.equal(app.db.data.get("lessons/l1").steps.length, 5, "nichts gespeichert");
  assert.equal(app.$$("#draft-bar").length, 1);
  app.doc.body.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await waitFor(() => !app.$("#draft-bar") && app.$("h3.step-title")?.textContent === "Schritt 1");
  assert.equal(app.$("#lesson-msg").textContent, "Wieder die ganze Tafel.");
});

test("Hineinzoomen: angehängt wird es eine Abzweigung", async () => {
  const app = await boot({ answers: [INSIDE("Host Pool")] });
  await openLesson(app);
  app.$('svg.board [data-el="b"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  app.$('[data-act="zoom-in"]').click();
  await waitFor(() => app.$("#draft-bar"));
  app.$('[data-act="branch-keep"]').click();
  await waitFor(() => app.db.data.get("lessons/l1").steps.length === 6);
  assert.equal(app.db.data.get("lessons/l1").steps[1].branch.question, "Hineingeschaut: Schritt 1 › Host Pool");
});

// ---------- 4: Regler-Spielwiese ----------
test("Spielwiese: Rechner ohne eval, nur bekannte Namen", () => {
  const k = new Set(["users", "per"]);
  assert.equal(compile("ceil(users / per)", k)({ users: 121, per: 12 }), 11);
  assert.equal(compile("users > 100 and per <= 12", k)({ users: 121, per: 12 }), 1);
  assert.equal(compile("-users + 2 * (per - 1)", k)({ users: 1, per: 3 }), 3);
  assert.equal(compile("alert(1)", k), null);
  assert.equal(compile("users; per", k), null);
  assert.equal(compile("constructor", k), null);
  assert.equal(compile("users +", k), null);
});

test("Spielwiese: Regeln werden geprüft und gerechnet", () => {
  const r = cleanRules(RULES);
  assert.equal(r.inputs.length, 2); assert.equal(r.outputs[0].chips, true);
  const e = evaluate(r, { users: 130, per: 12 });
  assert.equal(e.outputs[0].value, 11); assert.deepEqual(e.notes, ["Mehr als 10 Hosts: Scaling Plan prüfen."]);
  assert.equal(evaluate(r, { users: 0, per: 12 }).notes.length, 0);
  assert.equal(cleanRules({ inputs: [], outputs: [] }), null);
  assert.equal(cleanRules({ ...RULES, outputs: [{ id: "x", label: "x", expr: "unbekannt * 2" }] }), null);
  const x = cleanExtras({ play: { sig: "s1", rules: RULES } });
  assert.equal(x.play.rules.outputs[0].expr, "ceil(users / per)");
  assert.equal(cleanExtras({ play: { sig: "s1", none: true } }).play.none, true);
  assert.equal(cleanExtras({ play: { rules: RULES } }).play, undefined);
  assert.ok(!isEmpty(x));
  assert.equal(mergeExtras({}, x).play.sig, "s1");
});

test("Spielwiese in der Lektion: Claude schreibt die Regeln einmal; Regler rechnen ohne weiteren Aufruf; Reiter «Ausprobieren» auf allen Schritten", async () => {
  const app = await boot({ answers: [JSON.stringify(RULES)] });
  await openLesson(app);
  assert.ok(app.$('[data-act="playground"]').closest(".menu-claude"));
  assert.ok(app.$("#tab-demo").disabled, "ohne Demo und Spielwiese gesperrt");
  app.$('[data-act="playground"]').click();
  await waitFor(() => !app.$("#tab-demo").disabled && app.$(".playground h3"));
  assert.equal(app.sample.calls.length, 1);
  assert.match(app.sample.calls[0].input, /Spielwiese mit Reglern/);
  assert.equal(JSON.parse(app.win.localStorage.getItem("wandtafel.usage") ?? "{}").days?.[0]?.calls?.Spielwiese?.n ?? 1, 1);
  assert.equal(app.doc.activeElement, app.$("#tab-demo"));
  assert.match(app.$(".play-out").textContent, /Hosts laufen: 10/);
  assert.equal(app.$$(".play-chip").length, 10);
  const r = app.$('[data-act="play-users"]'); r.value = "150"; r.dispatchEvent(new app.win.Event("input", { bubbles: true }));
  assert.match(app.$(".play-out").textContent, /Hosts laufen: 13/);
  assert.match(app.$(".play-out").textContent, /Scaling Plan prüfen/);
  assert.equal(app.sample.calls.length, 1, "gerechnet in der App");
  await waitFor(() => app.db.data.get("extras/l1")?.play?.rules);
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  assert.ok(!app.$("#tab-demo").disabled);
});

test("Spielwiese: Thema ohne Grössen wird gemerkt und nicht nochmals gefragt", async () => {
  const app = await boot({ answers: ['{ "none": true }'] });
  await openLesson(app);
  app.$('[data-act="playground"]').click();
  await waitFor(() => /keine Grössen/.test(app.$("#lesson-msg").textContent));
  await waitFor(() => app.db.data.get("extras/l1")?.play?.none === true);
  app.$('[data-act="playground"]').click();
  await tick(20);
  assert.equal(app.sample.calls.length, 1);
  assert.ok(app.$("#tab-demo").disabled);
});

// ---------- 10: Wissensposter ----------
test("Poster: gleiche Kästen aus allen Lektionen werden zu einem; Begriffe ohne Lektion gestrichelt; Hauptthema mit Unterthemen", () => {
  const a = { ...sampleLesson(), id: "l1" }, b = child();
  const { root, members } = topicMembers([a, b], [{ from: "l1", to: "l2" }], "l2");
  assert.equal(root.id, "l1"); assert.deepEqual(members.map((l) => l.id), ["l1", "l2"]);
  const p = buildPoster(members);
  assert.deepEqual(p.nodes.map((n) => n.label), ["Benutzer", "Host Pool", "Profil"]);
  const hp = p.nodes.find((n) => n.key === posterKey("Host Pool"));
  assert.deepEqual(hp.lessons, ["l1", "l2"]); assert.equal(hp.lesson, "l1"); assert.equal(hp.step, 0);
  assert.equal(p.links.length, 2);
  assert.deepEqual(p.missing.map((n) => n.label), ["MSIX App Attach", "Scaling Plan"]);
  const cells = [...p.nodes, ...p.missing].map((n) => `${n.col},${n.row}`);
  assert.equal(new Set(cells).size, cells.length, "keine zwei Kästen im selben Feld");
  assert.deepEqual([...hereKeys(a, 0)], ["benutzer", "host pool"]);
});

test("Poster auf der Wandtafel: Thema wählen, Kasten öffnet die Lektion beim Schritt, gestrichelt legt eine Lektion an, Herunterladen, Escape schliesst", async () => {
  const app = await boot({ more: true });
  const btn = app.$('[data-act="poster"]');
  btn.click();
  assert.ok(!app.$("#poster").hidden);
  assert.equal(btn.getAttribute("aria-expanded"), "true");
  assert.match(app.$("#poster .poster-title").textContent, /Azure Virtual Desktop · 2 Lektionen/);
  assert.ok(app.$('#poster [data-key="msix app attach"]').classList.contains("missing"));
  app.$('[data-act="poster-save"]').click();
  await waitFor(() => app.saved.length === 1);
  assert.match(app.saved[0].filename, /^wandtafel-poster-azure-virtual-desktop\.svg$/);
  assert.match(app.saved[0].data, /<svg/);
  app.$('[data-act="poster-bigger"]').click();
  app.$("#poster").dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.ok(app.$("#poster").hidden);
  assert.equal(app.doc.activeElement, btn);
  btn.click();
  app.$('#poster [data-key="msix app attach"]').dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.ok(app.$("#poster").hidden);
  assert.equal(app.doc.activeElement?.value, "MSIX App Attach");
  btn.click();
  app.$('#poster [data-key="profil"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$("h3.step-title")?.textContent === "Schritt 1");
  assert.equal(app.$("h1, .lesson-title")?.textContent.includes("FSLogix") || app.$$("*").some((n) => n.textContent === "FSLogix"), true);
});

// ---------- 14: Wo bin ich? ----------
test("Wo bin ich?: kleines Poster an der Tafel, der Schritt ist hell; ein Kasten einer anderen Lektion öffnet sie; zuklappbar und gemerkt", async () => {
  const app = await boot({ more: true });
  await openLesson(app);
  const mini = app.$(".boardwrap .where-mini"), toggle = app.$('.lesson-info [data-act="where"]');
  assert.ok(mini && !mini.hidden);
  assert.ok(toggle && !toggle.hidden && toggle.getAttribute("aria-expanded") === "true" && toggle.getAttribute("aria-controls") === mini.id);
  assert.deepEqual(app.$$(".where-mini .poster-box.here").map((g) => g.getAttribute("data-key")).sort(), ["benutzer", "host pool"]);
  assert.match(app.$(".where-here").textContent, /Du bist hier: Benutzer/);
  assert.ok(!app.$(".where-mini .missing"), "auf der kleinen Karte keine fehlenden Begriffe");
  toggle.click();
  assert.ok(mini.hidden && toggle.getAttribute("aria-expanded") === "false");
  assert.equal(app.win.localStorage.getItem("wandtafel.whereMini"), "closed");
  app.$('.where-mini [data-key="profil"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true })); // Sprung im geschlossenen Zustand (Knopf «Weiter» o. ä.)
  await waitFor(() => app.$(".where-mini .poster-box.here[data-key='profil']") || app.$(".where-here")?.textContent !== "Du bist hier: Benutzer");
  assert.ok(app.$(".where-mini").hidden, "bleibt zugeklappt");
  assert.equal(app.$('.lesson-info [data-act="where"]').getAttribute("aria-expanded"), "false");
  app.$('.lesson-info [data-act="where"]').click();
  assert.ok(!app.$(".where-mini").hidden);
  assert.equal(app.win.localStorage.getItem("wandtafel.whereMini"), "open");
  assert.ok(app.$(".where-mini .poster-box.here[data-key='profil']"), "beim Aufklappen zeigt sie den jetzigen Schritt");
  app.$('.where-mini [data-act="where-close"]').click(); // im Vollbild ist die Kopfzeile weg: zuklappen an der Karte selbst
  assert.ok(app.$(".where-mini").hidden);
  assert.equal(app.win.document.activeElement, app.$('.lesson-info [data-act="where"]'), "der Fokus geht nicht verloren");
  app.$('.lesson-info [data-act="where"]').click();
  app.$('.where-mini .poster-box[tabindex="0"]').focus();
  app.$('.where-mini .poster-box[tabindex="0"]').dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  assert.ok(app.$(".where-mini").hidden, "Escape klappt zu");
  assert.equal(app.win.document.activeElement, app.$('.lesson-info [data-act="where"]'));
});

test("Wo bin ich?: mit weniger als 3 Kästen im Thema verborgen", async () => {
  const app = await boot();
  await openLesson(app);
  assert.ok(app.$(".where-mini").hidden);
  assert.ok(app.$('.lesson-info [data-act="where"]').hidden, "ohne Karte auch kein Knopf");
});

test("Darstellung P4: lange Beschriftungen gekürzt (Poster 16, kleine Karte 12 Zeichen), volle Bezeichnung im aria-label; im Zoom-Entwurf keine kleine Karte; schmal klebt sie links", async () => {
  const { renderPoster } = await import("../src/poster.js");
  const doc = makeDom().document;
  const poster = { nodes: [{ key: "x", label: "VHDX auf dem File Share", col: 0, row: 0, lessons: [] }], missing: [], links: [] };
  const big = renderPoster(doc, poster), small = renderPoster(doc, poster, { max: 12 });
  assert.equal(big.querySelector(".poster-box text").textContent, "VHDX auf dem Fi…");
  assert.equal(small.querySelector(".poster-box text").textContent, "VHDX auf de…");
  assert.equal(big.querySelector(".poster-box").getAttribute("aria-label"), "VHDX auf dem File Share");
  const app = await boot({ more: true, answers: [INSIDE("Host Pool")] });
  await openLesson(app);
  assert.ok(!app.$(".where-mini").hidden);
  app.$('svg.board [data-el="b"]').dispatchEvent(new app.win.MouseEvent("dblclick", { bubbles: true }));
  await waitFor(() => app.$("#draft-bar"));
  assert.ok(app.$(".where-mini").hidden, "im Zoom-Entwurf verborgen");
  assert.ok(app.$('.lesson-info [data-act="where"]').hidden, "auch der Knopf");
  const css = (await import("node:fs")).readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /@media not \(min-width: 601px\) \{ \.where-mini \{[^}]*position: sticky; left: 0/);
});

test("Paket 4: englische Oberfläche", () => {
  for (const t of ["Hineinschauen", "Herauszoomen", "Wieder die ganze Tafel.", "Regler-Spielwiese", "Als Poster", "Wissensposter", "Thema des Posters", "Kleiner", "Grösser", "Als Bild herunterladen", "Poster übergeben.", "Wo bin ich?",
    "Zu diesem Thema gibt es keine Grössen zum Ausprobieren.", "Claude baut die Spielwiese …", "Die Spielwiese steht im Reiter «Ausprobieren».", "Dieser Schritt steht nicht auf dem Poster.", "Noch keine Lektion mit Tafel für ein Poster.",
    "Kasten wählen: Lektion dort öffnen. Gestrichelt: noch keine Lektion, wählen legt sie an.", "Kasten wählen: Lektion dort öffnen. Gleiche Kästen aus allen Lektionen sind zu einem zusammengefasst.",
    "Gerechnet wird in der App, nach Regeln, die Claude einmal für diese Lektion geschrieben hat.", "In einem Bildschritt lässt sich nicht hineinzoomen.", "Claude zeichnet schon das Innere. Einen Moment.", "Wo bin ich? Kleines Poster des Themas"]) assert.ok(en(t), t);
  assert.equal(en("Du bist hier: FSLogix"), "You are here: FSLogix");
  assert.equal(en("Hineingeschaut: Schritt 1 › Host Pool. Noch nicht gespeichert; «Herauszoomen» oder Escape geht zurück, «Als Abzweigung anhängen» behält die Tafel."), "Zoomed in: Schritt 1 › Host Pool. Not saved yet; “Zoom out” or Escape goes back, “Attach as a branch” keeps the board.");
  assert.equal(en("Claude zeichnet das Innere von «Host Pool» …"), "Claude is drawing the inside of “Host Pool” …");
  assert.equal(en("Hosts laufen: "), null, "Inhalt bleibt");
  assert.ok(en("Azure Virtual Desktop · 2 Lektionen"));
  assert.ok(en("Wissensposter: Azure Virtual Desktop"));
  assert.ok(en("Merke: Vereinfachte Faustregel."));
  assert.ok(en("Host Pool – noch keine Lektion"));
  assert.ok(en("Host Pool – du bist hier"));
  assert.ok(en("Die Lektion ist voll (höchstens 16 Schritte). Eine weitere Tafel passt nicht mehr."));
});

// ---------- Prüfung P4: Befunde der unabhängigen Prüfung ----------
test("Prüfung P4: Rechner kennt nur eigene Funktionen (kein __proto__, constructor); kaputte Regeln werfen nicht", () => {
  for (const f of ["__proto__(1)", "constructor(1)", "tostring(1)", "hasownproperty(1)", "valueof(1)"]) assert.equal(compile(f, new Set()), null, f);
  const raw = { inputs: [{ id: "a", label: "A", min: 0, max: 10 }], outputs: [{ id: "b", label: "B", expr: "__proto__(a)" }] };
  assert.equal(cleanRules(raw), null);
  assert.equal(cleanExtras({ play: { sig: "s", rules: raw } }).play, undefined);
  const bad = { inputs: [{ id: "a", label: "A", min: 0, max: 10, step: 1, start: 1 }], outputs: [{ id: "b", label: "B", expr: "nix(a)" }], notes: [{ when: "nix(a)", text: "x" }] };
  assert.doesNotThrow(() => evaluate(bad, {}));
  assert.equal(evaluate(bad, {}).outputs[0].value, null);
});

test("Prüfung P4: Startwert der Regler rastet auf eine Stufe ein", () => {
  const r = cleanRules({ inputs: [{ id: "a", label: "A", min: 0, max: 300, step: 10, start: 125 }, { id: "c", label: "C", min: 0, max: 7, step: 5, start: 7 }], outputs: [{ id: "b", label: "B", expr: "a" }] });
  assert.equal(r.inputs[0].start, 130);
  assert.equal(r.inputs[1].start, 5, "nicht über max");
});

test("Prüfung P4: ein Doppelklick auf «Weiter» nach einem Klick auf einen Kasten ruft Claude nicht und verschluckt nichts", async () => {
  const app = await boot({ answers: [INSIDE("Host Pool")] });
  await openLesson(app);
  app.$('svg.board [data-el="b"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true, detail: 1 }));
  const next = app.$('[data-act="next"]');
  next.dispatchEvent(new app.win.MouseEvent("click", { bubbles: true, detail: 1 }));
  next.dispatchEvent(new app.win.MouseEvent("click", { bubbles: true, detail: 2 }));
  next.dispatchEvent(new app.win.MouseEvent("dblclick", { bubbles: true }));
  await tick(20);
  assert.equal(app.sample.calls.length, 0);
  assert.ok(!app.$("#draft-bar"));
  assert.equal(app.$("h3.step-title").textContent, "Schritt 3");
});

test("Prüfung P4: im Zoom-Entwurf auf einem Originalschritt hineinzoomen beginnt dort neu (richtiger Weg und richtige Stelle)", async () => {
  const app = await boot({ answers: [INSIDE("Host Pool"), INSIDE("Benutzer")] });
  await openLesson(app);
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  app.$('svg.board [data-el="b"]').dispatchEvent(new app.win.MouseEvent("dblclick", { bubbles: true }));
  await waitFor(() => app.$("#draft-bar .hand")?.textContent === "Hineingeschaut: Schritt 2 › Host Pool");
  app.$$("#steps button")[0].click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 1");
  app.$('svg.board [data-el="a"]').dispatchEvent(new app.win.MouseEvent("dblclick", { bubbles: true }));
  await waitFor(() => app.$("#draft-bar .hand")?.textContent === "Hineingeschaut: Schritt 1 › Benutzer");
  assert.equal(app.$("h3.step-title").textContent, "Benutzer von innen");
  assert.equal(app.$$("#steps button")[1].querySelector("b").textContent, "1a", "gleich nach Schritt 1");
});

test("Prüfung P4: «Wo bin ich?» ist ein Tab-Stopp, Pfeiltasten wechseln den Kasten; Sprung nie in eine Abzweigung", async () => {
  const app = await boot({ more: true });
  await openLesson(app);
  const boxes = app.$$(".where-mini .poster-box");
  assert.deepEqual(boxes.map((g) => g.getAttribute("tabindex")).filter((t) => t === "0").length, 1);
  assert.equal(app.$('.where-mini .poster-box[tabindex="0"]').getAttribute("data-key"), "benutzer", "der erste helle Kasten");
  app.$('.where-mini .poster-box[tabindex="0"]').focus();
  app.doc.activeElement.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  assert.equal(app.doc.activeElement.getAttribute("data-key"), boxes[1].getAttribute("data-key"));
  assert.equal(app.doc.activeElement.getAttribute("tabindex"), "0");
  assert.equal(app.$$('.where-mini .poster-box[tabindex="0"]').length, 1);
  const { jumpIndex } = await import("../src/poster-view.js");
  const lesson = { ...sampleLesson(), steps: [{ ...sampleLesson().steps[0], scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "Rest" }] } }, { ...sampleLesson().steps[0], branch: { question: "q" } }, sampleLesson().steps[0]] };
  assert.equal(jumpIndex(lesson, "host pool"), 2);
});

test("Prüfung P4: «Wo bin ich?» weicht Kästen oben rechts aus und verschwindet beim Zeichnen", async () => {
  const { miniSpot } = await import("../src/poster-view.js");
  const st = (els) => ({ steps: [{ title: "x", scene: { elements: els }, lines: [] }] });
  assert.equal(miniSpot(st([{ type: "box", id: "a", col: 0, row: 0, label: "A" }]), 0), "top");
  assert.equal(miniSpot(st([{ type: "box", id: "a", col: 5, row: 0, label: "A" }]), 0), "low");
  assert.equal(miniSpot(st([{ type: "box", id: "a", col: 3, row: 0, colSpan: 2, label: "A" }]), 0), "low");
  assert.equal(miniSpot(st([{ type: "box", id: "a", col: 5, row: 0, label: "A" }, { type: "box", id: "b", col: 4, row: 3, label: "B" }]), 0), "off");
  assert.equal(miniSpot(st([{ type: "group", id: "g", col: 0, row: 0, colSpan: 6, rowSpan: 4, label: "G" }]), 0), "top", "Gruppenrahmen zählen nicht");
  const app = await boot({ more: true });
  await openLesson(app);
  assert.equal(app.$(".where-mini").getAttribute("data-spot"), "top");
  const css = (await import("node:fs")).readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.where-mini\[data-spot="low"\] \{[^}]*bottom: 8px/);
  assert.match(css, /\.where-mini\[data-spot="off"\][^{]*\{[^}]*position: sticky/); // unter der Tafel statt unsichtbar (Prüfung 6)
  assert.match(css, /\.boardwrap:has\(> svg\.board\.inking\) > \.where-mini[^{]*\{[^}]*display: none/);
});

test("Prüfung P4: englische Oberfläche übersetzt Poster, kleine Karte und Spielwiesen-Titel", async () => {
  const app2 = await boot({ more: true, answers: [JSON.stringify({ ...RULES, title: "" })], extraDb: { "settings/main": { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", uiLanguage: "en" } } });
  await waitFor(() => app2.doc.documentElement.lang === "en" && app2.$('[data-act="poster"]')?.textContent === "As a poster");
  app2.$('[data-act="poster"]').click();
  await waitFor(() => app2.$("svg.poster .poster-title"));
  await waitFor(() => /Knowledge poster: /.test(app2.$("svg.poster").getAttribute("aria-label")));
  assert.match(app2.$("svg.poster .poster-title").textContent, /· 2 lessons$/);
  assert.match(app2.$('svg.poster .poster-box.missing').getAttribute("aria-label"), / – no lesson yet$/);
  await openLesson(app2);
  await waitFor(() => app2.$(".where-mini svg")?.getAttribute("aria-label") === "Where am I? Small poster of the topic");
  await waitFor(() => app2.$('.where-mini [data-key="benutzer"]')?.getAttribute("aria-label") === "Benutzer – you are here");
  app2.$('[data-act="playground"]').click();
  await waitFor(() => app2.$(".playground h3")?.textContent === "Slider playground");
});

test("Prüfung P4: kein zweiter Claude-Aufruf, wenn sich die Lektion während des Wartens neu aufbaut", async () => {
  const app = await boot({ answers: [JSON.stringify(RULES)] });
  await openLesson(app);
  const { playBusy } = await import("../src/playground.js");
  playBusy.add("l1");
  app.$('[data-act="playground"]').click();
  await tick(20);
  assert.equal(app.sample.calls.length, 0, "läuft schon für diese Lektion");
  playBusy.delete("l1");
  const { zoomBusy } = await import("../src/zoom-in.js");
  zoomBusy.add("l1");
  app.$('svg.board [data-el="b"]').dispatchEvent(new app.win.MouseEvent("dblclick", { bubbles: true }));
  await tick(20);
  assert.equal(app.sample.calls.length, 0);
  assert.match(app.$("#lesson-msg").textContent, /schon das Innere/);
  zoomBusy.delete("l1");
});

test("Darstellung: «Wo bin ich?» steht als Abzeichen in der Kopfzeile neben den anderen (Wunsch Guy, 6.12.2026)", async () => {
  const css = (await import("node:fs")).readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.lesson-info > \.pill,[^{]*\.lesson-info > button\.where-toggle[^{]*\{[^}]*border-radius: 999px;/);
  assert.match(css, /\.where-toggle\[aria-expanded="true"\] \{[^}]*color: var\(--chalk\)/);
  assert.doesNotMatch(css, /\.where-mini > summary/);
});

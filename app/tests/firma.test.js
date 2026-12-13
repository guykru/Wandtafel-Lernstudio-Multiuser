// Modus «Firma» (Vorführung): Einstellung, Schalter neben «Entdecken»/«Lernen», Ansicht mit erfundenen Beispieldaten.
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { level, after, band, ADAPT, SOURCES, DOCS, TEAMS, TEAM_SIZE, MIN_GROUP, EVIDENCE, BENEFITS, SCENARIOS } from "../src/company-view.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { readFileSync } from "node:fs";

const NOW = new Date("2026-12-08T11:00:00Z");
async function boot(settings = {}, hash = "", caps = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (hash) win.location.hash = hash;
  const db = fakeDb(); db.data.set("settings/main", { purpose: "explore", autoPlay: false, voice: "off", ...settings });
  await startStepwise(startAppRaw, { claude: { use: async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await waitFor(() => win.document.querySelector("#purpose"));
  return { win, $: (s) => win.document.querySelector(s), $$: (s) => [...win.document.querySelectorAll(s)] };
}

test("Standard: kein Schalter «Firma», #firma führt zur Wandtafel", async () => {
  const { $, win } = await boot({}, "#firma");
  assert.equal($('#purpose [data-purpose="company"]').hidden, true); assert.ok(!$("#firma"));
  assert.ok($(".frame")); assert.ok(!/Muster AG/.test(win.document.body.textContent));
});
test("Eingeschaltet: Schalter neben «Entdecken» und «Lernen», Klick zeigt die Ansicht, Entdecken führt zurück", async () => {
  const { $, $$, win } = await boot({ companyOn: true });
  assert.deepEqual($$("#purpose button").filter((b) => !b.hidden).map((b) => b.textContent), ["Entdecken", "Lernen", "Firma"]);
  $('#purpose [data-purpose="company"]').click(); await waitFor(() => $("#firma"));
  assert.equal($('#purpose [data-purpose="company"]').getAttribute("aria-pressed"), "true");
  assert.equal($('#purpose [data-purpose="explore"]').getAttribute("aria-pressed"), "false");
  assert.match($("#firma").textContent, /Muster AG/); assert.match($("#firma").textContent, /erfundenen Beispieldaten/);
  $('#purpose [data-purpose="explore"]').click(); await waitFor(() => !$("#firma"));
  assert.equal(win.location.hash, "#karte"); assert.equal($('#purpose [data-purpose="company"]').getAttribute("aria-pressed"), "false");
});
test("Auffrischung: drei Fragen, Ergebnis und Abstände", async () => {
  const { $, $$ } = await boot({ companyOn: true, purpose: "company" }, "#firma");
  await waitFor(() => $("#firma"));
  for (let i = 0; i < 3; i++) { $$(".firma-opt")[SCENARIOS[i].a].click(); $(".firma-next").click(); }
  assert.match($("#firma").textContent, /3 von 3 richtig/); assert.match($("#firma").textContent, /nach 24 Wochen/);
});
test("Datenschutz: Gruppen unter 5 Personen werden nie ausgewertet", async () => {
  const { $, $$ } = await boot({ companyOn: true, purpose: "company" }, "#firma");
  await waitFor(() => $("#firma"));
  const small = TEAMS.filter(([, n]) => n < MIN_GROUP); assert.ok(small.length);
  assert.equal($$(".firma-leer").length, small.length);
  assert.ok(TEAMS.filter(([, n]) => n >= MIN_GROUP).every(([, , v]) => v));
});
test("Datenschutz: Gruppen überschneiden sich nicht (kein Rückschluss aus Differenzen)", async () => {
  const shown = TEAMS.filter(([, n]) => n >= MIN_GROUP);
  assert.equal(shown.reduce((s, [, n]) => s + n, 0), TEAM_SIZE, "die ausgewerteten Gruppen teilen das Team auf, keine liegt in einer anderen");
  assert.ok(shown.length >= 2); assert.ok(!TEAMS.some(([name]) => /gesamt|Führung/.test(name)));
  const { $ } = await boot({ companyOn: true, purpose: "company" }, "#firma"); await waitFor(() => $("#firma"));
  assert.match($("#firma").textContent, /Die Gruppen überschneiden sich nicht/);
});
test("Stufen, Berechnung und Forschungsbelege", () => {
  assert.deepEqual([90, 70, 54].map(level), ["hoch", "mittel", "tief"]);
  assert.equal(after(3).value, 93); assert.equal(after(0).value, 54);
  assert.match(EVIDENCE.map((e) => e[2]).join(), /Kim.*2019/); assert.ok(EVIDENCE.some(([a]) => /^Grenze/.test(a)));
  assert.ok(EVIDENCE.length >= 6 && EVIDENCE.every(([, , src]) => /\(\d{4}\)/.test(src)));
});
test("Anpassungen: drei, ohne Diagnose, für die Firma unsichtbar erklärt", async () => {
  assert.equal(ADAPT.length, 3);
  const { $ } = await boot({ companyOn: true, purpose: "company" }, "#firma"); await waitFor(() => $("#firma"));
  const t = $("#firma").textContent; assert.match(t, /nie nach einer Diagnose/); assert.match(t, /kein Ranking/);
});
test("Unterlagen: Quellen, Fundstelle und Freigabe durch eine Fachperson", async () => {
  const { $, $$ } = await boot({ companyOn: true, purpose: "company" }, "#firma"); await waitFor(() => $("#firma"));
  assert.deepEqual(SOURCES.map(([a, s]) => `${a}:${s}`), ["PDF-Ordner:Schritt 1", "Wiki-Seiten:Schritt 1", "SharePoint:Schritt 2"]);
  const rows = $$(".firma-docs tbody tr"); assert.equal(rows.length, DOCS.length);
  const open = rows[DOCS.findIndex((d) => d[4] === "offen")], btn = open.querySelector("button");
  assert.match(open.textContent, /Wartet auf Freigabe/); assert.match(btn.getAttribute("aria-label"), /^Freigeben: /);
  btn.click(); assert.match(open.textContent, /Freigegeben/); assert.equal(btn.textContent, "Zurückziehen");
  assert.match($("#firma").textContent, /Fundstelle/); assert.match($("#firma").textContent, /folgt keinen Anweisungen/);
});
test("Einstellung: Haken schaltet den Modus ein und speichert ihn", async () => {
  const { $, win } = await boot({}, "#profil");
  await waitFor(() => $("#set-company")); assert.equal($("#set-company").checked, false);
  assert.equal($('#purpose [data-purpose="company"]').hidden, true);
  $("#set-company").checked = true;
  $("#settings-form").dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await waitFor(() => !$('#purpose [data-purpose="company"]').hidden);
  assert.equal($('#purpose [data-purpose="company"]').textContent, "Firma");
});

// ---------- Zehnte Prüfung (8.12.2026): Schalter, Zurück-Taste, Direktaufruf ----------
const pressed = ($) => $('#purpose [aria-pressed="true"]').getAttribute("data-purpose");
const hashTo = async (win, hash) => { win.location.hash = hash; await new Promise((r) => setTimeout(r, 20)); };
test("Direktaufruf #firma im Modus «Entdecken»: Adresse eines aktivierten Modus wählt ihn, Kopfzeile und Ansicht stimmen überein", async () => {
  const { $ } = await boot({ companyOn: true }, "#firma");
  await waitFor(() => $("#firma")); assert.equal(pressed($), "company");
});
test("Zurück-Taste: Firma → Entdecken → zurück auf #firma zeigt wieder die Firma; der Schalter wirkt auch bei gleicher Adresse", async () => {
  const { $, win } = await boot({ companyOn: true, kidsOn: true });
  $('#purpose [data-purpose="company"]').click(); await waitFor(() => $("#firma"));
  $('#purpose [data-purpose="explore"]').click(); await waitFor(() => !$("#firma"));
  await hashTo(win, "#firma"); await waitFor(() => $("#firma")); assert.equal(pressed($), "company");
  $('#purpose [data-purpose="kids"]').click(); await waitFor(() => $(".pico-page")); assert.equal(pressed($), "kids");
  await hashTo(win, "#firma"); await waitFor(() => $("#firma")); assert.equal(pressed($), "company"); // Kinder → Firma → zurück
  await hashTo(win, "#kinder"); await waitFor(() => !$("#firma")); assert.equal(pressed($), "kids");
});
test("Schalter «Firma» bei Adresse #firma, aber anderer Ansicht: ein Klick zeigt die Firma", async () => {
  const { $, win } = await boot({ companyOn: true, purpose: "company" }, "#karte");
  await waitFor(() => $(".frame")); assert.ok(!$("#firma"));
  $('#purpose [data-purpose="company"]').click(); await waitFor(() => $("#firma")); assert.equal(win.location.hash, "#firma");
  $('#purpose [data-purpose="company"]').click(); await new Promise((r) => setTimeout(r, 20)); assert.ok($("#firma")); // zweiter Klick: bleibt
});
for (const [mode, flag, sel] of [["company", "companyOn", "#firma"], ["kids", "kidsOn", ".pico-page"]]) for (const to of ["explore", "learn"]) {
  test(`Start ohne Adresse im Modus «${mode}»: «${to}» wechselt zur Wandtafel`, async () => {
    const { $, win } = await boot({ [flag]: true, purpose: mode });
    await waitFor(() => $(sel)); assert.equal(win.location.hash, "");
    $(`#purpose [data-purpose="${to}"]`).click(); await waitFor(() => !$(sel));
    assert.equal(win.location.hash, "#karte"); assert.equal(pressed($), to);
  });
}
test("Nicht aktiviert: #firma und #kinder zeigen die Wandtafel und wählen keinen Modus", async () => {
  for (const hash of ["#firma", "#kinder"]) { const { $ } = await boot({}, hash); await waitFor(() => $(".frame")); assert.ok(!$("#firma") && !$(".pico-page")); assert.equal(pressed($), "explore"); }
});

// ---------- Zehnte Prüfung: ehrliche Aussagen, Mindestgrösse, Bedienung, Englisch ----------
const openFirma = async (settings = {}, caps = {}) => { const a = await boot({ companyOn: true, purpose: "company", ...settings }, "#firma", caps); await waitFor(() => a.$("#firma")); return a; };
const restOk = (text) => [...text.matchAll(/(\d+) von (\d+)/g)].every(([, a, b]) => Number(b) < MIN_GROUP || Number(b) - Number(a) === 0 || Number(b) - Number(a) >= MIN_GROUP);
test("Mindestgrösse: keine sichtbare Zahl legt eine Restgruppe von 1 bis 4 Personen offen; Ergebnisse der Gruppe nur in Stufen", async () => {
  assert.equal(restOk("11 von 12 richtig"), false); assert.equal(restOk("12 von 12, Frage 1 von 3, 6 von 12"), true); // der Prüfer selbst
  assert.deepEqual([0.9, 0.8, 0.6, 0.5].map(band), ["über 80 %", "60 bis 80 %", "60 bis 80 %", "unter 60 %"]);
  let saved = null; const { $ } = await openFirma({}, { downloads: { save: async (f) => { saved = f; } } });
  assert.ok(restOk($("#firma").textContent)); assert.match($("#firma").textContent, /Festlegung der App, keine gesetzliche Schwelle/);
  assert.doesNotMatch($("#firma").textContent, /nur für die betroffenen Personen|Personen mit schwachem Wert/);
  $("#firma-save").click(); await waitFor(() => saved);
  assert.equal(saved.filename, "behalten-nachweis-beispiel.txt"); assert.ok(restOk(saved.data)); assert.match(saved.data, /Erfundene Beispieldaten/);
  await waitFor(() => /übergeben/.test($(".firma-actions [role=status]").textContent));
  assert.ok(restOk(readFileSync(new URL("../demo/firma/index.html", import.meta.url), "utf8")));
});
test("Speichern ohne Download-Fähigkeit: Hinweis statt stillem Nichts; kein Blob-Link, kein style-Attribut als Text", async () => {
  const { $, $$ } = await openFirma(); $("#firma-save").click();
  await waitFor(() => /nicht möglich/.test($(".firma-actions [role=status]").textContent));
  const src = readFileSync(new URL("../src/company-view.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /createObjectURL|style: "/); assert.equal($$("#firma [style]").every((e) => /^width: \d+(\.\d+)?%;$/.test(e.getAttribute("style"))), true);
});
test("Aussagen nur so stark wie die Quelle: kein Audit-Versprechen, keine falsche Zeitrechnung, Beispielwerte gekennzeichnet, Geplantes heisst geplant", async () => {
  const { $ } = await openFirma(); const t = $("#firma").textContent, all = t + JSON.stringify([EVIDENCE, BENEFITS, SCENARIOS]);
  for (const re of [/Belastbarer Nachweis/, /Weniger Schulungszeit/, /pro Person und Woche/, /am längsten/, /Datenschutz eingebaut/, /muster-ag-service\.com/, /Team gesamt/, /11 Wochen/]) assert.doesNotMatch(all, re);
  for (const re of [/Beispielwert/, /geprüftes Schätzmodell für Teams gibt es noch nicht/, /Ob eine Prüfstelle/, /Geplant: Lernen, das zu dir passt/, /So würde es aussehen/, /ist nicht gesichert/, /Beobachtungsdaten, kein Experiment/, /muster-ag-service\.example/, /Operativer Einkauf \(7\)/, /14 Wochen/]) assert.match(all, re);
});
test("Auffrischung bedienen: richtige Antwort als Text, Markierung nicht nur als Farbe, Fokus bleibt, eine einzige Live-Region", async () => {
  const { $, $$, win } = await openFirma(); const doc = win.document;
  $("#firma-go").click(); assert.equal(doc.activeElement.textContent, SCENARIOS[0].q); // die Frage
  assert.equal($("#firma").querySelectorAll('[aria-live], .firma-two [role="status"]').length, 1);
  const wrong = (SCENARIOS[0].a + 1) % 3; $$(".firma-opt")[wrong].click();
  assert.ok($('.firma-two [role="status"]').textContent.startsWith(`Nicht ganz. Richtige Antwort: ${SCENARIOS[0].o[SCENARIOS[0].a]}. `));
  assert.match($$(".firma-opt")[SCENARIOS[0].a].textContent, /✓ richtige Antwort$/); assert.match($$(".firma-opt")[wrong].textContent, /✗ deine Antwort$/);
  assert.ok($$(".firma-opt").every((b) => b.getAttribute("aria-disabled") === "true" && !b.disabled));
  $$(".firma-opt")[SCENARIOS[0].a].click(); assert.equal($$(".firma-two .firma-next").length, 1); // gesperrt: kein zweites «Weiter»
  assert.equal(doc.activeElement, $(".firma-next")); $(".firma-next").click();
  assert.equal(doc.activeElement.textContent, SCENARIOS[1].q); // nach «Weiter» auf der neuen Frage
  for (const i of [1, 2]) { $$(".firma-opt")[(SCENARIOS[i].a + 1) % 3].click(); $(".firma-next").click(); }
  assert.match(doc.activeElement.textContent, /Geschafft: 0 von 3 richtig/); assert.match($("#firma").textContent, /→ nach 1 Woche(?!n)/);
  $$("#firma button").find((b) => b.textContent === "Nochmals ansehen").click(); assert.equal(doc.activeElement.textContent, SCENARIOS[0].q);
});
test("Englisch: jeder sichtbare Text der Firmen-Ansicht, des Schalters und der Einstellung hat eine Übersetzung", async () => {
  const seen = new Set(), ATTRS = ["placeholder", "aria-label", "title", "aria-valuetext"];
  const collect = (root) => { if (!root) return; const w = root.ownerDocument.createTreeWalker(root, 4);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.parentElement.closest('[translate="no"]') && n.nodeValue.trim()) seen.add(n.nodeValue.trim()); }
    for (const el of [root, ...root.querySelectorAll("*")]) for (const a of ATTRS) if (!el.closest('[translate="no"]') && el.getAttribute(a)?.trim()) seen.add(el.getAttribute(a).trim()); };
  for (const pick of [0, 1, 2, 3]) { // 0: alles richtig … 3: alles falsch (jede Zahl im Ergebnis)
    const a = await openFirma({}, { downloads: pick ? null : { save: async () => {} } }); collect(a.$("#purpose")); collect(a.$("#firma"));
    for (let i = 0; i < 3; i++) { a.$$(".firma-opt")[i < pick ? (SCENARIOS[i].a + 1) % 3 : SCENARIOS[i].a].click(); collect(a.$("#firma")); a.$(".firma-next").click(); }
    for (const b of a.$$(".firma-docs button")) b.click(); a.$("#firma-save").click(); await new Promise((r) => setTimeout(r, 10)); collect(a.$("#firma"));
  }
  { const a = await boot({ companyOn: true }, "#profil"); await waitFor(() => a.$("#set-company-row")); collect(a.$("#set-company-row")); }
  const plain = (k) => /^[\d\s%.→·✓✗:,()-]*$/.test(k); // reine Zahlen und Zeichen
  const missing = [...seen].filter((k) => !plain(k) && lookup(EN, EN_PATTERNS, k) === null);
  assert.deepEqual(missing, []);
  for (const k of seen) { const en = lookup(EN, EN_PATTERNS, k); if (en) assert.doesNotMatch(en, /[«»ß]/, k); }
  assert.equal(lookup(EN, EN_PATTERNS, "Firma"), "Company");
});
test("CSS: Kopfzeile mit drei und vier Modi (auch nur «Firma») läuft auf dem Handy nicht über und bricht bei 1024 px nicht um", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.ok(css.includes(".topbar:has(.purpose button:nth-child(4):not([hidden])) .name-first { display: none; }"));
  assert.ok(css.includes("@media screen and (width <= 600px) { .topbar:has(.purpose button:nth-child(n+3):not([hidden])) h1 { position: absolute;"));
  assert.ok(css.includes("@media screen and (600px < width <= 1100px) { .topbar:has(.purpose button:nth-child(3):not([hidden])):has(.purpose button:nth-child(4):not([hidden])) h1 { position: absolute;"));
});

// ---------- Demo-Datei nachgezogen: Reiter «Unterlagen» und Englisch ----------
test("demo/firma/index.html: Reiter «Unterlagen», alle Texte haben einen englischen Eintrag, kein innerHTML", async () => {
  const { execFileSync } = await import("node:child_process"), { fileURLToPath } = await import("node:url");
  const html = readFileSync(new URL("../demo/firma/index.html", import.meta.url), "utf8");
  assert.match(html, /data-t="docs"[^>]*>Unterlagen</); assert.match(html, /id="docs"/); assert.match(html, /Schritt 2/);
  assert.doesNotMatch(html.replace(/\/\/[^\n]*/g, ""), /innerHTML|eval\(|https?:\/\//);
  const out = execFileSync(process.execPath, [fileURLToPath(new URL("../demo/firma/build-en.mjs", import.meta.url)), "--check"], { encoding: "utf8" });
  assert.match(out, /^ok:/); // sonst: node demo/firma/build-en.mjs ausführen oder EXTRA ergänzen
  assert.ok(restOk(html));
});
test("demo/firma/index.html auf Englisch: Reiter, Unterlagen, Sprachwechsel mit Fokus-freundlichem Neuaufbau", async () => {
  const { JSDOM } = await import("jsdom");
  const html = readFileSync(new URL("../demo/firma/index.html", import.meta.url), "utf8");
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://demo.invalid/firma/?lang=en&tab=docs" });
  const d = dom.window.document, tick = () => new Promise((r) => dom.window.setTimeout(r, 0)); await tick();
  assert.equal(d.documentElement.lang, "en");
  assert.deepEqual([...d.querySelectorAll(".tabs button")].map((b) => b.textContent), ["Team overview", "Refresher", "Retention record", "Documents", "Research", "How to switch it on"]);
  assert.match(d.querySelector("#docs").textContent, /Step 2[\s\S]*SharePoint[\s\S]*6 questions drafted[\s\S]*Waiting for approval/);
  assert.doesNotMatch(d.querySelector("#docs").textContent, /Unterlage|Fragen entworfen|Schritt/);
  const btn = d.querySelectorAll("#docrows .btn")[1]; assert.equal(btn.textContent, "Approve"); btn.click(); await tick();
  assert.equal(d.querySelectorAll("#docrows .state")[1].textContent, "Approved");
  d.querySelector('[data-t="ma"]').click(); d.querySelector(".opt").click(); await tick();
  assert.doesNotMatch(d.querySelector("#ma").textContent, /Richtig|Nicht ganz|Frage \d/); assert.match(d.querySelector("#ma").textContent, /Correct answer:/);
  d.querySelector('[data-l="de"]').click(); await tick();
  assert.equal(d.documentElement.lang, "de"); assert.match(d.querySelector("#ma").textContent, /Frage 1 von 3/);
  assert.equal(d.querySelector('[data-t="docs"]').textContent, "Unterlagen");
});

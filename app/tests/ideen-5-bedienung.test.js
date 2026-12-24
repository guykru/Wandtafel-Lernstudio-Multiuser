// Fünfte Ideenrunde «Bedienung» (Guy 24.12.2026): Beispiele auf der leeren Tafel, Ortszeile mit Schritt, «Jetzt sichern» im Hinweis,
// geänderte Einstellungen erkennen und zurücksetzen, kürzerer Lektionskopf auf dem Handy.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp } from "../src/app.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { lookup } from "../src/i18n.js";
import { box, lessonOf } from "./p6-c-helpers.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const NOW = new Date("2026-12-24T11:00:00Z");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
async function boot({ settings = {}, lessons = 0, answers = [], caps = {}, width = 1200, data = {}, resume = "", where = "" } = {}) {
  const db = fakeDb(), saved = [];
  db.data.set("settings/main", { autoPlay: false, autoChosen: true, voice: "off", profileAsk: false, lastBackup: NOW.toISOString(), ...settings });
  for (let i = 1; i <= lessons; i++) db.data.set(`lessons/l${i}`, { ...sampleLesson(), id: `l${i}`, title: `Lektion ${i}`, topic: `Lektion ${i}`, language: "de" });
  for (const [k, v] of Object.entries(data)) db.data.set(k, v);
  const sample = fakeSample(answers), downloads = { save: async (f) => { saved.push(f); } };
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: `https://x.test/${resume ? "#lektion" : ""}` });
  if (where) win.localStorage.setItem("wandtafel.whereMini", where);
  win.innerWidth = width; if (resume) win.localStorage.setItem("wandtafel.lesson", resume); // wieder geöffnete Lektion: spielt nicht von selbst
  const all = { db, sample, downloads, ...caps };
  await startStepwise(startApp, { claude: { use: async (n) => all[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const doc = win.document, $ = (s) => doc.querySelector(s), $$ = (s) => [...doc.querySelectorAll(s)];
  await waitFor(() => $(resume ? '[data-act="play"]' : "#new-topic"));
  return { win, doc, $, $$, db, sample, saved };
}
const visible = (el) => !!el && el.isConnected && !el.closest("[hidden]");
const change = (app, el) => el.dispatchEvent(new app.win.Event("change", { bubbles: true }));
async function openLesson(app, id = "l1") {
  await waitFor(() => app.$(`svg.map [data-id="${id}"]`));
  app.$(`svg.map [data-id="${id}"]`).dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
}
async function openSettings(app) { app.win.location.hash = "#profil"; await waitFor(() => app.$("#settings-form")); }
const note = (app, id) => app.$(`.set-changed[data-for="${id}"]`);

// ---------- Idee 1 ----------
test("Leere Tafel: drei Beispiele; ein Klick legt das Thema ins Feld und erstellt die Lektion", async () => {
  const app = await boot({ answers: [JSON.stringify({ ...sampleLesson(), title: "Vulkan" })] });
  await waitFor(() => visible(app.$(".empty")));
  assert.deepEqual(app.$$('.empty [data-act="example"]').map((b) => b.textContent), ["Wie entsteht ein Vulkan?", "Was macht ein Passkey?", "Warum ist der Himmel blau?"]);
  assert.match(app.$(".empty").textContent, /Gib oben ein Thema ein\. Oder beginne mit einem Beispiel:/);
  assert.ok(visible(app.$("#new-topic")), "das Feld bleibt die Hauptsache");
  app.$('.empty [data-act="example"]').click();
  await waitFor(() => app.sample.calls.length > 0);
  assert.match(JSON.stringify(app.sample.calls[0]), /Wie entsteht ein Vulkan\?/);
});

// ---------- Idee 3 ----------
test("Wo bin ich?: anfangs zu; eine frühere Wahl gilt weiter", async () => {
  const els = [box("a", 0, 0, "Alpha"), box("b", 1, 0, "Beta"), box("c", 2, 0, "Gamma")];
  for (const [chosen, closed] of [["", true], ["closed", true], ["open", false]]) {
    const app = await boot({ resume: "l1", data: { "lessons/l1": lessonOf("l1", "Netz", [els, els]) }, where: chosen });
    assert.ok(visible(app.$('[data-act="where"]')), "die Karte ist nutzbar");
    assert.equal(app.$(".where-mini").hidden, closed, `gemerkt: ${chosen || "nichts"}`);
    assert.equal(app.win.localStorage.getItem("wandtafel.whereMini") ?? "", chosen, "nichts gemerkt ohne Klick");
  }
});
test("Ortszeile: nennt den Schritt und folgt ihm, ohne Ansage", async () => {
  const app = await boot({ lessons: 2, data: { "edges/e1": { id: "e1", from: "l1", to: "l2" } } });
  await openLesson(app, "l2");
  const n = app.$$("#steps button").length;
  assert.equal(app.$(".kick").textContent, `Lektion 1 · Lektion 2 von 2 · Schritt 1 von ${n}`);
  assert.ok(!app.$(".kick").closest("[aria-live], [role=status]"), "keine Ansage bei jedem Schritt");
  app.$('[data-act="next"]').click();
  await waitFor(() => /Schritt 2 von/.test(app.$(".kick").textContent));
});

// ---------- Idee 5 ----------
test("Sicherungs-Hinweis: «Jetzt sichern» lädt die Datei herunter, merkt den Zeitpunkt und sagt, was drin ist", async () => {
  const app = await boot({ lessons: 3, settings: { lastBackup: "" } });
  await waitFor(() => visible(app.$("#backup-hint")));
  const btn = app.$('#backup-hint [data-act="backup-now"]');
  assert.equal(btn.textContent, "Jetzt sichern"); assert.ok(btn.classList.contains("primary"));
  assert.ok(app.$('#backup-hint [data-act="backup-later"]'));
  btn.focus(); btn.click();
  await waitFor(() => app.saved.length === 1);
  await waitFor(() => app.db.data.get("settings/main").lastBackup === NOW.toISOString());
  assert.match(app.saved[0].filename, /^wandtafel-sicherung-/);
  await waitFor(() => /Sicherung mit 3 Lektionen übergeben\./.test(app.$("#backup-hint").textContent));
  assert.ok(visible(app.$("#backup-hint")), "die Meldung bleibt stehen");
  assert.ok(!visible(app.$('[data-act="backup-now"]')));
  assert.ok(app.$("#backup-hint").contains(app.doc.activeElement), "der Fokus geht nicht verloren");
});
test("Sicherungs-Hinweis: gescheitert oder ohne Herunterladen bleibt der Hinweis mit Meldung stehen, nichts gilt als gesichert", async () => {
  const bad = await boot({ lessons: 3, settings: { lastBackup: "" }, caps: { downloads: { save: async () => { throw new Error("x"); } } } });
  await waitFor(() => visible(bad.$("#backup-hint")));
  bad.$('[data-act="backup-now"]').click();
  await waitFor(() => /nicht gespeichert/.test(bad.$("#backup-hint").textContent));
  assert.ok(visible(bad.$('[data-act="backup-now"]'))); assert.equal(bad.db.data.get("settings/main").lastBackup, "");
  const none = await boot({ lessons: 3, settings: { lastBackup: "" }, caps: { downloads: null } });
  await waitFor(() => visible(none.$("#backup-hint")));
  none.$('[data-act="backup-now"]').click();
  await waitFor(() => /in diesem Fenster nicht möglich/.test(none.$("#backup-hint").textContent));
  assert.equal(none.db.data.get("settings/main").lastBackup, "");
});

// ---------- Idee 6 ----------
test("Einstellungen: Geändertes ist als Text und Strich erkennbar, Standardwerte nicht", async () => {
  const app = await boot({ settings: { textSize: "large", animZoom: false } });
  await openSettings(app);
  assert.match(note(app, "set-textSize").textContent, /^Geändert \(Standard: Normal\)\s*Zurücksetzen$/);
  assert.ok(app.$("#set-textSize").closest(".set-row").classList.contains("is-changed"));
  assert.equal(note(app, "set-textSpacing"), null);
  assert.equal(note(app, "set-calm"), null, "«Klar strukturiert»: ruhige Darstellung ist dort der Standard");
  const seg = app.$("#set-textSize").parentElement.querySelector(".seg");
  assert.equal(app.doc.getElementById(seg.getAttribute("aria-describedby")).textContent, "Geändert (Standard: Normal)");
  assert.match(css, /#settings-form \.is-changed[^{]*\{[^}]*box-shadow: inset 3px 0/);
});
test("Einstellungen: «Zurücksetzen» stellt den Standard her, speichert ihn, und der Fokus bleibt bei der Einstellung", async () => {
  const app = await boot({ settings: { textSize: "large", mapHeader: "full", recap: false } });
  await openSettings(app);
  note(app, "set-textSize").querySelector("button").focus();
  note(app, "set-textSize").querySelector("button").click();
  await waitFor(() => app.db.data.get("settings/main").textSize === "normal");
  assert.equal(note(app, "set-textSize"), null);
  assert.equal(app.doc.activeElement.dataset.value, "normal", "Fokus auf dem gewählten Knopf");
  assert.match(note(app, "set-mapHeader").textContent, /Standard: Kompakt\)/);
  note(app, "set-mapHeader").querySelector("button").click();
  assert.equal(app.doc.activeElement.id, "set-mapHeader");
  note(app, "set-recap").querySelector("button").click();
  assert.equal(app.doc.activeElement.id, "set-recap");
  await waitFor(() => app.db.data.get("settings/main").recap === true && app.db.data.get("settings/main").mapHeader === "compact");
});
test("Einstellungen: eine Änderung im Formular erscheint sofort als geändert; Wechsel der Version zählt mit seinem Standard", async () => {
  const app = await boot();
  await openSettings(app);
  const box = app.$("#set-recap"); box.checked = false; change(app, box);
  assert.match(note(app, "set-recap").textContent, /Standard: Ein\)/);
  app.$("#mode-normal").checked = true; change(app, app.$("#mode-normal"));
  assert.equal(note(app, "set-calm"), null); assert.equal(note(app, "set-autoplay"), null);
  app.$("#set-calm").checked = true; change(app, app.$("#set-calm"));
  assert.match(note(app, "set-calm").textContent, /Standard: Aus\)/);
  assert.ok(app.$$(".set-changed").every((n) => !n.closest("label")), "nicht im Namen des Schalters");
});
test("Einstellungen: jede Kennung der Liste gibt es, und jeder Standardwert ist wählbar", async () => {
  const { MARKS } = await import("../src/settings-changed.js");
  const { DEFAULT_SETTINGS } = await import("../src/store.js");
  const app = await boot(); await openSettings(app);
  const optional = ["set-voice-commands", "set-claude-voice", "set-system-voice", "set-system-voice-en"]; // je nach Fenster
  for (const [id, key] of MARKS) {
    if (typeof key === "string") assert.ok(key in DEFAULT_SETTINGS, key);
    const el = app.doc.getElementById(id);
    if (!el) { assert.ok(optional.includes(id), `${id} fehlt`); continue; }
    if (el.tagName === "SELECT" && typeof key === "string") assert.ok([...el.options].some((o) => o.value === String(DEFAULT_SETTINGS[key])), id);
  }
  assert.equal(app.$$(".set-changed").map((n) => n.dataset.for).join(), "set-voice,set-listen-through", "Vorgabe des Tests: Stimme aus, Schritt für Schritt");
});

// ---------- Idee 7 ----------
test("Handy: von der Wandtafel geöffnet spielt die Lektion sofort: der Kopf ist gleich kurz", async () => {
  const app = await boot({ lessons: 1, width: 390 }); await openLesson(app);
  await waitFor(() => app.$(".frame.head-short"));
});
const phone = (extra = {}) => boot({ lessons: 1, width: 390, resume: "l1", ...extra });
test("Handy: beim Start der Wiedergabe wird der Kopf einmal kürzer; «Details» öffnet ihn wieder, Pause und neuer Start ändern nichts", async () => {
  const app = await phone();
  const frame = app.$(".frame"), details = () => app.$('[data-act="head-details"]');
  assert.ok(!frame.classList.contains("head-short")); assert.ok(!visible(details()), "vor dem Start kein Knopf");
  app.$('[data-act="play"]').click();
  await waitFor(() => frame.classList.contains("head-short"));
  assert.ok(visible(details())); assert.equal(details().getAttribute("aria-expanded"), "false");
  details().focus(); details().click();
  assert.ok(!frame.classList.contains("head-short")); assert.equal(details().getAttribute("aria-expanded"), "true");
  assert.equal(app.doc.activeElement, details());
  await waitFor(() => app.$('[data-act="play"]').dataset.state === "play");
  app.$('[data-act="play"]').click(); await new Promise((r) => setTimeout(r, 30));
  assert.ok(!frame.classList.contains("head-short"), "kein Hin und Her");
});
test("Handy: abschaltbar; am Computer und bei offenem «Inhalt» bleibt der Kopf", async () => {
  for (const [o, before] of [[{ settings: { shortHead: false } }], [{ width: 1200 }], [{}, (a) => a.$('[data-act="toc"]').click()]]) {
    const app = await phone(o); before?.(app);
    app.$('[data-act="play"]').click(); await new Promise((r) => setTimeout(r, 40));
    assert.ok(!app.$(".frame").classList.contains("head-short"));
  }
  const app = await phone(); await openSettings(app);
  const box = app.$("#set-short-head"); assert.ok(box.checked);
  box.checked = false; change(app, box);
  await waitFor(() => app.db.data.get("settings/main").shortHead === false);
});
test("Handy: die Abspielknöpfe bleiben am selben Ort, Warnungen bleiben sichtbar, ohne Übergang", async () => {
  const { shortHead } = await import("../src/short-head.js");
  const app = await phone();
  const frame = app.$(".frame"), bar = frame.querySelector(".playbar");
  bar.getBoundingClientRect = () => ({ top: frame.classList.contains("head-short") && !bar.style.getPropertyValue("--head-gap") ? 460 : 500 });
  app.$('[data-act="play"]').click();
  await waitFor(() => frame.classList.contains("head-short"));
  assert.equal(bar.style.getPropertyValue("--head-gap"), "40px");
  app.$('[data-act="head-details"]').click();
  assert.equal(bar.style.getPropertyValue("--head-gap"), "");
  assert.equal(typeof shortHead, "function");
  const rules = css.split("\n").filter((l) => l.includes("head-short"));
  assert.ok(rules.some((l) => /\.lesson-links/.test(l) && /display: none/.test(l)));
  assert.ok(rules.some((l) => /:not\(\.warn, \.outdated-wrap\)/.test(l)));
  assert.ok(rules.every((l) => !/transition|animation/.test(l)));
});

// ---------- Befunde der unabhängigen Prüfung (Fable 5.2, 24.12.2026) ----------
const pause = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const top = (el, fn) => { el.getBoundingClientRect = () => ({ top: fn(), left: 0 }); };
test("C-1/C-3: «Details» steht neben dem Stand, und die Zeile bricht um, statt den Knopf wegzuschieben", async () => {
  const app = await phone(); app.$('[data-act="play"]').click();
  await waitFor(() => app.$(".frame.head-short"));
  const btn = app.$('[data-act="head-details"]');
  assert.equal([...app.$(".lesson-meta").children].indexOf(btn), 2);
  btn.click(); assert.ok(app.$(".frame.head-open"));
  assert.match(css, /\.frame:is\(\.head-short, \.head-open\) > \.lesson-meta \{ flex-wrap: wrap;/);
});
test("C-3: bringt das Kürzen nichts, bleibt der Kopf ganz", async () => {
  const app = await phone(), frame = app.$(".frame");
  top(frame, () => 0); top(app.$(".step-title"), () => (frame.classList.contains("head-short") ? 320 : 300));
  app.$('[data-act="play"]').click(); await pause();
  assert.ok(!frame.classList.contains("head-short")); assert.equal(app.$('[data-act="head-details"]'), null);
});
const PAUSED = { "progress/l1": { lastVisit: "2026-12-15T10:00:00Z", seen: [0] } };
const gapOf = (bar) => bar.style.getPropertyValue("--head-gap");
test("C-2: verschwindet beim Start der Rückblick, bleibt die Leiste am selben Ort, auch ohne Kürzen", async () => {
  for (const [shortHead, gap] of [[true, "160px"], [false, "120px"]]) {
    const app = await phone({ data: PAUSED, settings: { shortHead } });
    await waitFor(() => app.$("#recap"));
    const frame = app.$(".frame"), bar = app.$(".playbar");
    top(bar, () => 700 - (app.$("#recap") ? 0 : 120) - (frame.classList.contains("head-short") ? 40 : 0) + (parseInt(gapOf(bar), 10) || 0));
    app.$('[data-act="play"]').click();
    await waitFor(() => !app.$("#recap"));
    assert.equal(gapOf(bar), gap); assert.equal(bar.getBoundingClientRect().top, 700);
  }
});
test("C-8/N-2/N-3: die Leiste rutscht auch beim nächsten Schritt nicht weg; im Vollbild gibt es keine Lücke", async () => {
  const app = await phone(), frame = app.$(".frame"), bar = app.$(".playbar");
  top(bar, () => 500 - (frame.classList.contains("head-short") ? 40 : 0) + (parseInt(gapOf(bar), 10) || 0));
  app.$('[data-act="play"]').click(); await waitFor(() => gapOf(bar) === "40px");
  app.$$("#steps button")[1].click(); assert.equal(gapOf(bar), "40px");
  assert.match(css, /:root:not\(\.focus-mode\) \.frame > \.playbar \{ margin-top: calc\(4px \+ var\(--head-gap/);
  const full = await phone(), bar2 = full.$(".playbar"); full.doc.documentElement.classList.add("focus-mode");
  top(bar2, () => (full.$(".frame.head-short") ? 460 : 500));
  full.$('[data-act="play"]').click(); await waitFor(() => full.$(".frame.head-short")); assert.equal(gapOf(bar2), "");
});
test("N-1: kein Punkt der Anleitung steht doppelt da", () => {
  const lines = readFileSync(new URL("../src/intro.js", import.meta.url), "utf8").split("\n").map((l) => l.trim()).filter((l) => l.startsWith('"'));
  assert.equal(new Set(lines).size, lines.length);
});
test("A-2: in den Einstellungen ausgeschaltet, ist der Kopf bei der Rückkehr wieder ganz", async () => {
  const app = await phone(); app.$('[data-act="play"]').click(); await waitFor(() => app.$(".frame.head-short"));
  await openSettings(app); const b = app.$("#set-short-head"); b.checked = false; change(app, b);
  await waitFor(() => app.db.data.get("settings/main").shortHead === false);
  app.win.location.hash = "#lektion"; await waitFor(() => app.$('[data-act="play"]'));
  assert.equal(app.$(".frame.head-short"), null); assert.equal(app.$('[data-act="head-details"]'), null);
});
test("A-3: wer «Details» geöffnet hat, behält es, auch wenn eine neue Fassung die Lektion ersetzt", async () => {
  const { shortHead } = await import("../src/short-head.js");
  const app = await phone(), state = { settings: {} };
  const h = (tag, a = {}, ...kids) => { const e = app.doc.createElement(tag); for (const [k, v] of Object.entries(a)) if (k === "text") e.textContent = v; else e.setAttribute(k, v); e.append(...kids); return e; };
  const frame = () => { const f = h("div", {}, h("div", { class: "lesson-meta" }, h("span"), h("span")), h("div", { class: "lesson-links" }), h("div", { class: "playbar" })); app.doc.body.append(f); return f; };
  const start = (id) => { const f = frame(); shortHead({ h, win: app.win, doc: app.doc, state }, { id }, f).play({ playing: true, index: 0 }); return f; };
  const one = start("x"); assert.ok(one.classList.contains("head-short")); one.querySelector("button").click();
  const two = start("x"); assert.ok(two.classList.contains("head-open")); assert.ok(two.querySelector("button"));
  const y = frame(); shortHead({ h, win: app.win, doc: app.doc, state }, { id: "y" }, y); // nur geöffnet, nicht abgespielt
  assert.ok(start("x").classList.contains("head-short"), "N-4: danach wird wieder einmal gekürzt");
});
test("A-4: die Sicherung läuft weiter, wenn die Wandtafel neu gezeichnet wird: kein zweiter Lauf, der neue Hinweis meldet das Ende", async () => {
  let finish; const files = [];
  const app = await boot({ lessons: 3, settings: { lastBackup: "" }, caps: { downloads: { save: (f) => { files.push(f); return new Promise((r) => { finish = r; }); } } } });
  await waitFor(() => visible(app.$("#backup-hint"))); app.$('[data-act="backup-now"]').click(); await waitFor(() => files.length === 1);
  await openSettings(app); app.win.location.hash = "#karte"; await waitFor(() => visible(app.$("#backup-hint")));
  const again = app.$('[data-act="backup-now"]');
  assert.equal(again.getAttribute("aria-disabled"), "true"); assert.match(app.$("#backup-hint").textContent, /zusammengestellt/);
  again.click(); await pause(20); assert.equal(files.length, 1);
  finish(); await waitFor(() => /Sicherung mit 3 Lektionen übergeben\./.test(app.$("#backup-hint").textContent));
  assert.ok(!visible(app.$('[data-act="backup-now"]')));
});
test("A-5: ohne Datenbank stehen Ersatzwerte im Formular: nichts gilt als geändert", async () => {
  const app = await boot({ caps: { db: null } }); await openSettings(app);
  assert.equal(app.$$(".set-changed").length, 0);
});
test("A-6: Beispiel mit englischer Oberfläche: das Thema steht in der Sprache neuer Lektionen; ein zweiter Klick ändert das Feld nicht", async () => {
  const never = Object.assign(() => new Promise(() => {}), { calls: [], json: () => new Promise(() => {}) });
  const app = await boot({ settings: { uiLanguage: "en", language: "de" }, caps: { sample: never } });
  await waitFor(() => app.$('.empty [data-act="example"]')?.textContent === "How does a volcano form?");
  const [one, two] = app.$$('.empty [data-act="example"]');
  one.click(); assert.equal(app.$("#new-topic").value, "Wie entsteht ein Vulkan?");
  two.click(); assert.equal(app.$("#new-topic").value, "Wie entsteht ein Vulkan?");
});
test("B-1/C-5: Auswahl aus drei: kein Strich an einer Zeile, der Hinweis gehört zu jeder Option", async () => {
  const app = await boot({ settings: { narration: "calm" } }); await openSettings(app);
  assert.ok(note(app, "set-narr-story"));
  const group = app.$$("#settings-form input[type=radio]").filter((r) => r.name === app.$("#set-narr-story").name);
  for (const r of group) { assert.match(r.getAttribute("aria-describedby") ?? "", /set-narr-story-changed/); assert.ok(!r.closest("label").classList.contains("is-changed")); }
  note(app, "set-narr-story").querySelector("button").click();
  assert.ok(group.every((r) => !/changed/.test(r.getAttribute("aria-describedby") ?? "")));
});
test("B-2/B-5: kommt die Liste der eingebauten Stimmen später, erscheint der Hinweis dann; der Knopf nennt nur die Einstellung", async () => {
  const { changedMarks } = await import("../src/settings-changed.js");
  const app = await boot(); await openSettings(app);
  const h = (tag, a = {}, ...kids) => { const e = app.doc.createElement(tag); for (const [k, v] of Object.entries(a)) if (k === "text") e.textContent = v; else if (k === "onclick") e.addEventListener("click", v); else e.setAttribute(k, v); e.append(...kids); return e; };
  app.$("#settings-form").remove();
  const size = h("select", { id: "set-length" }, h("option", { value: "long", text: "Lang" }), h("option", { value: "auto", text: "Nach Thema" }));
  const plain = h("form", {}, h("label", {}, "Länge", size)); app.doc.body.append(plain); changedMarks(h, plain);
  const named = (f) => f.querySelector(".set-reset").getAttribute("aria-labelledby").split(" ").map((i) => app.doc.getElementById(i).textContent).join(" ");
  assert.equal(named(plain), "Zurücksetzen Länge");
  const sel = h("select", { id: "set-system-voice" }, h("option", { value: "", text: "Automatisch (beste Stimme)" }));
  const form = h("form", {}, h("label", {}, "Eingebaute Stimme (Deutsch)", h("span", { class: "controls" }, sel, h("button", { type: "button", text: "Probehören" }))));
  app.doc.body.append(form); changedMarks(h, form); assert.equal(form.querySelector(".set-changed"), null);
  sel.append(h("option", { value: "anna", text: "Anna" })); sel.value = "anna"; form.dispatchEvent(new app.win.Event("voiceslisted"));
  assert.match(form.querySelector(".set-changed").textContent, /^Geändert \(Standard: Automatisch\)/);
  assert.equal(named(form), "Zurücksetzen Eingebaute Stimme (Deutsch)");
  assert.match(readFileSync(new URL("../src/voice-choice.js", import.meta.url), "utf8"), /dispatchEvent\(new win\.Event\("voiceslisted"\)\)/);
});
test("B-4/A-7: der Standard steht ohne Zusatz in Klammern da und heisst auf Englisch immer gleich", async () => {
  const app = await boot({ settings: { lessonLength: "long", narration: "calm" } }); await openSettings(app);
  assert.match(note(app, "set-length").textContent, /\(Standard: Nach Thema\)/);
  assert.match(note(app, "set-narr-story").textContent, /\(Standard: Erzählmodus\)/);
  const en = await boot({ settings: { uiLanguage: "en" } }); await openSettings(en);
  const sel = en.$("#set-length"); await waitFor(() => /By topic/.test(sel.textContent));
  sel.value = "long"; change(en, sel);
  await waitFor(() => /^Changed \(default: By topic\)/.test(note(en, "set-length")?.textContent ?? ""));
});
test("C-4: leere Tafel: «Heute» steht nach den Beispielen; mit Lektionen oben", async () => {
  const after = (a, b) => !!(a.compareDocumentPosition(b) & 4);
  const app = await boot({ settings: { profileAsk: true } }); await waitFor(() => visible(app.$(".empty")));
  await waitFor(() => after(app.$(".empty"), app.$("#today")));
  const full = await boot({ lessons: 1 }); assert.ok(after(full.$("#today"), full.$("svg.map")));
});

test("Englisch: die neuen Texte sind übersetzt", () => {
  const en = (t) => lookup(EN, EN_PATTERNS, t);
  for (const t of ["Gib oben ein Thema ein. Oder beginne mit einem Beispiel:", "Wie entsteht ein Vulkan?", "Was macht ein Passkey?", "Warum ist der Himmel blau?", "Jetzt sichern", "Schritt 2 von 7", "Details",
    "Lektionskopf auf dem Handy kürzen, sobald die Wiedergabe startet («Details» öffnet ihn wieder)"]) assert.ok(en(t), t);
  for (const x of ["Normal", "Aus", "Ein", "Kompakt", "Weich", "Kreidetafel", "Schnell", "Nach Thema", "Erzählmodus", "Dazu Recherche per Knopf", "Automatisch"])
    assert.doesNotMatch(en(`Geändert (Standard: ${x})`) ?? "Geändert", new RegExp(`Geändert|${x === "Normal" ? "Standard" : x.replace(/[()]/g, "\\$&")}`), x);
});

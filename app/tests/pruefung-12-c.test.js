// Zwölfte Prüfung, Prüfer C (22.12.2026): Darstellung und Bedienung C-1 bis C-12 und B-7.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startApp as startAppRaw } from "../src/app.js";
import { usageBox } from "../src/usage-view.js";
import { createUsage } from "../src/usage.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { cardKey } from "../src/review.js";
import { startStepwise, waitFor, sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const NOW = new Date("2026-12-22T09:00:00Z");

async function boot({ settings = {}, later = null, caps = {}, seed = null, lessons = true, hash = "" } = {}) {
  const db = fakeDb();
  if (lessons) db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" });
  db.data.set("settings/main", { voice: "off", ...settings });
  if (later) db.data.set("settings/later", { items: later });
  seed?.(db);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" + hash });
  const scrolled = [];
  win.HTMLElement.prototype.scrollIntoView = function (opts) { scrolled.push({ el: this, opts }); };
  const use = async (n) => ({ db, sample: fakeSample([]), ...caps })[n] ?? null;
  await startStepwise(startAppRaw, { claude: { use }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs: 25 });
  const q = (s) => win.document.querySelector(s), all = (s) => [...win.document.querySelectorAll(s)];
  return { win, doc: win.document, q, all, db, scrolled };
}
const type = (win, el, v) => { el.value = v; el.dispatchEvent(new win.Event("input", { bubbles: true })); };

test("C-1: Knöpfe sprengen die Seite nicht; lange Wörter im Fällig-Kasten brechen um", () => {
  assert.match(css, /^button \{[^}]*max-width: 100%;/m);
  assert.match(css, /#due button, #resume \* \{[^}]*overflow-wrap: anywhere;/);
  assert.match(css, /\.today\.today-steps > \* \{ max-width: 100%; \}/);
});

test("C-2: nach dem Aufdecken wird die ganze Knopfgruppe sichtbar gemacht, ohne weiches Scrollen", async () => {
  const card = { front: { text: "Frage?", language: "de" }, back: { text: "Antwort", language: "de" } };
  const app = await boot({ settings: { purpose: "learn", cardGrades4: true }, hash: "", seed: (db) => {
    db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", cards: [card] });
    db.data.set("progress/l1", { lessonId: "l1", seen: [0], cards: { [cardKey(card)]: { box: 1, due: "2026-12-21T00:00:00Z", misses: 0 } } });
  } });
  const { win, q, scrolled } = app;
  await waitFor(() => q('svg.map [data-id="l1"]'));
  q('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => q('[data-act="play"]'));
  win.location.hash = "#karten";
  await waitFor(() => q('[data-act="review-reveal"]'));
  const onBar = () => scrolled.filter((s) => s.el.classList.contains("review-rate"));
  assert.equal(onBar().length, 0, "vor dem Aufdecken kein Scrollen");
  q('[data-act="review-reveal"]').click();
  assert.equal(onBar().length, 1);
  assert.deepEqual(onBar()[0].opts, { block: "nearest", behavior: "instant" });
});

test("C-3: die Schnellsuche darf schmaler werden als ihr längster Hinweis", () => {
  assert.match(css, /#quick-open \{[^}]*grid-template-columns: minmax\(0, 1fr\);/);
});

test("C-5: das Etikett in «Meine Fehler» bleibt auch bei Touch klein", () => {
  assert.match(css, /\.errors-item \.pill \{[^}]*min-height: 0;[^}]*display: inline-block;/);
});

test("C-6: Fokus im Themenfeld hebt den Rahmen der Eingabe hervor", () => {
  assert.match(css, /#new-form:has\(#new-topic:focus-visible\) \{[^}]*outline: 2px solid var\(--accent\);/);
});

test("C-7: Etikett «Neue Lektion» mit mehr Kontrast", () => {
  assert.match(css, /\.new-tag \{[^}]*color: color-mix\(in srgb, var\(--accent\) \d+%, var\(--chalk\)\);/);
});

test("C-8: letzten Eintrag der Merkliste entfernen: Fokus aufs Suchfeld, die Eingabe bleibt zu", async () => {
  const app = await boot({ later: ["Alpha"] });
  const { q, doc, scrolled } = app;
  await waitFor(() => q('[data-act="later-remove"]'));
  q('[data-act="later-remove"]').click();
  await waitFor(() => !q('[data-act="later-remove"]'));
  await waitFor(() => doc.activeElement === q("#map-search"));
  assert.equal(q("#new-form").hidden, true);
  assert.ok(scrolled.some((s) => s.el === q("#map-search")), "hingescrollt");
});

test("C-9: «Aus Bildern» nur, wenn es das Bilder-Feld gibt", async () => {
  const titles = async (caps) => {
    const app = await boot({ caps });
    await waitFor(() => app.q("#map-search"));
    app.q("#map-search").focus();
    return app.all("#map-suggest li .quick-title").map((n) => n.textContent);
  };
  assert.ok(!(await titles({})).includes("Aus Bildern"), "ohne Bilder-Speicher");
  assert.ok((await titles({ assets: { upload: async () => "a1", url: async () => "" } })).includes("Aus Bildern"));
});

test("C-10: verblasste Lektionen heissen auch englisch", () => {
  const t = (s) => lookup(EN, EN_PATTERNS, s);
  assert.equal(t("App Attach – Schnellversion – Fast weg – 1 von 3 Schritten gesehen"), "App Attach – quick version – Almost gone – 1 of 3 steps seen");
  assert.equal(t("App Attach – recherchiert – Verblasst – 2 von 5 Schritten gesehen"), "App Attach – researched – Fading – 2 of 5 steps seen");
  assert.equal(t("App Attach – eigene Unterlage – Schnellversion – Verblasst"), "App Attach – own document – quick version – Fading");
  assert.equal(t("App Attach – aus Website – Schnellversion – Fast weg"), "App Attach – from website – quick version – Almost gone");
});

test("C-11: «Kein gültiger Preis» steht direkt unter dem Feld und gehört zu seiner Beschreibung", () => {
  const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), doc = win.document;
  const h = (tag, attrs, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n[k] = v; else n.setAttribute(k, v); }
    n.append(...kids.filter((c) => c != null));
    return n;
  };
  const box = usageBox({ h, usage: createUsage({ storage: null, now: () => NOW }) }); doc.body.append(box);
  const input = box.querySelector("#usage-price"), msg = input.nextElementSibling;
  assert.equal(msg.getAttribute("role"), "status");
  const described = () => input.getAttribute("aria-describedby").split(" ").includes(msg.id);
  input.value = "abc"; input.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.match(msg.textContent, /Kein gültiger Preis/);
  assert.ok(described());
  input.value = "5"; input.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(msg.textContent, "");
  assert.equal(described(), false);
});

test("C-12: Tippziele mindestens 24 px", () => {
  assert.match(css, /\[data-act="later-remove"\] \{[^}]*width: 24px; height: 24px; min-width: 24px; min-height: 24px;/);
  assert.match(css, /\.seekbar input\[type="range"\] \{[^}]*height: 24px;/);
  assert.match(css, /\.playbar\.player \.seekbar input\[type="range"\] \{[^}]*height: 24px;/);
  assert.match(css, /\.goal-view label\.check \{[^}]*min-height: 24px;/);
  assert.match(css, /:where\(#settings-form label\.check:has\(> input\[type="radio"\]\)\) \{ min-height: 24px;/); // ohne Gewicht (N-7)
});

test("B-7: die Zeile «Neue Lektion zu …» kürzt nur die Beschriftung, die Eingabe erhält das ganze Thema", async () => {
  const app = await boot(), { q, win } = app;
  await waitFor(() => q("#map-search"));
  const long = "a".repeat(180);
  q("#map-search").focus(); type(win, q("#map-search"), long);
  const row = q("#map-suggest li.suggest-new");
  assert.equal(row.textContent, `Neue Lektion zu «${"a".repeat(120)}…»`);
  row.click();
  assert.equal(q("#new-topic").value, long);
});

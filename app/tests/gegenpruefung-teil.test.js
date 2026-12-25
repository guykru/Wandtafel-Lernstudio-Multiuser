// Meldung Guy, 24.12.2026 (Lektion «Fusionskraftwerk»): 38 von 39 Aussagen geprüft, eine Quelle nach drei Versuchen nicht lesbar. Das Abzeichen sagte
// «nicht gegengeprüft», der Kasten «noch in Prüfung», obwohl nichts mehr lief, und die Striche zählten Schritte statt Aussagen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson } from "../src/schema.js";
import { claimsPrint, crossItems } from "../src/crosscheck-apply.js";
import { startApp } from "../src/app.js";
import { shareHtml, DEFAULT_LABELS } from "../src/share.js";
import { sourcesPart } from "../src/lesson-links.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const NOW = new Date("2026-12-24T12:00:00Z"), D = "2026-12-24", PART = "Recherchiert · 2 von 3 geprüft";
const SRC = { title: "Amt", url: "https://www.bag.admin.ch/k", kind: "vendor", grade: "primary", authority: true, supports: [1] };
const claim = (n, more) => ({ text: `Das Amt nennt ${n} mg.`, cites: [{ url: SRC.url, quote: "Bis zu 400 mg am Tag.", ...(n === 200 ? {} : { firm: true }) }], ...more });
const lesson = () => { const l = sampleLesson();
  return validateLesson({ ...l, id: "l1", language: "de", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [SRC],
    crossCheck: { at: D, checked: 2, confirmed: 2, weakened: 0, removed: 0 }, steps: l.steps.map((s, i) => (i ? s
      : { ...s, claims: [claim(400, { checked: D }), claim(200, { checked: D }), claim(300, { cross: "unreachable" })] })) }).lesson; };
async function boot(status) {
  const db = fakeDb(), l = lesson(); db.data.set("lessons/l1", l);
  db.data.set("settings/crosscheck", { task: "trig_crossAAAA11", on: true });
  db.data.set("crosscheck/l1", { lessonId: "l1", status, createdAt: `${D}T11:00:00Z`, startedAt: `${D}T11:59:00Z`, asOf: D, print: claimsPrint(l), items: crossItems(l), tries: 2 });
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, lastBackup: "2026-12-23" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" }), $ = (q) => win.document.querySelector(q); win.localStorage.setItem("wandtafel.crossTask", "trig_crossAAAA11"); // schon bestätigt (A-5)
  await startApp({ claude: { use: async (n) => ({ db, mcp: { callTool: async () => ({}) } })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  await waitFor(() => $('svg.map [data-id="l1"]'));
  return { win, $, node: () => $('svg.map [data-id="l1"]'), open: () => $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })) };
}

test("aufgegeben: Karte, Abzeichen und Kasten nennen den wahren Stand, nirgends «nicht gegengeprüft» oder «in Prüfung»", async () => {
  const app = await boot("gave_up");
  await waitFor(() => app.node().querySelector(".check-mark text")?.textContent === "2/3 geprüft");
  assert.match(app.node().getAttribute("aria-label"), /– recherchiert · 2 von 3 geprüft$/);
  app.open(); const badge = () => app.$(".lesson-meta > .badge");
  await waitFor(() => badge()?.textContent === PART); assert.ok(badge().classList.contains("pending"), "kein Haken");
  await waitFor(() => /1 nicht geprüft/.test(app.$("#sources")?.textContent ?? "")); const box = app.$("#sources").textContent;
  assert.match(box, /Nicht geprüft: Schritt 1/);
  assert.match(box, /2 von 2 Aussagen an der Quelle bestätigt\. 1 Aussage nach 3 Versuchen nicht geprüft\./);
  assert.doesNotMatch(box, /in Prüfung/i);
  const claims = app.$("details.claims").textContent; assert.match(claims, /1 nicht geprüft/); assert.doesNotMatch(claims, /in Prüfung/i);
});
test("läuft noch: Abzeichen und Kasten sagen weiterhin «läuft» und «in Prüfung»", async () => {
  const app = await boot("working"); app.open();
  await waitFor(() => app.$(".lesson-meta > .badge")?.textContent === "Recherchiert · Gegenprüfung läuft");
  assert.match(app.$("#sources").textContent, /1 Aussage noch in Prüfung\./);
});
test("Striche: ein Balken nach Aussagen, Anteile wie die Zahlen darunter", () => {
  const doc = makeDom("<!DOCTYPE html><body></body>").document, l = lesson();
  const h = (tag, a = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(a)) if (k === "text") n.textContent = v; else n.setAttribute(k === "class" ? "class" : k, v);
    n.append(...kids.filter(Boolean)); return n; };
  const bars = [...sourcesPart(h, l.sources, { steps: l.steps, sourceType: l.sourceType, lesson: l }).querySelectorAll(".src-cover .src-steps > i")];
  assert.deepEqual(bars.map((b) => [b.getAttribute("class"), b.getAttribute("style")]), [["trust-ok", "flex-grow: 1"], ["trust-unsure", "flex-grow: 1"], ["trust-wait", "flex-grow: 1"]]);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  for (const c of ["new", "wait"]) assert.match(css, new RegExp(`\\.sources \\.src-steps > i\\.trust-${c} \\{`));
});
test("Geteilte Datei nennt die Zahl; Englisch übersetzt", () => {
  const badge = (labels) => /<span class="badge">([^<]*)</.exec(shareHtml({ lesson: lesson(), labels }))[1], en = (t) => lookup(new Map(EN), EN_PATTERNS, t);
  assert.ok(badge().startsWith(PART)); assert.ok(badge({ partly: en(DEFAULT_LABELS.partly) }).startsWith("Researched · 2 of 3 checked"));
  for (const [de, want] of [[PART, "Researched · 2 of 3 checked"], ["2/3 geprüft", "2/3 checked"], ["Lektion A – recherchiert · 2 von 3 geprüft", "Lektion A – researched · 2 of 3 checked"],
    ["1 nicht geprüft", "1 not checked"], ["nicht geprüft:", "not checked:"], ["Nicht geprüft: Schritt 1, 4", "Not checked: step 1, 4"],
    ["1 Aussage nach 3 Versuchen nicht geprüft.", "1 claim(s) not checked after 3 attempts."], ["2 Aussagen nicht geprüft.", "2 claim(s) not checked."]]) assert.equal(en(de), want, de);
});

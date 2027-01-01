// Befunde der fünfzehnten Prüfung (1.1.2027, drei Prüfer): doppelt gezählte Quellen, Datum der Gegenprüfung, englischer Text, Fokusring, Überschriften.
// Sperrliste (A-1), Plattformen bei Kindern (A-3) und unsichtbare Zeichen (A-4) stehen in tests/sicherheit.test.js.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { independentCount, siteOf } from "../src/source-trust.js";
import { createCrossCheck } from "../src/crosscheck-run.js";
import { createStore } from "../src/store.js";
import { validateLesson, coverage } from "../src/schema.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { buildPractice } from "../src/practice-view.js";
import { startApp } from "../src/app.js";
import { fakeDb, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

// ---------- A-2 ----------
const count = (a, b, ta = "", tb = ta) => independentCount([{ url: a, title: ta, kind: "vendor" }, { url: b, title: tb, kind: "vendor" }], { offices: true });
test("A-2: Nebenadressen desselben Herstellers zählen als eine Quelle", () => {
  for (const [a, b] of [["https://cloud.google.com/spanner/docs/x", "https://blog.google/products/x"], ["https://cloud.google.com/x", "https://research.google/blog/x"],
    ["https://blog.google/x", "https://deepmind.google/y"], ["https://aws.amazon.com/x", "https://www.amazon.science/blog/x"],
    ["https://about.fb.com/news/x", "https://www.meta.com/x"], ["https://www.facebook.com/business/x", "https://ai.meta.com/x"]]) assert.equal(count(a, b), 1, `${a} + ${b}`);
});
test("A-2: GitHub-Organisation und github.io zählen mit dem Hersteller, wenn der Name passt; fremde Konten nicht", () => {
  const ms = "https://learn.microsoft.com/en-us/fslogix/overview";
  for (const [a, b] of [[ms, "https://github.com/MicrosoftDocs/fslogix-docs/blob/main/overview.md"], [ms, "https://microsoft.github.io/x"], [ms, "https://github.com/Azure/x"],
    [ms, "https://raw.githubusercontent.com/MicrosoftDocs/x/main/a.md"], ["https://aws.amazon.com/x", "https://github.com/aws-samples/x"],
    ["https://docs.citrix.com/x", "https://github.com/citrix/x"], ["https://www.hashicorp.com/x", "https://github.com/hashicorp/terraform"],
    ["https://www.nvidia.com/x", "https://nvidia.github.io/x"], ["https://github.com/projekt/a", "https://projekt.github.io/b"]]) assert.equal(count(a, b), 1, `${a} + ${b}`);
  for (const [a, b] of [[ms, "https://github.com/torvalds/linux"], [ms, "https://jemand.github.io/x"], [ms, "https://github.com/microsofthasser/x"], [ms, "https://github.com/about"],
    ["https://docs.citrix.com/x", "https://github.com/MicrosoftDocs/x"], ["https://a.github.io/x", "https://b.github.io/y"]]) assert.equal(count(a, b), 2, `${a} + ${b}`);
});
test("A-2: ein fremdes GitHub-Konto hängt nicht über das Konto des Herstellers an ihm", () => {
  const urls = ["https://learn.microsoft.com/x", "https://github.com/MicrosoftDocs/x", "https://github.com/torvalds/linux"];
  assert.equal(independentCount(urls.map((url) => ({ url }))), 2); assert.equal(independentCount(urls.slice(1).map((url) => ({ url }))), 1, "nur GitHub: wie bisher eine");
});
const NEJM = "https://www.nejm.org/doi/full/10.1056/NEJMoa2034577", PM = "https://pubmed.ncbi.nlm.nih.gov/33301246/";
const TITLE = "Safety and Efficacy of the BNT162b2 mRNA Covid-19 Vaccine";
test("A-2: Europe PMC, ResearchGate und Semantic Scholar sind Sammelstellen wie PubMed: es zählt die Arbeit", () => {
  assert.equal(count("https://europepmc.org/article/MED/33301246", PM), 1); assert.equal(count("https://europepmc.org/abstract/med/33301246", PM), 1);
  assert.equal(count("https://europepmc.org/article/PMC/PMC7745181", "https://pmc.ncbi.nlm.nih.gov/articles/PMC7745181/"), 1);
  assert.equal(count("https://europepmc.org/articles/PMC7745181", "https://europepmc.org/article/MED/11111111"), 2, "zwei Arbeiten");
  assert.equal(count("https://www.researchgate.net/publication/1000001_A", "https://www.researchgate.net/publication/1000002_B"), 2, "zwei Arbeiten");
  assert.equal(count("https://www.researchgate.net/profile/X", "https://www.researchgate.net/publication/1000002_B/figures"), 2);
  const s2 = "https://www.semanticscholar.org/paper/", h = "0123456789abcdef0123456789abcdef01234567";
  assert.equal(count(`${s2}Titel/${h}`, `${s2}${h}`), 1); assert.equal(count(`${s2}${h}`, `${s2}${h.replace("0", "f")}`), 2);
});
test("A-2: dieselbe Arbeit beim Verlag und in einer Sammelstelle zählt einmal (gleicher Titel)", () => {
  for (const [a, b] of [[NEJM, PM], [PM, "https://pmc.ncbi.nlm.nih.gov/articles/PMC7745181/"], [NEJM, "https://www.semanticscholar.org/paper/0123456789abcdef0123456789abcdef01234567"],
    ["https://www.sciencedirect.com/science/article/pii/S0092867420300013", "https://doi.org/10.1016/j.cell.2020.01.001"],
    ["https://arxiv.org/abs/1706.03762", "https://openreview.net/forum?id=abc"]]) {
    assert.equal(count(a, b, TITLE), 1, `${a} + ${b}`);
    assert.equal(count(a, b, TITLE, "Waning Immunity after the BNT162b2 Vaccine in Israel"), 2, `andere Arbeit: ${a} + ${b}`);
  }
  assert.equal(count(NEJM, PM, `${TITLE} | NEJM`, `${TITLE}. - PubMed`), 1, "Name der Seite hinter dem Titel");
  assert.equal(count(NEJM, PM, TITLE, `${TITLE} in Adolescents`), 2, "längerer Titel: andere Arbeit");
  assert.equal(count(NEJM, "https://www.researchgate.net/publication/347000000_Safety_and_Efficacy_of_the_BNT162b2_mRNA_Covid-19_Vaccine", TITLE, "ResearchGate"), 1);
  assert.equal(count(PM, "https://pubmed.ncbi.nlm.nih.gov/22222222/", "Editorial"), 2, "kurzer Titel, zwei Kennungen: zwei Arbeiten");
});
test("A-2, Gegenprobe: gewollt unabhängige Paare bleiben zwei, auch mit gleichem Titel", () => {
  for (const [a, b] of [["https://www.cdc.gov/x", "https://www.nih.gov/x"], ["https://www.bag.admin.ch/x", "https://www.bfs.admin.ch/x"],
    ["https://www.nature.com/articles/x", "https://www.science.org/y"], ["https://learn.microsoft.com/x", "https://docs.citrix.com/y"]]) assert.equal(count(a, b, "Schlaf"), 2, `${a} + ${b}`);
});
test("A-2: Proofpoint-Hülle: dieselbe Seite direkt und verpackt ist eine Quelle", () => {
  const v2 = "https://urldefense.proofpoint.com/v2/url?u=https-3A__www.iaea.org_news_kern-2Dfusion&d=DwMF", v3 = "https://urldefense.com/v3/__https://www.iaea.org/news__;!!abc$";
  for (const u of [v2, v3]) { assert.equal(siteOf(u), "iaea.org"); assert.equal(count(u, "https://www.iaea.org/x"), 1); }
});

// ---------- B-1 ----------
const D1 = "2026-12-25", D2 = "2026-12-26", TASK = "trig_crossAAAA11", T1 = "Der Reaktor misst 30 Meter.", T2 = "Die Anlage steht seit 2015 in Betrieb.";
const A = { title: "a", url: "https://www.ipp.mpg.de/a", kind: "science", supports: [1] }, B = { ...A, title: "b", url: "https://www.iaea.org/a" };
test("B-1: trägt das zweite Ergebnis ein früheres Datum, bleibt das spätere stehen; die erste Aussage gilt weiter als geprüft", async () => {
  const base = sampleLesson(), claim = (text) => ({ text, cites: [A, B].map((x) => ({ url: x.url, quote: "Stelle der Recherche zum Reaktor." })) });
  const lesson = validateLesson({ ...base, id: "l1", language: "de", status: "researched", sourceType: "research", asOf: D1, trust: 2, sources: [A, B],
    steps: base.steps.map((s, i) => (i ? s : { ...s, lines: [{ ...s.lines[0], text: `${T1} ${T2}` }], claims: [T1, T2].map(claim) })) }).lesson;
  const db = fakeDb(), now = { t: Date.parse(`${D2}T08:00:00Z`) }, mem = new Map([["wandtafel.crossTask", TASK]]);
  db.data.set("settings/crosscheck", { task: TASK, on: true }); db.data.set("lessons/l1", lesson);
  const les = () => validateLesson(db.data.get("lessons/l1")).lesson;
  const cross = createCrossCheck({ store: createStore(db, { now: () => new Date(now.t) }), now: () => now.t, timers: { set: () => 0, clear() {} }, onChange() {}, usage: null,
    win: { localStorage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) } }, mcp: { callTool: async () => ({}) }, lessons: () => [les()] });
  const answer = async (at, items) => { const e = db.data.get("crosscheck/l1");
    db.data.set("crosscheck/l1", { ...e, status: "done", result: { at, print: e.print, items } }); now.t += 60000; await cross.update(false); };
  const got = (s) => ({ url: s.url, quote: "Der Reaktor misst laut dieser Stelle genau 30 Meter.", firm: false }), shut = (s) => ({ url: s.url, quote: "", firm: false, unread: true });
  const item = (k, verdict, of) => ({ step: 0, k, verdict, cites: [A, B].map(of), tentative: false, contradicted: false });
  await cross.check("l1"); await answer(D2, [item(0, "confirmed", got), item(1, "unreachable", shut)]);
  assert.equal(les().crossCheck.at, D2);
  await cross.check("l1"); await answer(D1, [item(1, "confirmed", got)]);
  assert.equal(les().crossCheck.at, D2, "das spätere Datum bleibt");
  assert.deepEqual(les().steps[0].claims.map((c) => c.checked), [D2, D1]);
  const { ok, wait } = coverage(les()).claims; assert.deepEqual({ ok, wait }, { ok: 2, wait: 0 });
});

// ---------- B-2 ----------
test("B-2: der Gruppenname «Wenn–dann-Plan» ist übersetzt", () => {
  assert.equal(lookup(EN, EN_PATTERNS, "Wenn–dann-Plan"), "If–then plan");
  assert.ok(lookup(EN, EN_PATTERNS, "Wandtafel"), "auch die verborgene Überschrift (C-2)");
});

// ---------- C-1 ----------
test("C-1: gewählter Zeitraum im Verbrauch: der Ring nach innen hat die Farbe der Schrift, nicht jene des Grunds", () => {
  const ring = '#usage .usage-range button[aria-pressed="true"]:focus-visible', at = css.indexOf(`${ring} {`);
  assert.ok(at > css.indexOf("#usage .usage-range button:focus-visible"), "nach der allgemeinen Regel");
  assert.match(css.slice(at, css.indexOf("}", at)), /outline-color:\s*var\(--accent-ink\)/);
});

// ---------- C-2 ----------
// Jede Überschrift höchstens eine Stufe tiefer als die vorige
const levels = (root) => [...root.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((e) => !e.closest("[hidden]")).map((e) => Number(e.tagName[1]));
const jumps = (list) => list.filter((n, i) => i && n > list[i - 1] + 1);
for (const mapHeader of ["compact", "full"]) test(`C-2: Wandtafel (Kopf ${mapHeader}) ohne Sprung in den Überschriften, mit verborgener H2`, async () => {
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { autoPlay: false, voice: "off", purpose: "learn", mapHeader });
  const { document } = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document, now: () => new Date("2027-01-01T10:00:00"), wait: noWait });
  await waitFor(() => document.querySelector("#week h3"));
  const h2 = document.querySelectorAll("#view h2"); assert.equal(h2.length, 1); assert.equal(h2[0].textContent, "Wandtafel"); assert.ok(h2[0].classList.contains("sr-only"));
  const list = levels(document.body); assert.ok(list.length > 2); assert.deepEqual(jumps(list), [], list.join(" "));
});
test("C-2: «In der Praxis» nutzt H3 (unter der H2 der Lektion), Grösse und Abstand unverändert", () => {
  const { document } = makeDom("<!DOCTYPE html><body></body>");
  const box = buildPractice(document, { practice: { requirements: ["R."], pitfalls: [{ symptom: "S", cause: "", fix: "" }], guide: [] } });
  assert.deepEqual(levels(box), [3, 3, 3]); assert.match(css, /\.practice h3 \{ margin: 14px 0 4px; font-size: 0\.95rem; \}/);
});

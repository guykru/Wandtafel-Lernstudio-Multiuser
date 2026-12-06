// Propaganda und Desinformation aus der Recherche fernhalten (Wunsch Guy, 6.12.2026):
// Sperrliste, eigene Listen, zwei unabhängige Belege («unsicher»), Warnzeichen im Task-Text, Ampel und Protokoll.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateLesson, isProof, blockedSource, coverage } from "../src/schema.js";
import { parseHosts, setOwnLists, ownLists, siteOf, stepLevels, cleanExcluded, mergeExcluded, sourceLevel, PROPAGANDA, blockKind } from "../src/source-trust.js";
import { sourcesPart, sourceMeta } from "../src/lesson-links.js";
import { trustFields } from "../src/trust-settings.js";
import { createStore, DEFAULT_SETTINGS } from "../src/store.js";
import { makeDom } from "./dom.js";
import { sampleLesson } from "./helpers.js";
import { fakeDb } from "./fakes.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const mk = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else el.setAttribute(k, v); }
  for (const c of kids) if (c) el.append(c); return el; };
const reset = () => setOwnLists({});
const text = (n) => n?.textContent ?? "";

test("Sperrliste: Propaganda- und Desinformationsseiten zählen nie als Beleg, auch nicht als Unterseite oder archivierte Kopie", () => {
  reset();
  for (const u of ["https://rt.com/news/1", "https://de.rt.com/x", "https://www.infowars.com/a", "https://web.archive.org/web/2026/https://sputniknews.com/a"]) {
    assert.equal(blockedSource(u), true, u); assert.equal(isProof({ url: u }), false, u);
  }
  assert.equal(blockedSource("https://learn.microsoft.com/a"), false);
  assert.equal(blockedSource("https://smart.com/a"), false, "nur die Domain selbst und ihre Unterseiten");
  assert.equal(blockKind("https://rt.com/a"), "propaganda"); assert.equal(blockKind("https://en.wikipedia.org/wiki/A"), "forum");
  assert.ok(PROPAGANDA.every((h) => parseHosts(h)[0] === h), "jede feste Adresse ist ein gültiger Hostname");
});

test("Eigene Listen: nur gültige Hostnamen, ohne https:// und www., höchstens 50, ohne Doppelte", () => {
  assert.deepEqual(parseHosts("https://www.Example.com/pfad?x=1\ncitrix.com, citrix.com;  user@böse\nlocalhost 10.0.0.1 a..b <script>"), ["example.com", "citrix.com"]);
  assert.equal(parseHosts(Array.from({ length: 80 }, (_, i) => `a${i}.ch`).join("\n")).length, 50);
  assert.deepEqual(parseHosts(null), []); assert.deepEqual(parseHosts(42), []);
});

test("Eigene Sperrliste gilt sofort für Belege; in beiden Listen gewinnt «Nie verwenden», die feste Sperrliste bleibt", () => {
  setOwnLists({ blockHosts: "beispiel-blog.ch\nboth.ch", trustHosts: "both.ch\nrt.com\ngut.ch" });
  assert.equal(isProof({ url: "https://www.beispiel-blog.ch/a" }), false);
  assert.equal(blockKind("https://beispiel-blog.ch/a"), "own");
  assert.deepEqual(ownLists().trust, ["gut.ch"]);
  assert.equal(isProof({ url: "https://rt.com/a" }), false);
  reset();
  assert.equal(isProof({ url: "https://www.beispiel-blog.ch/a" }), true);
});

test("Herausgeber: Unterseiten desselben Hauses sind nicht unabhängig", () => {
  assert.equal(siteOf("https://learn.microsoft.com/a"), siteOf("https://support.microsoft.com/b"));
  assert.equal(siteOf("https://www.bbc.co.uk/a"), "bbc.co.uk");
  assert.notEqual(siteOf("https://a.example.org/x"), siteOf("https://b.example.net/x"));
});

test("Ampel je Schritt: zwei unabhängige Quellen oder die Primärquelle = belegt, eine andere allein = unsicher, keine = nicht belegt", () => {
  const src = [
    { url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] },
    { url: "https://blog-a.ch/x", kind: "expert", supports: [2, 3] },
    { url: "https://blog-b.ch/y", kind: "expert", supports: [3] },
    { url: "https://www.blog-a.ch/z", kind: "expert", supports: [4] }, { url: "https://blog-a.ch/zz", kind: "expert", supports: [4] }
  ];
  assert.deepEqual(stepLevels(src, [0, 1, 2, 3, 4]).map((x) => x.level), ["ok", "unsure", "ok", "unsure", "open"]);
  assert.deepEqual(stepLevels(src, [0, 1, 2]).map((x) => x.n), [1, 1, 2]);
});

test("Umstrittenes Thema: auch die Primärquelle braucht eine zweite, unabhängige", () => {
  const src = [{ url: "https://regierung.example/a", kind: "vendor", supports: [1, 2] }, { url: "https://redaktion.example.org/b", kind: "press", supports: [2] }];
  assert.deepEqual(stepLevels(src, [0, 1], { contested: true }).map((x) => x.level), ["unsure", "ok"]);
});

test("coverage: liefert die Ampel; gesperrte Quellen zählen nicht mit", () => {
  reset();
  const l = sampleLesson(); l.status = "researched"; l.sourceType = "research";
  l.sources = [{ title: "A", url: "https://example.org/a", kind: "expert", supports: [1] }, { title: "RT", url: "https://rt.com/a", kind: "press", supports: [1, 2] }];
  const v = validateLesson(l).lesson, cov = coverage(v);
  assert.equal(v.sources[1].blocked, true); assert.equal(v.sources[1].kind, "");
  assert.equal(cov.levels[0].level, "unsure"); assert.equal(cov.levels[1].level, "open");
});

test("Lektion: Protokoll bleibt bereinigt erhalten (nur Hostname, feste Gründe, höchstens 20), «contested» nur als true", () => {
  const l = sampleLesson(); l.status = "researched"; l.sourceType = "research"; l.contested = "ja";
  l.sources = [{ title: "A", url: "https://example.org/a", kind: "vendor" }];
  l.excluded = [{ url: "https://www.kampagne.example/artikel?x=1", title: "Titel‮", reason: "campaign", note: "  Kein\nImpressum. " }, { url: "http://unsicher.example/a", reason: "ad" }, { url: "https://kampagne.example/zwei", reason: "ad" },
    { url: "https://x.example/a", reason: "erfunden" }, "unsinn", null, ...Array.from({ length: 40 }, (_, i) => ({ url: `https://s${i}.example/a`, reason: "emotional" }))];
  const v = validateLesson(l).lesson;
  assert.equal(v.contested, undefined);
  assert.equal(v.excluded.length, 20);
  assert.deepEqual(v.excluded[0], { host: "kampagne.example", title: "Titel", reason: "campaign", note: "Kein Impressum." });
  assert.equal(v.excluded[1].host, "x.example"); assert.equal(v.excluded[1].reason, "other");
  assert.deepEqual(validateLesson(v).lesson.excluded, v.excluded, "ein zweites Einlesen ändert nichts");
  assert.equal(validateLesson({ ...l, contested: true }).lesson.contested, true);
  assert.equal(validateLesson({ ...l, excluded: [] }).lesson.excluded, undefined);
});

test("Protokoll zusammenlegen: neue Einträge zuerst, je Seite einer", () => {
  const old = cleanExcluded([{ url: "https://alt.example/a", reason: "ad" }, { url: "https://beide.example/a", reason: "ad" }]);
  const m = mergeExcluded([{ url: "https://beide.example/b", reason: "propaganda" }, { url: "https://neu.example/b", reason: "emotional" }], old);
  assert.deepEqual(m.map((x) => [x.host, x.reason]), [["beide.example", "propaganda"], ["neu.example", "emotional"], ["alt.example", "ad"]]);
});

test("Quellen der Lektion: Ampel-Zeile, unsichere und offene Schritte, Punkt je Quelle mit Text, Protokoll ohne Link", () => {
  setOwnLists({ trustHosts: "blog-a.ch" });
  const w = makeDom(), doc = w.document, h = mk(doc);
  const steps = [{}, {}, {}];
  const sources = [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] }, { title: "Blog", url: "https://blog-a.ch/x", kind: "expert", supports: [2] },
    { title: "RT", url: "https://rt.com/a", kind: "", blocked: true, supports: [3] }];
  const box = sourcesPart(h, sources, { steps, sourceType: "research", excluded: [{ host: "kampagne.example", title: "T", reason: "campaign", note: "Kein Impressum." }] });
  doc.body.appendChild(box);
  assert.match(text(box.querySelector(".src-level-sum")), /1 belegt · 1 unsicher · 1 nicht belegt/);
  assert.match(text(box.querySelector(".src-unsure")), /Unsicher \(nur eine Quelle\): Schritt 2/);
  assert.match(text(box.querySelector(".src-open")), /Nicht belegt: Schritt 3/);
  const items = [...box.querySelectorAll("details > ul > li")];
  assert.match(text(items[0].querySelector(".sr-only")), /Glaubwürdigkeit hoch/);
  assert.match(text(items[1]), /deine Vertrauensliste/); assert.match(text(items[1].querySelector(".sr-only")), /Glaubwürdigkeit hoch/);
  assert.match(text(items[2]), /kein Beleg: Propaganda-Sperrliste/); assert.equal(items[2].querySelector("a"), null, "kein Link auf eine Propaganda-Seite"); assert.ok(items[0].querySelector("a")); assert.match(text(items[2].querySelector(".sr-only")), /zählt nicht als Beleg/);
  const ex = box.querySelector(".src-excluded");
  assert.match(text(ex.querySelector("summary")), /^1 Quelle ausgeschlossen$/);
  assert.match(text(ex), /kampagne\.example · Kampagne oder Lobby-Seite/); assert.match(text(ex), /Kein Impressum\./);
  assert.equal(ex.querySelector("a"), null, "kein Link auf eine ausgeschlossene Seite");
  assert.equal(sourceLevel({ url: "https://x.example/a", kind: "press" }), "mid");
  assert.match(sourceMeta({ url: "https://rt.com/a", blocked: true }, {}), /Propaganda-Sperrliste/);
  reset();
});

test("Ältere Lektion ohne «supports» und ohne Protokoll: keine Ampel-Zeile, kein Protokoll", () => {
  const h = mk(makeDom().document);
  const box = sourcesPart(h, [{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor" }], { steps: [{}], sourceType: "research" });
  assert.equal(box.querySelector(".src-levels"), null); assert.equal(box.querySelector(".src-excluded"), null);
});

test("Einstellungen: Felder «Immer vertrauen» und «Nie verwenden» räumen beim Ändern auf und zeigen die feste Liste", () => {
  const window = makeDom(), h = mk(window.document);
  const f = trustFields(h, { trustHosts: "citrix.com", blockHosts: "" });
  const [trust, block] = f.box.querySelectorAll("textarea");
  assert.equal(trust.value, "citrix.com");
  block.value = "https://www.boese.example/pfad\nkein host"; block.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert.equal(block.value, "boese.example");
  assert.deepEqual(f.read(), { trustHosts: "citrix.com", blockHosts: "boese.example" });
  assert.match(text(f.box.querySelector("#set-fixed-block summary")), new RegExp(`${PROPAGANDA.length} Propaganda`));
  assert.ok(trust.labels?.length || trust.closest("label"), "jedes Feld hat eine Beschriftung");
});

test("Aufträge mit Recherche tragen die eigenen Listen; Website und PDF nicht; fremde Werte im Auftrag zählen nicht", async () => {
  const store = createStore(fakeDb());
  await store.saveSettings({ ...DEFAULT_SETTINGS, trustHosts: "gut.ch", blockHosts: "boese.example" });
  const a = await store.enqueue({ type: "research", topic: "T", trusted: ["rt.com"], avoid: [] });
  const b = await store.enqueue({ type: "url", topic: "T", url: "https://example.org/a" });
  const q = Object.fromEntries((await store.listQueue()).map((x) => [x.id, x]));
  assert.deepEqual(q[a].trusted, ["gut.ch"]); assert.deepEqual(q[a].avoid, ["boese.example"]);
  assert.equal(q[b].trusted, undefined); assert.equal(q[b].avoid, undefined);
  await store.saveSettings({ ...DEFAULT_SETTINGS });
  const c = await store.enqueue({ type: "check", topic: "T", lessonId: "x" });
  const q2 = (await store.listQueue()).find((x) => x.id === c);
  assert.equal(q2.trusted, undefined); assert.equal(q2.avoid, undefined);
  reset();
});

test("Task-Text: Propaganda ausschliessen, Warnzeichen, eigene Listen, zwei unabhängige Belege, Protokoll", () => {
  assert.match(prompt, /Propaganda und Desinformation/);
  assert.match(prompt, /staatlich gelenkte Propaganda-Medien/);
  for (const w of ["emotionale, abwertende oder alarmierende Sprache", "kein Impressum", "ohne nachprüfbare Primärquelle", "Kampagnen-Muster", "Advertorial"]) assert.ok(prompt.includes(w), w);
  assert.match(prompt, /Liste "avoid" des Eintrags/); assert.match(prompt, /Liste "trusted" des Eintrags/); assert.match(prompt, /"avoid" geht vor/);
  assert.match(prompt, /Zwei unabhängige Belege/); assert.match(prompt, /"contested": true/); assert.match(prompt, /«unsicher»/);
  assert.match(prompt, /"excluded"/);
  for (const r of ["propaganda", "campaign", "ad", "emotional", "anonymous", "unsourced", "listed", "other"]) assert.ok(prompt.includes(`"${r}"`), r);
  assert.match(prompt, /du rufst wegen ihnen keine Seite ab/);
});

test("Englische Oberfläche: die neuen Texte sind übersetzt", () => {
  const has = (t) => EN.has(t) || EN_PATTERNS.some(([re]) => re.test(t));
  for (const t of ["Quellen der Recherche", "Immer vertrauen (zählt wie ein renommierter Fachblog)", "Nie verwenden (zählt nie als Beleg)", "kein Beleg: Propaganda-Sperrliste", "kein Beleg: deine Sperrliste",
    "deine Vertrauensliste", "3 belegt", "1 unsicher", "2 nicht belegt", "Unsicher (nur eine Quelle): Schritt 2, 3", "Nicht belegt: Schritt 4", "1 Quelle ausgeschlossen", "4 Quellen ausgeschlossen",
    "Propaganda oder Desinformation", "Kampagne oder Lobby-Seite", "Werbung als Bericht", "emotionale, einseitige Sprache", "ohne Autorin, Autor oder Impressum", "Behauptungen ohne Beleg", "auf deiner Sperrliste", "nicht vertrauenswürdig",
    "Glaubwürdigkeit hoch:", "Glaubwürdigkeit mittel:", "zählt nicht als Beleg:", "Gilt für Recherchen ab jetzt. Eine Adresse pro Zeile, z. B. citrix.com (höchstens 50).", `Immer gesperrt (${PROPAGANDA.length} Propaganda- und Desinformationsseiten)`]) assert.ok(has(t), t);
});

test("Prüfung («check»): das Protokoll der Prüfung kommt zum bisherigen der Lektion; ohne Protokoll bleibt das bisherige", async () => {
  reset();
  const NOW = new Date("2026-12-06T11:00:00Z"), res = (excluded) => ({ checkedAt: "2026-12-06", issues: [], requirements: [], pitfalls: [], sources: [{ title: "Doku", url: "https://learn.microsoft.com/avd", kind: "vendor", supports: ["issues"] }], ...(excluded ? { excluded } : {}) });
  const db = fakeDb(), s = createStore(db, { now: () => NOW });
  db.data.set("lessons/l1", { ...sampleLesson(), id: "l1", sourceType: "research", status: "researched", asOf: "2026-12-01", sources: [{ title: "A", url: "https://example.org/a", kind: "vendor" }], excluded: [{ host: "alt.example", title: "", reason: "ad" }] });
  db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", status: "done", result: res([{ url: "https://neu.example/x", title: "Neu", reason: "propaganda", note: "Staatsmedium." }]) });
  assert.deepEqual(await s.applyChecks(), ["l1"]);
  assert.deepEqual(db.data.get("lessons/l1").excluded.map((x) => [x.host, x.reason]), [["neu.example", "propaganda"], ["alt.example", "ad"]]);
  db.data.set("queue/q2", { id: "q2", type: "check", lessonId: "l1", status: "done", result: res() });
  await s.applyChecks();
  assert.equal(db.data.get("lessons/l1").excluded.length, 2);
});

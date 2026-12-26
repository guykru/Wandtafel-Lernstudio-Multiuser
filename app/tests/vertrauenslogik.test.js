// Neue Vertrauenslogik der Quellen (Entscheid Guy, 23.12.2026): je Aussage bewertet, nach Art der Evidenz, mit Belegstelle und Gegenprüfung.
// Massstab Guy: In einer Lektion darf nichts Falsches stehen; noch nicht Erwiesenes darf vorkommen, muss aber klar so bezeichnet sein.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { claimLevel as rawLevel, claimSummary as rawSummary, stepLevelOf as rawStep, cleanClaims, cleanCrossCheck, cleanGrade, cleanAuthors, RULE, newRule } from "../src/claims.js";
import { independentCount, sourceLevel } from "../src/source-trust.js";
import { validateLesson, coverage, branchLevel } from "../src/schema.js";
import { canSkipRewrite, renewRewrites } from "../src/renew-policy.js";
import { sourcesPart } from "../src/lesson-links.js";
import { claimsPart } from "../src/claims-view.js";
import { sampleLesson } from "./helpers.js";
import { makeDom } from "./dom.js";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const D = "2026-12-24";
const REVIEW = { url: "https://journal.example.org/review", kind: "science", grade: "review" };
const AMT = { url: "https://www.bag.admin.ch/koffein", kind: "vendor", grade: "primary", authority: true };
const STUDY = { url: "https://sleep.example.org/s1", kind: "science", grade: "study", authors: ["Drake, C.", "Roth, T."] };
const STUDY2 = { url: "https://other.example.net/s2", kind: "science", grade: "study", authors: ["Drake, Christopher", "Meier, A."] };
const BLOG1 = { url: "https://blog-a.example.com/x", kind: "expert" }, BLOG2 = { url: "https://blog-b.example.ch/y", kind: "expert" };
const PRE = { url: "https://preprints.example.org/p1", kind: "science", grade: "preprint" };
const cite = (s, quote = "Wörtliche Stelle.") => ({ url: s.url, quote, ...(s.grade === "review" || s.grade === "primary" ? { firm: true } : {}) });
const loose = (s) => ({ url: s.url, quote: "Eine Stelle ohne Wertung." });
// Gegengeprüft (Standard der Tests); ohne "checked" steht eine Aussage «in Prüfung» (eigener Test)
// Mit Gegenprüfung der Lektion am Tag D (sonst gilt kein Prüfdatum: Prüfung PR 285, A2)
const X = { cross: { at: D } };
const claimLevel = (c, s, o = {}) => rawLevel(c, s, { ...X, ...o }), claimSummary = (c, s, o = {}) => rawSummary(c, s, { ...X, ...o });
const stepLevelOf = (c, s, o = {}) => rawStep(c, s, { ...X, ...o });
const lv = (claim, sources, opts) => claimLevel({ checked: D, ...claim }, sources, opts).level;

test("Belegt allein: Übersichtsarbeit oder Primärquelle in eigener Sache; sonst zwei unabhängige Quellen", () => {
  assert.equal(lv({ text: "Koffein besetzt Adenosin-Rezeptoren.", cites: [cite(REVIEW)] }, [REVIEW]), "ok");
  assert.equal(lv({ text: "Das Amt nennt eine Obergrenze.", cites: [cite(AMT)] }, [AMT]), "ok");
  assert.equal(lv({ text: "Ein Fachblog sagt X.", cites: [cite(BLOG1)], checked: D }, [BLOG1]), "one");
  assert.equal(lv({ text: "Zwei Blogs sagen X.", cites: [cite(BLOG1), cite(BLOG2)] }, [BLOG1, BLOG2]), "ok");
  assert.equal(claimLevel({ text: "Zwei Blogs sagen X.", cites: [cite(BLOG1), cite(BLOG2)], checked: D }, [BLOG1, BLOG2]).why, "two");
  assert.deepEqual(RULE.strongGrades, ["review", "primary"], "die Regel steht an einer Stelle");
});

test("Schärferer Wortlaut (Guy, 23.12.2026 23:53): (a) und (b) nur, wo die Belegstelle es selbst trägt; ein Widerspruch hebt «belegt» auf", () => {
  assert.equal(claimLevel({ text: "Wirkt gut.", cites: [loose(REVIEW)], checked: D }, [REVIEW]).level, "one", "Übersicht ohne «gut gesichert»: eine Quelle");
  assert.equal(claimLevel({ text: "Das Produkt ist sicherer.", cites: [loose(AMT)], checked: D }, [AMT]).level, "one", "Wirkung, Sicherheit: Angabe dieser Stelle");
  assert.equal(claimLevel({ text: "X.", cites: [cite(REVIEW)], contradicted: true, checked: D }, [REVIEW]).why, "contradicted");
  assert.equal(claimLevel({ text: "X.", cites: [cite(BLOG1), cite(BLOG2)], contradicted: true, checked: D }, [BLOG1, BLOG2]).level, "one");
  assert.equal(RULE.firmCite, true);
  assert.equal(cleanClaims([{ text: "X", cites: [{ url: REVIEW.url, quote: "q", firm: "ja" }], contradicted: 1 }], new Set([REVIEW.url]))[0].cites[0].firm, undefined);
});

test("Umstrittenes Thema: eine Stelle über sich selbst ist nie allein belegt", () => {
  assert.equal(lv({ text: "Die Regierung nennt Erfolge.", cites: [cite(AMT)], checked: D }, [AMT], { contested: true }), "one");
  assert.equal(lv({ text: "Die Regierung nennt Erfolge.", cites: [cite(AMT)], checked: D }, [AMT], { contested: false }), "ok");
  assert.equal(lv({ text: "Die Übersicht zeigt X.", cites: [cite(REVIEW)] }, [REVIEW], { contested: true }), "ok", "eine Übersichtsarbeit bleibt belegt");
});

test("Zwei Arbeiten derselben Erst- oder Letztautorin zählen als eine Quelle", () => {
  assert.equal(independentCount([STUDY, STUDY2]), 1);
  assert.equal(lv({ text: "Studien zeigen X.", cites: [cite(STUDY), cite(STUDY2)], checked: D }, [STUDY, STUDY2]), "one");
  assert.equal(independentCount([STUDY, { ...STUDY2, authors: ["Huber, B.", "Meier, A."] }]), 2);
  assert.equal(independentCount([{ ...STUDY, authors: ["Christopher Drake"] }, STUDY2]), 1, "auch «Vorname Nachname»");
});

test("Bundesämter unter admin.ch zählen einzeln, Seiten desselben Amts als eines", () => {
  assert.equal(independentCount([{ url: "https://www.bag.admin.ch/a" }, { url: "https://www.bfs.admin.ch/b" }], { offices: true }), 2);
  assert.equal(independentCount([{ url: "https://www.bag.admin.ch/a" }, { url: "https://www.bfs.admin.ch/b" }]), 1, "alte Lektionen: wie bisher ein Herausgeber (A5)");
  assert.equal(independentCount([{ url: "https://www.admin.ch/gov/x" }, { url: "https://www.bag.admin.ch/b" }], { offices: true }), 1, "Portal und Amt: eines");
  assert.equal(independentCount([{ url: "https://www.admin.ch/gov/x" }, { url: "https://www.bag.admin.ch/b" }, { url: "https://www.bfs.admin.ch/c" }], { offices: true }), 2);
  assert.equal(independentCount([{ url: "https://www.bag.admin.ch/a" }, { url: "https://bag.admin.ch/b" }]), 1);
  assert.equal(independentCount([{ url: "https://www.admin.ch/a" }, { url: "https://www.admin.ch/b" }]), 1);
  assert.equal(independentCount([{ url: "https://www.bfs.admin.ch/a", origin: "https://www.bag.admin.ch/news/1" }, { url: "https://www.bag.admin.ch/news/1" }]), 1, "gibt eines nur das andere wieder");
});

test("Preprint und erste Studie: «noch nicht erwiesen», nur mit dem Hinweis im Satz", () => {
  assert.equal(lv({ text: "Eine neue Arbeit deutet darauf hin, dass X. Erwiesen ist das noch nicht.", cites: [cite(PRE)], checked: D }, [PRE]), "new");
  assert.equal(lv({ text: "Erste Hinweise: X ist so, aber noch nicht erwiesen.", cites: [cite(STUDY)], tentative: true, checked: D }, [STUDY]), "new");
  assert.equal(claimLevel({ text: "X ist so.", cites: [cite(PRE)], checked: D }, [PRE]).why, "nohint", "ohne Hinweis stünde es als Tatsache da");
  assert.equal(lv({ text: "X ist so.", cites: [cite(PRE)], checked: D }, [PRE]), "open");
  assert.equal(lv({ text: "A new preprint suggests X; this is not yet proven.", cites: [cite(PRE)], checked: D }, [PRE]), "new", "englisch (übersetzte Lektion)");
  assert.equal(lv({ text: "Belegt durch die Übersicht und ein Preprint.", cites: [cite(PRE), cite(REVIEW)] }, [PRE, REVIEW]), "ok");
});

test("Ohne Belegstelle oder Quelle nicht belegt; ohne Gegenprüfung nie als geprüft", () => {
  assert.equal(claimLevel({ text: "X.", cites: [{ url: BLOG1.url, quote: "" }] }, [BLOG1]).why, "noquote");
  assert.equal(claimLevel({ text: "X.", cites: [] }, [BLOG1]).why, "nosource");
  assert.equal(lv({ text: "X.", cites: [cite(BLOG1)] }, []), "open", "gesperrte oder fremde Quelle zählt nicht");
  // Gegenprüfung als eigener Task (Guy, 24.12.2026): ohne "checked" ist keine Aussage belegt, sie steht «in Prüfung»
  assert.deepEqual(claimLevel({ text: "Bis 400 mg am Tag.", cites: [cite(AMT)] }, [AMT]), { level: "wait", why: "unchecked" });
  assert.equal(claimLevel({ text: "Zwei Blogs.", cites: [cite(BLOG1), cite(BLOG2)], checked: "2026-02-30" }, [BLOG1, BLOG2]).level, "wait", "kein gültiges Datum");
  assert.equal(lv({ text: "Bis 400 mg am Tag gelten als unbedenklich.", cites: [cite(AMT)] }, [AMT]), "ok");
  assert.equal(claimLevel({ text: "X.", cites: [] }, [BLOG1]).level, "open", "ohne Belegstelle bleibt es «nicht belegt», auch ungeprüft");
});

test("Summe je Schritt und Ampel des Schritts", () => {
  const src = [REVIEW, AMT, STUDY, PRE];
  const claims = [{ text: "A.", cites: [cite(REVIEW)], checked: D }, { text: "B.", cites: [cite(AMT)], checked: D }, { text: "Eine Studie zeigt C.", cites: [cite(STUDY)], checked: D },
    { text: "D deutet darauf hin, erwiesen ist das noch nicht.", cites: [cite(PRE)], checked: D }];
  assert.deepEqual(claimSummary(claims, src), { ok: 2, one: 1, new: 1, wait: 0, open: 0 });
  assert.equal(stepLevelOf(claims, src), "unsure");
  assert.equal(stepLevelOf([claims[0], claims[3]], src), "ok", "klar bezeichnet «noch nicht erwiesen» ist richtig dargestellt");
  assert.equal(stepLevelOf([], src), "open");
  assert.equal(stepLevelOf([{ text: "A.", cites: [cite(REVIEW)] }], src), "unsure", "in Prüfung: noch nicht grün");
  assert.deepEqual(claimSummary([{ text: "A.", cites: [cite(REVIEW)] }], src), { ok: 0, one: 0, new: 0, wait: 1, open: 0 });
  assert.equal(stepLevelOf([claims[0], { text: "E.", cites: [] }], src), "open");
});

test("Bereinigen: Art der Evidenz passt zur Art der Quelle, Autoren kurz, Aussagen nur mit Quellen der Lektion", () => {
  assert.equal(cleanGrade("review", "science"), "review");
  assert.equal(cleanGrade("review", "vendor"), "", "eine Herstellerseite ist keine Übersichtsarbeit");
  assert.equal(cleanGrade("primary", "expert"), "");
  assert.equal(cleanGrade("toString", "science"), "");
  assert.deepEqual(cleanAuthors(["Drake, C.", "", 5, "Roth, T.", "Dritte, X."]), ["Drake, C.", "Roth, T."]);
  const urls = new Set([BLOG1.url]);
  const c = cleanClaims([{ text: " A\u202e  b ", cites: [{ url: BLOG1.url, quote: "x".repeat(900) }, { url: "https://fremd.example/x", quote: "q" }, { url: BLOG1.url, quote: "doppelt" }], checked: "2026-02-30", tentative: "ja" },
    { text: "" }, "kein Objekt", ...Array.from({ length: 20 }, (_, i) => ({ text: `T${i}` }))], urls);
  assert.equal(c.length, 8);
  assert.deepEqual(c[0], { text: "A b", cites: [{ url: BLOG1.url, quote: "x".repeat(400) }] });
  assert.deepEqual(cleanCrossCheck({ at: D, checked: 14, confirmed: 13, removed: 1, weakened: -1 }), { at: D, checked: 14, confirmed: 13, weakened: 0, removed: 1 });
  assert.equal(cleanCrossCheck({ checked: 3 }), null);
});

// Die Aussage steht in den gesprochenen Zeilen des Schritts (A4)
const said = (s, k) => s.lines[k]?.text ?? s.lines[0].text;
const researched = (over = {}) => {
  const l = sampleLesson();
  return { ...l, status: "researched", sourceType: "research", asOf: "2026-12-24", trust: 2, crossCheck: { at: D, checked: 3, confirmed: 3, removed: 1 },
    sources: [{ title: "Übersicht", ...REVIEW, date: "2023", supports: [1, 2] }, { title: "Bundesamt", ...AMT, date: "2026-01-02", supports: [2] }, { title: "Studie", ...STUDY, supports: [2] }],
    steps: l.steps.map((s, i) => ({ ...s, claims: i === 0 ? [{ text: said(s, 0), cites: [cite(REVIEW, "Stelle A im Text")], checked: D }]
      : i === 1 ? [{ text: said(s, 0), cites: [cite(AMT, "Stelle B im Text")], checked: D }, { text: said(s, 1), cites: [cite(STUDY, "Stelle C im Text")], checked: D }] : [] })),
    ...over };
};

test("validateLesson behält Regel, Gegenprüfung, Art der Evidenz, Behörde, Autoren und Aussagen", () => {
  const l = validateLesson(researched()).lesson;
  assert.equal(l.trust, 2); assert.equal(newRule(l), true);
  assert.deepEqual(l.crossCheck, { at: D, checked: 3, confirmed: 3, weakened: 0, removed: 1 });
  assert.equal(l.sources[0].grade, "review"); assert.equal(l.sources[1].authority, true); assert.deepEqual(l.sources[2].authors, ["Drake, C.", "Roth, T."]);
  assert.equal(l.steps[1].claims.length, 2); assert.equal(l.steps[1].claims[0].cites[0].quote, "Stelle B im Text");
  assert.equal(l.steps[2].claims, undefined, "keine leere Liste");
  const old = validateLesson({ ...researched(), trust: undefined, crossCheck: undefined }).lesson;
  assert.equal(old.trust, undefined); assert.equal(old.crossCheck, undefined); assert.equal(newRule(old), false);
  assert.equal(validateLesson({ ...researched(), sourceType: "website" }).lesson.trust, undefined, "nur recherchierte Lektionen");
  const kids = validateLesson({ ...researched(), audience: "kids", sources: [...researched().sources, { title: "Blog", ...BLOG1, supports: [1] }] }).lesson;
  assert.equal(kids.sources.length, 3, "Kinder: nur Hersteller und Wissenschaft"); assert.equal(kids.steps[1].claims[0].cites[0].url, AMT.url, "Belegstelle über die Adresse, nicht über die Stelle in der Liste");
  assert.equal(validateLesson({ ...researched(), sources: [{ ...REVIEW, kind: "vendor", authority: "ja" }] }).lesson.sources[0].grade, undefined);
});

test("coverage nach neuer Regel zählt Aussagen; alte Lektionen bleiben bei der Zählung je Schritt", () => {
  const cov = coverage(validateLesson(researched()).lesson);
  assert.deepEqual(cov.claims, { ok: 2, one: 1, new: 0, wait: 0, open: 0 });
  assert.deepEqual(cov.levels.map((x) => x.level), ["ok", "unsure", "open", "open", "open"]);
  assert.equal(cov.rule, 2);
  const old = coverage(validateLesson({ ...researched(), trust: undefined }).lesson);
  assert.equal(old.rule, undefined); assert.equal(old.claims, undefined);
  assert.deepEqual(old.levels.map((x) => x.level), ["unsure", "ok", "open", "open", "open"]);
});

test("Eigener Abschnitt nach neuer Regel: Stufe aus seinen Aussagen", () => {
  const l = researched(); l.steps[1] = { ...l.steps[1], branch: { question: "Warum?", id: "b1" } };
  const v = validateLesson(l).lesson;
  assert.equal(branchLevel(v, 1), "unsure");
  v.steps[1].claims = [v.steps[1].claims[0]];
  assert.equal(branchLevel(v, 1), "ok");
});

test("Glaubwürdigkeit der Quelle: Einzelstudie und Preprint mittel, Übersicht und Primärquelle hoch", () => {
  assert.equal(sourceLevel(REVIEW), "high"); assert.equal(sourceLevel(AMT), "high");
  assert.equal(sourceLevel(STUDY), "mid"); assert.equal(sourceLevel(PRE), "mid");
  assert.equal(sourceLevel({ kind: "science" }), "high", "ohne Angabe wie bisher");
});

test("Auf Stand bringen: eine Lektion nach alter Regel wird einzeln neu recherchiert", () => {
  const two = { title: "B", url: "https://www.nist.gov/x", kind: "vendor", supports: [1, 2, 3, 4, 5] }, one = { title: "A", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1, 2, 3, 4, 5] };
  const old = validateLesson({ ...sampleLesson(), status: "researched", sourceType: "research", sources: [one, two] }).lesson;
  assert.equal(canSkipRewrite(old), true, "Serie «Alle auf Stand bringen»: unverändert (88 Läufe brauchen Guys Entscheid)");
  assert.equal(renewRewrites(old, false), false, "solange der Task den alten Auftrag hätte: wie bisher (kein Lauf ohne Nutzen)");
  assert.equal(renewRewrites(old, true), true, "einzeln: neu nach neuer Regel");
  const fresh = validateLesson(researched({ steps: researched().steps.map((s) => ({ ...s, claims: [{ text: said(s, 0), cites: [cite(REVIEW, "Stelle im Text")], checked: D }] })) })).lesson;
  assert.equal(canSkipRewrite(fresh), true); assert.equal(renewRewrites(fresh), false);
});

const mk = () => { const doc = makeDom().document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs ?? {})) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c); return n; };
  return { doc, h }; };

test("Quellenliste: Balken neutral, «Behörde», Art der Evidenz als Etikett, Hinweis zur Ampel", () => {
  const { h } = mk(); const l = validateLesson(researched()).lesson;
  const box = sourcesPart(h, l.sources, { steps: l.steps, sourceType: l.sourceType, lesson: l });
  assert.equal(box.querySelector("[data-st]"), null, "keine Ampelfarbe an der Quelle");
  const tags = [...box.querySelectorAll(".src-tag")].map((x) => x.textContent);
  assert.ok(tags.includes("Behörde") && !tags.includes("Hersteller"), tags.join("|"));
  assert.ok(tags.includes("Übersichtsarbeit") && tags.includes("Primärquelle in eigener Sache") && tags.includes("Einzelstudie"), tags.join("|"));
  assert.match(box.textContent, /Balken = Glaubwürdigkeit der Quelle\. Die Ampel steht bei den Aussagen\./);
  assert.match(box.textContent, /2 von 3 Aussagen belegt/);
  assert.match(box.textContent, /Gegenprüfung 24\.12\.2026: 3 von 3 Aussagen an der Quelle bestätigt\. 1 Aussage entfernt, weil sie nicht in der genannten Quelle stand\./);
  assert.doesNotMatch(box.textContent, /nach alter Regel/);
  const preBox = sourcesPart(h, [{ title: "P", ...PRE, supports: [1] }], { steps: l.steps, sourceType: "research", lesson: { ...l, sources: [] } });
  assert.match(preBox.textContent, /Preprint · noch nicht begutachtet/);
});

test("Quellenliste einer alten Lektion: «nach alter Regel bewertet», Balken trotzdem neutral", () => {
  const { h } = mk(); const l = validateLesson({ ...researched(), trust: undefined }).lesson;
  const box = sourcesPart(h, l.sources, { steps: l.steps, sourceType: l.sourceType, lesson: l });
  assert.match(box.textContent, /Nach alter Regel bewertet/);
  assert.match(box.textContent, /von 5 Schritten belegt/);
  assert.equal(box.querySelector("[data-st]"), null);
});

test("Aussagen im Schritt: Summe, Stufe mit Wort und Form, Grund, Belegstelle als Text", () => {
  const { h, doc } = mk(); const l = validateLesson(researched()).lesson;
  l.steps[1].claims[0].cites[0].quote = "<img src=x onerror=alert(1)> https://boese.example/klick";
  const part = claimsPart(h, l, { label: (i) => String(i + 1) });
  doc.body.append(part.el);
  part.step(1);
  assert.equal(part.el.hidden, false);
  assert.match(part.el.textContent, /1 belegt · 1 eine Quelle · 0 noch nicht erwiesen · 0 nicht geprüft · 0 nicht belegt/);
  const items = [...part.el.querySelectorAll(".claim")];
  assert.equal(items.length, 2);
  assert.equal(items[0].dataset.level, "ok"); assert.match(items[0].textContent, /belegt · Primärquelle in eigener Sache/);
  assert.ok(items[0].querySelector(".trust-dot .sr-only"), "Form und Text, nie nur Farbe");
  assert.match(items[1].textContent, /eine Quelle · Einzelstudie/);
  const q = items[0].querySelector(".claim-quote");
  assert.equal(q.querySelector("img, a"), null, "Belegstelle nur als Text, kein Link");
  assert.match(q.textContent, /«<img src=x onerror=alert\(1\)> https:\/\/boese\.example\/klick»/);
  assert.match(items[0].textContent, /Wortlaut an der Seite gegengeprüft am 24\.12\.2026/);
  part.step(3); assert.equal(part.el.hidden, false); assert.match(part.el.textContent, /Keine geprüfte Aussage/);
  const oldPart = claimsPart(h, validateLesson({ ...researched(), trust: undefined }).lesson, {}); oldPart.step(1);
  assert.equal(oldPart.el.hidden, true, "alte Lektionen: kein Aussagen-Teil");
});

test("Recherche-Auftrag: Belegstelle, Einstufung, Autoren, Gegenprüfung, Regel 2", () => {
  for (const s of ['"firm": true', '"contradicted": true', "systematische Übersichtsarbeit", "gut gesichert", "rzählende Übersichten", "Wirkung, Leistung, Sicherheit oder Nutzen", '"trust": 2', '"claims"', '"cites"', '"quote"', '"grade"', '"review"', '"primary"', '"study"', '"preprint"', '"authors"', '"authority": true', '"crossCheck"', '"tentative": true', '"checked"',
    "Gegenprüfung", "wörtlich", "icht erwiesen", "Übersichtsarbeit", "Primärquelle in eigener Sache", "eigener Task"]) assert.ok(prompt.includes(s), s);
  assert.doesNotMatch(prompt, /als «belegt» gilt eine Aussage erst mit zwei voneinander unabhängigen Quellen/, "alte Regel ersetzt");
});

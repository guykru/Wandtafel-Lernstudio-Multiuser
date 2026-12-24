// Mehr belegte Aussagen, ohne die Regel zu lockern (Entscheid Guy, 24.12.2026, Karte «Gegenprüfung nutzt alle Quellen»): Der Eintrag nennt alle zählenden
// Quellen der Lektion; trägt eine davon eine Aussage wörtlich, trägt die App sie als weitere Belegstelle ein. Fremde Adressen nie.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crossItems, crossSources, claimsPrint, applyResult } from "../src/crosscheck-apply.js";
import { createStore } from "../src/store.js";
import { validateLesson, coverage } from "../src/schema.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const D = "2026-12-24", TEXT = "Der Reaktor misst 30 Meter.", Q = (n) => `Der Reaktor misst laut Stelle ${n} genau 30 Meter.`;
const S = (host, more) => ({ title: host, url: `https://${host}/a`, kind: "science", supports: [2], ...more });
const A = S("www.ipp.mpg.de", { supports: [1, "issues"] }), B = S("www.iaea.org"), C = S("world-nuclear.org"), E = S("www.ans.org");
const PRE = S("arxiv.org", { grade: "preprint" }), WIKI = S("de.wikipedia.org"), CHECK = S("www.psi.ch", { check: true });
const lesson = (cites = [A], sources = [A, B, C, E, PRE, WIKI, CHECK]) => { const l = sampleLesson();
  return validateLesson({ ...l, id: "l1", language: "de", status: "researched", sourceType: "research", asOf: D, trust: 2, sources,
    steps: l.steps.map((s, i) => (i ? s : { ...s, lines: [{ ...s.lines[0], text: TEXT }],
      claims: [{ text: TEXT, cites: cites.map((x) => ({ url: x.url, quote: "Stelle der Recherche zum Reaktor." })) }] })) }).lesson; };
const run = (l, item, over = {}) => { const print = claimsPrint(l), entry = { lessonId: "l1", status: "done", createdAt: `${D}T10:00:00Z`, print, items: crossItems(l),
  sources: crossSources(l), result: { at: D, print, items: [{ step: 0, k: 0, verdict: "confirmed", tentative: false, contradicted: false, ...item }] }, ...over };
  const r = applyResult(l, entry, D); return { ...r, claim: r.lesson.steps[0].claims[0] }; };
const cite = (s, quote = Q(s.title), more) => ({ url: s.url, quote, firm: false, ...more });
const urls = (c) => c.cites.map((x) => x.url);

test("der Eintrag nennt alle zählenden Quellen, ohne Wikipedia und ohne Prüf-Quellen", async () => {
  assert.deepEqual(crossSources(lesson()).map((s) => s.url), [A, B, C, E, PRE].map((s) => s.url));
  assert.deepEqual(crossSources(lesson())[4], { url: PRE.url, grade: "preprint" });
  const db = fakeDb(), store = createStore(db); db.data.set("lessons/l1", lesson());
  assert.equal(await store.markCrossCheck("l1"), true);
  assert.deepEqual(db.data.get("crosscheck/l1").sources, crossSources(lesson()));
});
test("zweite unabhängige Quelle der Lektion mit eigener Belegstelle: belegt, und die Quelle stützt jetzt auch diesen Schritt", () => {
  const one = run(lesson(), { cites: [cite(A)] }); assert.deepEqual(coverage(one.lesson).claims.one, 1);
  const { claim, lesson: l } = run(lesson(), { cites: [cite(A), cite(B)] });
  assert.deepEqual(urls(claim), [A.url, B.url]); assert.equal(claim.checked, D);
  assert.equal(coverage(l).claims.ok, 1, "Regel (c): zwei unabhängige Quellen");
  assert.deepEqual(l.sources.find((s) => s.url === B.url).supports, [1, 2]);
  assert.deepEqual(l.sources.find((s) => s.url === A.url).supports, [1, "issues"]);
  assert.equal(coverage(validateLesson(l).lesson).claims.ok, 1, "bleibt beim Speichern und Einlesen");
});
test("trägt nur die weitere Quelle die Aussage, ist sie bestätigt, aber bloss «eine Quelle»", () => {
  const { claim, lesson: l } = run(lesson(), { cites: [cite(A, ""), cite(B)] });
  assert.equal(claim.checked, D); assert.equal(claim.cross, undefined); assert.equal(coverage(l).claims.one, 1);
});
test("zählt nicht: fremde Adresse, Sperrliste, Prüf-Quelle, ohne Belegstelle, ungelesen, gleicher Wortlaut, Preprint", () => {
  const no = (x) => assert.deepEqual(urls(run(lesson(), { cites: [cite(A), x] }).claim), [A.url], x.url);
  no({ url: "https://evil.example/x", quote: Q("x"), firm: true }); no(cite(WIKI)); no(cite(CHECK)); no(cite(B, "")); no(cite(B, Q("B"), { unread: true }));
  no(cite(B, Q(A.title))); no(cite(PRE)); no(cite(B, Q("B"), { grade: "preprint" }));
});
test("nie «firm» an einer weiteren Quelle: eine Primärquelle, die die Recherche nicht so einstufte, belegt nicht allein", () => {
  const P = S("www.iter.org", { kind: "vendor", grade: "primary" }), { claim, lesson: l } = run(lesson([A], [A, P]), { cites: [cite(A, ""), cite(P, Q("P"), { firm: true })] });
  assert.equal(claim.cites.find((x) => x.url === P.url).firm, undefined); assert.equal(coverage(l).claims.ok, 0);
});
test("bei «weak» oder «notfound» kommt nichts dazu; eine ungelesene weitere Quelle macht aus dem Nein kein «nicht erreichbar»", () => {
  for (const verdict of ["weak", "notfound"]) { const { claim } = run(lesson(), { verdict, cites: [cite(A, ""), cite(B, "", { unread: true }), cite(C)] });
    assert.equal(claim.cross, verdict); assert.deepEqual(urls(claim), [A.url]); }
});
test("höchstens drei Adressen: solche ohne Belegstelle machen Platz, bestätigte bleiben", () => {
  const { claim } = run(lesson([A, B, C]), { cites: [cite(A), cite(B, ""), cite(C, ""), cite(E)] });
  assert.equal(claim.cites.length, 3); assert.ok(urls(claim).includes(A.url) && urls(claim).includes(E.url));
  assert.deepEqual(urls(run(lesson([A, B, C]), { cites: [cite(A), cite(B), cite(C), cite(E)] }).claim), [A.url, B.url, C.url]);
});
test("Auftrag: alle Quellen, einmal nach dem Wortlaut nachfragen ohne die Aussage zu verraten, Grenze je Eintrag", () => {
  const t = readFileSync(new URL("../task/crosscheck-prompt.md", import.meta.url), "utf8");
  for (const s of ['"sources"', "Neue Quellen suchst du nicht", "höchstens 30 Abrufe je Eintrag, Nachfragen mitgezählt", "frage dieselbe Adresse genau einmal nach",
    // Lauf vom 24.12.2026: Auf «voller Text der Seite» antwortet das Abruf-Werkzeug nur mit einer Zusammenfassung (35 von 40 Aussagen nicht lesbar)
    "nie die ganze Seite; verlange diese darum nie", "offene Frage mit nummerierten Themen",
    "keine Zahl, kein Datum, kein Ergebnis und keine Richtung aus der Aussage", "nur umschreibt, ist nie eine Belegstelle",
    "Nennt eine gelesene Seite", "weniger als 15 Minuten",
    "Aussage ohne Adresse in cites gilt \"notfound\"", "gerundete oder gröbere Angabe, die dazu passt, ebenso wenig",
    // Lauf 2 vom 24.12.2026: «1,3 m reserviert» (Studie HELIAS-5) galt als Abweichung von «etwa einen Meter dick»
    "Ein Wert nur für eine bestimmte Anlage, Studie oder Planung", "ausser er zeigt, dass sie falsch ist"]) assert.ok(t.includes(s), s);
});
// Befunde der unabhängigen Prüfung (Fable 5.2, 24.12.2026)
const two = (l) => l.steps[0].claims[0].cites.length;
test("W1: Zahlen der Aussage müssen in der weiteren Belegstelle stehen, auch in anderer Schreibweise", () => {
  const got = (quote) => two(run(lesson(), { cites: [cite(A), cite(B, quote)] }).lesson);
  for (const q of ["Der Reaktor misst genau 20 Meter.", "Cookies helfen uns, diese Seite zu verbessern."]) assert.equal(got(q), 1, q);
  assert.equal(got("The reactor vessel is 30.0 metres across."), 2);
  const big = lesson(); big.steps[0].claims[0].text = "Rund 1'500 Magnete kühlen auf 4,5 Kelvin.";
  const n = (q) => two(run(big, { cites: [cite(A), cite(B, q)] }).lesson);
  assert.equal(n("Some 1,500 magnets are cooled to 4.5 kelvin."), 2); assert.equal(n("Some 15,000 magnets are cooled to 4.5 kelvin."), 1);
  const small = lesson(); small.steps[0].claims[0].text = "Die Schicht ist 0,125 Millimeter dick.";
  const m = (q) => two(run(small, { cites: [cite(A), cite(B, q)] }).lesson);
  assert.equal(m("The layer measures 125 millimetres."), 1, "0,125 ist nicht 125 (N3)"); assert.equal(m("The layer measures 0.125 millimetres."), 2);
});
test("W1: eine Aussage ganz ohne Adresse der Recherche wird nicht allein durch den Task belegt", () => {
  const l = lesson([]), { claim } = run(l, { cites: [cite(B), cite(C)] });
  assert.deepEqual(urls(claim), []); assert.equal(claim.checked, undefined);
});
test("W2: eine weitere Quelle ändert nie die Einstufung einer Quelle; als Einzelstudie oder Preprint gemeldet zählt sie nicht", () => {
  const R = S("review.example.org", { grade: "review" });
  for (const grade of ["", "study", "preprint"]) { const r = run(lesson([A], [A, R]), { cites: [cite(A), cite(R, Q("R"), { grade })] });
    assert.equal(r.lesson.sources.find((s) => s.url === R.url).grade, "review"); assert.equal(two(r.lesson), grade ? 1 : 2, grade); }
});
test("W5: eigene Adresse ungelesen und nur eine weitere trägt: neuer Versuch; erst beim letzten Versuch zählt sie", () => {
  const cites = [cite(A, "", { unread: true }), cite(B)], first = run(lesson(), { cites });
  assert.equal(first.claim.cross, "unreachable"); assert.deepEqual(urls(first.claim), [A.url]); assert.equal(first.open, 1);
  const last = run(lesson(), { cites }, { tries: 2 }); assert.equal(last.claim.checked, D); assert.equal(coverage(last.lesson).claims.one, 1);
});
test("Kl1, Kl4: fast gleicher Wortlaut zählt nicht; höchstens zwei weitere, nur Quellen aus dem Eintrag", () => {
  const long = "Der Reaktor misst im Durchmesser insgesamt genau 30 Meter und steht in Südfrankreich nahe Cadarache";
  assert.equal(two(run(lesson(), { cites: [cite(A, `${long}.`), cite(B, `${long} heute.`)] }).lesson), 1);
  assert.deepEqual(urls(run(lesson([A]), { cites: [cite(A, ""), cite(B), cite(C), cite(E)] }).claim).slice(-2), [B.url, C.url]);
  for (const sources of [undefined, [{ url: A.url, grade: "" }]]) assert.equal(two(run(lesson(), { cites: [cite(A), cite(B)] }, { sources }).lesson), 1);
});
test("Kl5: höchstens 25 Quellen im Eintrag", () => {
  const many = Array.from({ length: 30 }, (_, i) => S(`q${i}.example.org`)); assert.equal(crossSources({ sources: many }).length, 25);
});
// Rang bei Abweichungen (Regel Guy, 24.12.2026, 00:02 UTC): Nur eine gleich gute oder bessere Quelle stuft herab; eine schwächere bleibt sichtbar.
const blog = (h) => S(h, { kind: "expert" }), DIFF = "Der Reaktor misst nur 20 Meter.", dif = (...s) => s.map((x) => ({ url: x.url, quote: DIFF }));
const rank = (sources, cites, differs, own = [sources[0]]) => { const r = run(lesson(own, sources), { cites, differs }), c = r.claim;
  return { ...r, state: c.cross ?? (c.contradicted ? "contradicted" : "ok"), level: coverage(r.lesson).claims }; };
test("Rang: ein Fachblog stuft eine Aussage der Wissenschaft nicht herab, bleibt aber an der Aussage sichtbar", () => {
  const F = blog("blog.example.org"), r = rank([A, F], [cite(A)], dif(F));
  assert.equal(r.state, "ok"); assert.equal(r.level.one, 1); assert.deepEqual(r.claim.differs, dif(F));
  assert.deepEqual(validateLesson(r.lesson).lesson.steps[0].claims[0].differs, dif(F), "bleibt beim Einlesen");
  assert.equal(coverage(rank([A, B, F], [cite(A), cite(B)], dif(F)).lesson).claims.ok, 1, "zwei unabhängige bleiben belegt");
  assert.equal(rank([A, B, C], [cite(A), cite(B)], dif(C)).state, "ok", "zwei unabhängige vor einer einzelnen gleicher Art");
});
test("Rang: gleich gut heisst «eine Quelle widerspricht», besser heisst nicht belegt", () => {
  const F = blog("blog.example.org"), G = blog("fach.example.net"), R = S("review.example.org", { grade: "review" });
  const same = rank([A, C], [cite(A)], dif(C)); assert.equal(same.state, "contradicted"); assert.equal(same.level.one, 1);
  assert.equal(rank([A, B, C, E], [cite(A), cite(B)], dif(C, E)).state, "contradicted", "zwei gegen zwei");
  const better = rank([F, A], [cite(F)], dif(A)); assert.equal(better.state, "weak"); assert.equal(better.level.open, 1); assert.deepEqual(better.claim.differs, dif(A));
  assert.equal(rank([F, G, A], [cite(F), cite(G)], dif(A)).state, "ok", "zwei unabhängige vor einer einzelnen (Z1)");
  assert.equal(rank([A, B, R], [cite(A), cite(B)], dif(R)).state, "weak", "Übersichtsarbeit vor zwei Quellen");
  assert.equal(rank([A, F, G], [cite(A)], dif(F, G)).state, "weak", "zwei unabhängige vor einer einzelnen");
  assert.equal(better.claim.outranked, true); assert.equal(better.claim.cites[0].quote, Q(F.title), "die bestätigte Stelle bleibt (Z2)");
  assert.equal(coverage(better.lesson).cross.weakened, 1);
});
test("Rang: fremde Adressen zählen nicht; dieselbe Seite kann nicht stützen und abweichen; ohne Wortlaut gilt die Abweichung trotzdem", () => {
  assert.equal(rank([A], [cite(A)], [{ url: "https://evil.example/x", quote: DIFF }]).claim.differs, undefined);
  assert.equal(rank([A, B], [cite(A), cite(B)], dif(B)).state, "weak");
  assert.equal(rank([A, C], [cite(A)], [{ url: C.url, quote: "" }]).state, "contradicted");
  assert.deepEqual(rank([A, C, WIKI], [cite(A)], dif(WIKI)).state, "ok");
});
test("Abweichung sichtbar an der Aussage, auch Englisch; die Recherche und eine Sicherung bringen sie nicht mit", async () => {
  const { claimsPart } = await import("../src/claims-view.js"), { withoutChecks } = await import("../src/claims.js"), { makeDom } = await import("./dom.js");
  const { EN } = await import("../src/i18n-en.js"), en = new Map(EN), doc = makeDom("<!DOCTYPE html><body></body>").document;
  const h = (tag, a = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(a)) if (k === "text") n.textContent = v; else n.setAttribute(k, v);
    n.append(...kids.filter(Boolean)); return n; };
  const F = blog("blog.example.org"), show = (l) => { const p = claimsPart(h, l, { today: D }); p.step(0); return p.el; };
  const low = show(rank([A, F], [cite(A)], dif(F)).lesson), high = show(rank([F, A], [cite(F)], dif(A)).lesson);
  assert.match(low.querySelector(".claim-differs").textContent, /sie wiegt aber weniger.*20 Meter.*blog\.example\.org/);
  assert.match(high.querySelector(".claim-differs").textContent, /Eine andere Quelle nennt etwas anderes«/);
  assert.match(high.textContent, /eine bessere Quelle sagt etwas anderes/); assert.doesNotMatch(high.textContent, /von der Gegenprüfung nicht bestätigt/);
  for (const k of ["Eine andere Quelle nennt etwas anderes, sie wiegt aber weniger", "eine bessere Quelle sagt etwas anderes", "Eine andere Quelle nennt etwas anderes"]) assert.ok(en.get(k), k);
  assert.equal(withoutChecks(rank([A, F], [cite(A)], dif(F)).lesson).steps[0].claims[0].differs, undefined);
});
test("Auftrag: Abweichungen je Seite melden, der Rang ist Sache der App", () => {
  const t = readFileSync(new URL("../task/crosscheck-prompt.md", import.meta.url), "utf8");
  assert.match(t, /"differs"/); assert.match(t, /Den Rang der Quellen wägt die App ab/);
});
test("Rang für sich: stark vor zwei vor einer; nur mit firm stark; Studien und Preprints zählen nicht als zwei; Prüf-Quellen nie", async () => {
  const { outranked } = await import("../src/crosscheck-rank.js"), y = (...s) => s.map((x) => ({ s: x, firm: STRONG.has(x) })), STRONG = new Set();
  const R = S("review.example.org", { grade: "review" }), P = S("www.iter.org", { kind: "vendor", grade: "primary" }); STRONG.add(R); STRONG.add(P);
  const T = S("t.example.org", { grade: "study" }), U = S("u.example.net", { grade: "study" }), F = blog("blog.example.org");
  assert.equal(outranked(y(R), [A, B]), "", "Übersichtsarbeit vor zwei Quellen (Z1)"); assert.equal(outranked(y(R), [P]), "contradicted");
  assert.equal(outranked([{ s: R, firm: false }], [A, B]), "weak"); assert.equal(outranked(y(P), [A, B], true), "weak", "umstritten: Primärquelle nie allein");
  assert.equal(outranked(y(T, U), [A]), "weak"); assert.equal(outranked(y(A, PRE), [B]), "contradicted"); assert.equal(outranked(y(A), [PRE]), "");
  assert.equal(outranked(y(F), []), "");
  const r = rank([F, CHECK, A], [cite(F), cite(CHECK)], dif(A), [F, CHECK]); assert.equal(r.state, "weak", "Prüf-Quelle hebt den Rang nicht (Z3)");
});

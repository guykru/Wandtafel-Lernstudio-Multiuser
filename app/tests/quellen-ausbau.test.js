// Quellen-Regel ausgebaut (Entscheide Guy, 13.12.2026): Budget 14/16, «Auf Stand bringen» recherchiert einfach gestützte Lektionen neu,
// Schwestertitel und Ämter derselben Verwaltung zählen als ein Herausgeber, «contested» ist als Hinweis «umstritten» sichtbar.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { independentCount } from "../src/source-trust.js";
import { canSkipRewrite } from "../src/renew-policy.js";
import { sourcesPart } from "../src/lesson-links.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { sampleLesson } from "./helpers.js";

const mkH = (doc) => (tag, attrs = {}, ...kids) => { const e = doc.createElement(tag); for (const [k, v] of Object.entries(attrs ?? {})) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v); } for (const c of kids.flat()) if (c) e.appendChild(c); return e; };
const n = (...urls) => independentCount(urls.map((url) => ({ url })));

test("Budget des Tasks: 14 Suchen, 16 Seiten (long höher)", () => {
  const p = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8").replace(/\s+/g, " ");
  assert.match(p, /normal und "auto", sowie "verify": 14 Suchen, 16 Seiten; "research" und "refresh" mit "length": "long": 21 Suchen, 24 Seiten/);
  assert.doesNotMatch(p, /8 Suchen, 10 Seiten/);
});

test("Schwestertitel desselben Verlags zählen als ein Herausgeber", () => {
  assert.equal(n("https://www.tagesanzeiger.ch/a", "https://www.derbund.ch/b", "https://www.20min.ch/c"), 1, "Tamedia");
  assert.equal(n("https://www.aargauerzeitung.ch/a", "https://www.luzernerzeitung.ch/b", "https://www.watson.ch/c"), 1, "CH Media");
  assert.equal(n("https://www.blick.ch/a", "https://www.handelszeitung.ch/b"), 1, "Ringier");
  assert.equal(n("https://www.tagesanzeiger.ch/a", "https://www.nzz.ch/b"), 2, "verschiedene Verlage bleiben zwei");
  assert.equal(n("https://www.tagesanzeiger.ch/a", "https://www.aargauerzeitung.ch/b"), 2);
});

test("Ämter derselben Verwaltung zählen als ein Herausgeber", () => {
  assert.equal(n("https://www.bag.admin.ch/a", "https://www.fedlex.admin.ch/b"), 1, "admin.ch (alte Regel)");
  const both = [{ url: "https://www.bag.admin.ch/a" }, { url: "https://www.fedlex.admin.ch/b" }];
  assert.equal(independentCount(both, { offices: true }), 2, "neue Regel: Ämter unter admin.ch zählen einzeln (Entscheid Guy, 23.12.2026)");
  assert.equal(n("https://www.bag.admin.ch/a", "https://bag.admin.ch/b"), 1, "dasselbe Amt");
  assert.equal(n("https://ec.europa.eu/a", "https://eur-lex.europa.eu/b"), 1, "europa.eu");
  assert.equal(n("https://www.ons.gov.uk/a", "https://www.gov.uk/b"), 1, "gov.uk");
  assert.equal(n("https://www.bmf.gv.at/a", "https://www.sozialministerium.gv.at/b"), 1, "gv.at");
  assert.equal(n("https://www.admin.ch/a", "https://www.europa.eu/b"), 2, "verschiedene Verwaltungen");
  assert.equal(n("https://www.nist.gov/a", "https://www.cdc.gov/b"), 2, "US-Behörden sind eigenständige Stellen");
});

const sup = (url, i) => ({ title: "x", url, kind: "vendor", date: "2026-10-01", supports: [i] });
const base = (sources) => ({ ...sampleLesson(), status: "researched", asOf: "2026-11-01", sourceType: "research", cloud: true, sources });
const all = (urlA, urlB) => [1, 2, 3, 4, 5].flatMap((i) => [sup(urlA, i), sup(urlB, i)]);
test("canSkipRewrite: einfach gestützte oder unbelegte Schritte werden neu recherchiert, zweifach gestützte nur geprüft", () => {
  assert.equal(canSkipRewrite(base(all("https://learn.microsoft.com/a", "https://www.nist.gov/b"))), true, "alle Schritte belegt");
  assert.equal(canSkipRewrite(base([1, 2, 3, 4, 5].map((i) => sup("https://learn.microsoft.com/a", i)))), false, "nur einfach gestützt");
  assert.equal(canSkipRewrite(base([...all("https://learn.microsoft.com/a", "https://www.nist.gov/b").slice(0, 8), sup("https://learn.microsoft.com/a", 5)])), false, "ein Schritt nur einfach");
  assert.equal(canSkipRewrite(base([sup("https://learn.microsoft.com/a", 1), sup("https://www.nist.gov/b", 1)])), false, "Schritte ohne Quelle");
  assert.equal(canSkipRewrite(base([{ title: "Doku", url: "https://learn.microsoft.com/a", kind: "vendor", date: "2026-10-01" }])), true, "ältere Lektion ohne supports bleibt beim Prüfen");
});

test("«umstritten»: sichtbar neben «N Quellen», nur wenn contested, auch auf Englisch", () => {
  const w = makeDom(), h = mkH(w.document), l = base(all("https://learn.microsoft.com/a", "https://www.nist.gov/b"));
  const yes = sourcesPart(h, l.sources, { steps: l.steps, sourceType: "research", contested: true }), no = sourcesPart(h, l.sources, { steps: l.steps, sourceType: "research" });
  const tag = yes.querySelector("summary .src-contested");
  assert.ok(tag, "Hinweis in der Kopfzeile");
  assert.equal(tag.textContent, "umstritten");
  assert.ok(tag.getAttribute("title"));
  assert.equal(no.querySelector(".src-contested"), null);
  assert.match(yes.querySelector("summary").textContent, /10 Quellen/);
  for (const de of ["umstritten", tag.getAttribute("title")]) { const en = lookup(EN, EN_PATTERNS, de); assert.ok(en && en !== de, de); assert.ok(!/[«»ß]/.test(en)); }
  assert.equal(lookup(EN, EN_PATTERNS, "umstritten"), "contested");
});

// Recherche für Lektionen aus eigenen Unterlagen (3.12.2026): Logik und Datenfelder.
import test from "node:test";
import assert from "node:assert/strict";
import { termProblem, cleanTerms, cleanOutdated, canVerify, visibleOutdated, findIn, buildTermsPrompt, suggestTerms } from "../src/verify.js";
import { validateLesson } from "../src/schema.js";
import { sampleLesson } from "./helpers.js";

const doc = () => ({ ...sampleLesson(), sourceType: "document" });
const SRC = [{ title: "Entra", url: "https://learn.microsoft.com/entra" }, { title: "Forum", url: "https://www.reddit.com/r/x" }];
const entry = (o = {}) => ({ step: 2, find: "Host Pool", now: "Hostpool", note: "Heisst heute anders.", element: "b", url: "https://learn.microsoft.com/entra", ...o });

test("Suchbegriffe: Adressen, E-Mail, IP, reine Zahlen, Zeilenumbrüche und zu lange werden abgewiesen", () => {
  for (const bad of ["https://intern.firma.ch", "www.firma.ch", "max@firma.ch", "10.0.0.1", "2001:db8::1", "12345", "1.234", "a\nb", "x".repeat(61), "   "]) assert.ok(termProblem(bad), `abgewiesen: ${JSON.stringify(bad)}`);
  for (const ok of ["Azure Virtual Desktop", "FSLogix Profile Container", "MSOnline PowerShell", "Windows 11 24H2", "x".repeat(60)]) assert.equal(termProblem(ok), "", ok);
});
test("Suchbegriffe: getrimmt, ohne Dubletten (Gross/Klein), nur gültige, höchstens 8", () => {
  assert.deepEqual(cleanTerms([" AVD ", "avd", "https://x.ch", 5, "FSLogix"]), ["AVD", "FSLogix"]);
  assert.equal(cleanTerms(Array.from({ length: 9 }, (_, i) => `Begriff ${String.fromCharCode(65 + i)}`)).length, 8);
  assert.deepEqual(cleanTerms("AVD"), []);
});
test("Ergebnis: nur Einträge mit Schritt, Hinweis und belegter Quelle; Länge und Zahl begrenzt", () => {
  const l = doc();
  const out = cleanOutdated([entry(), entry({ step: 0 }), entry({ step: 6 }), entry({ note: " " }), entry({ url: "https://learn.microsoft.com/anders" }),
    entry({ url: "http://learn.microsoft.com/entra" }), entry({ url: "https://www.reddit.com/r/x" }), "kaputt"], l, SRC);
  assert.equal(out.length, 1);
  assert.deepEqual(out[0], { step: 2, find: "Host Pool", now: "Hostpool", note: "Heisst heute anders.", element: "b", url: "https://learn.microsoft.com/entra" });
  const many = cleanOutdated(Array.from({ length: 13 }, () => entry({ now: "n".repeat(300), note: "h".repeat(700) })), l, SRC);
  assert.equal(many.length, 12);
  assert.equal(many[0].now.length, 200); assert.equal(many[0].note.length, 500);
  assert.equal(cleanOutdated([entry({ find: "f".repeat(300) })], l, SRC).length, 0, "Fundstelle nicht im Schritt");
});
test("Ergebnis: ein unbekanntes Tafel-Element fällt weg, der Eintrag bleibt", () => {
  const [e] = cleanOutdated([entry({ element: "zz" })], doc(), SRC);
  assert.equal(e.element, undefined); assert.equal(e.note, "Heisst heute anders.");
  assert.equal(cleanOutdated("x", doc(), SRC).length, 0);
});
test("Knopf nur bei eigener Unterlage mit prüfbarem Textschritt", () => {
  assert.equal(canVerify(doc()), true);
  assert.equal(canVerify(sampleLesson()), false);
  assert.equal(canVerify({ ...doc(), sourceType: "website" }), false);
  const img = doc(); img.steps[1] = { ...img.steps[1], image: { assetId: "a1", alt: "x" } };
  assert.equal(canVerify(img), true, "Bildschritt wird übersprungen (Entscheid 3.12.2026)");
  const br = doc(); br.steps[2] = { ...br.steps[2], branch: { question: "Warum?" } };
  assert.equal(canVerify(br), true, "Abzweigung wird übersprungen");
});
test("Sichtbare Stellen eines Schritts: ohne ausgeblendete", () => {
  const l = { ...doc(), outdated: [entry(), entry({ step: 2, find: "Benutzer", hidden: true }), entry({ step: 3 })] };
  assert.equal(visibleOutdated(l, 1).length, 1);
  assert.equal(visibleOutdated(l, 2).length, 1);
  assert.equal(visibleOutdated(l, 0).length, 0);
  assert.equal(findIn("Er landet im Host Pool.", "Host Pool"), 13);
  assert.equal(findIn("Er landet im Host Pool.", "host pool"), -1, "wörtlich");
  assert.equal(findIn("x", ""), -1);
});
test("validateLesson behält outdated, verifiedAt und verifyTerms und begrenzt sie", () => {
  const raw = { ...doc(), verifiedAt: "2026-12-03", verifyTerms: ["AVD", "https://x.ch", "avd"],
    outdated: [entry({ hidden: true }), entry({ hidden: "ja", now: "n".repeat(300) }), { step: "2", note: "x", url: "https://learn.microsoft.com/entra" }, ...Array.from({ length: 12 }, () => entry())] };
  const l = validateLesson(raw).lesson;
  assert.equal(l.verifiedAt, "2026-12-03");
  assert.deepEqual(l.verifyTerms, ["AVD"]);
  assert.equal(l.outdated.length, 12);
  assert.equal(l.outdated[0].hidden, true);
  assert.equal(l.outdated[1].hidden, undefined); assert.equal(l.outdated[1].now.length, 200);
  const none = validateLesson(doc()).lesson;
  assert.deepEqual([none.outdated, none.verifiedAt, none.verifyTerms], [[], "", []]);
  assert.equal(validateLesson({ ...doc(), verifiedAt: "gestern" }).lesson.verifiedAt, "");
});
test("Vorschlag der Begriffe: Auftrag verbietet Namen und Adressen; Antwort wird geprüft; Fehler → leere Liste", async () => {
  const p = buildTermsPrompt(doc());
  assert.match(p, /höchstens 8/); assert.match(p, /Personen/); assert.match(p, /Kennw/); assert.match(p, /Server/);
  let got = await suggestTerms(async () => ({ text: '{"terms":["Azure Virtual Desktop","https://intern.ch","Host Pool"]}' }), doc());
  assert.deepEqual(got, ["Azure Virtual Desktop", "Host Pool"]);
  got = await suggestTerms(async () => { throw new Error("x"); }, doc());
  assert.deepEqual(got, []);
  assert.deepEqual(await suggestTerms(null, doc()), []);
});

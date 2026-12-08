import test from "node:test";
import assert from "node:assert/strict";
import { searchContent } from "../src/search.js";

const lessons = [
  { id: "a", title: "FSLogix Profile", topic: "FSLogix", steps: [
    { title: "Container", lines: [{ text: "Das Profil liegt in einer VHDX-Datei auf einer Freigabe." }], commands: [{ shell: "PowerShell", code: "Get-Service frxsvc", note: "prüft den Dienst" }] },
    { title: "Anmeldung", lines: [{ text: "Beim Anmelden wird der Container eingehängt." }] }],
    terms: [{ term: "Cloud Cache", hint: "Mehrere Speicherorte gleichzeitig." }], cards: [{ front: { text: "Was ist VHDX?" }, back: { text: "Ein Format für virtuelle Datenträger." } }],
    practice: { requirements: ["SMB-Freigabe mit passenden Rechten."], pitfalls: [{ symptom: "Profil lädt nicht", cause: "Rechte fehlen", fix: "NTFS-Rechte setzen" }] } },
  { id: "b", title: "Azure Virtual Desktop", steps: [{ title: "Host Pool", lines: [{ text: "Ein Host Pool bündelt Session Hosts." }] }] },
];
const extras = { b: { notes: [{ id: "n1", step: 0, question: "Wozu ein Host Pool?", answer: "Er verteilt Sitzungen über frxsvc hinweg." }], cards: [{ front: "Eigene Frage zu Breadth-first?", back: "Verteilt gleichmässig." }] } };

test("findet Text in Schritten und nennt Lektion, Schritt und einen Ausschnitt", () => {
  const r = searchContent(lessons, {}, "eingehängt");
  assert.equal(r.length, 1);
  assert.equal(r[0].id, "a"); assert.equal(r[0].title, "FSLogix Profile");
  assert.deepEqual(r[0].hits.map((h) => [h.where, h.step]), [["Schritt 2", 1]]);
  assert.match(r[0].hits[0].text, /Container eingehängt/);
});
test("findet Befehle, Begriffe, Karten, Praxis, Notizen und eigene Karten; Gross- und Kleinschreibung egal", () => {
  assert.deepEqual(searchContent(lessons, extras, "FRXSVC").map((x) => [x.id, x.hits.map((h) => h.where)]), [["a", ["Befehl"]], ["b", ["Notiz"]]]);
  assert.equal(searchContent(lessons, {}, "cloud cache")[0].hits[0].where, "Begriff");
  assert.equal(searchContent(lessons, {}, "virtuelle datenträger")[0].hits[0].where, "Karteikarte");
  assert.equal(searchContent(lessons, {}, "ntfs")[0].hits[0].where, "In der Praxis");
  assert.equal(searchContent(lessons, extras, "breadth-first")[0].hits[0].where, "Karteikarte");
});
test("ein Befehl oder eine Notiz führt zum Schritt, in dem er steht", () => {
  assert.equal(searchContent(lessons, {}, "get-service")[0].hits[0].step, 0);
  assert.equal(searchContent(lessons, extras, "wozu ein host")[0].hits[0].step, 0);
});
test("zu kurze oder leere Suche gibt nichts; pro Lektion höchstens 3 Treffer, insgesamt höchstens 8 Lektionen", () => {
  assert.deepEqual(searchContent(lessons, extras, "a"), []);
  assert.deepEqual(searchContent(lessons, extras, "  "), []);
  assert.deepEqual(searchContent(null, null, "profil"), []);
  const many = Array.from({ length: 12 }, (_, i) => ({ id: `l${i}`, title: `L${i}`, steps: Array.from({ length: 6 }, () => ({ title: "S", lines: [{ text: "immer dasselbe Wort Kerberos" }] })) }));
  const r = searchContent(many, {}, "kerberos");
  assert.equal(r.length, 8); assert.equal(r[0].hits.length, 3); assert.equal(r[0].more, 3);
});
test("der Ausschnitt ist kurz und zeigt die Fundstelle auch in langem Text", () => {
  const long = [{ id: "x", title: "Lang", steps: [{ title: "S", lines: [{ text: "Anfang ".repeat(60) + "Zielwort" + " Ende".repeat(60) }] }] }];
  const h = searchContent(long, {}, "zielwort")[0].hits[0];
  assert.ok(h.text.length <= 130, String(h.text.length));
  assert.match(h.text, /Zielwort/);
  assert.match(h.text, /^…/);
});
test("ausgeblendete Karten der Lektion werden nicht gefunden", async () => {
  const { cardKey } = await import("../src/review.js");
  const hidden = { a: { hidden: [cardKey({ front: "Was ist VHDX?" })] } };
  assert.deepEqual(searchContent(lessons, hidden, "virtuelle datenträger"), []);
});

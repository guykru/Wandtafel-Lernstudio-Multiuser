// Suche ruhiger und treffsicherer (30.11.2026): Inhalt zählt ab Wortanfang, erst ab 3 Zeichen, Titel zuerst, Inhalt gedämpft.
import test from "node:test";
import assert from "node:assert/strict";
import { searchContent, renderSearch } from "../src/search.js";
import { findLessons } from "../src/quick-open.js";
import { makeDom } from "./dom.js";

const L = (id, title, text) => ({ id, title, steps: [{ title: "S", lines: [{ text }] }] });
const lessons = [L("a", "Azure Virtual Desktop", "Host Pool in Azure."), L("b", "Autistic Burnout", "Die Kapazität ist erschöpft."), L("c", "FSLogix", "Profile liegen auf Azure Files im Profilcontainer.")];

test("Inhalt: ein Wortanfang zählt, ein Treffer mitten im Wort nicht (aze, pazi)", () => {
  const r = searchContent(lessons, {}, "aze");
  assert.deepEqual(searchContent(lessons, {}, "kapaz").map((x) => x.id), ["b"]);
  assert.deepEqual(searchContent(lessons, {}, "pazi").map((x) => x.id), [], "mitten im Wort, kurz");
  assert.deepEqual(r.map((x) => x.id), []);
  assert.deepEqual(searchContent(lessons, {}, "azure").map((x) => x.id), ["a", "c"]);
});
test("Inhalt: ab 5 Zeichen zählt auch ein Treffer im zusammengesetzten Wort (container in Profilcontainer)", () => {
  assert.deepEqual(searchContent(lessons, {}, "container").map((x) => x.id), ["c"]);
});
test("Inhalt erst ab 3 Zeichen; Titel schon ab dem ersten", () => {
  assert.deepEqual(searchContent(lessons, {}, "az"), []);
  assert.deepEqual(findLessons(lessons, {}, "az").map((r) => r.id), ["a"]);
});
test("Vorschläge: Titel zuerst, höchstens 3 Treffer im Inhalt, gekennzeichnet", () => {
  const many = Array.from({ length: 8 }, (_, i) => L(`x${i}`, `Thema ${i}`, "Etwas über Kerberos."));
  const r = findLessons([...many, L("k", "Kerberos", "x")], {}, "kerberos");
  assert.equal(r[0].id, "k"); assert.equal(r[0].inContent, undefined);
  assert.equal(r.filter((x) => x.inContent).length, 3);
});
test("Treffer im Inhalt: Ausschnitt beginnt an einer Wortgrenze, die Fundstelle ist markiert", () => {
  const long = [L("z", "Lang", `${"Wort ".repeat(40)}hier steht Zielwort und danach ${"mehr ".repeat(40)}`)];
  const h = searchContent(long, {}, "zielwort")[0].hits[0];
  assert.match(h.text, /^… ?\S/); assert.doesNotMatch(h.text, /^…[a-z]{1,3} /, "kein abgeschnittenes Wort am Anfang");
  const doc = makeDom().document;
  const box = renderSearch(doc, searchContent(long, {}, "zielwort"), () => {});
  assert.equal(box.querySelector("mark").textContent, "Zielwort");
});
test("Liste unter der Karte: «Im Inhalt gefunden» ist zugeklappt und nennt die Zahl", () => {
  const doc = makeDom().document;
  const box = renderSearch(doc, searchContent(lessons, {}, "azure"), () => {});
  const d = box.querySelector("details");
  assert.ok(d); assert.equal(d.open, false);
  assert.equal(d.querySelector("summary").textContent, "Im Inhalt gefunden: 2 Lektionen");
});
test("Vorschlagsliste: vor dem ersten Inhaltstreffer steht «Im Inhalt»", async () => {
  const { attachSuggest } = await import("../src/suggest.js");
  const doc = makeDom().document;
  const h = (t, a = {}, ...kids) => { const n = doc.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== "") n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const input = doc.createElement("input"); doc.body.append(input);
  const s = attachSuggest({ h, input, find: (q) => findLessons([L("k", "Kerberos", "x"), L("m", "Thema", "Etwas über Kerberos.")], {}, q), open: () => {} });
  doc.body.append(s.node);
  input.value = "kerberos"; input.dispatchEvent(new doc.defaultView.Event("input"));
  const lis = [...s.node.children];
  assert.equal(lis[0].querySelector(".suggest-group"), null);
  assert.equal(lis[1].querySelector(".suggest-group").textContent, "Im Inhalt");
  assert.ok(lis[1].classList.contains("in-content"));
});
test("Vorschlag: der Hinweis beginnt kurz vor der Fundstelle (sonst wäre sie abgeschnitten)", () => {
  const r = findLessons([L("k", "Kerberos", "x"), L("m", "Thema", `${"Langer Vorlauf ohne Bezug ".repeat(4)}und dann Kerberos im Satz.`)], {}, "kerberos");
  const c = r.find((x) => x.inContent);
  assert.ok(c.hintAt <= 20, String(c.hintAt));
  assert.equal(c.hint.slice(c.hintAt, c.hintAt + c.hintLen), "Kerberos");
});

// Nachprüfung
import { findAt } from "../src/search.js";
test("findAt: Gross/Klein auf dem Originaltext, Stelle stimmt auch bei Zeichen, die klein länger werden", () => {
  const t = "İİİİ abc Kerberos";
  const at = findAt(t, "kerberos");
  assert.equal(t.slice(at, at + 8), "Kerberos");
  assert.equal(findAt("Profilcontainer", "container"), 6);
  assert.equal(findAt("Kapazität", "az"), -1);
  assert.equal(findAt("Use C++ now", "c++"), 4);
});
test("Titel: auch hier zählt der Wortanfang (az findet nicht «Kapazitätsplanung»)", () => {
  const r = findLessons([L("p", "Kapazitätsplanung", "x"), L("a", "Azure", "x")], {}, "az");
  assert.deepEqual(r.map((x) => x.id), ["a"]);
});
test("near(): langes Wort ohne Leerzeichen – Fundstelle bleibt vorne, kein doppeltes «…»", () => {
  const path = `C:\\${"Ordner\\".repeat(15)}Kerberos\\${"mehr\\".repeat(10)}`;
  const r = findLessons([L("k", "X", path)], {}, "kerberos").find((x) => x.inContent);
  assert.ok(r.hintAt <= 20, String(r.hintAt));
  assert.doesNotMatch(r.hint, /……/);
  assert.equal(r.hint.slice(r.hintAt, r.hintAt + r.hintLen), "Kerberos");
});
test("Schnellsuche (Cmd+K): Inhaltstreffer gedämpft, mit «Im Inhalt» und markierter Fundstelle", async () => {
  const { createQuickOpen } = await import("../src/quick-open.js");
  const doc = makeDom().document;
  const h = (t, a = {}, ...kids) => { const n = doc.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== "") n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const q = createQuickOpen({ h, doc, lessons: () => [L("k", "Kerberos", "x"), L("m", "Thema", "Etwas über Kerberos.")], open: () => {} });
  doc.body.append(q.node); q.show?.();
  const input = doc.getElementById("quick-input"); input.value = "kerberos"; input.dispatchEvent(new doc.defaultView.Event("input"));
  const lis = [...doc.querySelectorAll("#quick-list li")];
  assert.ok(lis[1].classList.contains("in-content"));
  assert.equal(lis[1].querySelector(".suggest-group").textContent, "Im Inhalt");
  assert.equal(lis[1].querySelector("mark").textContent, "Kerberos");
});

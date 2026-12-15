// Elfte Prüfung, B-1: Die Namenserkennung (name-match.js) läuft auch bei präparierten Lektionen schnell und liefert dasselbe wie vorher.
import test from "node:test";
import assert from "node:assert/strict";
import { matchesIn, namesIn, aliasMap } from "../src/name-match.js";
import { wordsOf, plain } from "../src/word-sync.js";

// Die Erkennung vor der Behebung (Wort für Wort an jeder Stelle), als Vergleich.
const SUFFIX = ["", "s", "n", "e", "en", "es", "er", "ern", "ns"];
const fits = (w, p) => !!w && (w === p || (p.length >= 3 && w.startsWith(p) && SUFFIX.includes(w.slice(p.length))));
function oldMatchesIn(text, elements, opts) {
  const said = wordsOf(text).map((w) => plain(w.text)), out = new Map();
  for (const { id, aliases } of aliasMap(elements, opts)) {
    const at = [];
    for (const a of aliases) for (let i = 0; i + a.length <= said.length; i++) if (a.every((p, k) => fits(said[i + k], p))) for (let k = 0; k < a.length; k++) at.push(i + k);
    if (at.length) out.set(id, [...new Set(at)]);
  }
  return out;
}

test("B-1: matchesIn und namesIn liefern für zufällige Tafeln und Sätze dasselbe wie die alte Erkennung", () => {
  let seed = 11;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const STEMS = ["benutzer", "host", "session", "gateway", "profil", "ab", "a", "b", "cloud", "cache", "vda", "citrix", "server", "profil-container", "dc"];
  const word = () => STEMS[rnd(STEMS.length)] + (rnd(3) ? "" : SUFFIX[rnd(SUFFIX.length)]) + (rnd(8) ? "" : ["ing", ".", ",", "!"][rnd(4)]);
  const phrase = (n) => Array.from({ length: 1 + rnd(n) }, word).join(rnd(9) ? " " : "/");
  for (let run = 0; run < 400; run++) {
    const elements = Array.from({ length: 1 + rnd(6) }, (_, k) => ({ type: rnd(5) ? "box" : "icon", id: `e${k}`, label: phrase(4), ...(rnd(3) ? {} : { sub: phrase(2) }) }));
    const text = Array.from({ length: rnd(40) }, () => (rnd(12) ? word() : "–")).join(" ");
    for (const opts of [undefined, { synonyms: true, sub: true }]) {
      assert.deepEqual([...matchesIn(text, elements, opts)], [...oldMatchesIn(text, elements, opts)], `Lauf ${run}: «${text}»`);
      assert.deepEqual([...namesIn(text, elements, opts)].sort(), [...oldMatchesIn(text, elements, opts).keys()].sort(), `Lauf ${run}`);
    }
  }
  // feste Fälle: Beugung, längeres Wort, Wortfolge, Überlappung
  const els = [{ type: "box", id: "h", label: "Session Host" }, { type: "box", id: "u", label: "Benutzer" }, { type: "box", id: "x", label: "a a b" }];
  assert.deepEqual([...matchesIn("Der Session Host des Benutzers, kein Hosting. a a a b", els)], [...oldMatchesIn("Der Session Host des Benutzers, kein Hosting. a a a b", els)]);
  assert.deepEqual([...namesIn("Der Session Host des Benutzers", els)].sort(), ["h", "u"]);
});

test("B-1: eine Tafel mit 60 langen Beschriftungen und 20 langen Sätzen aus demselben Wortmuster bremst die Erkennung nicht", () => {
  for (const [lab, txt] of [["a b ".repeat(50), "a b ".repeat(375)], ["aaa ".repeat(49) + "aab", "aaa ".repeat(375)], ["AT ".repeat(66), "AT ".repeat(500)]]) {
    const elements = Array.from({ length: 60 }, (_, k) => ({ type: "box", id: `e${k}`, label: lab }));
    const t = performance.now();
    for (let i = 0; i < 20; i++) namesIn(txt, elements);
    const ms = performance.now() - t;
    assert.ok(ms < 500, `${lab.slice(0, 8)}…: ${Math.round(ms)} ms`); // vorher 900 bis 4000 ms je Schritt
  }
});

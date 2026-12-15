// Elfte Prüfung, A-8 (auch B-7) und A-9: Kopien gesperrter Seiten und Nebenadressen desselben Hauses.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const { isProof, blockedSource } = await import("../src/schema.js");
const { setOwnLists, setListStorage, siteOf, independentCount } = await import("../src/source-trust.js");
const reset = () => { setListStorage(null); setOwnLists({}); };

test("A-8: Yandex-Übersetzer in der Pfadform (turbopages …/https/<Seite>) ist eine Kopie der gesperrten Seite", () => {
  reset();
  for (const u of ["https://translated.turbopages.org/proxy_u/en-de.de/https/en.wikipedia.org/wiki/X", "https://translated.turbopages.org/proxy_u/en-ru.ru.abc-123/https/www.reddit.com/r/sysadmin/",
    "https://translated.turbopages.org/proxy_u/en-de.de/http/stackoverflow.com/questions/1/x", "https://translated.turbopages.org/proxy_u/en-de.de/https/www.rt.com/news/1/"]) assert.equal(isProof({ url: u }), false, u);
  // eine freie Seite über denselben Dienst bleibt ein Beleg, zählt aber als dieselbe Seite wie direkt
  const via = "https://translated.turbopages.org/proxy_u/en-de.de/https/learn.microsoft.com/en-us/azure/x";
  assert.equal(isProof({ url: via }), true);
  assert.equal(siteOf(via), "microsoft.com");
  assert.equal(independentCount([{ url: via }, { url: "https://learn.microsoft.com/en-us/azure/x" }]), 1);
  // «https» als gewöhnliches Wort im Pfad sperrt nichts
  assert.equal(isProof({ url: "https://developer.mozilla.org/en-US/docs/Glossary/https" }), true);
  assert.equal(isProof({ url: "https://example.ch/docs/https/einrichten" }), true);
});

test("A-8/B-7: weitere Kopien von Wikipedia, Reddit und Stack Overflow zählen nie als Beleg", () => {
  reset();
  for (const u of ["https://stackprinter.appspot.com/export?question=1&service=stackoverflow", "https://www.wikizero.org/wiki/en/X", "https://en.wikibrief.org/wiki/X", "https://de.wikibrief.org/wiki/X", "https://second.wiki/wiki/x",
    "https://de.zxc.wiki/wiki/X", "https://everybodywiki.com/X", "https://en.everybodywiki.com/X", "https://wikimonde.com/x", "https://dbpedia.org/page/X", "https://www.unddit.com/r/x", "https://www.reveddit.com/x",
    "https://www.removeddit.com/r/x", "https://safereddit.com/r/x", "https://rdt.li/x"]) { assert.equal(blockedSource(u), true, u); assert.equal(isProof({ url: u }), false, u); }
  // andere Anwendungen bei appspot.com und ähnlich klingende Seiten bleiben frei
  for (const u of ["https://meine-app.appspot.com/x", "https://learn.microsoft.com/en-us/answers/questions/1", "https://www.mediawiki.org/wiki/X", "https://stackoverflow.blog/x"]) assert.equal(isProof({ url: u }), true, u);
});

test("A-9: Nebenadressen desselben Hauses sind ein Herausgeber", () => {
  reset();
  const n = (...urls) => independentCount(urls.map((url) => ({ url })));
  assert.equal(n("https://learn.microsoft.com/a", "https://code.visualstudio.com/docs/x"), 1);
  assert.equal(n("https://learn.microsoft.com/a", "https://aka.ms/abc"), 1);
  assert.equal(n("https://learn.microsoft.com/a", "https://devblogs.microsoft.com/x", "https://visualstudio.microsoft.com/x", "https://marketplace.visualstudio.com/y"), 1);
  assert.equal(n("https://cloud.google.com/a", "https://developers.google.com/b", "https://developer.android.com/c"), 1);
  assert.equal(n("https://www.redhat.com/a", "https://access.redhat.com/b", "https://docs.fedoraproject.org/c"), 1);
  assert.equal(n("https://www.srf.ch/a", "https://www.rts.ch/b", "https://www.swissinfo.ch/c", "https://www.rsi.ch/d", "https://www.rtr.ch/e", "https://www.srgssr.ch/f"), 1);
  // verschiedene Häuser bleiben zwei
  assert.equal(n("https://www.srf.ch/a", "https://www.nzz.ch/b"), 2);
  assert.equal(n("https://learn.microsoft.com/a", "https://cloud.google.com/b"), 2);
});

test("A-8/A-9: der Task-Text nennt die Listen nicht und entspricht weiter build-prompt.js", () => {
  const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  const built = execFileSync(process.execPath, [fileURLToPath(new URL("../task/build-prompt.js", import.meta.url))], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  assert.equal(built, md);
  for (const w of ["wikizero", "turbopages", "stackprinter", "srgssr"]) assert.equal(md.includes(w), false, w);
});

// Neunte Prüfung (8.12.2026), Quellen: Sperrlisten, Kopien, Umleitungen, Gründe.
import { test } from "node:test";
import assert from "node:assert/strict";
import { blockedSource, isProof, validateLesson, coverage, termProblem, parseLessonText } from "../src/schema.js";
import { PROPAGANDA, BLOCKED, MIRRORS, setOwnLists, setListStorage, siteOf, blockKind, stepLevels, ownLists, trustedUrl, uselessTrust } from "../src/source-trust.js";
import { sourcesPart } from "../src/lesson-links.js";

const goog = (h) => h.replace(/-/g, "--").replace(/\./g, "-"); // Google: «.» → «-», «-» → «--»

test("B1 feste Sperrliste: Seiten mit Bindestrich über translate.goog und AMP-Cache sind gesperrt", () => {
  const through = [];
  for (const h of [...PROPAGANDA, ...BLOCKED, ...MIRRORS].filter((x) => x.includes("-")))
    for (const u of [`https://${goog(h)}.translate.goog/artikel?_x_tr_sl=en&_x_tr_tl=de`, `https://www-${goog(h)}.translate.goog/a`, `https://${goog(h)}.cdn.ampproject.org/x`, `https://${goog("www." + h)}.cdn.ampproject.org/i/s/x`, `https://${goog(h)}.ezproxy.uni.example/a`])
      if (!blockedSource(u) || isProof({ url: u })) through.push(u);
  assert.deepEqual(through, []);
  assert.equal(blockedSource("https://en-m-wikipedia-org.translate.goog/wiki/X"), true); // einfache Form wie bisher
  assert.equal(blockedSource("https://learn-microsoft-com.translate.goog/de-de/azure"), false); // fremde Seite bleibt erlaubt
});

test("B2 eigene Liste «Nie verwenden»: Bindestrich-Seite über translate.goog ist gesperrt, die Ampel bleibt rot", () => {
  setListStorage(null); setOwnLists({ blockHosts: "boese-seite.ch", trustHosts: "" });
  try {
    const u = "https://boese--seite-ch.translate.goog/a";
    assert.equal(blockedSource(u), true);
    assert.equal(blockKind(u), "own");
    const step = { title: "a", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: "b", col: 1, row: 0, label: "B" }] }, lines: [{ text: "x", reveal: ["a", "b"] }] };
    const l = validateLesson({ title: "t", topic: "t", status: "researched", sourceType: "research", steps: [step], sources: [{ title: "x", url: u, kind: "vendor", supports: [1] }] }).lesson;
    assert.equal(l.sources[0].blocked, true);
    assert.notEqual(coverage(l)?.levels?.[0]?.level, "ok");
  } finally { setOwnLists({ blockHosts: "", trustHosts: "" }); }
});

test("B3 Google-AMP ohne /s/ trägt eine gesperrte Seite nicht als Beleg durch", () => {
  assert.equal(blockedSource("https://www.google.com/amp/s/en.wikipedia.org/wiki/X"), true);
  assert.equal(blockedSource("https://www.google.com/amp/en.wikipedia.org/wiki/X"), true);
  assert.equal(isProof({ url: "https://www.google.com/amp/en.wikipedia.org/wiki/X" }), false);
  assert.equal(siteOf("https://www.google.com/amp/blog.example.com/a"), "example.com");
  assert.equal(siteOf("https://www.google.com/search?q=amp"), "google.com");
});

test("B4 eine Umleitung auf dieselbe Seite ist kein zweiter Herausgeber", () => {
  const m = "https://blog.example.com/artikel";
  for (const u of ["https://www.google.com/url?q=" + m, "https://www.google.ch/url?url=" + encodeURIComponent(m), "https://www.bing.com/ck/a?u=a1" + btoa(m), "https://duckduckgo.com/l/?uddg=" + encodeURIComponent(m), "https://l.facebook.com/l.php?u=" + encodeURIComponent(m), "https://12ft.io/proxy?q=" + encodeURIComponent(m), "https://translate.yandex.com/translate?url=" + encodeURIComponent(m)]) {
    assert.equal(siteOf(u), "example.com", u);
    assert.equal(stepLevels([{ url: m, supports: [1], kind: "expert" }, { url: u, supports: [1], kind: "expert" }], [0])[0].level, "unsure", u);
  }
  // zwei wirklich verschiedene Seiten zählen weiter als zwei
  assert.equal(stepLevels([{ url: m, supports: [1], kind: "expert" }, { url: "https://andere.example.org/a", supports: [1], kind: "expert" }], [0])[0].level, "ok");
  assert.equal(siteOf("https://www.bing.com/search?q=dns"), "bing.com");
});

test("B5 gesperrte Seite hinter Bing-Umleitung oder doppelt kodiert: richtiger Grund, kein Link", () => {
  setListStorage(null); setOwnLists({ blockHosts: "boese-seite.ch", trustHosts: "" });
  try {
    const el = (tag, attrs = {}, ...kids) => ({ tag, attrs, kids: kids.flat().filter(Boolean), appendChild(k) { this.kids.push(k); } });
    const urls = ["https://www.bing.com/ck/a?u=a1" + btoa("https://www.rt.com/news/1").replace(/=+$/, ""), "https://www.google.com/url?url=" + encodeURIComponent(encodeURIComponent("https://boese-seite.ch/a")), "https://news--front-info.translate.goog/a"];
    for (const u of urls) assert.equal(blockedSource(u), true, u);
    assert.deepEqual(urls.map(blockKind), ["propaganda", "own", "propaganda"]);
    const links = (n) => (n?.tag === "a" ? [n.attrs.href] : (n?.kids ?? []).flatMap(links));
    assert.equal(links(sourcesPart(el, urls.map((url) => ({ title: "x", url, blocked: true })), {})).length, 0);
    assert.equal(blockKind("https://en.wikipedia.org/wiki/X"), "forum");
  } finally { setOwnLists({ blockHosts: "", trustHosts: "" }); }
});

test("B6 Suchbegriffe mit «::» sind keine IP-Adresse; echte IPv6-Adressen bleiben gesperrt", () => {
  for (const t of ["AWS::S3::Bucket", "std::chrono", "[Math]::Round", "Foo::Bar::Baz"]) assert.equal(termProblem(t), "", t);
  for (const t of ["fe80::1", "::1", "2001:db8::ff00:42:8329", "Server 2001:db8:0:1::10 fällt aus", "fd00:1:2:3:4:5:6:7"]) assert.equal(termProblem(t), "IP-Adressen gehen nicht ins Web.", t);
});

test("B8 eine geschweifte Klammer im Begleittext vor dem JSON stört nicht", () => {
  assert.deepEqual(parseLessonText('Hier die Tipps {wie gewünscht}: {"tips":[{"topic":"A"}]}'), { tips: [{ topic: "A" }] });
  assert.deepEqual(parseLessonText('{"a":1} und {"b":2}'), { a: 1 });
  assert.equal(parseLessonText("{".repeat(50) + '{"a":1}'), null); // Obergrenze der Versuche
  assert.equal(parseLessonText("kein JSON {offen"), null);
  const t0 = performance.now(); parseLessonText("{x} ".repeat(200000)); assert.ok(performance.now() - t0 < 200);
});

test("C6 «Immer vertrauen»: Hosting-Endungen und blogspot mit jeder Länderendung gelten nie als Ganzes", () => {
  setListStorage(null);
  const shared = ["web.app", "azurewebsites.net", "pages.dev", "netlify.app", "vercel.app", "herokuapp.com", "blogspot.ch", "blogspot.de", "blogspot.co.uk", "wordpress.org", "gitlab.io", "readthedocs.io", "sites.google.com", "notion.site", "wixsite.com", "weebly.com", "tumblr.com", "livejournal.com", "blob.core.windows.net", "s3.amazonaws.com", "cloudfront.net", "translate.goog", "github.io", "blogspot.com"];
  try {
    setOwnLists({ trustHosts: shared.join("\n") + "\nmeinblog.pages.dev\nlearn.microsoft.com", blockHosts: "" });
    assert.deepEqual(ownLists().trust, ["meinblog.pages.dev", "learn.microsoft.com"]);
    for (const u of ["https://irgendwer.web.app/a", "https://angreifer.azurewebsites.net/doc", "https://fake-microsoft.pages.dev/", "https://propaganda.blogspot.ch/x"]) assert.equal(trustedUrl(u), false, u);
    assert.equal(trustedUrl("https://meinblog.pages.dev/a"), true); // die eigene Unteradresse bleibt möglich
    assert.deepEqual(uselessTrust(shared.join("\n"), ""), shared); // die Einstellungen nennen sie unter «Gilt nicht»
  } finally { setOwnLists({ trustHosts: "", blockHosts: "" }); }
});

// Nachprüfung der elften Prüfung, N-2: Hostname mit Schlusspunkt, Port, Grossschreibung oder Benutzerteil in einer getragenen Adresse.
import test from "node:test";
import assert from "node:assert/strict";
const { isProof } = await import("../src/schema.js");
const { setOwnLists, setListStorage, siteOf, independentCount } = await import("../src/source-trust.js");
const reset = () => { setListStorage(null); setOwnLists({}); };

const spellings = (h) => [h, `${h}.`, `${h}:443`, `${h}.:443`, h.toUpperCase(), `user@${h}`, `user:pw@${h}`, `user@${h}.:443`];
const FORMS = {
  turbopages: (h) => `https://translated.turbopages.org/proxy_u/en-de.de.abc/https/${h}/wiki/DNS`,
  "AMP-Cache": (h) => `https://cdn.ampproject.org/c/s/${h}/wiki/DNS`,
  "Google AMP": (h) => `https://www.google.com/amp/s/${h}/wiki/DNS`,
  "Google-Cache": (h) => `https://webcache.googleusercontent.com/search?q=cache:${h}/wiki/DNS`,
  "Google-Cache mit Kennung": (h) => `https://webcache.googleusercontent.com/search?q=cache:AbC12:${h}/wiki/DNS`,
  Lesedienst: (h) => `https://r.jina.ai/https://${h}/wiki/DNS`,
  "Lesedienst ohne https": (h) => `https://r.jina.ai/${h}/wiki/DNS`,
  Archiv: (h) => `https://web.archive.org/web/2024/https://${h}/wiki/DNS`,
  "archive.ph": (h) => `https://archive.ph/2024/${h}/wiki/DNS`,
  Umleitung: (h) => `https://www.google.com/url?q=https://${h}/wiki/DNS`,
  "Umleitung ohne https": (h) => `https://www.google.com/url?q=${h}/wiki/DNS`,
  Übersetzer: (h) => `https://translate.google.com/translate?u=https://${h}/wiki/DNS`,
  DuckDuckGo: (h) => `https://duckduckgo.com/l/?uddg=${encodeURIComponent(`https://${h}/wiki/DNS`)}`,
  Bing: (h) => `https://www.bing.com/ck/a?u=a1${btoa(`https://${h}/wiki/DNS`).replace(/=+$/, "")}`,
  Yandex: (h) => `https://translate.yandex.com/translate?url=https://${h}/wiki/DNS`,
};

test("N-2: gesperrte Seite in einer Kopie zählt in keiner Schreibweise des Hostnamens als Beleg", () => {
  reset();
  for (const base of ["en.wikipedia.org", "www.reddit.com", "stackoverflow.com"]) for (const [name, form] of Object.entries(FORMS)) for (const h of spellings(base)) {
    const u = form(h); assert.equal(isProof({ url: u }), false, `${name}: ${u}`);
  }
});

test("N-2: freie Seite über eine Kopie zählt in jeder Schreibweise als derselbe Herausgeber wie direkt", () => {
  reset();
  const direct = "https://learn.microsoft.com/en-us/x";
  for (const [name, form] of Object.entries(FORMS)) for (const h of spellings("learn.microsoft.com")) {
    const u = form(h);
    assert.equal(isProof({ url: u }), true, `${name}: ${u}`);
    assert.equal(siteOf(u), "microsoft.com", `${name}: ${u}`);
    assert.equal(independentCount([{ url: u }, { url: direct }]), 1, `${name}: ${u}`);
  }
});

test("N-2: Gegenprobe: gewöhnliche Adressen bleiben, was sie waren", () => {
  reset();
  for (const u of ["https://developer.mozilla.org/en-US/docs/Glossary/https", "https://example.ch/docs/https/einrichten", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview.html",
    "https://www.rfc-editor.org/rfc/rfc9110.html", "https://www.google.com/url?q=dns", "https://example.ch/a?q=cache:abc"]) assert.equal(isProof({ url: u }), true, u);
  assert.equal(siteOf("https://www.google.com/url?q=dns"), "google.com");
  assert.equal(siteOf("https://translated.turbopages.org/proxy_u/en-de.de/https/kein-host/x"), "turbopages.org");
});

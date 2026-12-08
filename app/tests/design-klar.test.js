// Design «Klar» (Entscheid Guy, 5.12.2026): ersetzt «Hell» (paper) und «Dunkel» (modern); Kreidetafel, Schiefertafel und fleXunite bleiben.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const tokens = (theme) => {
  const m = css.match(new RegExp(`:root\\[data-theme="${theme}"\\] \\{([^}]*)\\}`));
  assert.ok(m, "Tokenblock für " + theme);
  return Object.fromEntries([...m[1].matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
};
const lum = (hex) => {
  const c = hex.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("Klar hell: hellgraue Seite, weisse Karte (Aufbau der Kreidetafel, 7.12.2026), Blau als einziger Akzent", () => {
  const t = tokens("paper");
  assert.equal(t.page, "#F5F5F7");
  assert.equal(t.board, "#FFFFFF");
  assert.equal(t["box-fill"], "#FFFFFF");
  assert.equal(t.accent, "#0B63CE");
});
test("Klar dunkel: fast schwarze Seite, hellerer Akzent", () => {
  const t = tokens("modern");
  assert.equal(t.page, "#0E0F12");
  assert.equal(t.accent, "#4C9AFF");
});
for (const theme of ["paper", "modern"]) {
  test(`Klar (${theme}): Schrift und Akzent lesbar auf Seite, Tafel und Kästen (mind. 4,5:1)`, () => {
    const t = tokens(theme);
    for (const bg of ["page", "board", "box-fill", "board-dark"]) {
      assert.ok(contrast(t.chalk, t[bg]) >= 4.5, `chalk auf ${bg}`);
      assert.ok(contrast(t["chalk-dim"], t[bg]) >= 4.5, `chalk-dim auf ${bg}`);
      assert.ok(contrast(t.accent, t[bg]) >= 4.5, `accent auf ${bg}`);
    }
    assert.ok(contrast(t["accent-ink"], t.accent) >= 4.5, "Schrift auf Akzent");
  });
}
test("Klar: Systemschrift, Karte mit Haarlinie statt Holzrahmen, runde Knöpfe", () => {
  for (const theme of ["paper", "modern"]) assert.match(tokens(theme)["hand-font"], /^-apple-system/);
  const block = css.slice(css.indexOf("/* Design «Klar»"));
  assert.ok(block.length > 100, "eigener Abschnitt «Klar»");
  assert.match(block, /:not\(\.focus-mode\) \.app \.frame \{ border: 1px solid var\(--hair\); border-radius: 22px; box-shadow: var\(--shadow\); \}/);
  assert.match(block, /button \{[^}]*border-radius: 999px/);
});
test("Kreidetafel bleibt unverändert", () => {
  assert.match(css, /^:root \{ --board:#2f4636; --board-dark:#273b2d; --wood:#6b4a2b;/);
});
// Nachbefunde der unabhängigen Prüfung (5.12.2026)
const klar = () => css.slice(css.indexOf("/* Design «Klar» (Entscheid"));
test("Klar: Zustände der Kartenpunkte (Treffer, gewählt, Aufräumen) kommen nach der Grundregel und gelten weiter", () => {
  const b = klar(), base = b.indexOf("svg.map .node > rect:not(.bar)");
  assert.ok(base > 0, "Grundregel nur für den Kasten selbst (nicht das Abzeichen «veraltet»)");
  for (const sel of ["svg.map .node.hit > rect:not(.bar)", "svg.map .node.picked > rect:not(.bar)", "svg.map.tidy .node > rect:not(.bar)", "svg.map.tidy .node:not(.picked) > rect:not(.bar)", "svg.map.tidy .node.picked > rect:not(.bar)"]) {
    const i = b.indexOf(sel); assert.ok(i > base, sel);
  }
  assert.doesNotMatch(b, /svg\.map \.node rect:not\(\.bar\)/, "keine Regel, die auch das Abzeichen trifft");
});
test("Klar: Schnellversion gut sichtbar umrandet (chalk-dim wie die Legende)", () => {
  assert.match(klar(), /svg\.map \.node\.quick > rect:not\(\.bar\) \{[^}]*stroke: var\(--chalk-dim\)/);
});
test("Klar: Kopfzeile wie die Kreidetafel, ohne Glasleiste und nicht klebend", () => {
  const b = klar();
  assert.doesNotMatch(b, /\.topbar \{[^}]*(backdrop-filter|position: sticky)/);
  assert.doesNotMatch(b, /--topbar-h/);
  assert.doesNotMatch(b, /\.topbar a\[aria-current="page"\] \{[^}]*border-color: transparent/, "aktiver Reiter bleibt umrandet");
});
// Aufbau der Kreidetafel im Stil Klar (Entscheid Guy, 7.12.2026)
test("Klar: Tafel ohne eigene graue Insel, Linien der Wandtafel gestrichelt wie bei der Kreide", () => {
  const b = klar();
  assert.doesNotMatch(b, /\.boardwrap[^{]*\{[^}]*border-radius: 24px/);
  assert.doesNotMatch(b, /svg\.map line \{[^}]*stroke-dasharray: none/);
});
test("Klar: Karte und Titel schlagen die älteren Regeln für helle Designs, aber nicht das Vollbild", () => {
  const b = klar();
  assert.match(b, /\[data-theme\]:not\(\.focus-mode\) \.app \.frame h2|\[data-theme\] \.app \.frame h2 \{ font-size: 28px/);
  assert.match(b, /@media \(width <= 600px\) \{[^\n]*\.app \.frame h2 \{ font-size: 24px; \}/);
  assert.match(css, /:root\.focus-mode \.frame \{ border-width: 0; padding: 0; background: none; box-shadow: none; \}/);
});
// Schiefertafel und fleXunite im selben Stil (Entscheid Guy, 7.12.2026): eigene Farben, Aufbau und Schrift wie «Klar»
for (const theme of ["slate", "flexunite"]) {
  test(`${theme}: Systemschrift, kein Holzrahmen, Haarlinie und Schatten; Farben lesbar (mind. 4,5:1)`, () => {
    const t = tokens(theme);
    assert.match(t["hand-font"], /^-apple-system/);
    assert.equal(t["frame-width"], "0px");
    assert.ok(t.hair && t.shadow, "Haarlinie und Schatten");
    assert.match(t["box-fill"], /^#/, "Kästen gefüllt wie bei Klar");
    for (const bg of ["page", "board", "box-fill", "board-dark"]) {
      assert.ok(contrast(t.chalk, t[bg]) >= 4.5, `chalk auf ${bg}`);
      assert.ok(contrast(t["chalk-dim"], t[bg]) >= 4.5, `chalk-dim auf ${bg}`);
      assert.ok(contrast(t.accent, t[bg]) >= 4.5, `accent auf ${bg}`);
    }
    assert.match(klar(), new RegExp(`:root:is\\([^)]*\\[data-theme="${theme}"\\][^)]*\\)\\[data-theme\\]:not\\(\\.focus-mode\\) \\.app \\.frame \\{`));
  });
}
// Nachbefunde der unabhängigen Prüfung (7.12.2026)
test("Klar-Designs: Vollbild-Halos in der Seitenfarbe (keine Insel mehr), Mini-Tafeln in der Karte mit Kartenfarbe", () => {
  const b = klar();
  assert.doesNotMatch(b, /\.focus-mode svg\.board:not\(\.mini\) \{ --surface: var\(--board\); \}/);
  assert.doesNotMatch(b, /svg\.board\.mini \{ --surface: var\(--page\); \}/);
  assert.match(css, /:root\.focus-mode svg\.board \{ --surface: var\(--page\); \}/);
});
test("fleXunite: hervorgehobener Satz ohne Sonderformat der Kreideschrift", () => {
  assert.doesNotMatch(css, /data-theme="flexunite"\] \.spoken p\.now/);
});

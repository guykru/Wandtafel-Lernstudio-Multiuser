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

test("Klar hell: weisse Seite, graue Tafelfläche, Blau als einziger Akzent", () => {
  const t = tokens("paper");
  assert.equal(t.page, "#FFFFFF");
  assert.equal(t.board, "#F4F5F7");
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
test("Klar: Systemschrift, keine Holzrahmen, runde Knöpfe", () => {
  for (const theme of ["paper", "modern"]) assert.match(tokens(theme)["hand-font"], /^-apple-system/);
  const block = css.slice(css.indexOf("/* Design «Klar»"));
  assert.ok(block.length > 100, "eigener Abschnitt «Klar»");
  assert.match(block, /\.frame \{[^}]*border: 0/);
  assert.match(block, /button \{[^}]*border-radius: 999px/);
});
test("Kreidetafel bleibt unverändert", () => {
  assert.match(css, /^:root \{ --board:#2f4636; --board-dark:#273b2d; --wood:#6b4a2b;/);
});

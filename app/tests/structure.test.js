import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Regel: Neue Funktionen kommen als eigene Datei mit eigenen Tests; app.js verdrahtet nur.
// Wächst eine dieser Dateien über die Grenze, wird ausgelagert statt die Grenze erhöht.
const lines = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").split("\n").length;
for (const [file, max] of [["app.js", 450], ["lesson-view.js", 480], ["map-view.js", 480]]) {
  test(`${file} bleibt unter ${max} Zeilen`, () => { assert.ok(lines(file) <= max, `${file} hat ${lines(file)} Zeilen`); });
}

// Jeder Name, den eine Ansicht aus ihrem Paket (ctx) nimmt, muss im Paket stehen: ein fehlender wäre still «undefined».
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
const keysOf = (name) => { const m = src("app.js").match(new RegExp(`const ${name} = \\{([^\\n]*)\\};`)); return new Set(m[1].split(",").map((k) => k.trim().split(":")[0].trim()).filter(Boolean)); };
const taken = (file) => [...src(file).matchAll(/const \{([^}]*)\} = ctx;/g)].flatMap((m) => m[1].split(",").map((k) => k.trim()).filter(Boolean));
for (const [ctx, files] of [["lessonCtx", ["lesson-view.js", "lesson-parts.js", "notes-view.js", "ask-view.js", "aids-view.js"]], ["settingsCtx", ["settings-view.js"]], ["picoCtx", ["pico-view.js"]], ["mapCtx", ["map-view.js", "map-tips.js", "map-create.js"]], ["cardsCtx", ["cards-view.js", "mixed-view.js"]]]) {
  test(`${ctx} enthält alles, was ${files.join(" und ")} daraus nehmen`, () => {
    const keys = keysOf(ctx);
    const missing = files.flatMap(taken).filter((k) => !keys.has(k));
    assert.deepEqual(missing, []);
    assert.ok(files.flatMap(taken).length > 10);
  });
}
test("das Paket der Lektion bringt den Neuaufbau über die App mit (again)", () => { assert.ok(keysOf("lessonCtx").has("again")); });

// Namensprüfung: läuft mit, wenn ESLint installiert ist. Ein unbekannter Name fällt so sofort auf, nicht erst beim Klick.
import { spawnSync } from "node:child_process";
test("keine unbekannten Namen in src (ESLint no-undef)", (t) => {
  const root = new URL("..", import.meta.url).pathname;
  const r = spawnSync("eslint", ["--quiet", "src"], { cwd: root, encoding: "utf8" });
  if (r.error) { t.skip("ESLint ist nicht installiert"); return; }
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

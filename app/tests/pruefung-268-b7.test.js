// Fable-Prüfung PR 268, B-7: Randfälle des Übertrag-Skripts (scripts/uebertrag-multiuser.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { uebertrag } from "../scripts/uebertrag-multiuser.mjs";

const SCRIPT = fileURLToPath(new URL("../scripts/uebertrag-multiuser.mjs", import.meta.url));
const sh = (cwd, ...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd, encoding: "utf8" }).trim();
const put = (root, f, t) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), t); };
const body = (n) => Array.from({ length: 12 }, (_, i) => `zeile ${i} ${n}`).join("\n") + "\n";
const mk = (name) => mkdtempSync(join(tmpdir(), name));
function repo(base, change, zielFiles = base) {
  const haupt = mk("haupt-"), ziel = mk("ziel-");
  sh(haupt, "init", "-q"); mkdirSync(join(ziel, "app"));
  for (const [f, t] of Object.entries(base)) put(haupt, f, t);
  for (const [f, t] of Object.entries(zielFiles)) put(ziel, "app/" + f, t);
  sh(haupt, "add", "-A"); sh(haupt, "commit", "-qm", "basis");
  const seit = sh(haupt, "rev-parse", "HEAD");
  change(haupt); sh(haupt, "add", "-A"); sh(haupt, "commit", "-qm", "neu");
  return { haupt, ziel, seit };
}

test("b: Dateinamen mit Umlaut werden übertragen, nicht still übergangen", () => {
  const { haupt, ziel, seit } = repo({ "docs/Übergabe.md": body("a") }, (h) => put(h, "docs/Übergabe.md", body("NEU")));
  const r = uebertrag({ haupt, ziel, seit, anwenden: true });
  assert.deepEqual(r.kopiert, ["docs/Übergabe.md"]);
  assert.equal(readFileSync(join(ziel, "app/docs/Übergabe.md"), "utf8"), body("NEU"));
});
test("c: im Ziel fehlende, im Hauptrepo nur geänderte Datei ist Handarbeit, wird nicht wieder angelegt", () => {
  const { haupt, ziel, seit } = repo({ "src/weg.js": body("a") }, (h) => put(h, "src/weg.js", body("NEU")), {});
  const r = uebertrag({ haupt, ziel, seit, anwenden: true });
  assert.deepEqual(r.kopiert, []);
  assert.match(r.handarbeit.join(), /src\/weg\.js/);
  assert.equal(existsSync(join(ziel, "app/src/weg.js")), false);
});
test("f: Binärdatei auf beiden Seiten geändert: Handarbeit (nicht zusammenführbar), Ziel bleibt", () => {
  const bin = (x) => Buffer.from([0, 1, 2, 0, x, 255, 0, 7]);
  const { haupt, ziel, seit } = repo({ "vendor/x.bin": bin(1) }, (h) => put(h, "vendor/x.bin", bin(2)), { "vendor/x.bin": bin(3) });
  const r = uebertrag({ haupt, ziel, seit, anwenden: true });
  assert.match(r.handarbeit.join(), /vendor\/x\.bin \(nicht zusammenführbar/);
  assert.deepEqual(readFileSync(join(ziel, "app/vendor/x.bin")), bin(3));
});
test("e: ein Pfad, der über einen Link aus app/ hinausführt, wird nicht beschrieben", () => {
  const { haupt, ziel, seit } = repo({ "src/a.js": body("a") }, (h) => put(h, "src/neu.js", body("NEU")), {});
  const aussen = mk("aussen-"); symlinkSync(aussen, join(ziel, "app/src"));
  assert.throws(() => uebertrag({ haupt, ziel, seit, anwenden: true }), /ausserhalb/);
  assert.equal(existsSync(join(aussen, "neu.js")), false);
});
test("e: Zielordner ohne app/ wird abgelehnt", () => {
  const { haupt, seit } = repo({ "src/a.js": body("a") }, (h) => put(h, "src/a.js", body("NEU")));
  assert.throws(() => uebertrag({ haupt, ziel: mk("falsch-"), seit }), /app\//);
});
test("d: --seit muss ein Commit-Hash sein (keine git-Option)", () => {
  const { haupt, ziel } = repo({ "src/a.js": body("a") }, (h) => put(h, "src/a.js", body("NEU")));
  const out = join(mk("opt-"), "geschrieben.txt");
  assert.throws(() => uebertrag({ haupt, ziel, seit: `--output=${out}` }), /Commit/);
  assert.equal(existsSync(out), false);
});
test("a: Aufruf aus einem Ordner mit Leerzeichen erkennt den direkten Start (ohne Argumente: Hilfe, Status 2)", () => {
  const dir = join(mk("mit leer-"), "scripts"); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "uebertrag-multiuser.mjs"), readFileSync(SCRIPT));
  const r = spawnSync("node", [join(dir, "uebertrag-multiuser.mjs")], { encoding: "utf8", cwd: dir });
  assert.equal(r.status, 2); assert.match(r.stderr, /Aufruf/);
  rmSync(dirname(dir), { recursive: true, force: true });
});
test("Nachprüfung: Zieldatei als Link nach aussen wird nicht beschrieben", () => {
  const { haupt, ziel, seit } = repo({ "src/a.js": body("a") }, (h) => put(h, "src/a.js", body("NEU")), {});
  const aussen = join(mk("aussen-"), "a.js"); writeFileSync(aussen, body("a")); mkdirSync(join(ziel, "app/src")); symlinkSync(aussen, join(ziel, "app/src/a.js"));
  assert.throws(() => uebertrag({ haupt, ziel, seit, anwenden: true }), /Link/);
  assert.equal(readFileSync(aussen, "utf8"), body("a"));
});

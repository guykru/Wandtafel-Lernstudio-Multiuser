// Vorschlag 7 (16.12.2026): scripts/uebertrag-multiuser.mjs führt Änderungen des Hauptrepos per Dreiwegevergleich nach app/ des Multiuser-Repos.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { uebertrag } from "../scripts/uebertrag-multiuser.mjs";

const sh = (cwd, ...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd, encoding: "utf8" }).trim();
const put = (root, f, t) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), t); };
const body = (n) => Array.from({ length: 12 }, (_, i) => `zeile ${i} ${n}`).join("\n") + "\n";

function setup() {
  const haupt = mkdtempSync(join(tmpdir(), "haupt-")), ziel = mkdtempSync(join(tmpdir(), "ziel-"));
  sh(haupt, "init", "-q");
  const base = { "src/gleich.js": body("a"), "src/angepasst.js": body("b"), "src/konflikt.js": body("c"), "src/alt.js": body("d"), "src/unveraendert.js": body("e") };
  for (const [f, t] of Object.entries(base)) { put(haupt, f, t); put(ziel, "app/" + f, t); }
  put(ziel, "app/src/angepasst.js", body("b").replace("zeile 11 b", "zeile 11 PLATTFORM"));
  put(ziel, "app/src/konflikt.js", body("c").replace("zeile 5 c", "zeile 5 PLATTFORM"));
  sh(haupt, "add", "-A"); sh(haupt, "commit", "-qm", "basis");
  const seit = sh(haupt, "rev-parse", "HEAD");
  // Änderungen im Hauptrepo
  put(haupt, "src/gleich.js", body("a").replace("zeile 0 a", "zeile 0 NEU"));
  put(haupt, "src/angepasst.js", body("b").replace("zeile 0 b", "zeile 0 NEU"));
  put(haupt, "src/konflikt.js", body("c").replace("zeile 5 c", "zeile 5 NEU"));
  put(haupt, "src/neu.js", body("n"));
  put(haupt, "README.md", "ignoriert\n");
  sh(haupt, "rm", "-q", "src/alt.js");
  sh(haupt, "add", "-A"); sh(haupt, "commit", "-qm", "änderungen");
  return { haupt, ziel, seit };
}

test("Übertrag: kopiert unveränderte, führt angepasste zusammen, meldet Widersprüche, ignoriert README", () => {
  const { haupt, ziel, seit } = setup();
  const r = uebertrag({ haupt, ziel, seit });
  assert.deepEqual(r.kopiert.sort(), ["src/gleich.js", "src/neu.js"]);
  assert.deepEqual(r.zusammengefuehrt, ["src/angepasst.js"]);
  assert.equal(r.handarbeit.length, 1); assert.match(r.handarbeit[0], /^src\/konflikt\.js/);
  assert.deepEqual(r.geloescht, ["src/alt.js"]);
  assert.equal(existsSync(join(ziel, "app/src/neu.js")), false, "ohne --anwenden wird nichts geschrieben");
});
test("Übertrag mit anwenden: Anpassungen bleiben, Neues kommt, Konflikt-Datei bleibt unberührt", () => {
  const { haupt, ziel, seit } = setup();
  const vorher = readFileSync(join(ziel, "app/src/konflikt.js"), "utf8");
  uebertrag({ haupt, ziel, seit, anwenden: true });
  assert.match(readFileSync(join(ziel, "app/src/gleich.js"), "utf8"), /zeile 0 NEU/);
  const a = readFileSync(join(ziel, "app/src/angepasst.js"), "utf8");
  assert.match(a, /zeile 0 NEU/); assert.match(a, /zeile 11 PLATTFORM/);
  assert.equal(readFileSync(join(ziel, "app/src/konflikt.js"), "utf8"), vorher);
  assert.equal(existsSync(join(ziel, "app/src/neu.js")), true);
  assert.equal(existsSync(join(ziel, "app/src/alt.js")), false);
  assert.equal(existsSync(join(ziel, "app/README.md")), false);
});

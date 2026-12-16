#!/usr/bin/env node
// Übertrag ins Multiuser-Repo (Vorschlag 7, 16.12.2026): Was sich im Hauptrepo seit <sha> geändert hat, geht als Dreiwegevergleich
// (Basis = Hauptrepo bei <sha>, Ziel = app/ im Multiuser-Repo, Neu = Hauptrepo jetzt) nach app/. Plattform-Anpassungen im Multiuser-Repo
// bleiben dabei erhalten; nur echte Widersprüche melden sich als «Handarbeit». Schreibt nie ins Hauptrepo, committet und pusht nichts.
// Aufruf: node scripts/uebertrag-multiuser.mjs --seit <sha> --ziel <Ordner des Multiuser-Repos> [--anwenden]
// Ohne --anwenden nur Liste. Berücksichtigt src/, tests/, vendor/, docs/, styles.css, index.html (nicht CLAUDE.md, README.md, package*.json).
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync, rmSync, realpathSync, statSync, lstatSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

const WATCH = /^(src\/|tests\/|vendor\/|docs\/|styles\.css$|index\.html$)/;
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
const gitBuf = (cwd, ...a) => execFileSync("git", a, { cwd, maxBuffer: 1 << 28 });

// Der nächste vorhandene Ordner über p, echt aufgelöst (Links folgen)
const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
const realDir = (p) => { let d = dirname(p); while (!existsSync(d)) d = dirname(d); return realpathSync(d); };

export function uebertrag({ haupt, ziel, seit, anwenden = false }) {
  // Prüfung PR 268, B-7 d/e: --seit nur als Commit-Hash (sonst läse git ihn als Option); Ziel muss app/ haben, geschrieben wird nur darin
  if (!/^[0-9a-f]{7,40}$/.test(String(seit))) throw new Error(`--seit muss ein Commit-Hash sein (7 bis 40 Zeichen 0-9a-f): ${seit}`);
  const app = join(ziel, "app");
  if (!existsSync(app) || !statSync(app).isDirectory()) throw new Error(`Im Zielordner fehlt app/: ${ziel}`);
  const appReal = realpathSync(app);
  const out = { kopiert: [], zusammengefuehrt: [], handarbeit: [], geloescht: [], gleich: [] };
  // B-7 b: -z und quotePath aus, sonst setzt git Namen mit Umlaut in Anführungszeichen und sie fielen durch den Filter
  const parts = git(haupt, "-c", "core.quotePath=false", "diff", "--name-status", "--no-renames", "-z", seit, "HEAD").split("\0");
  const lines = []; for (let i = 0; i + 1 < parts.length; i += 2) lines.push([parts[i], parts[i + 1]]);
  const tmp = mkdtempSync(join(tmpdir(), "uebertrag-"));
  try {
    for (const [st, file] of lines) {
      if (!WATCH.test(file)) continue;
      const dst = join(app, file);
      const inside = realDir(dst);
      if (inside !== appReal && !inside.startsWith(appReal + sep)) throw new Error(`Ziel liegt ausserhalb von app/ (Link?): ${dst}`);
      if (isLink(dst)) throw new Error(`Ziel ist ein Link, wird nicht beschrieben (ausserhalb von app/?): ${dst}`);
      const neu = st === "D" ? null : gitBuf(haupt, "show", `HEAD:${file}`);
      const basis = st === "A" ? null : gitBuf(haupt, "show", `${seit}:${file}`);
      const mine = existsSync(dst) ? readFileSync(dst) : null;
      const write = (buf) => { if (!anwenden) return; mkdirSync(dirname(dst), { recursive: true }); writeFileSync(dst, buf); };
      if (neu === null) {
        if (mine && basis && mine.equals(basis)) { out.geloescht.push(file); if (anwenden) rmSync(dst); }
        else if (mine) out.handarbeit.push(`${file} (im Hauptrepo gelöscht, im Multiuser-Repo geändert)`);
        continue;
      }
      // B-7 c: fehlt eine nur geänderte Datei im Ziel, wurde sie dort bewusst entfernt: nicht still wieder anlegen
      if (!mine) { if (basis) out.handarbeit.push(`${file} (im Multiuser-Repo nicht vorhanden, im Hauptrepo geändert)`); else { out.kopiert.push(file); write(neu); } continue; }
      if (mine.equals(neu)) { out.gleich.push(file); continue; }
      if (basis && mine.equals(basis)) { out.kopiert.push(file); write(neu); continue; }
      if (!basis) { out.handarbeit.push(`${file} (in beiden Repos neu, verschieden)`); continue; }
      const [a, b, c] = ["ziel", "basis", "neu"].map((n, i) => { const p = join(tmp, n); writeFileSync(p, [mine, basis, neu][i]); return p; });
      let merged;
      try { merged = execFileSync("git", ["merge-file", "-p", a, b, c], { maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] }); }
      catch (e) {
        // B-7 f: Status ab 128 heisst Fehler (z. B. Binärdatei), nicht Anzahl Widersprüche
        if (e.status >= 128) { out.handarbeit.push(`${file} (nicht zusammenführbar, z. B. Binärdatei)`); continue; }
        if (e.status > 0 && e.stdout) { out.handarbeit.push(`${file} (${e.status} Widersprüche)`); continue; }
        throw e;
      }
      out.zusammengefuehrt.push(file); write(merged);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return out;
}

// B-7 a: direkter Start auch bei Leerzeichen oder Links im Pfad erkennen
const direct = (() => { try { return !!process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]); } catch { return false; } })();
if (direct) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
  const seit = arg("--seit"), ziel = arg("--ziel");
  if (!seit || !ziel) { console.error("Aufruf: node scripts/uebertrag-multiuser.mjs --seit <sha> --ziel <Multiuser-Ordner> [--anwenden]"); process.exit(2); }
  const haupt = git(process.cwd(), "rev-parse", "--show-toplevel").trim();
  let r;
  try { r = uebertrag({ haupt, ziel, seit, anwenden: process.argv.includes("--anwenden") }); } catch (e) { console.error(e.message); process.exit(2); }
  const show = (t, l) => l.length && console.log(`${t} (${l.length}):\n  ${l.join("\n  ")}`);
  show("Kopiert", r.kopiert); show("Zusammengeführt (Anpassungen bleiben)", r.zusammengefuehrt); show("Gelöscht", r.geloescht); show("Schon gleich", r.gleich);
  show("HANDARBEIT", r.handarbeit);
  console.log(process.argv.includes("--anwenden") ? "Angewendet. Nichts committet." : "Nur Liste. Mit --anwenden schreiben.");
  process.exit(r.handarbeit.length ? 1 : 0);
}

// Name der Kartenansicht: «Wandtafel» statt «Landkarte» (Wunsch Guy, 2.12.2026; zuerst «Lernkarte», dann «Wandtafel»).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

test("Kein «Landkarte» mehr in der Oberfläche; die Navigation heisst «Wandtafel»", () => {
  const dir = new URL("../src/", import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".js"))) assert.doesNotMatch(readFileSync(new URL(f, dir), "utf8"), /Landkarte/, f);
  assert.match(readFileSync(new URL("../src/app.js", import.meta.url), "utf8"), /karte: "Wandtafel"/);
});

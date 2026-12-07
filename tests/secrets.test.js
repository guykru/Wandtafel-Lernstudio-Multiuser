// The secret store keeps values encrypted at rest (DPAPI on Windows) and never in plain text on disk.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createSecrets } from "../lib/secrets.js";

test("secrets: DPAPI round trip, nothing readable on disk, delete", { skip: process.platform !== "win32" }, async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "wt-secrets-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, "secrets.json");
  const s = createSecrets({ file });
  await s.put("u1", "anthropic", "sk-ant-api03-very-secret-value");
  await s.put("u2", "github", "github_pat_other");
  const raw = await readFile(file, "utf8");
  assert.equal(raw.includes("very-secret"), false);
  assert.equal(raw.includes(Buffer.from("sk-ant-api03-very-secret-value").toString("base64")), false);
  const fresh = createSecrets({ file });
  assert.equal(await fresh.get("u1", "anthropic"), "sk-ant-api03-very-secret-value");
  assert.equal(await fresh.get("u1", "github"), null);
  await fresh.delete("u1", "anthropic");
  assert.equal(await createSecrets({ file }).get("u1", "anthropic"), null);
  assert.equal(await createSecrets({ file }).get("u2", "github"), "github_pat_other");
});

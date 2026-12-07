// Local secret store for the prototype. On Windows every value is encrypted with DPAPI (CurrentUser),
// so the file is useless to other accounts and machines. Step 2 replaces this with Key Vault.
// Values are cached in memory after first use; they never go to logs or to the browser.
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { execFile } from "node:child_process";
import path from "node:path";

const PS = `Add-Type -AssemblyName System.Security
$mode = $args[0]; $in = [Console]::In.ReadToEnd()
if ($mode -eq 'protect') { $b = [Text.Encoding]::UTF8.GetBytes($in); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($b, $null, 'CurrentUser')) }
else { $b = [Convert]::FromBase64String($in); [Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect($b, $null, 'CurrentUser')) }`;

function dpapi(mode, input) {
  return new Promise((resolve, reject) => {
    const child = execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `& {${PS}}`, mode], { windowsHide: true, maxBuffer: 1 << 20 }, (err, stdout) => {
      if (err) reject(new Error(`DPAPI ${mode} failed`)); else resolve(stdout.replace(/\r?\n$/, ""));
    });
    child.stdin.end(input);
  });
}

const plainCodec = { protect: async (s) => Buffer.from(s, "utf8").toString("base64"), unprotect: async (s) => Buffer.from(s, "base64").toString("utf8") };
const dpapiCodec = { protect: (s) => dpapi("protect", s), unprotect: (s) => dpapi("unprotect", s) };

export function createSecrets({ file, codec = process.platform === "win32" ? dpapiCodec : (process.env.WT_INSECURE_SECRETS === "1" ? plainCodec : null) } = {}) {
  if (!codec) throw new Error("No secret protection available on this platform (set WT_INSECURE_SECRETS=1 for development only)");
  const cache = new Map();
  let chain = Promise.resolve();
  const load = async () => { try { return JSON.parse(await readFile(file, "utf8")); } catch { return {}; } };
  const save = async (all) => { await mkdir(path.dirname(file), { recursive: true }); const tmp = file + ".tmp"; await writeFile(tmp, JSON.stringify(all), { mode: 0o600 }); await rename(tmp, file); };
  const key = (user, name) => `${user}\u0000${name}`;
  const serial = (fn) => { const run = chain.then(fn, fn); chain = run.catch(() => {}); return run; };
  return {
    put: (user, name, value) => serial(async () => {
      const all = await load();
      (all[user] ??= {})[name] = await codec.protect(String(value));
      await save(all);
      cache.set(key(user, name), String(value));
    }),
    async get(user, name) {
      const k = key(user, name);
      if (cache.has(k)) return cache.get(k);
      const enc = (await load())[user]?.[name];
      if (!enc) return null;
      const v = await codec.unprotect(enc);
      cache.set(k, v);
      return v;
    },
    delete: (user, name) => serial(async () => {
      const all = await load();
      if (all[user]) { delete all[user][name]; if (!Object.keys(all[user]).length) delete all[user]; }
      await save(all);
      cache.delete(key(user, name));
    }),
    deleteUser: (user) => serial(async () => {
      const all = await load(); delete all[user]; await save(all);
      for (const k of [...cache.keys()]) if (k.startsWith(user + "\u0000")) cache.delete(k);
    }),
  };
}

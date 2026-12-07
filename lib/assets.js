// Per-user image assets on disk. Only raster images are accepted, so a blob URL can never carry script.
import { mkdir, readFile, writeFile, unlink, readdir, stat } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import path from "node:path";
import { dbError } from "./store.js";

export const ASSET_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const ID = /^a[0-9a-f]{24}$/;
const userDir = (root, user) => path.join(root, createHash("sha256").update(user).digest("hex").slice(0, 32));

const sniff = (b) => {
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (b.length >= 6 && /^GIF8[79]a$/.test(b.subarray(0, 6).toString("ascii"))) return "image/gif";
  return null;
};

export function createAssets({ root, maxBytes = 20 * 1024 * 1024, maxUserBytes = 500 * 1024 * 1024 } = {}) {
  const find = async (user, id) => {
    if (!ID.test(String(id))) return null;
    const dir = userDir(root, user);
    for (const ext of Object.values(ASSET_TYPES)) {
      const file = path.join(dir, `${id}.${ext}`);
      try { await stat(file); return { file, contentType: Object.keys(ASSET_TYPES).find((k) => ASSET_TYPES[k] === ext) }; } catch { /* next */ }
    }
    return null;
  };
  const all = async (user) => {
    const dir = userDir(root, user);
    let names = [];
    try { names = await readdir(dir); } catch { return []; }
    const out = [];
    for (const n of names) {
      const [id, ext] = n.split(".");
      const contentType = Object.keys(ASSET_TYPES).find((k) => ASSET_TYPES[k] === ext);
      if (!ID.test(id) || !contentType) continue;
      const s = await stat(path.join(dir, n));
      out.push({ id, url: `/_blob/${id}`, sizeBytes: s.size, contentType, createdAt: s.mtime.toISOString() });
    }
    return out.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  };
  return {
    async upload(user, bytes) {
      if (!bytes?.length) throw dbError("invalid_argument", "empty upload");
      if (bytes.length > maxBytes) throw dbError("quota_exceeded", "image too large");
      const contentType = sniff(bytes);
      if (!contentType) throw dbError("invalid_argument", "only PNG, JPEG, WebP or GIF images");
      const used = (await all(user)).reduce((n, a) => n + a.sizeBytes, 0);
      if (used + bytes.length > maxUserBytes) throw dbError("quota_exceeded", "storage full");
      const id = "a" + randomBytes(12).toString("hex");
      const dir = userDir(root, user);
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, `${id}.${ASSET_TYPES[contentType]}`), bytes, { flag: "wx" });
      return { id, url: `/_blob/${id}`, sizeBytes: bytes.length, contentType };
    },
    async list(user) {
      const assets = await all(user);
      return { assets, usage: { bytes: assets.reduce((n, a) => n + a.sizeBytes, 0), maxBytes: maxUserBytes } };
    },
    async delete(user, id) { const f = await find(user, id); if (f) await unlink(f.file).catch(() => {}); },
    async read(user, id) { const f = await find(user, id); return f ? { bytes: await readFile(f.file), contentType: f.contentType } : null; },
    async deleteUser(user) { for (const a of await all(user)) await this.delete(user, a.id); },
  };
}

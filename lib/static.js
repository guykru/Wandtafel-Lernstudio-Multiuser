// Wandtafel's static files with the platform runtime injected, and the page's Content Security Policy.
import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { send, fail } from "./http.js";

export const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".map": "application/json; charset=utf-8" };
const STATIC_ALLOW = [/^\/index\.html$/, /^\/styles\.css$/, /^\/src\/[\w.-]+\.js$/, /^\/vendor\/[\w./-]+$/];
const sha256 = (s) => createHash("sha256").update(s).digest("base64");

export function appCsp(inlineHashes = []) {
  return [
    "default-src 'none'",
    `script-src 'self' ${inlineHashes.map((h) => `'sha256-${h}'`).join(" ")}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob: data:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
  ].join("; ");
}

// Adds the runtime before any app script and collects hashes of the page's inline scripts for the CSP.
export function injectRuntime(html, { portal = "" } = {}) {
  const attr = portal ? ` data-portal="${portal.replace(/[^\w:/.-]/g, "")}"` : "";
  const tag = `<script src="/__platform/runtime.js"${attr}></script>`;
  const out = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => `${m}\n${tag}`) : tag + html;
  const hashes = [];
  for (const m of out.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const type = /\btype\s*=\s*"?([^"\s>]+)/i.exec(m[1])?.[1]?.toLowerCase();
    if (!type || type === "module" || type === "text/javascript") hashes.push(sha256(m[2]));
  }
  return { html: out, hashes };
}

// Serves the allow-listed files of the Wandtafel fork (appDir) and the runtime (publicDir).
export function createStatic({ appDir, publicDir, portalOrigin }) {
  return async function serveStatic(req, res, urlPath) {
    if (urlPath === "/__platform/runtime.js") {
      const js = await readFile(path.join(publicDir, "runtime.js"));
      return send(res, 200, js, { "content-type": TYPES[".js"] });
    }
    const p = urlPath === "/" ? "/index.html" : urlPath;
    if (!STATIC_ALLOW.some((r) => r.test(p)) || p.includes("..") || p.includes("\\") || p.includes("\0")) return fail(res, 404, "not_found");
    const file = path.resolve(appDir, "." + p);
    if (!file.startsWith(path.resolve(appDir) + path.sep)) return fail(res, 404, "not_found");
    let s; try { s = await stat(file); } catch { return fail(res, 404, "not_found"); }
    if (!s.isFile()) return fail(res, 404, "not_found");
    const ext = path.extname(file).toLowerCase();
    if (p === "/index.html") {
      const { html, hashes } = injectRuntime(await readFile(file, "utf8"), { portal: portalOrigin });
      return send(res, 200, html, { "content-type": TYPES[".html"], "content-security-policy": appCsp(hashes), "permissions-policy": "microphone=(self), camera=(), geolocation=()" });
    }
    const extra = ext === ".svg" ? { "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {};
    return send(res, 200, await readFile(file), { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": "no-cache", ...extra });
  };
}

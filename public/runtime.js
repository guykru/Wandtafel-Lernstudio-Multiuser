// window.claude for apps hosted on the Wandtafel platform. It offers the capabilities Wandtafel uses from
// Claude's artifact runtime (db, sample, assets, downloads) and forwards them to the platform API of this origin.
// Inside claude.ai the real runtime is kept.
(() => {
  "use strict";
  if (window.claude) return;
  const PORTAL = document.currentScript?.dataset?.portal || "";
  const H = { "x-wt": "1" };
  const err = (code, message = "") => ({ code, message });

  let warned = false;
  function signedOut() {
    if (warned) return; warned = true;
    const show = () => {
      const bar = document.createElement("div");
      bar.setAttribute("role", "alert");
      bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:10px 14px;background:#7a2e1d;color:#fff;font:14px system-ui,sans-serif";
      bar.append("Your session has ended. ");
      if (PORTAL) { const a = document.createElement("a"); a.href = PORTAL + "/"; a.textContent = "Open Wandtafel again from the portal"; a.style.color = "#fff"; bar.append(a, "."); }
      document.body.append(bar);
    };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show, { once: true });
  }

  // The app shows one fixed text per error code; what a person can do about their AI access is said here, with the way there.
  const NOTICES = {
    platform_day_limit: ["Dein Tageslimit für die KI der Plattform ist erreicht. Um Mitternacht (UTC) geht es weiter, oder du verbindest einen eigenen Anbieter.", "You have reached your daily limit of the platform AI. It continues at midnight (UTC), or connect a provider of your own."],
    platform_paused: ["Das Monatsbudget der KI ist aufgebraucht. Mit einem eigenen Anbieter kannst du weiterlernen.", "The AI budget for this month is used up. You can keep learning with a provider of your own."],
    platform_unavailable: ["Die KI der Plattform ist gerade nicht verfügbar. Versuche es später noch einmal.", "The platform AI is not available right now. Please try again later."],
    own_access: ["Der Zugang zur KI wurde abgelehnt oder ist nicht fertig eingerichtet. Prüfe ihn im Portal.", "Access to the AI was refused or is not fully set up. Check it in the portal."],
    own_key_refused: ["Dein Anbieter hat deinen Schlüssel abgelehnt. Ersetze ihn im Portal.", "Your provider refused your key. Replace it in the portal."],
  };
  function notice(id) {
    if (!Object.hasOwn(NOTICES, id)) return;
    const en = document.documentElement.lang.startsWith("en"), bar = document.createElement("div");
    document.getElementById("wt-ai-notice")?.remove();
    bar.id = "wt-ai-notice"; bar.setAttribute("role", "alert");
    bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483646;padding:10px 14px;background:#5c3b20;color:#fff;font:14px system-ui,sans-serif;display:flex;gap:12px;align-items:center;flex-wrap:wrap";
    const span = document.createElement("span"); span.textContent = NOTICES[id][en ? 1 : 0]; span.style.flex = "1 1 240px"; bar.append(span);
    if (PORTAL) { const a = document.createElement("a"); a.href = PORTAL + "/"; a.textContent = en ? "Open the portal" : "Portal öffnen"; a.style.color = "#fff"; bar.append(a); }
    const x = document.createElement("button"); x.type = "button"; x.textContent = en ? "Close" : "Schliessen"; x.style.cssText = "font:inherit;color:#fff;background:transparent;border:1px solid #fff;border-radius:6px;padding:4px 10px;cursor:pointer";
    const before = document.activeElement;
    const close = () => { const inside = bar.contains(document.activeElement); bar.remove(); if (inside) before?.focus?.(); };
    x.addEventListener("click", close); bar.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); }); bar.append(x);
    document.body.prepend(bar); // first in the tab order, as it is at the top
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // On the platform each user has their own container; after a pause it starts again (503 "starting"): wait up to 90 s.
  async function call(method, url, { json, body, headers } = {}) {
    const until = Date.now() + 90000;
    for (;;) {
      let r;
      try {
        r = await fetch(url, {
          method, credentials: "same-origin",
          headers: { ...H, ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
          body: json !== undefined ? JSON.stringify(json) : body,
        });
      } catch { throw err("unavailable", "network"); }
      if (r.status === 401) signedOut();
      if (r.status === 503 && Date.now() < until) {
        let e = {}; try { e = (await r.clone().json()).error || {}; } catch { /* no body */ }
        if (e.code === "starting") { await sleep(Math.min(5000, (Number(r.headers.get("retry-after")) || 2) * 1000)); continue; }
      }
      if (!r.ok) { let e = {}; try { e = (await r.json()).error || {}; } catch { /* no body */ } throw err(e.code || "failed", e.message || ""); }
      reopen();
      return r;
    }
  }
  const j = async (...a) => (await call(...a)).json();
  const q = (p) => "?path=" + encodeURIComponent(String(p));

  // ---------- db ----------
  const snapOf = (docs) => ({ docs: docs.map((d) => ({ id: d.id, data: () => structuredClone(d.data) })), size: docs.length, empty: docs.length === 0 });
  const watchers = new Set();
  let source = null;
  async function refresh(w) {
    if (w.busy) { w.dirty = true; return; }
    w.busy = true;
    try {
      do { w.dirty = false; const { docs } = await j("GET", "/api/db/collection" + q(w.scope)); if (!w.off) w.cb(snapOf(docs)); } while (w.dirty && !w.off);
    } catch (e) { if (!w.off) try { w.onError?.(e); } catch { /* caller */ } } finally { w.busy = false; }
  }
  function listen() {
    if (source) return;
    source = new EventSource("/api/db/events");
    let lost = false;
    source.onmessage = (m) => {
      let c; try { c = JSON.parse(m.data).coll; } catch { return; }
      for (const w of watchers) if (c === w.scope || c.startsWith(w.scope + "/")) refresh(w);
    };
    source.onerror = () => { lost = true; };
    // Changes may have been missed while the connection was down: read every watched collection again.
    source.onopen = () => { if (lost) { lost = false; for (const w of watchers) refresh(w); } };
  }
  // The live-update connection gave up (e.g. the user's container was stopped while idle): open it again after a
  // successful request and read every watched collection, since changes may have been missed.
  function reopen() {
    if (!source || source.readyState !== 2) return;
    source = null;
    if (!watchers.size) return;
    listen();
    for (const w of watchers) refresh(w);
  }
  const db = {
    doc(path) {
      const id = String(path).split("/").pop();
      return {
        async get() { const r = await j("GET", "/api/db/doc" + q(path)); return { exists: !!r.exists, id, data: () => (r.exists ? structuredClone(r.data) : undefined) }; },
        async set(v) { await j("PUT", "/api/db/doc" + q(path), { json: v }); },
        async update(v) { await j("PATCH", "/api/db/doc" + q(path), { json: v }); },
        async delete() { await j("DELETE", "/api/db/doc" + q(path)); },
        async acquire(o = {}) { return j("POST", "/api/db/acquire" + q(path), { json: { holder: o.holder, ttlMs: o.ttlMs } }); },
      };
    },
    collection(name) {
      return {
        async get() { return snapOf((await j("GET", "/api/db/collection" + q(name))).docs); },
        doc: (id) => db.doc(name + "/" + id),
        onSnapshot(cb, onError) {
          const w = { scope: String(name), cb, onError, busy: false, dirty: false, off: false };
          watchers.add(w); listen(); refresh(w);
          return () => { w.off = true; watchers.delete(w); };
        },
      };
    },
  };

  // ---------- sample ----------
  let limitsP = null;
  const limits = () => (limitsP ??= j("GET", "/api/sample/limits").catch((e) => { limitsP = null; throw e; }));
  const TYPES = ["image/png", "image/jpeg", "image/webp"];
  async function base64(blob) {
    const b = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  // Providers accept smaller images than Wandtafel stores; shrink as JPEG until it fits.
  async function fit(blob, maxBytes) {
    const kind = TYPES.includes(blob.type) ? blob.type : null;
    if (kind && (!maxBytes || blob.size <= maxBytes)) return { mediaType: kind, data: await base64(blob) };
    const bmp = await createImageBitmap(blob);
    try {
      let k = Math.min(1, Math.sqrt((maxBytes || blob.size) / Math.max(1, blob.size)) * 0.95);
      for (let i = 0; i < 6; i++) {
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        const out = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
        if (out && (!maxBytes || out.size <= maxBytes)) return { mediaType: "image/jpeg", data: await base64(out) };
        k *= 0.75;
      }
    } finally { bmp.close?.(); }
    throw err("image_rejected", "image too large");
  }
  async function sample(prompt, opts = {}) {
    const images = [];
    if (Array.isArray(opts.images) && opts.images.length) {
      const lim = (await limits()).images;
      if (!lim) throw err("images_unavailable");
      for (const b of opts.images) images.push(await fit(b, lim.maxImageBytes));
    }
    const r = await call("POST", "/api/sample", { json: { prompt: typeof prompt === "string" ? prompt : String(prompt ?? ""), modelTier: opts.modelTier, images } });
    const reader = r.body.getReader(), dec = new TextDecoder();
    let buf = "", text = "", end = null;
    for (;;) {
      const { value, done } = await reader.read();
      if (value) buf += dec.decode(value, { stream: !done });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        if (!line) continue;
        let m; try { m = JSON.parse(line); } catch { continue; }
        if (typeof m.d === "string") { text += m.d; if (opts.onText) try { opts.onText({ text }); } catch { /* caller */ } }
        else if (m.done) { if (typeof m.text === "string" && m.text !== text) { text = m.text; if (opts.onText) try { opts.onText({ text }); } catch { /* caller */ } } end = { text, truncated: !!m.truncated }; }
        else if (m.error) { try { notice(m.error.notice ?? (m.error.code === "not_granted" ? "own_access" : "")); } catch { /* the hint must not hide the error itself */ } throw err(m.error.code || "failed", m.error.message || ""); }
      }
      if (done) break;
    }
    if (!end) throw err("failed", "the answer stopped early");
    return end;
  }
  sample.limits = async () => {
    const l = await limits();
    return { maxPromptBytes: l.maxPromptBytes, images: l.images ? { maxCount: l.images.maxCount, maxInputBytes: l.images.maxInputBytes, mediaTypes: l.images.mediaTypes } : null };
  };

  // ---------- assets ----------
  const assets = {
    async upload(blob) { return j("POST", "/api/assets", { body: blob, headers: { "content-type": blob?.type || "application/octet-stream" } }); },
    async list() { return j("GET", "/api/assets"); },
    async delete(id) { await j("DELETE", "/api/assets/" + encodeURIComponent(id)); },
  };

  // ---------- downloads ----------
  const MIME = { json: "application/json", svg: "image/svg+xml", html: "text/html", txt: "text/plain", csv: "text/csv", md: "text/markdown" };
  const downloads = {
    async save({ filename, data, mimeType } = {}) {
      const name = String(filename || "download").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").slice(0, 150);
      const type = mimeType || MIME[name.split(".").pop().toLowerCase()] || "application/octet-stream";
      const blob = data instanceof Blob ? data : new Blob([data ?? ""], { type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = name; a.rel = "noopener"; a.style.display = "none";
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return { saved: true, filename: name };
    },
  };

  // ---------- tts ----------
  // The platform's natural voice (Azure AI Speech). Each line is fetched as MP3 and played; the next line loads while one plays.
  let sessionP = null;
  const sessionInfo = () => (sessionP ??= j("GET", "/api/session").catch((e) => { sessionP = null; throw e; }));
  function createTts(voices) {
    let lineCb = null, run = 0, audio = null, paused = false, rate = 1, waiters = [], cancelPlay = null;
    const waitResume = () => (paused ? new Promise((r) => waiters.push(r)) : Promise.resolve());
    async function fetchLine(line, opts) {
      const language = line.language || opts.language || "de";
      // An app that passes the platform's voices per language has replaced the four styles with that choice.
      const platformVoices = opts.voices && typeof opts.voices === "object" ? opts.voices : null;
      const voiceId = platformVoices?.[String(language).slice(0, 2).toLowerCase()];
      let r;
      try {
        r = await fetch("/api/tts", { method: "POST", credentials: "same-origin", headers: { ...H, "content-type": "application/json" },
          body: JSON.stringify({ text: line.text, language, ...(platformVoices ? { voiceIds: platformVoices } : { voice: opts.voice }), ...(typeof voiceId === "string" && voiceId ? { voiceId } : {}) }) });
      } catch { throw err("unavailable", "network"); }
      if (r.status === 401) signedOut();
      if (!r.ok) {
        let e = {}; try { e = (await r.json()).error || {}; } catch { /* no body */ }
        throw { code: e.code || "upstream_error", message: e.message || "", ...(e.retryAfterMs ? { retryAfterMs: e.retryAfterMs } : {}) };
      }
      return URL.createObjectURL(await r.blob());
    }
    function play(url) {
      return new Promise((resolve, reject) => {
        const a = new Audio(url);
        audio = a; a.preservesPitch = true; a.playbackRate = rate;
        let over = false;
        const end = (fn) => { if (over) return; over = true; cancelPlay = null; if (audio === a) audio = null; fn(); };
        cancelPlay = () => { try { a.pause(); } catch { /* gone */ } end(resolve); };
        a.onended = () => end(resolve);
        a.onerror = () => end(() => reject(err("upstream_error", "audio")));
        a.play().catch((e) => end(() => reject(err(e?.name === "NotAllowedError" ? "no_gesture" : "upstream_error", e?.message || ""))));
      });
    }
    return {
      // Platform extension: the natural voices per language ({ de: [{ id, name }], en: [...] }); Wandtafel offers them under Einstellungen.
      voices: voices ? JSON.parse(JSON.stringify(voices)) : null,
      onLine(cb) { lineCb = typeof cb === "function" ? cb : null; },
      onState() { /* states are not reported */ },
      async speak(lines, opts = {}) {
        const my = ++run; cancelPlay?.();
        if (opts.rate) rate = Number(opts.rate) || 1;
        const items = (Array.isArray(lines) ? lines : []).filter((l) => l && typeof l.text === "string" && l.text.trim());
        const urls = [];
        const get = (i) => (urls[i] ??= fetchLine(items[i], opts));
        try {
          for (let i = 0; i < items.length; i++) {
            const url = await get(i);
            if (my !== run) return;
            if (i + 1 < items.length) get(i + 1).catch(() => {});
            await waitResume();
            if (my !== run) return;
            try { lineCb?.({ line: i, id: items[i].id }); } catch { /* caller */ }
            await play(url);
            if (my !== run) return;
          }
        } finally {
          for (const u of urls) u?.then((x) => URL.revokeObjectURL(x), () => {});
        }
      },
      stop() { run++; paused = false; cancelPlay?.(); waiters.splice(0).forEach((r) => r()); },
      pause() { paused = true; try { audio?.pause(); } catch { /* gone */ } },
      resume() { paused = false; waiters.splice(0).forEach((r) => r()); audio?.play().catch(() => {}); },
      setRate(r) { rate = Number(r) || 1; if (audio) audio.playbackRate = rate; },
    };
  }
  let ttsCap = null;

  const caps = { db, sample, assets, downloads };
  window.claude = Object.freeze({
    platform: "wandtafel-host",
    async use(name) {
      if (Object.prototype.hasOwnProperty.call(caps, name)) return caps[name];
      if (name === "tts") { const s = await sessionInfo().catch(() => ({})); if (s.tts) return (ttsCap ??= createTts(s.voices)); }
      throw err("not_available", String(name));
    },
  });
})();

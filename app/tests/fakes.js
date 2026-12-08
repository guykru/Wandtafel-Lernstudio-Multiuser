// Attrappen für tts, speechSynthesis, sample, db
export function fakeTts({ fail } = {}) {
  let onLine = () => {};
  const t = {
    calls: [], opts: [], stopped: 0, paused: 0, resumed: 0,
    onLine(cb) { onLine = cb; }, onState() {},
    async speak(lines, opts) {
      t.calls.push(lines); t.opts.push(opts);
      if (fail) throw { code: fail };
      for (const l of lines) { onLine({ line: 0, id: l.id }); await Promise.resolve(); }
    },
    stop() { t.stopped++; }, pause() { t.paused++; }, resume() { t.resumed++; },
  };
  return t;
}
export function fakeSynth() {
  const s = {
    spoken: [], cancelled: 0, auto: true, pending: [], voices: [],
    getVoices() { return s.voices; }, addEventListener(type, fn) { s.listeners = (s.listeners || []).concat([fn]); },
    speak(u) { s.spoken.push(u); if (s.auto) queueMicrotask(() => u.onend && u.onend()); else s.pending.push(u); },
    cancel() { s.cancelled++; }, pause() { s.paused = (s.paused || 0) + 1; }, resume() { s.resumed = (s.resumed || 0) + 1; },
  };
  return s;
}
export class FakeUtterance { constructor(text) { this.text = text; this.lang = ""; this.rate = 1; } }
export const noWait = () => Promise.resolve();

// Fragen an die Tafel (Idee 1, board-answer.js) beantwortet die Attrappe nur mit { board: true }; sonst kommt keine Tafel-Antwort,
// und die App fällt wie früher auf die Textantwort zurück (so prüfen die älteren Tests weiter den Textweg).
export function fakeSample(answers, { board = false } = {}) {
  const queue = [...answers];
  const fn = async (input, opts) => {
    if (!board && typeof input === "string" && input.includes("Beantworte die Frage an der Wandtafel")) { fn.boardAsked = (fn.boardAsked ?? 0) + 1; return { text: "", truncated: false }; }
    fn.calls.push({ input, opts });
    const a = queue.shift();
    if (a === undefined) throw { code: "failed" };
    if (a && a.throw) throw { code: a.throw };
    return typeof a === "string" ? { text: a, truncated: false } : a;
  };
  fn.calls = [];
  return fn;
}

const isPlain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const deepMerge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = isPlain(v) && isPlain(a?.[k]) ? deepMerge(a[k], v) : v; return o; };
export function fakeDb() {
  const data = new Map();
  const listeners = [];
  // Wie die echte db: Ein Snapshot einer Sammlung kommt nur, wenn sich in ihr etwas geändert hat (Prüfung 13: sonst heilte ein
  // Schreiben in «progress» einen Fehler im Abgleich der Lektionen nachträglich).
  const notify = (path) => listeners.filter((l) => String(path).startsWith(l.scope + "/")).forEach((l) => l());
  const leases = new Map();
  const db = {
    data, writes: 0, acquires: 0, leases,
    doc(path) {
      return {
        async get() { const d = data.get(path); return { exists: d !== undefined, data: () => (d === undefined ? undefined : structuredClone(d)), id: path.split("/").pop() }; },
        async set(v) { db.writes++; data.set(path, structuredClone(v)); notify(path); },
        // wie die echte db: verlangt das Dokument (sonst invalid_argument), führt verschachtelte Objekte rekursiv zusammen (Arrays und einfache Werte ersetzt)
        async update(v) { db.writes++; if (!data.has(path)) throw { code: "invalid_argument", message: "missing document" }; data.set(path, deepMerge(data.get(path), structuredClone(v))); notify(path); },
        // kurze, kooperative Sperre (Lease) wie die echte db: belegt → { acquired: false }; derselbe Halter verlängert; läuft von selbst ab
        async acquire({ holder, ttlMs = 30000 } = {}) {
          const t = Date.now(), cur = leases.get(path), ttl = Math.min(600000, Math.max(1000, ttlMs || 30000));
          if (cur && cur.until > t && cur.holder !== holder) return { acquired: false, expiresAt: new Date(cur.until).toISOString() };
          leases.set(path, { holder, until: t + ttl }); db.acquires++;
          return { acquired: true, holder, expiresAt: new Date(t + ttl).toISOString() };
        },
        async delete() { db.writes++; data.delete(path); notify(path); },
      };
    },
    collection(name) {
      const read = () => ({ docs: [...data.entries()].filter(([k]) => k.startsWith(name + "/") && k.split("/").length === name.split("/").length + 1)
        .map(([k, v]) => ({ id: k.split("/").pop(), data: () => structuredClone(v) })) });
      return {
        async get() { return read(); },
        doc(id) { return db.doc(name + "/" + id); },
        onSnapshot(cb) { const l = () => cb(read()); l.scope = name; listeners.push(l); queueMicrotask(l); return () => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); }; },
      };
    },
  };
  return db;
}

// Diktat wie im Vertrag der Plattform (Prüfung 6): idle → starting → listening → finishing → idle(Grund); nur die Rückkehr zu idle trägt einen Grund.
// reject: die Zustimmung scheitert mit diesem Grund. strict: start() ausserhalb von gesture(fn) scheitert mit no_gesture (ohne Zustandsmeldung).
// Helfer für Tests: gesture(fn), hear(text) (fertiges Stück), partial(text), end(grund) (die Plattform beendet), state().
export function fakeDictation(reject, { strict = false } = {}) {
  let st = "idle", inGesture = false, session = 0;
  const emit = (state, reason) => { st = state; f.log.push(reason ? `${state}:${reason}` : state); f.cbs.state?.(reason ? { state, reason } : { state }); };
  const f = { started: 0, stopped: 0, registered: 0, cbs: {}, log: [], rejected: [],
    onPartial(c) { f.registered++; f.cbs.partial = c; }, onFinal(c) { f.cbs.final = c; }, onState(c) { f.cbs.state = c; },
    gesture(fn) { inGesture = true; try { return fn(); } finally { inGesture = false; } },
    state: () => st, active: () => st !== "idle",
    start() {
      f.started++;
      const fail = (code) => { f.rejected.push(code); return Promise.reject({ code, message: code }); };
      if (strict && !inGesture) return fail("no_gesture");
      if (st === "listening" || st === "starting") return Promise.resolve();
      const my = ++session;
      return (async () => {
        await null; while (st === "finishing") await new Promise((r) => setTimeout(r, 1));
        if (my !== session) throw { code: "stopped", message: "" };
        emit("starting"); await null;
        if (st !== "starting" || my !== session) throw { code: "stopped", message: "" };
        if (reject) { emit("idle", reject); f.rejected.push(reject); throw { code: reject, message: "" }; }
        emit("listening");
      })();
    },
    stop: async () => { f.stopped++; session++; if (st === "idle" || st === "finishing") return; if (st === "starting") { emit("idle", "stopped"); return; } emit("finishing"); await new Promise((r) => setTimeout(r, f.finishMs)); if (st === "finishing") emit("idle", "stopped"); },
    finishMs: 0,
    async end(reason) { if (st === "idle") return; if (st === "listening") { emit("finishing"); await null; } emit("idle", reason); },
    hear(text) { f.cbs.final?.({ text }); }, partial(text) { f.cbs.partial?.({ text }); } };
  return f;
}

export const VOICES = [
  { name: "Samantha", lang: "en-US", voiceURI: "com.apple.voice.compact.en-US.Samantha" },
  { name: "Petra (Premium)", lang: "de-DE", voiceURI: "com.apple.voice.premium.de-DE.Petra" },
  { name: "Anna", lang: "de-DE", voiceURI: "com.apple.voice.compact.de-DE.Anna" },
];

export function fakeAssets() {
  const a = { uploads: [], deleted: [],
    async upload(blob) { const id = "asset" + String(a.uploads.length + 1).padStart(3, "0"); a.uploads.push({ id, blob }); return { id, url: "/_blob/" + id, sizeBytes: blob.size ?? 0, contentType: blob.type ?? "" }; },
    async delete(id) { a.deleted.push(id); }, async list() { return { assets: [], usage: {} }; } };
  return a;
}
export const withImages = (sample, maxCount = 5) => { sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount, maxInputBytes: 20971520, mediaTypes: ["image/png", "image/jpeg", "image/webp"] } }); return sample; };

// Browser-Vollbild nachgestellt: enabled = erlaubt, deny = der Browser lehnt ab (änderbar über fake.deny), delay = Millisekunden bis zum Wechsel (wie im echten Browser).
export function fakeFullscreen(win, { enabled = true, deny = false, delay = 0 } = {}) {
  const doc = win.document, root = doc.documentElement; let el = null;
  const fake = { calls: { enter: 0, exit: 0 }, deny, leave: () => change(null) };
  Object.defineProperty(doc, "fullscreenEnabled", { get: () => enabled, configurable: true });
  Object.defineProperty(doc, "fullscreenElement", { get: () => el, configurable: true });
  const change = (to) => { el = to; doc.dispatchEvent(new win.Event("fullscreenchange")); };
  const later = () => (delay ? new Promise((r) => setTimeout(r, delay)) : Promise.resolve());
  root.requestFullscreen = async () => { fake.calls.enter++; if (fake.deny) throw new TypeError("not allowed"); await later(); change(root); };
  doc.exitFullscreen = async () => { fake.calls.exit++; await later(); change(null); };
  return fake;
}

// Uhr zum Vorspulen: Zeit läuft nur mit advance().
export function fakeTimer() {
  let t = 0; const q = [];
  return {
    now: () => t,
    set(fn, ms) { const h = { at: t + Math.max(0, ms), fn }; q.push(h); return h; },
    clear(h) { const i = q.indexOf(h); if (i >= 0) q.splice(i, 1); },
    advance(ms) { const end = t + ms; for (;;) { q.sort((a, b) => a.at - b.at); const h = q[0]; if (!h || h.at > end) break; q.shift(); t = h.at; h.fn(); } t = end; },
  };
}

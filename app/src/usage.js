// Verbrauchsanzeige (Spec 2026-12-04, Festlegung 3): zählt die KI-Aufrufe dieser App und die erledigten Aufträge des Recherche-Tasks.
// Gespeichert werden nur Summen je Tag und Funktion, höchstens 30 Tage, auf diesem Gerät (localStorage). Nie Inhalte: keine Prompts,
// Antworten, Themen, Titel oder Lektions-IDs. Funktionsnamen und Stufen kommen aus festen Listen; alles andere wird «Andere».
export const USAGE_KEY = "wandtafel.usage";
export const USAGE_NAMES = ["Lektion", "Anhang", "Frage", "Tafel-Antwort", "Quiz", "Störfall", "Was wäre wenn", "Vergleich", "Lernpfad", "Tipps", "Anleitung", "Bild-Lektion", "Suchbegriffe", "Erklär es selbst", "Übersetzen", "Spielwiese", "Prüfungsziel", "Andere"];
USAGE_NAMES.splice(-1, 0, "Anders gefragt", "Vorwissen", "Stufenvergleich"); // vierte Ideenrunde (Prüfung PR 270, B-8): vor «Andere»
export const PRICE_KEY = USAGE_KEY + ".price"; // Preis je 1 Mio. Tokens in Franken, von Hand eingetragen (Annahme), nur auf diesem Gerät
export const costOf = (tokens, price) => (Number.isFinite(price) && price > 0 ? (tokens / 1e6) * price : null);
// Nur Dezimalzahlen wie 12.5 oder 12,5 (Prüfung PR 268, C-6: Number() nähme auch 0x10 und 1e2)
export const validPrice = (v) => cleanPrice(v) !== null;
const cleanPrice = (v) => {
  const t = typeof v === "string" ? v.trim().replace(",", ".") : null;
  const n = t === null ? v : /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  return typeof n === "number" && Number.isFinite(n) && n > 0 && n <= 1000 ? n : null;
};
export const TASK_TYPES = ["research", "refresh", "check", "verify", "url", "pdf"];
// Richtwert je Lauf der beiden geplanten Tasks (Guy, 26.12.2026). Die App sieht deren Tokens nicht; gemessen an je einem echten Lauf mit Opus 5.6:
// Tokens samt Zwischenspeicher, Kosten nach API-Listenpreis, 1 USD = 0.865 CHF. Bei neuem Modell oder Auftragstext neu messen
// (docs/Technik-und-Verlauf.md). refresh, verify, url und pdf sind nicht gemessen und zählen wie "research". cross: je Lauf (bis zu 3 Lektionen).
export const TASK_COST = { research: { tokens: 3580000, chf: 2.4 }, check: { tokens: 2650000, chf: 1.65 }, cross: { tokens: 2530000, chf: 2.1 } };
const TIERS = ["quick", "default", "complex"];
const KEEP_DAYS = 30, KEEP_IDS = 500;
const MAX_RUNS = 3; // mehr Versuche macht der Recherche-Task je Eintrag nicht
const CHARS_PER_TOKEN = 3.5; // Schätzung; Bilder sind nicht eingerechnet

const pad = (n) => String(n).padStart(2, "0");
const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // lokales Datum
const daysBefore = (d, n) => dayOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n));
const num = (v, max = 1e10) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.round(v)) : 0); // gedeckelt: ein manipulierter Speicher verzerrt die Summen nicht beliebig (Prüfer, Befund 6)
const empty = () => ({ v: 1, days: {}, seen: [] });
// Gemerkt wird je Lauf: Kennung des Eintrags und des Laufs ("run" des Tasks, sonst der Startzeitpunkt). Frühere Fassungen merkten nur die Kennung.
const SEEN_RE = /^[\w-]{1,80}(:[\w-]{1,20})?$/;
const runKey = (q) => `${q.id}:${typeof q.run === "string" && /^[A-Za-z0-9]{1,20}$/.test(q.run) ? q.run : timeOf(q.startedAt) ?? "0"}`;
const timeOf = (v) => { const t = typeof v === "number" ? v : Date.parse(v); return Number.isFinite(t) ? t : null; };

// Was aus dem Speicher kommt, wird neu aufgebaut: nur bekannte Namen, Stufen und Zahlen (ein fremder Eintrag bringt keinen Text mit).
function clean(raw) {
  const out = empty();
  if (!raw || typeof raw !== "object") return out;
  for (const [day, d] of Object.entries(raw.days ?? {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !d || typeof d !== "object") continue;
    const fn = {}, task = {};
    for (const [name, f] of Object.entries(d.fn ?? {})) {
      if (!USAGE_NAMES.includes(name) || !f) continue;
      const tiers = {};
      for (const [t, n] of Object.entries(f.tiers ?? {})) if (TIERS.includes(t) || t === "other") tiers[t] = num(n);
      fn[name] = { calls: num(f.calls, 1e6), sent: num(f.sent), recv: num(f.recv), images: num(f.images, 1e6), errors: num(f.errors, 1e6), tiers };
    }
    for (const [type, t] of Object.entries(d.task ?? {})) {
      if (!(TASK_TYPES.includes(type) || type === "other" || type === "cross") || !t) continue;
      task[type] = { n: num(t.n), ms: num(t.ms), timed: num(t.timed), ...(num(t.again) ? { again: num(t.again) } : {}),
        ...(type === "refresh" ? { unchanged: num(t.unchanged) } : {}) };
    }
    out.days[day] = { fn, task };
  }
  out.seen = (Array.isArray(raw.seen) ? raw.seen : []).filter((id) => typeof id === "string" && SEEN_RE.test(id)).slice(-KEEP_IDS);
  return out;
}

export function createUsage({ storage, now = () => new Date() } = {}) {
  let mem = empty();
  let ok = false; // letzter Zugriff auf den Speicher gelang
  const load = () => {
    if (storage) {
      try { const raw = storage.getItem(USAGE_KEY); mem = raw ? clean(JSON.parse(raw)) : empty(); ok = true; dropFuture(mem); return mem; } catch { ok = false; }
    }
    return mem;
  };
  const save = (data) => {
    const cut = daysBefore(now(), KEEP_DAYS - 1);
    for (const day of Object.keys(data.days)) if (day < cut) delete data.days[day];
    dropFuture(data);
    data.seen = data.seen.slice(-KEEP_IDS);
    mem = data;
    if (storage) { try { storage.setItem(USAGE_KEY, JSON.stringify(data)); ok = true; } catch { ok = false; } }
  };
  const dropFuture = (data) => { const max = daysBefore(now(), -1); for (const day of Object.keys(data.days)) if (day > max) delete data.days[day]; }; // Tage nach morgen gibt es nicht
  const dayEntry = (data, day) => (data.days[day] ??= { fn: {}, task: {} });
  load();
  // Preis (Vorschlag 3, 16.12.2026): gespeichert wird nur eine Zahl; ohne Speicher gilt er für diese Sitzung.
  let priceMem = null;
  const price = () => {
    if (storage) { try { const raw = storage.getItem(PRICE_KEY); if (raw !== null) priceMem = cleanPrice(raw); } catch { /* Sitzungswert */ } }
    return priceMem;
  };
  const setPrice = (v) => {
    priceMem = cleanPrice(v);
    if (!storage) return;
    try { if (priceMem === null) storage.removeItem(PRICE_KEY); else storage.setItem(PRICE_KEY, String(priceMem)); } catch { /* Sitzungswert */ }
  };

  // Ein Aufruf von Claude: nur Zahlen, Name und Stufe aus festen Listen.
  function record({ name, tier, sent = 0, recv = 0, images = 0, error = false } = {}) {
    try {
      const data = load();
      const key = USAGE_NAMES.includes(name) ? name : "Andere";
      const f = (dayEntry(data, dayOf(now())).fn[key] ??= { calls: 0, sent: 0, recv: 0, images: 0, errors: 0, tiers: {} });
      const t = TIERS.includes(tier) ? tier : "other";
      f.calls++; f.sent += num(sent); f.recv += num(recv); f.images += num(images); if (error) f.errors++;
      f.tiers[t] = (f.tiers[t] ?? 0) + 1;
      save(data);
    } catch { /* Zählen darf nie einen Aufruf stören */ }
  }

  // Warteschlange des Recherche-Tasks: jeder Lauf zählt genau einmal, erledigt oder gescheitert, auch ein zweiter nach «Nochmals versuchen»
  // (Prüfung 5.12. Nachmittag). Abgebrochene Läufe davor (attempts des Tasks, höchstens 3) kosteten auch: again zählt sie als Läufe, nicht als
  // Aufträge (26.12.2026, B-7). Ein Fehler ohne Lauf (kein run, kein startedAt) zählt nicht. Gemerkt werden nur Zufallskennungen, keine Inhalte.
  function recordQueue(list) {
    try {
      if (!Array.isArray(list)) return;
      const data = load();
      const seen = new Set(data.seen);
      const cut = daysBefore(now(), KEEP_DAYS - 1);
      let changed = false;
      for (const q of list) {
        if (!["done", "error"].includes(q?.status) || typeof q.id !== "string" || !/^[\w-]{1,80}$/.test(q.id)) continue;
        if (q.status === "error" && !q.run && timeOf(q.startedAt) === null) continue; // nie gelaufen
        const key = runKey(q);
        if (seen.has(key) || seen.has(q.id)) continue; // nur die Kennung: von einer früheren Fassung schon gezählt (auch wenn der Eintrag inzwischen «error» ist; Prüfer)
        seen.add(key); data.seen.push(key); changed = true;
        const start = timeOf(q.startedAt), end = timeOf(q.finishedAt);
        const today = dayOf(now()), at = end ?? start; // ein Fehler-Lauf trägt kein Ende: er zählt am Tag seines Starts
        const told = at === null ? today : dayOf(new Date(at));
        const day = told > today ? today : told; // falsche Uhr des Tasks: der Lauf war trotzdem, spätestens heute (B-7)
        if (day < cut) continue; // zu alt für die Anzeige
        const type = TASK_TYPES.includes(q.type) ? q.type : "other";
        const t = (dayEntry(data, day).task[type] ??= { n: 0, ms: 0, timed: 0, ...(type === "refresh" ? { unchanged: 0 } : {}) });
        t.n++;
        const runs = Number.isInteger(q.attempts) && q.attempts >= 1 ? Math.min(MAX_RUNS, q.attempts) : 1;
        if (runs > 1) t.again = (t.again ?? 0) + runs - 1;
        if (day === told && start !== null && end !== null && end >= start) { t.ms += end - start; t.timed++; }
        if (type === "refresh" && q.result?.unchanged === true) t.unchanged = (t.unchanged ?? 0) + 1;
      }
      if (changed) save(data);
    } catch { /* wie oben */ }
  }

  // Gegenprüfung: ein Lauf, den dieses Gerät gestartet hat. Ihre Einträge taugen nicht zum Zählen: ein Lauf prüft bis zu 3 Lektionen.
  function recordCross() {
    try {
      const data = load();
      (dayEntry(data, dayOf(now())).task.cross ??= { n: 0, ms: 0, timed: 0 }).n++;
      save(data);
    } catch { /* wie oben */ }
  }

  // Zahlen der letzten 7 oder 30 Tage (heute eingeschlossen).
  function summary(days = 7) {
    const data = load();
    const cut = daysBefore(now(), Math.max(1, days) - 1);
    const byName = new Map(), task = { total: 0, byType: {}, unchanged: 0, avgMs: null };
    let ms = 0, timed = 0;
    const tasks = { research: { n: 0, tokens: 0, chf: 0 }, cross: { n: 0, tokens: 0, chf: 0 } };
    for (const [day, d] of Object.entries(data.days)) {
      if (day < cut) continue;
      for (const [name, f] of Object.entries(d.fn)) {
        const r = byName.get(name) ?? { name, calls: 0, sent: 0, recv: 0, images: 0, errors: 0, tiers: {} };
        r.calls += f.calls; r.sent += f.sent; r.recv += f.recv; r.images += f.images; r.errors += f.errors;
        for (const [t, n] of Object.entries(f.tiers)) r.tiers[t] = (r.tiers[t] ?? 0) + n;
        byName.set(name, r);
      }
      for (const [type, t] of Object.entries(d.task)) {
        if (!t.n) continue;
        const sum = type === "cross" ? tasks.cross : tasks.research, each = TASK_COST[type] ?? TASK_COST.research, runs = t.n + (t.again ?? 0);
        sum.n += runs; sum.tokens += runs * each.tokens; sum.chf += runs * each.chf;
        if (type === "cross") continue; // eigener Task: zählt nicht als Auftrag der Recherche
        task.total += t.n; task.byType[type] = (task.byType[type] ?? 0) + t.n; task.unchanged += t.unchanged ?? 0;
        ms += t.ms; timed += t.timed;
      }
    }
    if (timed) task.avgMs = Math.round(ms / timed);
    const tokens = (r) => Math.round((r.sent + r.recv) / CHARS_PER_TOKEN);
    const rows = [...byName.values()].filter((r) => r.calls > 0).map((r) => ({ ...r, tokens: tokens(r), avg: Math.round(tokens(r) / r.calls) }))
      .sort((a, b) => b.tokens - a.tokens || b.calls - a.calls);
    const total = rows.reduce((s, r) => ({ calls: s.calls + r.calls, sent: s.sent + r.sent, recv: s.recv + r.recv, images: s.images + r.images, errors: s.errors + r.errors }), { calls: 0, sent: 0, recv: 0, images: 0, errors: 0 });
    return { days, rows, total: { ...total, tokens: tokens(total), avg: total.calls ? Math.round(tokens(total) / total.calls) : 0 }, task, tasks };
  }

  function reset() {
    const seen = load().seen ?? []; // schon gezählte Aufträge bleiben gemerkt: stehen sie noch in der Warteschlange, zählen sie nach dem Zurücksetzen nicht nochmals
    mem = { ...empty(), seen };
    save(mem);
  }

  return { record, recordQueue, recordCross, summary, reset, price, setPrice, persistent: () => !!storage && ok };
}

// Hülle um sample(prompt, opts): liest den Funktionsnamen aus opts.usage, gibt ihn nicht weiter und zählt den Aufruf.
// Ein Proxy lässt alle Eigenschaften von sample (z. B. limits) unverändert durch.
export function meter(sample, usage) {
  if (!sample) return null;
  if (!usage) return sample;
  return new Proxy(sample, {
    apply(target, self, args) {
      const [prompt, opts] = args;
      let rest = opts, name;
      if (opts && typeof opts === "object") ({ usage: name, ...rest } = opts);
      let sent = 0;
      try { sent = typeof prompt === "string" ? prompt.length : (JSON.stringify(prompt)?.length ?? 0); } catch { /* nicht messbar */ }
      const images = Array.isArray(rest?.images) ? rest.images.length : 0;
      const base = { name, tier: rest?.modelTier, sent, images };
      let run;
      try { run = Promise.resolve(Reflect.apply(target, self, [prompt, rest, ...args.slice(2)])); }
      catch (e) { usage.record({ ...base, error: true }); throw e; }
      return run.then((reply) => { usage.record({ ...base, recv: String(reply?.text ?? "").length }); return reply; },
        (e) => { usage.record({ ...base, error: true }); throw e; });
    },
  });
}

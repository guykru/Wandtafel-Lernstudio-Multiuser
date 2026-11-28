// Stimme: Claude-Stimme (tts), Systemstimme (Web Speech) oder aus. Meldet den Beginn jeder Zeile.
export const TTS_LIMIT = 2000;
const LANG = { de: "de-CH", en: "en-US", it: "it-IT", fr: "fr-FR", es: "es-ES" };
const realWait = (ms) => new Promise((r) => setTimeout(r, ms));

// Teilt einen Text an Satzgrenzen in Stücke bis `limit` Zeichen.
export function splitText(text, limit = TTS_LIMIT) {
  const out = [];
  let rest = String(text);
  while (rest.length > limit) {
    let cut = Math.max(rest.lastIndexOf(". ", limit - 1), rest.lastIndexOf("! ", limit - 1), rest.lastIndexOf("? ", limit - 1));
    cut = cut > 0 ? cut + 1 : limit;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

export function createVoice({ tts = null, synth = null, mode = "claude", systemVoice = "", Utterance, wait = realWait } = {}) {
  const Utt = Utterance ?? globalThis.SpeechSynthesisUtterance;
  let claudeOk = !!tts;
  const systemOk = !!synth && typeof Utt === "function";
  let wanted = mode;
  let chosenUri = systemVoice || "";
  const rawVoices = () => { try { return systemOk ? Array.from(synth.getVoices?.() ?? []) : []; } catch { return []; } };
  // Deutsche Stimmen des Systems, nach Name sortiert.
  const systemVoices = () => rawVoices().filter((v) => /^de\b/i.test(v.lang ?? ""))
    .map((v) => ({ name: v.name, lang: v.lang, uri: v.voiceURI }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  const chosenVoice = () => (chosenUri ? rawVoices().find((v) => v.voiceURI === chosenUri && /^de\b/i.test(v.lang ?? "")) : undefined);
  let run = 0;               // Laufnummer; ein neuer Lauf oder stop() macht alte ungültig
  let finish = null;         // löst den laufenden speak() auf
  let paused = false, resumeWaiters = [];
  let lineCb = null;
  let active = null;          // Stimme, die gerade wirklich spricht: "claude" | "system" | null
  let utterance = null;       // Referenz halten, sonst verliert Chrome das onend

  function silence() {
    try {
      if (active === "claude") tts.stop();
      else if (active === "system") { synth.cancel(); synth.resume(); }
    } catch { /* egal */ }
    active = null; utterance = null;
  }

  if (tts?.onLine) tts.onLine(({ id }) => { if (lineCb) lineCb(id); });

  const available = () => [...(claudeOk ? ["claude"] : []), ...(systemOk ? ["system"] : []), "off"];
  const effective = () => {
    const a = available();
    if (a.includes(wanted)) return wanted;
    return wanted === "off" ? "off" : a[0];
  };
  const whilePaused = () => (paused ? new Promise((r) => resumeWaiters.push(r)) : Promise.resolve());

  async function speakClaude(lines, from, onLine, rate, alive) {
    // Stücke bilden, dann in Aufrufe bis TTS_LIMIT packen
    const parts = [];
    lines.forEach((l, i) => { if (i >= from) for (const t of splitText(l.text)) parts.push({ text: t, language: l.language, id: String(i) }); });
    let last = -1;
    lineCb = (id) => { const i = Number(id); if (alive() && Number.isInteger(i) && i !== last) { last = i; onLine(i); } };
    let batch = [], size = 0;
    const batches = [];
    for (const p of parts) {
      if (size + p.text.length > TTS_LIMIT && batch.length) { batches.push(batch); batch = []; size = 0; }
      batch.push(p); size += p.text.length;
    }
    if (batch.length) batches.push(batch);
    for (const b of batches) {
      if (!alive()) return { ok: true };
      try { await tts.speak(b, rate ? { rate } : undefined); }
      catch (e) {
        if (!alive()) return { ok: true };
        if (e?.code === "not_granted") claudeOk = false;
        return { ok: false, resumeAt: Math.max(0, Number(b[0].id)) };
      }
    }
    return { ok: true };
  }

  function speakSystem(lines, from, onLine, rate, alive) {
    return new Promise((resolve) => {
      const next = (i) => {
        if (!alive() || i >= lines.length) return resolve();
        const u = new Utt(lines[i].text);
        utterance = u;
        const lang = lines[i].language || "de";
        const own = lang === "de" ? chosenVoice() : undefined;
        if (own) { u.voice = own; u.lang = own.lang; }
        else u.lang = LANG[lang] ?? lang;
        if (rate) u.rate = rate;
        u.onend = () => next(i + 1);
        u.onerror = () => next(i + 1);
        onLine(i);
        synth.speak(u);
      };
      next(from);
    });
  }

  async function speakSilent(lines, from, onLine, alive) {
    for (let i = from; i < lines.length; i++) {
      await whilePaused();
      if (!alive()) return;
      onLine(i);
      await wait(Math.max(1500, lines[i].text.length * 60));
    }
  }

  function halt() {
    run++;
    paused = false; resumeWaiters.splice(0).forEach((r) => r());
    lineCb = null;
    if (finish) { const f = finish; finish = null; f("stopped"); }
  }

  return {
    available,
    mode: effective,
    setMode(m) { wanted = m; },
    systemVoices,
    setSystemVoice(uri) { chosenUri = uri || ""; },
    speak(lines, { onLine = () => {}, rate, mode: once } = {}) {
      if (finish) silence();
      halt();
      const list = Array.isArray(lines) ? lines.filter((l) => l && typeof l.text === "string" && l.text) : [];
      const my = run;
      const alive = () => my === run;
      return new Promise((resolve) => {
        finish = resolve;
        (async () => {
          let m = once && available().includes(once) ? once : effective(), from = 0;
          if (m === "claude") {
            active = "claude";
            const r = await speakClaude(list, 0, onLine, rate, alive);
            if (!r.ok && alive()) { m = systemOk ? "system" : "off"; from = r.resumeAt; await whilePaused(); } else m = null; // in der Pause spricht auch die Ersatzstimme nicht los
          }
          if (!alive()) return;
          if (m === "system") { active = "system"; try { synth.resume(); } catch { /* egal */ } await speakSystem(list, from, onLine, rate, alive); }
          else if (m === "off") { active = null; await speakSilent(list, from, onLine, alive); }
          if (alive()) { finish = null; lineCb = null; active = null; utterance = null; resolve("done"); }
        })();
      });
    },
    stop() { silence(); halt(); },
    pause() {
      paused = true;
      try { if (active === "claude") tts.pause(); else if (active === "system") synth.pause(); } catch { /* egal */ }
    },
    resume() {
      paused = false; resumeWaiters.splice(0).forEach((r) => r());
      try { if (active === "claude") tts.resume(); else if (active === "system") synth.resume(); } catch { /* egal */ }
    },
  };
}

// Stimme: Natürliche Stimme (tts), Systemstimme (Web Speech) oder aus. Meldet den Beginn jeder Zeile und, wenn gewünscht, jedes Worts.
import { wordsOf, wordAtChar, createWordClock, MS_PER_CHAR } from "./word-sync.js";
export const TTS_LIMIT = 2000;
const LANG = { de: "de-CH", en: "en-US", it: "it-IT", fr: "fr-FR", es: "es-ES" };
const realWait = (ms) => new Promise((r) => setTimeout(r, ms));
const START_DELAY = 250, REPEAT_MS = 600; // ms vor einem Aufruf der natürlichen Stimme, wenn der letzte Start weniger als REPEAT_MS zurückliegt (Blättern)
const realTimer = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h), now: () => Date.now() };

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

// fallback(): true, wenn bei Limit oder Ausfall die eingebaute Stimme einspringen soll (Schalter in den Einstellungen).
// onNotice(code): die natürliche Stimme ist ausgefallen und der Grund soll sichtbar werden. clock: Uhr in Millisekunden (für Tests).
// Sprache, mit der eine Zeile gelesen wird. Ohne Angabe rät die natürliche Stimme je Zeile und hält einen deutschen Satz
// voller englischer Fachbegriffe manchmal für Englisch (englischer Akzent). Darum geht jede Zeile mit Sprache hinaus:
// ohne oder mit unbrauchbarer Angabe Deutsch; ein Satz, der als fremdsprachig markiert ist, aber deutsche Füllwörter
// enthält, ist in Wahrheit Deutsch mit Fachbegriffen.
// Eindeutig deutsche Füllwörter (nicht auch niederländisch, dänisch oder englisch wie die, den, der, im, mit).
const GERMAN = /(?:^|[^\p{L}])(?:das|und|ist|sind|nicht|ein|eine|einen|einem|einer|wird|werden|auf|für|bei|zum|zur|vom|oder|auch|sich|nach|über|haben|kann|muss|wenn|dann|weil|dieser|diese|dieses|erhalten|braucht)(?=$|[^\p{L}])/giu;
// Weitere deutsche Wörter, die allein nichts beweisen, zusammen mit einem eindeutigen aber schon.
const WEAK = /(?:^|[^\p{L}])(?:der|die|den|dem|des|im|mit)(?=$|[^\p{L}])/giu;
export function speechLanguage(line) {
  const m = /^([a-z]{2})(?:[-_]([a-z]{2}))?$/i.exec(String(line?.language ?? "").trim());
  if (!m) return "de";
  const lang = m[1].toLowerCase() + (m[2] ? "-" + m[2].toUpperCase() : "");
  if (lang.startsWith("de")) return lang;
  const text = String(line?.text ?? "");
  const strong = text.match(GERMAN)?.length ?? 0, weak = text.match(WEAK)?.length ?? 0;
  return strong >= 2 || (strong >= 1 && (weak >= 1 || /[äöüÄÖÜ]/.test(text))) ? "de" : lang;
}

// Stimmen der natürlichen Stimme (Plattform: speak(text, { voice })). «buttery» ist ihr Standard; Unbekanntes gilt als Standard.
export const CLAUDE_VOICES = ["buttery", "airy", "glassy", "rounded"];
export const claudeVoiceOf = (v) => (CLAUDE_VOICES.includes(v) ? v : CLAUDE_VOICES[0]);

// Eingebaute Stimme ohne eigene Wahl (7.12.2026): die beste Stimme der Sprache – natürliche (Online, Natural, Premium …) und weibliche
// zuerst, bei Gleichstand die passende Region. Ohne Stimme der Sprache null: eine englische Stimme läse Deutsch mit falscher Aussprache.
const NATURAL_VOICE = /\b(Natural|Online|Neural|Premium|Enhanced|Google)\b/i;
const FEMALE_VOICE = /\b(Seraphina|Katja|Amala|Leni|Louisa|Maja|Tanja|Elke|Gisela|Klarissa|Hedda|Anna|Petra|Helena|Marlene|Vicki|Ava|Emma|Jenny|Aria|Michelle|Sonia|Libby|Maisie|Hazel|Susan|Zira|Samantha|Karen|Moira|Tessa|Serena|Victoria|Allison|Female)\b/i;
const MALE_VOICE = /\b(David|Mark|Stefan|Conrad|Killian|Florian|Jan|Klaus|Ralf|Bernd|Christoph|Kasper|Markus|Yannick|Guy|Andrew|Brian|Christopher|Eric|Ryan|Thomas|Daniel|George|Alex|Fred|Tom|Male)\b/i;
const langOf = (v) => String(v?.lang ?? "").toLowerCase().replace("_", "-");
export function bestSystemVoice(voices, lang) {
  const want = String(lang ?? "").toLowerCase().replace("_", "-"), fam = want.slice(0, 2);
  if (!fam) return null;
  const score = (v) => (NATURAL_VOICE.test(v.name) ? 8 : 0) + (FEMALE_VOICE.test(v.name) ? 4 : 0) - (MALE_VOICE.test(v.name) ? 4 : 0) + (langOf(v) === want ? 1 : 0);
  return Array.from(voices ?? []).filter((v) => langOf(v).slice(0, 2) === fam)
    .sort((a, b) => score(b) - score(a) || String(a.name).localeCompare(String(b.name)))[0] ?? null;
}

// timer: Uhr für den geschätzten Wort-Takt (für Tests). claudeVoice(): die gewählte Stimme der Plattform (Einstellungen), bei jeder Lesung frisch gelesen.
// naturalVoice(): die je Sprache gewählten natürlichen Stimmen ({ de, en }), nur für eine Plattform, die tts.voices nennt (7.12.2026).
export function createVoice({ tts = null, synth = null, mode = "claude", systemVoice = "", systemVoiceEn = "", Utterance, wait = realWait, onNotice = () => {}, clock = () => Date.now(), fallback = () => false, timer = realTimer, claudeVoice = () => "", naturalVoice = () => ({}) } = {}) {
  const Utt = Utterance ?? globalThis.SpeechSynthesisUtterance;
  let claudeOk = !!tts, lastClaudeStart = -Infinity, claudeAt = -Infinity; // claudeAt: letzter Aufruf der natürlichen Stimme (Beginn oder Ende)
  const systemOk = !!synth && typeof Utt === "function";
  let wanted = mode;
  const chosenUri = { de: systemVoice || "", en: systemVoiceEn || "" }; // gewählte eingebaute Stimme je Sprache
  const rawVoices = () => { try { return systemOk ? Array.from(synth.getVoices?.() ?? []) : []; } catch { return []; } };
  const famOf = (lang) => String(lang ?? "").slice(0, 2).toLowerCase();
  // Stimmen des Systems für eine Sprache (Standard Deutsch), nach Name sortiert.
  const systemVoices = (lang = "de") => rawVoices().filter((v) => famOf(langOf(v)) === famOf(lang))
    .map((v) => ({ name: v.name, lang: v.lang, uri: v.voiceURI }))
    .sort((a, b) => a.name.localeCompare(b.name, "de"));
  const chosenVoice = (lang = "de") => { const uri = chosenUri[famOf(lang)]; return uri ? rawVoices().find((v) => v.voiceURI === uri && famOf(langOf(v)) === famOf(lang)) : undefined; };
  // Natürliche Stimmen der Plattform je Sprache (Erweiterung der Wandtafel-Plattform; claude.ai nennt keine).
  const naturalVoices = () => (tts?.voices && typeof tts.voices === "object" ? tts.voices : null);
  let run = 0;               // Laufnummer; ein neuer Lauf oder stop() macht alte ungültig
  let finish = null;         // löst den laufenden speak() auf
  let paused = false, resumeWaiters = [];
  let lineCb = null;
  let active = null;          // Stimme, die gerade wirklich spricht: "claude" | "system" | null
  let utterance = null;       // Referenz halten, sonst verliert Chrome das onend
  // Wort-Takt: echte Wortgrenzen (eingebaute Stimme) oder eine Schätzung, die mit der Pause anhält.
  let halted = false, lineClock = null; // im laufenden stummen Satz wurde pausiert; lineClock: seine Dauer, hält mit der Pause an
  let wordCb = null, clockNow = null, pace = MS_PER_CHAR, paceRate = 1, lastWord = "";
  const report = (i, k, rest) => { const key = `${i}:${k}`; if (wordCb && key !== lastWord) { lastWord = key; wordCb(i, k, rest); } };
  const stopWords = () => { clockNow?.stop(); clockNow = null; };
  // Beginnt die Schätzung für Zeile i; ms: erwartete Dauer (ohne Angabe aus dem Tempo der natürlichen Stimme).
  function startWords(i, text, ms) {
    if (!wordCb) return;
    stopWords();
    const words = wordsOf(text);
    if (!words.length) return;
    const c = createWordClock({ words, durationMs: ms, timer, onWord: (k, rest) => report(i, k, rest) });
    clockNow = c; c.start(); if (paused) c.pause();
  }

  function silence() {
    try {
      if (active === "claude") tts.stop();
      else if (active === "system") { synth.cancel(); synth.resume(); }
    } catch { /* egal */ }
    active = null; utterance = null;
  }

  let lineSeen = null; // meldet der laufenden Block-Lesung, dass ihr Text zu hören ist (Prüfung 11)
  if (tts?.onLine) tts.onLine(({ id }) => { lineSeen?.(id); if (lineCb) lineCb(id); });

  let denied = false;        // Vorlesen wurde für die App ausgeschaltet: dann spricht keine andere Stimme an ihrer Stelle
  let liveRate = null;       // während einer Lesung gewähltes Tempo
  let blockCode = "", blockKnown = false; // warum die natürliche Stimme aussetzt und ob das Ende bekannt ist
  let blockedUntil = 0;      // Limit oder Ausfall: bis dahin kein neuer Versuch pro Schritt (ohne Ton oder, wenn so eingestellt, mit der eingebauten Stimme)
  // Protokoll der Abbrüche der natürlichen Stimme (für «In diesem Fenster»): so lässt sich nachsehen, warum sie nicht gesprochen hat.
  const events = [];
  const note = (r, code, outcome) => { events.push({ at: clock(), code: String(r.code), reason: String((r.code === "stopped" ? r.reason : "") ?? ""), outcome }); if (events.length > 30) events.shift(); return code; };
  const available = () => [...(claudeOk ? ["claude"] : []), ...(systemOk ? ["system"] : []), "off"];
  const effective = () => {
    const a = available();
    if (wanted === "claude" && denied) return "off";
    if (wanted === "claude" && claudeOk && clock() < blockedUntil) return fallback() && systemOk ? "system" : "off";
    if (a.includes(wanted)) return wanted;
    return wanted === "off" ? "off" : a[0];
  };
  const whilePaused = () => (paused ? new Promise((r) => resumeWaiters.push(r)) : Promise.resolve());

  // Position im gesprochenen Text (ms): daraus schätzt der Block-Modus, wann der nächste Satz beginnt.
  let posCb = null;
  // Tempo der natürlichen Stimme bei zusammenhängendem Text: gemessen 57 ms pro Zeichen (395 Zeichen in 22,55 s, 1.12.2026).
  // Die Kästen kommen lieber einen Hauch zu früh als zu spät (BLOCK_LEAD).
  let blockPace = 57; const BLOCK_LEAD = 150;
  const MAX_SPEED = 1.2, POS_SLACK = 1000; // Plausibilität einer Position: gehörte Zeit wächst wie die Uhr (ms ist gehörte Echtzeit); 1,2 und 1 s Spiel für Verzögerungen
  if (tts?.onPosition) tts.onPosition(({ ms }) => { if (posCb) posCb(Number(ms) || 0); });
  const blockMode = () => typeof tts?.onPosition === "function";

  async function speakClaude(lines, from, onLine, rate, alive, who, chosen) {
    const parts = [];
    lines.forEach((l, i) => { if (i >= from) for (const t of splitText(l.text)) parts.push({ text: t, language: speechLanguage(l), id: String(i) }); });
    let last = -1;
    const speed = () => Number(liveRate ?? rate) || 1;
    const asBlock = blockMode();
    lineCb = (id) => {
      const i = Number(id);
      if (!alive() || !Number.isInteger(i) || i <= last) return; // nie zurück: eine verspätete Meldung wiederholt keinen Satz
      // Die Dauer der vorigen Zeile (ohne Pausen) führt die Schätzung nach: so passt sie sich der Stimme an.
      // Im Block-Modus sind die Satzanfänge selbst geschätzt; dort misst das Ende des ganzen Texts (unten).
      const prev = lines[last], took = clockNow?.elapsed() ?? 0;
      if (!asBlock && prev && took > 300) pace = Math.max(30, Math.min(150, pace * 0.5 + (took * paceRate / Math.max(1, prev.text.length)) * 0.5));
      last = i; onLine(i);
      paceRate = speed(); startWords(i, lines[i]?.text ?? "", (lines[i]?.text.length ?? 0) * (asBlock ? blockPace : pace) / paceRate);
    };
    // Hörtest (Guy, 1.12.2026): Einzelne Sätze voller englischer Fachbegriffe liest die Stimme trotz Sprachangabe englisch –
    // einzeln geschickt ebenso wie als Zeilen eines Aufrufs. Deutsch bleibt sie nur, wenn der ganze Schritt als EIN
    // zusammenhängender Text hinausgeht. Darum Block-Modus: aufeinanderfolgende Sätze derselben Sprache bilden einen Text
    // (bis TTS_LIMIT); wann welcher Satz beginnt, schätzt die App aus der gehörten Zeit (onPosition) und dem Tempo.
    // Ohne onPosition (ältere Plattform) bleibt es bei einer Zeile pro Satz.
    const batches = [];
    if (asBlock) {
      let cur = null;
      for (const p of parts) {
        if (cur && (cur.text.length + 1 + p.text.length > TTS_LIMIT || p.language !== cur.language)) { batches.push(cur); cur = null; }
        if (!cur) cur = { text: p.text, language: p.language, id: p.id, marks: [] };
        else { cur.marks.push({ id: p.id, at: cur.text.length + 1 }); cur.text += " " + p.text; }
      }
      if (cur) batches.push(cur);
    } else {
      let batch = [], size = 0;
      for (const p of parts) {
        if (batch.length && (size + p.text.length > TTS_LIMIT || p.language !== batch[0].language)) { batches.push({ lines: batch, language: batch[0].language, id: batch[0].id }); batch = []; size = 0; }
        batch.push(p); size += p.text.length;
      }
      if (batch.length) batches.push({ lines: batch, language: batch[0].language, id: batch[0].id });
    }
    for (const b of batches) {
      await whilePaused(); // in der Pause beginnt kein neues Stück eines langen Schritts
      if (!alive()) return { ok: true };
      const now = liveRate ?? rate; // ein Tempowechsel während der Lesung gilt auch für ihre folgenden Stücke
      // Gehörte Zeichen: jede gehörte Spanne zählt im Tempo, das in ihr galt (ein Tempowechsel mitten im Text verschiebt nichts rückwirkend).
      let heardMs = 0, weighted = 0, mine = null, begun = false, markAt = null;
      // Positionen zählen erst, wenn dieser Text zu hören ist: eine verspätete Meldung der abgelösten Lesung
      // (Schritt-, Stimm- oder Tempowechsel) schöbe sonst die Sätze der neuen vor (Prüfung 11).
      // Die Plattform nennt bei einer Position keine Lesung. Darum zählt eine Position nur, wenn sie plausibel ist: Gehörte Zeit wächst
      // höchstens so schnell wie die Uhr plus etwas Spiel. Eine Meldung der abgelösten Lesung springt weiter, als seit
      // der letzten Position Zeit vergangen ist, und fällt weg – auch wenn die neue Lesung schon zu hören ist (2.12.2026).
      let lastAt = 0;
      if (b.marks) lineSeen = (id) => { if (String(id) === b.id && !begun) { begun = true; lastAt = clock(); } };
      if (b.marks) posCb = mine = (ms) => {
        if (!alive() || !begun) return;
        const t = clock();
        if (ms - heardMs > (t - lastAt) * MAX_SPEED + POS_SLACK) return; // zu weit gesprungen: nicht von dieser Lesung
        if (ms > heardMs) { weighted += (ms - heardMs) * speed(); heardMs = ms; lastAt = t; }
        for (const m of b.marks) if (Number(m.id) > last && weighted + BLOCK_LEAD * speed() >= m.at * blockPace) { lineCb?.(m.id); markAt = m.at; }
      };
      try {
        claudeAt = clock();
        await tts.speak(b.marks ? [{ text: b.text, language: b.language, id: b.id }] : b.lines, { ...(now ? { rate: now } : {}), language: b.language, voice: who, ...(naturalVoices() ? { voices: chosen } : {}) });
        // Der Text ist zu Ende: Sätze, deren geschätzter Anfang noch ausstand, gelten als begonnen; das wirkliche Tempo führt die Schätzung nach.
        if (b.marks && alive()) {
          for (const m of b.marks) if (Number(m.id) > last) lineCb?.(m.id);
          if (heardMs > 2000) blockPace = Math.max(35, Math.min(110, blockPace * 0.3 + (weighted / Math.max(1, b.text.length)) * 0.7));
        }
      }
      catch (e) {
        if (!alive()) return { ok: true };
        // Wiederholen ab dem gehörten Satz. Begann der letzte (geschätzt) erst vor weniger als 1 s, ab dem davor:
        // die Schätzung kann vorauslaufen, sonst fehlte der Rest des wirklich gehörten Satzes (Prüfung 11).
        let at = Math.max(0, Number(b.id), last);
        if (b.marks && at > Number(b.id) && markAt !== null && weighted - (markAt * blockPace - BLOCK_LEAD * speed()) < 1000 * speed()) at -= 1; // gehört seit dem geschätzten Beginn
        return { ok: false, resumeAt: at, code: String(e?.code ?? "upstream_error"), reason: e?.reason, retryAfterMs: e?.retryAfterMs };
      }
      finally { claudeAt = clock(); if (posCb === mine) { posCb = null; lineSeen = null; } } // eine abgelöste Lesung räumt nur ihre eigene Schätzung weg
    }
    return { ok: true };
  }

  const holds = new Set(); // Fristen der laufenden Sätze: halten mit der Pause an
  const noVoiceFor = new Set(); // Sprachen ohne eingebaute Stimme: der Hinweis kommt je Sprache einmal
  function speakSystem(lines, from, onLine, rate, alive) {
    return new Promise((resolve) => {
      const next = async (i) => {
        await whilePaused(); // ein Satzende mitten in der Pause startet keinen neuen Satz (Prüfung 5.12.2026, Befund 5)
        if (!alive() || i >= lines.length) return resolve();
        const lang = speechLanguage(lines[i]);
        const all = rawVoices();
        const own = chosenVoice(lang) ?? bestSystemVoice(all, LANG[lang] ?? lang);
        // Keine Stimme dieser Sprache (die Liste ist aber geladen): der Satz läuft ohne Ton, der Hinweis sagt warum.
        if (!own && all.length) {
          if (!noVoiceFor.has(lang)) { noVoiceFor.add(lang); onNotice("no_voice", { language: lang }); }
          onLine(i); startWords(i, lines[i].text, Math.max(1500, lines[i].text.length * 60));
          await silentRest(lines[i].text);
          return next(i + 1);
        }
        const u = new Utt(lines[i].text);
        utterance = u;
        if (own) { u.voice = own; u.lang = own.lang; }
        else u.lang = LANG[lang] ?? lang; // Stimmen noch nicht geladen: der Browser wählt nach der Sprache
        if (rate) u.rate = rate;
        const per = pace / (Number(rate) || 1);
        // Jeder Satz endet genau einmal: mit onend, mit onerror oder nach der Frist (ein ausbleibendes Satzende hielte die Wiedergabe sonst an).
        let over = false, guard = null;
        const settle = async (failed) => {
          if (over) return; over = true; holds.delete(hold); if (guard !== null) timer.clear(guard);
          // Ein Fehler der Stimme: der Satz bleibt so lange stehen wie ohne Ton, sonst raste die Lektion stumm durch (Befund 5)
          if (failed && alive()) await silentRest(lines[i].text);
          next(i + 1);
        };
        // Frist: erwartete Dauer × 1,5 + 4 s, mindestens 8 s (Prüfung 5.12. Nachmittag, Klein: ×3 hielt lange Sätze über eine Minute an);
        // in der Pause hält sie an und läuft danach mit dem Rest weiter (Mittel 5).
        let left = Math.max(8000, lines[i].text.length * per * 1.5 + 4000), armedAt = 0;
        const arm = () => { armedAt = timer.now(); guard = timer.set(() => { guard = null; if (over || !alive()) return; if (paused) { whilePaused().then(() => { if (!over && alive() && guard === null) { left = 0; arm(); } }); return; } try { synth.cancel(); } catch { /* egal */ } settle(false); }, left); };
        const hold = { pause() { if (over || guard === null) return; timer.clear(guard); guard = null; left = Math.max(0, left - (timer.now() - armedAt)); }, resume() { if (!over && guard === null && alive()) arm(); } };
        holds.add(hold);
        u.onend = () => settle(false);
        u.onerror = () => { if (alive()) settle(true); else settle(false); };
        // Echte Wortgrenzen: sobald eine kommt, schweigt die Schätzung für diese Zeile.
        const words = wordsOf(lines[i].text);
        u.onboundary = (e) => {
          if (!alive() || utterance !== u || (e?.name && e.name !== "word")) return;
          stopWords();
          report(i, wordAtChar(words, e?.charIndex), Math.max(0, (lines[i].text.length - Number(e?.charIndex ?? 0)) * per));
        };
        onLine(i);
        startWords(i, lines[i].text, lines[i].text.length * per);
        arm();
        synth.speak(u);
      };
      next(from);
    });
  }

  // Satzdauer ohne Ton (wie bei ausgeschalteter Stimme); hält mit der Pause an.
  async function silentRest(text) {
    const ms = Math.max(1500, text.length * 60);
    lineClock?.stop(); lineClock = createWordClock({ words: [], durationMs: ms, timer }); lineClock.start(); if (paused) lineClock.pause();
    await wait(ms);
    await whilePaused();
    for (let n = 0, left = lineClock.remaining(); halted && n < 5 && left > 0; n++, left = lineClock.remaining()) { await wait(left); await whilePaused(); }
    lineClock.stop();
  }

  async function speakSilent(lines, from, onLine, alive) {
    for (let i = from; i < lines.length; i++) {
      await whilePaused();
      if (!alive()) return;
      onLine(i);
      const ms = Math.max(1500, lines[i].text.length * 60);
      startWords(i, lines[i].text, ms); halted = false;
      // Eigene Uhr für die Satzdauer (die Wortuhr gibt es nur im Erzählmodus): sie hält mit der Pause an.
      lineClock?.stop(); lineClock = createWordClock({ words: [], durationMs: ms, timer }); lineClock.start(); if (paused) lineClock.pause();
      await wait(ms);
      await whilePaused(); // Pause im letzten Satz: der Schritt gilt erst nach «Wiedergabe» als fertig
      if (!alive()) return;
      // Die Pause hielt den Wort-Takt an, die Satzdauer lief weiter: was vom Satz noch fehlt, läuft jetzt ab.
      for (let n = 0, left = lineClock.remaining(); halted && n < 5 && left > 0 && alive(); n++, left = lineClock.remaining()) { await wait(left); await whilePaused(); }
      lineClock.stop();
      if (!alive()) return;
    }
  }

  function halt() {
    run++;
    stopWords(); wordCb = null; lastWord = "";
    paused = false; resumeWaiters.splice(0).forEach((r) => r());
    lineCb = null;
    if (finish) { const f = finish; finish = null; f("stopped"); }
  }

  return {
    available,
    mode: effective,
    setMode(m) { wanted = m; if (m === "claude") { blockedUntil = 0; denied = false; claudeOk = !!tts; } }, // ausdrücklich gewählt: gleich wieder versuchen
    wanted: () => wanted,
    // Spricht die natürliche Stimme gerade (nicht pausiert) oder lag ein Aufruf höchstens withinMs zurück? (Vollbild-Hinweis, Prüfung 5.12. Abend M1)
    claudeSpeaking: (withinMs = 2000) => (active === "claude" && !paused) || clock() - claudeAt <= withinMs,
    // Tempo der laufenden Claude-Lesung ändern, ohne sie neu zu starten (ein Neustart zählt zum Kontingent). false: der Aufrufer muss neu starten.
    setRate(r) {
      if (active !== "claude" || typeof tts?.setRate !== "function") return false;
      liveRate = r;
      try { Promise.resolve(tts.setRate(r)).catch(() => {}); } catch { return false; }
      return true;
    },
    // Setzt die gewählte Natürliche Stimme gerade aus? Dann Grund und Ende (für einen dauerhaften Hinweis), sonst null.
    blocked: () => (wanted === "claude" && claudeOk && clock() < blockedUntil ? { code: blockCode, until: blockedUntil, known: blockKnown } : null),
    log: () => events.map((e) => ({ ...e })),
    systemVoices,
    naturalVoices,
    setSystemVoice(uri, lang = "de") { chosenUri[famOf(lang) === "en" ? "en" : "de"] = uri || ""; },
    // claudeVoice: nur für diese Lesung eine andere Stimme der Plattform; naturalVoices: ebenso die natürliche Stimme je Sprache.
    // probe: Probehören in den Einstellungen – bei Limit oder Ausfall
    // spricht keine Ersatzstimme (man soll die natürliche Stimme hören) und es entsteht keine Sperre, die danach Lektionen trifft.
    speak(lines, { onLine = () => {}, onWord = null, rate, mode: once, claudeVoice: onceVoice, naturalVoices: onceNatural, probe = false } = {}) {
      liveRate = null;
      if (finish) silence();
      halt();
      wordCb = typeof onWord === "function" ? onWord : null;
      const list = Array.isArray(lines) ? lines.filter((l) => l && typeof l.text === "string" && l.text) : [];
      const my = run;
      const alive = () => my === run;
      return new Promise((resolve) => {
        finish = resolve;
        (async () => {
          let m = once && available().includes(once) ? once : effective(), from = 0;
          const who = claudeVoiceOf(onceVoice ?? (() => { try { return claudeVoice(); } catch { return ""; } })());
          const chosen = (() => { let v = {}; try { v = { ...(naturalVoice() ?? {}) }; } catch { /* Standard */ } return { ...v, ...(onceNatural ?? {}) }; })();
          // Angehalten statt ersetzt: die Wiedergabe bleibt beim Satz stehen und geht mit «Wiedergabe» dort weiter.
          const halt = () => { finish = null; lineCb = null; active = null; utterance = null; stopWords(); resolve("halted"); };
          if (m === "claude") {
            // Kurz warten, bevor die natürliche Stimme aufgerufen wird: wer schnell blättert (gehaltene Pfeiltaste), löst nur für den Schritt einen Aufruf aus,
            // bei dem er stehen bleibt; in der Pause beginnt sie erst mit «Wiedergabe» (Prüfung 5.12. Nachmittag, Mittel 12). Probehören sofort.
            const quick = clock() - lastClaudeStart < REPEAT_MS; lastClaudeStart = clock();
            if (!probe && quick) { await wait(START_DELAY); if (!alive()) return; await whilePaused(); if (!alive()) return; } // nur bei schnell aufeinanderfolgenden Starts: die erste Lesung beginnt sofort
            let retried = false, waited = false;
            for (;;) {
              active = "claude";
              const r = await speakClaude(list, from, onLine, rate, alive, who, chosen);
              if (r.ok || !alive()) { m = null; break; }
              from = r.resumeAt;
              // Zu lange pausiert: nach «Weiter» mit derselben Stimme weiter – aber nur einmal. Das Zeitlimit kann auch erst kurz nach «Wiedergabe» ankommen; whilePaused() wartet dann nicht.
              if (r.code === "stopped" && r.reason === "time_limit" && !waited) { waited = true; note(r, r.code, paused ? "waited" : "resumed"); await whilePaused(); if (!alive()) return; continue; }
              // Ein «beendet» mit Grund Limit, Ausfall oder ausgeschaltet zählt wie der Fehler selbst.
              const code = r.code === "stopped" && ["rate_limited", "unavailable", "upstream_error", "not_granted"].includes(r.reason) ? r.reason : r.code;
              // Vom Betrachter oder vom System beendet (Stopp, Escape, verborgener Tab, Mikrofon): nichts spricht an ihrer Stelle.
              if (["stopped", "busy", "no_gesture"].includes(code)) { note(r, code, "halted"); if (code === "busy") onNotice("busy", {}); return halt(); }
              if (code === "not_granted") { note(r, code, "halted"); claudeOk = false; denied = true; onNotice("not_granted", {}); return halt(); }
              if (code === "upstream_error" && !retried) { retried = true; note(r, code, "retried"); continue; } // kurzer Aussetzer: ein zweiter Versuch
              // Unser Text passt nicht: dieser Schritt läuft still weiter, der Text steht auf dem Bildschirm.
              // Probehören: jeder dieser Fehler endet gleich, mit dem Hinweis fürs Probehören (Prüfung 16: vorher bei invalid_argument der Hinweis einer Lektion)
              if (probe) { note(r, code, "halted"); onNotice("probe", { voice: who }); return halt(); } // der Hinweis nennt die Stimme (Punkt 7d)
              if (code === "invalid_argument") { note(r, code, "silent"); onNotice(code, {}); m = "off"; break; }
              // Limit oder Ausfall: Die gewählte Stimme wird ohne ausdrückliche Einstellung nie durch die eingebaute ersetzt.
              const waitMs = Number.isFinite(r.retryAfterMs) && r.retryAfterMs > 0 ? r.retryAfterMs : 0;
              // Ausnahme, wenn es in den Einstellungen so gewählt ist: Die eingebaute Stimme springt ein und bleibt, bis die Wartezeit um ist.
              if (fallback() && systemOk) {
                note(r, code, "system");
                blockedUntil = clock() + (waitMs || 300000); blockCode = code; blockKnown = waitMs > 0;
                onNotice(code, { retryAfterMs: waitMs, fallback: true });
                m = "system";
                await whilePaused(); // in der Pause spricht auch die Ersatzstimme nicht los
                break;
              }
              // Sonst läuft die Lektion ohne Ton weiter (die Schritte gehen von selbst weiter), bis die Wartezeit um ist.
              note(r, code, "silent");
              blockedUntil = clock() + (waitMs || 300000); blockCode = code; blockKnown = waitMs > 0;
              onNotice(code, { retryAfterMs: waitMs, silent: true });
              m = "off";
              await whilePaused();
              break;
            }
          }
          if (!alive()) return;
          if (m === "system") { active = "system"; try { synth.resume(); } catch { /* egal */ } await speakSystem(list, from, onLine, liveRate ?? rate, alive); } // ein inzwischen geändertes Tempo gilt auch für die Ersatzstimme (Prüfung 11)
          else if (m === "off") { active = null; await speakSilent(list, from, onLine, alive); }
          if (alive()) { finish = null; lineCb = null; active = null; utterance = null; stopWords(); resolve("done"); }
        })();
      });
    },
    stop() { silence(); halt(); },
    pause() {
      paused = true; halted = true; clockNow?.pause(); lineClock?.pause(); for (const x of holds) x.pause();
      try { if (active === "claude") tts.pause(); else if (active === "system") synth.pause(); } catch { /* egal */ }
    },
    resume() {
      paused = false; resumeWaiters.splice(0).forEach((r) => r()); clockNow?.resume(); lineClock?.resume(); for (const x of holds) x.resume();
      try { if (active === "claude") tts.resume(); else if (active === "system") synth.resume(); } catch { /* egal */ }
    },
  };
}

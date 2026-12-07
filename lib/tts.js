// Text to speech for every provider: Azure AI Speech neural voices, independent of the user's LLM.
// Each line is synthesised on its own (exact line sync in the app), cached per user, and played in the browser.
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

// Female voices first (the first entry of each language is the default), then male voices.
// Multilingual voices also pronounce English terms inside German text (and read French, Italian, Spanish lines).
export const VOICES = {
  de: [
    { id: "de-DE-SeraphinaMultilingualNeural", locale: "de-DE", gender: "female", name: "Seraphina (weiblich, Deutschland, mehrsprachig)", multilingual: true },
    { id: "de-CH-LeniNeural", locale: "de-CH", gender: "female", name: "Leni (weiblich, Schweiz)" },
    { id: "de-DE-KatjaNeural", locale: "de-DE", gender: "female", name: "Katja (weiblich, Deutschland)" },
    { id: "de-DE-AmalaNeural", locale: "de-DE", gender: "female", name: "Amala (weiblich, Deutschland)" },
    { id: "de-DE-FlorianMultilingualNeural", locale: "de-DE", gender: "male", name: "Florian (männlich, Deutschland, mehrsprachig)", multilingual: true },
    { id: "de-CH-JanNeural", locale: "de-CH", gender: "male", name: "Jan (männlich, Schweiz)" },
    { id: "de-DE-ConradNeural", locale: "de-DE", gender: "male", name: "Conrad (männlich, Deutschland)" },
    { id: "de-DE-KillianNeural", locale: "de-DE", gender: "male", name: "Killian (männlich, Deutschland)" },
  ],
  en: [
    { id: "en-US-AvaMultilingualNeural", locale: "en-US", gender: "female", name: "Ava (weiblich, USA, mehrsprachig)", multilingual: true },
    { id: "en-US-EmmaMultilingualNeural", locale: "en-US", gender: "female", name: "Emma (weiblich, USA, mehrsprachig)", multilingual: true },
    { id: "en-US-JennyNeural", locale: "en-US", gender: "female", name: "Jenny (weiblich, USA)" },
    { id: "en-GB-SoniaNeural", locale: "en-GB", gender: "female", name: "Sonia (weiblich, Grossbritannien)" },
    { id: "en-US-AndrewMultilingualNeural", locale: "en-US", gender: "male", name: "Andrew (männlich, USA, mehrsprachig)", multilingual: true },
    { id: "en-US-BrianMultilingualNeural", locale: "en-US", gender: "male", name: "Brian (männlich, USA, mehrsprachig)", multilingual: true },
    { id: "en-US-GuyNeural", locale: "en-US", gender: "male", name: "Guy (männlich, USA)" },
    { id: "en-GB-RyanNeural", locale: "en-GB", gender: "male", name: "Ryan (männlich, Grossbritannien)" },
  ],
};
// Wandtafel's four voice styles (buttery is its default) pick among voices of the same gender, starting with the user's own choice.
const STYLES = ["buttery", "airy", "glassy", "rounded"];
const LOCALES = { de: "de-DE", en: "en-US", fr: "fr-FR", it: "it-IT", es: "es-ES" };
export const MAX_TTS_CHARS = 3000;

const xml = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);
const ttsError = (code, message = "", extra = {}) => Object.assign(new Error(message || code), { code, ...extra });

export function voiceFor({ language, style, choice = {} }) {
  const fam = String(language ?? "de").slice(0, 2).toLowerCase();
  const own = VOICES[fam] ? fam : null;
  if (own) {
    const list = VOICES[own];
    // A voice the person chose for this language always wins; the four styles only pick among voices without a choice.
    const chosen = list.find((v) => v.id === choice[own]);
    if (chosen) return { voice: chosen, locale: chosen.multilingual ? LOCALES[own] : chosen.locale };
    const first = list[0];
    const ordered = [first, ...list.filter((v) => v !== first && v.gender === first.gender)];
    const v = ordered[Math.max(0, STYLES.indexOf(style))] ?? first;
    return { voice: v, locale: v.multilingual ? LOCALES[own] : v.locale };
  }
  // Other languages: a multilingual voice reads them with the right pronunciation.
  const v = [VOICES.de.find((x) => x.id === choice.de), VOICES.en.find((x) => x.id === choice.en), VOICES.de[0]].find((x) => x?.multilingual);
  return { voice: v, locale: LOCALES[fam] ?? "en-US" };
}

export function ssml(text, { voice, locale }) {
  const body = voice.multilingual ? `<lang xml:lang="${locale}">${xml(text)}</lang>` : xml(text);
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${voice.locale}"><voice name="${voice.id}">${body}</voice></speak>`;
}

// endpoint + token: keyless (custom domain, Entra token with the role Cognitive Services Speech User); region + key: classic.
export function createTts({ endpoint, token, region, key, cacheDir, fetchImpl = (...a) => fetch(...a), maxConcurrent = 4 } = {}) {
  const running = new Map();
  if (endpoint) endpoint = String(endpoint).replace(/\/+$/, "");
  const enabled = () => !!(endpoint && token) || !!(region && key);
  return {
    enabled,
    voices: () => VOICES,
    async deleteUser(user) { await rm(path.join(cacheDir, createHash("sha256").update(user).digest("hex").slice(0, 32)), { recursive: true, force: true }); },
    async synth(user, { text, language, style, choice }) {
      if (!enabled()) throw ttsError("unavailable", "Speech is not configured.");
      const t = String(text ?? "").trim();
      if (!t || t.length > MAX_TTS_CHARS) throw ttsError("invalid_argument", "text empty or too long");
      const v = voiceFor({ language, style, choice });
      const doc = ssml(t, v);
      const userDir = path.join(cacheDir, createHash("sha256").update(user).digest("hex").slice(0, 32));
      const file = path.join(userDir, createHash("sha256").update(doc).digest("hex") + ".mp3");
      try { return { bytes: await readFile(file), voice: v.voice.id, cached: true }; } catch { /* not cached */ }
      const n = running.get(user) ?? 0;
      if (n >= maxConcurrent) throw ttsError("rate_limited", "too many requests", { retryAfterMs: 2000 });
      running.set(user, n + 1);
      try {
        // Keyless (Entra token on the resource's custom domain) or, where keys are allowed, a regional key.
        const call = async (refresh) => {
          const tok = token ? await token({ refresh }) : null;
          const k = tok ? null : await key?.();
          if (!tok && !k) throw ttsError("unavailable", "No Speech credential.");
          const url = tok ? `${endpoint}/tts/cognitiveservices/v1` : `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;
          try {
            return await fetchImpl(url, {
              method: "POST",
              headers: { ...(tok ? { authorization: `Bearer ${tok}` } : { "ocp-apim-subscription-key": k }), "content-type": "application/ssml+xml", "x-microsoft-outputformat": "audio-24khz-48kbitrate-mono-mp3", "user-agent": "wandtafel-host" },
              body: doc, signal: AbortSignal.timeout(30000),
            });
          } catch { throw ttsError("unavailable", "Speech service not reachable"); }
        };
        let res = await call(false);
        if (res.status === 401 && token) res = await call(true); // token expired early: fetch a fresh one once
        if (!res.ok) {
          const retry = Number(res.headers.get("retry-after"));
          if (res.status === 401 || res.status === 403) throw ttsError("upstream_error", "Speech refused the platform's credential");
          if (res.status === 429) throw ttsError("rate_limited", "Speech limit reached", { retryAfterMs: Number.isFinite(retry) && retry > 0 ? retry * 1000 : 10000 });
          if (res.status === 400) throw ttsError("invalid_argument", "Speech rejected the text");
          throw ttsError("upstream_error", `Speech answered HTTP ${res.status}`);
        }
        const bytes = Buffer.from(await res.arrayBuffer());
        if (!bytes.length) throw ttsError("upstream_error", "empty audio");
        await mkdir(userDir, { recursive: true });
        await writeFile(file, bytes).catch(() => {});
        return { bytes, voice: v.voice.id, cached: false };
      } finally {
        const left = (running.get(user) ?? 1) - 1;
        if (left > 0) running.set(user, left); else running.delete(user);
      }
    },
  };
}

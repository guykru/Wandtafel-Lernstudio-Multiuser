// Text to speech endpoint shared by the local prototype and the gateway: one line of speech as MP3.
// The voices come from Wandtafel's settings: voiceId for the line's language and voiceIds for all languages (so a
// French line can use the chosen multilingual German voice); unknown ids fall back to the default.
import { send, fail, readJson } from "./http.js";

export function createSpeech(tts) {
  return {
    enabled: () => !!tts?.enabled(),
    voices: () => (tts?.enabled() ? Object.fromEntries(Object.entries(tts.voices()).map(([k, l]) => [k, l.map(({ id, name, gender }) => ({ id, name, gender }))])) : null),
    async handle(req, res, user) {
      const b = (await readJson(req, 20_000)) ?? {};
      if (!tts?.enabled()) return fail(res, 503, "unavailable", "Speech is not configured.");
      try {
        const fam = String(b.language ?? "de").slice(0, 2).toLowerCase();
        const choice = {};
        if (b.voiceIds && typeof b.voiceIds === "object") for (const [k, v] of Object.entries(b.voiceIds)) if (/^[a-z]{2}$/.test(k) && typeof v === "string" && v) choice[k] = v.slice(0, 100);
        if (typeof b.voiceId === "string" && b.voiceId) choice[fam] = b.voiceId.slice(0, 100);
        const r = await tts.synth(user, { text: b.text, language: b.language, style: b.voice, choice });
        return send(res, 200, r.bytes, { "content-type": "audio/mpeg", "x-tts-voice": r.voice, "cache-control": "private, no-store" });
      } catch (e) {
        const status = { invalid_argument: 400, rate_limited: 429, unavailable: 503 }[e?.code] ?? 502;
        return send(res, status, { error: { code: e?.code ?? "upstream_error", message: String(e?.message ?? "").slice(0, 200), ...(e?.retryAfterMs ? { retryAfterMs: e.retryAfterMs } : {}) } });
      }
    },
    deleteUser: (user) => tts?.deleteUser?.(user),
  };
}

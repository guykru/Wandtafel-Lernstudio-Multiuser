// Text to speech endpoint shared by the local prototype and the gateway: one line of speech as MP3.
// The voice for the line's language comes from Wandtafel's settings (voiceId); unknown ids fall back to the default.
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
        const r = await tts.synth(user, { text: b.text, language: b.language, style: b.voice, choice: typeof b.voiceId === "string" && b.voiceId ? { [fam]: b.voiceId } : {} });
        return send(res, 200, r.bytes, { "content-type": "audio/mpeg", "x-tts-voice": r.voice, "cache-control": "private, no-store" });
      } catch (e) {
        const status = { invalid_argument: 400, rate_limited: 429, unavailable: 503 }[e?.code] ?? 502;
        return send(res, status, { error: { code: e?.code ?? "upstream_error", message: String(e?.message ?? "").slice(0, 200), ...(e?.retryAfterMs ? { retryAfterMs: e.retryAfterMs } : {}) } });
      }
    },
    deleteUser: (user) => tts?.deleteUser?.(user),
  };
}

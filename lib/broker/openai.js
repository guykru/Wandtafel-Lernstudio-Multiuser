// OpenAI-compatible chat completions: Azure OpenAI / Foundry v1 API (<resource>/openai/v1).
import { BrokerError, sseEvents, readError, short } from "./common.js";

export function openaiAdapter({ fetchImpl = (...a) => fetch(...a) } = {}) {
  const headersOf = (auth) => ({
    "content-type": "application/json",
    ...(auth?.bearer ? { authorization: `Bearer ${auth.bearer}` } : { "api-key": auth?.apiKey ?? "" }),
  });
  return {
    id: "openai",
    async complete({ baseUrl, auth, model, prompt, images = [], maxTokens, onDelta, signal }) {
      const content = images.length
        ? [{ type: "text", text: prompt }, ...images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mediaType};base64,${i.data}` } }))]
        : prompt;
      let res;
      try {
        res = await fetchImpl(`${baseUrl}/chat/completions`, {
          method: "POST", headers: headersOf(auth), signal, redirect: "error",
          body: JSON.stringify({ model, stream: true, max_completion_tokens: maxTokens, messages: [{ role: "user", content }] }),
        });
      } catch (e) { throw new BrokerError("failed", signal?.aborted ? "aborted" : short(e?.message)); }
      if (!res.ok) throw await readError(res);
      let text = "", finish = null, done = false;
      for await (const ev of sseEvents(res.body, signal)) {
        if (ev.data === "[DONE]") { done = true; break; }
        let d; try { d = JSON.parse(ev.data); } catch { continue; }
        if (d.error) throw new BrokerError(/rate/i.test(d.error.code ?? "") ? "rate_limited" : "failed", short(d.error.message));
        const c = d.choices?.[0];
        const piece = c?.delta?.content;
        if (typeof piece === "string" && piece) { text += piece; onDelta?.(piece); }
        if (c?.finish_reason) finish = c.finish_reason;
      }
      if (!done && !finish) throw new BrokerError("failed", "the answer stopped early");
      if (finish === "content_filter") throw new BrokerError("failed", "blocked by the content filter");
      return { text, truncated: finish === "length", stopReason: finish };
    },
    async listModels({ baseUrl, auth, signal }) {
      // No redirects: the key would travel along to wherever the redirect points.
      let res;
      try { res = await fetchImpl(`${baseUrl}/models`, { headers: headersOf(auth), signal, redirect: "error" }); }
      catch (e) { throw new BrokerError("failed", signal?.aborted ? "aborted" : short(e?.message)); }
      if (!res.ok) throw await readError(res);
      const body = await res.json();
      return (body.data ?? []).map((m) => ({ id: m.id, name: m.id, vision: m.capabilities?.vision ?? null }));
    },
  };
}

// Anthropic Messages API (direct, or Claude in Microsoft Foundry under <resource>/anthropic).
import { BrokerError, sseEvents, readError, short } from "./common.js";

const VERSION = "2023-06-01";

const inputOf = (u) => (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);

const errorFromEvent = (err) => {
  const type = err?.type ?? "";
  const msg = short(err?.message);
  if (type === "overloaded_error" || type === "rate_limit_error") return new BrokerError("rate_limited", msg);
  if (type === "authentication_error" || type === "permission_error" || type === "billing_error") return new BrokerError("not_granted", msg);
  if (type === "invalid_request_error" && /image|media/i.test(msg)) return new BrokerError("image_rejected", msg);
  return new BrokerError("failed", msg || type);
};

export function anthropicAdapter({ fetchImpl = (...a) => fetch(...a) } = {}) {
  const headersOf = (auth) => ({
    "content-type": "application/json",
    "anthropic-version": VERSION,
    ...(auth?.bearer ? { authorization: `Bearer ${auth.bearer}` } : { "x-api-key": auth?.apiKey ?? "" }),
  });
  return {
    id: "anthropic",
    async complete({ baseUrl, auth, model, prompt, images = [], maxTokens, onDelta, onUsage, signal }) {
      const content = [
        ...images.map((i) => ({ type: "image", source: { type: "base64", media_type: i.mediaType, data: i.data } })),
        { type: "text", text: prompt },
      ];
      let res;
      try {
        res = await fetchImpl(`${baseUrl}/v1/messages`, {
          method: "POST", headers: headersOf(auth), signal, redirect: "error",
          body: JSON.stringify({ model, max_tokens: maxTokens, stream: true, messages: [{ role: "user", content }] }),
        });
      } catch (e) { throw new BrokerError("failed", signal?.aborted ? "aborted" : short(e?.message)); }
      if (!res.ok) throw await readError(res);
      let text = "", stop = null, finished = false;
      for await (const ev of sseEvents(res.body, signal)) {
        let d; try { d = JSON.parse(ev.data); } catch { continue; }
        const type = d.type ?? ev.event;
        if (type === "content_block_delta" && d.delta?.type === "text_delta" && d.delta.text) { text += d.delta.text; onDelta?.(d.delta.text); }
        else if (type === "message_start" && d.message?.usage) onUsage?.({ input: inputOf(d.message.usage) });
        else if (type === "message_delta") {
          if (d.delta?.stop_reason) stop = d.delta.stop_reason;
          if (Number.isFinite(d.usage?.output_tokens)) onUsage?.({ output: d.usage.output_tokens, final: !!d.delta?.stop_reason });
        }
        else if (type === "message_stop") finished = true;
        else if (type === "error") throw errorFromEvent(d.error);
      }
      if (!finished) throw new BrokerError("failed", "the answer stopped early");
      return { text, truncated: stop === "max_tokens" || stop === "model_context_window_exceeded", stopReason: stop };
    },
    async listModels({ baseUrl, auth, signal }) {
      // No redirects: the key would travel along to wherever the redirect points.
      let res;
      try { res = await fetchImpl(`${baseUrl}/v1/models?limit=100`, { headers: headersOf(auth), signal, redirect: "error" }); }
      catch (e) { throw new BrokerError("failed", signal?.aborted ? "aborted" : short(e?.message)); }
      if (!res.ok) throw await readError(res);
      const body = await res.json();
      return (body.data ?? []).map((m) => ({ id: m.id, name: m.display_name ?? m.id, vision: true }));
    },
  };
}

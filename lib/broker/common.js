// Shared pieces for the provider adapters: error codes Wandtafel understands and an SSE reader for fetch streams.
export class BrokerError extends Error {
  constructor(code, message = "", status = 0) { super(message || code); this.code = code; this.status = status; }
}

// Wandtafel shows a specific message for these codes; everything else becomes "failed".
export const CODES = ["rate_limited", "not_granted", "images_unavailable", "image_rejected", "failed"];

export function fromHttp(status, body = "") {
  const text = String(body).slice(0, 2000);
  const image = /\bimage|media[_ ]?type|vision\b/i.test(text);
  if (status === 401 || status === 403) return new BrokerError("not_granted", short(text) || `HTTP ${status}`, status);
  if (status === 429 || status === 529 || status === 503) return new BrokerError("rate_limited", short(text) || `HTTP ${status}`, status);
  if ((status === 400 || status === 413 || status === 422) && image) return new BrokerError("image_rejected", short(text), status);
  return new BrokerError("failed", short(text) || `HTTP ${status}`, status);
}

// Keeps provider messages useful but never echoes anything that looks like a credential: provider key formats, bearer
// tokens and key headers, and long key-like strings (Azure AI keys: 32 hex or 84 characters).
export const short = (s) => String(s ?? "")
  .replace(/\b(sk-ant-[\w-]{8,}|sk-[A-Za-z0-9_-]{16,}|gh[oprsu]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, "[redacted]")
  .replace(/\b(bearer|basic)\s+[\w.~+/=-]{8,}/gi, "$1 [redacted]")
  .replace(/\b(api-key|x-api-key|authorization|ocp-apim-subscription-key)(["']?\s*[:=]\s*["']?)[^\s"',;]+/gi, "$1$2[redacted]")
  .replace(/\b([A-Za-z0-9]{84}|[a-f0-9]{32}|[A-F0-9]{32})\b/g, "[redacted]")
  .replace(/\s+/g, " ").trim().slice(0, 300);

export async function* sseEvents(body, signal) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      if (signal?.aborted) throw new BrokerError("failed", "aborted");
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true }).replace(/\r\n?/g, "\n");
      let i;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        let event = "message"; const data = [];
        for (const line of block.split("\n")) {
          if (line.startsWith(":")) continue;
          const c = line.indexOf(":"); const field = c < 0 ? line : line.slice(0, c); let v = c < 0 ? "" : line.slice(c + 1);
          if (v.startsWith(" ")) v = v.slice(1);
          if (field === "event") event = v; else if (field === "data") data.push(v);
        }
        if (data.length) yield { event, data: data.join("\n") };
      }
    }
  } finally { try { reader.releaseLock(); } catch { /* stream closed */ } }
}

export async function readError(res) {
  let text = ""; try { text = await res.text(); } catch { /* none */ }
  try { const j = JSON.parse(text); text = j?.error?.message ?? j?.message ?? j?.error ?? text; } catch { /* plain text */ }
  return fromHttp(res.status, typeof text === "string" ? text : JSON.stringify(text));
}

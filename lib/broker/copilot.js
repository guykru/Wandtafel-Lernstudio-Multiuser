// GitHub Copilot through the Copilot SDK:
// one local runtime process, one short-lived session per request, signed in with the user's GitHub token.
// No tools, no memory, no custom instructions: the session only answers the prompt.
import { CopilotClient, RuntimeConnection } from "@microsoft/copilot-sdk";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { BrokerError, short } from "./common.js";

const SYSTEM = "You are the language model behind a learning app. Follow the user's instructions exactly and answer with exactly the requested output, without commentary and without asking questions.";

function runtimeEnv(base) {
  const keep = ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "SystemDrive", "windir", "ComSpec", "PATHEXT", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE"];
  const env = Object.fromEntries(keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]]));
  return { ...env, HOME: base, USERPROFILE: base, APPDATA: path.join(base, "appdata"), LOCALAPPDATA: path.join(base, "local"), TEMP: path.join(base, "tmp"), TMP: path.join(base, "tmp"), TMPDIR: path.join(base, "tmp"), LANG: "C.UTF-8" };
}

const mapError = (d) => {
  const type = String(d?.errorType ?? ""), code = String(d?.errorCode ?? ""), msg = short(d?.message);
  if (/authentication|authorization|policy|quota/.test(type) || /no_account/.test(code) || d?.statusCode === 401 || d?.statusCode === 403) return new BrokerError("not_granted", msg);
  if (type === "rate_limit" || /rate_limited/.test(code) || d?.statusCode === 429) return new BrokerError("rate_limited", msg);
  if (/image|vision/i.test(msg)) return new BrokerError("image_rejected", msg);
  return new BrokerError("failed", msg || type);
};

export function copilotAdapter({ dataDir, timeoutMs = 10 * 60 * 1000, createClient = null } = {}) {
  let clientPromise = null;
  const start = async (base, github) => {
    if (createClient) return createClient({ base, github });
    for (const d of ["appdata", "local", "tmp"]) await mkdir(path.join(base, d), { recursive: true });
    const client = new CopilotClient({
      mode: "empty",
      runtime: RuntimeConnection.forSpawnedStdio({ baseDirectory: base, sessionIdleTimeoutSeconds: 3600, env: runtimeEnv(base), workingDirectory: base }),
      github,
      clientInfo: { name: "wandtafel-host", version: "0.1.0" },
    });
    await client.start();
    return client;
  };
  const shared = () => {
    clientPromise ??= start(path.join(dataDir, "copilot"), { useLoggedInUser: false }).catch((e) => { clientPromise = null; throw e; });
    return clientPromise;
  };

  return {
    id: "github",
    async complete({ auth, model, prompt, images = [], onDelta, signal }) {
      const cancelled = () => new BrokerError("failed", "aborted");
      if (signal?.aborted) throw cancelled();
      const client = await shared();
      // The caller may have gone while the runtime started: then nothing is sent (and nothing billed).
      if (signal?.aborted) throw cancelled();
      let session = null, text = "", finish = null, error = null, gotDelta = false, finalText = null, over = false;
      const sessionId = `wt-${randomUUID()}`;
      const discard = async (s) => {
        try { await s.abort(); } catch { /* idle */ }
        try { await s.disconnect(); } catch { /* gone */ }
        try { await client.deleteSession(sessionId); } catch { /* gone */ }
      };
      try {
        const idle = new Promise((resolve) => {
          const handler = (ev) => {
            const d = ev.data ?? {};
            switch (ev.type) {
              case "assistant.message_delta": if (d.deltaContent) { gotDelta = true; text += d.deltaContent; onDelta?.(d.deltaContent); } break;
              case "assistant.message": if (typeof d.content === "string") finalText = d.content; break;
              case "assistant.usage": if (d.finishReason) finish = d.finishReason; break;
              case "session.error": error = mapError(d); break;
              case "session.idle": resolve(); break;
              default: break;
            }
          };
          client.createSession({
            sessionId, clientName: "wandtafel-host", model,
            github: { token: auth.token, telemetryEnabled: false },
            tools: { availableTools: [] },
            permissions: { onRequest: () => ({ kind: "reject", feedback: "No tools are available." }) },
            systemMessage: { mode: "replace", content: SYSTEM },
            events: { streaming: true, onEvent: handler },
            state: { skipEmbeddingRetrieval: true, embeddingCacheStorage: "in-memory", memory: { enabled: false } },
            instructions: { skipCustomInstructions: true },
            workingDirectory: path.join(dataDir, "copilot"),
          }).then(async (s) => {
            // The call ended (abort, timeout) while the session was being created: never send the prompt.
            if (over || signal?.aborted) { await discard(s); resolve(); return; }
            session = s;
            const attachments = images.map((i, n) => ({ type: "blob", data: i.data, mimeType: i.mediaType, displayName: `image-${n + 1}` }));
            await s.send({ prompt, ...(attachments.length ? { attachments } : {}) });
          }).catch((e) => { error = mapError({ message: e?.message, errorType: /auth|401|403|token/i.test(e?.message ?? "") ? "authentication" : "" }); resolve(); });
        });
        const aborted = new Promise((_, reject) => {
          const t = setTimeout(() => reject(new BrokerError("failed", "timeout")), timeoutMs); t.unref?.();
          const onAbort = () => { clearTimeout(t); reject(cancelled()); };
          if (signal?.aborted) onAbort(); else signal?.addEventListener("abort", onAbort, { once: true });
          idle.finally(() => clearTimeout(t));
        });
        await Promise.race([idle, aborted]);
        if (error && !text) throw error;
        if (!gotDelta && finalText) { text = finalText; onDelta?.(finalText); }
        if (error && finish !== "length") throw error;
        if (finish === "content_filter") throw new BrokerError("failed", "blocked by the content filter");
        return { text, truncated: finish === "length", stopReason: finish };
      } finally {
        over = true;
        if (session) await discard(session);
        else { try { await client.deleteSession(sessionId); } catch { /* not created yet: discarded when it is */ } }
      }
    },
    // A short-lived runtime signed in with the user's token lists the models their Copilot plan allows.
    async listModels({ auth }) {
      const base = await mkdtemp(path.join(tmpdir(), "wt-models-"));
      let client = null;
      try {
        client = await start(base, { token: auth.token, useLoggedInUser: false });
        const models = await client.listModels();
        return models.filter((m) => m.policy?.state !== "disabled").map((m) => ({
          id: m.id, name: m.name || m.id,
          vision: !!m.capabilities?.supports?.vision,
          maxOutputTokens: m.capabilities?.limits?.max_output_tokens ?? null,
          imageLimits: m.capabilities?.limits?.vision ?? null,
        }));
      } catch (e) {
        throw new BrokerError(/auth|401|403|token|credential|account/i.test(e?.message ?? "") ? "not_granted" : "failed", short(e?.message));
      } finally {
        await client?.stop().catch(() => {});
        await rm(base, { recursive: true, force: true }).catch(() => {});
      }
    },
    async stop() { const c = await clientPromise?.catch(() => null); clientPromise = null; await c?.stop().catch(() => {}); },
  };
}

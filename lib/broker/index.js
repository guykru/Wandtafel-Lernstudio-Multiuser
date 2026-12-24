// Model broker: the only component that touches a user's provider credential. It turns Wandtafel's
// sample(prompt, { modelTier, images, onText }) into a call to the provider the user connected.
import { BrokerError, short } from "./common.js";
import { anthropicAdapter } from "./anthropic.js";
import { openaiAdapter } from "./openai.js";
import { copilotAdapter } from "./copilot.js";

export const TIERS = ["quick", "default", "complex"];
export const PROVIDERS = ["anthropic", "github", "foundry"];
export const MAX_PROMPT_BYTES = 262144;
export const MAX_TOKENS = { anthropic: { quick: 4096, default: 16000, complex: 32000 }, openai: { quick: 4096, default: 16384, complex: 16384 } };
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const FOUNDRY_HOSTS = /^[a-z0-9][a-z0-9-]{1,62}\.(openai\.azure\.com|services\.ai\.azure\.com|cognitiveservices\.azure\.com)$/i;

export function foundryEndpoint(raw, { allowHost } = {}) {
  let u;
  try { u = new URL(String(raw ?? "").trim()); } catch { throw new BrokerError("failed", "The Foundry endpoint is not a valid URL."); }
  if (u.protocol !== "https:" && !allowHost?.(u.host)) throw new BrokerError("failed", "The Foundry endpoint must use https.");
  if (!FOUNDRY_HOSTS.test(u.hostname) && !allowHost?.(u.host)) throw new BrokerError("failed", "Use your Foundry or Azure OpenAI resource endpoint (…openai.azure.com or …services.ai.azure.com).");
  return `${u.protocol}//${u.host}`;
}

export function createBroker({ store, secrets, dataDir, anthropicBaseUrl = "https://api.anthropic.com", adapters = {}, maxConcurrent = 4, allowHost } = {}) {
  const A = {
    anthropic: adapters.anthropic ?? anthropicAdapter(),
    openai: adapters.openai ?? openaiAdapter(),
    github: adapters.github ?? copilotAdapter({ dataDir }),
  };
  const running = new Map();

  // Resolves provider, adapter, endpoint and credential for a user (credential only lives in this closure).
  async function target(user, provider, profile, override) {
    if (!PROVIDERS.includes(provider)) throw new BrokerError("not_granted", "No AI provider is connected.");
    const secret = override ?? await secrets.get(user, provider);
    if (provider === "anthropic") {
      if (!secret) throw new BrokerError("not_granted", "No Anthropic API key is saved.");
      return { provider, adapter: A.anthropic, family: "anthropic", baseUrl: anthropicBaseUrl, auth: { apiKey: secret } };
    }
    if (provider === "github") {
      if (!secret) throw new BrokerError("not_granted", "GitHub is not connected.");
      return { provider, adapter: A.github, family: "github", auth: { token: secret } };
    }
    const f = profile?.foundry ?? {};
    const endpoint = foundryEndpoint(f.endpoint, { allowHost });
    if (!secret) throw new BrokerError("not_granted", "No Foundry key is saved.");
    return f.flavor === "anthropic"
      ? { provider, adapter: A.anthropic, family: "anthropic", baseUrl: `${endpoint}/anthropic`, auth: { apiKey: secret } }
      : { provider, adapter: A.openai, family: "openai", baseUrl: `${endpoint}/openai/v1`, auth: { apiKey: secret } };
  }

  const modelFor = (profile, tier) => profile?.models?.[tier] || profile?.models?.default || null;
  const visionOf = (profile, model) => profile?.provider === "anthropic" ? true : profile?.vision?.[model] ?? (profile?.provider === "foundry" ? profile?.foundry?.images !== false : false);

  return {
    // ctx (optional): { profile, secret } supplied by the platform gateway for this request (per-user containers keep no credential).
    async sample(user, { prompt, modelTier = "default", images = [] } = {}, { onDelta, onUsage, signal, maxTokens: maxOverride, profile: ctxProfile, secret: ctxSecret } = {}) {
      if (typeof prompt !== "string" || !prompt) throw new BrokerError("failed", "empty prompt");
      if (Buffer.byteLength(prompt) > MAX_PROMPT_BYTES) throw new BrokerError("failed", "prompt too long");
      const tier = TIERS.includes(modelTier) ? modelTier : "default";
      const profile = ctxProfile ?? store.getProfile(user);
      const t = await target(user, profile?.provider, profile, ctxSecret ?? undefined);
      const model = modelFor(profile, tier);
      if (!model) throw new BrokerError("not_granted", "No model is chosen for this level.");
      if (images.length) {
        if (!visionOf(profile, model)) throw new BrokerError("images_unavailable", "The chosen model cannot read images.");
        if (images.some((i) => !IMAGE_TYPES.includes(i.mediaType) || typeof i.data !== "string")) throw new BrokerError("image_rejected", "unsupported image");
      }
      const n = running.get(user) ?? 0;
      if (n >= maxConcurrent) throw new BrokerError("rate_limited", "Too many requests at once.");
      running.set(user, n + 1);
      try {
        const maxTokens = maxOverride ?? profile?.maxTokens?.[tier] ?? MAX_TOKENS[t.family === "openai" ? "openai" : "anthropic"][tier];
        return await t.adapter.complete({ baseUrl: t.baseUrl, auth: t.auth, model, prompt, images, maxTokens, onDelta, onUsage, signal });
      } catch (e) {
        throw e instanceof BrokerError ? e : new BrokerError("failed", short(e?.message));
      } finally {
        const left = (running.get(user) ?? 1) - 1;
        if (left > 0) running.set(user, left); else running.delete(user);
      }
    },
    // What Wandtafel asks for once at start: prompt size and whether (and which) images can be sent.
    limits(user, ctxProfile) {
      const profile = ctxProfile ?? store.getProfile(user);
      const base = { maxPromptBytes: MAX_PROMPT_BYTES, images: null };
      if (!profile?.provider) return base;
      const models = TIERS.map((t) => modelFor(profile, t)).filter(Boolean);
      if (!models.length || !models.every((m) => visionOf(profile, m))) return base;
      const perImage = profile.provider === "anthropic" || profile.foundry?.flavor === "anthropic" ? 3_750_000 : 15_000_000;
      return { ...base, images: { maxCount: 5, maxInputBytes: 20 * 1024 * 1024, mediaTypes: IMAGE_TYPES, maxImageBytes: perImage } };
    },
    // Checks a credential before it is saved and returns the models it can use.
    async listModels(user, provider, { secret, foundry, profile: base } = {}) {
      const profile = { ...(base ?? store.getProfile(user) ?? {}), provider, ...(foundry ? { foundry } : {}) };
      const t = await target(user, provider, profile, secret);
      return t.adapter.listModels({ baseUrl: t.baseUrl, auth: t.auth, signal: AbortSignal.timeout(60000) });
    },
    stop: () => A.github.stop?.(),
  };
}

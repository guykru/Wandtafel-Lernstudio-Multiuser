// AI at the operator's cost: one Anthropic key for everybody without a provider of their own. The key lives in Key Vault,
// is read only by the gateway and goes only to Anthropic, never to a browser or a user's container. Because anyone who may
// sign in could spend the operator's money, every call is paid from two budgets (per person and day, platform and month).
import { BrokerError, short } from "../broker/common.js";
import { MAX_TOKENS, TIERS } from "../broker/index.js";

// Key Vault name: wt-platform-anthropic (user ids are 32 hex characters, so no person can ever own this name).
export const PLATFORM_ID = "platform";
const LEDGER = "platform/ai-usage.json";
// US dollars per million tokens (input, output), the highest rate of each model. Only models listed here may be offered:
// an unknown price would make the budgets meaningless.
const PRICES = { "claude-haiku-5-5": [0.5, 2.5], "claude-sonnet-5-5": [2, 10], "claude-sonnet-5-6": [2, 10], "claude-opus-5-5": [4, 20], "claude-opus-5-6": [4, 20] };
export const DEFAULT_MODELS = { quick: "claude-haiku-5-5", default: "claude-sonnet-5-6", complex: "claude-opus-5-6" };
const IMAGE_TOKENS = 5000;
// A cancelled call reports no final usage: count what a fast model can have written in that time, thinking included.
const TOKENS_PER_SECOND = 200;
const CALL_TIMEOUT_MS = 10 * 60 * 1000;

export function createSharedAi({ blob, getKey, models = DEFAULT_MODELS, dayLimit = 1, monthLimit = 50, now = () => Date.now(), log = () => {} }) {
  for (const t of TIERS) if (!PRICES[models[t]]) throw new Error(`Shared AI: no price known for the ${t} model "${models[t]}"`);
  for (const [k, v] of Object.entries({ dayLimit, monthLimit })) if (!(Number.isFinite(v) && v > 0)) throw new Error(`Shared AI: ${k} must be a positive amount`);
  const cost = (model, input, output) => (input * PRICES[model][0] + output * PRICES[model][1]) / 1e6;
  const held = new Map(); // user -> what the calls in progress have reserved
  let ledger = null, loading = null, writing = Promise.resolve();

  // The ledger outlives a restart and an account deletion; without it nothing is spent (fail closed).
  async function current() {
    if (!ledger) await (loading ??= blob.get(LEDGER).then((l) => { ledger = l ?? { day: "", month: "", monthUsd: 0, people: {} }; }).finally(() => { loading = null; }));
    const day = new Date(now()).toISOString().slice(0, 10), month = day.slice(0, 7);
    if (ledger.day !== day) { ledger.day = day; ledger.people = {}; }
    if (ledger.month !== month) { ledger.month = month; ledger.monthUsd = 0; }
    return ledger;
  }
  const persist = () => { const run = writing.then(() => blob.put(LEDGER, ledger)); writing = run.catch(() => {}); return run; };
  const add = (l, user, usd) => { l.people[user] = Math.max(0, (l.people[user] ?? 0) + usd); l.monthUsd = Math.max(0, l.monthUsd + usd); };
  const hold = (user, usd) => { const left = (held.get(user) ?? 0) + usd; if (left > 1e-9) held.set(user, left); else held.delete(user); };
  const heldBy = (user) => held.get(user) ?? 0;
  const heldTotal = () => [...held.values()].reduce((a, b) => a + b, 0);
  const limited = (notice, message) => Object.assign(new BrokerError("rate_limited", message), { notice });
  const unavailable = () => Object.assign(new BrokerError("failed", "The platform's AI is not available right now."), { notice: "platform_unavailable" });

  return {
    profile: { provider: "anthropic", models: { ...models }, vision: {} },
    models: { ...models },
    available: async () => !!(await getKey().catch(() => null)),
    async usage(user) {
      const l = await current();
      const spent = Math.max(0, (l.people[user] ?? 0) - heldBy(user));
      return { today: Math.min(1, spent / dayLimit), limitReached: spent >= dayLimit, paused: l.monthUsd - heldTotal() >= monthLimit };
    },
    async totals() { const l = await current(); return { month: l.month, monthUsd: l.monthUsd, monthLimit, dayLimit, peopleToday: Object.keys(l.people).length }; },

    // call({ secret, maxTokens, signal, onUsage }) talks to the provider.
    async run(user, { prompt, modelTier, images = [] }, signal, call) {
      const key = await getKey().catch(() => null);
      if (!key) throw unavailable();
      const tier = TIERS.includes(modelTier) ? modelTier : "default", model = models[tier], maxTokens = MAX_TOKENS.anthropic[tier];
      const input = Math.ceil(Buffer.byteLength(String(prompt ?? "")) / 3) + images.length * IMAGE_TOKENS;
      let l;
      try { l = await current(); } catch (e) { log(`shared AI: ledger: ${short(e?.message)}`); throw unavailable(); }
      const spent = l.people[user] ?? 0;
      if (l.monthUsd - heldTotal() >= monthLimit) throw limited("platform_paused", "The platform's AI budget for this month is used up.");
      if (spent - heldBy(user) >= dayLimit) throw limited("platform_day_limit", "Your daily share of the platform's AI is used up.");
      if (l.monthUsd >= monthLimit || spent >= dayLimit) throw new BrokerError("rate_limited", "Wait until the calls in progress are finished.");
      // Reserve the most this call can cost before it starts: calls running in parallel cannot slip past the limit together.
      const start = now(), day = l.day, month = l.month, reserved = cost(model, input, maxTokens);
      add(l, user, reserved); hold(user, reserved);
      const settle = async (actual) => {
        hold(user, -reserved);
        const x = await current(), diff = actual - reserved;
        if (x.day === day) x.people[user] = Math.max(0, (x.people[user] ?? 0) + diff);
        if (x.month === month) x.monthUsd = Math.max(0, x.monthUsd + diff);
        await persist().catch((e) => log(`shared AI: ledger: ${short(e?.message)}`));
      };
      try { await persist(); } catch (e) { log(`shared AI: ledger: ${short(e?.message)}`); await settle(0); throw unavailable(); }
      const usage = { input: null, output: null, final: false };
      const elapsed = () => Math.min(maxTokens, Math.ceil(((now() - start) / 1000 + 1) * TOKENS_PER_SECOND));
      const timeout = AbortSignal.timeout(CALL_TIMEOUT_MS), stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
      try {
        const r = await call({ secret: key, maxTokens, signal: stop, onUsage: (u) => Object.assign(usage, u) });
        await settle(cost(model, usage.input ?? input, usage.final ? usage.output : elapsed()));
        return r;
      } catch (e) {
        // Nothing was billed when the provider refused the call before it began.
        const began = usage.input !== null || stop.aborted;
        await settle(began ? cost(model, usage.input ?? input, usage.final ? usage.output : elapsed()) : 0);
        // Provider messages describe the operator's account (key, limits, billing): they go to the log, not to people.
        log(`shared AI: ${e?.code ?? "failed"} ${e?.status ?? ""} ${short(e?.message)}`);
        if (["image_rejected", "images_unavailable"].includes(e?.code)) throw new BrokerError(e.code, "The image could not be used.");
        if (e?.code === "rate_limited") throw new BrokerError("rate_limited", "The platform's AI is busy. Try again in a minute.");
        if (e instanceof BrokerError && ["empty prompt", "prompt too long"].includes(e.message)) throw e;
        throw unavailable();
      }
    },
  };
}

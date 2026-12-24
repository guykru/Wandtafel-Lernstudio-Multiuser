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

export const unavailable = () => Object.assign(new BrokerError("failed", "The platform's AI is not available right now."), { notice: "platform_unavailable" });

export function createSharedAi({ blob, getKey, models = DEFAULT_MODELS, dayLimit = 1, monthLimit = 50, now = () => Date.now(), log = () => {} }) {
  for (const t of TIERS) if (!PRICES[models[t]]) throw new Error(`Shared AI: no price known for the ${t} model "${models[t]}"`);
  for (const [k, v] of Object.entries({ dayLimit, monthLimit })) if (!(Number.isFinite(v) && v > 0)) throw new Error(`Shared AI: ${k} must be a positive amount`);
  const cost = (model, input, output) => (input * PRICES[model][0] + output * PRICES[model][1]) / 1e6;
  // Spent money (people, monthUsd) and what the calls in progress may cost at most (open: id -> { user, usd }) are kept apart.
  let ledger = null, loading = null, writing = Promise.resolve(), seq = 0;
  const running = new Set();
  const tag = Math.random().toString(36).slice(2, 8);

  // The ledger outlives a restart and an account deletion; without it nothing is spent (fail closed). Periods only move
  // forward: a clock that jumps back clears nothing.
  async function current() {
    if (!ledger) await (loading ??= blob.get(LEDGER).then((l) => {
      ledger = { day: "", month: "", monthUsd: 0, people: {}, ...(l ?? {}) };
      // Calls a crash cut off: their real cost is unknown, so they count in full (a normal stop settles them, see idle).
      for (const o of Object.values(ledger.open ?? {})) charge(ledger, o.user, o.usd);
      ledger.open = {};
    }).finally(() => { loading = null; }));
    const day = new Date(now()).toISOString().slice(0, 10), month = day.slice(0, 7);
    if (day > ledger.day) { ledger.day = day; ledger.people = {}; }
    if (month > ledger.month) { ledger.month = month; ledger.monthUsd = 0; }
    return ledger;
  }
  const persist = () => { const run = writing.then(() => blob.put(LEDGER, ledger)); writing = run.catch(() => {}); return run; };
  const charge = (l, user, usd) => { l.people[user] = (l.people[user] ?? 0) + usd; l.monthUsd += usd; };
  // Whether one more call fits: everything committed apart from the largest single call stays within the limit. So a long
  // lesson does not hold up small calls, and the limit can be passed by one call at most.
  const fits = (limit, spent, open, next) => spent + open.reduce((a, b) => a + b, next) - Math.max(next, ...open) < limit;
  const limited = (notice, message) => Object.assign(new BrokerError("rate_limited", message), { notice });

  return {
    profile: { provider: "anthropic", models: { ...models }, vision: {} },
    models: { ...models },
    available: async () => !!(await getKey().catch(() => null)),
    async usage(user) {
      const l = await current();
      const spent = l.people[user] ?? 0;
      return { today: Math.min(1, spent / dayLimit), limitReached: spent >= dayLimit, paused: l.monthUsd >= monthLimit };
    },
    async totals() { const l = await current(); return { month: l.month, monthUsd: l.monthUsd, monthLimit, dayLimit, peopleToday: Object.keys(l.people).length }; },

    // Resolves when every call in progress is settled (before the gateway stops).
    async idle() { while (running.size) await Promise.allSettled([...running]); },

    // call({ secret, maxTokens, signal, onUsage }) talks to the provider.
    run(...args) { const p = run(...args); running.add(p); const done = () => running.delete(p); p.then(done, done); return p; },
  };

  async function run(user, { prompt, modelTier, images = [] }, signal, call) {
    const key = await getKey().catch(() => null);
    if (!key) throw unavailable();
    const tier = TIERS.includes(modelTier) ? modelTier : "default", model = models[tier], maxTokens = MAX_TOKENS.anthropic[tier];
    // Reserved at one token per byte, which no text exceeds; the estimate for calls without a usage report is closer.
    const bytes = Buffer.byteLength(String(prompt ?? "")), pictures = images.length * IMAGE_TOKENS;
    const estimate = Math.ceil(bytes / 3) + pictures;
    let l;
    try { l = await current(); } catch (e) { log(`shared AI: ledger: ${short(e?.message)}`); throw unavailable(); }
    const spent = l.people[user] ?? 0, open = Object.values(l.open), reserved = cost(model, bytes + pictures, maxTokens);
    if (l.monthUsd >= monthLimit) throw limited("platform_paused", "The platform's AI budget for this month is used up.");
    if (spent >= dayLimit) throw limited("platform_day_limit", "Your daily share of the platform's AI is used up.");
    if (!fits(dayLimit, spent, open.filter((o) => o.user === user).map((o) => o.usd), reserved) || !fits(monthLimit, l.monthUsd, open.map((o) => o.usd), reserved)) {
      throw new BrokerError("rate_limited", "Wait until the calls in progress are finished.");
    }
    // Checked and reserved in one step: calls running in parallel cannot slip past the limit together.
    const id = `${tag}-${++seq}`, start = performance.now();
    l.open[id] = { user, usd: reserved };
    // The cost counts in the period in which the call ends.
    const settle = async (usd) => {
      const x = await current();
      delete x.open[id];
      if (usd > 0) charge(x, user, usd);
      await persist().catch((e) => log(`shared AI: ledger: ${short(e?.message)}`));
    };
    try { await persist(); } catch (e) { log(`shared AI: ledger: ${short(e?.message)}`); await settle(0); throw unavailable(); }
    const usage = { input: null, output: null, final: false };
    const elapsed = () => Math.min(maxTokens, Math.ceil(((performance.now() - start) / 1000 + 1) * TOKENS_PER_SECOND));
    const actual = () => cost(model, usage.input ?? estimate, usage.final ? usage.output : Math.max(usage.output ?? 0, elapsed()));
    const timeout = AbortSignal.timeout(CALL_TIMEOUT_MS), stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
    try {
      const r = await call({ secret: key, maxTokens, signal: stop, onUsage: (u) => Object.assign(usage, u) });
      await settle(actual());
      return r;
    } catch (e) {
      // Nothing was billed when the provider refused the call before it began.
      await settle(usage.input !== null || stop.aborted ? actual() : 0);
      // Provider messages describe the operator's account (key, limits, billing): they go to the log, not to people.
      log(`shared AI: ${e?.code ?? "failed"} ${e?.status ?? ""} ${short(e?.message)}`);
      if (["image_rejected", "images_unavailable"].includes(e?.code)) throw new BrokerError(e.code, "The image could not be used.");
      if (e?.code === "rate_limited") throw new BrokerError("rate_limited", "The platform's AI is busy. Try again in a minute.");
      if (e instanceof BrokerError && ["empty prompt", "prompt too long"].includes(e.message)) throw e;
      throw unavailable();
    }
  }
}

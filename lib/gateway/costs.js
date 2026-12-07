// Platform costs for the admin view: this month's actual cost of the platform's resource groups (Cost Management),
// per day and per service, a projection to the month's end, and the budget. Cached, because Cost Management is slow,
// rate-limited and updates its data only a few times a day.
const err = (code, message) => Object.assign(new Error(message), { code });

export function createCosts({ client, scopes = [], budget = null, now = () => Date.now(), ttlMs = 60 * 60 * 1000, retryMs = 5 * 60 * 1000 }) {
  let cached = null, pending = null, failed = null;

  async function load() {
    if (!scopes.length) throw err("not_configured", "No cost scopes configured");
    const rows = (await Promise.all(scopes.map((s) => client.monthToDate(s)))).flat();
    const days = new Map(), services = new Map();
    let total = 0, currency = null;
    for (const r of rows) {
      total += r.cost;
      currency ??= r.currency || null;
      const d = /^(\d{4})(\d{2})(\d{2})/.exec(r.date);
      const day = d ? `${d[1]}-${d[2]}-${d[3]}` : r.date;
      days.set(day, (days.get(day) ?? 0) + r.cost);
      services.set(r.service, (services.get(r.service) ?? 0) + r.cost);
    }
    const t = new Date(now());
    const daysInMonth = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    const lastDay = [...days.keys()].sort().at(-1) ?? null;
    // Cost data lag behind by up to a day: project from the days that have data.
    const covered = lastDay ? Number(lastDay.slice(8, 10)) : 0;
    const daily = [];
    for (let i = 1; i <= daysInMonth; i++) {
      const key = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(i).padStart(2, "0")}`;
      daily.push({ date: key, cost: days.has(key) ? round(days.get(key)) : null });
    }
    return {
      available: true, currency, monthToDate: round(total), forecast: covered ? round((total / covered) * daysInMonth) : null, budget,
      byService: [...services].map(([service, cost]) => ({ service, cost: round(cost) })).filter((s) => s.cost > 0).sort((a, b) => b.cost - a.cost),
      daily, dataThrough: lastDay, asOf: new Date(now()).toISOString(),
    };
  }

  return {
    async get({ refresh = false } = {}) {
      if (cached && !refresh && cached.until > now()) return cached.value;
      if (!cached && !refresh && failed && failed.until > now()) return failed.value;
      pending ??= load().then((value) => { cached = { value, until: now() + ttlMs }; failed = null; return value; }).finally(() => { pending = null; });
      try { return await pending; }
      catch (e) {
        if (cached) return { ...cached.value, stale: true };
        const value = { available: false, reason: e.code ?? "unavailable", message: String(e.message ?? "").slice(0, 200), budget };
        failed = { value, until: now() + retryMs };
        return value;
      }
    },
  };
}

const round = (n) => Math.round(n * 100) / 100;

// Admin view building blocks: Cost Management client and cost summary, blob listing, Kubernetes quantities.
import test from "node:test";
import assert from "node:assert/strict";
import { createCosts } from "../lib/gateway/costs.js";
import { costManagement, blobJson } from "../lib/gateway/azure.js";
import { cpuMilli, bytesOf } from "../lib/gateway/kube.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("costs: month to date over several scopes, per day and service, projection and budget", async () => {
  const rows = {
    "/rg-a": [{ cost: 2, date: "20261201", service: "Virtual Machines", currency: "CHF" }, { cost: 1, date: "20261202", service: "Storage", currency: "CHF" }],
    "/rg-b": [{ cost: 3, date: "20261202", service: "Virtual Machines", currency: "CHF" }, { cost: 0, date: "20261202", service: "Key Vault", currency: "CHF" }],
  };
  const c = createCosts({ client: { monthToDate: async (s) => rows[s] }, scopes: ["/rg-a", "/rg-b"], budget: 100, now: () => Date.parse("2026-12-03T10:00:00Z") });
  const r = await c.get();
  assert.equal(r.available, true);
  assert.equal(r.currency, "CHF");
  assert.equal(r.monthToDate, 6);
  assert.equal(r.forecast, 93, "6 over 2 days of data, 31 days in December");
  assert.equal(r.budget, 100);
  assert.deepEqual(r.byService, [{ service: "Virtual Machines", cost: 5 }, { service: "Storage", cost: 1 }]);
  assert.equal(r.daily.length, 31);
  assert.deepEqual(r.daily.slice(0, 3), [{ date: "2026-12-01", cost: 2 }, { date: "2026-12-02", cost: 4 }, { date: "2026-12-03", cost: null }]);
  assert.equal(r.dataThrough, "2026-12-02");
});

test("costs: cached; a failed refresh keeps the last values, a first failure says why and is not retried at once", async () => {
  let n = 0, fail = false, clock = 0;
  const c = createCosts({ client: { monthToDate: async () => { n++; if (fail) throw Object.assign(new Error("no"), { code: "rate_limited" }); return [{ cost: 1, date: "20261201", service: "X", currency: "EUR" }]; } }, scopes: ["/s"], now: () => clock });
  await c.get(); await c.get();
  assert.equal(n, 1, "cached");
  fail = true;
  const stale = await c.get({ refresh: true });
  assert.equal(stale.stale, true);
  assert.equal(stale.monthToDate, 1);

  const d = createCosts({ client: { monthToDate: async () => { n++; throw Object.assign(new Error("denied"), { code: "not_granted" }); } }, scopes: ["/s"], now: () => clock });
  const before = n;
  assert.deepEqual(await d.get(), { available: false, reason: "not_granted", message: "denied", budget: null });
  await d.get();
  assert.equal(n, before + 1, "not retried within the retry time");
  clock += 6 * 60 * 1000;
  await d.get();
  assert.equal(n, before + 2);
  assert.equal((await createCosts({ client: {}, scopes: [] }).get()).reason, "not_configured");
});

test("Cost Management client: query body, columns by name, paging, access errors", async () => {
  const calls = [];
  const fetchImpl = async (url, opt) => {
    calls.push({ url, body: JSON.parse(opt.body), auth: opt.headers.authorization });
    if (url.includes("page2")) return json({ properties: { columns: [{ name: "Cost" }, { name: "UsageDate" }, { name: "ServiceName" }, { name: "Currency" }], rows: [[1.5, 20261202, "Storage", "CHF"]] } });
    return json({ properties: { nextLink: "https://management.azure.com/page2", columns: [{ name: "Cost" }, { name: "UsageDate" }, { name: "ServiceName" }, { name: "Currency" }], rows: [[2, 20261201, "Virtual Machines", "CHF"]] } });
  };
  const cm = costManagement({ token: async () => "tok", fetchImpl });
  const rows = await cm.monthToDate("/subscriptions/s/resourceGroups/rg");
  assert.deepEqual(rows, [{ cost: 2, date: "20261201", service: "Virtual Machines", currency: "CHF" }, { cost: 1.5, date: "20261202", service: "Storage", currency: "CHF" }]);
  assert.match(calls[0].url, /^https:\/\/management\.azure\.com\/subscriptions\/s\/resourceGroups\/rg\/providers\/Microsoft\.CostManagement\/query\?api-version=/);
  assert.equal(calls[0].body.timeframe, "MonthToDate");
  assert.equal(calls[0].body.dataset.granularity, "Daily");
  assert.equal(calls[0].auth, "Bearer tok");
  const denied = costManagement({ token: async () => "t", fetchImpl: async () => json({}, 403) });
  await assert.rejects(denied.monthToDate("/x"), { code: "not_granted" });
});

test("Blob list: names under a prefix over several pages", async () => {
  const pages = [
    "<?xml version=\"1.0\"?><EnumerationResults ContainerName=\"c\"><Blobs><Blob><Name>users/a.json</Name></Blob><Blob><Name>users/b&amp;c.json</Name></Blob></Blobs><NextMarker>m1</NextMarker></EnumerationResults>",
    "<?xml version=\"1.0\"?><EnumerationResults><Blobs><Blob><Name>users/d.json</Name></Blob></Blobs><NextMarker /></EnumerationResults>",
  ];
  const urls = [];
  const b = blobJson({ account: "acc", container: "c", token: async () => "t", fetchImpl: async (url) => { urls.push(url); return new Response(pages[urls.length - 1]); } });
  assert.deepEqual(await b.list("users/"), ["users/a.json", "users/b&c.json", "users/d.json"]);
  assert.match(urls[0], /restype=container&comp=list&prefix=users%2F/);
  assert.match(urls[1], /marker=m1/);
});

test("Kubernetes quantities", () => {
  assert.equal(cpuMilli("250m"), 250);
  assert.equal(cpuMilli("2"), 2000);
  assert.equal(cpuMilli("386000000n"), 386);
  assert.equal(cpuMilli("1500u"), 1.5);
  assert.equal(cpuMilli("bad"), null);
  assert.equal(bytesOf("4Gi"), 4 * 1024 ** 3);
  assert.equal(bytesOf("200Mi"), 200 * 1024 ** 2);
  assert.equal(bytesOf("1000k"), 1e6);
  assert.equal(bytesOf("123"), 123);
  assert.equal(bytesOf(undefined), null);
});

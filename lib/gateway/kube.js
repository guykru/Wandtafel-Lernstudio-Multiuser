// Minimal Kubernetes REST client for the gateway (in-cluster service account), and the per-user container lifecycle:
// one Kata pod and one disk per user, started on demand and stopped when idle. The disk keeps the user's data.
import https from "node:https";
import { readFileSync } from "node:fs";

const err = (code, message, extra = {}) => Object.assign(new Error(message), { code, ...extra });

export function kubeClient({ host = process.env.KUBERNETES_SERVICE_HOST, port = process.env.KUBERNETES_SERVICE_PORT ?? "443", tokenFile = "/var/run/secrets/kubernetes.io/serviceaccount/token", caFile = "/var/run/secrets/kubernetes.io/serviceaccount/ca.crt" } = {}) {
  const ca = readFileSync(caFile);
  const agent = new https.Agent({ ca, keepAlive: true });
  return function request(method, path, body) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const req = https.request({ host, port, method, path, agent, timeout: 30000,
        headers: { authorization: `Bearer ${readFileSync(tokenFile, "utf8").trim()}`, accept: "application/json", ...(data ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
          resolve({ status: res.statusCode, body: json });
        });
      });
      req.on("timeout", () => req.destroy(err("unavailable", "Kubernetes API timeout")));
      req.on("error", reject);
      if (data) req.write(data);
      req.end();
    });
  };
}

export const podName = (id) => `wt-u-${id}`;
export const diskName = (id) => `wt-u-${id}-data`;

export function podSpec({ id, podToken, image, namespace, runtimeClass = "kata-vm-isolation" }) {
  return {
    apiVersion: "v1", kind: "Pod",
    metadata: { name: podName(id), namespace, labels: { app: "wt-user", "wt-user": id } },
    spec: {
      runtimeClassName: runtimeClass,
      automountServiceAccountToken: false,
      enableServiceLinks: false,
      restartPolicy: "Always",
      terminationGracePeriodSeconds: 5,
      securityContext: { runAsNonRoot: true, runAsUser: 10001, runAsGroup: 10001, fsGroup: 10001, seccompProfile: { type: "RuntimeDefault" } },
      containers: [{
        name: "wandtafel",
        image,
        imagePullPolicy: "IfNotPresent",
        ports: [{ containerPort: 8080, name: "http" }],
        env: [
          { name: "WT_MODE", value: "user" },
          { name: "WT_USER_ID", value: id },
          { name: "WT_POD_TOKEN", value: podToken },
          { name: "WT_DATA_DIR", value: "/data" },
          { name: "WT_RUNTIME_DIR", value: "/tmp/wt" },
          { name: "PORT", value: "8080" },
        ],
        resources: { requests: { cpu: "100m", memory: "384Mi", "ephemeral-storage": "256Mi" }, limits: { cpu: "1", memory: "1Gi", "ephemeral-storage": "2Gi" } },
        securityContext: { allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: { drop: ["ALL"] } },
        readinessProbe: { httpGet: { path: "/healthz", port: "http" }, periodSeconds: 2, failureThreshold: 3 },
        livenessProbe: { httpGet: { path: "/healthz", port: "http" }, periodSeconds: 30, failureThreshold: 4 },
        volumeMounts: [{ name: "data", mountPath: "/data" }, { name: "tmp", mountPath: "/tmp" }],
      }],
      volumes: [
        { name: "data", persistentVolumeClaim: { claimName: diskName(id) } },
        { name: "tmp", emptyDir: { sizeLimit: "1Gi" } },
      ],
    },
  };
}

export function diskSpec({ id, namespace, storageClass = "managed-csi", size = "4Gi" }) {
  return {
    apiVersion: "v1", kind: "PersistentVolumeClaim",
    metadata: { name: diskName(id), namespace, labels: { app: "wt-user", "wt-user": id } },
    spec: { accessModes: ["ReadWriteOnce"], storageClassName: storageClass, resources: { requests: { storage: size } } },
  };
}

// Kubernetes quantities: CPU in millicores ("250m", "1", "123456789n"), memory in bytes ("512Mi", "1Gi", "1000k").
export function cpuMilli(q) {
  const m = /^([\d.]+)([numk]?)$/.exec(String(q ?? "").trim());
  if (!m) return null;
  const v = Number(m[1]);
  return { n: v / 1e6, u: v / 1e3, m: v, k: v * 1e6, "": v * 1000 }[m[2]];
}
export function bytesOf(q) {
  const m = /^([\d.]+)(Ki|Mi|Gi|Ti|k|M|G|T)?$/.exec(String(q ?? "").trim());
  if (!m) return null;
  const f = { Ki: 1024, Mi: 1024 ** 2, Gi: 1024 ** 3, Ti: 1024 ** 4, k: 1e3, M: 1e6, G: 1e9, T: 1e12 }[m[2]] ?? 1;
  return Math.round(Number(m[1]) * f);
}

const phaseOf = (p) => {
  if (!p) return { phase: "absent" };
  if (p.metadata?.deletionTimestamp) return { phase: "stopping" };
  if (["Failed", "Succeeded"].includes(p.status?.phase)) return { phase: "failed" };
  const ready = (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
  return ready && p.status?.podIP ? { phase: "ready", ip: p.status.podIP } : { phase: "starting" };
};
const restartsOf = (p) => (p?.status?.containerStatuses ?? []).reduce((n, c) => n + (c.restartCount ?? 0), 0);

// state(id) -> { phase: "absent" | "starting" | "ready" | "stopping" | "failed", ip }
export function createProvisioner({ kube, namespace, image, runtimeClass, storageClass, idleMs = 30 * 60 * 1000, now = () => Date.now(), log = () => {} }) {
  const active = new Map(); // id -> last activity (ms)
  const starting = new Map(); // id -> promise
  let running = new Set(); // ids with a container at the last reap
  const base = `/api/v1/namespaces/${namespace}`;

  async function state(id) {
    const r = await kube("GET", `${base}/pods/${podName(id)}`);
    if (r.status === 404) return { phase: "absent" };
    if (r.status !== 200) throw err("unavailable", `Kubernetes answered HTTP ${r.status}`);
    return phaseOf(r.body);
  }

  // Container and disk of one user, for the portal: is the environment new, resting (disk only) or running?
  async function info(id) {
    const [p, d] = await Promise.all([kube("GET", `${base}/pods/${podName(id)}`), kube("GET", `${base}/persistentvolumeclaims/${diskName(id)}`)]);
    if (![200, 404].includes(p.status)) throw err("unavailable", `Kubernetes answered HTTP ${p.status}`);
    const pod = p.status === 200 ? p.body : null, disk = d.status === 200 ? d.body : null;
    return {
      ...phaseOf(pod),
      startedAt: pod?.status?.startTime ?? null,
      restarts: restartsOf(pod),
      disk: disk ? { capacity: bytesOf(disk.status?.capacity?.storage ?? disk.spec?.resources?.requests?.storage), createdAt: disk.metadata?.creationTimestamp ?? null } : null,
    };
  }

  // Everything the admin view shows about the cluster. Parts that fail (e.g. no metrics) come back as null.
  async function overview() {
    const get = async (p) => { try { const r = await kube("GET", p); return r.status === 200 ? r.body : null; } catch { return null; } };
    const [pods, pvcs, quota, nodes, nodeMetrics, podMetrics] = await Promise.all([
      get(`${base}/pods?labelSelector=app%3Dwt-user`),
      get(`${base}/persistentvolumeclaims?labelSelector=app%3Dwt-user`),
      get(`${base}/resourcequotas/user-containers`),
      get("/api/v1/nodes"),
      get("/apis/metrics.k8s.io/v1beta1/nodes"),
      get(`/apis/metrics.k8s.io/v1beta1/namespaces/${namespace}/pods`),
    ]);
    const usageOf = (items, name) => items?.find((x) => x.metadata?.name === name);
    const containers = (pods?.items ?? []).map((p) => {
      const m = usageOf(podMetrics?.items, p.metadata?.name)?.containers ?? [];
      return {
        id: p.metadata?.labels?.["wt-user"], ...phaseOf(p), startedAt: p.status?.startTime ?? null, restarts: restartsOf(p), node: p.spec?.nodeName ?? null,
        cpu: podMetrics ? m.reduce((n, c) => n + (cpuMilli(c.usage?.cpu) ?? 0), 0) : null,
        memory: podMetrics ? m.reduce((n, c) => n + (bytesOf(c.usage?.memory) ?? 0), 0) : null,
        cpuLimit: cpuMilli(p.spec?.containers?.[0]?.resources?.limits?.cpu), memoryLimit: bytesOf(p.spec?.containers?.[0]?.resources?.limits?.memory),
      };
    }).filter((c) => c.id);
    const disks = (pvcs?.items ?? []).map((d) => ({
      id: d.metadata?.labels?.["wt-user"], bound: d.status?.phase === "Bound", createdAt: d.metadata?.creationTimestamp ?? null,
      capacity: bytesOf(d.status?.capacity?.storage ?? d.spec?.resources?.requests?.storage),
    })).filter((d) => d.id);
    const nodeList = nodes ? (nodes.items ?? []).map((n) => {
      const m = usageOf(nodeMetrics?.items, n.metadata?.name)?.usage;
      return {
        name: n.metadata?.name, ready: (n.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"),
        version: n.status?.nodeInfo?.kubeletVersion ?? null, os: n.status?.nodeInfo?.osImage ?? null,
        cpu: { used: m ? cpuMilli(m.cpu) : null, allocatable: cpuMilli(n.status?.allocatable?.cpu) },
        memory: { used: m ? bytesOf(m.memory) : null, allocatable: bytesOf(n.status?.allocatable?.memory) },
      };
    }) : null;
    return {
      containers, disks, nodes: nodeList, metrics: !!(nodeMetrics && podMetrics),
      places: quota ? { used: Number(quota.status?.used?.pods ?? containers.length), max: Number(quota.status?.hard?.pods ?? quota.spec?.hard?.pods) } : null,
    };
  }

  async function create(id, podToken) {
    const d = await kube("POST", `${base}/persistentvolumeclaims`, diskSpec({ id, namespace, storageClass }));
    if (![201, 409].includes(d.status)) throw err("unavailable", `Creating the disk failed (HTTP ${d.status})`);
    const p = await kube("POST", `${base}/pods`, podSpec({ id, podToken, image, namespace, runtimeClass }));
    if (p.status === 403 && /exceeded quota/i.test(p.body?.message ?? "")) throw err("rate_limited", "All places on the platform are in use right now. Try again in a few minutes.");
    if (![201, 409].includes(p.status)) throw err("unavailable", `Creating the container failed (HTTP ${p.status}: ${p.body?.message ?? ""})`);
    log(`started container for ${id}`);
  }

  // Starts the user's container if needed; returns its state right away (callers poll or wait).
  async function ensure(id, podToken) {
    touch(id);
    let s = await state(id);
    if (s.phase === "failed") { await kube("DELETE", `${base}/pods/${podName(id)}?gracePeriodSeconds=0`); s = { phase: "stopping" }; }
    if (s.phase === "absent") {
      if (!starting.has(id)) starting.set(id, create(id, podToken).finally(() => starting.delete(id)));
      await starting.get(id);
      return { phase: "starting" };
    }
    return s;
  }

  async function waitReady(id, podToken, { timeoutMs = 120000, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
    const end = now() + timeoutMs;
    for (;;) {
      const s = await ensure(id, podToken);
      if (s.phase === "ready") return s;
      if (now() > end) throw err("unavailable", "The container did not start in time");
      await wait(1000);
    }
  }

  function touch(id) { active.set(id, now()); }

  async function stop(id) {
    active.delete(id);
    await starting.get(id)?.catch(() => {}); // a container being created right now goes too
    const r = await kube("DELETE", `${base}/pods/${podName(id)}?gracePeriodSeconds=5`);
    if (![200, 202, 404].includes(r.status)) throw err("unavailable", `Stopping failed (HTTP ${r.status})`);
  }

  async function remove(id) {
    await stop(id);
    const r = await kube("DELETE", `${base}/persistentvolumeclaims/${diskName(id)}`);
    if (![200, 202, 404].includes(r.status)) throw err("unavailable", `Deleting the disk failed (HTTP ${r.status})`);
  }

  // Stops containers without activity for idleMs. Containers found after a gateway restart count as active from now.
  async function reap() {
    const r = await kube("GET", `${base}/pods?labelSelector=app%3Dwt-user`);
    if (r.status !== 200) return [];
    const stopped = [], seen = new Set();
    for (const p of r.body.items ?? []) {
      const id = p.metadata?.labels?.["wt-user"];
      if (!id || p.metadata?.deletionTimestamp) continue;
      seen.add(id);
      if (!active.has(id)) { active.set(id, now()); continue; }
      if (now() - active.get(id) > idleMs) { await stop(id).catch(() => {}); stopped.push(id); seen.delete(id); log(`stopped idle container for ${id}`); }
    }
    running = seen;
    return stopped;
  }

  return { state, info, overview, ensure, waitReady, touch, stop, remove, reap, running: () => [...running] };
}

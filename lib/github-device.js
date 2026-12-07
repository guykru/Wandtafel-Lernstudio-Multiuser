// "Sign in with GitHub" through the OAuth device flow (needs a GitHub OAuth App client id with device flow enabled;
// no client secret is involved). The resulting gho_ token goes straight into the secret store.
export function createGithubDevice({ clientId, scope = "read:user", fetchImpl = (...a) => fetch(...a), now = () => Date.now() } = {}) {
  const flows = new Map();
  const post = async (url, form) => {
    const r = await fetchImpl(url, { method: "POST", headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form) });
    if (!r.ok) throw new Error(`GitHub answered HTTP ${r.status}`);
    return r.json();
  };
  return {
    enabled: !!clientId,
    async start(user, onToken) {
      flows.get(user)?.stop?.();
      const d = await post("https://github.com/login/device/code", { client_id: clientId, scope });
      if (!d.device_code) throw new Error(d.error_description ?? "GitHub did not start the sign-in");
      const flow = { state: "pending", userCode: d.user_code, verificationUri: d.verification_uri, expiresAt: now() + d.expires_in * 1000, error: null, stopped: false };
      flow.stop = () => { flow.stopped = true; };
      flows.set(user, flow);
      let interval = (d.interval ?? 5) * 1000;
      (async () => {
        while (!flow.stopped && now() < flow.expiresAt) {
          await new Promise((r) => setTimeout(r, interval));
          let t;
          try { t = await post("https://github.com/login/oauth/access_token", { client_id: clientId, device_code: d.device_code, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }); }
          catch { continue; }
          if (t.access_token) { await onToken(t.access_token); flow.state = "done"; return; }
          if (t.error === "slow_down") interval += 5000;
          else if (t.error !== "authorization_pending") { flow.state = "error"; flow.error = t.error_description ?? t.error ?? "failed"; return; }
        }
        if (flow.state === "pending") { flow.state = "error"; flow.error = "The code expired. Start again."; }
      })();
      return { state: flow.state, userCode: flow.userCode, verificationUri: flow.verificationUri };
    },
    status(user) {
      const f = flows.get(user);
      return f ? { state: f.state, userCode: f.userCode, verificationUri: f.verificationUri, error: f.error } : { state: "idle" };
    },
  };
}

// Portal page: connect a provider, choose models per level, open Wandtafel.
const $ = (s, r = document) => r.querySelector(s);
const NAMES = { anthropic: "Anthropic", github: "GitHub Copilot", foundry: "Microsoft Foundry" };
const TIERS = ["quick", "default", "complex"];
let state = null;

async function api(method, url, json) {
  const r = await fetch(url, { method, credentials: "same-origin", headers: { "x-wt": "1", ...(json ? { "content-type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined });
  let body = null; try { body = await r.json(); } catch { /* empty */ }
  if (r.status === 401) { location.reload(); throw new Error("Reloading …"); }
  if (!r.ok) throw new Error(body?.error?.message || messageOf(body?.error?.code) || `HTTP ${r.status}`);
  return body;
}
const messageOf = (code) => ({ not_granted: "The provider refused the key or token.", rate_limited: "The provider is busy. Try again in a minute.", failed: "The provider could not be reached." })[code];
const say = (el, text, kind = "") => { el.textContent = text; el.className = `msg ${kind}`; };

function pick(models, ...patterns) {
  for (const p of patterns) { const m = models.find((x) => p.test(x.id)); if (m) return m.id; }
  return "";
}
// Suggests a model per level from what the provider offers (newest first for Anthropic).
function suggest(provider, models) {
  if (!models?.length) return {};
  if (provider === "anthropic") return { quick: pick(models, /haiku/), default: pick(models, /sonnet/), complex: pick(models, /opus/, /sonnet/) };
  if (provider === "github") return { quick: pick(models, /haiku/, /mini/, /flash/), default: pick(models, /sonnet/, /^gpt-5(?!.*mini)/), complex: pick(models, /opus/, /sonnet/, /^gpt-5(?!.*mini)/) };
  return {};
}

function showTab(p) {
  for (const b of document.querySelectorAll(".tabs button")) b.setAttribute("aria-selected", String(b.dataset.p === p));
  for (const f of document.querySelectorAll(".pane")) f.classList.toggle("on", f.dataset.p === p);
}

function render(s) {
  state = s;
  $("#who").textContent = s.user;
  const list = $("#connected"); list.replaceChildren();
  for (const [p, on] of Object.entries(s.connected)) {
    if (!on) continue;
    const li = document.createElement("li");
    const name = document.createElement("span"); name.textContent = NAMES[p] + (s.provider === p ? " — in use" : " — saved"); if (s.provider === p) name.className = "cur";
    const off = document.createElement("button"); off.type = "button"; off.textContent = "Disconnect";
    off.onclick = async () => { try { render(await api("POST", "/api/portal/disconnect", { provider: p })); say($("#connect-msg"), `${NAMES[p]} disconnected.`, "ok"); } catch (e) { say($("#connect-msg"), e.message, "bad"); } };
    li.append(name, off);
    if (s.provider !== p) {
      const use = document.createElement("button"); use.type = "button"; use.textContent = "Use this";
      use.onclick = () => connect(p, {});
      li.append(use);
    }
    list.append(li);
  }
  if (s.provider) showTab(s.provider);
  if (s.foundry) { const f = $(".pane[data-p=foundry]"); f.endpoint.value = s.foundry.endpoint ?? ""; f.flavor.value = s.foundry.flavor ?? "openai"; f.images.checked = s.foundry.images !== false; }
  const dl = $("#model-list"); dl.replaceChildren();
  for (const m of s.available ?? []) { const o = document.createElement("option"); o.value = m.id; o.label = m.name + (m.vision ? " · images" : ""); dl.append(o); }
  const f = $("#models"), sug = suggest(s.provider, s.available);
  for (const t of TIERS) f[t].value = s.models?.[t] || sug[t] || "";
  for (const el of f.elements) el.disabled = !s.provider;
  const vf = $("#voices"), sp = s.speech ?? {};
  for (const lang of ["de", "en"]) {
    const sel = vf[lang];
    if (!sel.options.length) for (const v of sp.options?.[lang] ?? []) sel.append(new Option(v.name, v.id));
    if (sp.voices?.[lang]) sel.value = sp.voices[lang];
  }
  for (const el of vf.elements) el.disabled = !sp.enabled;
  if (!sp.enabled) $("#voice-hint").textContent = "Natural voices are not set up on this platform yet; Wandtafel uses the browser's voice.";
  $("#open").disabled = !(s.provider && s.models?.default);
  say($("#open-msg"), s.provider ? (s.models?.default ? `Uses ${NAMES[s.provider]}.` : "Save the models first.") : "Connect a provider first.");
}

async function connect(provider, extra) {
  const msg = $("#connect-msg");
  say(msg, `Checking ${NAMES[provider]} …`);
  try {
    const s = await api("POST", "/api/portal/connect", { provider, ...extra });
    render(s);
    say(msg, `${NAMES[provider]} connected${s.available?.length ? ` · ${s.available.length} models available` : ""}.`, "ok");
  } catch (e) { say(msg, e.message, "bad"); }
}

document.addEventListener("DOMContentLoaded", async () => {
  for (const b of document.querySelectorAll(".tabs button")) b.onclick = () => showTab(b.dataset.p);
  showTab("anthropic");
  for (const f of document.querySelectorAll(".pane")) {
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const p = f.dataset.p, secret = f.secret?.value ?? "";
      const extra = { secret };
      if (p === "foundry") extra.foundry = { endpoint: f.endpoint.value, flavor: f.flavor.value, images: f.images.checked };
      if (f.secret) f.secret.value = "";
      connect(p, extra);
    };
  }
  $("#gh-device").onclick = async () => {
    const st = $("#gh-device-state");
    try {
      const d = await api("POST", "/api/portal/github/device");
      st.replaceChildren("Enter ", Object.assign(document.createElement("code"), { textContent: d.userCode }), " at ", Object.assign(document.createElement("a"), { href: d.verificationUri, target: "_blank", rel: "noopener", textContent: d.verificationUri }));
      const poll = setInterval(async () => {
        const s = await api("GET", "/api/portal/github/device").catch(() => null);
        if (s?.state === "done") { clearInterval(poll); st.textContent = "Signed in."; connect("github", {}); }
        else if (s?.state === "error") { clearInterval(poll); st.textContent = s.error; }
      }, 3000);
    } catch (e) { st.textContent = e.message; }
  };
  $("#voices").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    try { render(await api("PUT", "/api/portal/voices", { de: f.de.value, en: f.en.value })); say($("#voices-msg"), "Saved.", "ok"); }
    catch (e) { say($("#voices-msg"), e.message, "bad"); }
  };
  let sampleAudio = null;
  for (const b of document.querySelectorAll("[data-sample]")) {
    b.onclick = async () => {
      const lang = b.dataset.sample, msg = $("#voices-msg");
      say(msg, "Loading the sample …");
      try {
        const r = await fetch("/api/portal/voice-sample", { method: "POST", credentials: "same-origin", headers: { "x-wt": "1", "content-type": "application/json" }, body: JSON.stringify({ language: lang, voice: $("#voices")[lang].value }) });
        if (!r.ok) { let e = {}; try { e = (await r.json()).error ?? {}; } catch { /* none */ } throw new Error(e.message || `HTTP ${r.status}`); }
        sampleAudio?.pause();
        sampleAudio = new Audio(URL.createObjectURL(await r.blob()));
        await sampleAudio.play();
        say(msg, "");
      } catch (e) { say(msg, e.message, "bad"); }
    };
  }
  $("#models").onsubmit = async (ev) => {
    ev.preventDefault();
    const f = ev.target, models = Object.fromEntries(TIERS.map((t) => [t, f[t].value.trim()]));
    try { render(await api("PUT", "/api/portal/profile", { models })); say($("#models-msg"), "Saved.", "ok"); }
    catch (e) { say($("#models-msg"), e.message, "bad"); }
  };
  $("#open").onclick = async () => {
    try { const { url } = await api("POST", "/api/portal/launch"); location.href = url; }
    catch (e) { say($("#open-msg"), e.message, "bad"); }
  };
  $("#delete").onclick = async () => {
    if (!confirm("Delete all your Wandtafel data, keys and settings on this platform?")) return;
    try { render(await api("DELETE", "/api/portal/account")); say($("#connect-msg"), "Your data was deleted.", "ok"); }
    catch (e) { say($("#connect-msg"), e.message, "bad"); }
  };
  try { render(await api("GET", "/api/portal/state")); } catch (e) { say($("#connect-msg"), e.message, "bad"); }
  if (new URLSearchParams(location.search).has("expired")) say($("#open-msg"), "That link has expired. Open Wandtafel again.", "bad");
});

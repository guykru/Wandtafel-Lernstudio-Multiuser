// Wandtafel platform. WT_MODE selects the role of this process:
//   local    (default) everything on this PC: portal, app and runtime API (see README)
//   gateway  on AKS: Entra sign-in, portal, per-user containers, proxy
//   user     on AKS: one user's container
const MODES = { local: "./modes/local.js", gateway: "./modes/gateway.js", user: "./modes/user.js" };
const mode = process.env.WT_MODE ?? "local";
if (!MODES[mode]) { console.error(`Unknown WT_MODE "${mode}" (use ${Object.keys(MODES).join(", ")})`); process.exit(2); }
await import(MODES[mode]);

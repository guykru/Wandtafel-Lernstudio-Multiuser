// «Aufräumen nach Nutzung» (Ideen-Paket 3, Idee 12): Das Menü «Mehr» zählt nur auf diesem Gerät, wie oft eine Kachel benutzt wird.
// Oft Benutztes steht vorne; was nach 30 Tagen nie benutzt wurde, rutscht unter «Seltener benutzt». Nichts verschwindet ganz.
const KEY = "wandtafel.menuUse", DAYS = 30, DAY = 86400000;

const storage = (win) => { try { return win?.localStorage ?? null; } catch { return null; } };
export function readUse(win, now = new Date()) {
  let v = null;
  try { v = JSON.parse(storage(win)?.getItem(KEY) ?? "null"); } catch { /* kaputt: neu beginnen */ }
  const since = Number.isFinite(Date.parse(v?.since)) ? v.since : now.toISOString();
  const n = v && typeof v.n === "object" && v.n ? Object.fromEntries(Object.entries(v.n).filter(([k, c]) => /^[a-z0-9-]{1,40}$/.test(k) && Number.isInteger(c) && c > 0)) : {};
  const seen = v && typeof v.seen === "object" && v.seen ? Object.fromEntries(Object.entries(v.seen).filter(([k, d]) => /^[a-z0-9-]{1,40}$/.test(k) && Number.isFinite(Date.parse(d)))) : {};
  return { since, n, seen };
}
const writeUse = (win, use) => { try { storage(win)?.setItem(KEY, JSON.stringify(use)); } catch { /* nur Komfort */ } };
export const countUse = (win, act, now = new Date()) => { const u = readUse(win, now); u.n[act] = (u.n[act] ?? 0) + 1; writeUse(win, u); };
export const resetUse = (win, now = new Date()) => writeUse(win, { since: now.toISOString(), n: {}, seen: {} });
// Merkt, seit wann es eine Kachel gibt: eine neue Kachel ist erst nach 30 Tagen «selten» (nicht gleich, weil die Zählung schon lange läuft)
export function noteSeen(win, acts, now = new Date()) { const u = readUse(win, now); let changed = !storage(win)?.getItem(KEY); for (const a of acts) if (!u.seen[a]) { u.seen[a] = now.toISOString(); changed = true; } if (changed) writeUse(win, u); return u; }

// Reihenfolge der Kacheln: oft benutzt zuerst (bei Gleichstand wie bisher); rare: nie benutzt, seit die Zählung und die Kachel 30 Tage da sind.
export function arrange(acts, use, now = new Date()) {
  const t = now.getTime(), since = (a) => Math.max(Date.parse(use.since), Date.parse(use.seen?.[a] ?? now.toISOString()));
  const order = acts.map((a, i) => ({ a, i, c: use.n[a] ?? 0 })).sort((x, y) => y.c - x.c || x.i - y.i).map((x) => x.a);
  return { order, rare: order.filter((a) => !use.n[a] && t - since(a) >= DAYS * DAY) };
}

// menu: <details id="lesson-more">. Ordnet die Kacheln (.menu-tiles) und zählt jede Benutzung.
export function tidyMenu(ctx, menu) {
  const { h, win, state, now = () => new Date() } = ctx;
  const tiles = menu?.querySelector(".menu-tiles");
  if (!tiles) return;
  menu.addEventListener("click", (ev) => { const t = ev.target?.closest?.(".menu-tiles > [data-act]"); if (t) countUse(win, t.getAttribute("data-act"), now()); }); // auch unter «Seltener benutzt»
  if (state.settings.menuTidy === false) return;
  const kids = [...tiles.children].filter((k) => k.getAttribute("data-act"));
  const byAct = new Map(kids.map((k) => [k.getAttribute("data-act"), k]));
  const { order, rare } = arrange([...byAct.keys()], noteSeen(win, [...byAct.keys()], now()), now());
  for (const a of order) if (!rare.includes(a)) tiles.appendChild(byAct.get(a));
  if (!rare.length) return;
  const inner = h("div", { class: "menu-tiles rare-tiles" }, ...rare.map((a) => byAct.get(a)));
  const summary = h("summary", { "data-act": "menu-rare" });
  const box = h("details", { class: "menu-rare" }, summary, inner);
  // Zahl der sichtbaren: Kacheln wie «Ablauf abspielen» erscheinen nur bei passenden Schritten
  const label = () => { const n = [...inner.children].filter((k) => !k.hidden).length; summary.textContent = `Seltener benutzt (${n}) anzeigen`; box.hidden = n === 0; };
  label(); menu.addEventListener("toggle", label);
  tiles.after(box);
}

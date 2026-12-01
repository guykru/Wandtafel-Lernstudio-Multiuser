// Erkennt, welche Elemente einer Tafel ein Text beim Namen nennt (Nachprüfung 1.12.2026: strenger als die Wortsuche des Erzählmodus).
// Es zählen die ganze Beschriftung und Teile von ihr, die nur ein Element hat («VDA», nicht «Citrix» bei zwei Citrix-Kästen),
// deutsche Beugungen («Benutzers», «Hosts») aber keine längeren Wörter («Hosting», «Portal»). Synonyme nur auf Wunsch und nur eindeutig.
import { wordsOf, plain } from "./word-sync.js";

const SUFFIX = ["", "s", "n", "e", "en", "es", "er", "ern", "ns"];
const fits = (w, p) => !!w && (w === p || (p.length >= 3 && w.startsWith(p) && SUFFIX.includes(w.slice(p.length))));
const words = (s) => String(s ?? "").toLowerCase().split(/[\s/]+/u).map(plain).filter(Boolean);
// Gängige andere Namen (klein). Schlüssel: Beschriftung oder ein Teil davon.
export const SYN = {
  benutzer: ["user", "anwender", "nutzer", "mitarbeiter", "mitarbeitende"], user: ["benutzer", "anwender", "nutzer"],
  "session host": ["host", "sessionhost", "server"], host: ["server"], gateway: ["gw"],
  "domain controller": ["dc", "domänencontroller", "domaincontroller"], dateiserver: ["fileserver", "fileshare", "freigabe", "share"],
  freigabe: ["share", "fileshare"], fileshare: ["freigabe", "share"], profil: ["profile", "vhdx"], "profil-container": ["profil", "profile", "vhdx", "container"],
  client: ["gerät", "pc", "laptop", "rechner"], "cloud cache": ["cache"], datenbank: ["database", "db"], firewall: ["fw"],
};
const named = (e) => (e?.type === "box" || e?.type === "icon") && String(e.label ?? "").trim() !== "";
// Namen je Element als Wortfolgen; Teile und Synonyme, die mehr als ein Element hätte, fallen weg (die ganze Beschriftung bleibt immer).
export function aliasMap(elements, { synonyms = false, sub = false } = {}) {
  const list = (elements ?? []).filter(named).map((e) => {
    const full = words(e.label), low = full.join(" ");
    const parts = [...new Set(full.flatMap((w) => [w, ...w.split("-")]).filter((w) => w.length >= 3 && w !== low))];
    const syn = synonyms ? [...new Set([...(SYN[low] ?? []), ...parts.flatMap((p) => SYN[p] ?? [])])] : [];
    return { id: e.id, full, extra: [...parts, ...syn, ...(sub && e.sub ? [words(e.sub).join(" ")] : [])].map(words).filter((x) => x.length) };
  });
  const count = new Map();
  for (const x of list) for (const a of new Set([x.full.join(" "), ...x.extra.map((y) => y.join(" "))])) count.set(a, (count.get(a) ?? 0) + 1);
  return list.map((x) => ({ id: x.id, aliases: [x.full, ...x.extra.filter((y) => count.get(y.join(" ")) === 1)] }));
}
// Für jedes genannte Element die Wortstellen im Text (Index in wordsOf). opts: { synonyms, sub }
export function matchesIn(text, elements, opts) {
  const said = wordsOf(text).map((w) => plain(w.text)), out = new Map();
  for (const { id, aliases } of aliasMap(elements, opts)) {
    const at = [];
    for (const a of aliases) for (let i = 0; i + a.length <= said.length; i++) if (a.every((p, k) => fits(said[i + k], p))) for (let k = 0; k < a.length; k++) at.push(i + k);
    if (at.length) out.set(id, [...new Set(at)]);
  }
  return out;
}
export const namesIn = (text, elements, opts) => new Set(matchesIn(text, elements, opts).keys());

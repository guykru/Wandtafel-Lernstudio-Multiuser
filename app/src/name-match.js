// Erkennt, welche Elemente einer Tafel ein Text beim Namen nennt (Nachprüfung 1.12.2026: strenger als die Wortsuche des Erzählmodus).
// Es zählen die ganze Beschriftung und Teile von ihr, die nur ein Element hat («VDA», nicht «Citrix» bei zwei Citrix-Kästen),
// deutsche Beugungen («Benutzers», «Hosts») aber keine längeren Wörter («Hosting», «Portal»). Synonyme nur auf Wunsch und nur eindeutig.
import { wordsOf, plain } from "./word-sync.js";

const SUFFIX = ["", "s", "n", "e", "en", "es", "er", "ern", "ns"];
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
// Elfte Prüfung (B-1): Beschriftungen und Sätze aus demselben Wortmuster kosteten früher Wortstellen × Länge der Beschriftung
// (Minuten bei einer präparierten Lektion). Jetzt: je Satz ein Verzeichnis «Namenswort → Wortstellen als Bits»; eine Wortfolge
// ist ein verschobenes UND darüber. Ergebnis wie vorher, Aufwand je Name nur noch seine Länge.
function indexOf(text) {
  const idx = new Map();
  wordsOf(text).forEach((x, i) => {
    const w = plain(x.text), bit = 1n << BigInt(i);
    if (!w) return;
    for (const s of SUFFIX) { // die Regel der Beugungen: das Wort selbst oder Namenswort (ab 3 Zeichen) plus Endung
      if (!w.endsWith(s) || (s && w.length - s.length < 3)) continue;
      const p = s ? w.slice(0, -s.length) : w;
      idx.set(p, (idx.get(p) ?? 0n) | bit);
    }
  });
  return idx;
}
// Bits der Wortstellen, an denen die Wortfolge a beginnt
function startsOf(idx, a) {
  let m = idx.get(a[0]) ?? 0n;
  for (let k = 1; k < a.length && m; k++) m &= (idx.get(a[k]) ?? 0n) >> BigInt(k);
  return m;
}
// Für jedes genannte Element die Wortstellen im Text (Index in wordsOf). opts: { synonyms, sub }
export function matchesIn(text, elements, opts) {
  const idx = indexOf(text), out = new Map();
  for (const { id, aliases } of aliasMap(elements, opts)) {
    const at = [];
    for (const a of aliases) {
      const bits = startsOf(idx, a).toString(2);
      for (let i = 0, j = bits.length - 1; j >= 0; i++, j--) if (bits[j] === "1") for (let k = 0; k < a.length; k++) at.push(i + k);
    }
    if (at.length) out.set(id, [...new Set(at)]);
  }
  return out;
}
// Nur «kommt vor»: ohne die Wortstellen. names: fertige aliasMap (für viele Sätze derselben Tafel nur einmal gebaut).
export function namesIn(text, elements, opts, names = aliasMap(elements, opts)) {
  const idx = indexOf(text), out = new Set();
  for (const { id, aliases } of names) if (aliases.some((a) => startsOf(idx, a))) out.add(id);
  return out;
}

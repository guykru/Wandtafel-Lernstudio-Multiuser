// Nochmals prüfen, aber nur, was fehlt (Entscheid Guy, 26.12.2026): Konnte ein Lauf nicht alle Quellen einer Aussage lesen, merkt sich der Eintrag
// das Teilergebnis («before», nur für die App). Der nächste Lauf bekommt nur die ungelesenen Adressen, die App legt beide Teile zusammen.
const arr = (x) => (Array.isArray(x) ? x : []);
const keyOf = (x) => `${x.step}:${x.k}`;
export const MIN_QUOTE = 12; // kürzere Stellen tragen nichts
const MAX_AGE = 30; // Tage: ältere Teilergebnisse zählen nicht mehr, dann wird wieder alles gelesen
const age = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000;
const byUrl = (...lists) => [...new Map(lists.flat().map((x) => [x.url, x])).values()]; // die spätere Fassung einer Adresse gilt

// Teilergebnis zu den Aussagen, die offen bleiben. items: crossItems der neuen Fassung; results: Schlüssel → bereinigtes Ergebnis
export const partial = (items, results, at) => items.flatMap((it) => { const r = results.get(keyOf(it)); if (!r) return [];
  const { extra, ...rest } = r; return [{ ...rest, cites: [...r.cites, ...arr(extra)], text: it.text, at: r.at ?? at }]; });
// Welche Adressen einer Aussage fehlen noch? null = kein brauchbares Teilergebnis, alles prüfen
function missing(it, b, today) {
  if (!b || b.text !== it.text || !(age(b.at, today) <= MAX_AGE)) return null;
  const got = new Map(arr(b.cites).map((x) => [x?.url, x])), open = it.cites.filter((x) => !got.has(x.url) || got.get(x.url).unread === true);
  const list = open.length || b.verdict !== "unreachable" ? open : it.cites.filter((x) => !got.get(x.url).quote);
  return list.length ? list : null;
}
const find = (before, it) => arr(before).find((b) => b && typeof b === "object" && keyOf(b) === keyOf(it));
// Aussagen für den nächsten Lauf. all: Mindestens eine wird ganz geprüft, dann braucht der Lauf auch die übrigen Quellen der Lektion
export function narrow(items, before, today) {
  let all = !items.length;
  const out = items.map((it) => { const cites = missing(it, find(before, it), today); if (!cites) all = true; return cites ? { ...it, cites } : it; });
  return { items: out, all, kept: arr(before).filter((b) => items.some((it) => find([b], it) && missing(it, b, today))) };
}
// Als Beleg zählt nur, was unter «confirmed» geschrieben wurde (Prüfung vom 26.12.2026, D-1): Die Stelle zu «weak» zeigt bloss, was die Seite statt
// dessen sagt. Ohne diese Trennung machte das «confirmed» des einen Laufs aus ihr einen zweiten Beleg.
const holds = (r) => r.verdict === "confirmed" && [...arr(r.cites), ...arr(r.extra)].some((x) => x.unread !== true && x.quote?.length >= MIN_QUOTE);
const onlyProof = (r) => { if (r.verdict === "confirmed") return r;
  const { extra: _, ...rest } = r; return { ...rest, cites: arr(r.cites).map((x) => ({ ...x, quote: "" })) }; };
// Beide Teile zusammenlegen. full: Aussagen mit allen Adressen; prev, next: Schlüssel → bereinigtes Ergebnis
export function merge(prev, next) {
  const out = new Map([...next].map(([key, n]) => [key, onlyProof(n)]));
  for (const [key, part] of prev) { const b = onlyProof(part), n = out.get(key); if (!n) { out.set(key, b); continue; }
    const extra = byUrl(arr(b.extra), arr(n.extra)), differs = byUrl(arr(b.differs), arr(n.differs));
    out.set(key, { ...n, cites: byUrl(b.cites, n.cites), at: b.at,
      // Trug eine Quelle die Aussage schon (mit eigener Stelle), bleibt es dabei; sonst entscheidet, was der zweite Lauf an den fehlenden Quellen fand
      verdict: holds(b) ? "confirmed" : n.verdict,
      tentative: b.tentative || n.tentative, contradicted: b.contradicted || n.contradicted,
      ...(extra.length ? { extra } : {}), ...(differs.length ? { differs } : {}) }); }
  return out;
}

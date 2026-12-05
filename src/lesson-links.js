import { coverage, proves, isProof } from "./schema.js";
// Links aus der Recherche: der Hostname steht immer sichtbar neben dem Titel (der Titel allein kann täuschen).
export function hostOf(url) {
  try { return new URL(String(url ?? "")).hostname; } catch { return ""; }
}

const OLD = "älter als 12 Monate"; // nur bei Cloud-Themen (4.12.2026: Text statt «evtl. veraltet», damit klar ist, was gemeint ist)
// Was eine Quelle belegt ("supports", 4.12.2026): Schritte, dann «Aktuelle Probleme», Voraussetzungen, häufige Fehler.
const PART = { issues: "Probleme", requirements: "Voraussetzungen", pitfalls: "Häufige Fehler" };
const KIND = { vendor: "Hersteller", science: "Wissenschaft", expert: "Fachblog", press: "Redaktion" };
const fmtDate = (d) => { const [y, m, t] = String(d).split("-"); return t ? `${t}.${m}.${y}` : m ? `${m}/${y}` : y; }; // wie «Stand 30.11.2026», mit führenden Nullen
// Wie alt eine Quelle heute ist; nur bei Cloud-Themen gilt mehr als 12 Monate als evtl. veraltet. Eine Quelle nur mit Jahr gilt als Januar (vorsichtig).
function stale(date, { cloud, today = new Date().toISOString().slice(0, 10) } = {}) {
  if (!cloud || !date) return false;
  // auf den Tag genau (Prüfung 5.12.2026): ohne Tag gilt der Monatsanfang, ohne Monat der 1. Januar
  const [y, m = 1, d = 1] = date.split("-").map(Number), pad = (n) => String(n).padStart(2, "0");
  return Number.isFinite(y) && today > `${y + 1}-${pad(m)}-${pad(d)}`;
}
// Zusatz zu einer Quelle als Teile (je ein eigenes Element, damit die englische Oberfläche jeden Teil übersetzt).
export function sourceParts(s, opts) {
  return [s.blocked ? "kein Beleg" : KIND[s.kind], s.date ? fmtDate(s.date) : "", stale(s.date, opts) ? OLD : ""].filter(Boolean);
}
export function sourceMeta(s, opts) { return sourceParts(s, opts).join(" · "); }

// Quellen der Lektion: zugeklappt nur die Anzahl;
// Mit "supports" (opts.steps: die Schritte der Lektion, opts.label(i): Schrittnummer wie in der Schrittliste) steht oben «N von M Schritten belegt»
// mit einem Balken ohne Bewegung und unter jeder Quelle, was sie belegt. Ohne "supports" (ältere Lektionen) bleibt die Liste wie bisher. die Liste erscheint erst beim Aufklappen. Nur https-Adressen werden zu Links.
// Neben dem Titel: Hostname, Art der Quelle und Datum; bei Cloud-Themen ist eine Quelle älter als 12 Monate markiert.
export function sourcesPart(h, sources, opts = {}) {
  const n = sources.length;
  if (!n) return null;
  const meta = (s) => { const parts = sourceParts(s, opts); if (!parts.length) return null;
    const box = h("span", { class: "src-meta" });
    parts.forEach((p) => { box.appendChild(h("span", { text: " · " })); box.appendChild(h("span", { class: p === OLD || p === "kein Beleg" ? "src-old" : null, text: p })); });
    return box; };
  const item = (s) => {
    if (!String(s.url ?? "").startsWith("https://")) return h("span", { translate: "no", text: s.title });
    const host = hostOf(s.url);
    return h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", translate: "no" },
      h("span", { text: s.title || s.url }), host ? h("span", { class: "host", text: ` (${host})` }) : null);
  };
  const cov = opts.steps ? coverage({ sources, steps: opts.steps, sourceType: opts.sourceType }) : null, label = opts.label ?? ((i) => String(i + 1));
  const supports = (s) => { if (!cov || !Array.isArray(s.supports) || !s.supports.length || !isProof(s) || s.blocked) return null; // gesperrte Quelle: kein Beleg (Prüfer, Befund 6)
    const nums = (proves(s, { sourceType: opts.sourceType }) ? s.supports : []).filter(Number.isInteger) /* Quellen einer Prüfung belegen bei einer Recherche keine Schritte */.filter((x) => x <= opts.steps.length).map((x) => label(x - 1)), words = s.supports.filter((x) => PART[x]).map((x) => PART[x]);
    const box = h("span", { class: "src-supports" });
    if (nums.length) box.appendChild(h("span", { text: `belegt Schritt ${nums.join(", ")}` }));
    words.forEach((w, k) => { if (nums.length || k) box.appendChild(h("span", { text: " · " })); box.appendChild(h("span", { text: k || nums.length ? w : `belegt ${w}` })); });
    return box; };
  const head = cov && cov.m ? h("p", { class: "src-cover" }, h("span", { class: "src-cover-text", text: `${cov.n} von ${cov.m} Schritten belegt` }),
    h("span", { class: "src-bar", "aria-hidden": "true" }, h("i", { style: `width: ${Math.round((cov.n / cov.m) * 100)}%` }))) : null;
  return h("details", { id: "sources", class: "sources" }, h("summary", { text: n === 1 ? "1 Quelle" : `${n} Quellen` }),
    head, h("ul", {}, ...sources.map((s) => h("li", {}, item(s), meta(s), supports(s)))));
}

// Links aus der Recherche: der Hostname steht immer sichtbar neben dem Titel (der Titel allein kann täuschen).
export function hostOf(url) {
  try { return new URL(String(url ?? "")).hostname; } catch { return ""; }
}

const KIND = { vendor: "Hersteller", science: "Wissenschaft", expert: "Fachblog", press: "Redaktion" };
const fmtDate = (d) => { const [y, m, t] = String(d).split("-"); return t ? `${t}.${m}.${y}` : m ? `${m}/${y}` : y; }; // wie «Stand 30.11.2026», mit führenden Nullen
// Wie alt eine Quelle heute ist; nur bei Cloud-Themen gilt mehr als 12 Monate als evtl. veraltet. Eine Quelle nur mit Jahr gilt als Januar (vorsichtig).
function stale(date, { cloud, today = new Date().toISOString().slice(0, 10) } = {}) {
  if (!cloud || !date) return false;
  const [y, m = 1] = date.split("-").map(Number); const [ay, am] = today.split("-").map(Number);
  return (ay - y) * 12 + (am - m) > 12;
}
// Zusatz zu einer Quelle als Teile (je ein eigenes Element, damit die englische Oberfläche jeden Teil übersetzt).
export function sourceParts(s, opts) {
  return [s.blocked ? "kein Beleg" : KIND[s.kind], s.date ? fmtDate(s.date) : "", stale(s.date, opts) ? "evtl. veraltet" : ""].filter(Boolean);
}
export function sourceMeta(s, opts) { return sourceParts(s, opts).join(" · "); }

// Quellen der Lektion: zugeklappt nur die Anzahl; die Liste erscheint erst beim Aufklappen. Nur https-Adressen werden zu Links.
// Neben dem Titel: Hostname, Art der Quelle und Datum; bei Cloud-Themen ist eine Quelle älter als 12 Monate markiert.
export function sourcesPart(h, sources, opts = {}) {
  const n = sources.length;
  if (!n) return null;
  const meta = (s) => { const parts = sourceParts(s, opts); if (!parts.length) return null;
    const box = h("span", { class: "src-meta" });
    parts.forEach((p) => { box.appendChild(h("span", { text: " · " })); box.appendChild(h("span", { class: p === "evtl. veraltet" || p === "kein Beleg" ? "src-old" : null, text: p })); });
    return box; };
  const item = (s) => {
    if (!String(s.url ?? "").startsWith("https://")) return h("span", { translate: "no", text: s.title });
    const host = hostOf(s.url);
    return h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", translate: "no" },
      h("span", { text: s.title || s.url }), host ? h("span", { class: "host", text: ` (${host})` }) : null);
  };
  return h("details", { id: "sources", class: "sources" }, h("summary", { text: n === 1 ? "1 Quelle" : `${n} Quellen` }),
    h("ul", {}, ...sources.map((s) => h("li", {}, item(s), meta(s)))));
}

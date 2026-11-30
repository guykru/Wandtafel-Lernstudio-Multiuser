// Links aus der Recherche: der Hostname steht immer sichtbar neben dem Titel (der Titel allein kann täuschen).
export function hostOf(url) {
  try { return new URL(String(url ?? "")).hostname; } catch { return ""; }
}

// Quellen der Lektion: zugeklappt nur die Anzahl; die Liste erscheint erst beim Aufklappen. Nur https-Adressen werden zu Links.
export function sourcesPart(h, sources) {
  const n = sources.length;
  if (!n) return null;
  const item = (s) => {
    if (!String(s.url ?? "").startsWith("https://")) return h("span", { translate: "no", text: s.title });
    const host = hostOf(s.url);
    return h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", translate: "no" },
      h("span", { text: s.title || s.url }), host ? h("span", { class: "host", text: ` (${host})` }) : null);
  };
  return h("details", { id: "sources", class: "sources" }, h("summary", { text: n === 1 ? "1 Quelle" : `${n} Quellen` }),
    h("ul", {}, ...sources.map((s) => h("li", {}, item(s)))));
}

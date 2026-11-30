import { mergeCards } from "./extras.js";

// Suche im Inhalt aller Lektionen: Schritte, Befehle, Begriffe, Karteikarten, «In der Praxis», eigene Notizen und Karten.
const textOf = (v) => (typeof v === "string" ? v : typeof v?.text === "string" ? v.text : "");
const arr = (v) => (Array.isArray(v) ? v : []);
const MAX_LESSONS = 8, MAX_HITS = 3, SNIPPET = 120;

// Kurzer Ausschnitt um die Fundstelle
function snippet(text, at, len) {
  if (text.length <= SNIPPET) return text;
  const from = Math.max(0, Math.min(at - 40, text.length - SNIPPET));
  const cut = text.slice(from, from + SNIPPET - 2).trim().replace(from > 0 ? /^[\s.,;:!?)\]]+/ : /^$/, ""); // kein «…. Die»
  return `${from > 0 ? "…" : ""}${cut}${from + SNIPPET - 2 < text.length ? "…" : ""}`.slice(0, SNIPPET + Math.max(0, len - SNIPPET));
}

// Liefert pro Lektion mit Treffer: { id, title, hits: [{ where, step, text }], more }. step: Schritt, zu dem der Treffer führt (oder null).
export function searchContent(lessons, extras, query) {
  const q = String(query ?? "").trim().toLowerCase();
  if (q.length < 2) return [];
  const out = [];
  for (const l of arr(lessons)) {
    if (!l || typeof l !== "object") continue;
    const hits = [];
    const look = (where, step, text) => { const t = textOf(text); const at = t.toLowerCase().indexOf(q); if (at >= 0) hits.push({ where, step, text: snippet(t, at, q.length) }); };
    arr(l.steps).forEach((st, i) => {
      look(`Schritt ${i + 1}`, i, [st?.title, ...arr(st?.lines).map((x) => textOf(x))].filter(Boolean).join(" "));
      for (const c of arr(st?.commands)) look("Befehl", i, `${c?.code ?? ""} – ${c?.note ?? ""}`);
    });
    for (const t of arr(l.terms)) look("Begriff", null, `${t?.term ?? ""}: ${t?.hint ?? ""}`);
    const x = extras?.[l.id];
    for (const c of mergeCards(l.cards, x)) look("Karteikarte", null, `${textOf(c?.front)} – ${textOf(c?.back)}`);
    for (const r of arr(l.practice?.requirements)) look("In der Praxis", null, r);
    for (const p of arr(l.practice?.pitfalls)) look("In der Praxis", null, `${p?.symptom ?? ""} – ${p?.cause ?? ""} – ${p?.fix ?? ""}`);
    for (const g of arr(l.practice?.guide)) look("In der Praxis", null, `${g?.title ?? ""} – ${g?.action ?? ""}`);
    for (const n of arr(x?.notes)) look("Notiz", Number.isInteger(n?.step) && n.step < arr(l.steps).length ? n.step : null, `${n?.question ?? ""} – ${n?.answer ?? ""}`);
    if (hits.length) out.push({ id: l.id, title: String(l.title ?? ""), hits: hits.slice(0, MAX_HITS), more: Math.max(0, hits.length - MAX_HITS) });
    if (out.length >= MAX_LESSONS) break;
  }
  return out;
}

// Trefferliste als Elemente. open(id, step) öffnet die Lektion beim Schritt.
export function renderSearch(doc, results, open) {
  const mk = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const box = mk("div", "search-results");
  if (!results.length) return box;
  box.appendChild(mk("p", "meta", "Im Inhalt gefunden"));
  for (const r of results) {
    const item = mk("div", "search-item");
    const title = mk("button", "chip", r.title); title.type = "button"; title.setAttribute("translate", "no"); title.setAttribute("data-id", r.id);
    title.addEventListener("click", () => open(r.id, r.hits.find((h) => h.step !== null)?.step ?? null));
    item.appendChild(title);
    for (const h of r.hits) {
      const row = mk("button", "search-hit"); row.type = "button"; row.setAttribute("data-id", r.id);
      row.append(mk("span", "meta", h.where), doc.createTextNode(" "));
      const t = mk("span", "", h.text); t.setAttribute("translate", "no"); row.appendChild(t);
      row.addEventListener("click", () => open(r.id, h.step));
      item.appendChild(row);
    }
    if (r.more) item.appendChild(mk("p", "meta", r.more === 1 ? "und 1 weiterer Treffer" : `und ${r.more} weitere Treffer`));
    box.appendChild(item);
  }
  return box;
}

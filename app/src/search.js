import { mergeCards } from "./extras.js";
import { stepLabel } from "./branch-view.js";

// Suche im Inhalt aller Lektionen: Schritte, Befehle, Begriffe, Karteikarten, «In der Praxis», eigene Notizen und Karten.
const textOf = (v) => (typeof v === "string" ? v : typeof v?.text === "string" ? v.text : "");
const arr = (v) => (Array.isArray(v) ? v : []);
const MAX_LESSONS = 8, MAX_HITS = 3, SNIPPET = 120;

// Kurzer Ausschnitt um die Fundstelle; er beginnt an einer Wortgrenze. Liefert den Text und wo darin die Fundstelle steht.
function snippet(text, at, len) {
  if (text.length <= SNIPPET) return { text, at, len };
  let from = Math.max(0, Math.min(at - 40, text.length - SNIPPET));
  if (from > 0) { const sp = text.lastIndexOf(" ", from); from = sp >= 0 && at - sp <= 60 ? sp + 1 : from; } // kein abgeschnittenes Wort am Anfang
  while (from < at && /[\s.,;:!?)\]]/.test(text[from])) from++; // kein «…. Die»
  const end = Math.min(text.length, Math.max(from + SNIPPET - 2, at + len));
  const lead = from > 0 ? "…" : "";
  return { text: `${lead}${text.slice(from, end)}${end < text.length ? "…" : ""}`, at: lead.length + at - from, len };
}
// Fundstelle: am Wortanfang (az findet «Azure», nicht «Kapazität»); ab 5 Zeichen auch mitten im Wort (container in «Profilcontainer»).
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Direkt auf dem Originaltext (Flag i): die Stelle stimmt auch, wenn ein Zeichen kleingeschrieben länger wird.
export function findAt(text, query) {
  const t = String(text ?? "").normalize("NFC"), q = String(query ?? "").trim().normalize("NFC");
  if (!q) return -1;
  if (!/^[\p{L}\p{N}]/u.test(q)) return t.search(new RegExp(escape(q), "iu")); // «.ps1», «.net»: vor einem Punkt gibt es keinen Wortanfang
  const m = new RegExp(`(^|[^\\p{L}\\p{N}])${escape(q)}`, "iu").exec(t);
  if (m) return m.index + m[1].length;
  return q.length >= 5 ? t.search(new RegExp(escape(q), "iu")) : -1;
}

// Liefert pro Lektion mit Treffer: { id, title, hits: [{ where, step, text }], more }. step: Schritt, zu dem der Treffer führt (oder null).
export function searchContent(lessons, extras, query) {
  const q = String(query ?? "").trim().normalize("NFC").toLowerCase(); // NFC: ein zerlegter Umlaut zählt als ein Zeichen (Länge der Markierung)
  if (q.length < 3) return []; // kürzer: nur Titel (zu viele Zufallstreffer im Inhalt)
  const out = [];
  for (const l of arr(lessons)) {
    if (!l || typeof l !== "object") continue;
    const hits = [];
    const look = (where, step, text) => { const t = textOf(text).normalize("NFC"); const at = findAt(t, q); if (at >= 0) { const s = snippet(t, at, q.length); hits.push({ where, step, text: s.text, at: s.at, len: s.len }); } };
    arr(l.steps).forEach((st, i) => {
      look(`Schritt ${stepLabel(l, i)}`, i, /* wie im Inhalt, z. B. «2a» (Prüfung 14) */ [st?.title, ...arr(st?.lines).map((x) => textOf(x))].filter(Boolean).join(" "));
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
  const outer = mk("div", "search-results");
  if (!results.length) return outer;
  // Zugeklappt: die Karte mit den Titeltreffern bleibt die Hauptsache (30.11.2026).
  const box = mk("details", "search-more"); outer.appendChild(box);
  box.appendChild(mk("summary", "", `Im Inhalt gefunden: ${results.length === 1 ? "1 Lektion" : `${results.length} Lektionen`}`));
  for (const r of results) {
    const item = mk("div", "search-item");
    const title = mk("button", "chip", r.title); title.type = "button"; title.setAttribute("translate", "no"); title.setAttribute("data-id", r.id);
    title.addEventListener("click", () => open(r.id, r.hits.find((h) => h.step !== null)?.step ?? null));
    item.appendChild(title);
    for (const h of r.hits) {
      const row = mk("button", "search-hit"); row.type = "button"; row.setAttribute("data-id", r.id);
      row.append(mk("span", "meta", h.where), doc.createTextNode(" "));
      const t = mk("span", ""); t.setAttribute("translate", "no"); row.appendChild(t);
      if (Number.isInteger(h.at) && h.at >= 0) t.append(h.text.slice(0, h.at), mk("mark", "", h.text.slice(h.at, h.at + h.len)), h.text.slice(h.at + h.len)); else t.textContent = h.text;
      row.addEventListener("click", () => open(r.id, h.step));
      item.appendChild(row);
    }
    if (r.more) item.appendChild(mk("p", "meta", r.more === 1 ? "und 1 weiterer Treffer" : `und ${r.more} weitere Treffer`));
    box.appendChild(item);
  }
  return outer;
}

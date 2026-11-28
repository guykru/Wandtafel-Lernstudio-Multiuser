// Lektionen als Liste: bei vielen Lektionen übersichtlicher als das Netz der Landkarte.
export const LIST_SORTS = [["title", "Titel"], ["recent", "Zuletzt gelernt"], ["progress", "Fortschritt"]];

const stepsOf = (l) => (Array.isArray(l.steps) ? l.steps.length : 0);
// Gesehene Schritte, begrenzt auf die Schritte, die es noch gibt.
export const seenCount = (l, progress) => new Set((progress?.[l.id]?.seen ?? []).filter((i) => Number.isInteger(i) && i >= 0 && i < stepsOf(l))).size;
export const share = (l, progress) => (stepsOf(l) ? seenCount(l, progress) / stepsOf(l) : 0);

// Tag in der Zeit des Geräts, z. B. 27.11.2026
const localDay = (iso) => { const d = new Date(iso || ""); const two = (n) => String(n).padStart(2, "0"); return Number.isNaN(d.getTime()) ? "–" : `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()}`; };

export function sortLessons(lessons, progress = {}, sort = "title") {
  const byTitle = (a, b) => String(a.title ?? "").localeCompare(String(b.title ?? ""), "de", { sensitivity: "base" });
  const list = [...lessons];
  if (sort === "progress") return list.sort((a, b) => share(b, progress) - share(a, progress) || byTitle(a, b));
  if (sort === "recent") return list.sort((a, b) => String(progress[b.id]?.lastVisit ?? "").localeCompare(String(progress[a.id]?.lastVisit ?? "")) || byTitle(a, b));
  return list.sort(byTitle);
}

export function buildList(doc, { lessons, progress = {}, sort = "title", onOpen = () => {} }) {
  const el = (tag, text, attrs = {}) => { const n = doc.createElement(tag); if (text !== undefined) n.textContent = text; for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const table = el("table", undefined, { class: "lessonlist", "aria-label": "Lektionen" });
  const head = el("tr");
  for (const t of ["Lektion", "Art", "Gesehen", "Zuletzt gelernt"]) head.appendChild(el("th", t, { scope: "col" }));
  const thead = el("thead"); thead.appendChild(head); table.appendChild(thead);
  const body = el("tbody");
  for (const l of sortLessons(lessons, progress, sort)) {
    const tr = el("tr");
    const btn = el("button", String(l.title ?? ""), { type: "button", class: "linklike", translate: "no", "data-id": l.id });
    btn.addEventListener("click", () => onOpen(l.id));
    const first = el("td"); first.appendChild(btn); tr.appendChild(first);
    tr.appendChild(el("td", l.status === "researched" ? "Recherchiert" : "Schnellversion"));
    tr.appendChild(el("td", `${seenCount(l, progress)} / ${stepsOf(l)}`));
    tr.appendChild(el("td", localDay(progress[l.id]?.lastVisit)));
    body.appendChild(tr);
  }
  table.appendChild(body);
  return table;
}

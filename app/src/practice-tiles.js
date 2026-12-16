// Reiter «Üben» als Kacheln (Mockup «weitere Teile» 3, Guy 7.12.2026): drei Gruppen, je Übung ein Satz und die ungefähre Dauer.
// Die Übungen selbst bleiben die bisherigen Klappen (details.selftest); zu sehen sind zugeklappt nur ihre Kopfzeilen, als Kacheln.
// Eine geöffnete Übung steht allein im Reiter, «‹ Alle Übungen» klappt sie zu und führt zurück. Ohne Bewegung (nur CSS-Zustände).
import { setTile } from "./extras.js";

export const TILE_TEXT = {
  selftest: ["Fragen aus den Karteikarten, mit eigener Antwort.", "ca. 2 Min. · ohne KI"],
  mc: ["Auswahlfragen zur Lektion, sofort ausgewertet.", "ca. 2 Min. · die KI schreibt die Fragen einmal"],
  explain: ["In eigenen Worten; die KI sagt, was stimmt und was fehlt.", "ca. 3 Min. · 1 KI-Aufruf"],
  rebuild: ["Die Kästen in der richtigen Reihenfolge setzen. Keine Note.", "ca. 2 Min. · ohne KI"],
  draw: ["Das Bild frei zeichnen, dann liegt das Original darüber. Keine Note.", "ca. 3 Min. · ohne KI"],
  "explain-board": ["Per Stimme oder Text; Pfeile leuchten, wenn du sie erklärst.", "ca. 3 Min. · 1 KI-Aufruf"],
  trouble: ["Symptom lesen, Ursache finden.", "ca. 3 Min. · ohne KI"],
  incident: ["Eine Lage aus der Praxis; du entscheidest, was du prüfst.", "ca. 5 Min. · die KI schreibt die Lage einmal"],
  fade: ["Eine Tafel mit Lücken, bei jeder Wiederholung etwas leerer.", "ca. 2 Min. · ohne KI"],
  confuse: ["Was du vertauscht hast, nebeneinander. Du wählst, was passt.", "ca. 2 Min. · ohne KI"],
  errors: ["Was zuletzt nicht gestimmt hat, nochmals versuchen.", "ca. 2 Min. · ohne KI"],
};
const GROUPS = [["Wissen prüfen", ["selftest", "mc", "confuse", "errors", "explain"]],
  ["An der Tafel", ["rebuild", "fade", "draw", "explain-board"]], ["Praxis", ["trouble", "incident"]]];

// Wann zuletzt: «heute», «gestern», «vor 3 Tagen», ab zwei Wochen das Datum (Kalendertage, Ortszeit).
const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (iso, now) => Math.round((day(now) - day(new Date(iso))) / 86400000);
export function whenText(iso, now) {
  const t = new Date(iso); if (!Number.isFinite(t.getTime())) return "";
  const n = daysAgo(iso, now);
  return n <= 0 ? "heute" : n === 1 ? "gestern" : n < 14 ? `vor ${n} Tagen` : `${t.getDate()}.${t.getMonth() + 1}.${t.getFullYear()}`;
}
// Stand einer Kachel: «3 von 4 · gestern», «gemacht · heute» oder «neu».
export const stateText = (r, now) => (!r ? "neu" : `${r.total ? `${r.hits} von ${r.total}` : "gemacht"} · ${whenText(r.at, now)}`);
// Empfohlen: die erste sichtbare Übung, die noch nie gemacht wurde; sind alle gemacht, die am längsten nicht mehr gemachte (ab 3 Tagen).
export function recommended(ids, results, now) {
  const fresh = ids.find((id) => !results?.[id]);
  if (fresh) return fresh;
  const old = [...ids].sort((a, b) => results[a].at.localeCompare(results[b].at))[0];
  return old && daysAgo(results[old].at, now) >= 3 ? old : null; // Kalendertage wie der Text («vor 3 Tagen»)
}
// Ergebnis speichern (mit also: weitere Änderung im selben Speichern) und die Kacheln nachführen. Nicht für eine inzwischen gelöschte Lektion.
export function keepTile(ctx, cur, id, data = {}, also = (x) => x) {
  if (ctx.allLessons && !ctx.allLessons().some((l) => l.id === cur.id)) return;
  Promise.resolve(ctx.changeExtras?.(cur.id, (x) => setTile(also(x), id, data, ctx.now?.() ?? new Date()))).then(() => cur.tilesRefresh?.(), () => {});
}

// boxes: die Klappen in beliebiger Reihenfolge (null wird übergangen). Liefert { nodes, sync }: nodes kommen in den Reiter,
// sync() blendet leere Gruppen aus (nach einem Moduswechsel oder geänderten Lernhilfen).
export function practiceTiles(h, boxes, { results = () => null, now = () => new Date() } = {}) {
  const all = boxes.filter(Boolean);
  for (const box of all) {
    const t = TILE_TEXT[box.id], sum = box.querySelector(":scope > summary");
    if (!t || !sum || sum.querySelector(".tile-desc")) continue;
    sum.classList.add("tile-sum");
    sum.append(h("span", { class: "tile-desc", text: t[0] }), h("span", { class: "tile-meta" }, h("span", { text: t[1] }), h("span", { class: "tile-state" })));
  }
  const back = h("button", { type: "button", class: "tile-back", "data-act": "tiles-back", text: "Alle Übungen" });
  const groups = GROUPS.map(([title, ids]) => {
    const mine = ids.map((id) => all.find((b) => b.id === id)).filter(Boolean);
    return mine.length ? h("section", { class: "tile-group", "aria-label": title }, h("p", { class: "tile-head", text: title }), h("div", { class: "tile-grid" }, ...mine)) : null;
  }).filter(Boolean);
  const rest = all.filter((b) => !groups.some((g) => g.contains(b))); // unbekannte Klappen bleiben sichtbar, unten
  const open = () => all.find((b) => b.open && !b.hidden) ?? null;
  const mark = () => { const o = open(); back.hidden = !o; back.parentElement?.classList.toggle("tile-open", !!o); };
  for (const b of all) b.addEventListener("toggle", () => {
    if (b.open) for (const other of all) if (other !== b && other.open) other.open = false; // eine Übung auf einmal
    mark();
  });
  back.addEventListener("click", () => { const o = open(); if (!o) return; o.open = false; mark(); o.querySelector(":scope > summary")?.focus?.(); });
  // Stand je Kachel und «Empfohlen» (nur unter den sichtbaren Übungen)
  const refresh = () => {
    const order = GROUPS.flatMap(([, ids]) => ids); // «Empfohlen» folgt der sichtbaren Reihenfolge der Kacheln, nicht der Reihenfolge, in der die Klappen übergeben wurden
    const rank = (b) => { const i = order.indexOf(b.id); return i < 0 ? order.length : i; };
    const res = results() ?? {}, at = now(), shown = all.filter((b) => !b.hidden && TILE_TEXT[b.id] && !b.noRecommend?.()).sort((a, b) => rank(a) - rank(b)), rec = recommended(shown.map((b) => b.id), res, at);
    for (const b of all) {
      const st = b.querySelector(":scope > summary .tile-state"); if (!st) continue;
      const r = res[b.id], isRec = b.id === rec;
      st.textContent = isRec && !r ? "Empfohlen" : `${stateText(r, at)}${isRec ? " · empfohlen" : ""}`;
      st.classList.toggle("done", !!r); st.classList.toggle("rec", isRec);
    }
  };
  const sync = () => { for (const g of groups) g.hidden = ![...g.querySelectorAll("details.selftest")].some((b) => !b.hidden); mark(); refresh(); };
  back.hidden = true;
  refresh();
  return { nodes: [back, ...groups, ...rest], sync, mark, refresh };
}

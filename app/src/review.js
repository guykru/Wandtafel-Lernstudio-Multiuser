// Liegt der Termin der Karte nach heute? Dann zählt ein «Gewusst» nicht nochmals (Prüfung 12 im Selbsttest, Prüfung 14 überall:
// sonst stiege eine Karte an einem Tag mehrere Fächer, z. B. aus einem zweiten Fenster mit altem Stand).
export function notDueYet(state, now) {
  const t = Date.parse(state?.due ?? "");
  return Number.isFinite(t) && t >= new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
}

// Wiederholen nach Abstand (Leitner-Fächer): gewusst → nächstes Fach mit längerem Abstand, nicht gewusst → zurück an den Anfang.
export const INTERVALS = [1, 3, 7, 14, 30]; // Tage bis zur nächsten Wiederholung, pro Fach 1 bis 5

// Vier Stufen (Vorschlag 5, 16.12.2026): «Nochmals», «Schwer», «Gewusst», «Leicht». Mit zwei Knöpfen kommt true (= Gewusst) oder false (= Nochmals).
// Das Datenformat bleibt { box 0–5, due, misses }: Sicherung, Abgleich, Prüfungsziel (box ≥ 3 = sicher), Wochenrückblick und Fading lesen es wie bisher.
export const GRADES = ["again", "hard", "good", "easy"];
// Nur true und die drei Stufen gelten als gewusst; jeder andere Wert (auch ein Tippfehler) als «Nochmals» (Fable-Prüfung PR 268, A-8).
export const gradeOf = (known) => (known === true ? "good" : GRADES.includes(known) ? known : "again");
// Rückfall bei «Nochmals» je Fach (Index = Fach vorher): junge Karten (Fach 0–2) wie bisher zurück auf 0; lange gekonnte fallen nicht ganz
// zurück (Fach 3 → 1, 4 und 5 → 2); wieder gewusst kommt sie nach dem nächsten echten Abstand höher (siehe Wiederlernen unten).
// Bewusste Vereinfachung, nicht eigens belegt; der Termin selbst ist wie bisher sofort (die Karte kommt in der Runde nochmals).
// Wiederlernen am selben Tag (Fable-Prüfung PR 268, A-1): Wer die eben vergessene Karte in derselben Runde weiss, hebt sie nicht über das
// Rückfall-Fach (mindestens 1); sonst zählte sie Sekunden später wieder als «sicher» (Prüfungsziel) und verschwände aus «Schwierige Karten».
// Erkannt am Stand: heute bewertet (rated) und Termin schon fällig – meist nach «Nochmals»; auch wenn ein Prüfungsziel den Termin vorzieht
// (dann bleibt die Karte im Fach, harmlos).
export const LAPSE = [0, 0, 0, 1, 2, 2];
const sameDay = (iso, now) => { const t = new Date(iso ?? ""); return Number.isFinite(t.getTime()) && t.toDateString() === now.toDateString(); };

// misses: wie oft die Karte nicht gewusst wurde (für die Liste «Schwierige Karten»); fehlt, solange es keinen Fehler gab.
// cap: spätester Termin (Prüfungsziel, goal.js dueCap); kürzt nur, nie vor morgen.
// known: true/false oder eine Stufe aus GRADES. «Schwer» bleibt im Fach (mindestens 1) und zählt nicht als Fehler, «Leicht» springt zwei Fächer.
// soft: sanfter Rückfall und Wiederlernen wie oben; false (Lernstand «Kind») = wie bisher: «Nochmals» zurück auf 0, danach ein Fach weiter.
// rated: Zeitpunkt der Bewertung (goal.js, week.js, fade.js); steht jetzt schon hier, damit auch der Stand in der Ansicht ihn kennt.
export const HIST = 8;
const okTime = (v) => typeof v === "string" && v.length <= 40 && Number.isFinite(Date.parse(v));
export const histOf = (st) => [...(Array.isArray(st?.hist) ? st.hist : []), st?.rated].filter(okTime).map((v) => new Date(v).toISOString()).slice(-HIST);
export function rate(state, known, now, cap = null, { soft = true } = {}) {
  const grade = gradeOf(known);
  const before = Number.isInteger(state?.misses) && state.misses > 0 ? Math.min(99, state.misses) : 0;
  const misses = grade === "again" ? Math.min(99, before + 1) : before;
  const more = misses ? { misses } : {};
  const cur = Number.isInteger(state?.box) ? Math.min(INTERVALS.length, Math.max(0, state.box)) : 0;
  const rated = now.toISOString();
  // hist: frühere Bewertungszeiten (höchstens HIST), damit der Wochenblick Übungstage und Antworten ganz zählt (Prüfung 12, B-3)
  const before_ = histOf(state);
  if (before_.length) more.hist = before_;
  if (grade === "again") return { box: soft ? LAPSE[cur] : 0, due: rated, ...more, rated };
  const relearn = soft && sameDay(state?.rated, now) && Date.parse(state?.due ?? "") <= now.getTime();
  const box = relearn || grade === "hard" ? Math.max(1, cur) : Math.min(INTERVALS.length, cur + (grade === "easy" ? 2 : 1));
  // In Kalendertagen zur selben Uhrzeit (Prüfung 12): mit festen 24 Stunden verschöbe die Sommerzeitumstellung den Termin um einen Tag.
  let due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + INTERVALS[box - 1], now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
  if (cap instanceof Date && cap < due && cap.getTime() >= startOfTomorrow(now)) due = cap;
  return { box, due: due.toISOString(), ...more, rated };
}

// Schlüssel einer Karte: hängt am Text der Vorderseite, nicht an ihrer Position. So bleibt der Stand, wenn eine neue Fassung die Karten umstellt.
// Text einer Kartenseite; eine Seite darf auch als blosser Text vorliegen (so wie es die Prüfung der Lektion annimmt).
const textOf = (side) => (typeof side === "string" ? side : typeof side?.text === "string" ? side.text : "").trim();
export function cardKey(card) {
  const text = textOf(card?.front).toLowerCase().replace(/\s+/g, " ");
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return "c_" + h.toString(16).padStart(8, "0");
}
const usable = (c) => !!textOf(c?.front) && !!textOf(c?.back);
const startOfTomorrow = (now) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();

// Indizes der fälligen Karten: neue Karten und solche, deren Termin heute oder früher liegt (Zeit des Geräts).
// Karten ohne Text zählen nie; von Karten mit gleicher Vorderseite zählt nur die erste (sie teilen sich einen Stand).
export function dueCards(cards, states, now) {
  const list = Array.isArray(cards) ? cards : [];
  const end = startOfTomorrow(now), seen = new Set();
  return list.map((_, i) => i).filter((i) => {
    if (!usable(list[i])) return false;
    const key = cardKey(list[i]);
    if (seen.has(key)) return false;
    seen.add(key);
    const t = Date.parse(states?.[key]?.due ?? "");
    return !Number.isFinite(t) || t < end;
  });
}

// Fällige Karten pro Lektion, nur Lektionen mit Fälligem.
export function dueSummary(lessons, progress, now) {
  // Nur angefangene Lektionen: sonst wären am ersten Tag die Karten aller Lektionen fällig.
  const started = (l) => !!progress?.[l.id]?.lastVisit || Object.keys(progress?.[l.id]?.cards ?? {}).length > 0;
  return lessons.filter(started).map((l) => ({ id: l.id, title: String(l.title ?? ""), due: dueCards(l.cards, progress?.[l.id]?.cards, now).length })).filter((x) => x.due > 0);
}

// Der früheste künftige Termin einer Lektion (ISO) oder "".
export function nextDue(cards, states, now) {
  const end = startOfTomorrow(now);
  const times = (Array.isArray(cards) ? cards : []).filter(usable).map((c) => Date.parse(states?.[cardKey(c)]?.due ?? "")).filter((t) => Number.isFinite(t) && t >= end);
  return times.length ? new Date(Math.min(...times)).toISOString() : "";
}

// Mehrere Bewertungen derselben Karte können gleichzeitig unterwegs sein («Nochmals», gleich danach «Gewusst»). Nachprüfung 11, N-3:
// unsaved() nur, wenn die LETZTE Bewertung der Karte nicht gespeichert wurde. Der Stand im Speicher der Ansicht wird erst angefasst, wenn alle
// beendet sind: keine gespeichert → restore(Stand vor der ersten); ein Teil gespeichert → reread() (die Datenbank kennt den Stand).
export function ratingLog() {
  const open = new Map();
  return (key, was, save, { unsaved, restore, reread } = {}) => {
    const e = open.get(key) ?? { was, n: 0, ok: false, failed: false }; open.set(key, e); e.n++; const mine = (e.last = {});
    let p; try { p = Promise.resolve(save()); } catch (err) { p = Promise.reject(err); }
    return p.then(() => { e.ok = true; }, () => { e.failed = true; if (e.last === mine) unsaved?.(); })
      .then(() => { if (--e.n > 0) return; open.delete(key); if (e.failed) return e.ok ? reread?.() : restore?.(e.was); }).catch(() => {});
  };
}

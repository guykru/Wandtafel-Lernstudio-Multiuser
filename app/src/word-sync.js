// Wortgenauer Takt (Erzählmodus): Wörter eines Satzes, Zuordnung Zeichen → Wort, Schätzung des Takts
// und die Suche nach dem Wort, zu dem ein Element der Tafel gehört.

// Wörter eines Satzes mit ihrer Lage im Text (Zeichen von/bis).
export function wordsOf(text) {
  return [...String(text ?? "").matchAll(/\S+/gu)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
}

// Wort, in dem ein Zeichen liegt (eingebaute Stimme: boundary meldet charIndex). Zwischen zwei Wörtern: das folgende.
export function wordAtChar(words, charIndex) {
  const at = Number(charIndex);
  if (!words.length || !Number.isFinite(at)) return 0;
  const k = words.findIndex((w) => at < w.end);
  return k < 0 ? words.length - 1 : k;
}

// Geschätzte Dauer eines Satzes der natürlichen Stimme in Millisekunden je Zeichen bei Tempo 1 (wird nach jedem Satz nachgeführt).
export const MS_PER_CHAR = 62;

// Schätzung, wenn die Stimme keine Wortgrenzen meldet: Die Wörter kommen gleichmässig über die erwartete Dauer,
// je nach ihrer Lage im Satz (lange Wörter brauchen länger). pause() hält die Schätzung an, resume() macht weiter.
// onWord(index, restMs): restMs ist die geschätzte Zeit bis zum Satzende.
const REAL = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h), now: () => Date.now() };
export function createWordClock({ words, durationMs, onWord = () => {}, timer = REAL }) {
  const total = Math.max(1, words.at(-1)?.end ?? 1);
  const dur = Math.max(1, Number(durationMs) || 1);
  const due = words.map((w) => (w.start / total) * dur);
  let next = 0, used = 0, since = null, handle = null, done = false;
  const elapsed = () => used + (since === null ? 0 : timer.now() - since);
  const fire = () => {
    handle = null;
    while (!done && next < words.length && due[next] <= elapsed() + 0.5) { const k = next++; onWord(k, Math.max(0, dur - elapsed())); }
    if (!done && since !== null && next < words.length) handle = timer.set(fire, Math.max(0, due[next] - elapsed()));
  };
  const halt = () => { if (handle !== null) timer.clear(handle); handle = null; };
  return {
    start() { if (done || since !== null) return; since = timer.now(); fire(); },
    pause() { if (since === null) return; used = elapsed(); since = null; halt(); },
    resume() { if (done || since !== null) return; since = timer.now(); fire(); },
    stop() { done = true; halt(); if (since !== null) { used = elapsed(); since = null; } },
    elapsed,
    remaining: () => Math.max(0, dur - elapsed()),
  };
}

// Für den Vergleich: klein, ohne Satzzeichen am Anfang und Ende (Bindestriche im Wort bleiben).
export const plain = (s) => String(s ?? "").toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

// Sucht im Satz das Wort, das zu einer Beschriftung passt. Wortanfang genügt («Benutzers» passt zu «Benutzer»); ganz kurze
// Beschriftungen («A») passen nur genau. taken: schon vergebene Wörter (ein Wort gehört nur einem Element).
// how: "exact" (ganze Beschriftung, genau), "prefix" (ganze Beschriftung, Wortanfang), "first" (ihr erstes Wort ab 4 Zeichen).
export function findWordBy(how, label, words, taken = new Set()) {
  const parts = String(label ?? "").split(/\s+/u).map(plain).filter(Boolean);
  if (!parts.length) return null;
  const said = words.map((w) => plain(w.text));
  const starts = (w, p) => !!w && (p.length >= 3 ? w.startsWith(p) : w === p);
  const free = (i, len) => { for (let k = i; k < i + len; k++) if (taken.has(k)) return false; return true; };
  if (how === "first") {
    if (parts.length < 2 || parts[0].length < 4) return null;
    let i = said.findIndex((w, k) => w === parts[0] && free(k, 1));
    if (i < 0) i = said.findIndex((w, k) => starts(w, parts[0]) && free(k, 1));
    return i < 0 ? null : { at: i, len: 1 };
  }
  const fits = how === "exact" ? (w, p) => w === p : starts;
  for (let i = 0; i + parts.length <= said.length; i++) if (free(i, parts.length) && parts.every((p, k) => fits(said[i + k], p))) return { at: i, len: parts.length };
  return null;
}
// Bester Treffer für eine Beschriftung: ganze Beschriftung genau, dann mit Wortanfang, dann ihr erstes Wort. Ergebnis: { at, len } oder null.
export function findWord(label, words, taken) {
  return findWordBy("exact", label, words, taken) ?? findWordBy("prefix", label, words, taken) ?? findWordBy("first", label, words, taken);
}

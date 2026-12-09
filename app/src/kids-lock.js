// Eltern-Sperre des Kinder-Modus (Guy, 9.12.2026): Regeln ohne Oberfläche. Die Oberfläche liegt in kids-lock-view.js.
// Gesperrt heisst: Modus «Kinder» gewählt, Sperre eingeschaltet (Altersgruppen 6–8 und 9–12) und in diesem Fenster nicht entsperrt.
// Gespeichert werden nur Salz und Prüfwert (PBKDF2 mit SHA-256), nie die PIN. «Entsperrt» steht nur im Speicher des Fensters.
// Grenzen (docs/Kinder-Modus.md): Vier Ziffern lassen sich durchprobieren, wer an die Datenbank kommt, kann die Felder leeren,
// und die Sperre gilt nur in dieser App. Sie hält Kinder im Kinder-Bereich; ein Schutz gegen Fachleute ist sie nicht.
import { cleanAge, kidsLessons } from "./pico.js";
import { purposeOf } from "./modes.js";

export const PIN_LENGTH = 4, MAX_TRIES = 5, PAUSE_MS = 60000, MAX_PAUSE_MS = 24 * 3600000, FORGOT_WAIT_MS = 30000, IDLE_MS = 5 * 60000, ROUNDS = 150000;
export const LOCK_AGES = ["6-8", "9-12"]; // 12–18: keine Sperre, nur der getrennte Lernstand (Entscheid Guy)
export const LOCK_FIELDS = ["kidsLockSalt", "kidsLockHash", "kidsLockFails", "kidsLockUntil"]; // gehören zum Gerätebestand: nie in eine Sicherung, nie aus einer Sicherung
export const NO_LOCK = { kidsLockSalt: "", kidsLockHash: "", kidsLockFails: 0, kidsLockUntil: "" };
// «PIN vergessen»: dieser Satz wird fehlerfrei abgetippt (Gross- und Kleinschreibung, Satzzeichen), in der Sprache der Bedienoberfläche.
export const RESET_SENTENCE = { de: "Ich bin erwachsen und setze die PIN für den Kinder-Modus neu.", en: "I am an adult and I am setting a new PIN for the kids mode." };

export const okPin = (pin) => typeof pin === "string" && /^\d{4}$/.test(pin);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (s) => new Uint8Array(s.match(/../g).map((x) => parseInt(x, 16)));
const okSalt = (s) => typeof s === "string" && /^[0-9a-f]{32}$/.test(s), okHash = (s) => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
export const canHash = (cr = globalThis.crypto) => !!cr?.subtle?.deriveBits && !!cr?.getRandomValues;
export const newSalt = (cr = globalThis.crypto) => hex(cr.getRandomValues(new Uint8Array(16)));

// Prüfwert einer PIN: "" wenn die Verschlüsselung des Browsers fehlt oder die Eingabe nicht passt.
export async function checkValue(pin, salt, cr = globalThis.crypto) {
  if (!canHash(cr) || !okPin(pin) || !okSalt(salt)) return "";
  const key = await cr.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await cr.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(salt), iterations: ROUNDS }, key, 256));
}
// Vergleich ohne frühen Abbruch: die Dauer hängt nicht davon ab, an welcher Stelle sich die Werte unterscheiden.
export function sameValue(a, b) {
  const x = String(a ?? ""), y = String(b ?? "");
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length, 64); i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diff === 0 && x.length > 0;
}
// Neue Sperre: { kidsLockSalt, kidsLockHash, Zähler zurück } oder null (ohne Verschlüsselung lässt sie sich nicht einschalten).
export async function makeLock(pin, cr = globalThis.crypto) {
  if (!canHash(cr) || !okPin(pin)) return null;
  const kidsLockSalt = newSalt(cr), kidsLockHash = await checkValue(pin, kidsLockSalt, cr);
  return okHash(kidsLockHash) ? { ...NO_LOCK, kidsLockSalt, kidsLockHash } : null;
}
export async function pinMatches(pin, settings, cr = globalThis.crypto) {
  if (!lockSet(settings) || !okPin(pin)) return false;
  return sameValue(await checkValue(pin, settings.kidsLockSalt, cr), settings.kidsLockHash);
}

export const lockSet = (s) => okSalt(s?.kidsLockSalt) && okHash(s?.kidsLockHash);
// Eingeschaltet: Kinder-Modus aktiviert, Altersgruppe mit Sperre, PIN gesetzt.
export const lockOn = (s) => s?.kidsOn === true && LOCK_AGES.includes(cleanAge(s.kidsAge)) && lockSet(s);
// In Kraft: eingeschaltet und der Modus «Kinder» ist gewählt.
export const lockActive = (s) => lockOn(s) && purposeOf(s) === "kids";
export const isLocked = (s, unlocked) => lockActive(s) && unlocked !== true;

// Pause nach Fehlversuchen: nach 5 falschen Eingaben 1 Minute, jede weitere Serie verdoppelt (höchstens 24 Stunden).
export const pauseFor = (fails) => (Number.isInteger(fails) && fails >= MAX_TRIES && fails % MAX_TRIES === 0 ? Math.min(MAX_PAUSE_MS, PAUSE_MS * 2 ** Math.min(20, fails / MAX_TRIES - 1)) : 0);
const failsOf = (s) => (Number.isInteger(s?.kidsLockFails) && s.kidsLockFails > 0 ? s.kidsLockFails : 0);
// Restliche Wartezeit in ms. Die Uhr des Geräts gilt (wer sie verstellt, umgeht die Pause: bewusst offen); eine Zeit weit in der Zukunft
// zählt höchstens so lang wie die Pause dieser Serie, damit eine zurückgestellte Uhr niemanden aussperrt.
export function pauseLeft(s, now) {
  const until = Date.parse(s?.kidsLockUntil ?? ""), most = pauseFor(failsOf(s));
  if (!most || !Number.isFinite(until)) return 0;
  return Math.max(0, Math.min(until - now.getTime(), most));
}
export const triesLeft = (s) => MAX_TRIES - (failsOf(s) % MAX_TRIES);
export function afterFail(s, now) {
  const fails = failsOf(s) + 1, pause = pauseFor(fails);
  return { kidsLockFails: fails, kidsLockUntil: pause ? new Date(now.getTime() + pause).toISOString() : "" };
}
// Ab 2 Stunden mit den restlichen Minuten («2 h 1 min»), nicht auf die volle Stunde aufgerundet (Prüfung 9.12.2026).
export const minutesText = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)); return m === 1 ? "1 Minute" : m < 120 ? `${m} Minuten` : m % 60 === 0 ? `${m / 60} Stunden` : `${Math.floor(m / 60)} h ${m % 60} min`; };
// Zeit in ms, bis sich die angezeigte Restzeit ändert oder die Pause endet: so wird die Meldung höchstens einmal pro Minute nachgeführt, ohne Zähluhr.
export const pauseTick = (left) => (left > 0 ? left % 60000 || Math.min(left, 60000) : 0);

// «PIN vergessen»: genau der angezeigte Satz; nur Leerzeichen am Rand und doppelte Leerzeichen zählen nicht.
export const sentenceFor = (lang) => RESET_SENTENCE[lang === "en" ? "en" : "de"];
export const sameSentence = (typed, lang) => String(typed ?? "").trim().replace(/\s+/g, " ") === sentenceFor(lang);

// Im gesperrten Zustand öffnet sich eine Lektion nur, wenn sie für den Kinder-Modus freigegeben ist.
export const kidsMayOpen = (id, lessons, settings) => kidsLessons(lessons, settings).some((l) => l.id === id);
// Tasten, die im gesperrten Zustand an die App gehen: Wiedergabe und Blättern. Suche, Hilfe, Sprachbefehle und Merken nicht.
export const keyAllowed = (ev) => !ev.ctrlKey && !ev.metaKey && !ev.altKey && ([" ", "ArrowLeft", "ArrowRight", "Escape", "r", "R", "m", "M"].includes(ev.key) || /^[1-9]$/.test(String(ev.key)));
// Klicks in der gesperrten Lektion: nur Wiedergabe, Blättern, Stimme und die Leiste der Schritte.
export const LESSON_ACTS = ["play", "prev", "next", "mute"];

// Eigener Lernstand «Kind» (Einstellung kidsOwn, Standard ein): Pico liest und schreibt das Feld kidsCards im Fortschritt der Lektion.
export const kidsOwn = (s) => s?.kidsOwn !== false;
export const kidsProgress = (progress, s) => (kidsOwn(s) ? Object.fromEntries(Object.entries(progress ?? {}).map(([id, p]) => [id, { ...p, cards: p?.kidsCards ?? {} }])) : progress ?? {});

// Merker je Gerät «hier gilt die Eltern-Sperre» (Prüfung der Sperre, 9.12.2026). Er enthält nichts Geheimes und entsperrt nichts:
// Lassen sich die Einstellungen beim Start nicht lesen (Fehler, Zeitlimit) und steht der Merker, beginnt die App nicht mit
// Standardwerten (ohne Kinder-Modus, ohne Sperre), sondern zeigt eine Seite «noch einmal versuchen». Ohne Merker bleibt es wie bisher.
import { lockOn } from "./kids-lock.js";

const KEY = "wandtafel.kidsLock";
// Wert des Merkers: die Sprache der Bedienoberfläche ("de" | "en"), damit die Seite unten auch ohne Einstellungen in der richtigen Sprache steht
// (Nachprüfung 9.12.2026). Der frühere Wert "1" gilt weiter als gesetzt (deutsch).
const read = (win) => { try { return win.localStorage.getItem(KEY); } catch { return null; } };
export const lockFlagged = (win) => ["1", "de", "en"].includes(read(win));
// settings: die aus der Datenbank gelesenen bzw. dort gespeicherten Einstellungen
export function markLock(win, settings) {
  try { if (lockOn(settings)) win.localStorage.setItem(KEY, settings.uiLanguage === "en" ? "en" : "de"); else win.localStorage.removeItem(KEY); } catch { /* ohne localStorage kein Merker */ }
}
const FAILED = "Die Einstellungen konnten nicht geladen werden.", RETRY = "Prüfe die Verbindung und versuch es noch einmal.";
const NO_DB = "Hier fehlt die Datenbank der App. Ohne sie bleibt der Kinder-Modus gesperrt. Öffne die App dort, wo du sie sonst benutzt.";
// true: Die App startet nicht. Statt der Ansicht steht die Seite mit dem Knopf zum Neuladen.
// noDb: die Datenbank fehlt ganz (z. B. Vorschau ohne Speicher): dann hilft «Verbindung prüfen» nicht, die Seite sagt es.
export function startBlocked({ win, doc, h, view, nav, loaded, noDb = false }) {
  if (loaded) { markLock(win, loaded); return false; }
  if (!lockFlagged(win)) return false;
  const again = h("button", { type: "button", class: "pico-btn", text: "Noch einmal versuchen", onclick: () => win.location.reload() });
  const title = h("h2", { id: "load-failed-title", text: FAILED }), why = h("p", { text: noDb ? NO_DB : RETRY });
  const page = h("section", { id: "load-failed", class: "frame lock-page", tabindex: "-1", "aria-labelledby": "load-failed-title" }, title, why, again);
  nav?.remove(); view.replaceChildren(page); // keine Kopfzeile: nichts führt von hier in die App
  doc.documentElement.classList.add("kids-locked");
  again.focus?.({ preventScroll: true });
  // Die Sprache steht sonst nur in den Einstellungen, die eben nicht lesbar sind: hier direkt übersetzen.
  if (read(win) === "en") Promise.all([import("./i18n-en.js"), import("./i18n.js")]).then(([{ EN, EN_PATTERNS }, { lookup }]) => {
    for (const el of [title, why, again]) el.textContent = lookup(EN, EN_PATTERNS, el.textContent) ?? el.textContent;
    doc.documentElement.lang = "en"; page.setAttribute("data-lang", "en");
  }).catch(() => { /* bleibt deutsch */ });
  return true;
}

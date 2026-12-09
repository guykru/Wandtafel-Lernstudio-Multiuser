// Zusätzliche Modi neben «Entdecken» und «Lernen» (Guy, 8.12.2026): in den Einstellungen aktivieren,
// dann erscheint der Modus als Schalter in der Kopfzeile. Jeder Modus hat ein eigenes Feld zum Aktivieren und eine eigene Ansicht.
// [Modus (settings.purpose), Beschriftung, Feld zum Aktivieren, Ansicht (Adresse)]
export const EXTRA_MODES = [["kids", "Kinder", "kidsOn", "kinder"], ["company", "Firma", "companyOn", "firma"]];

// Der gültige Modus: ein zusätzlicher gilt nur, solange er aktiviert ist; sonst «Entdecken».
export function purposeOf(settings) {
  const p = settings?.purpose;
  if (p === "learn") return "learn";
  const extra = EXTRA_MODES.find(([id]) => id === p);
  return extra && settings?.[extra[2]] === true ? p : "explore";
}

// Ansicht eines zusätzlichen Modus ("kinder") oder "".
export const modeView = (settings) => EXTRA_MODES.find(([id]) => id === purposeOf(settings))?.[3] ?? "";
export const isModeView = (name, settings) => EXTRA_MODES.some(([id, , flag, view]) => view === name && settings?.[flag] === true && purposeOf(settings) === id);
// Schalter in der Kopfzeile nur für aktivierte Modi
export const shownModes = (settings) => EXTRA_MODES.filter(([, , flag]) => settings?.[flag] === true);

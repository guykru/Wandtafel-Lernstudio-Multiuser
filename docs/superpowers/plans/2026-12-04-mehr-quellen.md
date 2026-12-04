# Plan: Mehr Quellen, Belege pro Aussage (4.12.2026)

Auftrag: `docs/Uebergabe.md`, Abschnitt «Auftrag an Claude Code: Mehr Quellen, Belege pro Aussage». Idee und Mockup von Guy freigegeben.

## Aufgaben (je Test zuerst, rot, dann grün)

1. **Task-Text** (`task/build-prompt.js`, danach `node task/build-prompt.js > task/queue-prompt.md`):
   - «Erst planen» wird zur Belegliste: Kernaussagen je Schritt plus Probleme, Voraussetzungen, häufige Fehler; jede Kernaussage mindestens eine Quelle, Kern und Voraussetzungen zwei unabhängige; bei "check" je Produkt im Thema, bei "verify" je Eintrag von "terms" mindestens eine Herstellerquelle. Sind alle belegt: aufhören.
   - «Gezielt lesen»: Frage nach den Aussagen der Belegliste und dem Datum; bei "verify" nur "terms" in der Frage (Vertraulichkeit), nie eine Aussage der Unterlage.
   - Neue Richtwerte (research/refresh 8/10, long 12/15, check 2 Seiten je Produkt bis 12 Seiten und 8 Suchen, verify 2 Seiten je Begriff bis 12 Seiten und 8 Suchen, watch 1/3). Änderungsprüfung unverändert.
   - "supports" in jeder Quelle (Lektion, check, verify, refresh-Ergebnis).
   - Cloud: nur eine Quelle älter als 12 Monate zu einer Aussage → gezielt eine neuere suchen.
   - Alle bisherigen Bedingungen für «unverändert» und die Quellenregeln bleiben wörtlich (Test vergleicht mit dem Text von `main`).
2. **Schema** (`src/schema.js`): `cleanSupports` in `validateLesson` (Schritt-Indizes 1…Schritte, "issues", "requirements", "pitfalls"; doppelt, ungültig und Unbekanntes fallen weg; höchstens 40 Einträge geprüft); ohne gültigen Eintrag fehlt das Feld. `coverage(lesson)`: N von M (ohne Bild- und Abzweigungsschritte, nur Belege).
3. **Übernahme** (`src/store.js`): `applyChecks` vereinigt "supports" bei schon bekannten Quellen; Schrittnummern wandern beim Bearbeiten mit (`saveEdited`, `saveEdit`).
4. **Anzeige** (`src/lesson-links.js`, `src/verify-view.js`, `styles.css`, `src/i18n-en.js`): Kopf «N von M Schritten belegt» mit Balken (ohne Übergang), unter jeder Quelle «belegt Schritt 2, 5 · Probleme»; Cloud-Hinweis «älter als 12 Monate» (Text, Warnfarbe); verify: nicht belegte Schritte einzeln «Schritt N (Titel): nicht geprüft», Haken nur ohne solche.
5. Chrome nachmessen (5 Designs, 1200/390 px, ruhige Modi), unabhängiger Prüfer (Opus), Doku, PR, Übergabe.

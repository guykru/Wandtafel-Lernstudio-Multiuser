# Paket offene Punkte – Plan

> Auftrag: `docs/Uebergabe.md`, «Auftrag an Claude Code: Paket offene Punkte (4.12.2026)». Mockups 1, 4, 7 von Guy freigegeben (`docs/mockups/paket-offene-punkte/`).

**Ziel:** sieben Punkte bauen, je mit einem vorher roten Test. Tests: `tests/paket-offene-punkte.test.js`.

| Punkt | Dateien | Kern |
|---|---|---|
| 1 Grund bei «geändert» | `src/schema.js` (`cleanReason`, Feld `changedReason`), `src/store.js` (`applyChecks`/`pruneQueue` hängen den Grund an), `src/lesson-head.js` (`changedBadge`), `src/lesson-view.js`, `src/sync.js`, `src/app.js` (`sideOf`), `styles.css`, `src/i18n-en.js` | `changedReason = { at, asOf, changed[≤5] }`; gilt nur, solange `asOf` der Lektion gleich ist (spätere Fassung ohne Grund entfernt es); nur https, Längen ≤ 300 |
| 2 «What's new» immer geprüft | `task/build-prompt.js` | Seite «What's new» / «Release notes» / «Known issues» ersetzt die fünfte; App verlangt ohnehin nur eine eigene gelesene Hersteller-/Wissenschaftsquelle (Test als Wächter) |
| 3 Gezielter Start beim Abarbeiten | `src/app.js` (`startQueue`), `src/queue-drain.js` (`join`) | Läuft das Abarbeiten: kein eigener Lauf, `first` bleibt, Grenze der Starts +1; Meldung «Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon.» |
| 4 «Trotzdem neu schreiben» bleibt | `src/lesson-view.js`, `src/renew-policy.js` (`confirmLaterText`), `styles.css` (Stand-Abzeichen bricht um) | sichtbar, solange `confirmedAt > asOf` |
| 5 Richtwert Videos | `task/build-prompt.js` | «watch» zusätzlich 1 Suche, 3 Seiten |
| 6 Pause hält den Ablauf | `src/player.js` | Pause im Ablauf am Schrittende: der Punkt wartet an der nächsten Station; «Wiedergabe» setzt fort |
| 7a–d Prüfung 16 | `src/cards.js`, `src/round.js`, `src/cards-view.js`, `src/settings-view.js`, `src/voice.js`/`src/app.js` | Enden gesperrt (aria-disabled); Termin nach «Gewusst»; «Nochmals» in derselben Runde; Probehören «Stopp»/«spielt …», Name im Hinweis |

**Review Focus:** Punkt 2 lockert keine Bedingung; Punkt 3 lässt keinen Auftrag liegen (Grenze der Starts); Punkt 1 speichert nur bereinigte Texte und https-Adressen; ruhige Modi ohne Bewegung; Fokus bleibt bei gesperrten Knöpfen.

Abschluss: Darstellung im echten Chrome (5 Designs, 1200/390 px), Prüfer (Opus), Suite zweimal, Lint, Doku, PR.

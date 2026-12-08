# Erneuern sparsamer und Verbrauchsanzeige – Umsetzungsplan

> Umsetzung durch Claude Code (Native; Teil 3 durch einen Subagenten im eigenen Worktree, danach zusammengeführt). Spec: `docs/superpowers/specs/2026-12-04-erneuern-sparsamer-design.md`. Skizzen von Guy am 4.12.2026 freigegeben.

**Ziel:** Belegte Lektionen werden beim Erneuern nur neu geschrieben, wenn sich etwas geändert hat; Guy sieht, welche Funktion wie viel braucht.

## Feste Vorgaben

- Opus 5.5 bleibt; der geplante Task wird weder geändert noch gestartet; nichts veröffentlichen.
- Bedingungen für «unverändert» wörtlich aus der Spec; «Im Zweifel gilt «geändert».»; höchstens 5 Quellen, höchstens 2 Suchen.
- Fristen 30 Tage (`cloud: true`) und 180 Tage (sonst), Konstanten an einer Stelle.
- Verbrauch: nur Summen je Tag und Funktion, 30 Tage, keine Inhalte; Tokens = Zeichen ÷ 3,5 (geschätzt).
- `src/app.js` unter 450 Zeilen; Texte deutsch und englisch (`src/i18n-en.js`).

## Entscheide für den Bau (laut Spec offen)

- Schalter `IF_CHANGED = true` und `canSkipRewrite(lesson)` in `src/renew-policy.js` (neu): belegt (`status "researched"`, nicht `unverified`, Quelle `vendor`/`science`). Dort auch `RECENT_DAYS = { cloud: 30, other: 180 }` und `lastChecked(lesson)` = jüngeres von `asOf` und `confirmedAt`.
- `applyChecks` nimmt `refresh` mit `status "done"` und `result.unchanged === true` als dritten Fall auf: wie `check`, dazu `confirmedAt = checkedAt`. Ein erledigter `refresh` mit `unchanged` bleibt bis dahin liegen (`pruneQueue`), geht in die Sicherung und wird eingelesen wie ein `check`.
- Lektionskopf: `Stand … · geprüft am …, unverändert`, wenn `confirmedAt` jünger als `asOf`. Meldung mit Knopf «Trotzdem neu schreiben» nur direkt nach der Prüfung (die App sah den `refresh`-Auftrag mit `unchanged` und übernahm ihn, während die Lektion offen war).
- Hülle `meter(sample, usage)` in `src/usage.js`; jeder Aufruf trägt `usage: "<Funktion>"` in den Optionen, die Hülle entfernt das Feld vor dem echten Aufruf.

## Aufgaben

1. **Task-Text** (`task/build-prompt.js` → `task/queue-prompt.md`): Abschnitt «Änderungsprüfung (type "refresh" mit "ifChanged": true)». Test: jede Bedingung wörtlich, Obergrenzen 5 und 2, «Im Zweifel gilt «geändert».», unverändert → kein Schreiben in `lessons`/`progress`, Ergebnis-Form.
2. **App: Übernahme** (`src/store.js`, `src/schema.js`, `src/app.js`): Tests: `unchanged` übernimmt `issues`, `practice`, Prüf-Quellen, setzt `confirmedAt`; `steps`, `asOf`, `sources` der Schritte, Fortschritt und Karten bleiben; unbrauchbares Ergebnis → Fehler; `pruneQueue` lässt ihn liegen; Sicherung/Import; `validateLesson` kennt `confirmedAt`.
3. **`ifChanged` setzen** (`src/research-progress.js`, `src/renew-all.js`): nur bei belegten Lektionen mit Hersteller- oder Wissenschaftsquelle.
4. **Kopf und «Trotzdem neu schreiben»** (`src/lesson-head.js`, `src/lesson-view.js`): Tests zu Text und Knopf (Auftrag `refresh` ohne `ifChanged`).
5. **Dialog «Alle Lektionen erneuern»** (`src/renew-all.js`): «Wozu?», Zahlen, «Auch kürzlich geprüfte prüfen». Tests: Auswahl und Zahlen.
6. **Verbrauchsanzeige** (Subagent): `src/usage.js`, `src/usage-view.js`, Verdrahtung, Einstellungen, `styles.css`; Tests: Zähler ohne Inhalte, ausgefallener Speicher, Tabelle; Chrome-Messung.
7. **Doku, Prüfer, Merge.**

## Review Focus

- Veraltete Lektion als «unverändert»: jede Bedingung im Task-Text, im Zweifel «geändert», `applyChecks` verlangt einen Beleg.
- Verlust von Quellen: die ursprünglichen Quellen bleiben (Regel von `applyChecks`).
- Inhalte im Zähler: gespeichert werden nur Funktionsnamen, Stufen und Zahlen.
- Ein `refresh` mit `unchanged` geht verloren (Aufräumen, Sicherung).
- Lektion mit eigenen Bildern, Abzweigungen, Website, Unterlage: nie `ifChanged`, nie im Erneuern-Dialog geprüft.

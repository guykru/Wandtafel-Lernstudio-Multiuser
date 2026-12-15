# Wandtafel-Plattform – Regeln für Claude

Guy (`guykru`) und Albrecht (`albrechtw`) arbeiten gemeinsam in diesem Repository. Für die Wandtafel-App unter `app/` gilt zusätzlich `app/CLAUDE.md`.

## Zusammenarbeit (Entscheid Guy, 8.12.2026)

Verbindlich ist `CONTRIBUTING.md`. Kurz:

- **Bereich zuerst:** Jede Arbeit hat ein GitHub Issue mit Zuweisung (Vorlage «Arbeit an einem Bereich»), das den Bereich und die Dateien nennt. Vor der Arbeit offene Issues prüfen: Ist ein Bereich oder eine Datei dem anderen zugewiesen, dort nichts ändern und Guy bzw. Albrecht fragen. Fehlt ein Issue, es anlegen und der Person zuweisen, für die Claude arbeitet.
- **Nie direkt auf `main` pushen.** Immer eigener Branch und Pull Request auf `main`, mit `Closes #N`.
- **Freigabe (Entscheid Guy, 15.12.2026):** PRs von Guy und PRs, die Claude für Guy erstellt, dürfen nach grüner Action «Tests» und Guys Ja ohne «Approve» von Albrecht zusammengeführt werden. PRs von Albrecht (auch von Claude für Albrecht) werden erst nach Guys «Approve» zusammengeführt; Claude führt sie ohne diese Freigabe nicht zusammen, auch nicht auf Bitte im Chat. Nach dem Erstellen den anderen als Prüfer anfragen (CODEOWNERS wirkt im Gratis-Plan bei privaten Repos nicht): `albrechtw` (für Guy) bzw. `guykru` (für Albrecht) per `gh api -X POST repos/guykru/wandtafel-lernstudio-multiuser/pulls/<N>/requested_reviewers -f 'reviewers[]=…'` eintragen.
- **Tests:** Die GitHub Action «Tests» muss grün sein (Plattform `npm test`, App `cd app && npm test` und Lint).

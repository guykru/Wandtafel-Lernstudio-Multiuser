# Zusammenarbeit

Guy (`guykru`) und Albrecht (`albrechtw`) arbeiten gemeinsam in diesem Repository. Der Gratis-Plan von GitHub kennt bei privaten Repositorys keinen Branch-Schutz. Deshalb gelten die folgenden Regeln als feste Abmachung. Sie gelten für beide und für jede Arbeit, die Claude (oder ein anderes Werkzeug) für einen von beiden erledigt.

## 1. Bereich zuerst zuweisen

- Jede Arbeit beginnt mit einem **Issue** (Vorlage «Arbeit an einem Bereich»). Das Issue nennt den Bereich der App und die Dateien, die sich ändern.
- Das Issue wird **zugewiesen** (Assignee). Wer zugewiesen ist, arbeitet daran; erst dann beginnt die Arbeit.
- **Niemand arbeitet an einem Bereich oder einer Datei, die gerade dem anderen zugewiesen ist.** Braucht man dort trotzdem eine Änderung, zuerst im Issue des anderen absprechen.
- Zwei Leute in derselben Datei sind die häufigste Ursache für Konflikte. Im Zweifel lieber ein Issue kleiner schneiden.
- Das Issue wird mit dem PR geschlossen (`Closes #N` im PR-Text).

### Bereiche

| Bereich | Ordner und Dateien |
|---|---|
| Wandtafel-App | `app/` (eigene `app/CLAUDE.md`) |
| Portal | `public/` |
| Gateway und Server | `server.js`, `modes/`, `lib/gateway/`, `lib/host.js`, `lib/http.js`, `lib/static.js`, `lib/user-server.js` |
| KI-Anbieter (Broker) | `lib/broker/`, `lib/app-api.js`, `lib/github-device.js`, `lib/azure-token.js` |
| Daten, Geheimnisse, Stimmen | `lib/store.js`, `lib/secrets.js`, `lib/assets.js`, `lib/speech.js`, `lib/tts.js` |
| Betrieb und Azure | `deploy/`, `Dockerfile`, `scripts/` |
| Dokumentation | `README.md`, `docs/` |
| Zusammenarbeit und Prüfung | `.github/`, `CONTRIBUTING.md`, `CLAUDE.md` |

Tests gehören zum Bereich, den sie prüfen.

## 2. Nie direkt auf `main`

- Auf `main` wird **nie direkt gepusht**, auch nicht für Kleinigkeiten.
- Jede Änderung läuft über einen eigenen **Branch** und einen **Pull Request** auf `main`.

## 3. Gegenseitig freigeben

- **Guy** (und Claude für Guy) darf seine PRs **ohne «Approve»** von Albrecht zusammenführen (Entscheid Guy, 15.12.2026). Albrecht wird weiterhin als Reviewer eingetragen und kann freigeben oder Einwände schreiben; zusammengeführt wird trotzdem erst, wenn die Tests grün sind.
- **Albrechts** PRs (auch die, die Claude für Albrecht erstellt) werden erst zusammengeführt, wenn **Guy** sie auf GitHub mit **«Approve»** freigegeben hat.
- Niemand führt Albrechts PR ohne Freigabe von Guy zusammen. Claude führt für Albrecht keinen PR ohne diese Freigabe zusammen.
- Wer den PR erstellt, trägt den anderen **von Hand als Reviewer** ein (Guy → `albrechtw`, Albrecht → `guykru`). Automatisch per CODEOWNERS geht es nicht: GitHub bietet das bei privaten Repositorys erst ab dem Plan Pro.
- Kommen nach einer Freigabe neue Commits dazu, braucht es eine neue Freigabe.

## 4. Tests müssen grün sein

- Die GitHub Action **«Tests»** (`.github/workflows/tests.yml`) läuft bei jedem PR auf `main` und prüft:
  - Plattform: `npm test` im Hauptordner
  - Wandtafel-App: dieselbe Suite wie `npm test` (auf dem Runner mit 2 statt 4 Dateien gleichzeitig) und Lint in `app/`
- Zusammengeführt wird nur, wenn die Prüfung grün ist (für alle PRs).
- Vor dem PR lokal laufen lassen: `npm test` im Hauptordner und `cd app && npm test`.

## Kurzablauf

1. Issue mit der Vorlage anlegen, Bereich und Dateien eintragen, sich zuweisen.
2. Branch anlegen, arbeiten, Tests lokal laufen lassen.
3. PR auf `main` mit `Closes #N`, den anderen von Hand als Reviewer eintragen.
4. Warten, bis die Tests grün sind; bei Albrechts PRs auch, bis Guy «Approve» gegeben hat.
5. Zusammenführen.

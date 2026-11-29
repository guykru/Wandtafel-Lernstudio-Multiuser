# Multiple Choice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Auswahlfragen pro Lektion im Reiter «Üben», nur im Modus «Lernen», von Claude einmal erzeugt und gespeichert.

**Architecture:** Reine Logik in `src/mc.js` (Auftrag, Prüfung, Erzeugen, Anzeige); Speicherung im vorhandenen Paket `extras` (Feld `quiz`); Einbindung als dritter Bereich in `src/aids-view.js`; Schalter in den Einstellungen.

**Tech Stack:** ES-Module ohne Build, `node --test` mit jsdom.

**Spec:** docs/superpowers/specs/2026-11-29-multiple-choice-design.md

## Global Constraints
- Werte von Claude und aus der Datenbank nur über `textContent`; Inhalte mit `translate="no"`.
- Kein Aufruf von Claude ausserhalb `aid("aidQuiz")`.
- Jede neue deutsche Beschriftung bekommt einen Eintrag in `src/i18n-en.js`.
- `lesson-view.js` ≤ 480, `app.js` ≤ 450 Zeilen.

## Review Focus
- Moduswechsel zu «Entdecken», während die Fragen erzeugt werden: kein Speichern, keine Anzeige.
- Antwort von Claude mit doppelten Antworten, falschem `correct`, weniger als vier Antworten.
- Lektion wird ersetzt, während der Bereich offen ist.
- Zwei Fenster erzeugen gleichzeitig.
- Tastatur: Fokus nach der Wahl und nach «Nächste Frage».

### Task 1: Prüfung und Speicherung (`cleanQuiz`, `cleanExtras`)
**Files:** Modify `src/extras.js`; Test `tests/mc.test.js`
**Interfaces — Produces:** `cleanQuiz(raw) → [{ q, options: [4], correct, why }]`; `cleanExtras(raw).quiz`; `isEmpty` berücksichtigt `quiz`; `setQuiz(extras, quiz)`.
- [ ] Test: unbrauchbare Fragen fallen weg, Kappung, vier verschiedene Antworten, `correct` 0–3
- [ ] Test: `cleanExtras` behält `quiz`; `isEmpty` ist false mit Fragen; `setQuiz` ersetzt
- [ ] Umsetzen, Tests grün, Commit

### Task 2: Auftrag und Erzeugen (`src/mc.js`)
**Interfaces — Produces:** `buildQuizPrompt({ lesson, language, clear })`, `generateQuiz(sample, { lesson, language, clear }) → quiz` (wirft `{ code: "no_sample" | "failed" | "rate_limited" | "not_granted" }`).
- [ ] Test: Auftrag rahmt den Inhalt als Material, nennt Format, Sprache; Material kann den Rahmen nicht verlassen
- [ ] Test: `generateQuiz` liefert bereinigte Fragen, Stufe «default»; unbrauchbare Antwort → `failed`
- [ ] Umsetzen, Tests grün, Commit

### Task 3: Anzeige (`renderMc` in `src/mc.js`)
**Interfaces — Produces:** `renderMc(el, quiz, { rnd, onAgain, onNew })`.
- [ ] Test: Frage n von N, vier Knöpfe gemischt, Wahl sperrt die Knöpfe, Rückmeldung in Worten mit Begründung, Ergebnis am Schluss
- [ ] Umsetzen, Tests grün, Commit

### Task 4: Einbindung (`aids-view.js`, Einstellungen, Texte, Stil)
**Interfaces — Consumes:** `aid`, `extrasOf`, `changeExtras`, `sample` aus `lessonCtx`.
- [ ] Test (App): Modus Lernen – Aufklappen erzeugt einmal, speichert in `extras`, zweites Öffnen ohne Aufruf
- [ ] Test (App): Modus Entdecken und abgeschaltet – Bereich versteckt, kein Aufruf
- [ ] Test (App): «Neue Fragen erzeugen» ersetzt die gespeicherten
- [ ] Umsetzen, ganze Suite grün, ESLint, Commit

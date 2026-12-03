# Beschriftung von Rahmen auf der Tafel – Plan

> Umsetzung durch Claude Code (Ausnahme zur Arbeitsteilung, Entscheid Guy 3.12.2026), nativ in einer Sitzung, danach unabhängiger Prüfer (Opus).

**Ziel:** Die Beschriftung eines `group` wird nie von einem Element verdeckt, die Rahmenlinie liegt nie auf einem Kasten.

**Design:** `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-design.md` (verbindlich), Mockup `docs/mockups/rahmen-beschriftung/index.html`.

**Ansatz:** Alles in `layoutScene` (`src/scene.js`), rein rechnerisch: Rahmen werden 8 px grösser, je Rahmen wird die Stelle der Beschriftung (`b.title = { x, y, room, variant }`) bestimmt; in Variante B rücken die Hindernisse dort um 26 px nach unten, bevor die Pfeile berechnet werden. `renderScene` und der Erzählmodus (`narrate-motion.js`, Landeplatz des Worts) lesen `b.title`.

## Globale Vorgaben

- Kein neues Feld im Schema, kein Prompt, keine Bewegung neu, gleiches Ergebnis bei gleicher Szene.
- `src/app.js` unter 450 Zeilen; Lint sauber; Tests warten mit `waitFor`.

## Festlegungen beim Bau (vom Design offen gelassen)

- Band: `[rowTop, rowTop + 30]` mit `rowTop = row * CELL.h`. Grundlinie der Beschriftung `rowTop + 28` (im Chrome nachmessen).
- `room` = Breite des Abschnitts minus 32 (16 px links wie festgelegt, 16 px Abstand rechts); in B damit genau «Rahmenbreite minus 32».
- Passt = `estWidth(label) * 20/24 * 0.55 <= room` (Mindestgrösse = kleinster Faktor von `fitFactor`).
- Verschachtelt: Rahmen nach Fläche aufsteigend (bei Gleichstand Reihenfolge der Szene); schon gesetzte Beschriftungen im selben Band sind Hindernisse für spätere Rahmen. In B rückt die Beschriftung rechts neben eine schon gesetzte, wenn sie sich sonst überlappen.
- B verschiebt ein Element höchstens einmal, auch wenn zwei Rahmen es betreffen.
- A: ganze Beschriftung einzeilig (keine Kürzung). B: Kürzen auf «…», ganzer Text im Tooltip (`<title>`).

## Aufgaben

### 1. Layout (`src/scene.js`, `tests/scene.test.js`)

Tests zuerst (rot sehen):
- Rahmen 8 px grösser als die Zellen-Rechtecke (x−8, y−8, w+16, h+16); Kästen unverändert.
- A: Rahmen «Header» col 1–4 row 0–1, Kasten col 1–2 row 0 → `title.variant === "A"`, `title.x === kastenRechts + 16`, Beschriftung schneidet kein Element.
- A: zwei gleich breite Lücken → die linke.
- B: oberste Reihe ganz belegt → `variant "B"`, `title.x === rahmen.x + 16`, Kästen der obersten Reihe y+26, h−26, Breite gleich; Kästen weiter unten unverändert.
- Pfeil zu einem verschobenen Kasten beginnt/endet an dessen neuem Rand.
- Gleiche Szene → gleiches Ergebnis (zweimal rechnen, `deepEqual`).
- Verschachtelt: Beschriftungen zweier Rahmen überlappen nicht.
- B: zu lange Beschriftung wird mit «…» gekürzt, `<title>` trägt den ganzen Text.

Dann umsetzen: `rectOf` mit Zuschlag für `group`; `placeTitles(boxes)` in `layoutScene`; `renderScene` setzt die Beschriftung mit `text-anchor="start"` an `b.title`.

### 2. Erzählmodus (`src/narrate-motion.js`)

Test: Landeplatz eines Rahmens = Stelle der Beschriftung (`title`), nicht mehr Mitte oben. Dann umsetzen.

### 3. Messung im echten Chrome

Alle fünf Designs, 1200 und 390 px, ruhige Modi: Beschriftung (getBBox) überlappt kein Element im Rahmen, Rahmenlinie nicht auf einem Kasten, keine Animation/Transition neu. Screenshot vorher/nachher.

### 4. Prüfer, Suite, Doku, PR

Unabhängiger Prüfer (Opus); Befunde mit Test beheben. Volle Suite zweimal, Lint. `docs/Neuerungen-3.md`, `docs/Uebergabe.md` («Zu veröffentlichen», «Offene Punkte für Guy»). Merge per PR.

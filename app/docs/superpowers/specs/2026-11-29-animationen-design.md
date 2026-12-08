# Animationen in Lektionen – Design

**Ziel:** Kleine Animationen an der Tafel und beim Üben machen Abläufe, Zustände und Mengen sichtbar. Von Guy anhand von Mockups freigegeben (Canvas «Animationen in Lektionen»), einzeln abschaltbar.

## Sechs Arten

| Kennung | Wirkung | Daten an der Zeile (`anim`) |
|---|---|---|
| flow | Paket wandert über Pfeile | `{ "type": "flow", "along": [Pfeil-ids] }` (1–4) |
| state | Kasten wechselt Zustand: Akzent, kurzes Pulsieren, neue Unterzeile | `{ "type": "state", "el": Kasten-id, "sub": "eingehängt" }` |
| swap | Vorher/Nachher: Elemente verblassen, andere erscheinen | `{ "type": "swap", "hide": [ids], "show": [ids] }` |
| zoom | Tafel zoomt auf ein Element und bleibt bis zum Ende des Schritts | `{ "type": "zoom", "el": id }` |
| count | Balken im Kasten wächst, Zahl steht als Unterzeile | `{ "type": "count", "el": Kasten-id, "to": 18, "max": 20, "unit": "Sitzungen" }` |
| feedback | Richtige Antwort leuchtet kurz auf; Häkchen eines neu gesehenen Schritts erscheint mit Bewegung | keine Daten: reine Darstellung |

## Entscheide

- Höchstens eine Animation pro Zeile; sie startet mit dem Satz. Ungültige Angaben fallen beim Prüfen der Lektion weg (`schema.js`).
- **Endzustand gilt immer:** `state`, `swap` und `count` verändern die Tafel auch ohne Bewegung (abgeschaltet, «Ruhige Darstellung», Spulen, Weiterzeichnen im nächsten Schritt). `flow` und `zoom` sind reine Bewegung.
- Abschalten läuft über Klassen am Wurzelelement (`no-anim-flow` …) und CSS; der Grundzustand jedes Elements ist der Endzustand. Damit wirken «Ruhige Darstellung» und «Bewegung reduzieren» ohne weiteren Code.
- Einstellungen → Darstellung: Hauptschalter `anim` und je ein Schalter `animFlow`, `animState`, `animSwap`, `animZoom`, `animCount`, `animFeedback`; Standard ein.
- Claude setzt `anim` beim Erzeugen (Format-Text in `generate.js`, damit auch im Task-Text). Bestehende Lektionen bleiben unverändert.
- Neue Datei `src/anim.js` (Abspielen und stilles Anwenden); `player.js` ruft sie pro Zeile, beim Spulen und für geerbte Schritte still auf.

## Nicht enthalten

Zählende Ziffern (die Zahl erscheint fertig), Animationen in Bildschritten, Bearbeiten von Animationen im Editor.

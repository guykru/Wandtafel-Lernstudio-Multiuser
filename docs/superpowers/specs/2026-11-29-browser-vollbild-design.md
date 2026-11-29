# Browser-Vollbild – Design

**Wunsch (Guy, 29.11.2026):** In der Browser-Version ein echtes Vollbild des Browsers. Entscheid: A und B.

## Ansätze
1. **Fullscreen API des Browsers, gekoppelt an den bestehenden Knopf und zusätzlich ein Knopf in der Kopfzeile (gewählt).**
2. Nur ein Hinweis auf die Tastenkombination des Browsers: kein Code, aber auch kein Knopf.
3. Eigenes Fenster öffnen: in einem eingebetteten Rahmen nicht verlässlich.

## Verhalten
- **A:** «Vollbild» in der Lektion schaltet wie bisher die ruhige Ansicht ein und zusätzlich das Browser-Vollbild. «Vollbild beenden» oder Escape beendet beides.
- **B:** Knopf «Ganzer Bildschirm» in der Kopfzeile, gilt in jeder Ansicht; der Zustand steht in `aria-pressed` und ist hervorgehoben (fester Name, damit die Kopfzeile nicht springt).
- Hat die Lektion das Browser-Vollbild selbst eingeschaltet, beendet sie es auch. War es schon über die Kopfzeile an, bleibt es beim Beenden der Lektions-Ansicht an.
- Endet das Browser-Vollbild auf anderem Weg (Escape, Browser), endet auch die Vollbild-Ansicht der Lektion.
- Erlaubt das Fenster kein Browser-Vollbild (`fullscreenEnabled` falsch, z. B. vom einbettenden Rahmen verboten) oder lehnt der Browser ab: Der Knopf in der Kopfzeile fehlt, die Lektion verhält sich wie bisher, keine Fehlermeldung.
- Einstellungen → «In diesem Fenster»: «Browser-Vollbild: verfügbar / nicht verfügbar».

## Offen
Ob der Rahmen von claude.ai Browser-Vollbild zulässt, zeigt erst die echte App.

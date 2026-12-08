# Erzählmodus: Schrift, Stimme und Tafel fliessen ineinander (30.11.2026)

Entscheid Guy: Variante D («Erzählmodus») ist Standard. Für den ruhigen Modus gilt C mit A. Jede Person kann wählen. Mockups: https://claude.ai/artifact/Fzyt3V7RzPoM2v3LmE1Rzn (Kopien unter `docs/mockups/`: `Erzaehlmodus.dc.html` = D, `Ruhig.dc.html` = C mit A, `Main.dc.html` = A).

## Ziel
Heute ist die kleinste Einheit der Satz: alle Elemente eines Satzes erscheinen am Satzanfang, Zeiger springt. Neu folgt die Tafel dem gesprochenen Wort, und Text und Tafel sind sichtbar verknüpft.

## Einstellung
Einstellungen → «Stimme und Wiedergabe» → neuer Block «Schrift, Stimme und Tafel», Feld `narration`:
- `story` – «Erzählmodus (mit Bewegung)» – **Standard**
- `calm` – «Ruhig: Satz am Kasten»
- `classic` – «Wie bisher (pro Satz)»
Wirksam: Ist «Ruhige Darstellung» an oder meldet das System «Bewegung reduzieren», wird `story` zu `calm` (Satz dazu im Block). Unbekannte Werte → `story`. Einstellung geht in Sicherung/Einlesen (Allowlist).

## Gemeinsam (story und calm)
1. **Wortgenauer Takt**: Die Wiedergabe meldet den Fortschritt innerhalb des Satzes als Wortindex.
   - Eingebaute Stimme: `boundary`-Ereignisse (charIndex → Wortindex).
   - Claude-Stimme und Stimme «aus»: Schätzung aus Satzlänge und Tempo (gleichmässig über die erwartete Dauer; kennt die Wiedergabe die echte Dauer, diese nehmen). Pause hält die Schätzung an, Fortsetzen macht weiter.
2. **Element beim Wort**: Für jedes Element in `reveal` eines Satzes sucht die App das Wort im Satz, das zu seiner Beschriftung passt (Gross/Klein egal, Satzzeichen weg; ganze Beschriftung oder ihr erstes Wort ab 4 Zeichen; Wortanfang genügt, z. B. «Benutzers» passt zu «Benutzer»). Gefunden: Element erscheint, wenn dieses Wort gesprochen wird. Nicht gefunden: wie bisher am Satzanfang. Pfeile erscheinen, sobald Anfang und Ziel sichtbar sind. `focus` wandert entsprechend mit.
3. **Verknüpfung Text ↔ Tafel**: Jedes Element mit Wort bekommt einen Farbton aus einer kleinen Palette (lesbar auf allen Designs, auch «Hell»; Kontrast ≥ 4.5:1). Das Wort im Erklärtext trägt diesen Ton und eine Unterstreichung. Zeigt Maus oder Fokus auf das Wort, wird das Element hervorgehoben und umgekehrt. Das gesprochene Wort im Erklärtext ist fett.
4. Spulen, Satzleiste, Sprung zu Schritt, Gesamtbild, Spickzettel: Endzustand wie bisher (alles des Satzes sichtbar). Kein Wort-Takt beim Spulen.

## calm (C mit A) – ohne jede Bewegung
- Der aktuelle Satz steht als Notiz auf der Tafel beim Element, von dem er handelt (letztes erschienenes Element des Satzes, sonst `focus`), mit gestrichelter Linie dorthin; gesprochenes Wort fett, verknüpfte Wörter farbig. Kein Platz unter dem Element: nächster freier Rand der Tafel. Satz ohne Element: keine Notiz. Notiz ist für Vorleser verborgen (`aria-hidden`), der Erklärtext bleibt die Quelle.
- Nummern (1, 2, 3 …) an den Elementen in der Reihenfolge ihres Erscheinens im Schritt; bleiben stehen.
- Klick (oder Enter) auf ein Element spricht den Satz, in dem es erscheint, nochmals.
- Keine Übergänge, keine Animationen.

## story (D) – mit Bewegung
- Das gesprochene Wort fliegt aus dem Erklärtext zur Beschriftung des Elements (ist der Erklärtext nicht sichtbar, z. B. Vollbild ohne Text, entfällt der Flug); im Text ist es währenddessen blass.
- Rahmen von Kästen werden als Kreidestrich gezeichnet (SVG-Strich), Pfeile vom Zeitpunkt ihres Erscheinens bis Satzende gezogen.
- Der Zeiger (Kreidestück) gleitet zum Element statt zu springen.
- Kamera: sanfter Zoom (Standard 1.35) auf das gerade erschienene Element; im letzten Satz des Schritts, am Schrittende und bei Sätzen ohne Element zurück aufs Gesamtbild. Keine Kamera, wenn der Satz eine eigene Animation `zoom` hat oder die Tafel seitlich rollt.
- Bestehende Animation `flow` (Paket) läuft über die Dauer des Satzteils ab dem Wort, nicht fix.
- Notiz und Nummern wie calm? Nein: in story keine Notiz, Nummern ja.

## classic
Verhalten wie heute.

## Nicht jetzt
Untertitel im Vollbild (B), Wort-Stichwort vom Generator (neue Lektionen liefern es später mit).

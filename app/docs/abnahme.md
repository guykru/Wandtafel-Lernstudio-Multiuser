# Abnahme V1 (Stand 28.11.2026)

| Punkt aus Spec §10 | Beleg | Status |
|---|---|---|
| Schnellversion mit 5–8 Schritten, Kreidetafel, Demo, Citrix-Vergleiche | Headless-Chrome-Lauf `tests/smoke/smoke.py` mit nachgestellter Plattform; Screenshots geprüft | geprüft mit Attrappe, in echter Umgebung offen |
| Begriff → Unterlektion auf der Landkarte | `tests/app.test.js` + Smoke-Lauf (2 Lektionen, Kante) | geprüft |
| Frage → kurze Antwort | `tests/app.test.js` (Tastatur) | geprüft; Mikrofon in echter Umgebung offen |
| «Gründlich recherchieren» → recherchierte Fassung ohne Chat | Geplanter Task real ausgelöst: Eintrag `research` → Lektion «AVD Scaling Plan», 8 Schritte, 4 Quellen (learn.microsoft.com), Status done nach ca. 3 Minuten | geprüft (echt) |
| URL → Lektion über Warteschlange | App legt Eintrag an (Test); Task-Weg für `url` nicht einzeln ausgelöst | teilweise |
| Nach Neuladen alles da | Store-Tests gegen DB-Attrappe; echte DB vom Task beschrieben und gelesen | in echter Umgebung offen |

Nicht in echter Umgebung geprüft: Claude-Stimme und ihr Takt, Mikrofon, Zustimmungsdialog für Claude, PDF-Einlesen (pdf.js aus `vendor/pdfjs/`; im Chrome mit der CSP der Seite geprüft, PR 98), Installation als Mac-App, iPad/Safari.

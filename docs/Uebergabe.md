# Wandtafel Lernstudio – Übergabe

Stand: 4.12.2026, PR 126 (Erneuern sparsamer und Verbrauchsanzeige) veröffentlicht; Abnahme nicht bestanden, Änderungsprüfung mit PR 127 abgeschaltet (Schalter `IF_CHANGED = false`). Ursache untersucht und Task-Text geschärft mit PR 129; mit PR 132 wieder eingeschaltet, erneute Abnahme bestanden (Version `1796399509-b6b2`). Dieses Dokument sagt der nächsten Sitzung, wo die Arbeit steht. Es liegt an zwei Orten mit gleichem Inhalt: `docs/Uebergabe.md` im Repository (für Claude Code) und «Wandtafel Lernstudio – Übergabe» im claude.ai-Projekt «Learning Tool» (für Chats). Wer arbeitet, ersetzt es am Ende durch den neuen Stand.

## Arbeitsteilung (Entscheid Guy, 2.12.2026)

- **Weiterentwicklung:** in Chats im Projekt «Learning Tool».
- **Prüfungen:** in Claude Code – prüfen, alle Befunde mit Tests beheben, nachprüfen lassen, per PR auf `main` zusammenführen.
- **Veröffentlichen:** nur aus einem Chat im Projekt («Veröffentliche PR N»). Claude Code trägt nach dem Merge hier unter «Zu veröffentlichen» die PR-Nummer ein.
- Einzelheiten in `CLAUDE.md`, Abschnitt «Wo die Arbeit stattfindet».

## So beginnt eine Sitzung

- **Chat:** `add_repo` mit guykru/Wandtafel-Lernstudio (Zugriff «push»), klonen nach `/home/claude/wandtafel`, `npm install`, `CLAUDE.md` und dieses Dokument lesen. Meldet `register_repo_root` einen anderen Pfad, `CLAUDE.md` direkt lesen.
- **Claude Code:** `npm install`, `CLAUDE.md` und `docs/Uebergabe.md` lesen.

## Stand

- `main` nach PR 132 (Änderungsprüfung eingeschaltet, Abnahme bestanden). Veröffentlicht ist Version `1796399509-b6b2` (PR 132).
- Tests: 2030 grün, 0 übersprungen (zwei volle Läufe), Lint sauber, `src/app.js` 446 Zeilen (Grenze 450).
- Recherche-Task `trig_01SsHqvTyHF6WwJgvdBoimss`: «Nur von Hand», Opus 5.5, Text von PR 129 (seit 4.12.2026).
- GitHub: nur noch Branch `main` (alte Branches am 2.12.2026 von Guy gelöscht); «Automatically delete head branches» ist an, Branches zusammengeführter PRs verschwinden von selbst. Sitzungen dürfen keine Branches löschen (Proxy-Sperre).

## Zu veröffentlichen

- **PR 132 (Schalter `IF_CHANGED = true`)** am 4.12.2026 aus einem Chat veröffentlicht (Version `1796399509-b6b2`): nur `src/renew-policy.js`. Tests: 2030 grün, 0 übersprungen, zwei volle Läufe; Lint sauber. **Erneute Abnahme bestanden** (Einzelheiten «Neuerungen 3», PR 132); Schalter bleibt an. Testlektion «Azure AD Connect (Testlektion)» bleibt auf der Wandtafel, Guy kann sie löschen.
- **PR 129 (Änderungsprüfung untersucht und geschärft), am 4.12.2026 aus einem Chat veröffentlicht (Version `1796399137-5a3c`); geplanter Task vorher auf den neuen Text umgestellt (Opus 5.5, «Nur von Hand»). Erneute Abnahme mit PR 132 bestanden.** Geänderte App-Datei: nur `src/store.js` (`git diff --name-only 74d9bce..<Merge von PR 129> -- src styles.css index.html vendor`). Keine neuen Berechtigungen. Tests vorher: 2020 grün, 10 übersprungen, zwei volle Läufe; Lint sauber; `src/app.js` 446 Zeilen. `IF_CHANGED` bleibt `false`.
  - **Reihenfolge:** (1) Geplanten Task `trig_01SsHqvTyHF6WwJgvdBoimss` auf den neuen Text umstellen: `node task/build-prompt.js 3f8ccbf5-6b8b-4b33-9ed9-f66226036b07`, identisch mit `task/queue-prompt.md` bis auf den Slug, **Modell Opus 5.5 mitgeben** (`claude-opus-5-5`), Zeitplan «Nur von Hand» unverändert. (2) App veröffentlichen (`src/store.js`).
  - **Danach erneute Abnahme im Chat (kostet Kontingent, Entscheid Guy):** Schalter zuerst für die Abnahme einschalten (eigener kleiner PR `IF_CHANGED = true` aus Claude Code oder dem Chat, veröffentlichen). Fälle: (a) eine eben recherchierte Lektion «Aktualisieren» → «unverändert», Lektion und Fortschritt unberührt; (b) eine zweite frische Lektion ebenso; (c) eine nachweislich veraltete Testlektion → «geändert», neu geschrieben, im Eintrag `result.changed` mit Grund (mit ArtifactData lesen, bevor die App wieder geöffnet wird: beim Start räumt sie erledigte Einträge weg; auf keinem Gerät neu öffnen oder neu laden, eine schon offene App räumt nicht weg; der Grund geht nicht in die Sicherung und wird in der App nirgends angezeigt). Unabhängiger Prüfer gegen die Quellen. Fällt (a), (b) oder (c) anders aus: Schalter wieder aus und Befund hier.
  - Nachweis in Claude Code (Nachstellung ohne Datenbank, gleicher Task-Text, Opus): Fall A zweimal «unverändert», Fall B «geändert» mit Grund. Ersetzt die echte Abnahme nicht.
- PR 127 (Änderungsprüfung abgeschaltet) am 4.12.2026 aus einem Chat veröffentlicht (Version `1796397072-5e25`): nur `src/renew-policy.js` (`IF_CHANGED = false`). Tests vorher: 2008 grün, 10 übersprungen (die Tests des eingeschalteten Zustands laufen nur mit `IF_CHANGED = true`), zwei volle Läufe; Lint sauber. Task-Text unverändert (der Absatz «"refresh" mit "ifChanged": true» bleibt im Task, die App setzt `ifChanged` aber nicht mehr).
- PR 126 (Erneuern sparsamer und Verbrauchsanzeige) am 4.12.2026 aus einem Chat veröffentlicht (Version `1796395764-1468`): 25 Dateien (`git diff --name-only 95a3f54..618f74c -- src styles.css index.html vendor`). Keine neuen Berechtigungen. Tests vorher: 2017 grün, zwei volle Läufe; Lint sauber; `src/app.js` 446 Zeilen. Geplanter Task vorher auf den neuen Text umgestellt (`node task/build-prompt.js 3f8ccbf5-6b8b-4b33-9ed9-f66226036b07`, identisch mit `task/queue-prompt.md` bis auf den Slug), Modell Opus 5.5, Zeitplan unverändert. Projekt-Dokumente angeglichen.
  - **Abnahme (Design, Abschnitt «Abnahme»), nicht bestanden:**
    - Fall A, frische Lektion «Azure Virtual Desktop Scaling Plan» (`ceb63ebb…`, um 13:44 UTC recherchiert), «Aktualisieren» um 14:54 UTC (Auftrag `564b3931…`, run `K7q2Xm9P`): Der Task hat die Lektion **ganz neu geschrieben** (10 statt 8 Schritte, 6 Quellen), ohne `result`, ohne `error`, ohne Grund. Erwartet war «unverändert». Ein unabhängiger Prüfer (Opus) hat die gespeicherten Quellen abgerufen: 5 von 5 Stichproben belegt, keine Umbenennung, Abkündigung oder Umleitung; richtig wäre «unverändert» gewesen. Die neue Fassung ist inhaltlich korrekt. Achtung: Der Auftrag hatte `length "auto"` (Einstellung), die erste Fassung entstand mit `normal`.
    - Fall B, absichtlich veraltete Testlektion «Windows Virtual Desktop (Testlektion)» (`a7c3e1d2…`, Stand 2021, «Windows Virtual Desktop», «Azure Active Directory»): korrekt neu geschrieben (10 Schritte, «Azure Virtual Desktop, früher Windows Virtual Desktop», «Microsoft Entra ID, früher Azure Active Directory», 5 Hersteller-Quellen, Stichproben belegt). Die Lektion bleibt auf der Wandtafel; Guy kann sie löschen.
    - **Entscheid Guy (4.12.2026):** Schalter aus (Design, Schritt 5), veröffentlicht mit PR 127; Claude Code untersucht und schärft den Task-Text, danach erneute Abnahme.
  - **Folge des Schalters:** «Aktualisieren» schreibt eine Lektion wie vor PR 126 ganz neu. «Alle Lektionen erneuern → Auf Stand bringen» findet keine Lektion zum Prüfen («Prüfen» gesperrt); neu schreiben geht über «Neu schreiben». Die Verbrauchsanzeige bleibt.
- Vorher: PR 123 (Recherche-Task sparsamer) am 4.12.2026 aus einem Chat veröffentlicht (Version `1796391607-6830`): `src/app.js`, `src/i18n-en.js`, `src/lesson-parts.js`, `src/map-create.js`, `src/queue-drain.js`, `src/queue-run.js`, `src/renew-all.js`, `src/task-box.js` (ermittelt mit `git diff --name-only 4e4939e..72e1cc4 -- src styles.css index.html vendor`). Keine neuen Berechtigungen. Tests vorher: 1973 grün, zwei volle Läufe; Lint sauber; `src/app.js` 449 Zeilen. Projekt-Dokumente angeglichen.
  - **Geplanter Task** `trig_01SsHqvTyHF6WwJgvdBoimss`: am 4.12.2026 vor der App auf den neuen Text umgestellt (`node task/build-prompt.js 3f8ccbf5-6b8b-4b33-9ed9-f66226036b07`, identisch mit `task/queue-prompt.md` bis auf den Slug), Modell Opus 5.5, Zeitplan «Nur von Hand» unverändert. Alter Text: Git-Stand `4e4939e`.
  - **Abnahme (Design, Abschnitt «Abnahme»):** `fire_trigger` aus dem Chat wurde verweigert; Guy hat die Läufe mit «Jetzt abarbeiten» gestartet. Themen «Azure Virtual Desktop Scaling Plan» (normal) und «FSLogix Profile Container» (lang), Profil «Citrix-Admin», Modus «clear».
    - Laufzeit alt (ein Lauf für beide): AVD 5:16, FSLogix 5:53. Neu (je ein Lauf): AVD 4:15, FSLogix 6:03. Zahl der Werkzeugaufrufe aus dem Chat nicht einsehbar; Verbrauch liest Guy in seiner Nutzungsanzeige ab.
    - Blinder Vergleich durch einen unabhängigen Prüfer (Opus): `validateLesson` überall ohne Befund; Vendor-Anteil überall 100 %; Stichproben (je 5 Aussagen) ohne falsche Aussage (je ein schwacher Punkt in alt und neu); Verständlichkeit und Tafelbilder gleichwertig.
    - AVD: neu besser bei «Aktuelle Probleme» (2 belegte statt 0), sonst gleichwertig (je 4 Quellen).
    - FSLogix: neu 8 statt 13 Quellen (Budget «lang»: 8 Seiten), alle Microsoft; issues/requirements/pitfalls je 4/8/6 wie alt; laut Prüfer kein inhaltlicher Verlust.
    - **Entscheid Guy (4.12.2026):** neuer Task-Text bleibt. Das Kriterium «Zahl der Quellen nicht kleiner» gilt nicht, wo das Budget die Seitenzahl begrenzt; massgebend ist, dass alle Aussagen belegt und die Quellen vom Hersteller sind.
    - Die zwei Vergleichslektionen mit dem alten Text wurden danach gelöscht (Entscheid Guy); die zwei neuen bleiben.
- Vorher: PR 120 (Rahmen, Teil 3: Reiter und Pfeilbeschriftung) am 3.12.2026 aus einem Chat veröffentlicht (Version `1796314429-34d5`): `src/scene.js`, `src/anim.js`, `src/narrate-board.js` und `styles.css` (ermittelt mit `git diff --name-only 7db7532..5000d74 -- src styles.css index.html vendor`). Keine neuen Berechtigungen, Task-Text unverändert. Tests vorher: 1946 grün, zwei volle Läufe; Lint sauber; `src/app.js` 449 Zeilen. Projekt-Dokumente angeglichen.
- Vorher: PR 117 (Rahmen, Teil 2, und Pfeile unter Text) am 3.12.2026 aus einem Chat veröffentlicht (Version `1796312314-22f2`): `src/scene.js`, `src/anim.js`, `src/incident.js`, `src/lesson-view.js`, `src/narrate.js`, `src/narrate-board.js` und `styles.css` (ermittelt mit `git diff --name-only 80a4ba9..a0b0f49 -- src styles.css index.html vendor`). Keine neuen Berechtigungen, Task-Text unverändert. Tests vorher: 1927 grün, zwei volle Läufe; Lint sauber; `src/app.js` 449 Zeilen. Projekt-Dokumente angeglichen.
- Vorher: PR 114 (Beschriftung von Rahmen auf der Tafel) am 3.12.2026 aus einem Chat veröffentlicht (Version `1796309149-fd8c`): `src/scene.js`, `src/narrate-board.js` und `src/narrate-motion.js` (ermittelt mit `git diff --name-only 9ee7a66..bed58a1 -- src styles.css index.html vendor`). Keine neuen Berechtigungen, Task-Text unverändert. Tests vorher: 1909 grün, zwei volle Läufe; Lint sauber; `src/app.js` 449 Zeilen. Projekt-Dokumente angeglichen.
- Vorher: PR 110 (eigene Unterlagen mit Bildern und Abzweigungen prüfen) am 3.12.2026 aus einem Chat veröffentlicht (Version `1796306647-9c03`): `src/verify.js` und `src/sync.js`. Geplanter Task `trig_01SsHqvTyHF6WwJgvdBoimss` vorher auf den neuen Text umgestellt (erzeugt mit `node task/build-prompt.js 3f8ccbf5-6b8b-4b33-9ed9-f66226036b07`, identisch mit `task/queue-prompt.md` bis auf den Slug; gegenüber PR 104 nur der Absatz `"verify"` geändert), Modell Opus 5.5, Zeitplan unverändert. Tests vorher: 1895 grün, zwei volle Läufe; Lint sauber. Projekt-Dokumente angeglichen.
- Doku am 3.12.2026 aufgeteilt: «Neuerungen 2» endet mit PR 98, ab Prüfung 16 (PR 102) steht alles in «Neuerungen 3» (`docs/Neuerungen-3.md`, Projekt-Dokument «Wandtafel Lernstudio – Neuerungen 3»). Neue Abschnitte kommen nach «Neuerungen 3» (CLAUDE.md angepasst).
- Vorher: PR 107 (Abzeichen im Kopf einer geprüften Unterlage) am 3.12.2026 aus einem Chat veröffentlicht (Version `1796305036-f2f0`): `src/verify-view.js` und `styles.css`. Tests vorher: 1883 grün, zwei volle Läufe; Lint sauber. Projekt-Dokumente angeglichen.
- Vorher: PR 104 (Recherche für eigene Unterlagen) am 3.12.2026 aus einem Chat veröffentlicht (Version `1796303900-64f9`): 20 Dateien (neu `src/verify.js`, `src/verify-view.js`; dazu 18 geänderte: 17 aus `src/` und `styles.css`), ermittelt mit `git diff --name-only da1c9d4..b387f7b -- src styles.css index.html vendor`. Keine neuen Berechtigungen. Tests vorher: 1879 grün, zwei volle Läufe; Lint sauber; `src/app.js` 449 Zeilen.
- Geplanter Task `trig_01SsHqvTyHF6WwJgvdBoimss` hat seit 3.12.2026 den neuen Text (erzeugt mit `node task/build-prompt.js 3f8ccbf5-6b8b-4b33-9ed9-f66226036b07`, identisch mit `task/queue-prompt.md` bis auf den Slug); Modell Opus 5.5, Zeitplan «Nur von Hand» unverändert. Zuerst der Task, dann die App veröffentlicht.
- Vorher: PR 102 (Version `1796300080-4042`), PR 98 (Version `1796297492-3499`). Projekt-Dokumente angeglichen.
- Noch offen: Guy liest in der echten Seite ein PDF ein und probiert bei einer Lektion aus einer Unterlage «Gründlich recherchieren». Aus dem Chat lässt sich die veröffentlichte Seite nicht bedienen.

## Auftrag an Claude Code: Paket offene Punkte (4.12.2026)

Ausnahme zur Arbeitsteilung, von Guy am 4.12.2026 entschieden: Claude Code übernimmt. Entscheid Guy zu allen offenen Punkten: «alle wie empfohlen» (Liste unten).

**Zuerst Mockups (Regel «Mockup vor sichtbarer Neuerung»):** Für die Punkte 1, 4 und 7 je ein Mockup im Stil der App (alle fünf Designs nicht nötig, Kreidetafel und Hell genügen; 1200 und 390 px), als HTML unter `docs/mockups/paket-offene-punkte/`. Guy die Mockups zeigen und auf seine Freigabe warten; erst danach diese Punkte bauen. Die Punkte 2, 3, 5 und 6 sind nicht sichtbar und dürfen sofort gebaut werden.

**Bauen:**
1. **Grund bei «geändert» bleibt erhalten:** Übernimmt die App eine neu geschriebene Lektion aus einem `refresh` mit `result.unchanged: false`, hängt sie `result.changed` (höchstens 5 Einträge, je `url`, `claim`, `finding`, Längen begrenzen, nur https-Adressen) und `checkedAt` an die Lektion (Feldname z. B. `changedReason`). Anzeige: aufklappbares Abzeichen im Kopf «neu geschrieben am TT.MM.JJJJ» mit den Gründen (Aussage, was die Quelle heute sagt, Link mit Hostname). Nicht vorgelesen, nicht im Erzählmodus. Geht mit der Sicherung mit. Englische Texte in `src/i18n-en.js`. Eine spätere neue Fassung ohne Grund entfernt das Feld.
2. **«What's new» / Release Notes immer geprüft:** Absatz «"refresh" mit "ifChanged": true» in `task/build-prompt.js`: Hat die Lektion mehr als 5 prüfbare Quellen und ist darunter eine Seite «What's new», «Release notes» oder «Known issues» (Titel oder Adresse), ist sie unter den 5 (statt der fünften in der Reihenfolge). App (`applyChecks`, Auswahl «die ersten 5») entsprechend anpassen, damit ein richtiges «unverändert» nicht abgewiesen wird. Bedingungen (1)–(4) und «Im Zweifel gilt «geändert»» bleiben wörtlich.
3. **Gezielter Start während «Jetzt abarbeiten»:** Läuft das Abarbeiten, setzt «Gründlich recherchieren», «Aktualisieren», «Nur Probleme und Praxis prüfen», Unterlage prüfen und ein neuer Website-/PDF-Auftrag nur Vorrang (`first`) und startet keinen eigenen Lauf; das Abarbeiten nimmt ihn als Nächstes. Ohne laufendes Abarbeiten wie bisher. Meldung (deutsch und englisch) z. B. «Kommt als Nächstes an die Reihe; das Abarbeiten läuft schon.»
4. **«Trotzdem neu schreiben» bleibt sichtbar,** solange im Kopf «geprüft am …, unverändert» steht (nicht nur am Tag der Prüfung). Wartet schon ein Auftrag, sagt der Knopf das wie bisher.
5. **Richtwert für Videos:** «watch» zusätzlich 1 Suche und 3 Seiten (statt 2) im Task-Text.
6. **Pause hält den Ablauf am Schrittende an** (wandernder Punkt), wie die Kreide; «Wiedergabe» setzt ihn fort. Ruhige Modi unverändert (dort gibt es keinen Ablauf).
7. **Vorschläge aus Prüfung 16:** (a) Karteikarten durchblättern: «Zurück»/«Weiter» an den Enden gedimmt und gesperrt (Fokus bleibt sinnvoll); (b) Wiederholen: nach «Gewusst» kurz anzeigen und ansagen, wann die Karte wiederkommt (ohne Bewegung in ruhigen Modi); (c) Fünf-Minuten-Runde: «Nochmals» bringt die Karte in derselben Runde wieder; (d) Probehören: Zustand «spielt …» bzw. «Stopp», bei abgelehnter Stimme ihren Namen im Hinweis. Nicht bauen: Sprachwahl bei «Neu erzeugen».

**So lassen (Entscheid Guy, nur in der Doku als entschieden vermerken):** Task-Text strenger als das Design (PR 126); «Unverändert» behält bisherige Probleme und Praxis; Dialog «Wozu?» ohne eigenes Fenster; Abweichungen der Verbrauchsanzeige; «Sofort» und «Als Nächstes an der Reihe» (PR 123); alle Grenzfälle Rahmen und Pfeilbeschriftung (PR 117, PR 120); Festlegungen Eigene Unterlagen (PR 104); Abschlusskarte «sind jetzt in der Wiederholung».

**Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan (`docs/superpowers/plans/`), Worktree, Tests zuerst (je Punkt mindestens ein Test, der vorher rot ist; Task-Text-Tests für 2 und 5), `task/queue-prompt.md` mit `node task/build-prompt.js` neu erzeugen, Darstellung im echten Chrome nachmessen (alle fünf Designs, 1200 und 390 px, ruhige Modi ohne Bewegung, Fokus und Vorleseprogramme), unabhängiger Prüfer (Subagent, Opus) mit Schwerpunkt: Lockert Punkt 2 eine Bedingung für «unverändert»? Kann Punkt 3 einen Auftrag liegen lassen? Speichert Punkt 1 fremde Inhalte unsicher? Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.

**Doku:** `docs/Neuerungen-3.md` (neuer Abschnitt mit PR-Nummer), `docs/Stand-und-Bedienung.md`, `docs/Technik-und-Verlauf.md`, `EINRICHTUNG.md` (Task-Text), «Offene Punkte für Guy» hier aufräumen (Entschiedenes als erledigt).

**Nicht in Claude Code:** geplanten Task umstellen, veröffentlichen. Nach dem Merge unter «Zu veröffentlichen» eintragen (PR-Nummer, geänderte Dateien, Task braucht neuen Text, Modell Opus 5.5) und Guy melden: «Veröffentlichen: PR N».

## Erledigt: Änderungsprüfung untersuchen (PR 129, 4.12.2026; Auftrag Guy an Claude Code)

Umgesetzt und auf `main` zusammengeführt, siehe «Neuerungen 3», Abschnitt «Änderungsprüfung untersucht und geschärft». Veröffentlichen und Abnahme stehen unter «Zu veröffentlichen». Der Auftrag lautete:

Ausnahme zur Arbeitsteilung, von Guy am 4.12.2026 entschieden: Claude Code übernimmt.

- **Anlass:** Abnahme von PR 126 nicht bestanden (siehe «Zu veröffentlichen»). Bei einer frischen, belegten Lektion hat der Task mit `ifChanged: true` die Lektion ganz neu geschrieben statt «unverändert» abzulegen; laut unabhängigem Prüfer stimmten alle Stichproben mit den Quellen überein. Der Schalter `IF_CHANGED` ist seit PR 127 aus.
- **Ziel:** Ursache finden (nicht raten) und den Absatz «"refresh" mit "ifChanged": true» in `task/build-prompt.js` so schärfen, dass eine unveränderte Lektion zuverlässig «unverändert» ergibt, ohne eine Bedingung für «unverändert» zu lockern (Design, «Nicht offen»). Mögliche Ursachen zum Prüfen: Der Absatz steht als eigener Punkt neben «"research" und "refresh"» und wird überlesen; «Im Zweifel gilt «geändert»» greift zu früh; abweichende Länge des Auftrags (`length "auto"` gegenüber der ersten Fassung mit `normal`) verleitet zum Neuschreiben; kein Pflichtfeld für den Grund.
- **Vorschlag zum Prüfen:** Bei «geändert» einen Grund im Eintrag verlangen (z. B. Feld `changed` mit Quelle und Aussage), damit eine Abnahme das Urteil nachvollziehen kann; nur Felder, die der Task schon schreiben darf, oder die Liste der erlaubten Felder bewusst erweitern (Sicherheitsregel, Prüfer).
- **Vorgehen:** Superpowers wie in `CLAUDE.md`, Tests zuerst (Task-Text), unabhängiger Prüfer (Opus), volle Suite zweimal grün, Merge per PR. Schalter **nicht** selbst wieder einschalten; das geschieht erst nach einer bestandenen Abnahme im Chat (zwei Fälle wie oben, dazu eine zweite frische Lektion).
- **Nicht in Claude Code:** Task umstellen, veröffentlichen, Abnahme. Nach dem Merge hier eintragen und Guy melden: «Veröffentlichen: PR N».

## Erledigt: Erneuern sparsamer und Verbrauchsanzeige (PR 126, 4.12.2026; Auftrag Guy an Claude Code)

Umgesetzt und auf `main` zusammengeführt, siehe «Neuerungen 3», Abschnitt «Erneuern sparsamer und Verbrauchsanzeige». Veröffentlichen und Abnahme stehen unter «Zu veröffentlichen». Der Auftrag lautete:

Ausnahme zur Arbeitsteilung, von Guy am 4.12.2026 entschieden: Dieses Vorhaben setzt **Claude Code** um, nicht ein Chat. Das Design ist in einem Chat entstanden. Bedingung von Guy: **kein Qualitätsverlust; Opus 5.5 bleibt.**

- **Skizzen: freigegeben** (Guy in Claude Code, 4.12.2026).
- **Grundlage:** `docs/superpowers/specs/2026-12-04-erneuern-sparsamer-design.md` (verbindlich), baut auf PR 123 auf.
- **Kurz:** (1) **Änderungsprüfung:** Ein `refresh` mit `"ifChanged": true` prüft zuerst die gespeicherten Quellen der Lektion und sucht nach Neuem. Hat sich nichts geändert, schreibt der Task keine Lektion, sondern legt ein Ergebnis im Auftrag ab (wie `check`); die App übernimmt es über `applyChecks` und setzt `confirmedAt`. Im Zweifel gilt «geändert» und die Lektion wird wie heute ganz neu geschrieben. (2) **«Alle Lektionen erneuern»** fragt, wozu: «Auf Stand bringen» (neu, Standard, überspringt kürzlich geprüfte: 30 Tage bei Cloud-Themen, sonst 180) oder «Neu schreiben» (wie heute). (3) **Verbrauchsanzeige** in den Einstellungen: zählt je Funktion Aufrufe und Zeichen, nur Summen, keine Inhalte, auf dem Gerät.
- **Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan (`docs/superpowers/plans/`), Worktree, Tests zuerst (mindestens: Task-Text enthält jede Bedingung für «unverändert» und «im Zweifel geändert»; `applyChecks` übernimmt ein `unchanged`-Ergebnis, ohne `steps`, `asOf`, Fortschritt oder Karten zu ändern; `ifChanged` nur bei belegten Lektionen mit Hersteller- oder Wissenschaftsquelle; Auswahl und Zahlen im Erneuern-Dialog; Zähler speichert nie Inhalte und überlebt einen ausgefallenen Browser-Speicher; Texte deutsch und englisch), Darstellung im echten Chrome nachmessen (alle fünf Designs, 1200 und 390 px, Tabelle im Baum der Barrierefreiheit), unabhängiger Prüfer (Subagent, Opus) mit Schwerpunkt: Kann eine veraltete Lektion als «unverändert» durchgehen? Verliert eine Lektion Quellen? Speichert die Anzeige Inhalte? Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.
- **Doku:** `docs/Neuerungen-3.md` (neuer Abschnitt mit PR-Nummer), `docs/Stand-und-Bedienung.md`, `docs/Technik-und-Verlauf.md`, `EINRICHTUNG.md` (neuer Task-Text), englische Texte in `src/i18n-en.js`.
- **Nicht in Claude Code:** den geplanten Task ändern oder starten, veröffentlichen, die Abnahme. Nach dem Merge unter «Zu veröffentlichen» eintragen: PR-Nummer, geänderte Dateien, dass der Task den neuen Text braucht (Modell Opus 5.5 mitgeben), und dass **zuerst PR 123 abgenommen und veröffentlicht** sein muss. Guy melden: «Veröffentlichen: PR N».
- **Offene Fragen:** nicht selbst entscheiden, was das Design unter «Nicht offen» nennt; hier unter «Offene Punkte für Guy» melden.

## Erledigt: Recherche-Task sparsamer (PR 123, 4.12.2026; Auftrag Guy an Claude Code)

Umgesetzt und auf `main` zusammengeführt, siehe «Neuerungen 3», Abschnitt «Recherche-Task sparsamer». Veröffentlichen und Abnahme stehen unter «Zu veröffentlichen». Der Auftrag lautete:

Ausnahme zur Arbeitsteilung, von Guy am 4.12.2026 entschieden: Dieses Vorhaben setzt **Claude Code** um, nicht ein Chat. Das Design ist in einem Chat entstanden und freigegeben. Bedingung von Guy: **Die Qualität der Lektionen bleibt gleich gut oder wird besser; Opus 5.5 bleibt.**

- **Grundlage:** `docs/superpowers/specs/2026-12-04-task-sparsamer-design.md` (verbindlich).
- **Kurz:** Jeder Lauf des geplanten Tasks braucht zu viel Nutzung. Neu: (1) Der Task bearbeitet **einen Auftrag pro Lauf** (leerer Verlauf je Auftrag); die App startet bei «Jetzt abarbeiten» Lauf um Lauf, ein Einzelstart aus einer Lektion setzt `"first": true` und startet einen Lauf; `"first"` gilt für alle types, «url und pdf zuletzt» entfällt. (2) **Schlankes Protokoll:** einmal reservieren, einmal zurücklesen, einmal vor dem Speichern prüfen. (3) **Recherche mit Budget:** erst planen, gezielt lesen, Richtwerte für Suchen und Seiten; fehlt ein Beleg, darf der Task bis zum Anderthalbfachen weitersuchen («Qualität geht vor»). Modell, Quellenregeln, Lektionsformat und Sicherheitsregeln bleiben unverändert.
- **Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan (`docs/superpowers/plans/`), Worktree, Tests zuerst (mindestens: Task-Text enthält jede Festlegung und keine Regel zum Mehrfach-Lauf mehr; «Jetzt abarbeiten» startet nach jedem erledigten Auftrag den nächsten Lauf, nie zwei gleichzeitig, hört bei Stillstand und an der Obergrenze auf; Einzelstart setzt `"first"` auch bei `url` und `pdf`; Meldungen deutsch und englisch), `task/queue-prompt.md` mit `node task/build-prompt.js` neu erzeugen, unabhängiger Prüfer (Subagent, Opus) mit Schwerpunkt: geht eine Schutzregel verloren (zwei Läufe, gelöschte Lektion, eigene Bilder, Vertraulichkeit bei `pdf` und `verify`, Schreibrechte)? Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.
- **Doku:** `docs/Neuerungen-3.md` (neuer Abschnitt mit PR-Nummer), `docs/Stand-und-Bedienung.md` (Abschnitt «Recherche und Warteschlange»), `docs/Technik-und-Verlauf.md` («Geplanter Task»), `EINRICHTUNG.md` (neuer Task-Text), englische Texte in `src/i18n-en.js`.
- **Nicht in Claude Code:** den geplanten Task ändern oder starten, veröffentlichen, die Abnahme mit Vergleich. Nach dem Merge hier unter «Zu veröffentlichen» eintragen: PR-Nummer, geänderte Dateien, und dass der Task `trig_01SsHqvTyHF6WwJgvdBoimss` den neuen Text aus `task/queue-prompt.md` braucht (Modell Opus 5.5 mitgeben). Guy melden: «Veröffentlichen: PR N».
- **Reihenfolge beim Veröffentlichen:** erledigt am 4.12.2026 (siehe «Zu veröffentlichen»).
- **Offene Fragen:** nicht selbst entscheiden, was das Design unter «Nicht offen» nennt; hier unter «Offene Punkte für Guy» melden.

## Erledigt: Rahmen, Teil 3: Reiter und Pfeilbeschriftung (PR 120, 3.12.2026; Auftrag Guy an Claude Code)

Umgesetzt und auf `main` zusammengeführt, siehe «Neuerungen 3», Abschnitt «Rahmen, Teil 3: Reiter und Pfeilbeschriftung». Der Auftrag lautete:

Ausnahme zur Arbeitsteilung, von Guy am 3.12.2026 entschieden: Dieses Vorhaben setzt **Claude Code** um, nicht ein Chat. Mockup und Design sind in einem Chat entstanden und freigegeben.

- **Grundlage:** `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-3-design.md` (verbindlich), Mockup `docs/mockups/rahmen-beschriftung/teil3.html` (Punkte 2 und 3; Punkt 1 nicht übernommen).
- **Kurz:** (1) Findet ein innerer Rahmen keine Lücke, steht seine Beschriftung als Reiter auf seiner oberen Linie (Linie hinter dem Text unterbrochen); keine zweite Titelzeile, Kästen rücken höchstens einmal. (2) Passt eine Pfeilbeschriftung nicht mittig auf den Pfeil, steht sie bei waagrechten Pfeilen knapp über den Kästen mittig über der Lücke, bei senkrechten rechts daneben; sie berührt nie ein Element. Pfeile hinter gefüllten Kästen bleiben (Entscheid Guy).
- **Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan (`docs/superpowers/plans/`), Worktree, Tests zuerst (je Punkt mindestens ein Test, der vorher rot ist), Darstellung im echten Chrome nachmessen (alle fünf Designs, 1200 und 390 px, ruhige Modi ohne Bewegung, Erzählmodus mit Bewegung, Spickzettel-Druck; Tafeln aus PR 117 und neu: doppeltes B, drei Ebenen, nahe Kästen waagrecht und senkrecht; keine Beschriftung überlappt ein Element, Kästen der obersten Reihe mindestens so hoch wie nach einmaligem Rücken), unabhängiger Prüfer (Subagent, Opus), Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.
- **Doku:** `docs/Neuerungen-3.md` (neuer Abschnitt mit PR-Nummer); die offenen Punkte zu PR 117 unten nachführen.
- **Nicht in Claude Code:** veröffentlichen. Nach dem Merge hier unter «Zu veröffentlichen» PR-Nummer und geänderte Dateien eintragen und Guy melden: «Veröffentlichen: PR N». Der Task-Text ändert sich nicht.
- **Offene Fragen:** nicht selbst entscheiden, was das Design nicht regelt und sichtbar ist; hier unter «Offene Punkte für Guy» melden.

## Erledigt: Rahmen, Teil 2, und Pfeile über Text (PR 117, 3.12.2026; Auftrag Guy an Claude Code)

Umgesetzt und auf `main` zusammengeführt, siehe «Neuerungen 3», Abschnitt «Rahmen, Teil 2, und Pfeile unter Text». Der Auftrag lautete:

Ausnahme zur Arbeitsteilung, von Guy am 3.12.2026 entschieden: Dieses Vorhaben setzt **Claude Code** um, nicht ein Chat. Mockup und Design sind in einem Chat entstanden und freigegeben.

- **Grundlage:** `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-2-design.md` (verbindlich), Mockup `docs/mockups/rahmen-beschriftung/teil2.html` (Punkte 2 bis 4; Punkt 1 nicht übernommen), Fehlerbild `docs/mockups/rahmen-beschriftung/fehler-pfeil-ueber-text.png`.
- **Kurz:** (1) Innere Rahmen sind Hindernis für die äussere Beschriftung; ohne Lücke rückt der innere Rahmen samt Inhalt nach unten. (2) Verschachtelte Rahmen je Ebene 6 px weiter innen, Linien fallen nie zusammen, nie auf einem Kasten. (3) In B rücken nur Elemente, die ganz im Rahmen liegen. (4) Pfeile laufen nicht mehr durch Text: Texte liegen über den Pfeillinien und haben einen Rand in Tafelfarbe (Halo). Die kleine gekürzte Beschriftung in B bleibt (Entscheid Guy).
- **Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan (`docs/superpowers/plans/`), Worktree, Tests zuerst (je Punkt mindestens ein Test, der vorher rot ist; Punkt 4: Reihenfolge im SVG und Halo-Klasse), Darstellung im echten Chrome nachmessen (alle fünf Designs, 1200 und 390 px, ruhige Modi ohne Bewegung, Erzählmodus mit Bewegung, Spickzettel-Druck; keine Beschriftung überlappt ein Element, keine Pfeillinie läuft sichtbar durch Text, keine Rahmenlinie auf einem Kasten oder auf einer anderen Rahmenlinie), unabhängiger Prüfer (Subagent, Opus), Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.
- **Doku:** `docs/Neuerungen-3.md` (neuer Abschnitt mit PR-Nummer); die offenen Punkte zu PR 114 unten nachführen.
- **Nicht in Claude Code:** veröffentlichen. Nach dem Merge hier unter «Zu veröffentlichen» PR-Nummer und geänderte Dateien eintragen und Guy melden: «Veröffentlichen: PR N». Der Task-Text ändert sich nicht.
- **Offene Fragen:** nicht selbst entscheiden, was das Design nicht regelt und sichtbar ist; hier unter «Offene Punkte für Guy» melden.

## Erledigt: Beschriftung von Rahmen auf der Tafel (PR 114, 3.12.2026; Auftrag Guy an Claude Code)

Umgesetzt und auf `main` zusammengeführt, siehe «Neuerungen 3», Abschnitt «Beschriftung von Rahmen auf der Tafel». Der Auftrag lautete:

Ausnahme zur Arbeitsteilung, von Guy am 3.12.2026 entschieden: Dieses Vorhaben setzt **Claude Code** um, nicht ein Chat. Mockup und Design sind in einem Chat entstanden und freigegeben (Variante A, Rückfall B).

- **Grundlage:** `docs/superpowers/specs/2026-12-03-rahmen-beschriftung-design.md` (verbindlich) und `docs/mockups/rahmen-beschriftung/index.html` (Mockup).
- **Kurz:** Die Beschriftung eines gestrichelten Rahmens (`group`) wird heute oben mittig gesetzt und von Kästen darin verdeckt; die Rahmenlinie liegt auf den Kästen. Neu: Rahmen 8 px ausserhalb seiner Zellen; Beschriftung linksbündig in der breitesten freien Lücke oben im Rahmen (A); passt sie nirgends, oben links und die Elemente der obersten Reihe rücken 26 px nach unten (B, in `layoutScene`).
- **Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan (`docs/superpowers/plans/`), Worktree, Tests zuerst (`tests/scene.test.js`: Lücke gefunden, Rückfall B, Rahmen 8 px grösser, Pfeile folgen den verschobenen Kästen, gleiche Szene gleiches Ergebnis), Darstellung im echten Chrome nachmessen (alle fünf Designs, 390 px, ruhige Modi ohne Bewegung; Beschriftung überlappt kein Element), unabhängiger Prüfer (Subagent, Opus), Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.
- **Doku:** `docs/Neuerungen-3.md` (neuer Abschnitt mit PR-Nummer). Bedienung ändert sich nicht.
- **Nicht in Claude Code:** veröffentlichen. Nach dem Merge hier unter «Zu veröffentlichen» PR-Nummer und geänderte Dateien eintragen und Guy melden: «Veröffentlichen: PR N». Der Task-Text ändert sich nicht.
- **Offene Fragen:** nicht selbst entscheiden, was das Design nicht regelt und sichtbar ist; hier unter «Offene Punkte für Guy» melden.

## Hinweise für Prüfungen

- Browser-Harness für Messungen (nicht im Repository): Python-Playwright mit `channel="chrome"`, lokaler Server aus dem Repository, `index.html` ausliefern, `window.claude` per Init-Script durch Attrappen für Datenbank, Claude und Stimme ersetzen, je Bild z. B. `getComputedStyle(ptr).transform` und `scrollLeft` aufzeichnen.
- Prüfung 15 hat Browser-Vollbild und «Ablauf abspielen» gemessen, Prüfung 16 dazu 390 px mit 6-fach gedrosselter CPU und den Baum der Barrierefreiheit (CDP). Weiterhin nicht gemessen: Systemstimme, echte Touch-Geräte, echte Vorleseprogramme.
- Lehre aus Prüfung 16: Fokus-Korrekturen im echten Chrome nachmessen; jsdom setzt den Fokus auch in verborgenen Bereichen und übersetzt nicht.
- Messskripte von Prüfung 15 (nicht im Repository): Menü «Mehr» über 600–1300 px, Ablauf-Punkt im Rahmen bei 390 px, keine Bewegung in der Pause bzw. in den ruhigen Modi.

## Offene Punkte für Guy

- **Entscheid Guy 4.12.2026: alle Punkte unten wie empfohlen** (siehe «Auftrag an Claude Code: Paket offene Punkte»). Noch bei Guy: vier Claude-Stimmen probehören; Testlektionen «Azure AD Connect» und «Windows Virtual Desktop» löschen.
- **Grund bei «geändert» geht verloren (Abnahme PR 132):** Die offene App räumt erledigte Einträge auch ohne Neuladen weg; `result.changed` war nach Fall (c) nicht mehr lesbar. Vorschlag: den Grund beim Übernehmen an die Lektion hängen (z. B. `changedReason`, im Kopf «neu geschrieben am …, weil …» oder nur in der Sicherung). Entscheid offen.
- **Änderungsprüfung (PR 129) – Entscheid Guy 4.12.2026 («wie empfohlen»):** Lesart «am selben Ort» bleibt; Hinweis nur im Suchtreffer bleibt so; «What's new» immer unter den 5 Quellen: erst nach der Abnahme (offen); Scaling-Plan-Lektion nicht für die Abnahme verwendet. Ursprüngliche Meldung:
  - **Lesart «am selben Ort»:** Der Task zählt eine Seite unter einem neuen Pfad als «am selben Ort», wenn dort derselbe Artikel mit demselben Titel zum selben Produkt steht (Microsoft Learn verschiebt Seiten so, z. B. `autoscale-scaling-plan` → `autoscale-create-assign-scaling-plan`). Das ist eine Lesart von Bedingung (1), keine neue Regel; ob der Inhalt noch stimmt, prüft weiterhin Bedingung (2). Einverstanden, oder soll jeder neue Pfad «geändert» bedeuten (dann endet eine solche Lektion immer neu geschrieben)?
  - **Hinweis nur im Suchtreffer:** Bis zum Urteil darf der Task keine weitere Seite abrufen. Ein Hinweis auf eine Änderung, der nur im Ausschnitt eines Suchtreffers einer unzulässigen Seite steht (in der Nachstellung: eine Drittseite behauptete «Dynamic autoscaling ist allgemein verfügbar», Microsoft sagt «Preview»), ist kein Anlass. Steht er auf einer Herstellerseite, gilt er als Anlass («geändert»).
  - **Sechste Quelle:** Bei mehr als 5 Quellen prüft der Task die ersten 5; im Fall A blieb so «What's new» ungelesen. Soll eine Seite «What's new» oder «Release Notes» unter den gespeicherten Quellen immer dabei sein (innerhalb der 5)?
  - **Fall A möglicherweise selbst veraltet:** Die Lektion «Azure Virtual Desktop Scaling Plan» nennt Dynamic Autoscale «Preview». Ein Microsoft-Blog (Tech Community, 8.7.2026) meldet «Enhanced host pool management … generally available» mit Dynamic Autoscale; Microsoft Learn (Stand 4.11.2026) sagt weiterhin «preview». Ein Nachstellungslauf fand den Blog und urteilte darum zu Recht «geändert». Für die Abnahme eine andere frische Lektion als Fall (a) nehmen, oder bei Fall A «geändert» mit diesem Grund als richtig werten.
  - **Zwei Läufe gleichzeitig:** Fall A lief noch, als Fall B startete (beide über «Aktualisieren» mit `first`). Siehe offene Frage zu PR 123 («Gezielte Starts während «Jetzt abarbeiten»»).

- **Erneuern sparsamer (PR 126), vom Design nicht geregelt oder knapp darüber – bitte entscheiden:**
  - **Task-Text strenger als das Design** (Befund des Prüfers; nur Verschärfungen, nichts gelockert): geprüft werden die Quellen der Schritte (ohne Prüf-Quellen), bei mehr als 5 die ersten 5 in `sources` (eindeutig; «die wichtigsten» liesse sich nicht bestimmen); ein gescheiterter Abruf zählt als «nicht erreichbar» (also «geändert»); mindestens 1 Suche (das Design sagt nur «höchstens 2»). Einverstanden?
  - **«Unverändert» behält mehr als «Nur Probleme und Praxis prüfen»:** Bringt das Ergebnis weniger als 2 Voraussetzungen oder häufige Fehler, bleiben die bisherigen; ohne neue Probleme bleiben die bisherigen «Aktuelle Probleme» (sonst hätten 2 Suchen eine gute Lektion ausgedünnt). Ein inzwischen gelöstes Problem kann so stehen bleiben, bis die Lektion neu geschrieben wird.
  - **«Trotzdem neu schreiben»** erscheint direkt nach der Prüfung und zusätzlich, wenn die Lektion am Tag der Prüfung geöffnet wird (sonst wäre der Knopf nach «Auf Stand bringen» oder bei geschlossener Lektion nie zu sehen). Danach schreibt «Aktualisieren» wieder mit Änderungsprüfung; ganz neu nur über den Knopf oder «Alle Lektionen erneuern → Neu schreiben». Vorschlag des Prüfers: den Knopf zeigen, solange «geprüft am …, unverändert» im Kopf steht (nicht nur am Tag der Prüfung). Gewünscht?
  - **Dialog «Wozu?» knapp über der Skizze:** Er nennt neben «kürzlich geprüft», «ohne Recherche» und «mit eigenen Bildern» auch «ohne Hersteller- oder Wissenschaftsquelle», «aus eigenen Unterlagen oder Websites», «mit eigenen Abzweigungen», «schon in der Warteschlange» und «entsteht gerade» (je nur, wenn es vorkommt). Er ist kein eigenes Fenster, sondern Teil des Kastens in den Einstellungen; darum gibt es kein [Abbrechen], «Prüfen» legt die Aufträge direkt an.
  - **Verbrauchsanzeige:** Die Summe «ca. Tokens» wird aus den Gesamtzeichen gerechnet und kann um 1 k von der Summe der gerundeten Zeilen abweichen. Eine Frage zählt zweimal (erst «Tafel-Antwort», dann «Frage»): so ruft die App Claude tatsächlich auf.

- **Recherche-Task sparsamer (PR 123), vom Design nicht geregelt oder im Widerspruch – bitte entscheiden:**
  - **Richtwert für Videos zu knapp:** «watch» erlaubt bis zu 3 Links, die der Task geöffnet hat; der Richtwert ist 1 Suche und 2 Seiten, und «Qualität geht vor» gilt dafür nicht. So sind meist höchstens 2 Links möglich. Vorschlag des Prüfers: 3 Seiten für «watch». Nicht geändert (andere Richtwerte sind nicht offen).
  - **«Alle Lektionen erneuern → Sofort»:** Das Design nennt diesen Weg für «Lauf um Lauf». «Sofort» erzeugt aber Schnellversionen im Fenster, ohne Task. Umgesetzt ist es darum bei «Über die Warteschlange» (startet das Abarbeiten statt eines einzelnen Laufs; die Rückfrage sagt «ein Auftrag pro Lauf»).
  - **Gezielte Starts während «Jetzt abarbeiten»:** «Gründlich recherchieren» u. ä. starten wie bisher sofort einen eigenen Lauf, auch wenn das Abarbeiten gerade einen Lauf hat. Zwei Läufe gleichzeitig sind dann möglich (aus zwei verschiedenen Auslösern); das Eigentums-Protokoll verhindert doppeltes Schreiben. Das Abarbeiten selbst startet nie einen zweiten. Soll ein gezielter Start während des Abarbeitens nur Vorrang setzen und keinen Lauf starten?
  - **«Als Nächstes an der Reihe»** steht jetzt auch bei neuen Website- und PDF-Aufträgen (Vorrang), auch wenn der Sofortstart scheiterte; bei «Nur von Hand» wartet der Auftrag dann auf «Jetzt abarbeiten» (wie bisher bei Aufträgen aus einer Lektion).
  - **Task-Text kaum kürzer** (36 819 statt 36 823 Zeichen): Die neuen Budget-Regeln und die Schutzsätze brauchen Platz. Die Einsparung kommt aus einem Auftrag pro Lauf (leerer Verlauf) und weniger Lese-Aufrufen; sie zeigt erst die Abnahme. Dafür liest jeder Lauf den Task-Text neu.
  - **Restrisiko:** Braucht ein Lauf mehr als rund 3,5 Minuten, bis er sichtbar reserviert, und hat inzwischen ein anderer Lauf einen Auftrag erledigt, kann das Abarbeiten einen zweiten Lauf starten (Eigentums-Protokoll schützt).

- **Rahmen, Teil 3 (PR 120), vom Design nicht geregelt oder im Widerspruch – bitte entscheiden:**
  - **Kästen rücken doch weiter als 26 px:** Ein zentrierter Reiter braucht rund 12 px über und unter der Linie. Er darf die äussere Beschriftung und die Kästen nicht berühren. Darum rückt die innere Linie unter die äussere Beschriftung, der Inhalt unter den Reiter (wie im Mockup, dort Kasten bei y 58). Das Design sagt «dafür rückt nichts nach unten», der Auftrag verlangt Kästen «mindestens so hoch wie nach einmaligem Rücken» (80 px). Gebaut: doppelter Fall 56 px (vorher 48), drei Ebenen 30 px (vorher 16), vier Ebenen 4 px, fünf Ebenen negativ (vorher −16). Mehr Höhe geht nur, wenn der Reiter neben der äusseren Beschriftung steht oder die Zeile wächst.
  - **Symbol in niedrigen Kästen:** Passt es nicht, wird es kleiner (unter 16 px entfällt es), statt über den Kasten zu ragen. Betrifft auch bestehende Lektionen mit B (Kästen 80 px): zweizeiliger Name ohne Unterzeile 24 statt 30 px; zweizeiliger Name mit Unterzeile ohne Symbol (vorher stand die Unterzeile unter dem Kasten).
  - **Geschwister-Rahmen ungleich:** Liegt nur einer von zwei inneren Rahmen unter der äusseren Beschriftung, rückt nur seine Linie; die Kästen derselben Reihe sind dann verschieden hoch (z. B. 56 und 68 px).
  - **Pfeilbeschriftung in dicht belegtem Raster (Grenze):** Zwischen zwei Reihen sind 24 px frei; über oder unter den Kästen braucht die Beschriftung mit 8 px Abstand 32 px. Sind die Nachbarreihen belegt, bleibt sie wie bisher in der Mitte auf den Kästen (im Chrome gemessen). Mit kleinerem Abstand (0 statt 8 px) wären die meisten Fälle lösbar, aber eng.
  - **Pfeilbeschriftung weit vom Pfeil:** Bei diagonalen Pfeilen oder Pfeilen von einem hohen Rahmen steht sie über/unter den Kästen bzw. dem ganzen Rahmen, bis 150 px vom Pfeil entfernt.
  - **Beschriftung «unter den Kästen»** kann auf Notizen unter Kästen fallen (Störfall, Nachbau, veraltete Stelle); diese sind keine Hindernisse.
  - **Kreuzende Rahmen:** Zwei Reiter können auf derselben Linie stehen (ohne Überlappung); der Halo unterbricht dort auch die fremde Linie.
  - **Symbole und Texte** zählen für die Pfeilbeschriftung mit der ganzen Zelle; sie weicht darum öfter aus als nötig.

- **Rahmen, Teil 2 (PR 117):** «Doppeltes B» und «Pfeilbeschriftung auf Kästen» mit PR 120 umgesetzt (siehe oben). Entscheid Guy 3.12.2026 (Mockup Teil 3): «Doppeltes B» und «Pfeilbeschriftung auf Kästen» setzt der Auftrag «Rahmen, Teil 3» um; «Pfeile hinter gefüllten Kästen» bleibt so; die übrigen Punkte bleiben offen. Ursprüngliche Meldung:
  - **Doppeltes B macht Kästen niedrig:** Braucht der äussere Rahmen B und danach auch der innere (beide beginnen oben links, keine Lücke), stehen zwei Beschriftungen übereinander. Die Kästen der obersten Reihe werden dann 48 statt 80 px hoch; Symbol und Unterzeile ragen hinaus und das Symbol kann die innere Beschriftung berühren. Bei drei Ebenen nur noch 16 px. Möglich: Mindesthöhe (dann Beschriftung kürzen oder daneben), oder die Zeile wächst.
  - **Ab drei inneren Ebenen an derselben Kante** wird der Abstand der Linien kleiner als 3 px (6/K; bei vier Ebenen 2 px), der innerste Rahmen kann sehr niedrig werden.
  - **Pfeile hinter gefüllten Kästen:** Pfeile liegen jetzt zuunterst. Läuft ein Pfeil durch einen anderen Kasten (modern, slate, paper), verdeckt dessen Füllung das Stück; a→c sieht dann wie a→b und b→c aus. Vorher lag der Pfeil über dem Kasten.
  - **Pfeilbeschriftung auf Kästen:** Sie steht in der Mitte des Pfeils und ragt bei nahen Kästen in diese hinein (schon vorher). Ihr Halo hat die Tafelfarbe und zeigt auf gefüllten Kästen einen schwachen Rand; liegt sie auf Höhe eines Kastennamens, deckt der Halo Teile davon ab.
  - **Teilweise überlappende Rahmen** (nicht verschachtelt) sind füreinander weder Hindernis noch eingerückt: Linie kann durch die Beschriftung laufen, Linien können zusammenfallen.
  - **Kasten quert einen Rahmen:** Die Rahmenlinie schneidet ihn (wie bisher; in Designs ohne Füllung sichtbar).
  - **fleXunite:** Halo in der Randfarbe des Verlaufs (#0B1006); in der helleren Tafelmitte (#17230B) ein schwacher dunkler Rand um Texte.
  - **Text in einem getönten Rahmen** (Störfall «chk-bad»): Kästen ohne Füllung (Kreide, fleXunite) haben den Halo der Tafel auf der leicht getönten Rahmenfläche.

- **Beschriftung von Rahmen (PR 114):** erledigt. Entscheid Guy 3.12.2026: «Gekürzte Beschriftung in B sehr klein» bleibt so; die drei übrigen Punkte mit PR 117 umgesetzt (äussere Beschriftung nie im inneren Rahmen, Linien getrennt, teilweise im Rahmen bleibt stehen). Ursprüngliche Meldung:
  - **Gekürzte Beschriftung in B sehr klein:** Gekürzt wird so weit, dass der Text bei der Mindestgrösse passt (wie die Schwelle für A). In einem Rahmen über eine Spalte steht dann z. B. «Ein sehr langer Name für e…» in rund 12 px (Kreide) bzw. 9 px (übrige Designs). Alternative: stärker kürzen, damit die Schrift grösser bleibt.
  - **Äussere Beschriftung im inneren Rahmen:** Beginnen innerer und äusserer Rahmen in derselben Reihe, kann die äussere Beschriftung in einer Lücke innerhalb des inneren Rahmens stehen und über dessen senkrechte Linie laufen (Rahmen sind laut Design keine Hindernisse). Beispiel: «Netzwerk-Zone DMZ  Rechenzentrum Zürich» nebeneinander; bei drei Rahmen ineinander stehen alle drei Beschriftungen im innersten Rahmen. Sie überlappen nicht, aber die Zuordnung ist schwer zu erkennen.
  - **Linien gleich beginnender Rahmen fallen zusammen** (beide 8 px ausserhalb derselben Zelle).
  - **Teilweise im Rahmen:** Ein Kasten, der nur teilweise waagrecht im Rahmen liegt, gilt als Hindernis und rückt in B mit.

- **Eigene Unterlagen prüfen (PR 104), nicht im Design geregelt, so umgesetzt – bitte bestätigen oder ändern:**
  - Ausgeblendete Stellen bleiben im Kopf sichtbar («(ausgeblendet)», «Wieder einblenden») und zählen in «N Stellen veraltet» mit; Schrittliste, Kasten, Spickzettel und Wandtafel («N veraltet») lassen sie weg.
  - Datum im Abzeichen im Format der App («geprüft am 03.12.2026»).
  - Der Auftrag trägt kein `topic`; die Warteschlange zeigt «Unterlage prüfen: <Titel>» aus der Lektion auf dem Gerät.
  - Begriffsprüfung sperrt auch öffentliche Domänen als Begriff («Office.com», «nuget.org», «k8s.io»); stattdessen «Office 365» o. ä. eingeben. Nicht erkannt: Leerzeichen vor dem Punkt («firma .ch»).
  - In der echten App ungeprüft: der Lauf des Tasks mit `verify` (erst nach dem neuen Task-Text möglich).

- Diese Abschnitte («Hinweise für Prüfungen», «Offene Punkte für Guy») fielen am 3.12.2026 mit «Übergabe: PR 98 veröffentlicht» weg, wohl versehentlich; mit Prüfung 16 (PR 102) unverändert wiederhergestellt.

- **Pause und Ablauf am Schrittende (Prüfung 15):** Die Pause hält den wandernden Punkt am Schrittende nicht an (so seit Prüfung 8 gewollt), die Kreide schon. Soll auch der Ablauf anhalten?

- **Abschlusskarte:** Der Text heisst jetzt «… sind jetzt in der Wiederholung» statt «… kommen ab morgen wieder», weil neue Karten im Modus «Lernen» sofort fällig sind. Sollen neue Karten wirklich erst ab morgen kommen, wäre das eine Änderung des Verhaltens: Entscheid offen.
- **Schmale Fenster:** Der Rahmen der Tafel folgt neu der Kreide (statt sofort zum Ziel zu rollen). Im Browser gemessen, auf einem echten iPad oder Handy noch nicht angesehen.
- **Claude-Stimme probehören:** Welche der vier Stimmen (Weich, Luftig, Klar, Rund) Deutsch ohne englischen Akzent liest, entscheidet Guy nach dem Veröffentlichen in Einstellungen → «Stimme und Wiedergabe». Liest keine akzentfrei, wäre der verworfene Schalter «Deutsche Lektionen mit der eingebauten Stimme» der nächste Weg (Mockup: https://claude.ai/artifact/HKoRPNkbEDXpLoVvsZxe6K, Fassung 1).
- Mockup-Artefakte «Mockup Erklärtext» und «Mockup Recherche-Task in den Einstellungen» am 4.12.2026 gelöscht (Entscheid Guy).

## Erledigt: Prüfung 16 (PR 102, 3.12.2026)

Siehe «Neuerungen 3», Abschnitt «Prüfung 16». Vorschläge für sichtbare Neuerungen (nicht gebaut, Entscheid Guy):
- Karteikarten durchblättern: «Zurück»/«Weiter» an den Enden gedimmt und gesperrt.
- Wiederholen: nach «Gewusst» kurz zeigen und ansagen, wann die Karte wiederkommt.
- Fünf-Minuten-Runde: «Nochmals» wie beim Wiederholen (Karte kommt in derselben Runde wieder).
- «Neu erzeugen» / «Gründlich recherchieren»: in der Rückfrage die Sprache der Lektion wählbar machen (heute bleibt sie immer).
- Probehören: ein «Stopp» bzw. «spielt …»-Zustand; bei einer abgelehnten Stimme ihren Namen im Hinweis nennen.

## Erledigt: Recherche für Lektionen aus eigenen Unterlagen (PR 104, 3.12.2026; Auftrag Guy an Claude Code)

Umgesetzt und auf `main` zusammengeführt, siehe «Neuerungen 3», Abschnitt «Eigene Unterlagen mit der Recherche prüfen». Der Auftrag lautete:

Ausnahme zur Arbeitsteilung, von Guy am 3.12.2026 entschieden: Dieses Vorhaben setzt **Claude Code** um, nicht ein Chat. Mockup und Design sind in einem Chat entstanden und freigegeben.

- **Beginn:** erst nachdem Prüfung 16 auf `main` zusammengeführt ist (nie zwei Arbeiten gleichzeitig an der App).
- **Grundlage:** `docs/superpowers/specs/2026-12-03-recherche-unterlagen-design.md` (Design, verbindlich) und `docs/mockups/recherche-unterlagen/` (Mockup; gewählt ist **Variante B**, Datei `VarianteB.dc.html`; `Main.dc.html` zeigt Knopf und Dialog, `Wandtafel.dc.html` die Wandtafel). Die Festlegungen 1 bis 6 im Design gelten als übernommen.
- **Kurz:** Lektionen mit `sourceType: "document"` (ohne eigene Bilder) bekommen «Gründlich recherchieren». Ein Dialog zeigt die Suchbegriffe zur Bestätigung; ein neuer Auftragstyp `verify` nach dem Muster von `check` liefert ein Ergebnis im Warteschlangen-Eintrag, die App prüft es und legt es an die Lektion. Der Task ändert `lessons/{id}` nie. Kein Wort der Unterlage geht ins Web, nur die bestätigten Begriffe.
- **Vorgehen:** Superpowers wie in `CLAUDE.md`: Plan schreiben (`docs/superpowers/plans/`), Worktree, Tests zuerst, Darstellung im echten Chrome nachmessen (alle fünf Designs, 390 px, ruhige Modi ohne Bewegung), unabhängiger Prüfer (Subagent, Opus), Befunde mit Test beheben, volle Suite zweimal grün, Lint sauber, `src/app.js` unter 450 Zeilen, Merge per PR.
- **Doku:** `docs/Neuerungen-2.md` (neuer Abschnitt mit PR-Nummer), `docs/Stand-und-Bedienung.md` (Bedienung und die Grenze der Vertraulichkeit: Anweisung im Task-Text plus Begriffsprüfung in der App, keine technische Sperre), `EINRICHTUNG.md` (neuer Task-Text), englische Texte in `src/i18n-en.js`.
- **Nicht in Claude Code:** veröffentlichen und den geplanten Task ändern. Nach dem Merge hier unter «Zu veröffentlichen» eintragen: PR-Nummer, geänderte Dateien, und dass der Task `trig_01SsHqvTyHF6WwJgvdBoimss` den neuen Text aus `task/queue-prompt.md` braucht (Modell Opus 5.5 mitgeben). Guy melden: «Veröffentlichen: PR N».
- **Offene Fragen:** nicht selbst entscheiden, was das Design nicht regelt und sichtbar ist; hier unter «Offene Punkte für Guy» melden.

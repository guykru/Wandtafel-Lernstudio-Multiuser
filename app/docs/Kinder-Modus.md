# Kinder-Modus «Pico» – Aufbau und wissenschaftliche Grundlage

Stand: 8.12.2026, Prototyp, nach der zehnten Prüfung (unabhängige Prüfung von Quellen, Kinderschutz und Code). Konzept: «Pico vergisst – du erinnerst ihn» (Konzeptseite im Projekt «Learning Tool», 8.12.2026).

Regel (Guy, 8.12.2026): Jede Lernmethode ist wissenschaftlich belegt und wird so umgesetzt, wie die Forschung sie stützt. Was nicht belegt ist, wird nicht behauptet. Deshalb steht bei jeder Zeile, **wofür** die Quelle steht (Alter, Art der Studie) und was eine **eigene Festlegung** oder eine **Übertragung** ist.

## Bedienung

- **Einstellungen → Lernen → Weitere Modi:** «Kinder-Modus» ein, Altersgruppe 6–8, 9–12 oder 12–18 Jahre, dazu drei Anpassungen (siehe unten) und die Freigabe «Pico darf auch die übrigen Lektionen verwenden» (Standard aus).
- Aktiviert erscheint in der Kopfzeile der Schalter **«Kinder»** neben «Entdecken» und «Lernen». Er öffnet die Ansicht `#kinder`; solange er gewählt ist, beginnt die App dort. Wird der Kinder-Modus ausgeschaltet, während er gewählt ist, gilt wieder «Entdecken».
- **Lektionen für Kinder:** Eine Lektion, die entsteht, solange «Kinder» gewählt ist, wird in einfacher Sprache für die Altersgruppe geschrieben und als Lektion für Kinder gekennzeichnet (`audience: "kids"`). Pico fragt nur solche Lektionen, ausser die Freigabe oben ist eingeschaltet. Im Modus «Kinder» entsteht immer die Schnellversion aus KI-Wissen oder aus eigenem Text, ohne Recherche und ohne Websuche; Vorwissen und Interessen der Erwachsenen gehen nicht mit.
- **Grenze je Tag:** höchstens 3 (6–8), 5 (9–12) oder 7 (12–18) Fragen **am Tag**, gezählt über alle Besuche des Tages (Zeit des Geräts). Eine Frage kommt am selben Tag nicht nochmals, auch wenn sie nicht gewusst wurde. Danach steht «Heute geschafft».
- **6–8 Jahre:** drei grosse Antworten zur Auswahl, jede mit «Vorlesen»; Frage und Rückmeldung werden von selbst vorgelesen. Falsch: Pico sagt freundlich «Versuch es nochmal», die Karte gilt als «nicht gewusst»; gewählt wird, bis die richtige Antwort gefunden ist.
- **9–12 Jahre:** in eigenen Worten erklären (freiwillig, ohne Tippen möglich; das Feld wird weder gespeichert noch gesendet), dann mit der Lektion vergleichen und selbst sagen «Ja, genau so» oder «Noch nicht ganz». Bei der zweiten und der fünften Frage der Runde rät Pico selbst falsch, das Kind sagt «Stimmt» oder «Stimmt nicht»; danach steht immer die richtige Antwort. Wer Pico verbessert, hat die Antwort nicht selbst abgerufen: die Karte steigt dann nicht auf. Wer zustimmt, hat sie nicht gewusst.
- **12–18 Jahre: «Ehrlicher Spiegel»** statt Pico (keine Figur, auch nicht in den Beschriftungen): vor jeder Antwort die eigene Sicherheit schätzen (Geraten, Eher sicher, Sicher), dann antworten und prüfen. Am Ende steht je Stufe «so oft gesagt, so oft richtig» (z. B. «Sicher: 2 von 4 richtig»). Ein Urteil («eher zu hoch eingeschätzt», «mehr gewusst als geschätzt», «Schätzung passt») gibt es erst ab 3 Fragen und nur aus Stufen mit mindestens 2 Fragen. Wer sicher war und falsch lag, bekommt das bei der Frage gesagt.
- **Picos Wand** zeigt jedes angefangene Thema (Stern, wenn alles sicher sitzt), darunter «Pico etwas Neues zeigen» mit Lektionen für Kinder, die noch nicht angefangen sind. Nach der Runde zeigt die Wand den neuen Stand. Gibt es noch keine Lektion für Kinder, steht dort, wie eine entsteht. **Für Eltern** (zugeklappt; bei 12–18 «Zu diesem Modus»): tatsächliche Zahl der Fragen am Tag, je Thema sicher/noch unsicher, Datenschutz, und der Hinweis, dass der Modus kein abgeschlossener Bereich ist.
- Dahinter dieselbe Wiederholung nach Abstand wie bei den Karteikarten (1, 3, 7, 14, 30 Tage). Was das Kind bei Pico beantwortet, steht im eigenen Lernstand «Kind» und zählt bei den Karteikarten der Erwachsenen nicht (Standard; siehe «Eltern-Sperre und Lernstand „Kind“»).
- Vorlesen liest, was gerade dasteht: Texte der App in der Sprache der Oberfläche, Inhalte der Lektion in ihrer eigenen Sprache. Steht die Stimme auf «aus», gibt es keine Vorlesen-Knöpfe.
- Kann eine Antwort nicht gespeichert werden, steht ein ruhiger Hinweis da.

## Was die Forschung stützt und wie es umgesetzt ist

| Methode | Umsetzung | Beleg und Reichweite |
|---|---|---|
| Abrufen statt Wiederlesen | Ab 9 Jahren: die Antwort erscheint erst nach dem eigenen Versuch. 6–8: Auswahl aus drei Antworten (Wiedererkennen, eine leichtere Form des Abrufens) | Roediger & Karpicke 2006, Psychological Science 17(3): bei Studierenden mit Lesetexten. Dunlosky et al. 2013, Psychological Science in the Public Interest 14(1): Übungstests «hoher Nutzen», über Altersgruppen hinweg. Für 6- bis 8-Jährige mit Auswahlfragen ist das eine Übertragung |
| Verteiltes Wiederholen | Fällige Karten kommen nach 1, 3, 7, 14, 30 Tagen wieder; höchstens 3/5/7 Fragen am Tag | Cepeda et al. 2006, Psychological Bulletin 132(3): verteiltes Lernen schlägt gehäuftes. Bei Kindern: Vlach & Sandhofer 2012, Child Development 83(4) (5- bis 7-Jährige, Lektionen über 4 Tage, Test nach einer Woche). **Eigene Festlegung:** Die Stufen 1, 3, 7, 14, 30 Tage folgen dem Karteikasten-Prinzip und sind nicht aus den Studien abgeleitet; ob wachsende Abstände besser sind als gleiche, ist laut Cepeda et al. nicht gesichert. Auch die Zahl der Fragen am Tag ist eine Festlegung |
| Einer Figur helfen (Protégé-Effekt) | Das Kind erklärt einer Figur, die «vergessen» hat | Chase, Chin, Oppezzo & Schwartz 2009, J. Science Education and Technology 18: der Rahmen erhöhte die Lernanstrengung (5. und 8. Klasse, mit einem Agenten, der wirklich aus dem Gelehrten schliesst). Ein Lernvorteil ist nur für tatsächliches Erklären belegt (Fiorella & Mayer 2013, Contemporary Educational Psychology 38, Studierende). **Grenze:** In der App ist das Erklären freiwillig, Pico verarbeitet es nicht; für 6–8 Jahre gibt es kein Erklären. Der Rahmen ist hier vor allem Motivation |
| Selbsterklären | 9–12: in eigenen Worten erklären, dann vergleichen | Chi et al. 1994, Cognitive Science 18(3): beim Lesen eines Textes, 8. Klasse; hier auf das Abrufen übertragen. Dunlosky et al. 2013: «mittlerer Nutzen» |
| Selbstkontrolle gegen die Musterantwort | 9–12 und 12–18 sagen selbst, ob es stimmte | Selbsturteile fallen oft zu gut aus, auch mit Musterlösung (Dunlosky & Rawson 2012, Learning and Instruction 22(4)). **Grenze:** Die App prüft die Antwort nicht; eine zu gute Selbstbewertung verlängert den Abstand zu früh. Gegenmittel heute: die Musterantwort steht vor dem Urteil da; im Spiegel wird die Schätzung offen mit dem Ergebnis verglichen |
| Sofortige, korrigierende Rückmeldung | Nach jeder Antwort steht die richtige Antwort | Butler & Roediger 2008, Memory & Cognition 36(3): Rückmeldung nach Auswahltests vermindert, dass falsche Auswahl-Antworten später übernommen werden. **Eigene Festlegung:** das Weiterwählen bis zur richtigen Antwort (6–8) |
| Fehler finden | 9–12: Pico rät falsch, das Kind verbessert ihn, mit sofortiger Auflösung | Metcalfe 2017, Annual Review of Psychology 68: **eigene** Fehler mit korrigierender Rückmeldung fördern das Lernen. Das Verbessern fremder Fehler ist eine Übertragung; deshalb zählt diese Runde nicht als «gewusst» |
| Sicher und falsch (Hyperkorrektur) | 12–18: Sicherheit vorher schätzen; «sicher, aber falsch» wird benannt, vorsichtig formuliert («oft besonders gut merken») | Butterfield & Metcalfe 2001, J. Exp. Psychology: LMC 27(6): bei Erwachsenen; Metcalfe 2017 |
| Selbsteinschätzung üben | 12–18: je Stufe «gesagt» gegen «richtig» | Dunlosky & Rawson 2012: Überschätzung führt zu zu frühem Aufhören |
| Kurze Abschnitte, nichts Ablenkendes | Eine Frage pro Bildschirm, keine Zierde, keine Bewegung | Mayer 2021, Multimedia Learning (3. Aufl.): Segmentierungs- und Kohärenzprinzip. Vorlesen ist hier eine Zugangshilfe (siehe Lesehilfe), kein Modalitätsprinzip, solange Bilder fehlen |
| Keine Punkte, Ranglisten, Serien | Lob für das Helfen, «Pause ist erlaubt»; sichtbar ist nur der Lernstand je Thema (Stern, «x von y sicher» für Eltern) | **Bewusster Verzicht, kein gesicherter Befund:** Greifbare, erwartete Belohnungen können die innere Motivation senken, bei Kindern stärker (Deci, Koestner & Ryan 1999, Psychological Bulletin 125(6)). Ein Kurs mit Rangliste und Abzeichen zeigte bei Studierenden weniger Motivation und schlechtere Prüfungsergebnisse (Hanus & Fox 2015, Computers & Education 80). Meta-Analysen finden im Mittel aber kleine positive Effekte von Spielelementen (Sailer & Homner 2020, Educational Psychology Review 32) |
| Kein Lob für Begabung | Pico dankt für die Hilfe, nie «du bist schlau» | Mueller & Dweck 1998, J. Personality and Social Psychology 75(1); die Replikation gelang nur teilweise (Li & Bates 2019, J. Exp. Psychology: General 148(9)). Vorsorglicher Verzicht |

Bewusst **nicht** umgesetzt: Anpassung an «Lerntypen» (visuell, auditiv …). Dafür gibt es keinen belastbaren Beleg (Pashler, McDaniel, Rohrer & Bjork 2008, Psychological Science in the Public Interest 9(3)).

## Neurotypisch und neurodivergent (Guy, 8.12.2026)

Die Lernmethode selbst (Abrufen in Abständen) bleibt für alle gleich. Abrufen half in einer Studie auch Studierenden mit ADHS (Minear et al. 2023, Frontiers in Psychology 14:1186566); für Kinder ist das nicht eigens belegt. Unterschiedlich ist, was den Weg dorthin leichter macht. Die App fragt nie nach einer Diagnose und speichert keine; die **Anpassungen** stehen allen offen, werden einzeln eingeschaltet, und keine setzt eine Diagnose voraus.

| Anpassung | Was sie tut | Beleg und Reichweite |
|---|---|---|
| **Kurze Schritte** | Kürzere Runde (2 statt 3, 3 statt 5, 5 statt 7 Fragen am Tag), «Frage 1 von 3 · noch 2» immer sichtbar | Kinder mit ADHS bevorzugen sofortige gegenüber verzögerter Belohnung, Warten fällt schwerer (Luman, Oosterlaan & Sergeant 2005, Clinical Psychology Review 25(2); Sonuga-Barke 2002, Behavioural Brain Research 130). Kürzere Runden und ein sichtbares Ende sind daraus **abgeleitet**, nicht direkt geprüft. Die Rückmeldung kommt für alle sofort |
| **Lesehilfe** | Fragen, Lösungen und Rückmeldungen werden in jeder Altersgruppe von selbst vorgelesen; mehr Abstand zwischen Buchstaben, Wörtern und Zeilen. Tippen ist ohnehin immer freiwillig, Rechtschreibung wird nie bewertet | Vorlese-Werkzeuge verbessern das Textverständnis bei Leseschwierigkeiten (Wood, Moxley, Tighe & Wagner 2018, J. Learning Disabilities 51(1), Meta-Analyse; kleiner Effekt, Studienqualität gemischt). Grösserer Buchstaben-, Wort- und Zeilenabstand verbesserte in einer Studie das Lesen bei Kindern mit Lese-Rechtschreib-Schwierigkeiten (Zorzi et al. 2012, PNAS 109(28)); spätere Studien bestätigen das nur teilweise (Galliussi et al. 2020, Annals of Dyslexia 70(1): kein Vorteil). Die App setzt einen moderaten Abstand (0.1em, unter den Werten der Studie von rund 0.18em) als Angebot, **ohne Wirkversprechen**. Keine Spezialschrift: die Schrift «Dyslexie» brachte keinen Nutzen (Kuster et al. 2018, Annals of Dyslexia 68) |
| **Ruhig und vorhersehbar** | Wörtliche Sprache ohne Spielgeschichte, in allen Texten («Pico ist eine Spielfigur …», «War deine Antwort richtig?», «Deine Themen»); Pico rät nicht; Ablauf vorab («Ablauf: 3 Fragen, dann bist du für heute fertig»); kein Ton ohne Knopfdruck, auch wenn die Lesehilfe eingeschaltet ist | Bildhafte Sprache wird von autistischen Menschen im Mittel schlechter verstanden; der Unterschied hängt vor allem an der Sprachfähigkeit, nicht am Autismus selbst (Kalandadze et al. 2018, Autism 22(2), Meta-Analyse). Visuelle Hilfen wie ein sichtbarer Ablauf gehören zu den belegten Praktiken (Hume et al. 2021, J. Autism and Developmental Disorders 51). «Kein Ton von selbst» ist eine eigene Festlegung |

Für alle gilt: kein Zeitdruck, Pausen ohne Strafe, Picos «Vergessen» wird nie als Schuld des Kindes dargestellt. Die bestehende «Ruhige Darstellung» gilt auch hier; die Ansicht hat ohnehin keine Bewegung.

## Eltern-Sperre und Lernstand «Kind» (Guy, 9.12.2026)

**Eltern-Sperre** (Einstellungen → Lernen → «Weitere Modi» → «Kinder-Modus mit PIN sperren», Standard aus, nur für 6–8 und 9–12):

- PIN mit 4 Ziffern, beim Einschalten zweimal eingeben. Ausschalten nur mit der PIN. Solange die Sperre gilt, bleiben «Kinder-Modus» und Altersgruppe fest.
- **Gesperrt** heisst: Modus «Kinder» gewählt, Sperre ein, in diesem Fenster nicht entsperrt. Die Kopfzeile zeigt dann nur Logo, «Pico» und «Für Eltern». Jede andere Adresse führt zu Pico (in `route()` durchgesetzt, nicht nur im CSS). Eine Lektion öffnet sich nur, wenn sie für Kinder freigegeben ist; dort gehen nur Wiedergabe, Blättern und Stimme. Suche, Hilfe, Sprachbefehle, Quellen, Fragen an die KI, Vertiefen, Erneuern, Bearbeiten und Löschen sind weg und ohne Wirkung.
- **«Für Eltern»** öffnet die PIN-Abfrage in der Seite: vier Punkte, Ziffern als Knöpfe und über die Tastatur. Nach 5 falschen Versuchen 1 Minute Pause, jede weitere Serie verdoppelt (höchstens 24 Stunden). Zähler und Sperrzeit sind gespeichert, Neuladen setzt sie nicht zurück.
- **«PIN vergessen?»**: 30 Sekunden warten (ohne Zähluhr), dann den angezeigten Satz fehlerfrei abtippen (Einfügen ist gesperrt), dann eine neue PIN setzen. Der Lernstand bleibt.
- **Entsperrt** zeigt «Für Eltern»: Lernstand je Thema, «Kinder-Lektion erstellen» (Wandtafel im Modus «Kinder»), «Zur App für Erwachsene» (Modus «Entdecken», gilt bis zum Neuladen: mit Sperre beginnt jeder Start wieder im Kinder-Modus und gesperrt, Entscheid Guy 9.12.2026), «PIN ändern», «Einstellungen», «Lernstand des Kindes löschen», «Zurück zu Pico». Wieder gesperrt ist nach «Zurück zu Pico», nach 5 Minuten ohne Eingabe, nach dem Neuladen und sobald der Modus «Kinder» verlassen und wieder gewählt wird.

**Grenzen der Sperre** (so steht es auch in der App):

- Sie gilt nur in dieser App. Sie hindert niemanden daran, die App zu schliessen, eine andere Seite zu öffnen oder ein anderes Gerät zu benutzen. Sie ersetzt keine Aufsicht.
- Vier Ziffern lassen sich durchprobieren; die Pause bremst das nur. Wer die Uhr des Geräts verstellt, umgeht die Pause (bewusst offen).
- Gespeichert wird nur Salz und Prüfwert (PBKDF2 mit SHA-256, 150 000 Runden), nie die PIN. Wer an die Datenbank der App kommt, kann die Felder aber leeren. Die Sperre hält Kinder im Kinder-Bereich; ein Schutz gegen Fachleute ist sie nicht.
- «PIN vergessen» ist eine Hürde für Kinder, kein Nachweis des Alters: Wer den Satz fehlerfrei abtippen kann, kommt hinein.
- Die Sperre liegt in den Einstellungen der Datenbank und gilt damit auf jedem Gerät, das dieselbe Datenbank benutzt. «Entsperrt» gilt nur im einen Fenster.
- Ohne Verschlüsselung im Browser (`crypto.subtle` fehlt) lässt sich die Sperre nicht einschalten; die App sagt das.
- Lassen sich die Einstellungen beim Start nicht lesen (keine Verbindung, Datenbank fehlt) und galt auf dem Gerät zuletzt die Sperre (Merker im Browser), zeigt die App nur «Die Einstellungen konnten nicht geladen werden.» mit «Noch einmal versuchen». Bleibt die Datenbank dauerhaft weg, bleibt es dabei: Aus dieser Seite führt bewusst kein Weg in die App. Der Merker verschwindet beim nächsten Start, der die Einstellungen ohne Sperre liest, oder wenn die Daten des Browsers für die App gelöscht werden.
- Mit der Freigabe «Pico darf auch die übrigen Lektionen verwenden» öffnen sich im gesperrten Zustand auch diese Lektionen (die Eltern haben sie freigegeben).
- 12–18: keine Sperre, nur der getrennte Lernstand.

**Lernstand «Kind»** (Einstellung «Lernstand des Kindes»: «Eigener Lernstand (empfohlen)», Standard, oder «Gemeinsam mit meinen Karteikarten»):

- Mit dem eigenen Lernstand schreiben Picos Antworten (alle drei Altersgruppen) in das Feld `kidsCards` im Fortschritt der Lektion (`progress/<Lektion>`). Karteikarten und Wandtafel der Erwachsenen lesen weiter nur `cards`.
- Warum ein Feld und keine eigene Sammlung: Der Stand wird mit der Lektion gelöscht, zieht bei Übersetzung und geänderten Karten mit um, geht ohne neue Regeln in Sicherung und Abgleich mit, und es braucht keine neue Berechtigung der Datenbank.
- Einmalige Übernahme: Beim ersten Öffnen werden vorhandene Kartenstände der Lektionen für Kinder in den Lernstand «Kind» kopiert (nur wo noch keiner steht; der Stand der Erwachsenen bleibt). Der Vermerk `kidsMoved` verhindert ein zweites Kopieren.
- «Lernstand des Kindes löschen» (in «Für Eltern», mit Bestätigung in der Seite) leert nur `kidsCards`. Der Tageszähler bleibt, wie er ist.
- Sicherung: Der Lernstand «Kind» geht mit und wird beim Einlesen geprüft; fehlt er in der Datei, bleibt der eigene. Salz, Prüfwert und Zähler der Sperre stehen in keiner Sicherung und werden aus keiner eingelesen. Gilt auf dem Gerät eine Sperre, ändert eine Datei auch «Kinder-Modus», Altersgruppe und Modus nicht.

Code: `src/kids-lock.js` (Regeln), `src/kids-lock-view.js` (Oberfläche und Durchsetzung), `src/store.js` (Felder, Sicherung, `kidsCards`). Tests: `tests/eltern-sperre.test.js`, `tests/sicherheit.test.js`. Im Browser nachmessen: `node tests/smoke/sperre_messen.cjs [Ordner für Bilder]`.

## Datenschutz und Grenzen

- In der Datenbank der App stehen: Altersgruppe, die drei Anpassungen, der Tageszähler und der Lernstand je Karte. Beim Erstellen einer Lektion geht die Altersgruppe an die KI. Was ins Antwortfeld getippt wird, wird weder gespeichert noch gesendet; die Selbsteinschätzung im Spiegel bleibt im Fenster.
- **Ohne Eltern-Sperre kein abgeschlossener Bereich:** Einstellungen, Wandtafel und die übrige App bleiben erreichbar. Kinder bis 12 nicht allein lassen oder die Eltern-Sperre einschalten (6–8 und 9–12). Das steht auch in «Für Eltern» und in den Einstellungen.
- Kind und Erwachsene haben getrennte Lernstände (Standard «Eigener Lernstand»); gesehene Schritte und der letzte Besuch einer Lektion bleiben gemeinsam.
- Sicherung: Eine Datei von vor dem getrennten Lernstand bringt Picos Stand in den Lernstand «Kind» zurück; ein gelöschter Lernstand des Kindes bleibt gelöscht. Bei gesetzter Sperre ändert eine Datei weder Kinder-Modus, Altersgruppe, Modus noch «Eigener Lernstand» und «übrige Lektionen».
- Start ohne lesbare Einstellungen: Galt auf dem Gerät die Sperre, zeigt die App «Die Einstellungen konnten nicht geladen werden.» statt der App der Erwachsenen.
- Einzelheiten und Sperrtests: `docs/Sicherheit.md`, Abschnitt «Kinder-Modus».
- Kindgerechte Recherche (13.12.2026, Entscheid Guy): «Gründlich recherchieren» geht nach dem Bestätigen, nur mit der festen Altersregel und nur mit Quellen von Wissenschaft, Hochschulen, Museen, Behörden und Herstellern; keine Videos (YouTube ist laut fragFINN/bpb erst ab 16 freigegeben), Foren, sozialen Medien, Nachrichten oder Seiten mit Werbung oder Chat (angelehnt an den Kriterienkatalog 2023 von fragFINN: https://eltern.fragfinn.de/wp-content/uploads/sites/2/2023/10/fragFINN_Kriterienkatalog_2023.pdf; bpb 2022: https://www.bpb.de/lernen/digitale-bildung/werkstatt/346014/kindersuchmaschinen-im-zeitalter-von-digital-natives/). Umstrittene Themen erst ab 12 Jahren. «Nur Probleme und Praxis prüfen» und «Alle erneuern» gibt es für Kinder weiterhin nicht. Auch «Anders erklären», Fragen an die Tafel und Hineinzoomen tragen die feste Altersregel statt eines Profils (Nachprüfung, 8.12.2026).
- Der Tageszähler gilt über Geräte und Fenster hinweg: Er wird vor jeder Runde frisch gelesen und beim Speichern vereinigt. Aus einer Sicherungsdatei wird er nie übernommen.

## Noch offen (nächste Schritte)

- Antworten des Kindes in freigegebenen übrigen Lektionen («Pico darf auch die übrigen Lektionen verwenden») werden nicht in den Lernstand «Kind» kopiert; die Einstellung sagt es (Entscheid Guy 9.12.2026). Auch das Umschalten zwischen «Eigener» und «Gemeinsam» führt nichts zusammen; ein Satz in der Einstellung sagt es.
- Bestehende Lektionen einzeln als «für Kinder» kennzeichnen (heute: alle freigeben oder neu im Modus «Kinder» erstellen).
- Bilder zu den Fragen (Konzept: «Bild + Stimme statt Textwand»): Karten haben heute keine Bilder.
- Antwort per Stimme (Diktat) im Erklärfeld; heute geht jede Antwort per Knopf.
- 12–18: «gesagt gegen richtig» je Thema dauerhaft speichern und Planung rückwärts vom Prüfungstermin (Konzept «Ehrlicher Spiegel»). Grundlage gibt es seit dem Prüfungsziel (`docs/Pruefungsziel.md`, 9.12.2026): der Spiegel soll dasselbe Ziel lesen statt eines eigenen Plans.
- Selbstbewertung absichern (z. B. abhaken, was aus der Musterantwort in der eigenen Antwort vorkam).
- Eltern-Ansicht: Zeitlimit einstellbar.
- Literaturangaben: alle am 8.12.2026 online gegengeprüft (zehnte Prüfung). Nur teilweise prüfbar waren Dunlosky & Rawson 2012 (Band und Seiten), Fiorella & Mayer 2013 (Heft) und Butterfield & Metcalfe 2001 (nur über eine Zweitquelle); vor einer Veröffentlichung nach aussen diese drei am Original nachsehen.

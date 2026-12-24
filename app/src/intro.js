// Anleitung hinter dem Info-Knopf der Kopfzeile (gegliedert seit 30.11.2026): sechs Abschnitte zum Aufklappen.
// «Verstanden» entfernt den Kasten; onClose meldet es.
import { keysList } from "./keys.js";

const GUIDE = [
  ["1. Eine Lektion erstellen", [
    "Im Suchfeld der Wandtafel ein Thema tippen, «Neue Lektion zu …» wählen und «Lektion erstellen» drücken.",
    "Statt eines Themas geht auch eine Quelle: unter «Oder aus:» Bilder, eine Website-Adresse, eigener Text oder ein PDF.",
    "Neben dem Feld legst du die Länge fest: Normal (5–8 Schritte), Nach Thema oder Lang.",
    "Die Lektion öffnet, sobald Schritt 1 fertig ist; die übrigen Schritte erscheinen nach und nach.",
    "Zuerst entsteht eine Schnellversion aus dem Wissen der KI. «Gründlich recherchieren» oben in der Lektion prüft sie gegen aktuelle Quellen und sucht ein passendes Video.",
    "Wer lieber gleich recherchiert, stellt unter Einstellungen → Recherche-Task «Gründlich» ein: Dann geht ein Thema direkt an den Recherche-Task.",
    "Bekannte aktuelle Probleme stehen oben als Abzeichen; «Nur Probleme und Praxis prüfen» frischt sie auf, ohne die Lektion zu ersetzen.",
  ]],
  ["2. In der Lektion", [
    "Oben: Abzeichen mit Stand, Umfang, Quellen und «In der Praxis». «Inhalt» klappt die Liste der Schritte auf und zu.",
    "Auf dem Handy wird dieser Kopf kürzer, sobald die Wiedergabe startet; «Details» öffnet ihn wieder.",
    "Die KI zeichnet jeden Schritt an die Tafel und liest dazu vor. Mit «Wiedergabe» läuft die Lektion bis zum Schluss; «Pause» hält an. «Zurück», «Weiter» und «Schritt wiederholen» springen, «Stumm» schaltet die Stimme aus und ein – ohne Stimme gehst du im eigenen Tempo weiter.",
    "Unter der Tafel die Reiter: Erklärung (der gesprochene Text), Befehle, Ausprobieren (Demo zum Anklicken), Fragen und Notizen, Üben.",
    "Ganz unten: Begriffe zum Vertiefen, «Wie weiter?» mit passenden nächsten Themen und «Wird erwähnt in».",
    "«Mehr» enthält Stimme und Tempo, «Schritt für Schritt anhören» (hält nach jedem Schritt; ist «am Stück» ausgeschaltet, steht dort «Am Stück anhören»), «Spickzettel» zum Drucken, «Neu erzeugen» und die Karteikarten.",
  ]],
  ["3. Die Wandtafel", [
    "Jede Lektion ist ein Kasten; Unterthemen hängen mit Linien an ihrem Hauptthema. Der Balken zeigt, wie viel du gesehen hast.",
    "Gelber Rahmen: gründlich recherchiert. Gestrichelt: Schnellversion. Blatt-Symbol unten links: aus einer eigenen Unterlage. Gelbe Scheibe mit Haken: alle Schritte gesehen.",
    "Das Suchfeld findet Titel und – ab drei Buchstaben – Stellen im Inhalt. Cmd+K öffnet die Suche von überall.",
    "«Tafel aufräumen» (Besen) ordnet alles neu, verwandte Themen nebeneinander. Der Umschalter «Tafel · Liste · Poster» wechselt die Ansicht.",
    "Löschen: Papierkorb an der Lektion (Maus darüber, auf Touch lange drücken) oder Taste Entf. 10 Sekunden lang lässt es sich rückgängig machen. «Lektionen löschen» markiert mehrere auf einmal.",
    "Darunter: Lernpfade, die letzten 7 Tage, deine Merkliste und Tipps, was du als Nächstes lernen könntest.",
  ]],
  ["4. Entdecken und Lernen", [
    "Oben rechts wählst du den Modus. «Entdecken»: frei von Thema zu Thema, ohne Bewertung.",
    "«Lernen»: Karteikarten kommen nach 1, 3, 7, 14 und 30 Tagen wieder. Die Wandtafel zeigt, was heute fällig ist.",
    "Im Modus «Lernen» stellt der Lernbegleiter bei Fragen eine Rückfrage, statt gleich die Antwort zu geben.",
    "Im Reiter «Üben» gibt es dann zusätzlich Fehlersuche, «Erklär es selbst» und Multiple Choice.",
  ]],
  ["5. Einstellungen und Sicherung", [
    "«Aussehen»: Design, Textgrösse, Sprache der Oberfläche und «Ruhige Darstellung» (ohne Animationen).",
    "«Lernen»: Modus und Version – «Klar strukturiert» erklärt wörtlich und mit festem Aufbau.",
    "«Neue Lektionen»: dein Vorwissen und deine Interessen, damit die KI passende Vergleiche wählt.",
    "«Stimme und Wiedergabe»: natürliche oder eingebaute Stimme, Tempo, und ob Lektionen am Stück oder Schritt für Schritt laufen.",
    "«Recherche-Task»: Der Task recherchiert gründlich und braucht dafür viel KI-Kontingent. Standard ist «Nur von Hand»: Er läuft nur, wenn du ihn anstösst; «Jetzt abarbeiten» arbeitet die Warteschlange ab. Wahlweise «Automatisch alle 3 Stunden».",
    "«Daten und Technik»: Lade regelmässig eine Sicherung herunter. Die Lektionen liegen sonst nur in dieser App.",
  ]],
];

export function introBox(h, { onClose = () => {} } = {}) {
  const sec = (title, open, ...body) => { const d = h("details", { class: "intro-sec" }, h("summary", { text: title }), ...body); d.open = open; return d; };
  const box = h("section", { id: "intro", class: "note intro", "aria-label": "So funktioniert die App" },
    h("h3", { class: "hand", text: "So funktioniert die App" }),
    ...GUIDE.map(([title, points], i) => sec(title, i === 0, h("ul", {}, ...points.map((t) => h("li", { text: t }))))),
    sec("6. Tastenkürzel", false, keysList(h)),
    h("div", { class: "controls" }, h("button", { type: "button", class: "primary", "data-act": "intro-close", text: "Verstanden", onclick: () => { box.remove(); onClose(); } })));
  return box;
}

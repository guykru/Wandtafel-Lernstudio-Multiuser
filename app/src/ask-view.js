// Fragen zur Lektion: Eingabefeld, Antwort (auf Wunsch mit kleiner Skizze), Lernbegleiter und Mikrofon.
import { askQuestion, speakHushable } from "./ask.js";
import { renderScene, revealAll } from "./scene.js";
import { boardAnswerFull } from "./board-answer.js";
import { understoodBox } from "./ask-context.js";
import { branchAt } from "./branch-view.js";
import { claudeBusy, WORKING, limited, timeoutText } from "./claude-busy.js";

// onAnswer(): eine Antwort ist da (die Ansicht zeigt dann den Bereich mit den Fragen). say: Meldezeile der Lektion. notes: «Meine Notizen» (für den Knopf unter der Antwort). pause(): hält die Wiedergabe an. stepIndex(): der Schritt, der gerade offen ist.
// canBranch(): darf die Antwort als Schritte an die Tafel (Idee 1)? showBranch({ at, steps, question }): zeigt sie dort als Entwurf.
export function askPart(ctx, cur, lesson, { say, notes, branch, pause, stepIndex, noteStep = stepIndex, onAnswer = () => {}, canBranch = () => false, showBranch = () => {}, roomFor = () => 3 }) {
  const { SVG_NS, clearMode, dictation, doc, h, keepSetting, languageOf, messageOf, onLesson, profile, sample, setDictTarget, speechRate, tutorOn, voice } = ctx;
  // Fragen
  const askInput = h("input", { id: "ask-input", type: "text", placeholder: "Frag mich etwas Schlaues", "aria-label": "Frage zur Lektion" });
  const noteBox = h("div", {});
  let lastExchange = null;
  let asking = false; // eine Anfrage läuft: ein zweites Enter stellt die Frage nicht noch einmal
  cur.askBusy = () => asking; // solange baut der Abgleich die Ansicht nicht neu auf, sonst ginge die Antwort verloren (Prüfung 8, d-1)
  // onStart: läuft, sobald die Frage wirklich gestellt wird (nicht, wenn schon eine läuft)
  const sendQuestion = async (asked, onStart = () => {}) => {
    const question = typeof asked === "string" ? asked : askInput.value;
    if (asking) { if (question.trim()) say("Es läuft schon eine Frage. Warte auf die Antwort."); return; }
    if (question.trim() && claudeBusy.other(cur.id, "ask")) { say(WORKING); return; } // «Anders erklären» oder Hineinschauen läuft: die Frage bleibt im Feld (Prüfung 7)
    asking = !!question.trim(); onStart(); if (asking) claudeBusy.take(cur.id, "ask");
    const fromField = typeof asked !== "string";
    if (asking && fromField && mine) dictation.fresh?.(); // gesendet: wer weiterspricht, diktiert eine neue Frage, nicht die alte nochmals (Prüfung 8, d-4)
    try {
      if (question.trim()) { pause(); say("Antwort wird geschrieben …"); }
      // Die Frage wird zur Tafel: ein bis zwei Schritte, die auf der Tafel weiterzeichnen (nicht beim Lernbegleiter, der nur einen Denkanstoss gibt).
      if (question.trim() && !tutorBox.checked && canBranch()) {
        const { at, base } = branchAt(lesson, stepIndex());
        say("Die Antwort wird an die Tafel gezeichnet …");
        try {
          const { steps, understood, readings } = await limited(() => boardAnswerFull(sample, { lesson, stepIndex: base, question, profile: profile(lesson), language: languageOf(lesson), clear: clearMode(), max: roomFor() }));
          if (!onLesson(cur) || !noteBox.isConnected) return;
          if (askInput.value === question) askInput.value = "";
          showBranch({ at, base, steps, question: question.trim(), understood, readings });
          return;
        } catch (e) { if (["rate_limited", "not_granted", "ai_timeout"].includes(e?.code)) throw e; } // sonst wie bisher als Text mit Skizze; Zeitlimit: melden, nicht still einen zweiten Aufruf beginnen (elfte Prüfung, C-4)
      }
      const answer = await limited(() => askQuestion({ sample, question, lesson, stepIndex: stepIndex(), profile: profile(lesson), language: languageOf(lesson), clear: clearMode(), tutor: tutorBox.checked, previous: tutorBox.checked ? lastExchange : null }));
      lastExchange = tutorBox.checked ? { question: question.trim().slice(0, 500), answer: answer.text.slice(0, 1200) } : null; // nur eine Rückfrage des Lernbegleiters geht in die nächste Frage mit
      if (!onLesson(cur) || !noteBox.isConnected) return; // die Ansicht wurde inzwischen neu aufgebaut
      say("");
      let drawing = null;
      if (answer.scene) { // die Antwort als kleines Tafelbild
        drawing = doc.createElementNS(SVG_NS, "svg"); drawing.setAttribute("class", "board mini"); drawing.setAttribute("role", "img"); drawing.setAttribute("aria-label", "Skizze zur Antwort"); drawing.setAttribute("data-ui-label", ""); drawing.setAttribute("translate", "no");
        renderScene(drawing, answer.scene); revealAll(drawing);
        const used = Math.max(...answer.scene.elements.filter((e) => e.type !== "arrow").map((e) => e.row + (e.rowSpan ?? 1)));
        drawing.setAttribute("viewBox", `0 0 960 ${Math.min(520, used * 130)}`);
      }
      const hadFocus = noteBox.contains(doc.activeElement), asked = h("p", { class: "hand", translate: "no", tabindex: "-1", text: question.trim() });
      noteBox.replaceChildren(h("div", { class: "note" }, asked,
        // «So verstanden» und andere Lesarten: ein Klick stellt die Lesart als neue Frage; «Frage umformulieren» holt die Frage zurück ins Feld
        understoodBox(h, { understood: answer.understood, readings: answer.readings, onReading: (r) => { cur.hushAnswer?.(); sendQuestion(r); },
          onRephrase: () => { cur.hushAnswer?.(); askInput.value = question.trim(); if (mine) dictation.fresh?.(askInput.value); askInput.focus({ preventScroll: true }); askInput.scrollIntoView?.({ block: "nearest" }); /* am Handy stand das Feld sonst ausserhalb des Bilds */ } }), drawing, h("p", { class: "answer", translate: "no", text: answer.text }),
        h("div", { class: "controls" }, h("button", { type: "button", "data-act": "deepen", text: "Als Unterlektion vertiefen", onclick: () => branch(question.trim()) }),
          notes.keepButton(question.trim(), answer.text, noteStep()))));
      if (hadFocus) asked.focus({ preventScroll: true }); // eine Lesart wurde angeklickt: der Fokus bleibt bei der neuen Antwort (nicht auf body)
      onAnswer(); // die Antwort steht im Reiter «Fragen und Notizen»
      cur.answering = true; // bis zum nächsten Schritt baut sich die Ansicht nicht neu auf (die Antwort ginge sonst verloren)
      if (askInput.value === question) { askInput.value = ""; if (mine) dictation.fresh?.(); } // nur die gestellte Frage wegräumen, nicht inzwischen Getipptes; ein weiteres Diktat beginnt von vorn
      // Ein Mikrofon (hier, «Tafel erklären», «Aufbauen») bringt die vorgelesene Antwort zum Schweigen (Prüfung 5.12. Abend, Klein)
      speakHushable(cur, voice, [{ text: answer.text, language: languageOf(lesson), clear: clearMode() }], { rate: speechRate() }); // im gewählten Sprechtempo
    } catch (e) { if (onLesson(cur)) { say(timeoutText(e, messageOf)); if (fromField && mine && askInput.value === question) dictation.fresh?.(question); /* die Frage steht noch im Feld: das Diktat hängt wieder an */ } }
    finally { if (asking) { claudeBusy.free(cur.id, "ask"); setTimeout(() => cur.tryIdle?.(), 0); /* eine wartende Fassung erscheint, sobald nichts mehr läuft (Prüfung 8) */ } asking = false; }
  };
  // Lernbegleiter: antwortet mit Denkanstoss und Rückfrage statt mit der fertigen Lösung
  const tutorBox = h("input", { id: "tutor", type: "checkbox" }); tutorBox.checked = tutorOn();
  tutorBox.addEventListener("change", () => keepSetting({ tutor: tutorBox.checked })); // gilt, bis der Modus wechselt
  const tutorRow = h("label", { class: "check tutor" }, tutorBox, "Lernbegleiter: Denkanstoss und Rückfrage statt fertiger Antwort");
  const mic = h("button", { type: "button", "data-act": "mic", text: "Mikrofon" });
  mic.hidden = !dictation.available;
  // Das Diktat schreibt hierher; ein anderes Mikrofon (z. B. «Tafel erklären») kann es zwischendurch für sich nehmen, ein Klick hier holt es zurück.
  let mine = false; // das Diktat schreibt gerade in dieses Feld
  const claim = () => { const me = {}; mine = me; setDictTarget({
    text: (t) => { askInput.value = t; },
    state: (st, reason) => {
      if (reason === "taken") { if (mine === me) { mine = false; mic.textContent = "Mikrofon"; } return; }
      mic.textContent = st === "listening" && mine ? "Stopp" : "Mikrofon";
      mic.hidden = !dictation.available;
      if (reason === "not_granted") say("Das Mikrofon wurde nicht erlaubt. Tippe deine Frage ein.");
    } }); if (dictation.listening) mic.textContent = "Stopp"; };
  // Beim Neuaufbau derselben Lektion bleibt das Diktat bei den Sprachbefehlen, wenn sie zuhören (Nachprüfung 6)
  if (!(cur.listening && dictation.active && !dictation.stopping)) claim();
  // Hört gerade ein anderes Ziel zu (Sprachbefehle, «Tafel erklären»), übernimmt das Fragefeld, statt das Diktat zu beenden (Prüfung 6)
  mic.addEventListener("click", () => {
    if (dictation.active && !dictation.stopping && mine) { dictation.stop(); return; } // beendet die Plattform noch, zeigt der Knopf schon «Mikrofon»: der Klick startet neu (Prüfung 8, d-5)
    pause(); cur.hushAnswer?.(); claim();
    if (!dictation.listening) dictation.start();
  });
  askInput.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); sendQuestion(); } });
  const askRow = h("div", { class: "ask" }, askInput, mic, h("button", { type: "button", "data-act": "ask-send", text: "Fragen", onclick: () => sendQuestion() }));
  return { askInput, noteBox, askRow, tutorRow, sendQuestion };
}

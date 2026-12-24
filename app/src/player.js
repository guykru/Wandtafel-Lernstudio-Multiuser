// Schritt-Ablauf einer Lektion: zeichnen, sprechen, Auto-Play, «gesehen» melden.
import { renderScene, reveal, revealQuiet, revealAll, highlight, pointAt, playFlow, stopFlow } from "./scene.js";
import { sceneOf } from "./schema.js";
import { playAnim, resetAnim } from "./anim.js";
import { renderDemo } from "./demo.js";
import { renderImageStep, pulseSpots } from "./imageview.js";
import { createNarrator } from "./narrate.js";

const realWait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createPlayer({ lesson, svg, textEl, demoEl, imageEl = null, imageUrl = () => "", voice, autoPlay = false, pauseAtDemo = () => true, listenThrough = () => false, stepwise: stepwiseAtStart = false, busy = () => false, onHold = () => {},
  onStep = () => {}, onSeen = () => {}, onState = () => {}, wait = realWait, rate = () => undefined, onLine = () => {}, terms = [], onTerm = () => {}, demoExtra = () => {}, onFocusLost = () => {},
  narration = () => "classic", chalk, tr = (t) => t, decorate = () => {}, predict = () => null }) { // decorate(i): Markierungen an Tafel und Text, bevor der Erzählmodus den Text in Wörter zerlegt (verify-view.js) // narration: Einstellung «Schrift, Stimme und Tafel» (narrate.js); tr: Übersetzung für Texte an der Tafel
  const lastOf = () => lesson.steps.length - 1; // die Lektion kann wachsen, während sie offen ist
  let ended = false, heard = false, stepwise = !!stepwiseAtStart; // von selbst am letzten vorhandenen Schritt angekommen (Auto-Play oder «Am Stück anhören»)
  const seen = new Set();
  let index = 0, playing = false, token = 0, speaking = false, auto = autoPlay;
  let tail = false; // der letzte Satz ist gesprochen, der Ablauf am Schluss des Schritts läuft noch
  let flowGate = null; const freeFlow = () => { const f = flowGate; flowGate = null; f?.(); }; // Pause im Ablauf (Punkt 6): der Punkt wartet an der nächsten Station, bis «Wiedergabe» oder ein Wechsel ihn freigibt
  let gap = false; // der Schritt ist fertig, der nächste steht an
  let line = -1;   // zuletzt begonnener Satz des Schritts
  let finished = false; // der Schritt wurde zu Ende gesprochen
  let demoShown = -1;   // Schritt, dessen Demo gerade angezeigt wird
  let spokenRate;       // Tempo, mit dem die laufende Lesung begann
  let spokenMode;       // gewählte Stimme, mit der sie begann (Stumm oder Stimmwechsel in der Pause: der Satz beginnt neu)
  // Die gewählte, nicht die gerade wirksame Stimme: springt bei einem Limit die Ersatzstimme ein, ist das kein Wechsel.
  const chosen = () => voice.wanted?.() ?? voice.mode?.();
  const narr = createNarrator({ svg, textEl, mode: narration, tr, onReplay: (k) => replayLine(k), chalk });
  let again = false, held = null; // ein Satz wird auf Klick nochmals gesprochen (calm); held: der Stand, zu dem es danach zurückgeht
  let drawn = null; // Szene des gezeichneten Schritts (mit geerbten Elementen)
  const setPlaying = (v) => { if (playing !== v) { playing = v; onState({ index, playing }); } };

  // Begriffe der Lektion werden im Text anklickbar (längere zuerst, nur ganze Wörter).
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const words = [...new Set(terms.map((t) => String(t ?? "").trim()).filter((t) => t.length >= 3))].sort((a, b) => b.length - a.length);
  let termRe = null;
  try { termRe = words.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${words.map(esc).join("|")})(?![\\p{L}\\p{N}])`, "giu") : null; } catch { termRe = null; } // ältere Browser: Text bleibt einfach Text
  function fill(p, text) {
    if (!termRe) { p.textContent = text; return; }
    const doc = textEl.ownerDocument;
    let at = 0;
    for (const m of text.matchAll(termRe)) {
      if (m.index > at) p.appendChild(doc.createTextNode(text.slice(at, m.index)));
      const b = doc.createElement("button");
      b.type = "button"; b.className = "term"; b.textContent = m[0];
      const term = words.find((w) => w.toLowerCase() === m[0].toLowerCase()) ?? m[0];
      b.addEventListener("click", () => onTerm(term));
      p.appendChild(b);
      at = m.index + m[0].length;
    }
    if (at < text.length) p.appendChild(doc.createTextNode(text.slice(at)));
  }

  // Die Absätze entstehen einmal je Schritt; beim Satzwechsel wandert nur die Klasse «now» (ein Begriff im Text behält so den Tastaturfokus).
  // Gibt true zurück, wenn der Fokus auf einem der ersetzten Begriffe lag (er fiele sonst auf die Seite zurück).
  function showLines(step) {
    const doc = textEl.ownerDocument, had = !!doc.activeElement && doc.activeElement !== textEl && textEl.contains(doc.activeElement);
    textEl.replaceChildren();
    step.lines.forEach((l) => {
      const p = textEl.ownerDocument.createElement("p");
      fill(p, l.text);
      p.lang = l.language || "de"; // immer: die Seite selbst kann in einer anderen Sprache sein
      textEl.appendChild(p);
    });
    showWarn();
    return had;
  }
  // Hinweis «nicht belegt» oder «gemeldet»: nur zum Lesen, nach den Sprechzeilen (die Nummern der Zeilen bleiben).
  // warns: neuer Stand aus der Ansicht; er ändert den laufenden Schritt nicht und kommt nie in die gespeicherte Lektion.
  let warns = null;
  function showWarn() {
    const { warn = "", warnLang = "de" } = (warns ?? lesson.steps)[index] ?? {}, old = textEl.querySelector(".step-warn");
    if (!warn) { old?.remove(); return; }
    const p = old ?? textEl.ownerDocument.createElement("p");
    p.className = "step-warn meta"; p.lang = warnLang;
    if (p.textContent !== warn) p.textContent = warn;
    if (!old) textEl.appendChild(p);
  }
  // Nach onStep: der Schritttitel steht dann schon (die Ansicht setzt den Fokus dorthin).
  let imageHadFocus = false, boardFocus = null;
  // Lag der Fokus auf einem Kasten der Tafel, steht er danach auf demselben Kasten, sonst beim Schritttitel (Prüfung 5.12.2026)
  const refocus = (lost) => {
    const d = textEl.ownerDocument, a = d.activeElement, gone = !a || a === d.body || !a.isConnected, was = boardFocus; boardFocus = null;
    if (!gone) { imageHadFocus = false; return; }
    // Nur ein sichtbarer Kasten nimmt den Fokus (ein noch verborgener, «hidden», hat im Browser display: none; Prüfer)
    const same = was ? [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === was && n.getAttribute("tabindex") === "0" && !n.closest(".hidden, .gone")) : null;
    if (same) same.focus({ preventScroll: true });
    if ((same && d.activeElement !== same) || (!same && (lost || imageHadFocus || was !== null))) onFocusLost();
    imageHadFocus = false;
  };
  function markLine(current) {
    [...textEl.children].forEach((p, k) => p.classList.toggle("now", k === current));
  }

  // Zeichnet den Schritt: Bildschritte zeigen den Screenshot statt der Tafel.
  function draw(step) {
    const isImage = !!step.image && !!imageEl;
    svg.style.display = isImage ? "none" : "";
    if (imageEl) {
      // Lag der Fokus auf einer Markierung des Bildes, verschwindet sie jetzt: der Fokus geht danach zum Schritttitel (Prüfung 13).
      const a = imageEl.ownerDocument.activeElement; imageHadFocus = !!a && a !== imageEl && imageEl.contains(a);
      imageEl.hidden = !isImage;
      if (isImage) renderImageStep(imageEl, step.image, { url: imageUrl(step.image.assetId), canNext: index < lastOf(), onNext: () => go(index + 1) });
      else imageEl.replaceChildren();
    }
    const ba = svg.ownerDocument.activeElement;
    if (ba && ba !== svg && svg.contains(ba)) boardFocus = ba.closest?.("[data-el]")?.getAttribute("data-el") ?? "";
    const full = sceneOf(lesson, index);
    drawn = full;
    resetAnim(svg); renderScene(svg, full);
    revealQuiet(svg, full.inherited); // bei einem aufbauenden Schritt steht das Bisherige schon
    for (const l of full.carried) { revealQuiet(svg, l.reveal); playAnim(svg, l.anim, { quiet: true }); } // … samt dem Endzustand seiner Animationen
    return isImage;
  }
  let through = false;
  // Vorhersage vor dem Schritt (Lernideen Paket 2): fragt die Ansicht, hält die Wiedergabe sauber an und geht erst nach der Antwort (oder «Überspringen») weiter.
  // Eine Frage je Schritt. Solange sie offen ist, tut ein weiteres «Weiter» oder «Wiedergabe» nichts (kein Überspringen durch Doppelklick oder gehaltene Taste).
  // Von selbst weiterschalten («Am Stück», Standard «Am Stück abspielen») fragt nicht: dort hört jemand zu, ohne auf den Bildschirm zu schauen.
  const asked = new Set();
  let waiting = null;
  function advance(fromAuto = false) {
    const i = index + 1;
    if (waiting === i) return;
    const ask = asked.has(i) || (fromAuto && (through || listenThrough())) ? null : predict(i);
    if (!ask) { go(i); return; }
    asked.add(i);
    if (playing || speaking || tail) show(index); // mitten im Schritt: er wird zu Ende gezeichnet und die Stimme verstummt, nichts läuft hinter der Frage weiter
    gap = true; setPlaying(false); waiting = i;
    ask(() => { if (waiting === i) { waiting = null; go(i); } });
  }

  // Nach einem Schritt mit Demo oder Bild wartet die Wiedergabe, wenn es so eingestellt ist (Standard).
  const waitsForUser = (step) => (!!step.demo || !!step.image) && pauseAtDemo() !== false;

  // from: Satz, ab dem gesprochen wird (Spulen). Was davor erschien, steht schon an der Tafel.
  // keep: die Demo des Schritts behält ihren Zustand (Neustart des Satzes nach einem Tempowechsel).
  function go(i, from = 0, keep = false) {
    waiting = null; again = false; gap = false; tail = false; ended = false; heard = false;
    const prevIndex = index;
    index = Math.max(0, Math.min(lastOf(), i));
    const my = ++token; freeFlow();
    const step = lesson.steps[index];
    const start = Math.max(0, Math.min(step.lines.length - 1, Number.isInteger(from) ? from : 0));
    const same = prevIndex === index && (start > 0 || keep) && demoShown === index; // Spulen im selben Schritt: die Demo behält ihren Zustand
    line = start - 1; finished = false;
    const isImage = draw(step);
    if (start > 0 && !isImage) for (const l of step.lines.slice(0, start)) { revealQuiet(svg, l.reveal); playAnim(svg, l.anim, { quiet: true }); } // Zeile für Zeile, damit die Reihenfolge von Zeigen und Verblassen stimmt
    const lost = showLines(step);
    decorate(index);
    narr.prepare(step, drawn.elements, isImage);
    if (start > 0) narr.quiet(start);
    if (start === 0) onLine(index, -1, step.lines.length);
    if (!same) { renderDemo(demoEl, step.demo, { onHighlight: (ids) => highlight(svg, ids) }); if (step.demo) demoExtra(demoEl, step); demoShown = index; }
    speaking = true;
    onStep(index); narr.afterStep(); refocus(lost);
    setPlaying(true);
    spokenRate = rate(); spokenMode = chosen();
    voice.speak(step.lines.slice(start), { rate: spokenRate, onLine: (n) => {
      if (my !== token) return;
      const k = n + start;
      line = k;
      onLine(index, k, step.lines.length);
      const shown = step.lines[k]?.reveal ?? [];
      if (isImage) pulseSpots(imageEl, shown);
      else if (narr.active()) narr.line(k); // Erzählmodus: Elemente erscheinen beim Wort
      else { reveal(svg, shown); playAnim(svg, step.lines[k]?.anim); pointAt(svg, step.lines[k]?.focus ?? shown.at(-1) ?? null); }
      markLine(k);
    }, onWord: narr.active() ? (n, w, rest) => { if (my === token) narr.word(n + start, w, rest); } : null }).then(async (result) => {
      if (my !== token) return;
      speaking = false;
      // Von aussen unterbrochen (z. B. eine Antwort wird vorgelesen): Schritt gilt als angehalten.
      if (result !== "done") { through = false; narr.settle(); pointAt(svg, null); if (isImage) pulseSpots(imageEl, []); setPlaying(false); return; }
      finished = true;
      narr.end();
      revealAll(svg);
      pointAt(svg, null);
      if (isImage) pulseSpots(imageEl, []);
      else if (step.flow) {
        tail = true;
        const flowed = await playFlow(svg, step.flow, { wait: async () => { await wait(750); if (my === token && !playing) await new Promise((r) => { flowGate = r; }); } }); // in der Pause hält der Ablauf an (wie die Kreide)
        if (my !== token) return;
        tail = false;
        // Der Ablauf wurde von Hand neu gestartet: nicht mitten hinein weiterblättern.
        if (flowed === "stopped") { if (!seen.has(index)) { seen.add(index); onSeen(index); } gap = (stepwise || through || listenThrough() || (auto && !waitsForUser(step))) && index < lastOf(); setPlaying(false); return; } // gap: «Wiedergabe» geht danach zum nächsten Schritt, wenn es ohnehin weiterginge (wie replayLine; Prüfung 15)
      }
      if (!seen.has(index)) { seen.add(index); onSeen(index); }
      const going = through || listenThrough() || (auto && !waitsForUser(step));
      if (stepwise) { gap = true; setPlaying(false); return; } // Schritt für Schritt: hier halten, «Wiedergabe» spielt den nächsten
      // Wer die Demo gerade bedient, wird nicht weggeblättert: die Wiedergabe hält, «Wiedergabe» geht danach zum nächsten Schritt.
      if (going && busy() && index < lastOf()) { gap = true; setPlaying(false); onHold(index); return; }
      const wants = going;
      if (through && index >= lastOf()) { through = false; heard = true; } // am Stück angehört: am Schluss gilt wieder die normale Einstellung (heard: falls die Lektion noch wächst)
      const onward = wants && index < lastOf();
      ended = wants && !onward && playing; // in der Pause fertig geworden: eine wachsende Lektion spielt nicht von selbst weiter
      // In der Pause fertig geworden (Pause während des Ablaufs): «Wiedergabe» geht danach zum nächsten Schritt, nicht nochmals durch diesen
      // (auch zu einem, der erst noch dazukommt: play() prüft, ob es ihn gibt).
      if (wants && !playing) { gap = true; return; }
      if (onward) {
        gap = true;
        await wait(800);
        if (my === token && playing) advance(true);
      } else setPlaying(false);
    });
  }

  function show(i) {
    waiting = null; again = false; gap = false; tail = false; ended = false;
    index = Math.max(0, Math.min(lastOf(), i));
    token++; freeFlow();
    voice.stop();
    const step = lesson.steps[index];
    draw(step);
    revealAll(svg);
    for (const l of step.lines) { revealQuiet(svg, l.reveal); playAnim(svg, l.anim, { quiet: true }); } // geerbte Zustände hat draw() schon gesetzt
    pointAt(svg, null);
    const lost = showLines(step);
    decorate(index);
    narr.prepare(step, drawn.elements, !!step.image && !!imageEl); narr.quiet(step.lines.length);
    renderDemo(demoEl, step.demo, { onHighlight: (ids) => highlight(svg, ids) }); if (step.demo) demoExtra(demoEl, step); demoShown = index;
    speaking = false; finished = true;
    line = step.lines.length - 1;
    onStep(index); narr.afterStep(); refocus(lost);
    onLine(index, line, step.lines.length);
    setPlaying(false);
  }

  // Ruhiger Modus: Klick auf ein Element spricht den Satz, in dem es erscheint, nochmals – nur diesen Satz.
  // Die Tafel bleibt, wie sie ist; danach steht die Wiedergabe wieder dort, wo sie war.
  function replayLine(k) {
    const step = lesson.steps[index];
    if (!step?.lines[k]) return;
    // Was vom Ablauf noch ansteht, gilt danach wieder (Pause vor dem nächsten Schritt, «Am Stück anhören», Ende der Lektion).
    // Ein zweiter Klick, während der erste Satz noch läuft, behält den zuerst gemerkten Stand.
    const was = again && held ? held : { gap, ended, heard, through, line };
    held = was;
    // Mitten im Ablauf am Schluss des Schritts: der Schritt ist gesprochen und gilt als gesehen (wie bei einem von Hand neu gestarteten Ablauf).
    if (tail) { if (!seen.has(index)) { seen.add(index); onSeen(index); } was.gap = (stepwise || through || listenThrough() || (auto && !waitsForUser(step))) && index < lastOf(); }
    gap = false; tail = false;
    const my = ++token; freeFlow();
    voice.stop(); stopFlow(svg); again = true; spokenRate = rate(); spokenMode = chosen();
    speaking = true; line = k;
    onLine(index, k, step.lines.length); markLine(k);
    setPlaying(true);
    voice.speak([step.lines[k]], { rate: rate(), onLine: () => { if (my === token) narr.replay(k); }, onWord: (n, w, rest) => { if (my === token) narr.word(k, w, rest); } }).then((result) => {
      if (my !== token) return;
      speaking = false; again = false; held = null;
      ({ gap, ended, heard, line } = was);
      through = result === "done" ? was.through : false; // von aussen angehalten: «Am Stück anhören» endet wie bei jeder Unterbrechung
      narr.end(); if (!finished) pointAt(svg, null);
      if (was.line >= 0) { onLine(index, was.line, step.lines.length); markLine(was.line); } // Satzleiste und Text zeigen wieder, wo die Wiedergabe steht
      setPlaying(false);
    });
  }

  const api = {
    // Von aussen aufgerufen (Schrittübersicht, Wiederholen, Spulen) endet «Am Stück anhören» (der Knopf). Mit dem Standard
    // «am Stück abspielen» (listenThrough) läuft die Wiedergabe von der neuen Stelle weiter bis zum Schluss – nur «Pause» hält an.
    go(i, from) { through = false; go(i, from); },
    show(i) { through = false; show(i); },
    seek(k) { through = false; go(index, k); },
    // Den laufenden Satz neu beginnen (z. B. nach einem Tempowechsel): «Am Stück anhören» läuft dabei weiter.
    resay(k) { go(index, k, true); }, // keep: eine Demo behält ihren Zustand
    next() { through = false; if (index < lastOf()) advance(); }, // auch «Weiter»: die Vorhersage (Lernideen Paket 2) fragt vor dem nächsten Schritt
    prev() { through = false; if (index > 0) go(index - 1); },
    // Am Stück anhören: von vorn bis zum Schluss, auch über Schritte mit Demo oder Bild hinweg. Pause oder Blättern beendet das.
    listenAll() { stepwise = false; through = true; go(0); },
    // Schritt für Schritt: hält trotz «am Stück» nach jedem Schritt; beginnt beim aktuellen Schritt. Gilt, bis es ausgeschaltet wird.
    stepByStep(on) { stepwise = !!on; through = false; if (stepwise && !playing) api.play(); }, // läuft schon etwas, gilt es ab dem Ende dieses Schritts
    stepping: () => stepwise,
    play() {
      if (speaking && !playing) {
        // In der Pause wurde das Tempo geändert und die eingebaute Stimme spricht: sie kann es nicht übernehmen, also den Satz im neuen Tempo neu beginnen.
        // Die natürliche Stimme übernimmt es selbst (ein Neustart zählt zum Kontingent), ohne Stimme gibt es kein Tempo: dort einfach fortsetzen.
        if ((rate() !== spokenRate && voice.mode?.() === "system") || (!again && chosen() !== spokenMode)) go(index, Math.max(0, line), true);
        else { setPlaying(true); narr.resume(); voice.resume(); }
      }
      else if (tail && !playing) { narr.resume(); setPlaying(true); freeFlow(); } // Pause während des Ablaufs: er geht an der Station weiter, danach normal voran
      else if (!playing) { if (gap && index < lastOf()) advance(); else go(index, finished ? 0 : Math.max(0, line)); } // unterbrochen: beim selben Satz weiter
    },
    pause() { through = false; ended = false; heard = false; if (playing && speaking) narr.rest(); /* nach dem letzten Satz läuft nichts mehr, was der Erzähler anhalten müsste */ if (playing) { if (speaking) voice.pause(); setPlaying(false); } },
    setAutoPlay(v) { auto = !!v; },
    hasFlow: () => !!lesson.steps[index].flow && !lesson.steps[index].image,
    replayFlow: () => (lesson.steps[index].flow ? ((run) => { freeFlow(); return run; })(playFlow(svg, lesson.steps[index].flow, { wait: () => wait(750) })) : Promise.resolve("done")), // ein angehaltener Ablauf am Schrittende endet damit («stopped»)
    stop() { again = false; through = false; ended = false; heard = false; token++; freeFlow(); speaking = false; tail = false; voice.stop(); narr.stop(); if (imageEl) pulseSpots(imageEl, []); pointAt(svg, null); stopFlow(svg); setPlaying(false); },
    // Die Lektion ist gewachsen: war die Wiedergabe von selbst am Ende angekommen, läuft sie in den neuen Schritt weiter.
    more() {
      if (!(ended && !playing && index < lastOf())) return;
      // Wer die Demo gerade bedient, wird auch hier nicht weggeblättert: «Wiedergabe» geht danach zum neuen Schritt.
      if (busy()) { ended = false; gap = true; onHold(index); return; }
      const again = heard; go(index + 1); if (again) through = true;
    },
    warn(steps) { warns = steps; showWarn(); }, // steps: wie lesson.steps, mit warn und warnLang (refuted.js)
    // Der Schritt ist zu Ende gesprochen (kein Satz, kein Ablauf mehr unterwegs).
    stepDone: () => finished && !speaking && !tail,
    isSpeaking: () => speaking, // ein Satz des Schritts ist unterwegs (nicht in der Pause zwischen Schritten oder im Ablauf)
    state: () => ({ index, playing }),
    isThrough: () => !stepwise && (through || listenThrough()), // läuft von selbst bis zum Schluss («Am Stück anhören» oder der Standard)
    replaying: () => again, // ein Satz wird auf Klick nochmals gesprochen // «Am Stück anhören» läuft
    position: () => ({ index, line }),
  };
  return api;
}

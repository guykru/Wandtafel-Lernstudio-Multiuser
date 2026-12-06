// Sprachbefehle (Ideen-Paket, Idee 13): «weiter», «zurück», «nochmal», «stopp», «langsamer», «anders erklären», «merken», «was ist …?».
// Das Diktat startet nur aus einem Klick oder Tastendruck (Knopf «Hören», Taste H). Endet es von selbst, versucht die App einmal,
// gleich weiterzuhören; lässt der Browser das ohne Klick nicht zu, steht der Knopf wieder auf «Hören».
// Während die Stimme spricht, zählen nur kurze Befehle (ein ganzer Satz der Lektion ist nie ein Befehl), Fragen erst danach.

const WORDS = [
  ["next", ["weiter", "nächster schritt", "nächster", "next", "next step"]],
  ["prev", ["zurück", "vorheriger schritt", "back", "previous", "go back"]],
  ["replay", ["nochmal", "nochmals", "noch mal", "wiederholen", "again", "repeat"]],
  ["stop", ["stopp", "stop", "pause", "halt", "anhalten"]],
  ["play", ["los", "abspielen", "weiter abspielen", "wiedergabe", "play", "continue", "resume"]],
  ["slower", ["langsamer", "slower"]],
  ["faster", ["schneller", "faster"]],
  ["other", ["anders erklären", "erklär es anders", "erkläre es anders", "explain differently", "explain it differently"]],
  ["other-simple", ["einfacher", "einfacher erklären", "simpler", "explain it simpler"]],
  ["other-analogy", ["mit vergleich", "mit einem vergleich", "with an analogy", "analogy"]],
  ["other-technical", ["technischer", "more technical"]],
  ["mark", ["merken", "moment merken", "merk dir das", "bookmark", "remember this", "save this moment"]],
  ["mute", ["stumm", "mute", "unmute", "ton an", "ton aus"]],
  ["end", ["nicht mehr zuhören", "hör auf zuzuhören", "stop listening"]],
];
const norm = (t) => String(t ?? "").toLowerCase().normalize("NFC").replace(/[.,!?;:«»"“”„']/g, " ").replace(/\s+/g, " ").trim();
const LOOKUP = new Map(WORDS.flatMap(([act, ws]) => ws.map((w) => [norm(w), act])));
const ASK = /^(?:was ist|was sind|was bedeutet|wie funktioniert|warum|wozu|what is|what are|what does|how does|why)\s+\S/i;

// Liefert { act } oder { act: "ask", text } oder null. Nur ganze, kurze Äusserungen sind Befehle (höchstens 4 Wörter).
export function parseCommand(text) {
  const t = norm(text); if (!t) return null;
  if (LOOKUP.has(t)) return { act: LOOKUP.get(t) };
  const bare = t.replace(/^(?:bitte|please|claude|hey claude)\s+/, "").replace(/\s+(?:bitte|please)$/, "");
  if (LOOKUP.has(bare)) return { act: LOOKUP.get(bare) };
  const raw = String(text ?? "").trim();
  if (ASK.test(raw) && raw.length <= 200) return { act: "ask", text: /[?？]$/.test(raw) ? raw : `${raw}?` };
  return null;
}

// Knopf «Hören» in der Bedienleiste. acts: { next, prev, replay, stop, play, mute, mark, rate(dir), other(kind), ask(text) }.
// speaking(): die Stimme liest gerade einen Satz. Gibt { button, toggle } zurück (toggle für die Taste H) oder null ohne Diktat.
export function commandsPart(ctx, cur, { acts, speaking, say }) {
  const { h, dictation, setDictTarget, state } = ctx;
  if (!dictation?.available || state.settings?.voiceCommands !== true) return null;
  let on = false, restarts = [];
  // Schmal: ein Mikrofon-Zeichen, der Name für Vorleseprogramme (die Bedienleiste hat keinen Platz für ein weiteres Wort)
  const label = h("span", { class: "sr-only", text: "Hören" });
  const button = h("button", { type: "button", "data-act": "listen", "aria-pressed": "false", title: "Sprachbefehle: weiter, zurück, nochmal, stopp, langsamer, schneller, anders erklären, merken, «Was ist …?» (Taste H)" }, label);
  const NS = "http://www.w3.org/2000/svg", doc = button.ownerDocument, mk = (t, a) => { const e = doc.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
  const mic = mk("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "aria-hidden": "true" });
  mic.append(mk("rect", { x: "9", y: "3", width: "6", height: "12", rx: "3" }), mk("path", { d: "M5 11a7 7 0 0 0 14 0M12 18v3" })); button.prepend(mic);
  const show = (listening) => { label.textContent = listening ? "Hört zu" : "Hören"; button.setAttribute("aria-pressed", String(listening)); button.classList.toggle("listening", listening); };
  const run = (cmd, heard) => {
    const quote = `«${heard}»`;
    if (cmd.act === "end") { stop(); say("Sprachbefehle aus."); return; }
    if (cmd.act === "ask") { acts.ask(cmd.text); return; }
    if (cmd.act === "slower" || cmd.act === "faster") { const r = acts.rate(cmd.act === "slower" ? -1 : 1); say(r ? `Erkannt: ${quote} → Tempo ${r}` : `Erkannt: ${quote} – das Tempo ist schon am Rand.`); return; }
    if (cmd.act.startsWith("other")) { acts.other(cmd.act === "other" ? null : cmd.act.slice(6)); return; }
    acts[cmd.act]?.(); say(`Erkannt: ${quote}`);
  };
  const target = {
    text: () => {}, // Zwischenstände zeigen wir nicht: nur fertige Äusserungen zählen
    final: (t) => {
      if (!on || !cur.listening) return;
      const heard = String(t ?? "").trim(); if (!heard) return;
      const cmd = parseCommand(heard), busy = speaking();
      if (busy && (!cmd || cmd.act === "ask" || heard.split(/\s+/).length > 3)) return; // die eigene Stimme ist kein Befehl
      if (!cmd) { say(`Nicht verstanden: «${heard.slice(0, 60)}». Sag z. B. «weiter», «stopp» oder «Was ist …?».`); return; }
      run(cmd, heard.slice(0, 60));
    },
    state: (st, reason) => {
      const listening = st === "listening";
      show(listening && on);
      if (listening || !on) return;
      if (reason === "not_granted") { on = false; cur.listening = false; say("Das Mikrofon wurde nicht erlaubt. Die Knöpfe gehen weiterhin."); return; }
      if (["stopped", "viewer_stopped", "hidden"].includes(reason)) { on = false; cur.listening = false; return; }
      // von selbst beendet (z. B. Stille): einmal weiterhören; mehr als zweimal in 20 Sekunden hiesse, es geht hier nicht ohne Klick
      const now = Date.now(); restarts = restarts.filter((x) => now - x < 20000);
      if (restarts.length >= 2) { on = false; cur.listening = false; say("Das Zuhören hat aufgehört. Zum Weiterhören «Hören» drücken (Taste H)."); return; }
      restarts.push(now); dictation.start();
    } };
  const start = () => { on = true; cur.listening = true; restarts = []; setDictTarget?.(target); dictation.start(); say("Hört zu. Sag z. B. «weiter», «stopp», «langsamer» oder «Was ist …?»."); };
  function stop() { on = false; cur.listening = false; show(false); if (dictation.listening) dictation.stop(); }
  const toggle = () => { if (on) { stop(); say("Hört nicht mehr zu."); } else start(); }; // direkt aus Klick oder Taste: nichts vorher abwarten
  button.addEventListener("click", toggle);
  return { button, toggle };
}

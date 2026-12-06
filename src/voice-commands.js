// Sprachbefehle (Ideen-Paket, Idee 13): «weiter», «zurück», «nochmal», «stopp», «langsamer», «anders erklären», «merken», «was ist …?».
// Das Diktat startet nur aus einem Klick oder Tastendruck (Knopf «Hören», Taste H). Endet es von selbst, versucht die App einmal,
// gleich weiterzuhören; lässt der Browser das ohne Klick nicht zu, steht der Knopf wieder auf «Hören».
// Während die Stimme spricht und kurz danach, zählen nur kurze Befehle (ein ganzer Satz der Lektion ist nie ein Befehl), keine Fragen.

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
  ["mute", ["stumm", "mute", "unmute"]],
  ["end", ["nicht mehr zuhören", "hör auf zuzuhören", "stop listening"]],
];
const NATURAL = new Set(["", "silence", "timeout", "no_speech", "ended", "end", "idle"]); // Gründe für ein natürliches Ende des Diktats
const norm = (t) => String(t ?? "").toLowerCase().normalize("NFC").replace(/[.,!?;:«»"“”„']/g, " ").replace(/\s+/g, " ").trim();
const LOOKUP = new Map(WORDS.flatMap(([act, ws]) => ws.map((w) => [norm(w), act])));
const ASK = /^(?:was ist|was sind|was bedeutet|wie funktioniert|warum|wozu|what is|what's|what are|what does|how does|why)\s+\S/i;

// Liefert { act } oder { act: "ask", text } oder null. Nur ganze, kurze Äusserungen sind Befehle (höchstens 4 Wörter).
export function parseCommand(text) {
  const t = norm(text); if (!t) return null;
  if (LOOKUP.has(t)) return { act: LOOKUP.get(t) };
  const bare = t.replace(/^(?:bitte|please|claude|hey claude)\s+/, "").replace(/\s+(?:bitte|please)$/, "");
  if (LOOKUP.has(bare)) return { act: LOOKUP.get(bare) };
  const raw = String(text ?? "").trim();
  // eine Frage: ein Satz, höchstens 12 Wörter (vorgelesene Lektionssätze sind länger oder mehrere)
  if (ASK.test(raw.replace(/[’]/g, "'")) && raw.split(/\s+/).length <= 12 && !/[.!?]\s+\S/.test(raw)) return { act: "ask", text: /[?？]$/.test(raw) ? raw : `${raw}?` };
  return null;
}

// Knopf «Hören» in der Bedienleiste. acts: { next, prev, replay, stop, play, mute, mark, rate(dir), other(kind), ask(text) }.
// speaking(): die Stimme liest gerade einen Satz. Gibt { button, toggle } zurück (toggle für die Taste H) oder null ohne Diktat.
export function commandsPart(ctx, cur, { acts, speaking, say }) {
  const { h, dictation, setDictTarget, state } = ctx;
  if (!dictation?.available || state.settings?.voiceCommands !== true) return null;
  let on = false, restarts = [], lastBusy = 0, lastMiss = 0;
  // Schmal: ein Mikrofon-Zeichen; der Name bleibt «Hören», den Zustand sagt aria-pressed (die Bedienleiste hat keinen Platz für ein weiteres Wort)
  const button = h("button", { type: "button", "data-act": "listen", "aria-pressed": "false", title: "Sprachbefehle: weiter, zurück, nochmal, stopp, langsamer, schneller, anders erklären, merken, «Was ist …?» (Taste H)" }, h("span", { class: "sr-only", text: "Hören" }));
  const NS = "http://www.w3.org/2000/svg", doc = button.ownerDocument, mk = (t, a) => { const e = doc.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
  const mic = mk("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "aria-hidden": "true" });
  mic.append(mk("rect", { x: "9", y: "3", width: "6", height: "12", rx: "3" }), mk("path", { d: "M5 11a7 7 0 0 0 14 0M12 18v3" })); button.prepend(mic);
  const show = (listening) => { button.setAttribute("aria-pressed", String(listening)); button.classList.toggle("listening", listening); };
  const busy = () => { if (speaking()) lastBusy = Date.now(); return Date.now() - lastBusy < 1500; }; // die Erkennung liefert den Satz erst nach seinem Ende: kurze Nachlaufsperre
  const run = (cmd, heard) => {
    const quote = `«${heard}»`;
    if (cmd.act === "end") { stop(); say("Sprachbefehle aus."); return; }
    if (cmd.act === "ask") { acts.ask(cmd.text); return; }
    if (cmd.act === "slower" || cmd.act === "faster") { const r = acts.rate(cmd.act === "slower" ? -1 : 1); say(r ? `Erkannt: ${quote} → Tempo ${r}` : `Erkannt: ${quote} – das Tempo ist schon am Rand.`); return; }
    if (cmd.act.startsWith("other")) { acts.other(cmd.act === "other" ? null : cmd.act.slice(6)); return; }
    if (acts[cmd.act]?.() === false) return; // die Aktion hat selbst gemeldet, dass sie hier nicht geht
    say(`Erkannt: ${quote}`);
  };
  const target = {
    text: () => { busy(); }, // Zwischenstände zeigen wir nicht, merken uns aber, ob die Stimme dabei sprach
    final: (t) => {
      if (!on) return;
      const heard = String(t ?? "").trim(); if (!heard) return;
      const cmd = parseCommand(heard), words = heard.split(/\s+/).length;
      if (busy() && (!cmd || cmd.act === "ask" || words > 3)) return; // die eigene Stimme ist kein Befehl
      if (!cmd) { // nur kurze Äusserungen melden, höchstens alle 10 Sekunden (sonst überschwemmt Hintergrund die Statuszeile)
        if (words <= 4 && Date.now() - lastMiss > 10000) { lastMiss = Date.now(); say(`Nicht verstanden: «${heard.slice(0, 60)}». Sag z. B. «weiter», «stopp» oder «Was ist …?».`); }
        return;
      }
      run(cmd, heard.slice(0, 60));
    },
    state: (st, reason) => {
      const listening = st === "listening";
      if (reason === "taken") { on = false; show(false); return; } // ein anderes Mikrofon hat übernommen
      show(listening && on);
      if (listening || !on) return;
      if (reason === "not_granted") { off(); button.hidden = true; say("Das Mikrofon wurde nicht erlaubt. Die Knöpfe gehen weiterhin."); return; }
      // nur ein natürliches Ende (Stille, Zeitablauf) startet von selbst neu; mehr als zweimal in 20 Sekunden hiesse, es geht hier nicht ohne Klick
      const now = Date.now(); restarts = restarts.filter((x) => now - x < 20000);
      if (!NATURAL.has(reason ?? "") || restarts.length >= 2) {
        const mine = ["stopped", "viewer_stopped", "hidden"].includes(reason); off();
        if (!mine) say("Das Zuhören hat aufgehört. Zum Weiterhören «Hören» drücken (Taste H).");
        return;
      }
      restarts.push(now); dictation.start();
    } };
  function off() { on = false; cur.listening = false; show(false); }
  const start = () => {
    if (!dictation.available) { button.hidden = true; say("Das Mikrofon wurde nicht erlaubt. Die Knöpfe gehen weiterhin."); return; }
    on = true; cur.listening = true; restarts = []; setDictTarget?.(target);
    if (dictation.listening) show(true); else dictation.start(); // hört schon (z. B. das Fragefeld): übernehmen statt nochmals starten
    say("Hört zu. Sag z. B. «weiter», «stopp», «langsamer» oder «Was ist …?».");
  };
  function stop() { off(); if (dictation.listening) dictation.stop(); }
  const toggle = () => { if (on) { stop(); say("Hört nicht mehr zu."); } else start(); }; // direkt aus Klick oder Taste: nichts vorher abwarten
  button.addEventListener("click", toggle);
  // Neuaufbau der Lektion (Antwort an der Tafel, anders erklärt, Abgleich): hörte sie zu, hört sie weiter
  if (cur.listening && dictation.listening) { on = true; setDictTarget?.(target); show(true); } else cur.listening = false;
  return { button, toggle };
}

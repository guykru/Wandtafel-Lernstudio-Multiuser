// Einmaliger Hinweis in der Lektion: Der Erzählmodus ist der Standard, braucht aber Bewegung. Ist «Ruhige Darstellung»
// eingeschaltet (Standard in «Klar strukturiert»), gilt still der ruhige Modus – der Hinweis bietet das Umschalten an.
// Die Regel bleibt: «Ruhige Darstellung» schaltet jede Bewegung ab; umgeschaltet wird nur auf ausdrücklichen Klick.
export function narrationHint(ctx, onClose = () => {}) {
  const { h, state, win, keepSetting, calmOn, applyCalm, again } = ctx;
  if (ctx.doc?.documentElement.classList.contains("kids-locked")) return null; // Eltern-Sperre: die Knöpfe hätten keine Wirkung (elfte Prüfung, B-6)
  const s = state.settings ?? {};
  const story = !["calm", "classic"].includes(s.narration); // gewählt oder Standard
  // Nicht, wenn das System «Bewegung reduzieren» meldet oder die Animationen ausgeschaltet sind: dann bliebe es ohnehin ruhig.
  if (s.narrationHint === false || !story || !calmOn() || s.anim === false || win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return null;
  const box = h("div", { id: "narration-hint", class: "note", role: "group", "aria-label": "Hinweis zum Erzählmodus" },
    h("p", { text: "Neu: Erzählmodus – die Tafel zeichnet im Takt der Stimme. Er braucht Bewegung; «Ruhige Darstellung» ist eingeschaltet." }),
    h("div", { class: "controls" },
      h("button", { type: "button", class: "primary", "data-act": "narration-on", text: "Erzählmodus einschalten", onclick: () => {
        keepSetting({ calm: false, narration: "story", narrationHint: false });
        applyCalm(false);
        // Die Lektion neu aufbauen, am selben Schritt: der Erzählmodus gilt sofort.
        const cur = state.current, at = cur?.player?.position?.().index;
        cur?.player?.stop();
        if (cur && Number.isInteger(at)) cur.startAt = at;
        if (cur) cur.focusPlay = true; // der Neuaufbau gibt den Fokus der Wiedergabe (Prüfung 12: sonst landete er auf <body>)
        again();
      } }),
      h("button", { type: "button", "data-act": "narration-stay", text: "Ruhig bleiben", onclick: () => { keepSetting({ narrationHint: false }); box.remove(); onClose(); } })));
  return box;
}

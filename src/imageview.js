// Bildschritt: Screenshot mit anklickbaren Markierungen. Texte nur über textContent.
export function renderImageStep(el, image, { url = "", onNext = () => {}, canNext = false, quiz = null } = {}) {
  const doc = el.ownerDocument;
  el.replaceChildren();
  const info = doc.createElement("div");
  info.className = "spotinfo"; info.setAttribute("aria-live", "polite");
  const say = (label, text) => {
    info.replaceChildren();
    if (label) { const l = doc.createElement("p"); l.className = "label hand"; l.textContent = label; info.appendChild(l); }
    if (text) { const t = doc.createElement("p"); t.className = "text"; t.textContent = text; info.appendChild(t); }
  };
  if (!url) {
    const p = doc.createElement("p"); p.className = "meta"; p.textContent = "Das Bild ist hier nicht verfügbar.";
    el.appendChild(p); el.appendChild(info);
    return;
  }
  const shot = doc.createElement("div"); shot.className = "shot";
  const img = doc.createElement("img");
  img.src = url; img.alt = image.alt || "Screenshot";
  img.addEventListener("error", () => {
    const p = doc.createElement("p"); p.className = "meta"; p.textContent = "Das Bild ist hier nicht verfügbar.";
    shot.replaceWith(p);
  });
  shot.appendChild(img);
  const main = image.spots.find((s) => s.next);
  image.spots.forEach((s, i) => {
    const b = doc.createElement("button");
    b.type = "button"; b.className = quiz ? "spot quiet" : "spot" + (s.next ? " next" : "");
    b.dataset.spot = s.id;
    b.style.left = s.x + "%"; b.style.top = s.y + "%"; b.style.width = s.w + "%"; b.style.height = s.h + "%";
    // In einer Aufgabe verrät nichts die Lösung: keine Nummer, keine Beschriftung.
    b.setAttribute("aria-label", quiz ? `Stelle ${i + 1}` : s.label || `Markierung ${i + 1}`);
    if (!quiz) { const n = doc.createElement("span"); n.className = "num"; n.textContent = String(i + 1); n.setAttribute("aria-hidden", "true"); b.appendChild(n); }
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (quiz) { quiz.onPick(s.id); return; }
      if (s.next && canNext) onNext(); else say(s.label || `Markierung ${i + 1}`, s.text);
    });
    shot.appendChild(b);
  });
  shot.addEventListener("click", () => {
    if (quiz) { quiz.onPick(null); return; }
    if (main && canNext) say("", `Die markierte Stelle «${main.label || "Weiter"}» führt weiter.`);
  });
  el.appendChild(shot); el.appendChild(info);
}

export function pulseSpots(el, ids) {
  const want = Array.isArray(ids) ? ids : [];
  for (const b of el.querySelectorAll("button.spot")) b.classList.toggle("pulse", want.includes(b.dataset.spot));
}

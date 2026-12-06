// Wiederholen nach Abstand (Modus «Lernen»): nur fällige Karten, nach dem Umdrehen «Gewusst» oder «Nochmals».
// due: Indizes der fälligen Karten; onRate(index, known) speichert die Bewertung; after: Text für danach (z. B. nächster Termin).
// onShow(i): die Karte mit Index i steht jetzt vorn (z. B. um ihre Lektion anzuzeigen).
// hush(): beendet das Vorlesen; die Karte ruft es beim Umdrehen, Bewerten und Blättern, wenn sie vorgelesen wurde (Prüfung 5.12.2026 nachmittags).
// «Vorlesen» gilt für alle Kartenkästen einer Seite (Wiederholung und «Alle Karten» nebeneinander): Blättern im einen bringt auch
// das Vorlesen im anderen zum Schweigen (Prüfung 5.12. Abend).
const SPOKE = new WeakSet();
// Eine Kartenseite ist { text, language } oder (ältere und rohe Lektionen) ein blosser Text – beides gilt (Prüfung 5: die gemischte Wiederholung zeigte sonst leere Karten).
const textOf = (s) => String((s && typeof s === "object" ? s.text : s) ?? "");
const langOf = (s) => (s && typeof s === "object" && s.language) || "de";
export function renderReview(el, cards, { due = [], onRate = () => {}, speak, hush = () => {}, after = "", onDone = () => {}, onShow = () => {} } = {}) {
  const doc = el.ownerDocument;
  el.replaceChildren();
  const list = Array.isArray(cards) ? cards : [];
  const queue = due.filter((i) => list[i]);
  const mk = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  let started; // eslint: wird unten gesetzt
  const finish = () => {
    const done = mk("p", "empty", "Für heute ist alles wiederholt."); done.setAttribute("role", "status"); done.tabIndex = -1;
    el.removeAttribute("data-review");
    el.replaceChildren(done);
    const more = typeof after === "function" ? after() : after;
    if (more) el.appendChild(mk("p", "meta", more));
    if (started) { done.focus?.(); onDone(); }
  };
  started = false;
  if (!queue.length) { finish(); return; }
  started = true;
  el.setAttribute("data-review", "running"); // eine Wiederholung läuft: ein Moduswechsel soll sie nicht abbrechen
  let back = false;
  const quiet = () => { if (SPOKE.has(doc)) { SPOKE.delete(doc); hush(); } };
  const card = mk("button", "card"); card.type = "button";
  const face = mk("span"); face.setAttribute("translate", "no"); card.appendChild(face); // nur der Kartentext bleibt unübersetzt, der Vorsatz im aria-label nicht
  const count = mk("span", "count");
  const nextMsg = mk("p", "msg review-next"); nextMsg.setAttribute("role", "status");
  const live = announcer(doc); // sagt Vorleseprogrammen die gezeigte Seite an (Prüfung 16: der Fokus bleibt auf der Karte, nur ihr Name änderte sich)
  const bar = mk("div", "controls");
  const btn = (label, fn) => { const b = mk("button", "", label); b.type = "button"; b.addEventListener("click", fn); bar.appendChild(b); return b; };
  const side = () => (back ? list[queue[0]].back : list[queue[0]].front);
  const show = () => {
    face.textContent = textOf(side()); card.lang = face.lang = langOf(side());
    card.setAttribute("aria-label", (back ? "Rückseite: " : "Vorderseite: ") + textOf(side()));
    count.textContent = `Noch ${queue.length} fällig`;
    if (doc.activeElement === card) live.say(back, side()); // nur wenn der Fokus schon auf der Karte liegt: sonst liest das Vorleseprogramm die Karte beim Fokuswechsel ohnehin (Nachprüfung 16)
    onShow(queue[0]);
    known.hidden = again.hidden = !back;
    reveal.hidden = back;
    hint.hidden = back;
    typed.hidden = back;
    if (back) { compare(); if (nextMsg.textContent && reveal.hidden) nextMsg.textContent = ""; } else { compareBox.hidden = true; }
  };
  const answer = (ok) => {
    quiet();
    const i = queue.shift();
    const due = onRate(i, ok);
    nextMsg.textContent = ok ? whenBack(due) : ""; // nach «Gewusst»: wann die Karte wiederkommt (Punkt 7b), ohne Bewegung
    if (!ok) queue.push(i); // kommt in dieser Runde nochmals
    back = false; typed.value = "";
    if (!queue.length) { finish(); return; }
    show(); card.focus();
  };
  card.addEventListener("click", () => { quiet(); back = !back; show(); });
  // Freiwillig: die eigene Antwort zuerst eintippen (aktiver Abruf); nach dem Aufdecken steht sie neben der richtigen.
  const typed = mk("input", "review-answer"); typed.type = "text"; typed.id = "review-answer"; typed.setAttribute("aria-label", "Deine Antwort (freiwillig)"); typed.placeholder = "Deine Antwort (freiwillig)"; typed.autocomplete = "off"; typed.spellcheck = false;
  typed.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); reveal.click(); } });
  const compareBox = mk("p", "meta review-compare"); compareBox.hidden = true;
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();
  function compare() {
    const mine = typed.value.trim();
    compareBox.hidden = !mine;
    if (!mine) return;
    const right = textOf(list[queue[0]].back);
    // Feste Wörter übersetzbar, die Antwort selbst nicht.
    const own = (...kids) => { const s = mk("span"); s.setAttribute("translate", "no"); s.append(...kids); return s; };
    if (norm(mine) === norm(right)) { compareBox.replaceChildren(mk("span", "", "Deine Antwort:"), " ", own(mine), " ", mk("span", "", "– stimmt überein.")); return; }
    // Wörter, die in der richtigen Antwort nicht vorkommen, sind markiert.
    const words = new Set(norm(right).split(" "));
    compareBox.replaceChildren(mk("span", "", "Deine Antwort:"), " ", own(...mine.split(/(\s+)/).map((w) => (w.trim() && !words.has(norm(w)) ? mk("mark", "", w) : doc.createTextNode(w)))));
  }
  const reveal = btn("Antwort zeigen", (ev) => { if (ev?.detail > 1) return; /* Doppelklick auf «Gewusst»: die nächste Antwort bleibt zu (Prüfung 13) */ quiet(); back = true; show(); card.focus(); }); reveal.dataset.act = "review-reveal"; reveal.setAttribute("aria-keyshortcuts", "Space");
  const known = btn("Gewusst", (ev) => { if (ev?.detail > 1) return; answer(true); }); /* der zweite Klick eines Doppelklicks auf «Antwort zeigen» zählt nicht (Prüfung 12) */ known.dataset.act = "review-known"; known.setAttribute("aria-keyshortcuts", "G");
  const again = btn("Nochmals", (ev) => { if (ev?.detail > 1) return; answer(false); }); again.dataset.act = "review-again"; again.setAttribute("aria-keyshortcuts", "N");
  if (speak) btn("Vorlesen", () => { SPOKE.add(doc); speak({ text: textOf(side()), language: langOf(side()) }); });
  bar.appendChild(count);
  const hint = mk("p", "meta", "Überleg dir die Antwort, dann «Antwort zeigen».");
  const keys = mk("p", "meta review-keys", "Tasten: Leertaste: Antwort zeigen · G: Gewusst · N: Nochmals");
  // Tasten: nur ausserhalb von Eingabefeldern; die Leertaste auf einem Knopf bleibt dessen Klick.
  el.addEventListener("keydown", (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.target?.closest?.("input, textarea, select")) return;
    if (!el.hasAttribute("data-review")) return; // fertig («Für heute ist alles wiederholt»): keine Karte mehr, die Tasten tun nichts (Prüfung 15)
    const k = ev.key.toLowerCase();
    if (k === " " && !back && !ev.target?.closest?.("button")) { ev.preventDefault(); reveal.click(); }
    else if (k === "g" && back) { ev.preventDefault(); known.click(); }
    else if (k === "n" && back) { ev.preventDefault(); again.click(); }
  });
  el.append(nextMsg, card, typed, compareBox, hint, bar, keys, live.el);
  show();
}

// Karteikarten: umdrehen, blättern, vorlesen. Ohne Bewertung und ohne Zähler für richtig/falsch.
export function renderCards(el, cards, { speak, hush = () => {} } = {}) {
  const doc = el.ownerDocument;
  el.replaceChildren();
  const list = Array.isArray(cards) ? cards : [];
  if (!list.length) {
    const p = doc.createElement("p");
    p.className = "empty";
    p.textContent = "Zu dieser Lektion gibt es noch keine Karteikarten.";
    el.appendChild(p);
    return;
  }
  let i = 0, back = false;
  const quiet = () => { if (SPOKE.has(doc)) { SPOKE.delete(doc); hush(); } };
  const card = doc.createElement("button");
  card.type = "button"; card.className = "card";
  const face = doc.createElement("span"); face.setAttribute("translate", "no"); card.appendChild(face); // Inhalt der Lektion; der Vorsatz im aria-label wird übersetzt
  const count = doc.createElement("span"); count.className = "count";
  const bar = doc.createElement("div"); bar.className = "controls";
  const mk = (label, fn) => { const b = doc.createElement("button"); b.type = "button"; b.textContent = label; b.addEventListener("click", fn); bar.appendChild(b); return b; };
  const side = () => (back ? list[i].back : list[i].front);
  const show = () => {
    face.textContent = textOf(side());
    card.lang = face.lang = langOf(side());
    card.setAttribute("aria-label", (back ? "Rückseite: " : "Vorderseite: ") + textOf(side()));
    count.textContent = `Karte ${i + 1} von ${list.length}`;
    prevBtn.setAttribute("aria-disabled", i === 0 ? "true" : "false"); nextBtn.setAttribute("aria-disabled", i >= list.length - 1 ? "true" : "false"); // an den Enden gesperrt, der Fokus bleibt (Punkt 7a)
    if (shown) live.say(back, side(), count.textContent); shown = true; // beim ersten Zeigen nichts ansagen
  };
  const live = announcer(doc); let shown = false;
  card.addEventListener("click", () => { quiet(); back = !back; show(); });
  const prevBtn = mk("Zurück", () => { if (i > 0) { quiet(); i--; back = false; show(); } });
  const nextBtn = mk("Weiter", () => { if (i < list.length - 1) { quiet(); i++; back = false; show(); } });
  if (speak) mk("Vorlesen", () => { SPOKE.add(doc); speak({ text: textOf(side()), language: langOf(side()) }); });
  bar.appendChild(count);
  el.appendChild(card); el.appendChild(bar); el.appendChild(live.el);
  show();
}

// Unsichtbare Statuszeile für Vorleseprogramme: «[Karte 2 von 5] Vorderseite: …» – jedes Stück für sich übersetzbar, der Kartentext in seiner Sprache.
function announcer(doc) {
  const el = doc.createElement("p"); el.className = "sr-only"; el.setAttribute("role", "status");
  const span = (t) => { const s = doc.createElement("span"); s.textContent = t; return s; };
  const say = (back, side, where = "") => {
    const text = span(textOf(side)); text.setAttribute("translate", "no"); text.lang = langOf(side);
    el.replaceChildren(...(where ? [span(where), doc.createTextNode(" ")] : []), span(back ? "Rückseite:" : "Vorderseite:"), doc.createTextNode(" "), text);
  };
  return { el, say };
}

// «Gewusst. Die Karte kommt am Mo, 08.12. wieder.» – due: Termin aus onRate (ISO); ohne gültigen Termin nichts.
const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
function whenBack(due) {
  const t = Date.parse(typeof due === "string" ? due : "");
  if (!Number.isFinite(t)) return "";
  const d = new Date(t), two = (n) => String(n).padStart(2, "0");
  return `Gewusst. Die Karte kommt am ${DAYS[d.getDay()]}, ${two(d.getDate())}.${two(d.getMonth() + 1)}. wieder.`;
}

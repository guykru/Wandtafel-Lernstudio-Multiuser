import { DOUBT_TEXT } from "./refuted.js";
// Wiederholen nach Abstand (Modus «Lernen»): nur fällige Karten, nach dem Umdrehen «Gewusst» oder «Nochmals».
// due: Indizes der fälligen Karten; onRate(index, known, unsaved) speichert die Bewertung und ruft unsaved(), wenn das Speichern fehlschlug; after: Text für danach (z. B. nächster Termin).
// onShow(i): die Karte mit Index i steht jetzt vorn (z. B. um ihre Lektion anzuzeigen).
// hush(): beendet das Vorlesen; die Karte ruft es beim Umdrehen, Bewerten und Blättern, wenn sie vorgelesen wurde (Prüfung 5.12.2026 nachmittags).
// «Vorlesen» gilt für alle Kartenkästen einer Seite (Wiederholung und «Alle Karten» nebeneinander): Blättern im einen bringt auch
// das Vorlesen im anderen zum Schweigen (Prüfung 5.12. Abend).
const SPOKE = new WeakSet();
const UNSAVED = "Die Bewertung wurde nicht gespeichert. Die Karte bleibt fällig."; // derselbe Wortlaut wie in der Runde (round.js)
// Eine Kartenseite ist { text, language } oder (ältere und rohe Lektionen) ein blosser Text – beides gilt (Prüfung 5: die gemischte Wiederholung zeigte sonst leere Karten).
const textOf = (s) => String((s && typeof s === "object" ? s.text : s) ?? "");
// Karte, die eine nicht belegte Aussage betreffen kann (refuted.js, Prüfung PR 287, W7): Hinweis an der Karte statt zu raten
const doubtOf = (doc) => { const p = doc.createElement("p"); p.className = "card-doubt meta"; p.setAttribute("role", "note");
  p.textContent = DOUBT_TEXT; p.hidden = true; return p; };
const langOf = (s) => (s && typeof s === "object" && s.language) || "de";
export function renderReview(el, cards, { grades = 2, due = [], onRate = () => {}, whenKnown = null, speak, hush = () => {}, after = "",
  onDone = () => {}, onShow = () => {}, onLeft = () => {}, extra = null, frontOf = null } = {}) {
  const doc = el.ownerDocument;
  el.replaceChildren();
  const list = Array.isArray(cards) ? cards : [];
  const queue = due.filter((i) => list[i]);
  const mk = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  let started; // eslint: wird unten gesetzt
  let done = null, moreEl = null; // Abschluss: bleibt erreichbar, falls eine Bewertung erst danach als «nicht gespeichert» zurückkommt
  const afterText = () => (typeof after === "function" ? after() : after);
  let lost = false; // eine Bewertung dieser Runde wurde nicht gespeichert: die Meldung bleibt bis zum Schluss und ersetzt «alles wiederholt» (Nachprüfung 11, N-4)
  const finish = () => {
    done = lost ? mk("p", "msg review-next", UNSAVED) : mk("p", "empty", "Für heute ist alles wiederholt."); done.setAttribute("role", "status"); done.tabIndex = -1;
    el.removeAttribute("data-review");
    el.replaceChildren(done);
    const more = afterText();
    if (more) el.appendChild((moreEl = mk("p", "meta", more)));
    onLeft(0);
    if (started) { done.focus?.(); onDone(); }
  };
  started = false;
  if (!queue.length) { finish(); return; }
  started = true;
  el.setAttribute("data-review", "running"); // eine Wiederholung läuft: ein Moduswechsel soll sie nicht abbrechen
  let back = false;
  const quiet = () => { if (SPOKE.has(doc)) { SPOKE.delete(doc); hush(); } };
  // Karte im Stil der Player-Leiste (Guy, 7.12.2026): Etikett Frage/Antwort, Vorlesen in der Ecke, eigene Antwort in der Fusszeile der Karte
  const card = mk("button", "card"); card.type = "button";
  const face = mk("span"); face.setAttribute("translate", "no"); card.appendChild(face); // nur der Kartentext bleibt unübersetzt, der Vorsatz im aria-label nicht
  const count = mk("span", "count");
  const tally = mk("span", "card-tally");
  const order = [...queue], marks = new Map(); // je Karte der Runde ein Strich: gewusst, nochmals oder offen
  const bars = mk("div", "card-bars"); bars.setAttribute("aria-hidden", "true");
  for (let k = 0; k < order.length; k++) bars.appendChild(mk("i"));
  density(bars, order.length);
  const nextMsg = mk("p", "msg review-next"); nextMsg.setAttribute("role", "status");
  const live = announcer(doc); // sagt Vorleseprogrammen die gezeigte Seite an (Prüfung 16: der Fokus bleibt auf der Karte, nur ihr Name änderte sich)
  const bar = mk("div", "controls review-rate");
  const btn = (label, fn) => { const b = mk("button", "", label); b.type = "button"; b.addEventListener("click", fn); bar.appendChild(b); return b; };
  // Wechselnde Formulierung (Idee 1, 16.12.2026): frontOf(i) liefert eine andere Fassung der Frage oder null;
  // «Ursprüngliche Frage zeigen» gilt für diese Karte.
  let variant = null, original = false;
  const pickVariant = () => {
    variant = null; original = false;
    try { variant = frontOf ? frontOf(queue[0]) : null; } catch { /* nie die Karte blockieren */ }
  };
  const vFront = () => (variant && !original ? { text: variant.text, language: langOf(list[queue[0]].front) } : list[queue[0]].front);
  const side = () => (back ? list[queue[0]].back : vFront());
  const sideLabel = mk("span", "card-side");
  const vChip = mk("span", "card-variant"); vChip.hidden = true;
  const vBtn = mk("button", "card-original", "Ursprüngliche Frage zeigen"); vBtn.type = "button"; vBtn.dataset.act = "card-original"; vBtn.hidden = true;
  vBtn.addEventListener("click", () => { quiet(); original = true; show(); card.focus(); });
  const top = mk("div", "card-top"); top.append(sideLabel, vChip);
  const foot = mk("div", "card-foot");
  const box = mk("div", "flashcard"); box.append(top, card, foot);
  const doubt = doubtOf(doc); box.appendChild(doubt);
  const extraBox = mk("div", "card-extra"); box.appendChild(extraBox); // z. B. das Merkbild (Lernideen Paket 2), nur auf der Antwortseite
  const drawBars = () => {
    [...bars.children].forEach((b, k) => { const m = marks.get(order[k]); b.className = order[k] === queue[0] ? "now" : m ?? ""; });
    const ok = [...marks.values()].filter((m) => m === "ok").length, no = [...marks.values()].filter((m) => m === "again").length;
    tally.textContent = `${ok} gewusst · ${no} nochmals`;
  };
  const show = () => {
    face.textContent = textOf(side()); card.lang = face.lang = langOf(side());
    card.setAttribute("aria-label", (back ? "Rückseite: " : "Vorderseite: ") + textOf(side()));
    sideLabel.textContent = back ? "Antwort" : "Frage"; box.classList.toggle("back", back);
    const vOn = !back && !!variant && !original; vChip.hidden = !vOn; vBtn.hidden = !vOn;
    vChip.textContent = vOn ? `anders gefragt · Fassung ${variant.k} von ${variant.n}` : "";
    count.textContent = `Noch ${queue.length} fällig`;
    onLeft(queue.length);
    drawBars();
    if (doc.activeElement === card) live.say(back, side()); // nur wenn der Fokus schon auf der Karte liegt: sonst liest das Vorleseprogramm die Karte beim Fokuswechsel ohnehin (Nachprüfung 16)
    onShow(queue[0]);
    doubt.hidden = list[queue[0]]?.doubt !== true;
    extraBox.replaceChildren(); let more = null; try { more = back && extra ? extra(queue[0]) : null; } catch { /* ein Zusatz darf die Karte nie blockieren */ } if (more) extraBox.appendChild(more);
    known.hidden = again.hidden = !back; if (hard) hard.hidden = easy.hidden = !back;
    reveal.hidden = back;
    typed.hidden = back; keys.hidden = back;
    const t = back && whenKnown ? Date.parse(whenKnown(queue[0]) ?? "") : NaN;
    // vier Stufen: der Termin gilt nur für «Gewusst» (A-3)
    when.textContent = Number.isFinite(t) ? `${easy ? "Gewusst: " : ""}wieder am ${dayDate(new Date(t))}` : ""; when.hidden = !when.textContent;
    if (back) { compare(); if (!lost && nextMsg.textContent && reveal.hidden) nextMsg.textContent = ""; } else { compareBox.hidden = true; foot.hidden = false; } // Vorderseite: das Antwortfeld ist immer da (Prüfer 7.12.2026)
  };
  // g: true/false (zwei Knöpfe) oder eine Stufe «hard»/«easy» (vier Stufen, Vorschlag 5); nur «Nochmals» legt die Karte zurück in die Runde.
  const answer = (g) => {
    quiet();
    const i = queue.shift();
    const ok = g !== false && g !== "again";
    const m = ok ? "ok" : "again";
    const due = onRate(i, g, () => unsaved(i, m));
    marks.set(i, m);
    nextMsg.textContent = lost ? UNSAVED : ok ? whenBack(due, g) : ""; // nach «Gewusst»: wann die Karte wiederkommt (Punkt 7b), ohne Bewegung
    if (!ok) queue.push(i); // kommt in dieser Runde nochmals
    back = false; typed.value = "";
    if (!queue.length) { finish(); return; }
    pickVariant(); show(); card.focus();
  };
  // Das Speichern der Bewertung schlug fehl (elfte Prüfung, C-2): wie in der Runde melden, die Karte zählt nicht; der Fokus bleibt, wo er ist.
  const unsaved = (i, m) => {
    if (marks.get(i) === m) marks.delete(i);
    lost = true;
    if (el.hasAttribute("data-review") && nextMsg.parentNode === el) { nextMsg.textContent = UNSAVED; drawBars(); return; }
    if (done?.parentNode !== el) return; // die Ansicht zeigt inzwischen etwas anderes
    done.className = "msg review-next"; done.textContent = UNSAVED;
    const more = afterText(); if (moreEl) { moreEl.textContent = more || ""; moreEl.hidden = !more; }
  };
  card.addEventListener("click", () => { quiet(); back = !back; show(); });
  // Freiwillig: die eigene Antwort zuerst eintippen (aktiver Abruf); nach dem Aufdecken steht sie neben der richtigen.
  const typed = mk("input", "review-answer"); typed.type = "text"; typed.id = "review-answer"; typed.setAttribute("aria-label", "Deine Antwort (freiwillig)"); typed.placeholder = "Deine Antwort (freiwillig)"; typed.autocomplete = "off"; typed.spellcheck = false;
  typed.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); reveal.click(); } });
  const compareBox = mk("p", "meta review-compare"); compareBox.hidden = true;
  foot.append(typed, compareBox);
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();
  function compare() {
    const mine = typed.value.trim();
    compareBox.hidden = !mine;
    foot.hidden = back && !mine;
    if (!mine) return;
    const right = textOf(list[queue[0]].back);
    // Feste Wörter übersetzbar, die Antwort selbst nicht.
    const own = (...kids) => { const s = mk("span"); s.setAttribute("translate", "no"); s.append(...kids); return s; };
    if (norm(mine) === norm(right)) { compareBox.replaceChildren(mk("span", "", "Deine Antwort:"), " ", own(mine), " ", mk("span", "", "– stimmt überein.")); return; }
    // Wörter, die in der richtigen Antwort nicht vorkommen, sind markiert.
    const words = new Set(norm(right).split(" "));
    compareBox.replaceChildren(mk("span", "", "Deine Antwort:"), " ", own(...mine.split(/(\s+)/).map((w) => (w.trim() && !words.has(norm(w)) ? mk("mark", "", w) : doc.createTextNode(w)))));
  }
  const reveal = btn("Antwort zeigen", (ev) => { if (ev?.detail > 1) return; /* Doppelklick auf «Gewusst»: die nächste Antwort bleibt zu (Prüfung 13) */ quiet(); back = true; foot.hidden = false; show(); card.focus(); }); reveal.dataset.act = "review-reveal"; reveal.className = "primary"; reveal.setAttribute("aria-keyshortcuts", "Space");
  const again = btn("Nochmals", (ev) => { if (ev?.detail > 1) return; answer(false); }); again.dataset.act = "review-again"; again.setAttribute("aria-keyshortcuts", "N");
  // Vier Stufen (Einstellung, Vorschlag 5): «Schwer» gleiches Fach, «Leicht» zwei Fächer weiter (review.js rate)
  const grade = (label, g, act, key) => {
    if (grades !== 4) return null;
    const b = btn(label, (ev) => { if (ev?.detail > 1) return; answer(g); });
    b.dataset.act = act; b.setAttribute("aria-keyshortcuts", key);
    return b;
  };
  const hard = grade("Schwer", "hard", "review-hard", "S");
  const known = btn("Gewusst", (ev) => { if (ev?.detail > 1) return; answer(true); }); /* der zweite Klick eines Doppelklicks auf «Antwort zeigen» zählt nicht (Prüfung 12) */ known.dataset.act = "review-known"; known.className = "primary"; known.setAttribute("aria-keyshortcuts", "G");
  // Der nächste Termin steht neben «Gewusst» (Mockup): ein eigenes Element, damit der Knopf «Gewusst» heisst und der Termin für sich übersetzt wird
  const when = mk("span", "review-when"); when.id = "review-when"; when.hidden = true; known.setAttribute("aria-describedby", when.id);
  bar.insertBefore(when, known.nextSibling);
  const easy = grade("Leicht", "easy", "review-easy", "L");
  if (easy) { bar.appendChild(when); bar.dataset.grades = "4"; } // der Termin steht unter allen vier Knöpfen
  if (speak) { const say = mk("button", "icon-btn card-say", "Vorlesen"); say.type = "button"; say.dataset.act = "card-say"; say.addEventListener("click", () => { SPOKE.add(doc); speak({ text: textOf(side()), language: langOf(side()) }); }); top.appendChild(say); }
  const prog = mk("div", "card-prog"); prog.append(count, tally);
  const keys = mk("p", "meta review-keys", "Leertaste: Antwort zeigen"); // G und N stehen in den Knöpfen (styles.css, aus aria-keyshortcuts)
  // Tasten: nur ausserhalb von Eingabefeldern; die Leertaste auf einem Knopf bleibt dessen Klick.
  el.addEventListener("keydown", (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey || ev.target?.closest?.("input, textarea, select")) return;
    if (!el.hasAttribute("data-review")) return; // fertig («Für heute ist alles wiederholt»): keine Karte mehr, die Tasten tun nichts (Prüfung 15)
    const k = ev.key.toLowerCase();
    if (k === " " && !back && !ev.target?.closest?.("button")) { ev.preventDefault(); reveal.click(); }
    else if (k === "g" && back) { ev.preventDefault(); known.click(); }
    else if (k === "n" && back) { ev.preventDefault(); again.click(); }
    else if (k === "s" && back && hard) { ev.preventDefault(); hard.click(); }
    else if (k === "l" && back && easy) { ev.preventDefault(); easy.click(); }
  });
  bar.insertBefore(vBtn, reveal.nextSibling);
  el.append(prog, bars, nextMsg, box, bar, keys, live.el);
  pickVariant(); show();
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
  const mkEl = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const card = mkEl("button", "card"); card.type = "button";
  const face = doc.createElement("span"); face.setAttribute("translate", "no"); card.appendChild(face); // Inhalt der Lektion; der Vorsatz im aria-label wird übersetzt
  const count = mkEl("span", "count");
  const sideLabel = mkEl("span", "card-side");
  const top = mkEl("div", "card-top"); top.appendChild(sideLabel);
  const box = mkEl("div", "flashcard"); box.append(top, card);
  const doubt = doubtOf(doc); box.appendChild(doubt);
  const bars = mkEl("div", "card-bars"); bars.setAttribute("aria-hidden", "true");
  for (let k = 0; k < list.length; k++) bars.appendChild(mkEl("i"));
  density(bars, list.length);
  const seenSet = new Set();
  const bar = mkEl("div", "controls card-nav");
  const mk = (label, fn, cls = "") => { const b = mkEl("button", cls, label); b.type = "button"; b.addEventListener("click", fn); bar.appendChild(b); return b; };
  const side = () => (back ? list[i].back : list[i].front);
  const show = () => {
    face.textContent = textOf(side());
    card.lang = face.lang = langOf(side());
    card.setAttribute("aria-label", (back ? "Rückseite: " : "Vorderseite: ") + textOf(side()));
    sideLabel.textContent = back ? "Antwort" : "Frage"; box.classList.toggle("back", back);
    count.textContent = `Karte ${i + 1} von ${list.length}`;
    doubt.hidden = list[i]?.doubt !== true;
    seenSet.add(i); [...bars.children].forEach((b, k) => { b.className = k === i ? "now" : seenSet.has(k) ? "seen" : ""; });
    prevBtn.setAttribute("aria-disabled", i === 0 ? "true" : "false"); nextBtn.setAttribute("aria-disabled", i >= list.length - 1 ? "true" : "false"); // an den Enden gesperrt, der Fokus bleibt (Punkt 7a)
    if (shown) live.say(back, side(), count.textContent); shown = true; // beim ersten Zeigen nichts ansagen
  };
  const live = announcer(doc); let shown = false;
  const flip = () => { quiet(); back = !back; show(); };
  card.addEventListener("click", flip);
  const prevBtn = mk("Zurück", () => { if (i > 0) { quiet(); i--; back = false; show(); } }, "icon-btn card-prev");
  mk("Umdrehen", flip, "primary card-flip").dataset.act = "card-flip";
  const nextBtn = mk("Weiter", () => { if (i < list.length - 1) { quiet(); i++; back = false; show(); } }, "icon-btn card-next");
  if (speak) { const say = mkEl("button", "icon-btn card-say", "Vorlesen"); say.type = "button"; say.dataset.act = "card-say"; say.addEventListener("click", () => { SPOKE.add(doc); speak({ text: textOf(side()), language: langOf(side()) }); }); top.appendChild(say); }
  const prog = mkEl("div", "card-prog"); prog.appendChild(count);
  el.append(prog, bars, box, bar, live.el);
  show();
}

// Viele Karten: engere Striche, damit die Reihe nicht überläuft (ab 60 ohne Abstand, wie ein Balken)
const density = (bars, n) => { bars.classList.toggle("fine", n > 24 && n <= 60); bars.classList.toggle("dense", n > 60); };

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
const dayDate = (d) => `${DAYS[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.`;
const SAID = { hard: "Schwer", easy: "Leicht" }; // nach «Schwer»/«Leicht» nicht «Gewusst.» melden (Fable-Prüfung PR 268, C-2)
function whenBack(due, g) {
  const t = Date.parse(typeof due === "string" ? due : "");
  if (!Number.isFinite(t)) return "";
  const d = new Date(t), two = (n) => String(n).padStart(2, "0");
  return `${SAID[g] ?? "Gewusst"}. Die Karte kommt am ${DAYS[d.getDay()]}, ${two(d.getDate())}.${two(d.getMonth() + 1)}. wieder.`;
}

// Kopfbereich der Wandtafel in der Fassung «Kompakt»: Suche und Werkzeuge stehen zuoberst, «Weiterlernen» in der Zeile «Heute».
// Das Suchfeld ist der Einstieg für neue Lektionen; die Eingabe tritt an seine Stelle (Guy, 19.12.2026): Etikett «Neue Lektion ✕»,
// Thema und «Lektion erstellen» in einem Rahmen, darunter Länge und Quellen. So gibt es kein zweites Feld.
// open: die Eingabe ist zu Beginn offen (z. B. solange es noch keine Lektion gibt).
const TOPIC_HINT = "Thema eingeben, z. B. Wie man die Weltherrschaft an sich reisst", TOPIC_FREE = "Thema (freiwillig)";
const TOPIC_SHORT = "Thema eingeben"; // Handy: das Beispiel hat im Feld keinen Platz (fünfzehnte Prüfung, C-4)
// Handybreite: je Fenster ein einziger Beobachter, der nur die jüngste Eingabe nachführt. So sammelt sich beim Neuaufbau der Tafel nichts an.
const phones = new WeakMap();
function phoneWidth(win, onTurn) {
  let p = win ? phones.get(win) : null;
  if (!p) {
    p = { mq: win?.matchMedia?.("(max-width: 600px)") ?? null, onTurn };
    p.mq?.addEventListener?.("change", () => p.onTurn());
    if (win) phones.set(win, p);
  }
  p.onTurn = onTurn;
  return () => !!p.mq?.matches;
}
// Ausführlicher Kopf: das Themenfeld behält sein Beispiel, am Handy steht auch dort der kurze Text.
export function topicHint(topic) {
  const long = topic.placeholder, sync = () => { topic.placeholder = narrow() ? TOPIC_SHORT : long; };
  const narrow = phoneWidth(topic.ownerDocument?.defaultView, sync); sync();
}
export function compactHead(h, { form, topic, mapTools, todayBox, resumeBox, back = null, open = false }) {
  // Der Knopf ist verborgen: das Suchfeld (erste Zeile der Vorschläge) ist der Einstieg. Er bleibt als Auslöser für Schnellsuche, Ziele und Poster.
  const btn = h("button", { type: "button", class: "primary", "data-act": "new-lesson", "aria-controls": form.id, text: "Neue Lektion", hidden: "" });
  const wrap = back?.closest?.(".search-wrap") ?? null, home = back ?? btn;
  const go = form.querySelector('button[type="submit"]'), length = form.querySelector("#new-length"), chips = form.querySelector(".sources");
  // Ruhend, solange weder Thema noch Quelle da ist; mit einer Quelle ist das Thema freiwillig.
  const filled = (f) => (f.type === "file" ? (f.files?.length ?? 0) > 0 : f.type !== "checkbox" && String(f.value ?? "").trim() !== "");
  const sync = () => {
    const source = [...form.querySelectorAll("input, textarea")].some((f) => f !== topic && filled(f));
    go?.classList.toggle("idle", !source && !topic.value.trim()); topic.placeholder = source ? TOPIC_FREE : narrow() ? TOPIC_SHORT : TOPIC_HINT;
  };
  const narrow = phoneWidth(form.ownerDocument?.defaultView, sync);
  const set = (on) => { form.hidden = !on; if (wrap) wrap.hidden = on; btn.setAttribute("aria-expanded", on ? "true" : "false"); if (on) sync(); };
  const close = () => { const inForm = form.contains(btn.ownerDocument?.activeElement); set(false); if (inForm) home.focus?.(); };
  // Der zweite Klick eines Doppelklicks schliesst nicht wieder (der Fokus stünde sonst im verborgenen Feld);
  // schliesst die Eingabe mit dem Fokus darin, geht er zur Suche.
  btn.addEventListener("click", (ev) => { if (ev?.detail > 1) return; if (form.hidden) { set(true); topic.focus?.(); } else close(); });
  const shut = () => { set(false); home.focus?.(); };
  const tag = h("button", { type: "button", class: "new-tag", "data-act": "new-close", "aria-label": "Neue Lektion schliessen", onclick: shut },
    h("span", { text: "Neue Lektion" }), h("span", { class: "new-tag-x", "aria-hidden": "true", text: "✕" }));
  form.querySelector(":scope > .row")?.prepend(tag);
  if (length && chips) { // Länge links, Quellen rechts in einer Zeile
    const opts = h("div", { class: "new-opts" }); chips.before(opts); opts.append(length, chips);
  }
  for (const ev of ["input", "change", "focusin"]) form.addEventListener(ev, sync);
  // Escape im Themenfeld: Eingabe schliessen, der Fokus geht zum Suchfeld.
  topic.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !form.hidden) { ev.preventDefault(); shut(); } });
  if (wrap) wrap.after(form); // die Eingabe steht dort, wo die Suche stand
  set(open);
  if (back) { // das Suchfeld ist auch der Einstieg für ein neues Thema
    back.placeholder = "Suchen oder neues Thema eingeben";
    back.setAttribute("aria-label", "Lektionen und ihren Inhalt durchsuchen oder ein neues Thema eingeben");
  }
  mapTools.prepend(btn);
  // «Heute» als nummerierte Reihenfolge: zuerst die fälligen Karten, dann Weiterlernen (Paket B, Variante A).
  todayBox.classList.add("today-steps"); todayBox.setAttribute("role", "region"); todayBox.setAttribute("aria-labelledby", "today-head");
  const due = todayBox.querySelector("#due");
  if (due) due.after(resumeBox); else todayBox.prepend(resumeBox);
  todayBox.prepend(h("h3", { id: "today-head", class: "hand", text: "Heute" }));
  for (const el of [due, resumeBox]) el?.classList.add("today-item");
  return set; // set(true): Eingabe öffnen (z. B. wenn die letzte Lektion gelöscht wurde)
}

// Ohne Lektionen (none) ist die Eingabe offen. Im kompakten Kopf steht sie in der Werkzeugleiste:
// dann nur die Werkzeuge der Tafel verbergen, nicht die ganze Leiste (sonst fehlt das Feld für das erste Thema).
export function emptyHead({ mapTools, openForm }, none) {
  mapTools.hidden = none && !openForm;
  mapTools.querySelector(".tool-group").hidden = none;
  if (none) openForm?.(true);
  if (openForm) todayPlace(mapTools, none);
}
// Leere Tafel: «Heute» (z. B. das Angebot des Fragebogens) steht unter den Beispielen, sonst sähe man sie auf dem Handy erst nach dem Scrollen.
function todayPlace(mapTools, none) {
  const rows = [...(mapTools.parentElement?.children ?? [])], today = rows.find((e) => e.id === "today"), frame = rows.find((e) => e.matches(".frame"));
  const before = none ? frame : mapTools.nextElementSibling; // sonst nach der Meldezeile
  if (!today || !before || before === today || today.previousElementSibling === before) return;
  const at = today.ownerDocument.activeElement, held = today.contains(at);
  before.after(today); if (held) at.focus({ preventScroll: true });
}

// Leere Wandtafel (Idee 1, Guy 24.12.2026): drei Beispiele als leichter Einstieg; das Feld oben bleibt die Hauptsache. start(Thema) erstellt die Lektion.
// Die Aufschrift folgt der Oberfläche, das Thema der Sprache neuer Lektionen (language).
const EXAMPLES = [["Wie entsteht ein Vulkan?", "How does a volcano form?"], ["Was macht ein Passkey?", "What does a passkey do?"],
  ["Warum ist der Himmel blau?", "Why is the sky blue?"]];
export function emptyBoard(h, start, language) {
  return h("div", { class: "empty" }, h("p", { class: "hand", text: "Starte mit deinem ersten Thema" }),
    h("p", { text: "Gib oben ein Thema ein. Oder beginne mit einem Beispiel:" }),
    h("div", { class: "controls examples" }, ...EXAMPLES.map(([de, en]) => h("button", { type: "button", "data-act": "example", text: de,
      onclick: () => start(language() === "en" ? en : de) }))));
}

// Erste Zeile der Vorschläge im Suchfeld: «Neue Lektion zu …». Die Wahl öffnet die Eingabe mit dem Thema; erzeugt wird erst dort.
export function newTopicRow({ view, win, search, parts, applySearch, images = false }) {
  const open = () => { const p = parts(); p.openForm?.(true); return p; };
  // Einstieg ohne Thema: Eingabe öffnen und die Quelle (Bilder, Website, Text, PDF) aufklappen, falls sie zu ist.
  const source = (key) => () => {
    const p = open(), chip = [...(p.topic.form?.querySelectorAll('[data-act="source"]') ?? [])].find((c) => c.getAttribute("data-source") === key);
    if (chip && chip.getAttribute("aria-expanded") !== "true") chip.click(); else (chip ? chip : p.topic).focus?.();
  };
  return { on: () => view.classList.contains("compact-head"), label: (t) => `Neue Lektion zu «${t}»`, run: (t) => {
    const p = open(); p.topic.value = t; p.topic.dispatchEvent(new win.Event("input", { bubbles: true })); p.topic.focus?.();
    search.value = ""; applySearch();
  }, starts: [{ label: "Neue Lektion mit eigenem Thema", run: () => open().topic.focus?.() },
    ...(images ? [{ label: "Aus Bildern", hint: "Screenshots", run: source("images") }] : []), // nur mit Bilder-Feld (Prüfung 12, C-9)
    { label: "Aus einer Website", hint: "Adresse", run: source("url") },
    { label: "Aus Text", hint: "einfügen", run: source("text") }, { label: "Aus einem PDF", hint: "Datei", run: source("pdf") }] };
}

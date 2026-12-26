// Eltern-Sperre des Kinder-Modus (Guy, 9.12.2026): Oberfläche und Durchsetzung. Die Regeln stehen in kids-lock.js.
// Gesperrt zeigt die Kopfzeile nur Logo, «Pico» und «Für Eltern»; jede Adresse führt zu Pico (guard, von route() aufgerufen),
// eine Lektion öffnet sich nur, wenn sie für Kinder freigegeben ist (denies), und dort gehen nur Wiedergabe und Blättern (Klick- und
// Tastenfilter). Das CSS blendet zusätzlich aus, was nichts tut. «Entsperrt» steht nur in dieser Variable, nie gespeichert:
// nach dem Neuladen, nach 5 Minuten ohne Eingabe oder mit «Zurück zu Pico» gilt wieder die PIN.
import { PIN_LENGTH, FORGOT_WAIT_MS, IDLE_MS, LOCK_AGES, LOCK_FIELDS, NO_LOCK, LESSON_ACTS, okPin, canHash, makeLock, pinMatches, lockSet, lockOn, lockActive, isLocked, pauseLeft, pauseTick, triesLeft, afterFail, minutesText, sentenceFor, sameSentence, kidsMayOpen, keyAllowed, kidsOwn, kidsProgress } from "./kids-lock.js";
import { picoWall, kidsLessons } from "./pico.js";
import { purposeOf } from "./modes.js";
import { weekBox } from "./ideen4-view.js";
import { weekView } from "./ideen4.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const LIMIT = "Die Sperre gilt nur in dieser App. Sie hindert niemanden daran, die App zu schliessen, eine andere Seite zu öffnen oder ein anderes Gerät zu benutzen. Sie ersetzt keine Aufsicht.";
const OPEN = "Der Kinder-Modus ist kein abgeschlossener Bereich: Einstellungen und die übrige App bleiben erreichbar. Kinder bis 12 nicht allein lassen.";
const NO_CRYPTO = "Dieser Browser bietet hier keine Verschlüsselung. Darum lässt sich die Sperre hier nicht einschalten.";
const NO_CHECK = "Dieser Browser bietet hier keine Verschlüsselung. Darum lässt sich die PIN hier nicht prüfen.";
const NOT_NOW = "Gerade nicht möglich. Bitte später noch einmal.";
const NOT_SAVED = "Das Speichern hat nicht geklappt. Die Sperre ist unverändert. Bitte nochmals versuchen.";
const RELOCKED = "Wieder gesperrt nach 5 Minuten ohne Eingabe.";
const CHECKING = "Wird geprüft …", SAVING = "Wird gespeichert …";
const ZONES = "#lock-bar, .pico-page, .lock-page"; // hier darf im gesperrten Zustand alles bedient werden
// «PIN vergessen»: Erscheint der Satz, geht der Fokus nur dann ins Feld, wenn er verloren ist, auf dem Abschnitt oder auf «Weiter» steht.
// Wer gerade auf «Zurück zu Pico» steht, wird nicht ungefragt versetzt (Prüfung 9.12.2026).
export const takesFocus = (active, box, body) => !active || active === body || active === box || (box.contains(active) && active.getAttribute?.("data-act") === "lock-check");

function lockIcon(doc) {
  const svg = doc.createElementNS(SVG_NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: "18", height: "18", class: "lock-icon", "aria-hidden": "true", focusable: "false", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" })) svg.setAttribute(k, v);
  const rect = doc.createElementNS(SVG_NS, "rect"); for (const [k, v] of Object.entries({ x: "5", y: "11", width: "14", height: "9", rx: "2" })) rect.setAttribute(k, v);
  const path = doc.createElementNS(SVG_NS, "path"); path.setAttribute("d", "M8 11V8a4 4 0 0 1 8 0v3");
  svg.append(rect, path);
  return svg;
}

export function createKidsLock(ctx) {
  const { h, doc, win, nav, view, state, store } = ctx;
  const html = doc.documentElement, root = doc.getElementById("app") ?? doc.body;
  let unlocked = false, lastInput = 0, idleTimer = null, adopting = null, relockedAt = 0, pushed = false, pageHash = "", resetOwed = false, resetTried = 0;
  const s = () => state.settings ?? {};
  const now = () => ctx.now().getTime();
  const locked = () => isLocked(s(), unlocked);
  const uiLang = () => (s().uiLanguage === "en" ? "en" : "de");
  const here = () => win.location.hash || "#kinder";
  const toHash = (hash) => { if (win.location.hash === hash) ctx.route(); else win.location.hash = hash; };
  const toPico = () => toHash("#kinder");
  // Von einer Seite der Sperre zurück zu Pico: Steht die App auf dem eigenen Verlaufseintrag (show), geht sie ihn zurück, statt ihn stehen zu
  // lassen; sonst bliebe ein «Zurück» des Browsers ohne sichtbare Wirkung (Nachprüfung 9.12.2026). popstate führt dann zu Pico (unten).
  const onOwnEntry = () => { try { return pushed && win.history.state?.lockPage === true; } catch { return false; } };
  const leavePage = () => {
    if (!onOwnEntry()) { toPico(); return; }
    try { win.history.back(); } catch { toPico(); return; }
    const mark = shown, t = setTimeout(() => { if (shown === mark && view.querySelector(".lock-page")) toPico(); }, 400); t?.unref?.(); // käme kein popstate: trotzdem zu Pico
  };
  // Abgebrochen (Escape, «Zurück zu Pico») in der PIN-Abfrage: Der Fokus kehrt zum Knopf zurück, der sie öffnete, wie bei jedem Dialog
  // (vierzehnte Prüfung, C V-2). route() fragt refocus() genau einmal je Wechsel; true: der Fokus sitzt schon.
  let toOpener = false;
  const cancelPage = () => { toOpener = true; leavePage(); };
  const refocus = () => {
    const back = toOpener && !bar.hidden; toOpener = false;
    if (back) parentsBtn.focus({ preventScroll: true });
    return back;
  };
  const btn = (label, act, fn, cls = "pico-btn") => h("button", { type: "button", class: cls, "data-act": act, text: label, onclick: fn });

  // ---------- Kopfzeile ----------
  const parentsBtn = h("button", { type: "button", id: "lock-parents", class: "lock-parents", onclick: () => openPin() }, lockIcon(doc), h("span", { text: "Für Eltern" }));
  const back = h("button", { type: "button", id: "lock-back", class: "lock-back", text: "Zurück zu Pico", onclick: () => toHash("#kinder") });
  const bar = h("div", { id: "lock-bar", class: "lock-bar" }, h("strong", { class: "hand lock-name", translate: "no", text: "Pico" }), back, parentsBtn);
  bar.hidden = true; nav.appendChild(bar);

  function sync() {
    if (unlocked && !lockActive(s())) unlocked = false; // Modus verlassen oder Sperre aus: beim nächsten Mal gilt wieder die PIN
    const on = locked();
    html.classList.toggle("kids-locked", on);
    for (const c of nav.children) {
      if (c === bar || c === nav.firstElementChild) continue; // Logo und Leiste bleiben
      if (on) { if (!c.hidden) { c.hidden = true; c.setAttribute("data-lock-hidden", ""); } }
      else if (c.hasAttribute("data-lock-hidden")) { c.hidden = false; c.removeAttribute("data-lock-hidden"); }
    }
    bar.hidden = !on; back.hidden = here() === "#kinder";
    if (!unlocked) stopIdle();
  }

  // ---------- Durchsetzung ----------
  // Von route() als Erstes gefragt: true heisst «umgeleitet, nichts zeichnen».
  function guard(name) {
    view.querySelector(".lock-page")?.remove(); // jede neue Ansicht räumt die Seiten der Sperre ab; steht danach eine da, ist sie neuer (pico-view.js)
    idleCheck(); sync();
    if (!locked()) return false;
    if (name === "kinder" || (name === "lektion" && kidsMayOpen(state.current?.id, ctx.allLessons(), s()))) return false;
    try { win.history.replaceState(null, "", "#kinder"); } catch { win.location.hash = "#kinder"; return true; } // ohne Eintrag im Verlauf: «Zurück» führt nicht im Kreis
    if (win.location.hash !== "#kinder") { win.location.hash = "#kinder"; return true; }
    ctx.route();
    return true;
  }
  const denies = (id) => locked() && !kidsMayOpen(id, ctx.allLessons(), s());
  const keys = (ev) => locked() && !keyAllowed(ev);
  // Klicks, Absenden, Ändern und Tasten ausserhalb der erlaubten Bereiche bleiben ohne Wirkung (auch ohne CSS, z. B. mit einem Vorleseprogramm).
  const filter = (ev) => {
    if (!locked()) return;
    const t = ev.target;
    if (!t?.closest || t.closest(ZONES)) return;
    if (here() === "#lektion" && (LESSON_ACTS.includes(t.closest("[data-act]")?.getAttribute("data-act")) || t.closest(".seekbar"))) return;
    if (ev.type === "keydown" && (ev.key === "Tab" || t === view || !t.closest("button, a[href], input, textarea, select, summary, [contenteditable]"))) return;
    ev.preventDefault(); ev.stopPropagation();
  };
  for (const type of ["click", "dblclick", "submit", "change", "keydown"]) root.addEventListener(type, filter, true); // dblclick: «Hineinschauen» riefe sonst die KI (Prüfung 9.12.2026)

  // ---------- Entsperrt: nach 5 Minuten ohne Eingabe wieder gesperrt ----------
  function stopIdle() { clearTimeout(idleTimer); idleTimer = null; }
  function armIdle() {
    stopIdle(); if (!unlocked) return;
    idleTimer = setTimeout(() => { idleTimer = null; if (!idleCheck()) armIdle(); }, Math.max(1000, IDLE_MS - (now() - lastInput)));
    idleTimer?.unref?.();
  }
  function idleCheck() { if (!unlocked || !lockActive(s()) || now() - lastInput < IDLE_MS) return false; lockNow(true); return true; }
  // Auch Mausrad, Scrollen und Berühren sind Eingaben: wer liest und scrollt, wird nicht mitten im Lesen gesperrt (Prüfung 9.12.2026).
  for (const type of ["keydown", "pointerdown", "click", "input", "wheel", "scroll", "touchstart"]) doc.addEventListener(type, () => { if (unlocked && !idleCheck()) { lastInput = now(); settleReset(); } }, { capture: true, passive: true });
  function unlockNow() { unlocked = true; lastInput = now(); armIdle(); sync(); }
  // idle: von selbst nach 5 Minuten ohne Eingabe; Pico sagt es dann einmal (relockNote, pico-view.js).
  function lockNow(idle = false) {
    unlocked = false; stopIdle(); ctx.closeQuick?.(); relockedAt = idle === true ? now() : 0;
    if (doc.getElementById("intro")) { doc.getElementById("intro").remove(); doc.querySelector('[data-act="intro"]')?.setAttribute("aria-expanded", "false"); }
    sync();
    if (locked()) { if (view.querySelector(".lock-page")) leavePage(); else toHash("#kinder"); } // route() setzt den Fokus in die Ansicht
  }

  // ---------- Seiten der Sperre (in der Ansicht, Adresse bleibt #kinder) ----------
  let shown = 0; // zählt die gezeigten Seiten: ein Pico, der vorher zu laden begann, zeichnet nicht darüber (pico-view.js)
  const page = (id, title, ...kids) => h("section", { id, class: "frame lock-page", tabindex: "-1", "aria-labelledby": `${id}-h` }, h("h2", { id: `${id}-h`, class: "hand", text: title }), ...kids);
  // Ein Eintrag im Verlauf für die Seiten der Sperre: «Zurück» des Browsers führt zu Pico statt aus der App (Prüfung 9.12.2026).
  // Solange die App auf diesem Eintrag steht, kommt kein zweiter dazu. popstate kommt auch bei einer neuen Adresse (dann zeichnet route());
  // nur beim Zurückgehen auf dieselbe Adresse zeichnet sonst niemand neu: dann führt die Sperre selbst zu Pico.
  const show = (box, focus = box) => {
    shown++; ctx.stop?.(); relockedAt = 0; toOpener = false;
    pageHash = here();
    if (!pushed) { try { win.history.pushState({ lockPage: true }, "", pageHash); pushed = true; } catch { /* ohne Verlauf: wie bisher */ } }
    view.replaceChildren(box); focus.focus?.({ preventScroll: true });
  };
  win.addEventListener("popstate", (ev) => { pushed = ev.state?.lockPage === true; if (!pushed && view.querySelector(".lock-page") && here() === pageHash) toPico(); });
  const message = () => h("p", { id: "lock-msg", class: "lock-msg", role: "status" });
  // Meldung setzen. Steht derselbe Text schon da, wird er kurz geleert und neu gesetzt: sonst sagt ein Vorleseprogramm die Wiederholung nicht an.
  const say = (msg, text) => {
    if (text && msg.textContent === text) { msg.textContent = ""; const t = setTimeout(() => { if (msg.textContent === "") msg.textContent = text; }, 60); t?.unref?.(); }
    else msg.textContent = text;
  };
  // Während eines Speicherns oder Prüfens: Knopf als beschäftigt markieren und, dauert es länger als einen Augenblick, sagen, was läuft
  // (alte Meldung weg). Liefert die Funktion, die das wieder aufhebt. Ohne Zähluhr, ohne Bewegung.
  const working = (msg, text, buttons = []) => {
    msg.textContent = "";
    for (const b of buttons) b.setAttribute("aria-disabled", "true");
    const t = setTimeout(() => { if (msg.textContent === "") msg.textContent = text; }, 300); t?.unref?.();
    return () => { clearTimeout(t); for (const b of buttons) b.removeAttribute("aria-disabled"); if (msg.textContent === text) msg.textContent = ""; };
  };
  const lockPart = () => Object.fromEntries(LOCK_FIELDS.map((k) => [k, s()[k]]));
  // Stand der Sperre frisch lesen (ein anderes Fenster kann gezählt oder die PIN geändert haben). false: das Lesen scheiterte.
  const fresh = async () => {
    if (!store.ready) return true;
    const f = await ctx.safe(() => store.readSettings(), null);
    if (!f) return false;
    for (const k of LOCK_FIELDS) state.settings[k] = f[k];
    return true;
  };
  // Felder der Sperre speichern und darauf warten. Scheitert es, gilt im Fenster wieder der Stand von vorher (sonst stünde «gilt» da,
  // und nach dem Neuladen wäre es nicht so). Liefert true | false.
  const saveLock = async (patch) => {
    const before = Object.fromEntries(Object.keys(patch).map((k) => [k, s()[k]]));
    if (await ctx.keepSetting(patch, { sure: true })) return true; // sure: bis zum wirklichen Ende des Schreibens (kein «nicht gespeichert», das später doch landet)
    state.settings = { ...state.settings, ...before };
    return false;
  };
  const pauseText = () => `5 falsche Versuche. Bitte ${minutesText(pauseLeft(s(), ctx.now()))} warten. Jede weitere Serie verdoppelt die Wartezeit.`;
  const wrongText = () => (pauseLeft(s(), ctx.now()) ? pauseText() : triesLeft(s()) === 1 ? "Die PIN stimmt nicht. Noch 1 Versuch." : `Die PIN stimmt nicht. Noch ${triesLeft(s())} Versuche.`);
  // Eine PIN prüfen und zählen. Liefert "ok" | "wrong" | "paused" | "fail" (Lesen oder Speichern scheiterte: nicht geprüft) | "nocrypto".
  // Der Versuch wird zuerst gezählt und gespeichert, erst dann geprüft (Prüfung 9.12.2026): sonst liess sich der Zähler mit Neuladen,
  // ohne Verbindung oder bei einem Schreibfehler umgehen. Die richtige PIN setzt ihn danach zurück.
  async function tryPin(pin) {
    if (!canHash()) return "nocrypto"; // ohne Verschlüsselung lässt sich nichts prüfen: nicht zählen
    if (!(await fresh())) return "fail";
    if (pauseLeft(s(), ctx.now())) return "paused";
    if (!(await saveLock(afterFail(s(), ctx.now())))) return "fail";
    if (!(await pinMatches(pin, s()).catch(() => false))) return "wrong";
    await resetCount();
    return "ok";
  }
  // Zähler nach der richtigen PIN zurücksetzen. Scheitert es, wird einmal wiederholt; scheitert es wieder, steht in der Datenbank ein Versuch
  // zu viel (am Ende einer Serie sogar eine Pause). Darum holt das entsperrte Fenster es bei einer späteren Eingabe nach (resetOwed, höchstens
  // alle 20 Sekunden ein Versuch). Hier wird mit dem üblichen Zeitlimit gespeichert: ein spät landendes Zurücksetzen schadet nicht.
  const RESET = { kidsLockFails: 0, kidsLockUntil: "" };
  async function resetCount() {
    for (let i = 0; i < 2; i++) if (await ctx.keepSetting(RESET)) { resetOwed = false; return true; }
    resetOwed = true; resetTried = now();
    return false;
  }
  function settleReset() {
    if (!resetOwed || !unlocked || now() - resetTried < 20000) return;
    resetTried = now();
    ctx.keepSetting(RESET).then((ok) => { if (ok) resetOwed = false; });
  }
  const resultText = (result) => (result === "paused" ? pauseText() : result === "fail" ? NOT_NOW : result === "nocrypto" ? NO_CHECK : wrongText());
  // Zwei Felder für eine neue PIN; read() liefert { pin } oder { error }.
  // Ein Feld für eine PIN (Prüfung 9.12.2026): kein Passwortfeld, damit kein Passwort-Manager die PIN speichert und dem Kind später vorschlägt;
  // die Klasse pin-field verdeckt die Ziffern (styles.css). Nur Ziffern; Einfügen nur mit genau 4 Ziffern, nichts wird still gekürzt.
  // Kennt der Browser die verdeckte Anzeige nicht (-webkit-text-security, z. B. älterer Firefox), stünden die Ziffern offen da: dort doch ein
  // Passwortfeld («neues Passwort», damit nichts Gespeichertes vorgeschlagen wird). autocomplete "off": keine Vorschläge für SMS-Codes.
  const masks = () => { try { return win.CSS?.supports?.("-webkit-text-security", "disc") !== false; } catch { return true; } }; // unbekannt (kein CSS.supports): Textfeld
  function pinInput(id, msg) {
    const plain = masks();
    const f = h("input", { id, type: plain ? "text" : "password", inputmode: "numeric", pattern: "[0-9]*", maxlength: String(PIN_LENGTH), autocomplete: plain ? "off" : "new-password", autocapitalize: "off", autocorrect: "off", spellcheck: "false",
      "data-1p-ignore": "", "data-lpignore": "true", "data-bwignore": "", "data-form-type": "other", class: "lock-field pin-field", "aria-describedby": msg.id });
    f.addEventListener("input", () => { const digits = f.value.replace(/\D/g, "").slice(0, PIN_LENGTH); if (digits !== f.value) f.value = digits; f.removeAttribute("aria-invalid"); });
    f.addEventListener("paste", (ev) => {
      ev.preventDefault();
      const text = String(ev.clipboardData?.getData("text") ?? "").trim();
      if (okPin(text)) { f.value = text; f.removeAttribute("aria-invalid"); say(msg, ""); } else say(msg, "Einfügen geht nur mit genau 4 Ziffern.");
    });
    f.addEventListener("drop", (ev) => ev.preventDefault());
    return f;
  }
  // Fehler an einem Feld: Meldung und Markierung für Vorleseprogramme, Fokus ins Feld.
  const fieldError = (msg, at, text) => { say(msg, text); at.setAttribute("aria-invalid", "true"); at.focus(); };
  // Zwei Felder für eine neue PIN; read() liefert { pin } oder { error }.
  function pinFields(prefix, msg) {
    const field = (n, label) => { const f = pinInput(`${prefix}-pin${n}`, msg); return [f, h("label", { class: "lock-label" }, h("span", { text: label }), f)]; };
    const [p1, l1] = field(1, "PIN (4 Ziffern)"), [p2, l2] = field(2, "PIN wiederholen");
    return { p1, p2, nodes: [l1, l2], read: () => (!okPin(p1.value) ? { error: "Die PIN braucht genau 4 Ziffern.", at: p1 } : p1.value !== p2.value ? { error: "Die beiden Eingaben sind nicht gleich.", at: p2 } : { pin: p1.value }) };
  }

  async function openPin() {
    await fresh();
    if (!locked()) { sync(); toPico(); return; } // inzwischen anderswo ausgeschaltet
    let typed = "", busy = false, timer = null, quiet = false;
    const dots = h("div", { id: "lock-dots", class: "lock-dots", "aria-hidden": "true" }, ...Array.from({ length: PIN_LENGTH }, () => h("i")));
    const count = h("span", { translate: "no", text: "0" });
    const status = h("p", { id: "lock-status", class: "sr-only", role: "status" }, count, h("span", { text: " von 4 Ziffern eingegeben" }));
    const msg = message();
    const pad = h("div", { class: "lock-pad", role: "group", "aria-label": "Ziffern" });
    const digit = (d) => h("button", { type: "button", class: "lock-key", "data-digit": d, translate: "no", text: d, onclick: () => press(d) });
    const del = btn("Löschen", "lock-del", () => { if (busy) return; typed = typed.slice(0, -1); draw(); }, "lock-key lock-key-text");
    pad.append(...["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(digit), del, digit("0"));
    const box = page("lock-pin", "Für Eltern", h("p", { class: "meta", text: "Bitte die PIN eingeben. Kinder tippen hier «Zurück zu Pico»." }), dots, status, msg, pad,
      h("p", { class: "pico-row" }, btn("Zurück zu Pico", "lock-cancel", cancelPage, "pico-btn primary"), btn("PIN vergessen?", "lock-forgot", () => { clearTimeout(timer); openForgot(); })));
    const draw = () => {
      [...dots.children].forEach((d, i) => { d.className = i < typed.length ? "on" : ""; }); count.textContent = String(typed.length);
      const paused = pauseLeft(s(), ctx.now()) > 0;
      box.classList.toggle("paused", paused);
      for (const b of pad.querySelectorAll("button")) { if (paused || busy) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); }
      if (paused) {
        // Die Restzeit wird höchstens einmal pro Minute nachgeführt (ohne Zähluhr). Angesagt wird die Pause einmal: danach ist der
        // Live-Bereich still (aria-live="off"), sonst läse ein Vorleseprogramm bis zu 24 Stunden lang jede Minute vor (Prüfung 9.12.2026).
        if (msg.textContent !== pauseText()) msg.textContent = pauseText();
        if (!quiet) { quiet = true; const t = setTimeout(() => { if (quiet) msg.setAttribute("aria-live", "off"); }, 0); t?.unref?.(); }
        clearTimeout(timer); timer = setTimeout(() => { if (view.contains(box)) { if (!pauseLeft(s(), ctx.now())) { loud(); msg.textContent = ""; } draw(); } }, pauseTick(pauseLeft(s(), ctx.now())) + 200); timer?.unref?.(); // Ende der Pause: Tasten wieder frei
      } else loud();
    };
    const loud = () => { if (quiet) { quiet = false; msg.removeAttribute("aria-live"); } };
    async function press(d) {
      if (busy) return;
      if (pauseLeft(s(), ctx.now())) { typed = ""; draw(); return; }
      if (typed.length === 0 && !box.classList.contains("paused")) msg.textContent = "";
      typed += d; draw();
      if (typed.length < PIN_LENGTH) return;
      busy = true; draw();
      const done = working(msg, CHECKING); // «Zurück zu Pico» geht weiter, auch wenn das Speichern des Versuchs dauert
      const result = await tryPin(typed);
      typed = ""; busy = false; done();
      if (!view.contains(box)) return;
      if (result === "ok") { clearTimeout(timer); unlockNow(); showParents(); return; }
      draw(); if (!pauseLeft(s(), ctx.now())) say(msg, resultText(result)); // in der Pause steht ihre Meldung schon da (draw)
    }
    box.addEventListener("keydown", (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (/^\d$/.test(ev.key)) { ev.preventDefault(); press(ev.key); }
      else if (ev.key === "Backspace") { ev.preventDefault(); del.click(); }
      else if (ev.key === "Escape") { ev.preventDefault(); cancelPage(); }
    });
    show(box); draw();
  }

  // «PIN vergessen»: 30 Sekunden warten (keine Zähluhr), dann den angezeigten Satz fehlerfrei abtippen, dann eine neue PIN setzen. Der Lernstand bleibt.
  function openForgot() {
    const since = now(), msg = message(), body = h("div", { class: "lock-body" });
    let field = null, timer = null;
    const reveal = () => {
      if (field || !view.contains(box)) return;
      const sentence = h("p", { id: "lock-sentence", class: "lock-sentence", translate: "no", lang: uiLang(), text: sentenceFor(uiLang()) });
      field = h("input", { id: "lock-typed", type: "text", class: "lock-field wide", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", "aria-labelledby": "lock-type-label lock-sentence" });
      for (const type of ["paste", "drop"]) field.addEventListener(type, (ev) => ev.preventDefault()); // abtippen, nicht einfügen
      field.addEventListener("beforeinput", (ev) => { if (/^insertFrom(Paste|Drop)$/.test(ev.inputType ?? "")) ev.preventDefault(); });
      field.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); check(); } });
      wait.hidden = true; msg.textContent = "";
      const lost = takesFocus(doc.activeElement, box, doc.body);
      body.replaceChildren(h("p", { id: "lock-type-label", text: "Bitte diesen Satz genau abtippen:" }), sentence, field);
      if (lost) field.focus();
    };
    const check = () => {
      if (!field) { if (now() - since >= FORGOT_WAIT_MS) reveal(); else say(msg, "Noch nicht. Bitte warten."); return; }
      if (!sameSentence(field.value, uiLang())) { say(msg, "Der Satz stimmt noch nicht genau. Achte auf Gross- und Kleinschreibung und auf die Satzzeichen."); field.focus(); return; }
      clearTimeout(timer);
      openNewPin("Neue PIN setzen", cancelPage);
    };
    const wait = h("p", { id: "lock-wait", text: "Bitte 30 Sekunden warten. Danach erscheint hier ein Satz zum Abtippen." });
    const box = page("lock-forgot", "PIN vergessen", wait, body, msg,
      h("p", { class: "pico-row" }, btn("Weiter", "lock-check", check, "pico-btn primary"), btn("Zurück zu Pico", "lock-cancel", () => { clearTimeout(timer); cancelPage(); })));
    timer = setTimeout(() => { if (now() - since >= FORGOT_WAIT_MS) reveal(); }, FORGOT_WAIT_MS + 100); timer?.unref?.();
    show(box);
  }

  function openNewPin(title, cancel) {
    const msg = message(), fields = pinFields("lock", msg);
    let busy = false;
    const save = async () => {
      if (busy) return;
      const r = fields.read();
      if (r.error) { fieldError(msg, r.at, r.error); return; }
      busy = true; const done = working(msg, SAVING, [saveBtn]);
      const lock = await makeLock(r.pin).catch(() => null);
      const saved = !!lock && (await saveLock(lock)); // erst wenn die PIN gespeichert ist, gilt sie
      busy = false; done();
      if (!view.contains(box)) return;
      if (!lock) { say(msg, NO_CRYPTO); return; }
      if (!saved) { say(msg, NOT_SAVED); return; }
      unlockNow();
      showParents("Die neue PIN gilt.");
    };
    const saveBtn = btn("PIN speichern", "lock-save", save, "pico-btn primary");
    const box = page("lock-new", title, ...fields.nodes, msg, h("p", { class: "pico-row" }, saveBtn, btn("Abbrechen", "lock-cancel", cancel)));
    box.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && ev.target.tagName === "INPUT") { ev.preventDefault(); save(); }
      else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); cancel(); } // Escape wie «Abbrechen» (Nachprüfung 9.12.2026)
    });
    show(box, fields.p1);
  }

  // Einmalige Übernahme: bisherige Kartenstände der Lektionen für Kinder in den Lernstand «Kind» kopieren (store.adoptKidsCards).
  // Erst wenn Lektionen geladen sind; der Vermerk kidsMoved verhindert ein zweites Kopieren (z. B. nach «Lernstand des Kindes löschen»).
  function adopt() {
    if (!store.ready || !kidsOwn(s()) || s().kidsMoved === true || !ctx.allLessons().length) return Promise.resolve();
    return (adopting ??= (async () => {
      try { await store.adoptKidsCards(ctx.allLessons().filter((l) => l.audience === "kids").map((l) => l.id)); ctx.keepSetting({ kidsMoved: true }); } catch { /* beim nächsten Öffnen nochmals */ }
      adopting = null;
    })());
  }

  // «Für Eltern», entsperrt
  async function showParents(note = "") {
    if (!unlocked) return;
    await adopt();
    const lessons = kidsLessons(ctx.allLessons(), s()).map((l) => ({ ...l, cards: ctx.cardsOf(l) }));
    const progress = kidsProgress((await ctx.safe(() => store.listProgress({ fresh: true }), {})) ?? {}, s());
    if (!unlocked) return; // inzwischen wieder gesperrt
    const known = picoWall(lessons, progress, ctx.now()).filter((w) => w.started);
    const msg = message(); // der Text kommt erst nach dem Einfügen: ein gefüllt eingefügter Live-Bereich wird nicht vorgelesen
    // Rückfrage in der Seite: Gruppe mit der Frage als Namen; die Frage hängt auch an beiden Knöpfen, damit sie beim Fokus angesagt wird.
    const confirmBox = h("div", { class: "lock-confirm", role: "group", "aria-labelledby": "lock-confirm-q" });
    let clearing = false;
    const closeConfirm = () => { confirmBox.replaceChildren(); clearBtn.focus(); };
    confirmBox.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !clearing && confirmBox.firstChild) { ev.preventDefault(); ev.stopPropagation(); closeConfirm(); } });
    const clearBtn = btn("Lernstand des Kindes löschen", "lock-clear", () => {
      const no = btn("Abbrechen", "lock-clear-no", () => { if (!clearing) closeConfirm(); }, "pico-btn primary");
      const yes = btn("Ja, löschen", "lock-clear-yes", async () => {
        if (clearing) return;
        clearing = true; yes.setAttribute("aria-disabled", "true");
        try { await store.clearKidsProgress(); } catch { clearing = false; closeConfirm(); say(msg, "Das Löschen hat nicht geklappt. Bitte nochmals versuchen."); return; }
        showParents("Der Lernstand des Kindes ist gelöscht.");
      });
      for (const b of [no, yes]) b.setAttribute("aria-describedby", "lock-confirm-q");
      confirmBox.replaceChildren(h("p", { id: "lock-confirm-q", text: "Den Lernstand des Kindes wirklich löschen? Pico beginnt bei allen Themen neu. Deine Karteikarten bleiben." }), h("p", { class: "pico-row" }, no, yes));
      no.focus();
    });
    const box = page("lock-parents-page", "Für Eltern",
      s().kidsAge === "12-18" ? "" : weekBox(h, weekView(lessons, progress, ctx.now()), { level: 3, shared: !kidsOwn(s()) }),
      h("h3", { class: "hand", text: "Lernstand des Kindes" }),
      known.length ? h("ul", { class: "pico-parents-list" }, ...known.map((w) => h("li", {}, h("span", { translate: "no", text: w.title }), h("span", { text: ": " }), h("span", { text: `${w.strong} von ${w.total} sicher, ${w.shaky} noch unsicher` })))) : h("p", { class: "meta", text: "Noch kein Thema angefangen." }),
      kidsOwn(s()) ? "" : h("p", { class: "meta", text: "Der Lernstand ist gemeinsam mit deinen Karteikarten (Einstellungen)." }),
      msg,
      h("div", { class: "lock-acts" },
        btn("Kinder-Lektion erstellen", "lock-create", () => toHash("#karte")),
        h("button", { type: "button", class: "pico-btn", "data-act": "lock-adult", "aria-describedby": "lock-adult-note", text: "Zur App für Erwachsene", onclick: () => { ctx.keepSetting({ purpose: "explore", tutor: null }); ctx.applyPurpose(); toHash("#karte"); } }),
        btn("PIN ändern", "lock-change", () => openNewPin("PIN ändern", () => showParents())),
        btn("Einstellungen", "lock-settings", () => toHash("#profil")),
        kidsOwn(s()) ? clearBtn : "",
        btn("Zurück zu Pico", "lock-again", () => lockNow(), "pico-btn primary")),
      h("p", { class: "meta", id: "lock-adult-note", text: "«Zur App für Erwachsene» gilt, bis die App neu geladen wird. Beim nächsten Start der App gilt wieder die Sperre." }),
      confirmBox,
      h("p", { class: "meta", text: "Nach 5 Minuten ohne Eingabe oder mit «Zurück zu Pico» ist wieder gesperrt." }),
      h("p", { class: "meta", text: "«Kinder-Lektion erstellen» öffnet die Wandtafel im Modus «Kinder»: Ein Thema eingeben, die Lektion entsteht in einfacher Sprache für die gewählte Altersgruppe." }),
      h("p", { class: "meta", id: "lock-limit", text: LIMIT }),
      h("p", { class: "meta", text: "Altersgruppe, Lernstand und Sperre stehen in den Einstellungen unter «Weitere Modi»." }));
    show(box);
    if (note) msg.textContent = note;
  }
  // Nach dem Wiedersperren von selbst: ein Satz für Picos Ansicht (höchstens eine Minute lang, damit er nach späterem Neuzeichnen nicht wieder erscheint).
  const relockNote = () => (relockedAt && locked() && now() - relockedAt < 60000 ? RELOCKED : "");

  // In Picos Ansicht, solange entsperrt ist: der Weg zu «Für Eltern» und zurück in die Sperre. Gesperrt steht dort nichts (Knopf in der Kopfzeile).
  function picoBox() {
    if (!lockActive(s()) || !unlocked) return null;
    return h("div", { id: "pico-unlocked", class: "pico-unlocked" }, h("p", { class: "meta", text: "Entsperrt für Eltern. Nach 5 Minuten ohne Eingabe ist wieder gesperrt." }),
      h("p", { class: "pico-row" }, btn("Für Eltern", "pico-parents", () => showParents()), btn("Jetzt sperren", "pico-lock", () => lockNow(), "pico-btn primary")));
  }

  // ---------- Einstellungen → Weitere Modi ----------
  // kidsOn, kidsAge: die Felder der Einstellungen; hint: der Hinweis «kein abgeschlossener Bereich», den die ehrliche Grenze der Sperre ersetzt.
  function settingsBox({ kidsOn, kidsAge, hint }) {
    const check = h("input", { id: "set-kids-lock", type: "checkbox" });
    const row = h("label", { class: "check sub", id: "set-kids-lock-row" }, check, h("span", {}, h("span", { text: "Kinder-Modus mit PIN sperren" }),
      h("small", { text: "Die PIN hält Kinder im Kinder-Bereich. Sie ist kein Schutz gegen Fachleute. Gespeichert wird nur ein Prüfwert, nie die PIN selbst." })));
    const form = h("div", { id: "set-kids-lock-box", class: "sub lock-set" }), msg = h("p", { id: "set-lock-msg", class: "meta sub lock-msg", role: "status" });
    const fixedNote = h("p", { id: "set-lock-fixed", class: "meta sub", text: "Solange die Sperre gilt, bleiben Kinder-Modus und Altersgruppe fest. Zum Ändern zuerst die Sperre ausschalten." });
    // Solange das Formular offen ist, steht die Meldung direkt unter den Feldern (vor den Knöpfen); geschlossen steht sie darunter.
    const close = () => { if (form.contains(msg)) form.after(msg); form.replaceChildren(); form.hidden = true; };
    const cancel = () => { close(); msg.textContent = ""; check.focus(); };
    const draw = () => {
      const fixed = lockOn(s());
      check.checked = fixed;
      row.hidden = !(kidsOn.checked && LOCK_AGES.includes(kidsAge.value));
      if (row.hidden) close();
      kidsOn.disabled = kidsAge.disabled = fixed; fixedNote.hidden = !fixed;
      hint.textContent = fixed ? LIMIT : OPEN;
    };
    const done = (text) => { close(); msg.textContent = text; draw(); sync(); check.focus(); };
    for (const type of ["input", "change"]) form.addEventListener(type, (ev) => ev.stopPropagation()); // die PIN-Felder sind keine Einstellung: kein «Gespeichert» des Formulars
    form.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && ev.target.tagName === "INPUT") { ev.preventDefault(); form.querySelector(".primary")?.click(); }
      else if (ev.key === "Escape" && !form.hidden) { ev.preventDefault(); ev.stopPropagation(); cancel(); } // Escape wie «Abbrechen»
    });
    // Das Häkchen ändert sich erst, wenn die PIN gesetzt bzw. bestätigt ist.
    check.addEventListener("click", (ev) => {
      ev.preventDefault(); msg.textContent = "";
      if (!lockOn(s())) {
        if (!canHash()) { msg.textContent = NO_CRYPTO; return; }
        const fields = pinFields("set-lock", msg);
        let busy = false;
        const onBtn = btn("Sperre einschalten", "set-lock-save", async () => {
          if (busy) return;
          const r = fields.read();
          if (r.error) { fieldError(msg, r.at, r.error); return; }
          busy = true; const end = working(msg, SAVING, [onBtn]); const lock = await makeLock(r.pin).catch(() => null); const saved = !!lock && (await saveLock(lock)); busy = false; end();
          if (!lock) { say(msg, NO_CRYPTO); return; }
          if (!saved) { say(msg, NOT_SAVED); draw(); return; } // nicht gespeichert: im Fenster gilt keine Sperre, das Formular bleibt offen
          if (purposeOf(s()) === "kids") unlockNow(); // wer die PIN eben gesetzt hat, wird nicht sofort ausgesperrt
          done("Die Sperre ist eingeschaltet.");
        }, "pico-btn primary");
        form.replaceChildren(...fields.nodes, msg, h("p", { class: "pico-row" }, onBtn, btn("Abbrechen", "set-lock-cancel", cancel)));
        form.hidden = false; fields.p1.focus();
        return;
      }
      const old = pinInput("set-lock-old", msg);
      let busy = false;
      const offBtn = btn("Sperre ausschalten", "set-lock-off", async () => {
        if (busy) return;
        if (!okPin(old.value)) { fieldError(msg, old, "Die PIN braucht genau 4 Ziffern."); return; }
        busy = true; const end = working(msg, CHECKING, [offBtn]); const result = await tryPin(old.value); const saved = result === "ok" && (await saveLock(NO_LOCK)); busy = false; end();
        if (saved) { done("Die Sperre ist ausgeschaltet."); return; }
        if (result === "ok") { say(msg, NOT_SAVED); draw(); old.value = ""; old.focus(); return; } // die Sperre bleibt in Kraft
        old.value = ""; fieldError(msg, old, resultText(result));
      }, "pico-btn primary");
      form.replaceChildren(h("label", { class: "lock-label" }, h("span", { text: "Aktuelle PIN" }), old), msg, h("p", { class: "pico-row" }, offBtn, btn("Abbrechen", "set-lock-cancel", cancel)));
      form.hidden = false; old.focus();
    });
    for (const f of [kidsOn, kidsAge]) f.addEventListener("change", draw);
    close(); draw();
    return [row, form, msg, fixedNote];
  }

  return { sync, refocus, guard, denies, keys, pages: () => shown, picoBox, relockNote, adopt, settingsBox, locked,
    active: () => lockActive(s()), open: () => unlocked };
}

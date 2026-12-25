// «Pico ist neugierig» (Guy, 24.12.2026): nach den Fragen des Tages darf das Kind weiterlernen. Pico schlägt die nächsten Lektionen vor:
// die angefangene fertig ansehen, ein Folgethema aus den eigenen Lektionen oder ein eigenes Thema. Die Zahl der Wiederholungsfragen
// am Tag bleibt (Abstände statt Häufung); neue Lektionen haben keine Grenze (Entscheid Guy). Ein KI-Aufruf geht nur nach einem Tippen hinaus.
import { normalizeTitle } from "./schema.js";
import { generateQuick } from "./generate.js";
import { audienceOf } from "./pico.js";
import { stepCount, seenSteps } from "./step-count.js";

const MAX_NEW = 4;
const ready = (p) => !!p?.lastVisit || Object.keys(p?.cards ?? {}).length > 0;

// Vorschläge: höchstens eine angefangene Lektion, dann Folgethemen reihum aus den angefangenen Lektionen für Kinder, die zuletzt besuchte zuerst.
// Lektionen der Erwachsenen liefern nie Themen, auch wenn sie für Pico freigegeben sind.
export function nextOffers(lessons, progress) {
  const kids = (lessons ?? []).filter((l) => l?.audience === "kids");
  const begun = kids.filter((l) => ready(progress?.[l.id]))
    .sort((a, b) => String(progress[b.id].lastVisit ?? "").localeCompare(String(progress[a.id].lastVisit ?? "")));
  const half = begun.find((l) => seenSteps(l, progress[l.id].seen) < stepCount(l)); // gezählt wie in der Lektion (B-7)
  const have = new Set(kids.flatMap((l) => [normalizeTitle(l.title), normalizeTitle(l.topic)])), fresh = [];
  const rows = begun.map((l) => (Array.isArray(l.next) ? l.next : []));
  for (let i = 0; rows.some((r) => i < r.length); i++) {
    rows.forEach((r, k) => {
      const topic = String(r[i]?.topic ?? "").trim(), key = normalizeTitle(topic);
      if (!key || have.has(key) || fresh.length >= MAX_NEW) return;
      have.add(key);
      fresh.push({ kind: "new", title: topic, why: String(r[i].why ?? ""), from: { id: begun[k].id, title: begun[k].title }, lang: begun[k].language });
    });
  }
  return [...(half ? [{ kind: "open", id: half.id, title: half.title, lang: half.language }] : []), ...fresh];
}

// Der Kasten unter «geschafft». Liefert null, wenn es nichts anzubieten gibt (dann bleibt der Schluss, wie er war).
// skip, hello: diese Lektion steht schon als Knopf darüber, und Pico sagt weiter seinen eigenen Satz.
// say(...Teile): Picos Sprechblase; read(Zeilen): Vorlesen-Knopf je Vorschlag oder null; lessons(): alle Lektionen, jetzt.
export function moreBox(ctx, { lessons, progress, locked, plain, literal = false, say, read, skip = "", hello = null }) {
  const { h, view, win, openLesson, make, state } = ctx, doc = view.ownerDocument;
  const mayMake = () => !!make?.sample && !locked() && !!audienceOf(make.profile());
  const offers = nextOffers(lessons(), progress).filter((o) => (o.kind === "open" ? o.id !== skip : mayMake()));
  if (!offers.length && !ctx.making) return null;
  const box = h("div", { class: "pico-next-box" }), own = (t, lang) => h("strong", { translate: "no", lang: lang === "en" ? "en" : "de", text: t });
  const row = (btn, lines) => h("li", { class: "pico-choice-row" }, btn, read?.(lines) ?? "");
  const pick = (act, fn, cls, ...parts) => h("button", { type: "button", class: `pico-choice pico-offer${cls}`, "data-act": act, onclick: fn }, ...parts);

  function waiting(focus) {
    const soon = literal ? "Danach öffnet sich die Lektion. Drück dort auf «Wiedergabe»." : "Danach geht es von selbst los.";
    const topic = ctx.making.topic, note = h("p", { id: "pico-making", class: "pico-q2", role: "status", text: soon });
    note.tabIndex = -1;
    say(h("span", { translate: "no", text: `«${topic}»` }), plain ? ". " : ", wie spannend! ", "Deine Lektion entsteht gerade. Das dauert etwa eine Minute.");
    box.replaceChildren(note);
    if (focus) note.focus();
  }
  function choose(error = "") {
    const list = h("ul", { id: "pico-more", class: "pico-offers", "aria-label": "Weiterlernen" });
    for (const o of offers) {
      const language = o.lang === "en" ? "en" : "de";
      if (o.kind === "open") {
        const why = literal ? "Du hast diese Lektion angefangen. Sieh dir den Rest an." : "Schau die Lektion fertig an.";
        const open = () => openLesson(o.id, { play: true });
        list.append(row(pick("pico-continue", open, " first", own(o.title, o.lang), h("span", { text: why })), [{ text: o.title, language }, { text: why }]));
      } else {
        const why = h("span", { translate: "no", lang: language, text: o.why });
        list.append(row(pick("pico-new", () => create(o.title, o.from), "", own(o.title, o.lang), why), [{ text: `${o.title}. ${o.why}`, language }]));
      }
    }
    const form = mayMake() ? ownForm() : null;
    if (form) {
      const label = literal ? "Eigenes Thema" : "Etwas ganz anderes";
      const hint = literal ? "Schreib ein Thema in das Feld." : "Schreib, was dich interessiert.";
      const show = (ev) => { form.hidden = false; ev.currentTarget.setAttribute("aria-expanded", "true"); form.querySelector("input").focus(); };
      const btn = pick("pico-own", show, "", h("strong", { text: label }), h("span", { text: hint }));
      btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "pico-own-form");
      list.append(row(btn, [{ text: label }, { text: hint }]));
    }
    const msg = h("p", { id: "pico-more-msg", class: "meta", role: "status" });
    box.replaceChildren(...[list, form, msg].filter(Boolean));
    if (error) { msg.textContent = error; list.querySelector("button")?.focus(); }
  }
  function ownForm() {
    const field = h("input", {
      id: "pico-topic", type: "text", maxlength: "200", autocomplete: "off", "aria-label": "Dein Thema", placeholder: "Zum Beispiel: Dinosaurier",
    });
    const send = (ev) => {
      ev.preventDefault();
      const topic = field.value.trim(), key = normalizeTitle(topic);
      if (!topic) { field.focus(); return; }
      const twin = lessons().find((l) => l.audience === "kids" && [normalizeTitle(l.title), normalizeTitle(l.topic)].includes(key));
      if (twin) openLesson(twin.id, { play: true }); else create(topic, null);
    };
    const go = h("button", { type: "submit", class: "pico-btn primary", text: literal ? "Lektion erstellen" : "Los geht’s" });
    const form = h("form", { id: "pico-own-form", class: "pico-row", onsubmit: send }, field, go);
    form.hidden = true;
    return form;
  }
  async function create(topic, from) {
    const profile = make.profile();
    if (ctx.making || locked() || !audienceOf(profile)) return; // ohne feste Zielgruppe entsteht hier nichts
    ctx.making = { topic };
    waiting(true);
    let id = null, error = "";
    try {
      const { lesson } = await generateQuick(make.sample, { topic, title: topic, profile, parentTitle: from?.title, today: make.today(),
        length: make.lessonLength(), language: make.contentLanguage(), clear: make.clearMode() });
      id = await make.keepLesson(lesson);
      // Die Verbindung auf der Tafel; die eben gespeicherte Lektion steht als einzige bekannte da: so trifft der Titel nie eine der Erwachsenen.
      if (from && ctx.store.ready) await ctx.store.linkTerm(from.id, topic, null, [{ id, title: topic }]).catch(() => {});
    } catch (e) { error = id ? "" : make.messageOf(e); }
    ctx.making = null;
    // Nur weiter, wenn das Kind noch bei Pico wartet (auch nach einer Rückkehr); sonst liegt die Lektion unter «Pico etwas Neues zeigen».
    if (!doc.getElementById("pico-making") || win.location.hash === "#lektion" || state.settings.purpose !== "kids") return;
    // «Ruhig und vorhersehbar»: kein Ton ohne Knopfdruck
    if (id) await openLesson(id, { play: !literal });
    else if (box.isConnected) { greet(); choose(error); } else ctx.again();
  }
  const greet = () => say(hello
    ?? (plain ? "Möchtest du weiterlernen? Dann wähle ein Thema." : "Das hat Spass gemacht! Was zeigst du mir als Nächstes?"));
  if (ctx.making) waiting(false); else { greet(); choose(); }
  return box;
}

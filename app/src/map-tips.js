// Tipps und Merkliste unter der Wandtafel: Vorschläge aus den Lektionen («Wie weiter?») und von Claude; ein Klick erzeugt die Lektion.
// parts(): die Teile der gerade gezeigten Wandtafel (oder null).
import { normalizeTitle } from "./schema.js";
import { generateQuick } from "./generate.js";
import { lessonLang } from "./content-lang.js";

export function createMapTips(ctx, parts) {
  const { INCOMPLETE, messageOf, allLessons, clearMode, contentLanguage, getLater, h, changeLater, keepLesson, lessonLength, openLesson, profile, safe, sample, state, store, today } = ctx;
  function currentTips() {
    const lessons = allLessons();
    const have = new Set([...lessons.flatMap((l) => [normalizeTitle(l.title), normalizeTitle(l.topic)]), ...getLater().map(normalizeTitle)]); // auch nicht, was schon auf der Merkliste steht
    const seen = new Set(), out = [];
    const add = (t, from) => {
      const key = normalizeTitle(t?.topic);
      if (!key || have.has(key) || seen.has(key)) return;
      seen.add(key); out.push({ topic: String(t.topic).trim(), why: String(t.why ?? ""), from });
    };
    // Nur Vorschläge in der Sprache neuer Lektionen: eine deutsche Lektion schlägt in Englisch nichts vor (6.12.2026)
    const lang = contentLanguage();
    for (const l of [...lessons].sort((a, b) => String(b.asOf).localeCompare(String(a.asOf)))) if (lessonLang(l) === lang) for (const t of Array.isArray(l.next) ? l.next : []) add(t, l);
    for (const t of state.tips) if ((t.language ?? "de") === lang) add(t, null);
    return out.slice(0, 6);
  }
  let missed = ""; // Fehlermeldung von «Lektion erstellen», während eine andere Ansicht offen war (Prüfung 5.12. Abend)
  // Ein Neuzeichnen von aussen (anderes Fenster, Abgleich) behält den Fokus in Merkliste und Tipps: gleicher Knopf, sonst die Liste (Prüfung 5.12. Abend)
  const keyOf = (b) => `${b.getAttribute("data-act") ?? ""}|${b.getAttribute("aria-label") ?? b.textContent}`;
  function refreshTips() {
    const p = parts();
    if (!p) return;
    const doc = p.laterList.ownerDocument, a = doc.activeElement, inList = [p.laterList, p.tipsList].find((x) => x.contains(a) && x !== a), had = inList ? keyOf(a) : null;
    if (missed) { p.tipsMsg.textContent = missed; missed = ""; }
    try { draw(p); } finally {
      if (inList && (!doc.activeElement || doc.activeElement === doc.body || !doc.activeElement.isConnected)) {
        const same = [...inList.querySelectorAll("button")].find((b) => keyOf(b) === had);
        (same ?? inList.querySelector("button") ?? (inList === p.laterList ? p.topic : p.tipsList.closest("[tabindex]")))?.focus?.({ preventScroll: true });
      }
    }
  }
  function draw(p) {
    p.laterBox.hidden = getLater().length === 0;
    p.laterList.replaceChildren(...getLater().map((topic) => h("p", {},
      h("button", { type: "button", class: "chip tip", translate: "no", "data-act": "later-create", text: topic, onclick: async () => {
        // Gibt es zum Thema schon eine Lektion, wird sie geöffnet statt neu erzeugt.
        const key = normalizeTitle(topic);
        const known = store.ready ? await safe(() => store.findByTitle(topic, state.lessons), null)
          : [...state.local.values()].find((l) => normalizeTitle(l.title) === key || normalizeTitle(l.topic) === key)?.id ?? null;
        if (known) { try { await changeLater((list) => list.filter((x) => x !== topic)); } catch { /* bleibt stehen */ } await openLesson(known, { play: true }); return; }
        await createTip({ topic, why: "", from: null }, async () => { await changeLater((list) => list.filter((x) => x !== topic)); });
      } }),
      h("button", { type: "button", "data-act": "later-remove", "aria-label": `${topic} von der Merkliste entfernen`, text: "Entfernen", onclick: async () => {
        const i = getLater().indexOf(topic);
        try { await changeLater((list) => list.filter((x) => x !== topic)); } catch { /* bleibt stehen */ }
        refreshTips();
        // Der Fokus bleibt in der Merkliste (nächster Eintrag), sonst geht er zum Themenfeld.
        const rest = [...(parts()?.laterList.querySelectorAll('[data-act="later-remove"]') ?? [])];
        if (rest.length) { rest[Math.min(i, rest.length - 1)].focus?.({ preventScroll: true }); return; }
        // Liste leer: zum Suchfeld, ohne die Eingabe zu öffnen (Prüfung 12, C-8). Ist es verborgen (Eingabe offen oder noch keine Lektion): Themenfeld.
        const search = parts()?.topic?.ownerDocument?.getElementById("map-search");
        const target = search && !search.closest("[hidden]") ? search : (parts()?.openForm?.(true), parts()?.topic);
        target?.focus?.({ preventScroll: true }); target?.scrollIntoView?.({ block: "center", behavior: "instant" });
      } }))));
    const lessons = allLessons();
    const tips = currentTips();
    p.moreTips.hidden = !sample || lessons.length === 0;
    p.tipsBox.hidden = lessons.length === 0 || (!tips.length && p.moreTips.hidden); // ohne Tipps und ohne KI-Zugriff stünde nur die Überschrift da (neunte Prüfung, E9)
    p.tipsList.replaceChildren(...tips.map((t) => h("div", { class: "tip-card" },
      h("strong", { class: "tip-title", translate: "no", text: t.topic }), h("span", { class: "meta tip-why", translate: "no", text: t.why }),
      h("button", { type: "button", class: "tip", "aria-label": `Lektion erstellen: ${t.topic}`, text: "Lektion erstellen", onclick: async (ev) => { const b = ev.currentTarget; if (b.getAttribute("aria-disabled") === "true") return; b.setAttribute("aria-disabled", "true"); /* behält den Fokus */ p.tipsMsg.scrollIntoView?.({ block: "nearest" }); try { await createTip(t); } finally { b.setAttribute("aria-disabled", "false"); } } }))));
  }
  let tipBusy = false;
  async function createTip(t, done = async () => {}) {
    const p = parts();
    if (!p) return;
    if (tipBusy) { p.tipsMsg.textContent = "Eine Lektion entsteht gerade. Einen Moment noch."; return; }
    tipBusy = true; p.tipsMsg.textContent = `«${t.topic}» wird vorbereitet …`;
    try {
      let partial = false;
      const make = async () => { const r = await generateQuick(sample, { topic: t.topic, title: t.topic, profile: profile(), parentTitle: t.from?.title, today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode() }); partial = !!r.incomplete; return r.lesson; };
      const id = store.ready && t.from ? (await store.linkTerm(t.from.id, t.topic, make, state.lessons)).id : await keepLesson(await make());
      await done();
      if (parts() === p) { p.tipsMsg.textContent = ""; await openLesson(id, { play: true, flash: partial ? INCOMPLETE : "" }); }
    } catch (e) { const q = parts(); if (q) q.tipsMsg.textContent = messageOf(e); else missed = messageOf(e); } finally { tipBusy = false; const q = parts(); if (q && q !== p && /entsteht gerade/.test(q.tipsMsg.textContent)) q.tipsMsg.textContent = ""; }
  }
  return { currentTips, refreshTips, createTip };
}

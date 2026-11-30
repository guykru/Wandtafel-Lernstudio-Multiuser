// Alle Lektionen erneuern (Einstellungen → «Daten und Technik»): damit bestehende Lektionen neue Funktionen bekommen
// (Merksätze, Animationen, Videos, Produktnamen). Zwei Wege: über die Warteschlange (gründlich, im Hintergrund) oder sofort im Fenster.
import { hasImages } from "./schema.js";
import { generateQuick, progressNote } from "./generate.js";

// queued: alle ausser Lektionen mit eigenen Bildern (der Task würde sie ersetzen) und schon wartenden.
// now: nur Schnellversionen aus Claude-Wissen (recherchierte verlören ihre Quellen, eigene Unterlagen lassen sich nicht neu erzeugen).
export function renewPlan(lessons, { pending = () => null } = {}) {
  const list = Array.isArray(lessons) ? lessons : [];
  const skippedImages = list.filter(hasImages);
  const free = list.filter((l) => !hasImages(l));
  return {
    queued: free.filter((l) => !pending(l.id)),
    now: free.filter((l) => (l.sourceType ?? "claude") === "claude" && l.status !== "researched"),
    skippedImages,
  };
}

export async function renewQueued(lessons, { enqueue, start, base = {} }) {
  for (const l of lessons) await enqueue({ type: l.status === "researched" ? "refresh" : "research", lessonId: l.id, topic: l.topic || l.title, ...base });
  const message = lessons.length ? await start() : "";
  return { count: lessons.length, message };
}

// Nacheinander, eine Lektion nach der anderen. cancelled(): nach der laufenden Lektion aufhören. Ein Fehler (z. B. Limit) beendet den Lauf.
export async function renewNow(lessons, { generate, save, resetProgress, say = () => {}, cancelled = () => false }) {
  let done = 0, kept = 0;
  for (let i = 0; i < lessons.length; i++) {
    if (cancelled()) return { done, kept, stopped: true, error: null };
    const old = lessons[i];
    say(`Lektion ${i + 1} von ${lessons.length} wird neu erzeugt: ${old.title}`);
    let r;
    try { r = await generate({ topic: old.topic || old.title, title: old.title }); } catch (e) { return { done, kept, stopped: false, error: e }; }
    // Eine unvollständige Fassung ersetzt die bestehende Lektion nicht (wie bei «Neu erzeugen»).
    if (r.incomplete || (r.noAppendix && (old.cards?.length || old.terms?.length))) { kept++; continue; }
    const full = { ...r.lesson, id: old.id };
    if (old.practice?.guide?.length) full.practice = { requirements: [], pitfalls: [], ...(full.practice ?? {}), guide: old.practice.guide, guideVia: old.practice.guideVia };
    await save(full);
    await resetProgress(old.id);
    done++;
  }
  return { done, kept, stopped: cancelled() && done + kept < lessons.length, error: null };
}

// Kasten in den Einstellungen: Zahlen, zwei Wege, Rückfrage vor dem Start, Abbrechen während «Sofort».
export function renewBox(ctx) {
  const { h, state, store, sample, pendingFor, profile, lessonLength, contentLanguage, clearMode, today, startQueue, messageOf, signature } = ctx;
  const msg = h("p", { id: "renew-msg", class: "msg", role: "status" });
  const plan = () => renewPlan(state.lessons, { pending: pendingFor });
  const n = (k, one, many) => (k === 1 ? `1 ${one}` : `${k} ${many}`);
  const qBtn = h("button", { type: "button", "data-act": "renew-queue" });
  const nowBtn = h("button", { type: "button", "data-act": "renew-now" });
  let running = false, stop = false;
  const label = () => {
    const p = plan();
    qBtn.textContent = `Über die Warteschlange (${n(p.queued.length, "Lektion", "Lektionen")})`; qBtn.disabled = running || !p.queued.length || !store.ready;
    nowBtn.textContent = `Sofort in diesem Fenster (${n(p.now.length, "Schnellversion", "Schnellversionen")})`; nowBtn.disabled = running || !p.now.length || !sample || !store.ready;
  };
  const ask = (text, go) => {
    msg.replaceChildren(h("span", { text: text + " " }),
      h("button", { type: "button", class: "primary", "data-act": "renew-confirm", text: "Starten", onclick: go }), " ",
      h("button", { type: "button", "data-act": "renew-cancel", text: "Abbrechen", onclick: () => { msg.textContent = ""; } }));
  };
  const base = () => ({ profile: profile(), length: lessonLength(), language: contentLanguage(), mode: clearMode() ? "clear" : "normal" });
  qBtn.addEventListener("click", () => {
    const p = plan();
    ask(`${n(p.queued.length, "Lektion", "Lektionen")} in die Warteschlange stellen? Der geplante Task recherchiert höchstens 5 pro Lauf; gesehene Schritte beginnen danach neu, der Kartenstand bleibt.${p.skippedImages.length ? ` ${n(p.skippedImages.length, "Lektion mit eigenen Bildern bleibt", "Lektionen mit eigenen Bildern bleiben")}, wie sie ist.` : ""}`, async () => {
      running = true; label(); msg.textContent = "Die Aufträge werden angelegt …";
      try {
        const r = await renewQueued(p.queued, { base: base(), start: startQueue, enqueue: async (item) => { const id = await store.enqueue(item); state.queue = [...state.queue.filter((q) => q.id !== id), { ...item, id, status: "open" }]; return id; } });
        msg.textContent = `${n(r.count, "Lektion steht", "Lektionen stehen")} in der Warteschlange. ${r.message}`.trim();
      } catch (e) { msg.textContent = messageOf(e); } finally { running = false; label(); }
    });
  });
  nowBtn.addEventListener("click", () => {
    const p = plan();
    ask(`${n(p.now.length, "Schnellversion", "Schnellversionen")} neu erzeugen? Das braucht dein Claude-Kontingent und läuft, solange dieses Fenster offen ist. Gesehene Schritte beginnen neu, der Kartenstand bleibt. Recherchierte Lektionen und eigene Unterlagen bleiben, wie sie sind.`, async () => {
      running = true; stop = false; label();
      const cancel = h("button", { type: "button", "data-act": "renew-stop", text: "Nach dieser Lektion aufhören", onclick: () => { stop = true; cancel.disabled = true; } });
      const line = h("span", {});
      msg.replaceChildren(line, " ", cancel);
      const say = (t) => { line.textContent = t; };
      try {
        const r = await renewNow(p.now, { cancelled: () => stop, say,
          generate: ({ topic, title }) => generateQuick(sample, { topic, title, profile: profile(), today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode(), onProgress: (x) => say(`${line.textContent.split(" … ")[0]} … ${progressNote(x)}`) }),
          save: async (l) => { state.signatures.set(l.id, signature(l)); await store.saveLesson(l); state.lessons = state.lessons.map((x) => (x.id === l.id ? l : x)); },
          resetProgress: (id) => store.resetProgress(id) });
        const parts = [`${r.stopped ? "Angehalten" : "Fertig"}: ${n(r.done, "Lektion", "Lektionen")} neu erzeugt.`];
        if (r.kept) parts.push(`${n(r.kept, "Lektion kam", "Lektionen kamen")} unvollständig an und ${r.kept === 1 ? "bleibt" : "bleiben"}, wie ${r.kept === 1 ? "sie war" : "sie waren"}.`);
        if (r.error) parts.push(`Abgebrochen: ${messageOf(r.error)}`);
        msg.textContent = parts.join(" ");
      } finally { running = false; label(); }
    });
  });
  label();
  return h("section", { id: "renew-all", class: "renew-all", "aria-labelledby": "renew-head" },
    h("h3", { id: "renew-head", text: "Alle Lektionen erneuern" }),
    h("p", { class: "meta", text: "Bestehende Lektionen bekommen neue Funktionen (Merksätze, Animationen, Videos, aktuelle Produktnamen) erst, wenn sie neu entstehen. Gründlich und im Hintergrund über die Warteschlange, oder sofort als Schnellversion." }),
    h("div", { class: "controls" }, qBtn, nowBtn), msg);
}

// Anzeige der veralteten Stellen bei Lektionen aus eigenen Unterlagen (Design 3.12.2026, Mockup Variante B).
// Seit 14.12.2026 (Entscheid Guy) startet «Gründlich recherchieren» bei einer Unterlage direkt, ohne Kasten mit Suchbegriffen:
// Der Task sucht frei mit Fachbegriffen; Namen, Adressen, Kennwörter und ganze Sätze gehen nie ins Web (Task-Text).
import { stepLabel } from "./branch-view.js";
import { coverage } from "./schema.js";

const KIND = { vendor: "Hersteller", science: "Wissenschaft", expert: "Fachblog", press: "Redaktion" };
const SVG = "http://www.w3.org/2000/svg";
const hostOf = (u) => { try { return new URL(String(u)).hostname; } catch { return ""; } };

// Veraltete Stellen nach Variante B: Kopf, Schrittliste, Kasten unter der Tafel, Tafel und Text. Keine Bewegung.
// stepBtns(), at(): Knöpfe der Schrittliste und der gezeigte Schritt; go(i): zu Schritt i; focusTitle(): Fokus auf den Schritttitel.
// toView(i): gespeicherter Schritt i → Schritt der Ansicht (bei einem offenen Entwurf liegen die Antwort-Schritte dazwischen).
export function outdatedPart(ctx, cur, lesson, { svg, spoken, stepBtns, at, go, focusTitle, say, toView = (i) => i }) {
  const { h, doc, store, formatDate, messageOf, translator } = ctx;
  const list = () => (Array.isArray(lesson.outdated) ? lesson.outdated : []);
  const viewStep = (x) => toView(x.step - 1) + 1; // gespeicherte Nummern bleiben in den Daten und in «Schritt N:»
  const head = h("span", { class: "outdated-wrap" });
  const box = h("div", { id: "outdated-slot" });
  const tr = (t) => translator?.text?.(t) ?? t;

  // Aus- oder einblenden: zuerst hier (so gilt die eigene Änderung im Abgleich nicht als neue Prüfung), dann speichern.
  async function setHidden(i, hidden, focus) {
    const before = list();
    const orig = cur.draft?.original, origBefore = orig?.outdated; // ein offener Entwurf: «Verwerfen» stellt diese Fassung wieder her
    lesson.outdated = before.map((x, k) => { if (k !== i) return x; const { hidden: _, ...rest } = x; return hidden ? { ...rest, hidden: true } : rest; });
    if (orig && orig !== lesson) orig.outdated = lesson.outdated;
    show(at()); focus();
    try { if (!(await store.setOutdatedHidden(cur.id, i, hidden))) throw new Error("gone"); }
    catch (e) { lesson.outdated = before; if (orig && orig !== lesson) orig.outdated = origBefore; show(at()); say(messageOf(e) || "Der Hinweis wurde nicht gespeichert. Versuch es nochmals."); }
  }
  // Schritte, die keine Quelle der Prüfung belegt (4.12.2026, «Mehr Quellen»): einzeln «Schritt N (Titel): nicht geprüft».
  // Nur mit "supports" in den Quellen; ältere Prüfungen zeigen wie bisher nur «Keine veraltete Stelle gefunden».
  function uncheckedPart(any) {
    const saved = cur.draft?.original ?? lesson; // die Belege nennen gespeicherte Schritte; ein offener Entwurf schiebt nur die Nummern der Ansicht
    const old = new Set(list().map((x) => x.step - 1)); // eine veraltete Stelle ist geprüft (Prüfer, Befund 5)
    const cov = lesson.verifiedAt ? coverage(saved) : null;
    const open = (cov?.open ?? []).filter((i) => !old.has(i)), free = (cov?.free ?? []).filter((i) => !old.has(i)); // free: «braucht keinen Beleg» (14.12.2026)
    if (!open.length && !free.length) return null;
    const n = open.length === 1 ? "1 Schritt nicht geprüft" : `${open.length} Schritte nicht geprüft`;
    const f = free.length === 1 ? "1 Schritt braucht keinen Beleg" : `${free.length} Schritte brauchen keinen Beleg`;
    const parts = [...(any ? [] : ["Keine veraltete Stelle gefunden"]), ...(open.length ? [n] : []), ...(free.length ? [f] : [])];
    const item = (i, what) => h("li", {}, h("button", { type: "button", "data-act": "unchecked-go", onclick: () => go(toView(i)) },
      h("span", { text: `Schritt ${stepLabel(lesson, toView(i))}` }), " (", h("span", { translate: "no", text: saved.steps[i]?.title ?? "" }), ")", h("span", { text: what })));
    return h("details", { id: "unchecked", class: "outdated-list unchecked-list", ...(head.querySelector("#unchecked")?.open ? { open: "" } : {}) },
      free.length ? h("summary", {}, ...parts.flatMap((t, k) => (k ? [" · ", h("span", { text: t })] : [h("span", { text: t })]))) : h("summary", { text: parts.join(" · ") }),
      open.length ? h("p", { class: "meta unchecked-why", text: "Zu diesen Schritten nennt keine Quelle der Prüfung einen Beleg. Das heisst nicht, dass sie falsch sind." }) : null,
      open.length ? h("ul", {}, ...open.map((i) => item(i, ": nicht geprüft"))) : null,
      free.length ? h("p", { class: "meta unchecked-free", text: "Ohne prüfbare Sachaussage, etwa Überblick, Zusammenfassung oder eigene Entscheide der Firma." }) : null,
      free.length ? h("ul", { class: "free-list" }, ...free.map((i) => item(i, ": braucht keinen Beleg"))) : null);
  }
  function drawHead() {
    const all = list(), wasOpen = !!head.querySelector("#outdated")?.open; // neu gezeichnet bleibt die Liste offen: im Browser ist ein Knopf in geschlossenem details nicht fokussierbar
    const unchecked = uncheckedPart(all.length > 0);
    if (!all.length) { head.replaceChildren(unchecked ?? (lesson.verifiedAt ? h("span", { id: "outdated-none", class: "pill" }, h("span", { class: "ok", "aria-hidden": "true", text: "✓" }), "Keine veraltete Stelle gefunden") : "")); return; }
    head.replaceChildren(h("details", { id: "outdated", class: "outdated-list", ...(wasOpen ? { open: "" } : {}) },
      h("summary", { text: all.length === 1 ? "1 Stelle veraltet" : `${all.length} Stellen veraltet` }),
      h("ul", {}, ...all.map((x, i) => h("li", {},
        h("button", { type: "button", "data-act": "outdated-go", onclick: () => go(viewStep(x) - 1) }, h("span", { text: `Schritt ${stepLabel(lesson, viewStep(x) - 1)}:` }), " ", h("span", { translate: "no", text: `${x.find || "…"} → ${x.now || "…"}` })),
        x.hidden ? h("span", { class: "meta", text: " (ausgeblendet) " }) : null,
        x.hidden ? h("button", { type: "button", "data-act": "outdated-show", text: "Wieder einblenden", onclick: () => setHidden(i, false, () => head.querySelector(`li:nth-child(${i + 1}) [data-act="outdated-go"]`)?.focus()) }) : null)))), unchecked ?? "");
  }
  function drawSteps() {
    (stepBtns() ?? []).forEach((b, i) => {
      b.querySelector(".old")?.remove();
      if (list().some((x) => viewStep(x) === i + 1 && x.hidden !== true)) b.appendChild(h("span", { class: "old", lang: ctx.state?.settings?.uiLanguage === "en" ? "en" : "de", text: tr("veraltet") }));
    });
  }
  function drawBox(i) {
    const here = list().map((x, k) => [x, k]).filter(([x]) => viewStep(x) === i + 1 && x.hidden !== true);
    if (!here.length) { box.replaceChildren(); return; }
    box.replaceChildren(h("section", { id: "outdated-box", class: "outdated-box", "aria-label": "Seit deiner Unterlage geändert" },
      h("p", { class: "outdated-head" }, h("strong", { text: "Seit deiner Unterlage geändert" }), " ", h("span", { class: "meta", text: `aus der Recherche vom ${formatDate(lesson.verifiedAt)}` })),
      ...here.map(([x, k]) => {
        const src = (lesson.sources ?? []).find((s) => s.url === x.url), kind = KIND[src?.kind];
        return h("div", { class: "outdated-item" },
          h("dl", {}, h("dt", { text: "In der Unterlage" }), h("dd", { translate: "no", text: x.find || "–" }), h("dt", { text: "Heute" }), h("dd", { translate: "no" }, h("strong", { text: x.now || "–" }), x.note ? ` ${x.note}` : "")),
          h("div", { class: "controls" },
            h("a", { class: "src", href: x.url, target: "_blank", rel: "noopener noreferrer", translate: "no", text: kind ? `${hostOf(x.url)} · ${tr(kind)}` : hostOf(x.url) }),
            h("button", { type: "button", "data-act": "outdated-hide", text: "Hinweis ausblenden", onclick: () => setHidden(k, true, focusTitle) })));
      })));
  }
  // Tafel und Text des Schritts i markieren; vorher alle alten Markierungen weg (idempotent).
  function mark(i) {
    for (const n of svg.querySelectorAll(".outdated-mark")) n.remove();
    for (const g of svg.querySelectorAll(".el.outdated")) g.classList.remove("outdated");
    for (const n of spoken.querySelectorAll("[data-extra]")) n.remove();
    for (const s of spoken.querySelectorAll("span.outdated")) s.replaceWith(...s.childNodes);
    for (const x of list()) {
      if (viewStep(x) !== i + 1 || x.hidden === true) continue;
      const g = x.element ? [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === x.element) : null;
      if (g) {
        g.classList.add("outdated");
        const r = g.querySelector("rect.stroke"), cx = Number(g.getAttribute("data-cx")), cy = Number(g.getAttribute("data-cy"));
        const bx = r ? Number(r.getAttribute("x")) : cx - 60, by = r ? Number(r.getAttribute("y")) : cy - 30, bw = r ? Number(r.getAttribute("width")) : 120, bh = r ? Number(r.getAttribute("height")) : 60;
        const frame = doc.createElementNS(SVG, "rect");
        for (const [k, v] of Object.entries({ x: bx - 5, y: by - 5, width: bw + 10, height: bh + 10, rx: 12, class: "outdated-mark outdated-frame" })) frame.setAttribute(k, String(v));
        const note = doc.createElementNS(SVG, "text");
        for (const [k, v] of Object.entries({ x: bx + bw / 2, y: by + bh + 28, "text-anchor": "middle", class: "outdated-mark outdated-note" })) note.setAttribute(k, String(v));
        note.textContent = `${tr("heute:")} ${x.now}`.slice(0, 60);
        const nw = note.textContent.length * 10 + 16; note.setAttribute("data-avoid", `${bx + bw / 2 - nw / 2} ${by + bh + 8} ${nw} 28`); // die Satz-Notiz (ruhiger Modus) legt sich nicht darüber
        g.append(frame, note);
      }
      if (x.find) markText(x.find);
    }
  }
  // Die Stelle steht in einem einzigen Textknoten (nicht über einen anklickbaren Begriff hinweg); sonst entfällt nur diese Markierung.
  function markText(find) {
    const walker = doc.createTreeWalker(spoken, 4);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement?.closest?.("button, [data-extra], span.outdated")) continue;
      const k = n.nodeValue.indexOf(find);
      if (k < 0) continue;
      const rest = n.splitText(k); rest.splitText(find.length);
      const span = doc.createElement("span"); span.className = "outdated"; rest.replaceWith(span); span.appendChild(rest);
      // «veraltet» für alle sichtbar und für Vorleseprogramme; nicht Teil der gesprochenen Wörter (narrate.js überspringt data-extra)
      const tag = doc.createElement("span"); tag.className = "old"; tag.setAttribute("data-extra", ""); tag.setAttribute("lang", ctx.state?.settings?.uiLanguage === "en" ? "en" : "de"); tag.textContent = tr("veraltet");
      span.after(tag);
      return;
    }
  }
  function show(i) { drawHead(); drawSteps(); drawBox(i); mark(i); }
  return { head, box, mark, step: (i) => drawBox(i), show };
}

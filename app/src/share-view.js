// Kasten «Lektion als Datei teilen» (Menü ⋯ → Teilen; Mockup 9.12.2026). Baut die eigenständige Datei aus src/share.js.
import { warnedLesson } from "./refuted.js";
import { renderScene, highlight, fitLabels } from "./scene.js";
import { sceneOf } from "./schema.js";
import { settle } from "./anim.js";
import { shareHtml, shareFilename, shareInfo, boardCss, DEFAULT_LABELS } from "./share.js";

const FONT_URL = "vendor/fonts/caveat/caveat-latin.woff2";
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const SHARE_TEXT = {
  intro: "Die ganze Lektion kommt in eine einzige Datei. Häng sie an ein Mail an: Sie öffnet sich in jedem Browser, ohne App, ohne Konto und ohne Internet.",
  contents: "Enthält das Tafelbild Schritt für Schritt mit Erklärtext und Vorlesen, dazu Testfragen, Fragen zum Aufdecken, Begriffe und Quellen, soweit die Lektion sie hat. Lernstand und Karteikarten-Plan bleiben in der App.",
  ownImages: "Diese Lektion stammt aus deiner eigenen Unterlage und enthält Bilder.",
  own: "Diese Lektion stammt aus deiner eigenen Unterlage.",
  images: "Diese Lektion enthält Bilder.",
  website: "Diese Lektion stammt aus einer Website. Die Adressen gehen ohne Abfrageteil mit.",
  branches: "Deine Abzweigungen (Antworten auf eigene Fragen) gehen mit.",
  check: "Gib sie nur weiter, wenn nichts Vertrauliches darin steht und du den Inhalt weitergeben darfst.",
  done: "Datei übergeben. Häng sie an ein Mail an.",
  missing: "Nicht alle Bilder liessen sich lesen; sie fehlen in der Datei.",
  noDownload: "Herunterladen ist in diesem Fenster nicht möglich. Öffne die App in einem normalen Browserfenster.",
  failed: "Die Datei wurde nicht gespeichert. Versuch es nochmals.",
};

// Blob → data:-Adresse mit festem Typ (der Server kann einen anderen melden)
const dataUrl = (win, blob, type) => new Promise((res, rej) => {
  const r = new win.FileReader();
  r.onload = () => { const s = String(r.result), k = s.indexOf(";base64,"); if (k < 0) rej(new Error("data")); else res(`data:${type};base64,${s.slice(k + 8)}`); };
  r.onerror = () => rej(r.error); r.readAsDataURL(blob);
});

// Die Datei bauen: Tafelbilder wie in der App (Endzustand jedes Schritts), Stile des Designs, Kreideschrift, Bilder
export async function buildShareFile(ctx, lesson, { withImages, withNotes, extras, id = lesson?.id }) {
  const { doc, win, SVG_NS, translator, state, fetchBlob, now } = ctx;
  // Kurz unsichtbar ins Dokument: nur dort messen die Beschriftungen ihre echte Breite (fitLabels), wie in der App
  try { if (doc.fonts?.ready) await doc.fonts.ready; } catch { /* dann eben geschätzt */ }
  const holder = doc.createElement("div"); holder.setAttribute("aria-hidden", "true"); holder.style.cssText = "position:absolute;left:-10000px;top:0;width:960px;visibility:hidden";
  doc.body.appendChild(holder);
  let svgs;
  try { svgs = (lesson.steps ?? []).map((st, i) => {
    if (st?.image) return "";
    try {
      const svg = doc.createElementNS(SVG_NS, "svg"); svg.setAttribute("class", "board"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("data-arrow-id", `sx-arrow-${i}`);
      holder.appendChild(svg); renderScene(svg, sceneOf(lesson, i)); settle(svg, lesson, i); highlight(svg, []); fitLabels(svg);
      // Pfeilbeschriftungen folgen ihrem Pfeil in der App über einen Beobachter (asynchron): hier sofort angleichen
      const byId = new Map([...svg.querySelectorAll("[data-el]")].map((n) => [n.getAttribute("data-el"), n]));
      for (const lg of svg.querySelectorAll("[data-of]")) { const g = byId.get(lg.getAttribute("data-of")); if (g) lg.setAttribute("class", `${g.getAttribute("class") ?? ""} el-arrow-label`); }
      return new win.XMLSerializer().serializeToString(svg);
    } catch { return ""; }
  }); } finally { holder.remove(); } // der Halter bleibt nie hängen
  const theme = doc.documentElement.getAttribute("data-theme") || "chalk";
  let font = "";
  if (theme === "chalk" && win.fetch) try { const r = await win.fetch(FONT_URL); if (r.ok) font = await dataUrl(win, await r.blob(), "font/woff2"); } catch { /* ohne Kreideschrift: Ersatzschrift */ }
  const images = new Map(); let missing = 0;
  if (withImages) for (const st of lesson.steps ?? []) {
    const id = st?.image?.assetId; if (!id || images.has(id)) continue;
    try { const blob = await fetchBlob(id); const type = IMAGE_TYPES.includes(blob?.type) ? blob.type : "image/png"; images.set(id, await dataUrl(win, blob, type)); } catch { missing++; }
  }
  const labels = Object.fromEntries(Object.entries(DEFAULT_LABELS).map(([k, v]) => [k, translator?.text ? translator.text(v) : v]));
  const warned = warnedLesson(lesson), cards = ctx.cardsOf ? ctx.cardsOf(lesson, id) : lesson.cards; // W7: Hinweis auch in der geteilten Datei
  const html = shareHtml({ lesson: warned, extras, svgs, theme, lang: state.settings.uiLanguage, labels, css: boardCss(doc.styleSheets), font, images, withImages, withNotes, sharedAt: now().toISOString().slice(0, 10), cards });
  return { html, missing };
}

export function sharePart(ctx, lesson, id) {
  const { h, doc, downloads, extrasOf, cardsOf, view } = ctx;
  const shareBox = h("div", { id: "share-box" });
  const close = () => { shareBox.replaceChildren(); shareBtn.setAttribute("aria-pressed", "false"); };
  const shareBtn = h("button", { type: "button", "data-act": "share", "aria-pressed": "false", text: "Teilen", onclick: () => {
    if (shareBox.firstChild) return close();
    const info = shareInfo(lesson, extrasOf(id), cardsOf ? cardsOf(lesson, id) : undefined); // Karten wie in der App: ohne ausgeblendete, mit eigenen
    const msg = h("p", { id: "share-msg", class: "msg", role: "status" });
    const noImages = info.images ? h("input", { type: "checkbox", id: "share-no-images", checked: true }) : null; // sicherer Standard: ohne Bilder
    const withNotes = info.notes ? h("input", { type: "checkbox", id: "share-notes" }) : null;
    const why = info.own && info.images ? SHARE_TEXT.ownImages : info.own ? SHARE_TEXT.own : info.images ? SHARE_TEXT.images : info.website ? SHARE_TEXT.website : "";
    const warn = why ? h("div", { class: "share-warn", role: "note" }, h("strong", { text: "Vor dem Teilen prüfen: " }), `${why} ${SHARE_TEXT.check}`) : null;
    const saveBtn = h("button", { type: "button", class: "primary", "data-act": "share-save", text: "Datei herunterladen", onclick: async () => {
      if (!downloads) { msg.textContent = SHARE_TEXT.noDownload; return; }
      saveBtn.disabled = true; msg.textContent = "Wird erstellt …";
      try {
        const want = !!noImages && !noImages.checked;
        const { html, missing } = await buildShareFile(ctx, lesson, { withImages: want, withNotes: !!withNotes?.checked, extras: extrasOf(id), id });
        await downloads.save({ filename: shareFilename(lesson.title), data: html });
        msg.textContent = missing ? `${SHARE_TEXT.done} ${SHARE_TEXT.missing}` : SHARE_TEXT.done;
      } catch { msg.textContent = SHARE_TEXT.failed; }
      finally { saveBtn.disabled = false; const at = doc.activeElement; if (!at || at === doc.body || at === saveBtn) saveBtn.focus(); } // wer inzwischen anderswo tippt, behält den Fokus
    } });
    shareBox.replaceChildren(h("section", { class: "share-panel", "aria-labelledby": "share-head" },
      h("h3", { id: "share-head", text: "Lektion als Datei teilen" }),
      h("p", { text: SHARE_TEXT.intro }), h("p", { class: "meta", text: SHARE_TEXT.contents }), info.branches ? h("p", { class: "meta", text: SHARE_TEXT.branches }) : null, warn,
      noImages ? h("label", { class: "share-check" }, noImages, " Bilder weglassen") : null,
      withNotes ? h("label", { class: "share-check" }, withNotes, " Meine Notizen mitgeben") : null,
      h("div", { class: "controls share-btns" }, saveBtn, h("button", { type: "button", "data-act": "share-close", text: "Schliessen", onclick: () => { close(); view.querySelector("#lesson-more summary")?.focus(); } })),
      msg));
    shareBtn.setAttribute("aria-pressed", "true");
    saveBtn.focus?.({ preventScroll: true });
    shareBox.firstChild.scrollIntoView?.({ block: "nearest" }); // der Kasten steht unter der Bedienleiste, oft ausserhalb des Bilds (Fehler 10.12.2026)
  } });
  return { shareBox, shareBtn };
}

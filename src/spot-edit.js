// «Markierungen bearbeiten» eines Bildschritts (aus lesson-view.js ausgelagert, Ideen-Paket 3: Platz in der Ansicht).
import { renderSpotEditor } from "./editor.js";
import { deleteImages, imageUrl } from "./images.js";

export function spotEditing(ctx, { lesson, player, updatePlay, editBox, imageEl, playBtn, saveEdited, say }) {
  const { h, view, assets, messageOf } = ctx;
  return () => {
    const i = player.state().index, step = lesson.steps[i];
    if (!step.image || editBox.firstChild) return;
    player.stop(); updatePlay();
    const holder = h("div", {});
    const ed = renderSpotEditor(holder, step.image, { url: imageUrl(step.image.assetId) });
    const confirmBox = h("div", {});
    const save = h("button", { type: "button", class: "primary", "data-act": "spots-save", text: "Speichern", onclick: async () => {
      try { await saveEdited(lesson.steps.map((st, k) => (k === i ? { ...st, image: ed.getImage() } : st)), i); } catch (e) { say(messageOf(e)); }
    } });
    const cancel = h("button", { type: "button", text: "Abbrechen", onclick: () => { player.show(i); const t = view.querySelector('[data-act="edit-spots"]'); (t?.closest("details:not([open])")?.querySelector("summary") ?? t ?? playBtn)?.focus?.(); } }); // Fokus zurück auf «Markierungen bearbeiten» (Prüfung 14); der Knopf liegt im Menü ⋯: dann aufs Menü
    const del = h("button", { type: "button", "data-act": "step-delete", text: "Bildschritt löschen", onclick: () => {
      if (lesson.steps.length <= 1) { say("Der letzte Schritt lässt sich nicht löschen. Lösch stattdessen die Lektion."); return; }
      const yes = h("button", { type: "button", "data-act": "step-delete-confirm", text: "Endgültig löschen", onclick: async () => {
        try {
          const rest = lesson.steps.filter((_, k) => k !== i);
          await saveEdited(rest, Math.max(0, i - 1), (k) => (k === i ? null : k > i ? k - 1 : k));
          if (!rest.some((st) => st.image?.assetId === step.image.assetId)) await deleteImages(assets, [step.image.assetId]);
        } catch (e) { say(messageOf(e)); }
      } });
      confirmBox.replaceChildren(h("div", { class: "note" }, h("p", { text: "Diesen Bildschritt und sein Bild wirklich löschen? Das lässt sich nicht rückgängig machen." }),
        h("div", { class: "controls" }, yes, h("button", { type: "button", text: "Abbrechen", onclick: () => { confirmBox.replaceChildren(); del.focus(); } }))));
    } });
    imageEl.hidden = true;
    editBox.replaceChildren(holder, h("div", { class: "controls" }, save, cancel, del), confirmBox);
  };
}

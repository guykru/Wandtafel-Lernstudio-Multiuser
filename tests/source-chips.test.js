import test from "node:test";
import assert from "node:assert/strict";
import { sourceChips } from "../src/source-chips.js";
import { makeDom } from "./dom.js";

function setup() {
  const doc = makeDom().document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const url = h("input", { id: "new-url" }), text = h("textarea", { id: "new-text" }), pdf = h("input", { id: "new-pdf", type: "file" });
  const s = sourceChips(h, [["Bildern", "images", null], ["Website", "url", url], ["Text", "text", text], ["PDF", "pdf", pdf]]);
  doc.body.appendChild(s.node);
  return { doc, s, url, text, pdf, chip: (k) => s.node.querySelector(`[data-source="${k}"]`) };
}
test("eine Auswahl pro Quelle; was es hier nicht gibt (keine Bilder), bekommt keinen Knopf", () => {
  const { s, chip } = setup();
  assert.equal(chip("images"), null);
  assert.deepEqual([...s.node.querySelectorAll("[data-source]")].map((b) => b.textContent), ["Website", "Text", "PDF"]);
  assert.match(s.row.textContent, /^Oder aus:/);
  assert.equal(s.row.getAttribute("role"), "group");
});
test("ein Klick zeigt das Feld der Quelle und setzt den Fokus hinein; nochmals verbirgt es; zu Beginn ist alles zu", () => {
  const { doc, url, text, chip } = setup();
  assert.equal(url.hidden, true); assert.equal(chip("url").getAttribute("aria-expanded"), "false");
  chip("url").click();
  assert.equal(url.hidden, false); assert.equal(chip("url").getAttribute("aria-expanded"), "true");
  assert.equal(doc.activeElement, url);
  assert.equal(chip("url").getAttribute("aria-controls"), url.id);
  chip("text").click();
  assert.equal(text.hidden, false); assert.equal(url.hidden, false, "mehrere Quellen dürfen zugleich offen sein (Thema plus Text)");
  chip("url").click();
  assert.equal(url.hidden, true); assert.equal(chip("url").getAttribute("aria-expanded"), "false");
});
test("ein Feld, das schon etwas enthält, bleibt sichtbar: nichts Eingegebenes verschwindet unbemerkt", () => {
  const { url, chip } = setup();
  chip("url").click(); url.value = "https://example.org";
  chip("url").click();
  assert.equal(url.hidden, false); assert.equal(chip("url").getAttribute("aria-expanded"), "true");
});
test("lässt sich eine Auswahl nicht schliessen, weil ihr Feld Inhalt hat, sagt ein Hinweis warum; er verschwindet, sobald es geht", () => {
  const { s, url, chip } = setup();
  chip("url").click(); url.value = "https://example.org";
  chip("url").click();
  const hint = s.node.querySelector(".source-hint");
  assert.equal(hint.textContent, "Das Feld hat Inhalt. Leere es, um es zu schliessen.");
  assert.equal(hint.getAttribute("role"), "status");
  url.value = ""; chip("url").click();
  assert.equal(hint.textContent, ""); assert.equal(url.hidden, true);
});
test("der Hinweis verschwindet, sobald im Feld etwas geändert wird", () => {
  const { s, url, chip, doc } = setup();
  chip("url").click(); url.value = "x"; chip("url").click();
  assert.notEqual(s.node.querySelector(".source-hint").textContent, "");
  url.value = ""; url.dispatchEvent(new (doc.defaultView.Event)("input", { bubbles: true }));
  assert.equal(s.node.querySelector(".source-hint").textContent, "");
});

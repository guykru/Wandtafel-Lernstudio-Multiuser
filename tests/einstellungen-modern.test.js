// Einstellungen im Stil von Werkzeugleiste und Lesespalte (Mockup, Guy 7.12.2026)
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise, waitFor } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { makeDom } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { segmentFor } from "../src/settings-layout.js";

const NOW = new Date("2026-11-29T11:00:00Z");
async function boot({ db = fakeDb(), small = false } = {}) {
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  if (small) win.matchMedia = (q) => ({ matches: /max-width: 600px/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  win.location.hash = "#profil";
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $("#settings-form"));
  return { win, $, $$, db };
}

test("Umschalter: Klick setzt den Wert der Auswahlliste und meldet «change»; Pfeiltasten wechseln und behalten den Fokus", () => {
  const w = makeDom(); const doc = w.document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== null) n.setAttribute(k, v); } n.append(...kids.filter(Boolean)); return n; };
  const sel = h("select", {}, h("option", { value: "a", text: "A" }), h("option", { value: "b", text: "B" }), h("option", { value: "c", text: "C" }));
  doc.body.appendChild(sel);
  let changes = 0; sel.addEventListener("change", () => changes++);
  const seg = segmentFor(h, sel, { label: "Probe" }); doc.body.appendChild(seg);
  const btns = [...seg.querySelectorAll('[role="radio"]')];
  assert.deepEqual(btns.map((b) => b.getAttribute("aria-checked")), ["true", "false", "false"]);
  btns[2].click();
  assert.equal(sel.value, "c"); assert.equal(changes, 1);
  assert.deepEqual(btns.map((b) => b.tabIndex), [-1, -1, 0]);
  btns[2].focus();
  seg.dispatchEvent(new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
  assert.equal(sel.value, "a"); assert.equal(doc.activeElement, btns[0]);
  sel.value = "b"; sel.dispatchEvent(new w.Event("change"));
  assert.equal(btns[1].getAttribute("aria-checked"), "true", "auch ein anderswo gesetzter Wert erscheint");
  assert.equal(sel.getAttribute("aria-hidden"), "true"); assert.equal(sel.tabIndex, -1);
});

test("Einstellungen: Abschnitte links, Design als Farbmuster, Textgrösse und Sprechtempo als Umschalter; gespeichert wird wie bisher", async () => {
  const { $, $$, db } = await boot();
  assert.ok($(".set-side .settings-nav") && $(".set-side #set-search"));
  assert.equal($('.settings-nav [data-target="set-look"]').getAttribute("aria-current"), "true");
  const sw = $$('.swatches [role="radio"]').map((b) => b.dataset.value);
  assert.deepEqual(sw, ["auto", "chalk", "slate", "flexunite", "modern", "paper"]);
  $('.swatches [data-value="slate"]').click();
  assert.equal($("#set-theme").value, "slate");
  await waitFor(() => db.data.get("settings/main")?.theme === "slate");
  const size = $("#set-textSize").parentElement.querySelector(".seg");
  size.querySelector('[data-value="large"]').click();
  await waitFor(() => db.data.get("settings/main")?.textSize === "large");
  const rate = $("#set-rate").parentElement.querySelector(".seg");
  assert.deepEqual([...rate.children].map((b) => b.textContent), ["Langsam", "Normal", "Zügig", "Schnell"]);
  rate.querySelector('[data-value="1.15"]').click();
  await waitFor(() => String(db.data.get("settings/main")?.rate) === "1.15");
});

test("Einstellungen: Modus, Version und Erzählmodus sind Umschalter-Gruppen; die Optionsfelder bleiben (Tastatur, Vorleseprogramme)", async () => {
  const { $ } = await boot();
  for (const id of ["#purpose-learn", "#mode-clear", "#set-narr-calm"]) {
    const f = $(id).closest("fieldset");
    assert.ok(f.classList.contains("seg-radios"), id);
    assert.equal($(id).type, "radio");
  }
});

test("Einstellungen: Suche springt zur passenden Zeile, klappt sie auf und nennt die Zahl der Treffer; Enter geht weiter, schickt nichts ab", async () => {
  const { $, win } = await boot();
  const q = $("#set-search");
  q.value = "Animationen in"; q.dispatchEvent(new win.Event("input"));
  const hit = $(".search-hit");
  assert.ok(hit, "ein Treffer ist hervorgehoben");
  assert.match(hit.textContent, /Animationen in Lektionen/);
  assert.equal($("#anim-more").open, true, "die Klappe mit dem Treffer ist offen");
  assert.match($("#set-search-note").textContent, /Treffer/);
  q.value = "Stimme"; q.dispatchEvent(new win.Event("input"));
  const first = $(".search-hit");
  const ev = new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
  q.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true);
  assert.notEqual($(".search-hit"), first, "Enter geht zum nächsten Treffer");
  q.value = "xyzxyz"; q.dispatchEvent(new win.Event("input"));
  assert.equal($("#set-search-note").textContent, "Keine Einstellung gefunden.");
  assert.equal($(".search-hit"), null);
});

test("Einstellungen auf dem Handy: Übersicht, ein Tipp öffnet den Abschnitt, «Einstellungen» führt zurück und setzt den Fokus auf den Abschnitt", async () => {
  const { $, win } = await boot({ small: true });
  const page = $(".settings-page");
  assert.equal(page.dataset.open, undefined);
  assert.equal($('[data-act="settings-back"]').hidden, true);
  $('.settings-nav [data-target="set-voice-group"]').click();
  assert.equal(page.dataset.open, "set-voice-group");
  assert.equal($('[data-act="settings-back"]').hidden, false);
  assert.equal(win.document.activeElement, $("#set-voice-group"));
  $('[data-act="settings-back"]').click();
  assert.equal(page.dataset.open, undefined);
  assert.equal(win.document.activeElement, $('.settings-nav [data-target="set-voice-group"]'));
});

test("Einstellungen: neue feste Texte sind übersetzt", async () => {
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  for (const t of ["Textgrösse", "Erklärtext und Begriffe", "Ruhige Darstellung", "Ohne Animationen und ohne Blinken", "Automatisch", "Einstellung suchen", "Keine Einstellung gefunden."]) assert.ok(EN.get(t), t);
  assert.ok(EN_PATTERNS.some(([re]) => re.test("3 Treffer · Enter: nächster")));
});

test("Einstellungen (CSS): Schalter ohne Übergänge, Umschalter und Handy-Unterseiten vorhanden", async () => {
  const css = (await import("node:fs")).readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const part = css.slice(css.indexOf("/* Einstellungen im Stil von Werkzeugleiste und Lesespalte"));
  assert.ok(part.length > 100);
  assert.doesNotMatch(part, /transition|animation/, "Ruhe: keine Bewegung");
  assert.match(part, /#settings-form input\[type="checkbox"\] \{[^}]*appearance: none/);
  assert.match(part, /\.settings-page\[data-open="set-tech"\] #settings-form > #set-tech/);
});

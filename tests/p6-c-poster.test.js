// Sechste Prüfung (6.12.2026), Bereich C: Wissensposter und «Wo bin ich?».
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { boot, tick, waitFor, openLesson, box, lessonOf, sampleLesson } from "./p6-c-helpers.js";
import { posterTopics, topicMembers, buildPoster, renderPoster, fitLabels } from "../src/poster.js";
import { makeDom } from "./dom.js";

const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const three = [box("a", 0, 1, "Alpha"), box("b", 1, 1, "Beta"), box("c", 2, 1, "Gamma")];

test("C3: im Vollbild geht der Fokus nach «×» auf den Schritttitel, nicht auf das unsichtbare Abzeichen", async () => {
  const app = await boot({ lessons: [lessonOf("l1", "Thema", [three, three])] }); await openLesson(app);
  app.$('[data-act="focus"]').click(); await tick(30);
  assert.ok(app.doc.documentElement.classList.contains("focus-mode"));
  const x = app.$('.where-mini [data-act="where-close"]'); x.focus(); x.click();
  assert.equal(app.doc.activeElement, app.$(".step-title"));
  assert.ok(app.$(".where-mini").hidden);
});

test("C4: sind beide rechten Ecken belegt, steht die Karte unter der Tafel statt zu verschwinden", () => {
  const off = css.match(/\.where-mini\[data-spot="off"\][^{]*\{[^}]*\}/g) ?? [];
  assert.ok(off.length, "Regel für data-spot=off");
  assert.ok(!off.some((r) => /display:\s*none/.test(r)), "nicht ausgeblendet");
  assert.ok(off.some((r) => /position:\s*sticky/.test(r)), "unter der Tafel wie auf schmalen Fenstern");
});

test("C8: ein Hauptthema nur aus Bildern, dessen Unterlektion Tafeln hat, ist wählbar", () => {
  const base = sampleLesson();
  const root = { ...base, id: "r", title: "Bilder-Thema", steps: base.steps.map((s) => ({ ...s, image: { assetId: "abc" }, scene: { elements: [] } })) };
  const kid = lessonOf("k", "Kind", [three]), edges = [{ from: "r", to: "k" }];
  assert.deepEqual(posterTopics([root, kid], edges).map((l) => l.id), ["r"]);
  const only = { ...root, id: "x" };
  assert.deepEqual(posterTopics([only], []), [], "ganz ohne Tafel weiterhin nicht");
});

test("C9: ein sehr langer Titel wird gekürzt (Bildschirm und Datei), der ganze steht als <title>", async () => {
  const long = `${"T".repeat(10)}${" sehr langer Titel einer Lektion".repeat(6)}`;
  const app = await boot({ lessons: [lessonOf("a", long, [three])] });
  app.$('[data-act="poster"]').click();
  const t = app.$("#poster .poster-title");
  assert.ok(t.textContent.length <= 64, `Titel ${t.textContent.length} Zeichen`);
  assert.match(t.textContent, /… · 1 Lektion$/);
  assert.ok(app.$("#poster svg > title").textContent.includes(long.trim()), "voller Titel für Vorleseprogramme und Tooltip");
  app.$('[data-act="poster-save"]').click(); await waitFor(() => app.files.length);
  assert.ok(/<text[^>]*poster-title[^>]*>[^<]{1,64}<\/text>/.test(app.files[0].data));
});

test("C10: ein Begriff mit Lektion in einem anderen Thema gilt nicht als fehlend; ein langer Begriff wird ungekürzt angelegt", async () => {
  const term = "Ein ausgesprochen langer Fachbegriff mit vielen Wörtern darin";
  const a = lessonOf("l1", "Thema", [three], { terms: [{ term: "Scaling Plan", explanation: "x" }, { term, explanation: "x" }] });
  const b = lessonOf("l9", "Scaling Plan", [three]);
  assert.deepEqual(buildPoster([a], { known: [a, b] }).missing.map((n) => n.key), [term.toLowerCase()]);
  const app = await boot({ lessons: [a, b] });
  app.$('[data-act="poster"]').click(); const sel = app.$('[data-act="poster-topic"]'); sel.value = "l1"; sel.dispatchEvent(new app.win.Event("change"));
  assert.ok(!app.$('#poster [data-key="scaling plan"]'));
  app.$("#poster .poster-box.missing").dispatchEvent(new app.win.MouseEvent("click", { bubbles: true })); await tick(30);
  assert.equal(app.$("#new-topic").value, term);
});

test("C11: das offene Poster zeichnet neu, wenn sich Lektionen ändern; der Fokus bleibt im Poster", async () => {
  const a = lessonOf("a", "Thema", [[box("a", 0, 0, "Alpha"), box("b", 1, 0, "Beta")]]), b = lessonOf("b", "Kind", [[box("c", 2, 0, "Gamma"), box("d", 3, 0, "Delta")]]);
  const app = await boot({ lessons: [a, b], edges: [{ from: "a", to: "b" }] });
  app.$('[data-act="poster"]').click();
  assert.ok(app.$('#poster [data-key="gamma"]'));
  app.$('#poster [data-key="alpha"]').focus();
  app.db.data.delete("lessons/b"); app.db.collection("lessons").doc("zz").set({ ...a, id: "zz", title: "Auslöser" });
  await waitFor(() => !app.$('#poster [data-key="gamma"]'));
  assert.match(app.$("#poster .poster-title").textContent, /1 Lektion$/);
  assert.equal(app.doc.activeElement, app.$('#poster [data-key="alpha"]'));
});

test("E4: Beschriftungen, die breiter als ihr Kasten sind, werden auf die Kastenbreite gestaucht", () => {
  const win = makeDom("<!DOCTYPE html><body></body>");
  const svg = renderPoster(win.document, buildPoster([lessonOf("a", "T", [[box("a", 0, 0, "Cloud Cache"), box("b", 1, 0, "Kurz"), box("c", 2, 0, "Profil-Container")]], { terms: [] })]), { max: 10 });
  const texts = [...svg.querySelectorAll(".poster-box text")];
  assert.deepEqual(texts.map((t) => t.textContent), ["Cloud Cac…", "Kurz", "Profil-Co…"], "höchstens 10 Zeichen");
  texts.forEach((t, i) => { t.getComputedTextLength = () => [184, 60, 170][i]; });
  fitLabels(svg);
  assert.deepEqual(texts.map((t) => t.getAttribute("textLength")), ["128", null, "128"]);
  assert.equal(texts[0].getAttribute("lengthAdjust"), "spacingAndGlyphs");
  assert.equal(svg.querySelector('[data-key="cloud cache"]').getAttribute("aria-label"), "Cloud Cache", "voller Name bleibt");
});

test("Optimierung: die Kästen einer unveränderten Lektion werden für das Poster nur einmal berechnet", () => {
  const a = lessonOf("a", "Thema", [three, three]);
  let reads = 0;
  const spy = { ...a, steps: a.steps.map((s) => new Proxy(s, { get: (o, k) => { if (k === "scene") reads++; return o[k]; } })) };
  buildPoster([spy]); const first = reads; buildPoster([spy]);
  assert.ok(first > 0); assert.equal(reads, first, "zweiter Aufbau liest die Szenen nicht mehr");
  assert.equal(topicMembers([spy], [], "a").members.length, 1);
});

// «Wo bin ich?» als Liste: Weg, Schritt, Kästen dieser Tafel, Nachbarn, Link zum Poster (Entscheid Guy, 6.12.2026, Variante A).
import test from "node:test";
import assert from "node:assert/strict";
import { boot, tick, waitFor, openLesson, box, lessonOf } from "./p6-c-helpers.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
const EN_RX = (t) => lookup(EN, EN_PATTERNS, t);

const arrow = (id, from, to) => ({ type: "arrow", id, from, to });
const LONG = "Microsoft Defender for Endpoint";
const l1 = lessonOf("l1", "Microsoft 365", [
  [box("a", 0, 1, "Alpha"), box("b", 1, 1, LONG), box("c", 2, 1, "Gamma"), arrow("x", "a", "c")],
  [box("c", 0, 1, "Gamma"), box("d", 1, 1, "Delta"), arrow("y", "c", "d")],
]);
const l2 = lessonOf("l2", "Defender", [[box("a", 0, 1, "Alpha"), box("e", 1, 1, "Epsilon"), arrow("z", "a", "e")]]);
const start = async (id = "l1", settings = {}) => { const app = await boot({ lessons: [l1, l2], edges: [{ from: "l1", to: "l2" }], settings }); await openLesson(app, id); return app; };
const texts = (app, q) => app.$$(q).map((n) => n.textContent);

test("Wo bin ich?: Weg, Stelle, Kästen dieser Tafel mit vollem Namen, keine Rasterkarte mehr", async () => {
  const app = await start();
  const mini = app.$(".where-mini");
  assert.ok(mini && !mini.hidden);
  assert.ok(!mini.querySelector("svg"), "keine kleine Karte mit abgeschnittenen Kästen");
  assert.equal(app.$(".where-path").textContent, "Microsoft 365");
  assert.equal(app.$(".where-pos").textContent, "Lektion 1 von 2 im Thema · Schritt 1 von 2");
  assert.deepEqual(texts(app, ".where-on li"), ["Alpha", LONG, "Gamma"]);
});

test("Wo bin ich?: Nachbarn verlinkt; im selben Thema springt es zum Schritt, sonst öffnet es die Lektion", async () => {
  const app = await start();
  const near = app.$$(".where-near button");
  assert.deepEqual(near.map((b) => b.querySelector(".where-name").textContent), ["Delta", "Epsilon"]);
  assert.deepEqual(near.map((b) => b.querySelector(".where-hint").textContent), ["Schritt 2", "Lektion «Defender»"]);
  near[0].click();
  await waitFor(() => app.$("h3.step-title")?.textContent === "S1");
  assert.deepEqual(texts(app, ".where-on li"), ["Gamma", "Delta"], "die Karte folgt dem Schritt");
  assert.equal(app.$(".where-pos").textContent, "Lektion 1 von 2 im Thema · Schritt 2 von 2");
  app.$$(".where-near button").find((b) => /Alpha/.test(b.textContent)).click(); // Alpha steht hier nicht, in Schritt 1 schon
  await waitFor(() => app.$("h3.step-title")?.textContent === "S0");
  app.$$(".where-near button").find((b) => /Epsilon/.test(b.textContent)).click();
  await waitFor(() => app.$(".where-path")?.textContent === "Microsoft 365 › Defender");
  assert.equal(app.$(".where-pos").textContent, "Lektion 2 von 2 im Thema · Schritt 1 von 1");
});

test("Wo bin ich?: «Ganzes Thema als Poster» öffnet auf der Wandtafel das Poster dieses Themas", async () => {
  const app = await start("l2");
  app.$('.where-mini [data-act="where-poster"]').click();
  await waitFor(() => app.win.location.hash === "#karte" && app.$("#poster") && !app.$("#poster").hidden);
  assert.equal(app.$('[data-act="poster-topic"]').value, "l1");
  await waitFor(() => app.doc.activeElement === app.$('[data-act="poster-topic"]'));
});

test("Wo bin ich?: Fokus bleibt beim Wechsel des Schritts auf dem gewählten Eintrag; Escape klappt zu", async () => {
  const app = await start();
  const b = app.$$(".where-near button")[0]; b.focus(); b.click();
  await waitFor(() => app.$("h3.step-title")?.textContent === "S1");
  assert.ok(app.$(".where-mini").contains(app.doc.activeElement), "der Fokus geht nicht verloren");
  app.doc.activeElement.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  assert.ok(app.$(".where-mini").hidden);
  assert.equal(app.doc.activeElement, app.$('.lesson-info [data-act="where"]'));
});

test("Wo bin ich?: englische Oberfläche", async () => {
  for (const t of ["Auf dieser Tafel", "Hängt damit zusammen", "Ganzes Thema als Poster"]) assert.ok(EN_RX(t), t);
  assert.equal(EN_RX("Lektion 1 von 2 im Thema · Schritt 3a von 8"), "Lesson 1 of 2 in the topic · step 3a of 8");
  assert.equal(EN_RX("Lektion «Defender»"), "Lesson “Defender”");
  assert.equal(EN_RX("Lektion löschen: X"), "Delete lesson: X", "das Muster fängt keine anderen Texte");
  const app = await start("l1", { uiLanguage: "en" });
  await waitFor(() => app.$(".where-pos")?.textContent === "Lesson 1 of 2 in the topic · step 1 of 2");
  await tick();
});

// ---------- Befunde der unabhängigen Prüfung ----------
test("Prüfung: Nachbarn auch in grossen Themen, deren seltene Kästen nicht aufs Poster passen", async () => {
  const many = Array.from({ length: 30 }, (_, k) => box(`m${k}`, k % 6, Math.floor(k / 6) % 4, `Begriff ${k}`));
  const big = lessonOf("l1", "Gross", [[...many.slice(0, 10)], [...many.slice(10, 20)], [...many.slice(20, 30)], [...many.slice(0, 26)],
    [box("q", 0, 0, "Quelle"), box("z", 1, 0, "Ziel selten"), arrow("qz", "q", "z")], [box("q", 0, 0, "Quelle"), box("o", 1, 0, "Other")]]);
  const { buildPoster } = await import("../src/poster.js"), { neighbours } = await import("../src/poster-view.js");
  const p = buildPoster([big]);
  assert.ok(!p.nodes.some((n) => n.key === "ziel selten"), "nicht auf dem Poster");
  assert.deepEqual(neighbours(p, new Set(["quelle"])).map((n) => n.label), ["Ziel selten"]);
});

test("Prüfung: ein Nachbar lädt die eigene Lektion nie neu; nur auf einer Abzweigung → dorthin springen", async () => {
  const { targetOf } = await import("../src/poster-view.js");
  const base = lessonOf("l1", "T", [[box("a", 0, 0, "Alpha")], [box("b", 0, 0, "Beta")]]);
  const withBranch = { ...base, steps: [base.steps[0], { ...base.steps[1], branch: { id: "x", question: "?" } }] };
  assert.deepEqual(targetOf({ key: "beta", lessons: ["l1"], lesson: "l1", step: 1 }, "l1", withBranch), { step: 1 });
  assert.equal(targetOf({ key: "gamma", lessons: ["l1"], lesson: "l1", step: 3 }, "l1", base), null, "nirgends: nichts tun statt neu laden");
  assert.deepEqual(targetOf({ key: "gamma", lessons: ["l1", "l2"], lesson: "l1", step: 3 }, "l1", base), { lesson: "l2", step: undefined });
  assert.deepEqual(targetOf({ key: "gamma", lessons: ["l2"], lesson: "l2", step: 4 }, "l1", base), { lesson: "l2", step: 4 });
});

test("Prüfung: ist die Nachbar-Lektion inzwischen weg, bleibt die offene Lektion und eine Meldung erscheint", async () => {
  const app = await start();
  app.db.data.delete("lessons/l2");
  const b = app.$$(".where-near button").find((x) => /Epsilon/.test(x.textContent)); b.focus(); b.click();
  await tick(30);
  assert.equal(app.$(".where-msg").textContent, "Diese Lektion gibt es nicht mehr.");
  assert.equal(app.$(".where-path").textContent, "Microsoft 365");
  assert.equal(app.doc.activeElement, b);
});

test("Prüfung: die Liste weicht im Browser Kästen aus (oben, unten, sonst unter der Tafel); ohne Messung bleibt sie", async () => {
  const { placeMini } = await import("../src/poster-view.js");
  const rect = (l, t, w, hh) => ({ left: l, top: t, right: l + w, bottom: t + hh, width: w, height: hh });
  const mk = (at) => { const spots = []; return { setAttribute: (k, v) => spots.push(v), ownerDocument: { defaultView: { getComputedStyle: () => ({ position: "absolute" }) } }, getBoundingClientRect: () => at(spots.at(-1)) }; };
  const card = (s) => (s === "top" ? rect(700, 0, 270, 300) : rect(700, 200, 270, 300));
  const at = (t) => [{ getBoundingClientRect: () => rect(720, t, 100, 50) }];
  assert.equal(placeMini(mk(card), at(250), "top"), "off", "oben und unten verdeckt: unter die Tafel");
  assert.equal(placeMini(mk(card), at(10), "top"), "low", "oben verdeckt: nach unten");
  assert.equal(placeMini(mk(card), at(10), "low"), "low");
  assert.equal(placeMini(mk(card), [{ getBoundingClientRect: () => rect(10, 10, 100, 50) }], "top"), "top");
  assert.equal(placeMini(mk(card), at(250), "off"), "off");
  assert.equal(placeMini(mk(() => rect(0, 0, 0, 0)), [], "top"), "top", "Test-DOM ohne Layout");
});

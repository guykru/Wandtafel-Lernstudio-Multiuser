// «Ausprobieren» nach Variante A (30.11.2026): Vorher/Nachher nebeneinander, Wirkung mit Pfeilen, Merksatz, «Echt ansehen».
import test from "node:test";
import assert from "node:assert/strict";
import { renderDemo, renderWatch } from "../src/demo.js";
import { validateLesson } from "../src/schema.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";

const one = () => ({ type: "toggle", prompt: "Was passiert, wenn das Drittprodukt die Exclusions erhält?", switches: [{ id: "s", label: "Exclusions im Drittprodukt", on: false }],
  outcomes: [{ when: { s: true }, text: "Der Sensor wird nicht mehr gescannt.", highlight: [], effects: [{ text: "CPU", dir: "down" }, { text: "Konflikte", dir: "down" }] }],
  fallback: "Das Drittprodukt prüft jeden Zugriff des Sensors.", baseEffects: [{ text: "CPU beider Produkte", dir: "up" }], takeaway: "Zwei Sicherheitsprodukte müssen sich gegenseitig ausschliessen." });

test("ein Schalter: beide Zustände nebeneinander, der aktive ist hervorgehoben", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderDemo(el, one());
  const cols = [...el.querySelectorAll(".demo-compare .demo-state")];
  assert.equal(cols.length, 2);
  assert.match(cols[0].textContent, /Aus.*prüft jeden Zugriff/s); assert.match(cols[1].textContent, /Ein.*nicht mehr gescannt/s);
  assert.ok(cols[0].classList.contains("on") && !cols[1].classList.contains("on"));
  const box = el.querySelector("input[type=checkbox]"); box.checked = true; box.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.ok(cols[1].classList.contains("on") && !cols[0].classList.contains("on"));
  assert.deepEqual([...cols[1].querySelectorAll(".effects li")].map((l) => [l.className, l.textContent]), [["down", "↓ CPU"], ["down", "↓ Konflikte"]]);
  assert.equal(cols[0].querySelector(".effects li").textContent, "↑ CPU beider Produkte");
});
test("Merksatz steht unter der Demo", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderDemo(el, one());
  assert.match(el.querySelector(".demo-take").textContent, /Merke:\s*Zwei Sicherheitsprodukte/);
});
test("Schema: takeaway, effects und baseEffects bleiben; Unbrauchbares fällt weg", () => {
  const raw = sampleLesson();
  raw.steps[0].demo = { ...one(), takeaway: "x".repeat(400), outcomes: [{ when: { s: true }, text: "T", effects: [{ text: "A", dir: "up" }, { text: "B", dir: "seitwärts" }, { text: "", dir: "up" }, { text: "C", dir: "down" }, { text: "D", dir: "down" }, { text: "E", dir: "up" }] }] };
  const d = validateLesson(raw).lesson.steps[0].demo;
  assert.equal(d.takeaway.length, 200);
  assert.deepEqual(d.outcomes[0].effects, [{ text: "A", dir: "up" }, { text: "C", dir: "down" }, { text: "D", dir: "down" }]);
  assert.deepEqual(d.baseEffects, [{ text: "CPU beider Produkte", dir: "up" }]);
});
test("Schema: «watch» (geprüfte Videos und Demos) nur bei recherchierten Lektionen, nur https, höchstens 3", () => {
  const w = [{ title: "Video", url: "https://www.youtube.com/watch?v=abc", kind: "video", note: "Offizieller Kanal" }, { title: "X", url: "http://x.ch", kind: "doc" },
    { title: "Lab", url: "https://learn.microsoft.com/lab", kind: "lab" }, { title: "Y", url: "https://y.ch", kind: "quatsch" }, { title: "Z", url: "https://z.ch", kind: "doc" }, { title: "Q", url: "https://q.ch", kind: "doc" }];
  const r = validateLesson({ ...sampleLesson(), status: "researched", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }], watch: w }).lesson.watch;
  assert.deepEqual(r.map((x) => x.title), ["Video", "Lab", "Y"]);
  assert.equal(r[2].kind, "doc");
  assert.deepEqual(validateLesson({ ...sampleLesson(), status: "quick", watch: w }).lesson.watch, [], "Schnellversion: nichts Ungeprüftes");
});
test("«Echt ansehen»: geprüfte Links aus der Recherche, sonst eine YouTube-Suche; neue Fenster", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderWatch(el, { watch: [{ title: "Defender Exclusions erklärt", url: "https://www.youtube.com/watch?v=abc", kind: "video", note: "Microsoft Security, 2026" }], query: "Defender for Endpoint Exclusions" });
  const links = [...el.querySelectorAll("a")];
  assert.equal(links[0].getAttribute("href"), "https://www.youtube.com/watch?v=abc");
  assert.match(links[0].textContent, /Defender Exclusions erklärt/);
  assert.match(el.textContent, /aus der Recherche/);
  assert.equal(links.at(-1).getAttribute("href"), "https://www.youtube.com/results?search_query=Defender%20for%20Endpoint%20Exclusions");
  for (const a of links) { assert.equal(a.getAttribute("target"), "_blank"); assert.match(a.getAttribute("rel"), /noopener/); }
});
test("Lektion: unter der Demo steht «Echt ansehen» mit der Suche zu Lektion und Schritt", async () => {
  const { startApp } = await import("../src/app.js");
  const { fakeDb, fakeSample, noWait } = await import("./fakes.js");
  const raw = { ...sampleLesson(), id: "l1", status: "researched", sources: [{ title: "Doku", url: "https://learn.microsoft.com/a" }], watch: [{ title: "Exclusions erklärt", url: "https://www.youtube.com/watch?v=abc", kind: "video" }] };
  raw.steps[0].demo = one();
  const db = fakeDb(); db.data.set("lessons/l1", raw); db.data.set("settings/main", { autoPlay: false, voice: "off", listenThrough: false });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample: fakeSample([]) })[n] ?? null }, document: win.document, now: () => new Date("2026-11-30T09:00:00Z"), wait: noWait, shrink: async (f) => f, undoMs: 25 });
  await waitFor(() => win.document.querySelector('svg.map [data-id="l1"]')); // unter Last dauert der Aufbau länger (Prüfung 11)
  win.document.querySelector('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => win.document.querySelector(".demo .demo-real"));
  const real = win.document.querySelector(".demo .demo-real");
  assert.ok(real, "«Echt ansehen» ist da");
  const links = [...real.querySelectorAll("a")];
  assert.equal(links[0].getAttribute("href"), "https://www.youtube.com/watch?v=abc");
  assert.match(decodeURIComponent(links.at(-1).getAttribute("href")), new RegExp(raw.steps[0].title));
});
test("Nachprüfung: Zurücksetzen hebt wieder die Ausgangslage hervor; Vorleser hören die Folge; Startkarte heisst «Ausgangslage»", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderDemo(el, one());
  const cols = [...el.querySelectorAll(".demo-compare .demo-state")];
  const box = el.querySelector("input[type=checkbox]"); box.checked = true; box.dispatchEvent(new w.Event("change", { bubbles: true }));
  const live = el.querySelector(".demo-compare [aria-live]");
  assert.equal(live.textContent, "Der Sensor wird nicht mehr gescannt.");
  assert.equal(cols[1].getAttribute("aria-current"), "true");
  [...el.querySelectorAll("button")].find((b) => b.textContent === "Zurücksetzen").click();
  assert.ok(cols[0].classList.contains("on") && !cols[1].classList.contains("on"));
  assert.equal(cols[0].getAttribute("aria-current"), "true");
  assert.match(cols[0].querySelector(".state-start").textContent, /Ausgangslage/);
});
test("Task-Text ist neu erzeugt: er kennt «watch» und den Merksatz", async () => {
  const { readFileSync } = await import("node:fs");
  const t = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(t, /"watch"/); assert.match(t, /"takeaway"/);
});

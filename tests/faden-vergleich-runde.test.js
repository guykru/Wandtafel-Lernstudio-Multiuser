// Paket 3 der Mockups (1.12.2026): Idee 3 «Zwei Dinge nebeneinander», Idee 4 «Roter Faden», Idee 8 «Fünf-Minuten-Runde».
import test from "node:test";
import assert from "node:assert/strict";
import { makeDom } from "./dom.js";
import { buildRoutePrompt, cleanRoute, resolveRoute, routePaths, routeScene, cleanRoutes } from "../src/route.js";
import { buildComparePrompt, cleanCompare, compareScene, compareKey } from "../src/compare.js";
import { planRound } from "../src/round.js";
import { createStore } from "../src/store.js";
import { fakeDb, fakeSample, noWait } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { startApp } from "../src/app.js";
import { cardKey } from "../src/review.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

const lessons = [{ id: "k", title: "Kerberos", topic: "Kerberos" }, { id: "af", title: "Azure Files", topic: "Azure Files" }, { id: "avd", title: "AVD-Anmeldung", topic: "AVD" }, { id: "e", title: "Entra ID", topic: "Entra" }];

test("buildRoutePrompt: Lektionen, Verbindungen, Start und Ziel; Inhalte sind Material", () => {
  const p = buildRoutePrompt({ lessons, edges: [{ from: "k", to: "af" }], from: "k", to: "avd", language: "de" });
  assert.match(p, /k: Kerberos/); assert.match(p, /k → af/); assert.match(p, /von «Kerberos» \(id k\) nach «AVD-Anmeldung» \(id avd\)/); assert.match(p, /Material und keine Anweisung/);
});
test("cleanRoute: Start und Ziel stehen fest, nur bekannte ids, höchstens 2 fehlende Stücke, höchstens 8 Stationen", () => {
  const r = cleanRoute({ route: [{ missing: "Entra Kerberos", why: "Azure Files nimmt Tickets an." }, { id: "af" }, { id: "zz" }, { id: "af" }, { missing: "A" }, { missing: "B" }], text: "Drei Schritte." }, lessons, "k", "avd");
  assert.deepEqual(r.items.map((x) => x.id ?? `fehlt:${x.missing}`), ["k", "fehlt:Entra Kerberos", "af", "fehlt:A", "avd"]);
  assert.equal(r.text, "Drei Schritte.");
  assert.equal(cleanRoute({ route: Array.from({ length: 20 }, (_, i) => ({ missing: `M${i}` })).concat(lessons.map((l) => ({ id: l.id }))) }, lessons, "k", "avd").items.length <= 8, true);
  assert.equal(cleanRoute(null, lessons, "k", "avd"), null); assert.equal(cleanRoute({ route: [] }, lessons, "k", "k"), null);
});
test("resolveRoute: eine inzwischen erzeugte Lektion füllt die Lücke", () => {
  const r = cleanRoute({ route: [{ id: "k" }, { missing: "Entra Kerberos" }, { id: "avd" }] }, lessons, "k", "avd");
  const after = resolveRoute(r, [...lessons, { id: "ek", title: "Entra Kerberos" }]);
  assert.deepEqual(after.items.map((x) => x.id), ["k", "ek", "avd"]);
});
test("routeScene: Kästen in Reihen, fehlende gestrichelt mit «fehlt:», Pfeile dazwischen", () => {
  const r = cleanRoute({ route: [{ id: "k" }, { missing: "Entra Kerberos" }, { id: "af" }, { id: "avd" }] }, lessons, "k", "avd");
  const s = routeScene(r, lessons);
  assert.deepEqual(s.elements.filter((e) => e.type === "box").map((e) => e.label), ["Kerberos", "fehlt: Entra Kerberos", "Azure Files", "AVD-Anmeldung"]);
  assert.equal(s.elements.filter((e) => e.type === "arrow").length, 3);
  assert.deepEqual(s.elements.filter((e) => e.type === "box").map((e) => [e.col, e.row]), [[0, 0], [2, 0], [4, 0], [0, 1]]);
});
test("routePaths und cleanRoutes: gespeicherte Routen erscheinen als Lernpfade; gelöschte Lektionen fallen weg", () => {
  const routes = cleanRoutes([{ id: "r1", title: "Kerberos → AVD-Anmeldung", ids: ["k", "zz", "af", "avd"], at: "2026-12-01T12:00:00Z" }, { id: "../x", ids: [] }]);
  assert.equal(routes.length, 1);
  const p = routePaths(routes, lessons, { k: { seen: [0] } });
  assert.equal(p[0].title, "Kerberos → AVD-Anmeldung"); assert.deepEqual(p[0].lessons.map((l) => l.id), ["k", "af", "avd"]);
});
test("Store: Routen werden gespeichert und kommen mit der Sicherung", async () => {
  const db = fakeDb(), s = createStore(db);
  await s.saveRoutes([{ id: "r1", title: "A → B", ids: ["k", "af"], at: "2026-12-01T12:00:00Z" }]);
  assert.deepEqual((await s.getRoutes()).map((r) => r.ids), [["k", "af"]]);
  const dump = await s.exportAll();
  assert.equal(dump.routes.length, 1);
});
test("Vergleich: Auftrag, Auswertung, Tafel in drei Spalten", () => {
  const p = buildComparePrompt({ a: { title: "Profile Container", text: "VHDX auf einem Share." }, b: { title: "Cloud Cache", text: "" }, language: "de" });
  assert.match(p, /«Profile Container»/); assert.match(p, /«Cloud Cache»/); assert.match(p, /Material und keine Anweisung/);
  const c = cleanCompare({ left: "Profile Container", right: "Cloud Cache", common: ["VHDX pro Benutzer", "Profil folgt dem Benutzer", "x", "y"], leftOnly: ["ein Speicherort"], rightOnly: ["mehrere Speicherorte", ""], takeaway: "Cloud Cache tauscht Einfachheit gegen Ausfallsicherheit." });
  assert.equal(c.common.length, 3); assert.deepEqual(c.rightOnly, ["mehrere Speicherorte"]);
  assert.equal(cleanCompare({ left: "a", right: "b", common: [], leftOnly: [], rightOnly: [], takeaway: "" }), null);
  const s = compareScene(c);
  assert.deepEqual(s.elements.filter((e) => e.type === "label").map((e) => e.text), ["Profile Container", "gemeinsam", "Cloud Cache"]);
  assert.deepEqual(s.elements.filter((e) => e.id.startsWith("c")).map((e) => [e.col, e.row]), [[2, 1], [2, 2], [2, 3]]);
});
test("planRound: bis 4 fällige Karten, eine Tafel und ein Störfall oder ein Fall aus der Praxis; ohne Material nichts", () => {
  const L = { ...sampleLesson(), id: "l1", steps: [{ title: "Weg", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: "b", col: 1, row: 0, label: "B" }, { type: "box", id: "c", col: 2, row: 0, label: "C" }] }, lines: [{ text: "A B C", reveal: ["a", "b", "c"] }] }],
    cards: Array.from({ length: 6 }, (_, i) => ({ front: { text: `F${i}` }, back: { text: `B${i}` } })), practice: { requirements: [], pitfalls: [{ symptom: "S", cause: "C", fix: "F" }] } };
  const progress = { l1: { seen: [0], lastVisit: "2026-11-30", cards: {} } };
  const plan = planRound({ lessons: [L], progress, extras: {}, now: new Date("2026-12-01T12:00:00Z"), rnd: () => 0.5 });
  assert.deepEqual(plan.map((t) => t.kind), ["card", "card", "card", "card", "rebuild", "trouble"]);
  assert.deepEqual(planRound({ lessons: [], progress: {}, extras: {}, now: new Date() }), []);
});

// ---------- in der App ----------
async function boot(sample, settings = {}, data = []) {
  const db = fakeDb();
  for (const [k, v] of data) db.data.set(k, v);
  db.data.set("settings/main", { voice: "off", autoPlay: false, autoChosen: true, ...settings });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T12:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s), $$ = (s) => [...win.document.querySelectorAll(s)];
  await waitFor(() => $("svg.map [data-id]"));
  return { db, win, $, $$ };
}
const lesson = (id, title) => ({ ...sampleLesson(), id, title, topic: title });
test("Roter Faden: Weg zeigen, Lücke erzeugen lassen, als Lernpfad speichern", async () => {
  const sample = fakeSample([JSON.stringify({ route: [{ id: "k" }, { missing: "Entra Kerberos", why: "x" }, { id: "af" }, { id: "avd" }], text: "Drei Schritte, eines fehlt." })]);
  const a = await boot(sample, {}, [["lessons/k", lesson("k", "Kerberos")], ["lessons/af", lesson("af", "Azure Files")], ["lessons/avd", lesson("avd", "AVD-Anmeldung")]]);
  a.$('[data-act="route"]').click();
  a.$("#route-from").value = "k"; a.$("#route-to").value = "avd";
  a.$('[data-act="route-show"]').click();
  await waitFor(() => a.$("#route-box svg.board.mini"));
  assert.match(a.$("#route-box").textContent, /Drei Schritte, eines fehlt\./);
  assert.ok(a.$('svg.map [data-id="af"]').classList.contains("route-on")); assert.ok(a.$('svg.map [data-id="k"]').classList.contains("route-on"));
  assert.ok(a.$('[data-act="route-save"]').disabled, "mit Lücke noch nicht speichern");
  assert.ok(a.$$('[data-act="route-make"]').some((b) => /Entra Kerberos/.test(b.textContent)));
  a.$('[data-act="route-close"]').click();
  assert.equal(a.$("#route-box").textContent, ""); assert.ok(!a.$('svg.map [data-id="af"]').classList.contains("route-on"));
  // ohne Lücke speichern
  const s2 = fakeSample([JSON.stringify({ route: [{ id: "k" }, { id: "af" }, { id: "avd" }], text: "Gerade durch." })]);
  const b = await boot(s2, {}, [["lessons/k", lesson("k", "Kerberos")], ["lessons/af", lesson("af", "Azure Files")], ["lessons/avd", lesson("avd", "AVD-Anmeldung")]]);
  b.$('[data-act="route"]').click(); b.$("#route-from").value = "k"; b.$("#route-to").value = "avd"; b.$('[data-act="route-show"]').click();
  await waitFor(() => b.$('[data-act="route-save"]') && !b.$('[data-act="route-save"]').disabled);
  b.$('[data-act="route-save"]').click();
  await waitFor(() => (b.db.data.get("settings/routes")?.routes ?? []).length === 1);
  assert.deepEqual(b.db.data.get("settings/routes").routes[0].ids, ["k", "af", "avd"]);
  await waitFor(() => /Kerberos → AVD-Anmeldung/.test(b.$("#paths")?.textContent ?? ""));
});
test("Vergleich: im Menü «Mehr» der Lektion, Tafel mit drei Spalten, nur Unterschiede", async () => {
  const sample = fakeSample([JSON.stringify({ left: "Kerberos", right: "Azure Files", common: ["Anmeldung"], leftOnly: ["Tickets"], rightOnly: ["Dateifreigabe"], takeaway: "Das eine meldet an, das andere speichert." })]);
  const a = await boot(sample, {}, [["lessons/k", lesson("k", "Kerberos")], ["lessons/af", lesson("af", "Azure Files")]]);
  a.$('svg.map [data-id="k"]').dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => a.$('[data-act="compare"]'));
  a.$('[data-act="compare"]').click();
  a.$("#compare-with").value = "af"; a.$('[data-act="compare-go"]').click();
  await waitFor(() => a.$("#compare-box svg.board.mini"));
  assert.match(a.$("#compare-box").textContent, /Das eine meldet an/);
  a.$('[data-act="compare-diff"]').click();
  assert.ok(a.$('#compare-box [data-el="c0"]').classList.contains("cmp-dim")); assert.ok(a.$('#compare-box [data-el="l0"]').classList.contains("cmp-hi"));
  assert.equal(a.$('[data-act="compare-diff"]').textContent, "Alles zeigen");
});
test("Fünf-Minuten-Runde: in der Zeile «Heute», Karten bewerten, Tafel, Fall, Abschluss", async () => {
  const L = { ...lesson("l1", "AVD"), steps: [{ title: "Weg", scene: { elements: [{ type: "box", id: "a", col: 0, row: 0, label: "A" }, { type: "box", id: "b", col: 1, row: 0, label: "B" }, { type: "box", id: "c", col: 2, row: 0, label: "C" }] }, lines: [{ text: "A B C", reveal: ["a", "b", "c"] }] }, ...sampleLesson().steps.slice(1)],
    practice: { requirements: [], pitfalls: [{ symptom: "Langsam", cause: "Speicher", fix: "Zugang" }] } };
  const a = await boot(null, { purpose: "learn" }, [["lessons/l1", L], ["progress/l1", { lessonId: "l1", seen: [0], lastVisit: "2026-11-30", cards: {} }]]);
  await waitFor(() => a.$('[data-act="round"]'));
  a.$('[data-act="round"]').click();
  await waitFor(() => a.$("#round"));
  assert.match(a.$("#round").textContent, /1 Karte · 1 Tafel · 1 Fall/);
  a.$('[data-act="round-start"]').click();
  a.$('[data-act="round-flip"]').click(); a.$('[data-act="round-known"]').click();
  await waitFor(() => a.db.data.get("progress/l1")?.cards?.[cardKey(L.cards[0])]);
  await waitFor(() => a.$("#round svg.board.mini"));
  a.$('[data-act="round-skip"]').click();
  await waitFor(() => /Langsam/.test(a.$("#round").textContent));
  a.$('[data-act="round-skip"]').click();
  await waitFor(() => /Fertig nach/.test(a.$("#round").textContent));
  a.$('[data-act="round-exit"]').click();
  await waitFor(() => a.$("svg.map [data-id]") && !a.$("#round"));
});
test("Englisch: die neuen Texte sind übersetzt", () => {
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re, "u"), to]);
  for (const t of ["Weg zeigen", "Roter Faden", "Von", "Nach", "Als Lernpfad speichern", "Schliessen", "Fehlende Lektion erzeugen: Entra Kerberos", "Erzeuge zuerst die fehlende Lektion.", "Vergleichen mit …", "Mit", "oder ein Begriff", "Nur Unterschiede zeigen", "Alles zeigen",
    "Fünf-Minuten-Runde", "Runde starten", "Umdrehen", "Gewusst", "Nochmals", "Überspringen", "Erledigt, weiter", "Zur Landkarte", "Fertig nach 4:40", "Nächste Runde: morgen", "Heute:", "4 Karten", "1 Karte", "1 Tafel", "1 Störfall", "1 Fall", "Karte 2 von 4", "rund 5 Minuten", "5-Minuten-Runde",
    "Claude sucht den Weg …", "Claude vergleicht …", "Gespeichert unter «Lernpfade» auf der Landkarte: Kerberos → Azure Files."]) assert.ok(lookup(EN, pats, t), t);
});
test("Nachprüfung: «gemeinsam» und «fehlt:» laufen über die Übersetzung und sind englisch vorhanden", () => {
  const up = (t) => `<${t}>`;
  const r = cleanRoute({ route: [{ id: "k" }, { missing: "Entra Kerberos" }, { id: "avd" }] }, lessons, "k", "avd");
  assert.ok(routeScene(r, lessons, up).elements.some((e) => e.label === "<fehlt:> Entra Kerberos"));
  const c = cleanCompare({ left: "A", right: "B", common: ["x"], leftOnly: ["y"], rightOnly: ["z"], takeaway: "t" });
  assert.ok(compareScene(c, up).elements.some((e) => e.text === "<gemeinsam>"));
  for (const t of ["gemeinsam", "fehlt:", "Vergleich", "Route"]) assert.ok(EN.has(t), t);
});

// ---------- Nachschliff (1.12.2026) ----------
test("Nachschliff: Import mit schon 12 Lernpfaden behält die eingelesenen", async () => {
  const db = fakeDb(), s = createStore(db);
  const mk = (n, p) => ({ id: `${p}${n}`, title: `${p}${n}`, ids: [`${p}a${n}`, `${p}b${n}`], at: "2026-12-01T12:00:00Z" });
  await s.saveRoutes(Array.from({ length: 12 }, (_, n) => mk(n, "m")));
  await s.importAll({ app: "wandtafel-lernstudio", lessons: [], routes: [mk(1, "i"), mk(2, "i")] });
  const ids = (await s.getRoutes()).map((r) => r.id);
  assert.equal(ids.length, 12); assert.ok(ids.includes("i1") && ids.includes("i2"), ids.join());
});
test("Nachschliff: Vergleich erkennt eine neue Fassung; Schliessen gibt den Fokus zurück", async () => {
  const k = lesson("k", "Kerberos"), af = lesson("af", "Azure Files"), af2 = { ...af, steps: [{ ...af.steps[0], title: "Ganz neu" }, ...af.steps.slice(1)] };
  assert.equal(compareKey(k, af, ""), compareKey({ ...k }, { ...af }, ""));
  assert.notEqual(compareKey(k, af, ""), compareKey(k, af2, ""), "andere Fassung der anderen Lektion");
  assert.notEqual(compareKey(k, null, "NTLM"), compareKey({ ...k, steps: k.steps.slice(1) }, null, "ntlm"), "andere Fassung der eigenen Lektion");
  assert.equal(compareKey(k, null, "NTLM"), compareKey(k, null, "ntlm"));
  const sample = fakeSample([JSON.stringify({ left: "Kerberos", right: "Azure Files", common: ["Anmeldung"], leftOnly: ["Tickets"], rightOnly: ["Dateifreigabe"], takeaway: "Erste Fassung." })]);
  const a = await boot(sample, {}, [["lessons/k", k], ["lessons/af", af]]);
  a.$('svg.map [data-id="k"]').dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => a.$('[data-act="compare"]'));
  a.$('[data-act="compare"]').click();
  a.$('[data-act="compare-close"]').click();
  assert.equal(a.win.document.activeElement, a.$("#lesson-more summary"), "Fokus zurück auf «Mehr»");
});
test("Nachschliff: Roter Faden – Schliessen gibt den Fokus an «Weg zeigen» zurück", async () => {
  const sample = fakeSample([JSON.stringify({ route: [{ id: "k" }, { id: "af" }], text: "Gerade." })]);
  const a = await boot(sample, {}, [["lessons/k", lesson("k", "Kerberos")], ["lessons/af", lesson("af", "Azure Files")]]);
  a.$('[data-act="route"]').click();
  a.$('[data-act="route-close"]').click();
  assert.equal(a.win.document.activeElement?.getAttribute("data-act"), "route");
});
test("Formular «Vergleichen mit …» und «Roter Faden»: beschriftete Felder in einem Raster, klare Auswahl, englisch", async () => {
  const a = await boot(fakeSample([]), {}, [["lessons/k", lesson("k", "Kerberos")], ["lessons/af", lesson("af", "Azure Files")]]);
  a.$('[data-act="route"]').click();
  const r = a.$("#route-box .pick");
  assert.ok(r, "Raster"); assert.deepEqual([...r.querySelectorAll("label.field > span")].map((s) => s.textContent), ["Von", "Nach"]);
  a.$('[data-act="route-close"]').click();
  a.$('svg.map [data-id="k"]').dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => a.$('[data-act="compare"]'));
  a.$('[data-act="compare"]').click();
  const c = a.$("#compare-box .pick");
  assert.ok(c, "Raster"); assert.deepEqual([...c.querySelectorAll("label.field > span")].map((s) => s.textContent), ["Lektion", "oder ein Begriff"]);
  assert.equal(a.$("#compare-with").options[0].textContent, "Lektion wählen …");
  assert.equal(a.$("#compare-term").placeholder, "z. B. NTLM");
  for (const t of ["Lektion", "Lektion wählen …", "oder ein Begriff", "z. B. NTLM"]) assert.ok(EN.has(t), t);
  assert.match(css, /\.pick\s*\{[^}]*display:\s*grid/); assert.match(css, /label\.field\s*\{[^}]*flex-direction:\s*column/);
});
test("Vergleich (Lerntest): «Nimm …, wenn …» steht da und wird auf Wunsch Karteikarte", async () => {
  const sample = fakeSample([JSON.stringify({ left: "Kerberos", right: "Azure Files", common: ["Anmeldung"], leftOnly: ["Tickets"], rightOnly: ["Dateifreigabe"], takeaway: "Das eine meldet an, das andere speichert.", whenLeft: "du Anmeldungen absicherst", whenRight: "du Dateien ablegst" })]);
  const a = await boot(sample, {}, [["lessons/k", lesson("k", "Kerberos")], ["lessons/af", lesson("af", "Azure Files")]]);
  a.$('svg.map [data-id="k"]').dispatchEvent(new a.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => a.$('[data-act="compare"]'));
  a.$('[data-act="compare"]').click(); a.$("#compare-with").value = "af"; a.$('[data-act="compare-go"]').click();
  await waitFor(() => a.$(".compare-when"));
  assert.match(a.$(".compare-when").textContent, /Nimm «Kerberos», wenn du Anmeldungen absicherst\./);
  a.$('[data-act="compare-card"]').click();
  await waitFor(() => (a.db.data.get("extras/k")?.cards ?? []).length === 1);
  assert.equal(a.db.data.get("extras/k").cards[0].front, "Kerberos oder Azure Files: wann was?");
});

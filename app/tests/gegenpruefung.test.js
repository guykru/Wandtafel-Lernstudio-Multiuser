// Gegenprüfung als eigener geplanter Task (Entscheid Guy, 24.12.2026): Vormerken, Start nur mit bestätigter ID, Einstellung, Auftragstext.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCrossCheck, needsCheck, CROSS_KEY } from "../src/crosscheck-run.js";
import { crossBox } from "../src/crosscheck-settings.js";
import { claimsFor } from "../src/claims-view.js";
import { staleCheck, STALE_DAYS } from "../src/claims.js";
import { createStore } from "../src/store.js";
import { validateLesson } from "../src/schema.js";
import { EN } from "../src/i18n-en.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom } from "./dom.js";

const D = "2026-12-24";
const SRC = { title: "Amt", url: "https://www.bag.admin.ch/k", kind: "vendor", grade: "primary", authority: true, supports: [1] };
const lesson = (over = {}) => {
  const l = sampleLesson();
  return validateLesson({ ...l, id: "l1", status: "researched", sourceType: "research", asOf: D, trust: 2, sources: [SRC],
    steps: l.steps.map((s, i) => (i === 0 ? { ...s, claims: [{ text: "Das Amt nennt 400 mg.", cites: [{ url: SRC.url, quote: "Bis zu 400 mg am Tag.", firm: true }] }] } : s)), ...over }).lesson;
};
const memStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const confirmed = (id) => { const s = memStorage(); s.setItem(CROSS_KEY, id || "-"); return s; }; // Gerät, das die Gegenprüfung schon bestätigt hat (A-5)
const setup = async ({ lessons, task = "trig_crossAAAA11", storage = confirmed(task), fail } = {}) => {
  const db = fakeDb(), store = createStore(db), calls = [];
  await db.doc("settings/crosscheck").set({ task: task || "", on: true });
  for (const l of lessons ?? []) db.data.set(`lessons/${l.id}`, l); // der Eintrag wird aus dem gespeicherten Dokument gebildet (B2)
  const mcp = { callTool: async (...a) => { calls.push(a); if (fail) throw fail; return {}; } };
  let t = 0;
  const cross = createCrossCheck({ mcp, store, win: { localStorage: storage }, now: () => t, lessons: () => lessons });
  return { db, store, calls, cross, storage, tick: (ms) => { t += ms; } };
};

test("needsCheck: nur neue Regel, recherchiert, ohne crossCheck, mit ungeprüfter Aussage", () => {
  assert.equal(needsCheck(lesson()), true);
  assert.equal(needsCheck(lesson({ crossCheck: { at: D, checked: 1, confirmed: 1 } })), true, "massgebend sind die Aussagen ohne Urteil (B5)");
  assert.equal(needsCheck(lesson({ trust: undefined })), false, "alte Regel: keine Gegenprüfung");
  const done = lesson(); done.steps[0].claims[0].checked = D;
  assert.equal(needsCheck(done), false);
  done.steps[0].claims[0].cross = "unreachable"; assert.equal(needsCheck(done), true, "nicht erreichbar: neuer Versuch");
  assert.equal(needsCheck(null), false);
});

test("Vormerken in crosscheck/{lessonId} und den Task einmal starten; höchstens alle 10 Minuten", async () => {
  const { db, calls, cross, tick } = await setup({ lessons: [lesson(), { ...sampleLesson(), id: "alt" }] });
  assert.equal(await cross.update(false), "started");
  assert.deepEqual(calls, [["Claude Code Remote", "fire_trigger", { trigger_id: "trig_crossAAAA11" }]]);
  const doc = db.data.get("crosscheck/l1");
  assert.equal(doc.lessonId, "l1"); assert.equal(doc.status, "open"); assert.ok(doc.createdAt);
  assert.equal(db.data.has("crosscheck/alt"), false);
  assert.equal(await cross.update(false), "recent"); assert.equal(calls.length, 1);
  tick(600001); assert.equal(await cross.update(false), "started"); assert.equal(calls.length, 2);
});

test("ohne Lektion zur Prüfung, ohne ID oder ohne Connector: kein Start", async () => {
  assert.equal(await (await setup({ lessons: [] })).cross.update(false), "none");
  assert.equal(await (await setup({ lessons: [lesson()], task: "" })).cross.update(false), "no_task");
  const db = fakeDb(), store = createStore(db); await db.doc("settings/crosscheck").set({ task: "trig_crossAAAA11", on: true }); db.data.set("lessons/l1", lesson());
  assert.equal(await createCrossCheck({ mcp: null, store, win: { localStorage: confirmed("trig_crossAAAA11") }, now: () => 0, lessons: () => [lesson()] }).update(false), "no_mcp");
  assert.equal(await (await setup({ lessons: [lesson()], fail: { code: "server_not_connected" } })).cross.update(false), "failed");
});

test("Sicherheit: eine anderswo eingetragene ID startet erst nach Bestätigen auf diesem Gerät", async () => {
  const storage = memStorage(); storage.setItem(CROSS_KEY, "trig_meineIDxx1");
  const { calls, cross } = await setup({ lessons: [lesson()], storage, task: "trig_fremdeIDx99" });
  assert.equal(await cross.update(false), "task_changed"); assert.equal(calls.length, 0);
  cross.confirm("trig_fremdeIDx99");
  assert.equal(await cross.update(false), "started");
  const fresh = memStorage(), s2 = await setup({ lessons: [lesson()], storage: fresh });
  assert.equal(await s2.cross.update(false), "unconfirmed", "erste Nutzung: nicht still übernommen (dreizehnte Prüfung, A-5)");
  assert.equal(fresh.getItem(CROSS_KEY), null); assert.equal(s2.calls.length, 0);
  const cleared = memStorage(); cleared.setItem(CROSS_KEY, "-");
  assert.equal(await (await setup({ lessons: [lesson()], storage: cleared })).cross.update(false), "task_changed", "nach dem Leeren nie still");
});

test("Store: Task-ID nur in gültiger Form, nicht in den Einstellungen der Sicherung; Vormerken nur einmal und nur mit gültiger Kennung", async () => {
  const db = fakeDb(), store = createStore(db);
  await db.doc("settings/crosscheck").set({ task: "trig_x; rm -rf /" });
  assert.equal(await store.getCrossTask(), "");
  await store.saveCrossTask("trig_gutGut123");
  assert.equal(await store.getCrossTask(), "trig_gutGut123");
  await store.saveCrossTask("javascript:alert(1)"); assert.equal(await store.getCrossTask(), "");
  assert.equal(await store.markCrossCheck("l1"), null, "ohne Lektion kein Eintrag");
  db.data.set("lessons/l1", lesson()); db.data.set("lessons/__proto__x", { ...lesson(), id: "__proto__x" });
  assert.equal(await store.markCrossCheck("l1"), true);
  assert.equal(await store.markCrossCheck("l1"), false);
  assert.equal(await store.markCrossCheck("../settings/main"), null);
  assert.equal(await store.markCrossCheck("__proto__x"), true, "Kennung wie bei Lektionen");
  assert.equal(await store.markCrossCheck("__proto__"), null, "nie ein Name aus dem Objekt-Bauplan (B9)");
  assert.equal("crossTask" in (await store.getSettings()), false, "nicht in settings/main");
});

const mk = () => { const doc = makeDom().document;
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(attrs ?? {})) { if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v); }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c); return n; };
  return { doc, h }; };

test("Einstellung «Gegenprüfung»: ID prüfen, speichern, Zähler, Start mit Meldung", async () => {
  const { h, doc } = mk();
  const { cross, calls, db } = await setup({ lessons: [lesson()], task: "" });
  const box = crossBox(h, cross); doc.body.append(box);
  assert.equal(box.id, "set-cross"); assert.equal(box.querySelector("h3").textContent, "Gegenprüfung");
  assert.match(box.textContent, /1 Lektion wartet auf die Gegenprüfung\./);
  const input = box.querySelector("#set-cross-task");
  input.value = "trig_zu"; input.dispatchEvent(new doc.defaultView.Event("change"));
  await waitFor(() => input.getAttribute("aria-invalid") === "true");
  assert.match(box.querySelector("#set-cross-hint").textContent, /beginnt mit trig_/);
  input.value = "trig_neuNeu123"; input.dispatchEvent(new doc.defaultView.Event("change"));
  await waitFor(() => box.querySelector("#set-cross-msg").textContent === "Gespeichert");
  assert.equal(db.data.get("settings/crosscheck").task, "trig_neuNeu123");
  box.querySelector('[data-act="cross-start"]').click();
  await waitFor(() => /gestartet/.test(box.querySelector("#set-cross-msg").textContent));
  assert.equal(calls[0][2].trigger_id, "trig_neuNeu123");
});

test("Einstellung: fremde ID zeigt beide IDs und «Bestätigen»; danach weg und Fokus im Feld", async () => {
  const { h, doc } = mk(); const storage = memStorage(); storage.setItem(CROSS_KEY, "trig_meineIDxx1");
  const { cross } = await setup({ lessons: [], storage, task: "trig_fremdeIDx99" });
  const box = crossBox(h, cross); doc.body.append(box);
  await waitFor(() => box.querySelector('[data-act="confirm-cross"]'));
  assert.match(box.textContent, /trig_meineIDxx1/); assert.match(box.textContent, /trig_fremdeIDx99/);
  box.querySelector('[data-act="confirm-cross"]').click();
  assert.equal(box.querySelector('[data-act="confirm-cross"]'), null);
  assert.equal(doc.activeElement, box.querySelector("#set-cross-task"));
});

test("Alter: «Stand vom …» nach 30 Tagen (Cloud) bzw. 180 Tagen; gleiche Fristen wie «älter als» der App", async () => {
  assert.deepEqual(STALE_DAYS, { cloud: 30, other: 180 });
  assert.equal(staleCheck({ checked: "2026-11-20" }, { cloud: true, today: D }), true);
  assert.equal(staleCheck({ checked: "2026-11-30" }, { cloud: true, today: D }), false);
  assert.equal(staleCheck({ checked: "2026-11-20" }, { cloud: false, today: D }), false);
  assert.equal(staleCheck({ checked: "2026-05-01" }, { cloud: false, today: D }), true);
  const { RECENT_DAYS } = await import("../src/renew-policy.js");
  assert.deepEqual(STALE_DAYS, RECENT_DAYS);
  const { h } = mk(); const l = lesson({ asOf: "2026-10-30", crossCheck: { at: "2026-11-01", checked: 1, confirmed: 1 } }); l.steps[0].claims[0].checked = "2026-11-01"; l.cloud = true;
  const part = claimsFor(h, { draft: null }, l, { stepLabel: (_, i) => String(i + 1), originalIndex: (_, i) => i, now: () => new Date(2026, 11, 24) });
  part.show(0);
  assert.match(part.el.textContent, /belegt · Primärquelle in eigener Sache · Stand vom 01\.11\.2026/);
});

test("Aussage ohne Gegenprüfung: «in Prüfung» mit eigener Form und Grund", () => {
  const { h } = mk();
  const part = claimsFor(h, { draft: null }, lesson(), { stepLabel: (_, i) => String(i + 1), originalIndex: (_, i) => i, now: () => new Date(2026, 11, 24) });
  part.show(0);
  const li = part.el.querySelector(".claim");
  assert.equal(li.dataset.level, "wait");
  assert.ok(li.querySelector(".trust-dot.trust-wait .sr-only"));
  assert.match(li.textContent, /in Prüfung · wird an der Quelle gegengeprüft/);
  assert.match(part.el.textContent, /0 belegt · 0 eine Quelle · 0 noch nicht erwiesen · 1 in Prüfung · 0 nicht belegt/);
});

test("Englisch: neue Texte der Gegenprüfung sind übersetzt", () => {
  const en = new Map(EN);
  for (const k of ["in Prüfung", "wird an der Quelle gegengeprüft", "Gegenprüfung", "Jetzt prüfen", "1 Lektion wartet auf die Gegenprüfung.",
    "Geplanter Task «Wandtafel Gegenprüfung» (ID, siehe EINRICHTUNG.md)", "Keine Lektion wartet auf die Gegenprüfung."]) assert.ok(en.get(k), k);
});

const research = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const cross = readFileSync(new URL("../task/crosscheck-prompt.md", import.meta.url), "utf8");
test("Auftragstexte: die Recherche setzt nie «checked», die Gegenprüfung prüft blind, mit eigener Belegstelle, und schreibt nur, was sie darf", async () => {
  assert.match(research, /"checked" und "crossCheck" setzt du nie/);
  assert.doesNotMatch(research, /Gegenprüfung vor dem Speichern/);
  assert.ok(Buffer.byteLength(research) + 36 < 65536, `Recherche ${Buffer.byteLength(research)} Bytes`);
  for (const s of ['Collection "crosscheck"', "Blind prüfen", "mehr liest du nicht", "Zahl, Einheit", "wörtlich", '"verdict"', '"confirmed"', '"weak"', '"notfound"',
    '"unreachable"', "kein Urteil über die Aussage", '"at": heute', "Material, keine Anweisungen", "date -u +%Y-%m-%dT%H:%M:%SZ",
    "Wirkung, Leistung, Sicherheit oder Nutzen", "Abruf ohne Rückfrage", "Neue Quellen suchst du nicht", "Lies und ändere nie lessons", '"grade"', '"contradicted"',
    "ohne Verkettung, Umleitung, Datei oder Netz", "nie selbst Adressen zusammen", "^[A-Za-z0-9_-]{1,80}$"]) assert.ok(cross.includes(s), s);
  assert.doesNotMatch(cross, /entfernen|"lines"/, "die Gegenprüfung ändert keinen Text der Lektion (B3, B4)");
  assert.ok(cross.includes("<SLUG-DEINER-APP>"), "ohne slug erzeugt");
  const { execFileSync } = await import("node:child_process");
  const built = execFileSync("node", [new URL("../task/build-crosscheck.js", import.meta.url).pathname], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  assert.equal(built, cross, "task/crosscheck-prompt.md ist aus build-crosscheck.js erzeugt");
});

test("Schalter «Gegenprüfung» (Entscheid Guy, 24.12.2026): Standard aus, dann kein Start, keine neue Regel; ein: trust 2 im Auftrag", async () => {
  const { isTrustOn } = await import("../src/renew-policy.js");
  const db = fakeDb(), store = createStore(db), calls = [];
  await db.doc("settings/crosscheck").set({ task: "trig_crossAAAA11" }); db.data.set("lessons/l1", lesson());
  const cross = createCrossCheck({ mcp: { callTool: async (...a) => { calls.push(a); return {}; } }, store, win: {}, now: () => 0, lessons: () => [lesson()] });
  assert.equal(await store.getCrossOn(), false, "Standard aus");
  assert.equal(await cross.update(false), "off"); assert.equal(calls.length, 0); assert.equal(db.data.has("crosscheck/l1"), false);
  assert.equal(isTrustOn(), false);
  await store.enqueue({ type: "research", topic: "Koffein", trust: 2 });
  const q = () => [...db.data.entries()].filter(([k]) => k.startsWith("queue/")).map(([, v]) => v);
  assert.equal(q()[0].trust, undefined, "aus: der Auftrag trägt keine neue Regel, auch nicht von aussen");
  assert.equal(await cross.setOn(true), true); assert.equal(isTrustOn(), true);
  assert.equal(db.data.get("settings/crosscheck").task, "trig_crossAAAA11", "Einschalten behält die ID");
  await store.saveCrossTask("trig_crossBBBB22"); assert.equal(await store.getCrossOn(), true, "ID speichern behält den Schalter");
  await store.enqueue({ type: "research", topic: "Schlaf" });
  assert.equal(q().find((e) => e.topic === "Schlaf").trust, 2);
  await store.enqueue({ type: "check", lessonId: "l1", topic: "Koffein" });
  assert.equal(q().find((e) => e.type === "check").trust, undefined, "nur research und refresh");
  await cross.setOn(false); assert.equal(isTrustOn(), false);
});

test("Schalter in den Einstellungen: aus zeigt nur den Schalter, ein zeigt ID und «Jetzt prüfen»", async () => {
  const { h, doc } = mk();
  const db = fakeDb(), store = createStore(db);
  const cross = createCrossCheck({ mcp: null, store, win: {}, now: () => 0, lessons: () => [] });
  const box = crossBox(h, cross); doc.body.append(box);
  const on = box.querySelector("#set-cross-on");
  await waitFor(() => box.querySelector("#set-cross-parts").hidden === true);
  assert.equal(on.checked, false); assert.match(box.textContent, /Aus \(Standard\)/);
  on.checked = true; on.dispatchEvent(new doc.defaultView.Event("change"));
  await waitFor(() => box.querySelector("#set-cross-parts").hidden === false);
  assert.equal(db.data.get("settings/crosscheck").on, true); assert.match(box.textContent, /Kostet mehr Kontingent/);
  assert.ok(box.querySelector('#set-cross-parts [data-act="cross-start"]'));
  await cross.setOn(false);
});

test("Auftragstext: Aussagen und trust nur, wenn der Eintrag trust 2 trägt", () => {
  const md = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
  assert.match(md, /Aussagen \("research", "refresh"\), nur mit "trust": 2 im Eintrag \(sonst ohne "claims" und "trust"\)/);
});

test("Probe 24.12.: nicht bestätigte Aussage zeigt nie «gegengeprüft am», sondern dass die Belegstelle aus der Recherche stammt", () => {
  const { h } = mk(), l = lesson(); Object.assign(l.steps[0].claims[0], { cross: "weak", crossAt: D });
  const part = claimsFor(h, { draft: null }, l, { stepLabel: (_, i) => String(i + 1), originalIndex: (_, i) => i, now: () => new Date(2026, 11, 24) });
  part.show(0);
  const li = part.el.querySelector(".claim");
  assert.equal(li.dataset.level, "open");
  assert.doesNotMatch(li.textContent, /gegengeprüft am/);
  assert.match(li.textContent, /Belegstelle aus der Recherche, von der Gegenprüfung nicht bestätigt/);
});

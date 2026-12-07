// Prüfung 8 (7.12.2026), Prüfer B: Quellen, Sperrlisten, Task-Text, EINRICHTUNG.md
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const R = new URL("../", import.meta.url);
const { validateLesson, isProof, blockedSource, coverage } = await import("../src/schema.js");
const { setOwnLists, setListStorage, siteOf, blockKind, shortenerHost } = await import("../src/source-trust.js");
const { sourcesPart } = await import("../src/lesson-links.js");
const { trustFields } = await import("../src/trust-settings.js");
const { createStore } = await import("../src/store.js");
const { makeDom } = await import("./dom.js");
const { sampleLesson } = await import("./helpers.js");
const { fakeDb } = await import("./fakes.js");
const mk = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else el.setAttribute(k, v === true ? "" : v); }
  for (const c of kids) if (c) el.append(c); return el; };
const reset = () => { setListStorage(null); setOwnLists({}); };
const researched = (more = {}) => ({ ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", asOf: "2026-11-01", ...more });

test("b-1: AMP-Cache in der Pfadform (cdn.ampproject.org/c/s/<Seite>) ist eine Kopie: Wikipedia, Reddit und rt.com zählen auch so nie", () => {
  reset();
  for (const u of ["https://cdn.ampproject.org/c/s/en.wikipedia.org/wiki/Kerberos", "https://cdn.ampproject.org/v/s/www.reddit.com/r/sysadmin/comments/abc/", "https://cdn.ampproject.org/c/s/www.rt.com/news/1/", "https://cdn.ampproject.org/c/s/stackoverflow.com/questions/1/x", "https://cdn.ampproject.org/c/de.quora.com/x"])
    assert.equal(isProof({ url: u }), false, u);
});
test("b-1: dieselbe Seite direkt und über den AMP-Cache (Pfadform) ist ein Herausgeber, nicht zwei", () => {
  reset();
  assert.equal(siteOf("https://cdn.ampproject.org/c/s/blog-a.ch/x"), "blog-a.ch");
  const l = researched({ sources: [{ title: "A", url: "https://blog-a.ch/x", kind: "expert", supports: [1] }, { title: "A amp", url: "https://cdn.ampproject.org/c/s/blog-a.ch/x", kind: "expert", supports: [1] }] });
  assert.equal(coverage(validateLesson(l).lesson).levels[0].level, "unsure");
});
test("b-1: check-Ergebnis, dessen einzige Quelle Wikipedia über den AMP-Cache ist, wird nicht übernommen", async () => {
  reset();
  const db = fakeDb(), store = createStore(db, { now: () => new Date("2026-12-07T10:00:00Z") });
  await db.doc("lessons/l1").set(researched({ sources: [{ title: "MS", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [1] }] }));
  await db.doc("queue/q1").set({ id: "q1", type: "check", lessonId: "l1", status: "done", result: { checkedAt: "2026-12-07", issues: [{ title: "Erfunden", text: "steht nur in Wikipedia" }], requirements: [], pitfalls: [], sources: [{ title: "W", url: "https://cdn.ampproject.org/c/s/en.wikipedia.org/wiki/X", kind: "vendor", supports: ["issues"] }] } });
  await store.applyChecks();
  assert.equal(db.data.get("queue/q1")?.status, "error"); assert.deepEqual(db.data.get("lessons/l1").issues ?? [], []);
});

test("b-2: eigene Sperre «news.com» sperrt nicht die fremde Seite news.com.au (abc.net → abc.net.au)", () => {
  reset(); setOwnLists({ blockHosts: "news.com\nabc.net" });
  assert.equal(isProof({ url: "https://news.com/x" }), false);
  assert.equal(isProof({ url: "https://www.news.com.au/technology/x" }), true, "news.com.au ist ein anderer Herausgeber");
  assert.equal(isProof({ url: "https://www.abc.net.au/news/x" }), true, "abc.net.au ist ein anderer Herausgeber");
  reset();
});
test("b-2: wird sie doch gesperrt, nennt die Lektion wenigstens den Grund «deine Sperrliste»", () => {
  reset(); setOwnLists({ blockHosts: "abc.net" });
  const w = makeDom(), l = validateLesson(researched({ sources: [{ title: "ABC", url: "https://www.abc.net.au/news/x", kind: "press", supports: [1] }, { title: "MS", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [2] }] })).lesson;
  const box = sourcesPart(mk(w.document), l.sources, { steps: l.steps, sourceType: "research" });
  assert.doesNotMatch(box.querySelector("li").textContent, /kein Beleg$|kein Beleg ·|kein Beleg(?!: deine Sperrliste)/, box.querySelector("li").textContent);
  reset();
});

test("b-3: «Immer vertrauen» mit wikipedia.org, reddit.com, bit.ly: der Hinweis «Gilt nicht» nennt sie", () => {
  reset();
  const w = makeDom(), f = trustFields(mk(w.document), { trustHosts: "", blockHosts: "" }); w.document.body.append(f.box);
  const t = f.box.querySelector("#set-trust-hosts");
  t.value = "wikipedia.org\nreddit.com\nstackoverflow.com\nquora.com\nbit.ly\nrt.com"; t.dispatchEvent(new w.Event("change", { bubbles: true }));
  const note = f.box.querySelector("#set-trust-hosts-note").textContent;
  for (const h of ["rt.com", "wikipedia.org", "reddit.com", "stackoverflow.com", "quora.com", "bit.ly"]) assert.match(note, new RegExp(h.replace(".", "\\.")), `${h} fehlt im Hinweis: «${note}»`);
});

test("b-4: Kurzlink mit Unteradresse (preview.tinyurl.com, m.bit.ly) und Schwesterdienst v.gd zählen nie als Beleg", () => {
  reset();
  for (const u of ["https://preview.tinyurl.com/abc", "https://m.bit.ly/abc", "https://v.gd/abc"]) assert.equal(isProof({ url: u }), false, u);
});

test("b-6: EINRICHTUNG.md nennt vendor/ (pdf.js) bei «App veröffentlichen» und «Aktualisieren»", () => {
  const doc = readFileSync(new URL("EINRICHTUNG.md", R), "utf8");
  assert.match(doc, /vendor\//, "ohne vendor/pdfjs lädt kein PDF (sources.js: PDFJS_BASE = ../vendor/pdfjs/)");
});
test("b-7: EINRICHTUNG.md Schritt 4: «Gründlich recherchieren» steht nicht mehr unter «Mehr»", () => {
  const doc = readFileSync(new URL("EINRICHTUNG.md", R), "utf8"), src = readFileSync(new URL("src/research-progress.js", R), "utf8");
  assert.match(src, /sichtbar in der Kopfzeile statt im Menü «Mehr»/);
  assert.doesNotMatch(doc, /«Mehr» → «Gründlich recherchieren»/);
});

test("b-8: feste Fehlertexte des Tasks haben einen englischen Text (i18n-en.js)", async () => {
  const { lookup } = await import("../src/i18n.js"), { EN, EN_PATTERNS } = await import("../src/i18n-en.js");
  const { failText } = await import("../src/research-progress.js"), { queueLabel } = await import("../src/queue.js");
  for (const s of [failText({ type: "research", error: "Eigene Unterlage: nur mit Suchbegriffen prüfbar." }), queueLabel({ status: "error", error: "Die Unterlage ist zu gross für eine Lektion. Teile sie auf und lies die Teile einzeln ein." })]) {
    const en = lookup(EN, EN_PATTERNS, s); assert.ok(en && !/[äöü]/.test(en), `${s} → ${en}`);
  }
});

test("b-9: Task-Text: eine gespeicherte Quelle, die die Websuche nicht findet, erzwingt bei der Änderungsprüfung nicht «geändert»", () => {
  const p = readFileSync(new URL("task/queue-prompt.md", R), "utf8");
  assert.doesNotMatch(p, /Findet keine der beiden Suchen die Adresse, gilt die Quelle als nicht erreichbar/);
  assert.match(p, /gilt eine gespeicherte Quelle als nicht geprüft \(nicht als «nicht erreichbar»\)/);
  assert.match(p, /Ländervariante[^.]*gilt sie als gefunden/);
  assert.match(p, /«Unverändert» gilt nur, wenn alles zutrifft: \(1\) jede geprüfte Quelle ist erreichbar/); // PR 126/129 bleibt
  const top = p.split("\n").find((l) => l.startsWith("Werkzeuge:"));
  assert.match(top, /Bei der Änderungsprüfung steht eine von der Websuche nicht gefundene Quelle nicht in "sources" und zählt nicht gegen Bedingung \(1\)/);
  assert.match(top, /Bedingung \(4\) gilt weiter/);
  // «Wichtig» nennt gespeicherte Quellen nicht mehr als direkt abrufbar
  assert.doesNotMatch(p, /im Feld url des Eintrags oder in den gespeicherten "sources" der Lektion stehen/);
});
test("c-6 (Task-Text): eine Adresse mit Abfrageteil oder Fragment geht nie als Suchanfrage an die Websuche", () => {
  const p = readFileSync(new URL("task/queue-prompt.md", R), "utf8");
  assert.match(p, /Abfrageteil \(«\?»\) oder ein Fragment \(«#»\)[^.]*suchst du nicht nach ihr[^.]*rufst sie direkt ab/);
});
test("b-2: Kopie einer selbst gesperrten Seite nennt den Grund «deine Sperrliste»; die Länder-Endung allein ist keine Kopie", () => {
  reset(); setOwnLists({ blockHosts: "blog-x.ch\nnews.com" });
  assert.equal(isProof({ url: "https://r.jina.ai/https://blog-x.ch/a" }), false);
  assert.equal(blockKind("https://r.jina.ai/https://blog-x.ch/a"), "own");
  assert.equal(blockKind("https://blog-x-ch.translate.goog/a"), "own");
  assert.equal(isProof({ url: "https://news.com.ezproxy.uni.ch/x" }), false, "EZproxy-Kopie bleibt gesperrt");
  assert.equal(blockKind("https://en.wikipedia.org/wiki/X"), "forum");
  assert.equal(isProof({ url: "https://en.wikipedia.org.uk/wiki/X" }), false, "feste Sperrliste bleibt streng");
  reset();
});
test("b-3: wirkungslose Einträge gelten nicht als vertraut", async () => {
  reset(); setOwnLists({ trustHosts: "wikipedia.org\nbit.ly\ncitrix.com" });
  const { ownLists, trustedUrl, uselessTrust } = await import("../src/source-trust.js");
  assert.deepEqual(ownLists().trust, ["citrix.com"]);
  assert.equal(trustedUrl("https://en.wikipedia.org/wiki/X"), false);
  assert.deepEqual(uselessTrust("citrix.com\nde.quora.com\nserverfault.com", ""), ["de.quora.com", "serverfault.com"]);
  reset();
});
test("b-4: weitere Kurzlink-Dienste; ähnliche Namen bleiben erlaubt", () => {
  reset();
  for (const u of ["https://t.ly/a", "https://shorturl.at/a", "https://rebrand.ly/a", "https://j.mp/a", "https://www.bit.ly/a"]) assert.equal(isProof({ url: u }), false, u);
  for (const u of ["https://microsoft.co/a", "https://habit.ly/a"]) assert.equal(isProof({ url: u }), true, u);
});
test("Nachprüfung 8 (n-4): eigene Sperre «news.com» lässt Kopien von «news.com.au» frei, Kopien von «news.com» bleiben gesperrt", () => {
  reset(); setOwnLists({ blockHosts: "news.com" });
  for (const u of ["https://web.archive.org/web/2020/https://news.com.au/x", "https://r.jina.ai/https://news.com.au/x", "https://news.com.au/tech"]) assert.equal(blockedSource(u), false, u);
  for (const u of ["https://web.archive.org/web/2020/https://news.com/x", "https://r.jina.ai/https://news.com/x", "https://web.archive.org/web/2020/news.com.", "https://news.com.ezproxy.uni.ch/x"]) assert.equal(blockedSource(u), true, u);
  assert.equal(blockedSource("https://web.archive.org/web/2020/https://en.wikipedia.org.au/x"), true, "feste Listen bleiben streng");
  reset();
});

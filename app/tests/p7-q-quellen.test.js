// Siebte Prüfung (7.12.2026), Paket Quellen: Ampel und Kopfzeile, Umlaut-Adressen, Kopien, Sperrliste, Vertrauensliste, Website-Lektion,
// Protokoll und Herabstufung beim Speichern und Einlesen.
import test from "node:test";
import assert from "node:assert/strict";
import { validateLesson, isProof, blockedSource, coverage } from "../src/schema.js";
import { parseHosts, readHosts, setOwnLists, setListStorage, siteOf, stepLevels, cleanExcluded, sourceLevel, uselessTrust } from "../src/source-trust.js";
import { sourcesPart } from "../src/lesson-links.js";
import { trustFields } from "../src/trust-settings.js";
import { createStore } from "../src/store.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { makeDom } from "./dom.js";
import { sampleLesson } from "./helpers.js";
import { fakeDb } from "./fakes.js";

const mk = (doc) => (tag, attrs = {}, ...kids) => { const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === "text") el.textContent = v; else if (k === "class") el.className = v; else el.setAttribute(k, v === true ? "" : v); }
  for (const c of kids) if (c) el.append(c); return el; };
const reset = () => { setListStorage(null); setOwnLists({}); };
const text = (n) => n?.textContent ?? "";
const researched = (more = {}) => ({ ...sampleLesson(), id: "l1", status: "researched", sourceType: "research", ...more });

test("Kopfzeile und Ampel nennen dieselbe Zahl: ein Schritt mit nur einem Fachblog ist «unsicher», nicht «belegt»", () => {
  reset();
  const l = researched({ sources: [{ title: "A", url: "https://blog-a.ch/x", kind: "expert", supports: [1] }, { title: "B", url: "https://blog-b.ch/y", kind: "expert", supports: [2, 3] }, { title: "MS", url: "https://learn.microsoft.com/a", kind: "vendor", supports: [3] }] }); // Schritt 3: zwei Herausgeber (eine Quelle allein, auch der Hersteller, ist «unsicher», 11.12.2026)
  const w = makeDom(), box = sourcesPart(mk(w.document), l.sources, { steps: l.steps, sourceType: "research" });
  assert.equal(text(box.querySelector(".src-cover-text")), "1 von 5 Schritten belegt");
  assert.match(text(box.querySelector(".src-level-sum")), /1 belegt · 2 unsicher · 2 nicht belegt/);
  assert.equal(coverage(l).n, 1); assert.deepEqual(coverage(l).open, [3, 4], "open bleibt: ohne jede Quelle");
});

test("Eigene Listen: Umlaut- und kyrillische Adressen bleiben (als Punycode) und sperren wirklich", () => {
  reset();
  assert.deepEqual(parseHosts("müller-blog.ch"), ["xn--mller-blog-9db.ch"]);
  assert.deepEqual(parseHosts("https://www.пример.рф/pfad"), ["xn--e1afmkfd.xn--p1ai"]);
  assert.deepEqual(parseHosts("xn--e1afmkfd.xn--p1ai"), ["xn--e1afmkfd.xn--p1ai"]);
  setOwnLists({ blockHosts: "müller-blog.ch\nпример.рф" });
  assert.equal(blockedSource("https://müller-blog.ch/a"), true); assert.equal(isProof({ url: "https://www.пример.рф/a" }), false);
  assert.deepEqual(cleanExcluded([{ url: "https://пример.рф/a", title: "x", reason: "propaganda" }]).map((x) => x.host), ["xn--e1afmkfd.xn--p1ai"], "auch im Protokoll");
  reset();
});

test("Eigene Listen: verworfene Zeilen werden genannt statt still zu verschwinden", () => {
  const r = readHosts("citrix.com\na..b\nlocalhost\n10.0.0.1\nco.uk");
  assert.deepEqual(r.hosts, ["citrix.com"]); assert.deepEqual(r.rejected, ["a..b", "localhost", "10.0.0.1", "co.uk"]);
  const w = makeDom(), f = trustFields(mk(w.document), { trustHosts: "", blockHosts: "" });
  w.document.body.append(f.box);
  const block = f.box.querySelector("#set-block-hosts");
  block.value = "böse seite\nfirma.ch"; block.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(block.value, "firma.ch");
  assert.match(text(f.box.querySelector("#set-block-hosts-note")), /Keine gültige Adresse, weggelassen: böse, seite/);
  assert.match(block.getAttribute("aria-describedby"), /set-block-hosts-note/);
});

test("«Immer vertrauen»: wirkungslose Einträge stehen unter dem Feld («Gilt nicht»)", () => {
  reset();
  assert.deepEqual(uselessTrust("rt.com\nmedium.com\ncitrix.com\nfirma.ch", "firma.ch"), ["rt.com", "medium.com", "firma.ch"]);
  const w = makeDom(), f = trustFields(mk(w.document), { trustHosts: "rt.com\nmedium.com\ncitrix.com", blockHosts: "" });
  const note = f.box.querySelector("#set-trust-hosts-note");
  assert.match(text(note), /Gilt nicht \(gesperrt, Sammeldienst oder auch unter «Nie verwenden»\): rt\.com, medium\.com$/);
  assert.equal(note.getAttribute("role"), "status");
  const trust = f.box.querySelector("#set-trust-hosts"); trust.value = "citrix.com"; trust.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(text(note), "");
});

test("Archiv-, Lese- und Übersetzerkopie ist dieselbe Seite: kein zweiter unabhängiger Beleg", () => {
  reset();
  for (const copy of ["https://web.archive.org/web/2026/https://blog.ch/a", "https://archive.ph/2026/https://blog.ch/a", "https://r.jina.ai/https://www.blog.ch/a", "https://blog-ch.translate.goog/a?_x_tr_sl=de", "https://translate.google.com/translate?u=https://blog.ch/a", "https://www.google.com/amp/s/blog.ch/a"]) {
    assert.equal(siteOf(copy), "blog.ch", copy);
    const lv = stepLevels([{ url: "https://blog.ch/a", supports: [1] }, { url: copy, supports: [1] }], [0]);
    assert.equal(lv[0].level, "unsure", copy);
  }
  assert.equal(siteOf("https://web.archive.org/"), "archive.org", "ohne getragene Adresse bleibt das Archiv selbst");
  assert.equal(stepLevels([{ url: "https://blog.ch/a", supports: [1] }, { url: "https://anderer.ch/a", supports: [1] }], [0])[0].level, "ok");
});

test("Feste Sperrliste: Nebenadressen und Spiegel gesperrter Sender; Kurzlinks sind nie ein Beleg", () => {
  reset();
  for (const u of ["https://sputniknews.cn/a", "https://sputniknews.africa/a", "https://sputnikportal.rs/a", "http://en.people.com.cn/a", "https://rtde.site/a", "https://freedert.online/a", "https://swentr.site/a"]) assert.equal(blockedSource(u.replace(/^http:/, "https:")), true, u);
  for (const u of ["https://t.co/abc", "https://bit.ly/abc", "https://www.tinyurl.com/abc", "https://goo.gl/x", "https://ow.ly/x", "https://is.gd/x", "https://buff.ly/x"]) { assert.equal(blockedSource(u), true, u); assert.equal(isProof({ url: u }), false, u); }
  assert.equal(blockedSource("https://scott.co/a"), false, "nur der Dienst selbst");
});

test("«Immer vertrauen» zählt wie ein Fachblog: «Glaubwürdigkeit mittel» mit dem Zusatz «deine Vertrauensliste»", () => {
  reset(); setOwnLists({ trustHosts: "mein-blog.ch" });
  assert.equal(sourceLevel({ url: "https://mein-blog.ch/a" }), "mid"); assert.equal(sourceLevel({ url: "https://x.ch/a", kind: "expert" }), "mid"); assert.equal(sourceLevel({ url: "https://x.com/a", kind: "vendor" }), "high");
  const w = makeDom(), box = sourcesPart(mk(w.document), [{ title: "Mein", url: "https://mein-blog.ch/a", supports: [1] }], { steps: sampleLesson().steps, sourceType: "research" });
  assert.match(text(box.querySelector("li .sr-only")), /Glaubwürdigkeit mittel/); assert.match(text(box.querySelector("li")), /deine Vertrauensliste/);
  reset();
});

test("Website-Lektion: kein Punkt «Glaubwürdigkeit»; eine gesperrte Seite heisst «zählt nicht als Beleg»", () => {
  reset();
  const w = makeDom(), l = validateLesson({ ...sampleLesson(), sourceType: "website", sources: [{ title: "RT", url: "https://www.rt.com/a" }, { title: "Wiki", url: "https://de.wikipedia.org/wiki/A" }, { title: "Firma", url: "https://firma.ch/a" }] }).lesson;
  const items = [...sourcesPart(mk(w.document), l.sources, { steps: l.steps, sourceType: "website" }).querySelectorAll("ul > li")];
  assert.match(text(items[0].querySelector(".sr-only")), /zählt nicht als Beleg/); assert.match(text(items[1].querySelector(".sr-only")), /zählt nicht als Beleg/);
  assert.equal(items[2].querySelector(".trust-dot"), null, "die Seite selbst: kein Punkt");
  assert.ok(!items.some((li) => /Glaubwürdigkeit/.test(text(li))));
  const r = sourcesPart(mk(w.document), [{ title: "F", url: "https://firma.ch/a", supports: [1] }], { steps: l.steps, sourceType: "research" });
  assert.match(text(r.querySelector("li .sr-only")), /Glaubwürdigkeit mittel/, "Recherche: Punkt bleibt");
});

test("saveEdit: das Protokoll «Quellen ausgeschlossen» aus einer Prüfung bleibt; eine eigene Sperre stuft nichts dauerhaft herab", async () => {
  reset();
  const db = fakeDb(), store = createStore(db, { storage: null });
  const stored = researched({ sources: [{ title: "B", url: "https://blog-a.ch/x", kind: "expert", supports: [1] }], watch: [{ title: "Demo", url: "https://blog-a.ch/demo", kind: "doc" }] });
  db.data.set("lessons/l1", structuredClone(stored));
  // die Ansicht hält die Lektion von vor der Prüfung, bereinigt unter der eigenen Sperre
  setOwnLists({ blockHosts: "blog-a.ch" });
  const shown = { ...validateLesson(stored).lesson, id: "l1" };
  assert.equal(shown.status, "quick"); assert.equal(shown.downgraded, true); assert.deepEqual(shown.watch, []);
  // inzwischen schreibt eine Prüfung ein Protokoll
  db.data.set("lessons/l1", { ...structuredClone(stored), excluded: [{ host: "kampagne.example", title: "K", reason: "campaign" }] });
  const full = await store.saveEdit(shown);
  const saved = db.data.get("lessons/l1");
  assert.equal(saved.excluded?.length, 1, "excluded muss bleiben"); assert.equal(full.excluded.length, 1);
  assert.equal(saved.status, "researched"); assert.equal(saved.downgraded, undefined); assert.equal(saved.watch.length, 1, "«Echt ansehen» bleibt gespeichert");
  reset();
  assert.equal(validateLesson(saved).lesson.status, "researched", "nach dem Freigeben wieder recherchiert");
});

test("Einlesen: eine eigene Sperre «Nie verwenden» stuft die eingelesene Lektion nicht dauerhaft herab", async () => {
  reset();
  const db = fakeDb(), store = createStore(db, { storage: null });
  db.data.set("settings/main", { blockHosts: "blog-a.ch" }); await store.getSettings();
  const l = researched({ sources: [{ title: "B", url: "https://blog-a.ch/x", kind: "expert", supports: [1] }], watch: [{ title: "Demo", url: "https://blog-a.ch/demo", kind: "doc" }] });
  await store.importAll({ app: "wandtafel-lernstudio", lessons: [l] });
  const saved = db.data.get("lessons/l1");
  assert.equal(saved.status, "researched"); assert.equal(saved.downgraded, undefined); assert.equal(saved.watch.length, 1);
  assert.equal(validateLesson(saved).lesson.status, "quick", "solange gesperrt: angezeigt als Schnellversion");
  assert.deepEqual(store && parseHosts(db.data.get("settings/main").blockHosts), ["blog-a.ch"]);
  reset();
});

test("Aufträge tragen die Quellenlisten von jetzt: eine Sperre von einem anderen Gerät gilt, ohne dass dieses Fenster neu liest", async () => {
  reset();
  const db = fakeDb(), store = createStore(db, { storage: null });
  db.data.set("settings/main", { blockHosts: "" }); await store.getSettings();
  db.data.set("settings/main", { blockHosts: "kampagne.example", trustHosts: "citrix.com" }); // Gerät A hat inzwischen geändert
  const id = await store.enqueue({ type: "research", topic: "Kubernetes" });
  assert.deepEqual(db.data.get(`queue/${id}`).avoid, ["kampagne.example"]); assert.deepEqual(db.data.get(`queue/${id}`).trusted, ["citrix.com"]);
  db.data.set(`queue/${id}`, { ...db.data.get(`queue/${id}`), status: "error", error: "x" });
  db.data.set("settings/main", { blockHosts: "kampagne.example\nzweite.example" });
  await store.retryQueue(id);
  assert.deepEqual(db.data.get(`queue/${id}`).avoid, ["kampagne.example", "zweite.example"]); assert.equal(db.data.get(`queue/${id}`).trusted, undefined);
  reset();
});

test("Englische Oberfläche: die neuen Texte der Quellen-Einstellungen sind übersetzt", () => {
  for (const de of ["Übernehmen", "Keine gültige Adresse, weggelassen:", "Gilt nicht (gesperrt, Sammeldienst oder auch unter «Nie verwenden»):", "Immer vertrauen, neu (gilt hier noch nicht):", "Nie verwenden, entfernt (bleibt hier gesperrt):", "Nie verwenden, neu aus einer Sicherung (gilt hier noch nicht):",
    "Die Quellenlisten wurden auf einem anderen Gerät oder durch eine Sicherung geändert. Prüfe die Adressen; sie gelten hier erst nach «Übernehmen».", "Übernommen. Die Listen gelten jetzt auf diesem Gerät.", "Übernehmen ist gerade nicht möglich. Versuch es nochmals.",
    "Staatlich gelenkte Propaganda-Medien und bekannte Desinformationsseiten. Dazu wie bisher: Wikipedia, Reddit, Stack Overflow / Stack Exchange und Quora. Kurzlinks (bit.ly, t.co …) zählen nie als Beleg.",
    "Das Foto liess sich nicht neu zeichnen und wird darum nicht gespeichert (Aufnahmedaten blieben sonst im Bild)."]) {
    const en = lookup(EN, EN_PATTERNS, de); assert.ok(en && en !== de, de); assert.ok(!/[«»ß]/.test(en), en);
  }
});

test("Quelle «mittel» nutzt nicht den gelben Halbkreis der Ampel «unsicher» (Meldung Guy, 11.12.2026)", () => {
  reset();
  const w = makeDom(), box = sourcesPart(mk(w.document), [{ title: "A", url: "https://a.ch/x", kind: "press", supports: [1] }], { steps: sampleLesson().steps, sourceType: "research" });
  const li = box.querySelector("ul > li");
  assert.equal(li.querySelector(".trust-dot"), null, "kein Ampel-Punkt bei der Quelle");
  assert.ok(li.querySelector(".src-cred.src-cred-mid"), "stattdessen Balken");
  assert.match(text(li.querySelector(".sr-only")), /Glaubwürdigkeit mittel/);
  reset();
});

// Seit der neuen Vertrauenslogik (Entscheid Guy, 23.12.2026): Balken neutral, die Ampel steht bei den Aussagen bzw. Schritten
test("Glaubwürdigkeits-Balken sind neutral: keine Ampelfarbe des schwächsten Schritts mehr an der Quelle", () => {
  reset();
  const w = makeDom(), box = sourcesPart(mk(w.document), [{ title: "A", url: "https://a.ch/x", kind: "press", supports: [1] }, { title: "B", url: "https://b.ch/y", kind: "press", supports: [3] }], { steps: sampleLesson().steps, sourceType: "research" });
  const [a, b] = [...box.querySelectorAll("ul > li .src-cred")];
  assert.equal(a.dataset.st, undefined, "die Quelle bekommt kein Urteil des Schritts");
  assert.equal(b.dataset.st, undefined);
  assert.ok(!box.querySelector(".src-level-sum .trust-dot.trust-ok")?.closest("li"), "Legende bleibt im Kopf");
  reset();
});

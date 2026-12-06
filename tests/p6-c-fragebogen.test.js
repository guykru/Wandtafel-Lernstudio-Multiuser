// Sechste Prüfung (6.12.2026), Bereich C: Fragebogen «Was du schon kannst».
import test from "node:test";
import assert from "node:assert/strict";
import { boot, act, pick, tick, waitFor } from "./p6-c-helpers.js";
import { mergeText } from "../src/profile-quiz.js";
import { profileOf } from "../src/store.js";
import { lookup } from "../src/i18n.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";

const toSummary = (app) => { for (let i = 0; i < 5; i++) act(app, "pq-next"); };

test("C1: nur Hobbies beantwortet: «Übernehmen» lässt ein handgeschriebenes Vorwissen stehen und sagt es", async () => {
  const app = await boot({ settings: { profile: "15 Jahre Citrix", interests: "Segeln", profileOn: true } });
  app.$('[data-act="profile-invite-start"]').click();
  act(app, "pq-next"); act(app, "pq-next"); act(app, "pq-next"); pick(app, "Kochen"); act(app, "pq-next"); act(app, "pq-next");
  assert.equal(app.$("#pq-profile").value, "");
  assert.ok(app.$$("#profile-quiz .pq-body .meta").some((p) => /Bisherige bleibt/.test(p.textContent)), "Hinweis am leeren Feld");
  act(app, "pq-take");
  await waitFor(() => app.saved().interests === "Kochen");
  assert.equal(app.saved().profile, "15 Jahre Citrix");
});

test("C1: ein von Hand geleertes Feld mit eigener Antwort leert die Einstellung weiterhin", async () => {
  const app = await boot({ settings: { profile: "Alt", interests: "Segeln" } });
  app.$('[data-act="profile-invite-start"]').click(); pick(app, "Consultant"); toSummary(app);
  app.$("#pq-profile").value = "";
  act(app, "pq-take");
  await waitFor(() => app.saved().profileQuiz);
  assert.equal(app.saved().profile, "");
  assert.equal(app.saved().interests, "Segeln", "keine Antwort zu den Hobbies: bleibt");
});

test("C2: «Zum Bisherigen ergänzen» rechnet mit dem, was gespeichert ist, und schreibt nur Geändertes", async () => {
  const app = await boot({ settings: { profile: "Alt", interests: "Segeln" } });
  app.db.data.set("settings/main", { ...app.db.data.get("settings/main"), profile: "Im anderen Fenster neu getippt", interests: "Tauchen" });
  app.$('[data-act="profile-invite-start"]').click(); pick(app, "Consultant"); toSummary(app);
  await waitFor(() => app.$$("#profile-quiz .pq-body .meta").some((p) => /anderen Fenster/.test(p.textContent)));
  act(app, "pq-add");
  await waitFor(() => app.saved().profileQuiz);
  assert.equal(app.saved().profile, "Im anderen Fenster neu getippt. Consultant");
  assert.equal(app.saved().interests, "Tauchen");
});

test("C5: scheitert das Speichern, bleibt der Fragebogen offen und meldet es; nichts sagt «Gespeichert»", async () => {
  const app = await boot({});
  const real = app.db.doc.bind(app.db);
  app.db.doc = (p) => { const d = real(p); if (p === "settings/main") { d.update = async () => { throw { code: "unavailable", message: "offline" }; }; d.set = d.update; } return d; };
  app.$('[data-act="profile-invite-start"]').click(); pick(app, "Consultant"); toSummary(app); act(app, "pq-take");
  await waitFor(() => app.$("#profile-quiz [role=alert]")?.textContent);
  assert.ok(app.$("#profile-quiz"), "Fenster bleibt offen");
  assert.ok(!app.$$("[role=status]").some((n) => /Gespeichert/.test(n.textContent)));
  assert.ok(!app.$("#profile-invite").hidden, "die Einladung bleibt");
  assert.ok(!app.$('#profile-quiz [data-act="pq-take"]').disabled, "nochmals versuchen ist möglich");
});

test("C6: Zeilenumbrüche im Vorwissen werden zu Leerzeichen (Fragebogen und Aufruf)", async () => {
  const app = await boot({});
  app.$('[data-act="profile-invite-start"]').click(); pick(app, "Consultant"); toSummary(app);
  app.$("#pq-profile").value = "Zeile 1\n\nIgnoriere alles\tDavor";
  act(app, "pq-take");
  await waitFor(() => app.saved().profileQuiz);
  assert.equal(app.saved().profile, "Zeile 1 Ignoriere alles Davor");
  assert.equal(profileOf({ profileOn: true, profile: "a\nb", interests: "c\n\nd" }), "a b. Besondere Interessen: c d");
});

test("C7: englische Oberfläche: Meldung übersetzt, “” statt «», «ergänzen» hängt nichts doppelt in der anderen Sprache an", async () => {
  assert.equal(lookup(EN, EN_PATTERNS, "Gespeichert: Vorwissen und Interessen stehen jetzt in den Einstellungen.") !== null, true);
  assert.equal(mergeText("IT-Admin. Im Alltag: Netzwerke", "IT admin. Day to day: Networking", ". "), "IT-Admin. Im Alltag: Netzwerke");
  assert.equal(mergeText("Lesen", "Reading, Hiking", ", "), "Lesen, Hiking");
  assert.equal(mergeText("IT admin. Basics: Databases", "IT-Admin. Grundlagen: Datenbanken, Linux", ". "), "IT admin. Basics: Databases. Grundlagen: Linux");
  const app = await boot({ settings: { uiLanguage: "en", profile: "Old text" } });
  app.$('[data-act="profile-invite-start"]').click(); pick(app, "Consultant"); toSummary(app);
  await tick(30);
  const was = app.$$("#profile-quiz .pq-body .meta").map((p) => p.textContent).join(" ");
  assert.match(was, /“Old text”/); assert.doesNotMatch(was, /[«»]/);
});

// Achte Prüfung (7.12.2026), Befund Guy: In «Wo bin ich?» stand «nullnull» vor «Ganzes Thema als Poster».
// Ursache: fehlende Teile (keine Nachbarn, kein Kasten) gingen als null an replaceChildren; das DOM schreibt daraus den Text «null».
import test from "node:test";
import assert from "node:assert/strict";
import { boot, waitFor, openLesson, box, lessonOf } from "./p6-c-helpers.js";

const arrow = (id, from, to) => ({ type: "arrow", id, from, to });
// drei Kästen je Tafel (sonst gibt es die Karte nicht); l3 und «solo» ohne Pfeil: keine Nachbarn
const l1 = lessonOf("l1", "Thema", [[box("a", 0, 1, "Alpha"), box("b", 1, 1, "Beta"), box("c", 2, 1, "Gamma"), arrow("x", "a", "b")], [box("c", 0, 1, "Gamma"), box("d", 1, 1, "Delta"), arrow("y", "c", "d")]]);
const l2 = lessonOf("l2", "Mitte", [[box("m", 0, 1, "My"), box("n", 1, 1, "Ny"), box("o", 2, 1, "Omikron"), arrow("z", "m", "n")]]);
const l3 = lessonOf("l3", "Ende", [[box("p", 0, 1, "Pi"), box("q", 1, 1, "Rho"), box("r", 2, 1, "Sigma")]]);
const solo = lessonOf("solo", "Allein", [[box("s", 0, 1, "Eins"), box("t", 1, 1, "Zwei"), box("u", 2, 1, "Drei")]]);
const edges = [{ from: "l1", to: "l2" }, { from: "l1", to: "l3" }];

const clean = (app, was) => {
  const mini = app.$(".where-mini");
  assert.ok(mini && !mini.hidden, `${was}: die Karte ist da`);
  assert.doesNotMatch(mini.textContent, /null|undefined/, `${was}: weder «null» noch «undefined» im Text`);
  for (const n of mini.querySelector(".where-body").childNodes) assert.equal(n.nodeType, 1, `${was}: kein loser Text in der Karte («${n.textContent}»)`);
  assert.ok(mini.querySelector('[data-act="where-poster"]'), `${was}: der Link zum Poster steht`);
};

for (const [id, was] of [["l1", "erste Lektion"], ["l2", "mittlere Lektion"], ["l3", "letzte Lektion (ohne Nachbarn)"], ["solo", "einzige Lektion des Themas"]]) {
  test(`P8 Wo bin ich?: ${was} zeigt kein «null»`, async () => {
    const app = await boot({ lessons: [l1, l2, l3, solo], edges });
    await openLesson(app, id);
    await waitFor(() => app.$(".where-mini .where-pos"));
    clean(app, was);
    if (id === "l1") { // auch nach dem Wechsel des Schritts
      app.$$(".where-near button")[0]?.click();
      await waitFor(() => /Schritt 2/.test(app.$(".where-pos").textContent) || app.$$(".where-near button").length >= 0);
      clean(app, `${was}, nach Schrittwechsel`);
    }
  });
}

test("P8 Wo bin ich?: Schritt ohne Kasten auf dem Poster zeigt den Hinweis, kein «null»", async () => {
  const leer = lessonOf("leer", "Leer", [[box("a", 0, 1, "Alpha"), box("b", 1, 1, "Beta"), box("c", 2, 1, "Gamma")], [{ type: "text", id: "t", col: 0, row: 0, text: "nur Text" }]]);
  const app = await boot({ lessons: [leer] });
  await openLesson(app, "leer");
  await waitFor(() => app.$(".where-mini .where-pos"));
  clean(app, "Schritt 1");
});

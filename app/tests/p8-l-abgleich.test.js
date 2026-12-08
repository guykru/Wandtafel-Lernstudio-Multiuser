import test from "node:test";
import assert from "node:assert/strict";
import { open, waitFor, sleep, F, sampleLesson } from "./p8-l-helfer.js";

test("Kurz erklären läuft, Abgleich (Teil-Aktualisierung) baut die Lektion neu auf: die Antwort darf nicht still verloren gehen", async () => {
  let answer, asked = 0;
  const sample = async (input) => {
    const s = String(input);
    if (s.includes("Beantworte die Frage an der Wandtafel")) return { text: "" };
    asked++;
    return new Promise((r) => { answer = () => r({ text: JSON.stringify({ answer: "Ein Host Pool ist eine Gruppe." }) }); });
  };
  const { $, win, db } = await open({ sample });
  const box = [...win.document.querySelectorAll("svg.board [data-el]")].find((n) => n.getAttribute("data-el") === "b");
  box.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="explain"]'));
  $('[data-act="explain"]').click();
  await waitFor(() => typeof answer === "function");
  console.log("Meldung vorher:", $("#lesson-msg").textContent);
  const oldPlay = $('[data-act="play"]');
  const cur = db.data.get("lessons/l1");
  await db.doc("lessons/l1").set({ ...cur, checkedAt: "2026-12-06", issues: [{ title: "Neues Problem", symptom: "Anmeldung scheitert", cause: "Dienst gestört", fix: "Abwarten" }] });
  await sleep(50);
  const rebuilt = $('[data-act="play"]') !== oldPlay;
  console.log("neu aufgebaut:", rebuilt, "| Meldung:", $("#lesson-msg").textContent);
  answer(); await sleep(50);
  console.log("Claude-Aufrufe:", asked, "| Antwort sichtbar:", win.document.body.textContent.includes("Ein Host Pool ist eine Gruppe."), "| Meldung:", JSON.stringify($("#lesson-msg").textContent));
  assert.ok(win.document.body.textContent.includes("Ein Host Pool ist eine Gruppe."), "Antwort ging still verloren");
});
const lesson3 = () => ({ ...sampleLesson(), steps: [{ ...sampleLesson().steps[0], scene: { elements: [
  { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 2, row: 0, label: "Session Host" },
  { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] } }, ...sampleLesson().steps.slice(1)] });
const update = async (db) => { const cur = db.data.get("lessons/l1"); await db.doc("lessons/l1").set({ ...cur, checkedAt: "2026-12-06", issues: [{ title: "Neues Problem", symptom: "Anmeldung scheitert", cause: "Dienst gestört", fix: "Abwarten" }] }); };

test("Tafel erklären: diktierte Erklärung, dann kommt eine Teil-Aktualisierung (Abgleich): Text und Diktat bleiben", async () => {
  const dict = F.fakeDictation();
  const { $, win, db } = await open({ dict, lesson: lesson3(), settings: { purpose: "learn" } });
  $("#explain-board").open = true; $("#explain-board").dispatchEvent(new win.Event("toggle"));
  await waitFor(() => $("#explain-board-input"));
  $('[data-act="explain-board-mic"]').focus();
  dict.gesture(() => $('[data-act="explain-board-mic"]').click());
  await waitFor(() => dict.state() === "listening");
  dict.hear("Der Benutzer geht zum Gateway, weil es die Verbindung annimmt.");
  await waitFor(() => $("#explain-board-input").value.includes("Gateway"));
  await update(db); await sleep(60);
  console.log("A Diktat:", dict.state(), "| Feld:", JSON.stringify($("#explain-board-input")?.value ?? null), "| Meldung:", $("#lesson-msg").textContent);
  assert.equal(dict.state(), "listening", "der Neuaufbau hat das Diktat beendet");
  assert.match($("#explain-board-input")?.value ?? "", /Gateway/, "die Erklärung ist weg");
});

test("Tafel erklären: «Fertig», Claude prüft noch, Abgleich kommt: die Rückmeldung geht nicht verloren", async () => {
  let release, calls = 0;
  const sample = async () => { calls++; return new Promise((r) => { release = () => r({ text: JSON.stringify({ relations: [{ id: "a1", ok: true, note: "gut" }, { id: "a2", ok: false, note: "Was läuft dort?" }], tip: "Sag mehr zum Host." }) }); }); };
  const { $, win, db } = await open({ sample, lesson: lesson3(), settings: { purpose: "learn" } });
  $("#explain-board").open = true; $("#explain-board").dispatchEvent(new win.Event("toggle"));
  await waitFor(() => $("#explain-board-input"));
  const input = $("#explain-board-input"); input.value = "Der Benutzer geht zum Gateway, weil es die Verbindung annimmt."; input.dispatchEvent(new win.Event("input", { bubbles: true }));
  await waitFor(() => $('[data-act="explain-board-done"]'));
  $('[data-act="explain-board-done"]').focus(); $('[data-act="explain-board-done"]').click();
  await waitFor(() => typeof release === "function");
  await update(db); await sleep(60);
  release(); await sleep(40);
  console.log("B Claude-Aufrufe:", calls, "| Feld:", JSON.stringify($("#explain-board-input")?.value ?? null), "| Tipp sichtbar:", win.document.body.textContent.includes("Sag mehr zum Host."), "| Meldung:", $("#lesson-msg").textContent);
  assert.ok(win.document.body.textContent.includes("Sag mehr zum Host."), "Rückmeldung von Claude ging still verloren (Aufruf verbraucht)");
});
const OTHER = JSON.stringify({ steps: [{ title: "Anders", scene: { elements: [{ type: "box", id: "x", col: 0, row: 0, label: "Pool" }] }, lines: [{ text: "Ein Pool ist wie ein Parkhaus.", reveal: ["x"] }] }] });


test("«Anders erklären» läuft, Teil-Aktualisierung baut neu auf: der Entwurf erscheint trotzdem", async () => {
  let release;
  const sample = async () => new Promise((r) => { release = () => r({ text: OTHER }); });
  const { $, db } = await open({ sample });
  $('[data-act="other-simple"]').click();
  await waitFor(() => typeof release === "function");
  await update(db); await sleep(60);
  console.log("A Meldung nach Neuaufbau:", $("#lesson-msg").textContent);
  release(); await sleep(60);
  console.log("A Entwurf:", !!$("#draft-bar"), "| Meldung:", $("#lesson-msg").textContent);
  assert.ok($("#draft-bar"));
});
test("Zeichnen ist an, Teil-Aktualisierung kommt: der Zeichenmodus bleibt", async () => {
  const { $, db } = await open({});
  $('[data-act="ink"]').click();
  assert.equal($(".ink-bar").hidden, false);
  $('[data-act="ink-pen"]').focus();
  await update(db); await sleep(60);
  console.log("B Zeichenleiste sichtbar:", $(".ink-bar") && !$(".ink-bar").hidden, "| Meldung:", $("#lesson-msg").textContent);
  assert.ok($(".ink-bar") && !$(".ink-bar").hidden, "der Neuaufbau hat das Zeichnen beendet");
});

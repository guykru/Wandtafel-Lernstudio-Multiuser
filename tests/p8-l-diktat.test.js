import test from "node:test";
import assert from "node:assert/strict";
import { open, waitFor, sleep, F, sampleLesson } from "./p8-l-helfer.js";
const lesson3 = () => ({ ...sampleLesson(), steps: [{ ...sampleLesson().steps[0], scene: { elements: [
  { type: "box", id: "u", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "g", col: 1, row: 0, label: "Gateway" }, { type: "box", id: "s", col: 2, row: 0, label: "Session Host" },
  { type: "arrow", id: "a1", from: "u", to: "g" }, { type: "arrow", id: "a2", from: "g", to: "s" }] } }, ...sampleLesson().steps.slice(1)] });

test("Tafel erklären: «Neu» während des Diktats leert das Feld; das nächste Stück bringt den alten Text nicht zurück", async () => {
  const dict = F.fakeDictation();
  const { $, win } = await open({ dict, lesson: lesson3(), settings: { purpose: "learn" } });
  $("#explain-board").open = true; $("#explain-board").dispatchEvent(new win.Event("toggle"));
  await waitFor(() => $("#explain-board-input"));
  dict.gesture(() => $('[data-act="explain-board-mic"]').click());
  await waitFor(() => dict.state() === "listening");
  dict.hear("Der Benutzer geht zum Gateway.");
  await waitFor(() => $("#explain-board-input").value.includes("Gateway"));
  $('[data-act="explain-board-new"]').click();
  assert.equal($("#explain-board-input").value, "");
  dict.hear("Das Gateway leitet weiter.");
  await sleep(20);
  console.log("Feld nach «Neu» + neuem Stück:", JSON.stringify($("#explain-board-input").value));
  assert.equal($("#explain-board-input").value, "Das Gateway leitet weiter.");
});

test("Fragefeld: diktierte Frage gesendet, während des Wartens weiter diktiert: die alte Frage steht nicht nochmals im Feld", async () => {
  const dict = F.fakeDictation(); let answer;
  const sample = async (input) => (String(input).includes("Beantworte die Frage an der Wandtafel") ? { text: "" } : new Promise((r) => { answer = () => r({ text: JSON.stringify({ answer: "Antwort eins." }) }); }));
  const { $, win } = await open({ dict, sample });
  dict.gesture(() => $('[data-act="mic"]').click());
  await waitFor(() => dict.state() === "listening");
  dict.hear("Was ist ein Host Pool?");
  await waitFor(() => $("#ask-input").value === "Was ist ein Host Pool?");
  $('[data-act="ask-send"]').click();
  await waitFor(() => typeof answer === "function");
  dict.hear("Und wozu dient er?");
  await sleep(10);
  console.log("Feld während des Wartens:", JSON.stringify($("#ask-input").value));
  answer(); await waitFor(() => win.document.body.textContent.includes("Antwort eins."));
  console.log("Feld nach der Antwort:", JSON.stringify($("#ask-input").value));
  assert.equal($("#ask-input").value, "Und wozu dient er?");
});

test("Fragefeld: Mikrofon aus und gleich wieder ein (Plattform beendet noch): der zweite Klick startet neu", async () => {
  const dict = F.fakeDictation(); dict.finishMs = 150;
  const { $ } = await open({ dict });
  const mic = $('[data-act="mic"]');
  dict.gesture(() => mic.click());
  await waitFor(() => dict.state() === "listening" && mic.textContent === "Stopp");
  dict.gesture(() => mic.click()); // Stopp
  await sleep(10);
  console.log("nach Stopp: Zustand", dict.state(), "| Knopf:", mic.textContent, "| starts:", dict.started, "stops:", dict.stopped);
  dict.gesture(() => mic.click()); // Knopf zeigt «Mikrofon»: wieder ein
  await sleep(400);
  console.log("nach erneutem Klick: Zustand", dict.state(), "| Knopf:", mic.textContent, "| starts:", dict.started, "stops:", dict.stopped);
  assert.equal(dict.state(), "listening", "der Klick auf «Mikrofon» hat nichts gestartet");
});
const WHAT = JSON.stringify({ affected: ["a", "ab"], effects: [{ id: "a", how: "direct", why: "kann sich nicht anmelden" }], text: "Faellt der Host Pool aus, kann sich der Benutzer nicht mehr anmelden." });
async function solved({ settings = {} } = {}) {
  const dict = F.fakeDictation(), synth = F.fakeSynth(); synth.auto = false;
  const sample = async () => ({ text: WHAT });
  const ctx = await open({ dict, sample, synth, settings: { voiceCommands: true, voice: "system", ...settings } });
  const { $, win } = ctx;
  const box = [...win.document.querySelectorAll("svg.board [data-el]")].find((n) => n.getAttribute("data-el") === "b");
  box.dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $('[data-act="what-if"]'));
  return { ...ctx, dict, synth };
}
test("Sprachbefehl «stopp», während die Auflösung von «Was wäre, wenn» vorgelesen wird, bringt die Stimme zum Schweigen", async () => {
  const { $, dict, synth } = await solved();
  dict.gesture(() => $('[data-act="listen"]').click());
  await waitFor(() => dict.state() === "listening");
  $('[data-act="what-if"]').click();
  await waitFor(() => $('[data-act="what-if-skip"]'));
  $('[data-act="what-if-skip"]').click();
  await waitFor(() => synth.pending.some((u) => /nicht mehr anmelden/.test(u.text)));
  const cancelled = synth.cancelled;
  dict.hear("stopp");
  await sleep(30);
  console.log("A Meldung:", $("#lesson-msg").textContent, "| cancel seit dem Befehl:", synth.cancelled - cancelled);
  assert.ok(synth.cancelled > cancelled, "die Auflösung wird weiter vorgelesen, obwohl «Erkannt: «stopp»» gemeldet wird");
});
test("Mikrofon im Fragefeld, während die Auflösung vorgelesen wird: die Stimme verstummt (sonst diktiert sie sich selbst)", async () => {
  const { $, dict, synth } = await solved();
  $('[data-act="what-if"]').click();
  await waitFor(() => $('[data-act="what-if-skip"]'));
  $('[data-act="what-if-skip"]').click();
  await waitFor(() => synth.pending.some((u) => /nicht mehr anmelden/.test(u.text)));
  const cancelled = synth.cancelled;
  dict.gesture(() => $('[data-act="mic"]').click());
  await waitFor(() => dict.state() === "listening");
  console.log("B cancel seit dem Mikrofon:", synth.cancelled - cancelled);
  assert.ok(synth.cancelled > cancelled, "die Stimme liest weiter, während das Mikrofon zuhört");
});

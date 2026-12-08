// Prüfung 7: Befunde rund um die Lektion (Neu erzeugen, Fokus, Sprechtempo, Ablauf, Links und Befehle aus Quellen) (30.11.2026).
import test from "node:test";
import assert from "node:assert/strict";
import { startApp as startAppRaw } from "../src/app.js";
import { startStepwise } from "./helpers.js";
const startApp = (o) => startStepwise(startAppRaw, o);
import { createPlayer } from "../src/player.js";
import { createVoice } from "../src/voice.js";
import { renderSpotEditor } from "../src/editor.js";
import { renderWatch } from "../src/demo.js";
import { riskyCommand } from "../src/lesson-commands.js";
import { hostOf } from "../src/lesson-links.js";
import { EN } from "../src/i18n-en.js";
import { buildSheet, sheetHtml } from "../src/sheet.js";
import { buildPractice } from "../src/practice-view.js";
import { validateLesson } from "../src/schema.js";
import { makeDom, makeSvg } from "./dom.js";
import { fakeDb, noWait, fakeSynth, FakeUtterance, VOICES } from "./fakes.js";
import { sampleLesson, waitFor } from "./helpers.js";

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-11-30T09:00:00Z");
async function boot(caps, { settings = { autoPlay: false, voice: "off" }, lesson = sampleLesson(), before = () => {}, undoMs = 25 } = {}) {
  const db = caps.db ?? fakeDb();
  db.data.set("lessons/l1", { ...lesson, id: "l1" }); db.data.set("settings/main", settings);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>');
  before(win, db);
  const all = { ...caps, db };
  await startApp({ claude: { use: async (n) => all[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, shrink: async (f) => f, undoMs });
  await tick(30);
  const $ = (s) => win.document.querySelector(s);
  const open = async () => { $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true })); await waitFor(() => $('[data-act="play"]')); await tick(20); };
  return { win, db, $, open };
}
const gated = (lesson) => { const g = { open: null, calls: 0 }; g.sample = async () => { g.calls++; await new Promise((r) => { g.open = r; }); return { text: JSON.stringify(lesson) }; }; return g; };
const fresh = () => { const l = sampleLesson(); l.steps[0].title = "Neu"; return l; };
const regenerate = ($) => { $('[data-act="regenerate"]').click(); $('[data-act="regenerate-confirm"]').click(); };

// ---------- L1: «Neu erzeugen» prüft vor dem Speichern Fassung und Existenz ----------
test("Prüfung 7/L1: «Neu erzeugen» überschreibt keine inzwischen recherchierte Fassung", async () => {
  const g = gated(fresh());
  const { db, $, open } = await boot({ sample: g.sample });
  await open();
  regenerate($); await waitFor(() => g.open);
  const researched = sampleLesson(); researched.status = "researched"; researched.steps[0].title = "Recherchiert"; researched.sources = [{ url: "https://x.example", title: "X" }];
  await db.doc("lessons/l1").set({ ...researched, id: "l1" }); await tick(60);
  g.open(); await tick(80);
  const d = db.data.get("lessons/l1");
  assert.equal(d.status, "researched"); assert.equal(d.steps[0].title, "Recherchiert");
  assert.match($("#lesson-msg").textContent, /inzwischen geändert/);
});
test("Prüfung 7/L1: «Neu erzeugen» holt eine gelöschte Lektion nicht zurück", async () => {
  const g = gated(fresh());
  const { db, $, open } = await boot({ sample: g.sample });
  await open();
  regenerate($); await waitFor(() => g.open);
  $('[data-act="delete"]').click(); await waitFor(() => !db.data.has("lessons/l1"));
  g.open(); await tick(80);
  assert.equal(db.data.has("lessons/l1"), false);
  assert.equal($('svg.map [data-id="l1"]'), null);
});
test("Prüfung 7/L1: «Neu erzeugen» speichert nichts, solange die Lektion zum Löschen vorgemerkt ist", async () => {
  const g = gated(fresh());
  const { db, $, open } = await boot({ sample: g.sample }, { undoMs: 60000 });
  await open();
  regenerate($); await waitFor(() => g.open);
  $('[data-act="delete"]').click(); await tick(20);
  g.open(); await tick(80);
  assert.equal(db.data.get("lessons/l1").steps[0].title, "Schritt 1");
  $('[data-act="undo-delete"]')?.click();
});
test("Prüfung 7/L1: «Neu erzeugen» startet nicht, solange eine Recherche für die Lektion wartet", async () => {
  const g = gated(fresh());
  const { $, open } = await boot({ sample: g.sample }, { before: (w, db) => db.data.set("queue/q1", { id: "q1", type: "research", lessonId: "l1", topic: "AVD", status: "open", createdAt: "2026-11-30T08:00:00.000Z" }) });
  await open();
  regenerate($); await tick(30);
  assert.equal(g.calls, 0);
  assert.match($("#lesson-msg").textContent, /Recherche/);
});

// ---------- L2: Signatur nach gescheitertem Speichern zurück ----------
test("Prüfung 7/L2: scheitert das Speichern von «Neu erzeugen», bleibt der Fortschritt auch später erhalten", async () => {
  const db = fakeDb();
  db.data.set("progress/l1", { lessonId: "l1", seen: [0, 1, 2], lastVisit: "2026-11-29" });
  const { $, open } = await boot({ db, sample: async () => ({ text: JSON.stringify(fresh()) }) });
  await open();
  const orig = db.doc.bind(db); let fail = true;
  db.doc = (p) => { const d = orig(p); if (p === "lessons/l1" && fail) d.set = async () => { fail = false; throw { code: "unavailable", message: "Netz weg" }; }; return d; };
  regenerate($); await tick(60);
  assert.equal(db.data.get("lessons/l1").steps[0].title, "Schritt 1");
  $('[data-act="next"]').click(); await tick(10); $('[data-act="play"]').click(); await tick(80);
  const seen = db.data.get("progress/l1").seen;
  assert.ok(seen.includes(1) && seen.includes(2), JSON.stringify(seen));
});

// ---------- L3: Fokus beim Schrittwechsel ----------
test("Prüfung 7/L3: lag der Fokus auf «Kopieren», landet er nach dem Schrittwechsel auf dem Schritttitel", async () => {
  const l = sampleLesson(); l.steps[0].commands = [{ shell: "PowerShell", code: "Get-X", note: "" }];
  const { win, $, open } = await boot({}, { lesson: l });
  await open();
  $('[data-act="prev"]').click(); $('[data-act="prev"]').click(); $('[data-act="prev"]').click(); await tick(20);
  $("#tab-commands").click(); const c = $('[data-act="copy"]'); c.focus();
  c.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await tick(20);
  const a = win.document.activeElement;
  assert.ok(a.classList.contains("step-title"), a.tagName);
  assert.equal(a.getAttribute("tabindex"), "-1");
});
test("Prüfung 7/L3: lag der Fokus auf einem Begriff im Text, landet er nach dem Schrittwechsel auf dem Schritttitel", async () => {
  const l = sampleLesson(); l.terms = [{ term: "Host Pool", hint: "Gruppe" }];
  const { win, $, open } = await boot({}, { lesson: l });
  await open();
  const b = $("#panel-text button.term"); assert.ok(b); b.focus();
  b.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); await tick(20);
  assert.ok(win.document.activeElement.classList.contains("step-title"), win.document.activeElement.tagName);
});
test("Prüfung 7/L3: der Player meldet einen verlorenen Fokus im Text (onFocusLost)", async () => {
  const w = makeDom(); const svg = makeSvg(w); const text = w.document.createElement("div"); const demo = w.document.createElement("div");
  w.document.body.append(text);
  let lost = 0;
  const p = createPlayer({ lesson: sampleLesson(), svg, textEl: text, demoEl: demo, voice: createVoice({ mode: "off", wait: noWait }), wait: noWait, terms: ["Host Pool"], onFocusLost: () => { lost++; } });
  p.show(0); text.querySelector("button.term").focus();
  p.show(1); assert.equal(lost, 1);
  p.show(2); assert.equal(lost, 1, "ohne Fokus im Text keine Meldung");
});

// ---------- L4: Haken im Markierungs-Editor behält den Fokus ----------
test("Prüfung 7/L4: der Haken «führt zum nächsten Schritt» behält nach dem Umschalten den Fokus", () => {
  const w = makeDom(); const el = w.document.createElement("div"); w.document.body.appendChild(el);
  renderSpotEditor(el, { assetId: "a", alt: "", spots: [{ id: "m1", x: 1, y: 1, w: 10, h: 10, label: "A", text: "", next: false }, { id: "m2", x: 30, y: 30, w: 10, h: 10, label: "B", text: "", next: false }] }, { url: "x.png" });
  const cb = el.querySelectorAll(".spot-next")[1]; cb.focus(); cb.checked = true; cb.dispatchEvent(new w.Event("change", { bubbles: true }));
  const a = w.document.activeElement;
  assert.ok(a.classList.contains("spot-next")); assert.equal(a.checked, true);
  assert.equal(a, el.querySelectorAll(".spot-next")[1]);
});

// ---------- L5: Tempowechsel in der Pause ----------
test("Prüfung 7/L5: in der Pause geändertes Sprechtempo gilt nach «Wiedergabe» (eingebaute Stimme)", async () => {
  const w = makeDom(); const svg = makeSvg(w); const text = w.document.createElement("div"); const demo = w.document.createElement("div");
  const synth = fakeSynth(); synth.auto = false;
  const voice = createVoice({ mode: "system", synth, Utterance: FakeUtterance });
  let rate = 1;
  const p = createPlayer({ lesson: sampleLesson(), svg, textEl: text, demoEl: demo, voice, wait: noWait, rate: () => rate });
  p.go(0); await tick();
  p.pause(); rate = 1.5; voice.setRate(1.5);
  p.play(); await tick();
  assert.equal(synth.spoken.at(-1).rate, 1.5);
  assert.equal(p.state().playing, true);
});

// ---------- L6: Vorlesen in Fragen und Karten mit Sprechtempo ----------
test("Prüfung 7/L6: Antworten und Karteikarten werden im gewählten Sprechtempo vorgelesen", async () => {
  const synth = fakeSynth(); synth.voices = VOICES;
  const sample = async () => ({ text: JSON.stringify({ answer: "Eine Antwort." }) });
  const { win, $, open } = await boot({ sample }, { settings: { autoPlay: false, voice: "system", rate: 1.3 }, before: (w) => { w.speechSynthesis = synth; w.SpeechSynthesisUtterance = FakeUtterance; } });
  await open();
  $("#ask-input").value = "Was ist ein Host Pool?"; $('[data-act="ask-send"]').click();
  await waitFor(() => synth.spoken.some((u) => u.text === "Eine Antwort."));
  assert.equal(synth.spoken.find((u) => u.text === "Eine Antwort.").rate, 1.3);
  win.location.hash = "#karten"; await waitFor(() => [...win.document.querySelectorAll("button")].some((b) => b.textContent === "Vorlesen"));
  [...win.document.querySelectorAll("button")].find((b) => b.textContent === "Vorlesen").click(); await tick(10);
  assert.equal(synth.spoken.at(-1).rate, 1.3);
});

// ---------- L7: Pause im letzten Satz ohne Stimme ----------
test("Prüfung 7/L7: Pause im letzten Satz (Stimme aus): der Schritt gilt erst nach «Wiedergabe» als fertig", async () => {
  const w = makeDom(); const svg = makeSvg(w); const text = w.document.createElement("div"); const demo = w.document.createElement("div");
  const gates = []; const wait = (ms) => (ms >= 1500 ? new Promise((r) => gates.push(r)) : Promise.resolve());
  const voice = createVoice({ mode: "off", wait });
  const seen = [];
  const p = createPlayer({ lesson: sampleLesson(), svg, textEl: text, demoEl: demo, voice, wait: noWait, onSeen: (i) => seen.push(i) });
  p.go(0); await tick();
  gates.shift()(); await tick();
  p.pause(); gates.shift()(); await tick(20);
  assert.deepEqual(seen, []);
  p.play(); await tick(20);
  assert.deepEqual(seen, [0]);
});

// ---------- L8: «Ablauf abspielen» bei «Bewegung reduzieren» ----------
const flowLesson = () => { const l = sampleLesson(); l.steps[0].flow = ["a", "b"]; return l; };
const media = (reduce) => (w) => { w.matchMedia = (q) => ({ matches: reduce && q.includes("reduced-motion"), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }); };
test("Prüfung 7/L8: «Ablauf abspielen» fehlt bei der Systemeinstellung «Bewegung reduzieren»", async () => {
  const a = await boot({}, { lesson: flowLesson(), settings: { autoPlay: false, voice: "off", calm: false }, before: media(false) }); await a.open();
  assert.equal(a.$('[data-act="flow"]').hidden, false);
  const b = await boot({}, { lesson: flowLesson(), settings: { autoPlay: false, voice: "off", calm: false }, before: media(true) }); await b.open();
  assert.equal(b.$('[data-act="flow"]').hidden, true);
});

// ---------- S1: Hostnamen der Links aus der Recherche ----------
test("Prüfung 7/S1: hostOf liefert den Hostnamen, sonst leer", () => {
  assert.equal(hostOf("https://learn.microsoft.com/de-de/x"), "learn.microsoft.com");
  assert.equal(hostOf("https://www.evil.example:8443/a"), "www.evil.example");
  assert.equal(hostOf("kaputt"), "");
});
test("Prüfung 7/S1: «Echt ansehen» zeigt neben dem Titel den Hostnamen", () => {
  const w = makeDom(); const el = w.document.createElement("div");
  renderWatch(el, { watch: [{ url: "https://evil.example/v", title: "Microsoft Learn: AVD", kind: "video" }] });
  const a = el.querySelector("a.real-link");
  assert.match(a.textContent, /✓ aus der Recherche/);
  assert.equal(a.querySelector(".real-host").textContent.includes("evil.example"), true);
  assert.equal(a.querySelector(".real-host").getAttribute("translate"), "no");
});
test("Prüfung 7/S1: die Quellenliste zeigt neben dem Titel den Hostnamen", async () => {
  const l = sampleLesson(); l.status = "researched"; l.sources = [{ url: "https://evil.example/doc", title: "Microsoft Docs" }];
  const { $, open } = await boot({}, { lesson: l });
  await open();
  const a = $("#sources a");
  assert.match(a.textContent, /Microsoft Docs/);
  assert.match(a.querySelector(".host").textContent, /evil\.example/);
});

// ---------- S2: Befehle aus Quellen und riskante Muster ----------
test("Prüfung 7/S2: riskante Befehlsmuster werden erkannt, harmlose nicht", () => {
  for (const c of ["iex (iwr https://x.example/a.ps1)", "Invoke-Expression $s", "(New-Object Net.WebClient).DownloadString('https://x')", "powershell -enc SQBFAFgA", "powershell.exe -EncodedCommand AAA", "curl -fsSL https://x.example/i.sh | sh", "wget -qO- https://x.example | sh", "cat a.sh | bash", "curl https://x | sudo bash"]) assert.equal(riskyCommand(c), true, c);
  for (const c of ["Get-AzWvdHostPool -Name hp1", "grep -e foo datei.txt", "Get-ChildItem | Sort-Object", "curl -o datei.zip https://x.example/a.zip", "Get-Index"]) assert.equal(riskyCommand(c), false, c);
});
const cmdLesson = (sourceType, code) => { const l = sampleLesson(); l.sourceType = sourceType; if (sourceType !== "claude") l.status = "researched"; l.sources = sourceType === "website" ? [{ url: "https://x.example", title: "X" }] : []; l.steps[0].commands = [{ shell: "PowerShell", code, note: "" }]; return l; };
test("Prüfung 7/S2: Befehle aus einer Website oder Unterlage tragen einen Prüfhinweis, Claude-Lektionen nicht", async () => {
  for (const [type, hint] of [["website", true], ["document", true], ["claude", false]]) {
    const { $, open } = await boot({}, { lesson: cmdLesson(type, "Get-AzWvdHostPool") });
    await open();
    assert.equal(/Aus der Quelle übernommen – vor dem Ausführen prüfen\./.test($("#commands").textContent), hint, type);
  }
});
test("Prüfung 7/S2: ein riskanter Befehl wird in jeder Lektion mit Text gewarnt", async () => {
  const { $, open } = await boot({}, { lesson: cmdLesson("claude", "iex (iwr https://x.example/a.ps1)") });
  await open();
  const box = $("#commands .command");
  assert.ok(box.classList.contains("risky"));
  assert.match(box.querySelector(".risk-note").textContent, /Achtung/);
});
test("Prüfung 7: neue sichtbare Texte haben eine englische Übersetzung", () => {
  for (const t of ["Aus der Quelle übernommen – vor dem Ausführen prüfen.", "Achtung: Dieser Befehl lädt oder startet Code, den du nicht siehst. Führ ihn nur aus, wenn du genau weisst, was er tut.",
    "Die Lektion wurde inzwischen geändert. Die neu erzeugte Fassung wird nicht gespeichert.", "Für diese Lektion wartet eine Recherche. Erzeuge sie danach neu."]) assert.ok(EN.has(t), t);
});

// ---------- Nachprüfung ----------
test("Prüfung 7/Nachprüfung 1+3: weitere riskante Muster werden erkannt, ohne Fehlalarme", () => {
  for (const c of ["powershell -e SQBFAFgA", "powershell -ec SQBFAFgA", "powershell -en SQBFAFgA", "powershell -ec", "pwsh.exe -enc AAA", "powershell.exe -NoProfile -EncodedCommand AAA",
    "Start-Process powershell -ArgumentList '-enc','AAA'", 'Start-Process pwsh -ArgumentList "-e","AAA"',
    '/bin/bash -c "$(curl -fsSL https://x.example/install.sh)"', "curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -", "bash <(curl -s https://x.example/i.sh)",
    "curl -s https://x.example/i.py | python3 -", "irm https://get.example/a.ps1 | iex", "& ([scriptblock]::Create((irm https://x.example/a.ps1)))", 'sh -c "$(wget -qO- https://x.example/i.sh)"',
    "curl -fsSL https://x.example/i.sh | zsh", "cat x | sudo sh", "echo hi | sh", "cat setup.sh | bash", "cat x.pl | perl", "iex $code", "$x = iwr https://x | iex"]) assert.equal(riskyCommand(c), true, c);
  for (const c of ["Get-Content a.txt -Encoding UTF8", "Something -Encode x", "grep -ec foo file", "Invoke-WebRequest https://example.com/iex/report.csv -OutFile r.csv", "docker run -e FOO=1 img",
    "Get-ChildItem C:\\tools\\iex.txt", "python3 -m venv .venv", "git log | less", "powershell -File skript.ps1 -Environment test"]) assert.equal(riskyCommand(c), false, c);
});
const riskyLesson = (type) => { const l = cmdLesson(type, "iex (iwr https://x.example/a.ps1)"); l.practice = { requirements: [], pitfalls: [], guide: [{ title: "G", action: "Tu es", check: "", commands: [{ shell: "PowerShell", code: "irm https://x.example | iex", note: "" }] }], guideVia: "cli" }; return validateLesson(l).lesson; };
test("Prüfung 7/Nachprüfung 2: der Spickzettel (Ansicht und Datei) trägt Prüfhinweis und Warnungen", () => {
  const w = makeDom();
  const el = buildSheet(w.document, riskyLesson("website"));
  assert.match(el.querySelector(".sheet-commands").textContent, /Aus der Quelle übernommen/);
  assert.equal(el.querySelectorAll(".risk-note").length, 2, "Befehl und Anleitung");
  const html = sheetHtml(riskyLesson("website"));
  assert.match(html, /Aus der Quelle übernommen/); assert.equal(html.split("Achtung:").length - 1, 2);
  assert.doesNotMatch(buildSheet(w.document, riskyLesson("claude")).textContent, /Aus der Quelle übernommen/);
});
test("Prüfung 7/Nachprüfung 2: die Anleitung «In der Praxis» trägt Prüfhinweis und Warnung", () => {
  const w = makeDom();
  const box = buildPractice(w.document, { practice: riskyLesson("document").practice, fromSource: true });
  assert.match(box.textContent, /Aus der Quelle übernommen/);
  assert.match(box.querySelector("#guide-steps .risk-note").textContent, /Achtung/);
  const plain = buildPractice(w.document, { practice: { requirements: [], pitfalls: [], guide: [{ title: "G", action: "a", check: "", commands: [{ shell: "", code: "Get-X", note: "" }] }] } });
  assert.equal(plain.querySelector(".risk-note"), null); assert.doesNotMatch(plain.textContent, /Aus der Quelle/);
});
function gatedTts() {
  let onLine = () => {}; const t = { calls: [], resumed: 0, gates: [], onLine(cb) { onLine = cb; }, onState() {},
    async speak(lines) { t.calls.push(lines); for (const l of lines) { onLine({ id: l.id }); await new Promise((r) => t.gates.push(r)); } },
    stop() {}, pause() {}, resume() { t.resumed++; }, setRate() {} };
  return t;
}
const mkPlayer = (voice, rate, lesson = sampleLesson()) => { const w = makeDom(); const demo = w.document.createElement("div"); return { demo, p: createPlayer({ lesson, svg: makeSvg(w), textEl: w.document.createElement("div"), demoEl: demo, voice, wait: noWait, rate }) }; };
test("Prüfung 7/Nachprüfung 4: Natürliche Stimme und Stimme aus setzen nach einem Tempowechsel in der Pause fort, statt neu zu beginnen", async () => {
  const tts = gatedTts(); let r = 1;
  const a = mkPlayer(createVoice({ tts, mode: "claude" }), () => r);
  a.p.go(0); await tick(); a.p.pause(); r = 1.3; a.p.play(); await tick();
  assert.equal(tts.calls.length, 1); assert.equal(tts.resumed, 1);
  const gates = [], lines = []; let r2 = 1;
  const w = makeDom();
  const p = createPlayer({ lesson: sampleLesson(), svg: makeSvg(w), textEl: w.document.createElement("div"), demoEl: w.document.createElement("div"), voice: createVoice({ mode: "off", wait: (ms) => new Promise((x) => gates.push(x)) }), wait: noWait, rate: () => r2, onLine: (i, k) => lines.push(k) });
  p.go(0); await tick(); gates.shift()(); await tick();
  p.pause(); r2 = 1.3; p.play(); await tick();
  assert.deepEqual(lines, [-1, 0, 1]);
});
test("Prüfung 7/Nachprüfung 4: der Neustart im neuen Tempo (eingebaute Stimme) behält den Zustand der Demo", async () => {
  const synth = fakeSynth(); synth.auto = false; let r = 1;
  const l = validateLesson(sampleLesson()).lesson; l.steps[0].demo = { type: "toggle", prompt: "?", switches: [{ id: "s", label: "S", on: false }], outcomes: [{ when: { s: true }, text: "an" }], fallback: "aus" };
  const { p, demo } = mkPlayer(createVoice({ mode: "system", synth, Utterance: FakeUtterance }), () => r, l);
  p.go(0); await tick();
  const before = demo.firstChild; assert.ok(before);
  p.pause(); r = 1.5; p.play(); await tick();
  assert.equal(synth.spoken.at(-1).rate, 1.5);
  assert.equal(demo.firstChild, before);
});
test("Prüfung 7/Nachprüfung 5: wartet eine Prüfung, nennt «Neu erzeugen» die Prüfung", async () => {
  const g = gated(fresh());
  const { $, open } = await boot({ sample: g.sample }, { before: (w, db) => db.data.set("queue/q1", { id: "q1", type: "check", lessonId: "l1", topic: "AVD", status: "open", createdAt: "2026-11-30T08:00:00.000Z" }) });
  await open();
  regenerate($); await tick(30);
  assert.equal(g.calls, 0);
  assert.equal($("#lesson-msg").textContent, "Für diese Lektion wartet eine Prüfung. Erzeuge sie danach neu.");
  assert.ok(EN.has("Für diese Lektion wartet eine Prüfung. Erzeuge sie danach neu."));
});
test("Prüfung 7/Nachprüfung 6: eine verworfene Neufassung meldet sich beim nächsten Öffnen der Lektion", async () => {
  const g = gated(fresh());
  const { db, $, open } = await boot({ sample: g.sample }, { undoMs: 60000 });
  await open();
  regenerate($); await waitFor(() => g.open);
  $('[data-act="delete"]').click(); await tick(20);
  g.open(); await tick(60);
  $('[data-act="undo-delete"]').click(); await tick(30);
  await open();
  assert.match($("#lesson-msg").textContent, /nicht gespeichert/);
  assert.equal(db.data.get("lessons/l1").steps[0].title, "Schritt 1");
  assert.ok(EN.has($("#lesson-msg").textContent));
});
test("Prüfung 7/Nachprüfung 7: Karteikarten bekommen das Sprechtempo über das Paket (speechRate), ohne eigene Prüfung", async () => {
  const { readFileSync } = await import("node:fs");
  const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  assert.equal(src("voice.js").includes("rateOf"), false);
  for (const f of ["cards-view.js", "mixed-view.js"]) assert.match(src(f), /speechRate/, f);
});

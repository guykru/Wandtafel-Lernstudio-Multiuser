// Prüfung 6, Bereich B: Zeitregler, Selbst zeichnen, Hineinzoomen, Spielwiese.
import test from "node:test";
import assert from "node:assert/strict";
const { startApp } = await import("../src/app.js");
const { makeDom } = await import("./dom.js");
const { fakeDb, noWait } = await import("./fakes.js");
const { sampleLesson, waitFor } = await import("./helpers.js");
const { inkOf, stepSig, cleanExtras } = await import("../src/extras.js");
const { cleanRules, evaluate } = await import("../src/playground.js");

const tick = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const NOW = new Date("2026-12-06T10:00:00");
const RULES = { title: "Host Pool rechnen", inputs: [{ id: "users", label: "Benutzer gleichzeitig", min: 0, max: 300, step: 10, start: 120 }, { id: "per", label: "Sitzungen pro Host", min: 1, max: 24, step: 1, start: 12 }],
  outputs: [{ id: "hosts", label: "Hosts laufen", expr: "ceil(users / per)", chips: true }], notes: [], takeaway: "Faustregel." };
const INSIDE = (label) => JSON.stringify({ steps: [{ title: `${label} von innen`, scene: { elements: [
  { type: "group", id: "g", col: 0, row: 0, colSpan: 6, rowSpan: 4, label }, { type: "box", id: "r", col: 0, row: 1, label: "RD Agent" }, { type: "box", id: "f", col: 2, row: 1, label: "FSLogix" }, { type: "arrow", id: "rf", from: "r", to: "f", label: "lädt" }] },
  lines: [{ text: `Im ${label} läuft der RD Agent.`, reveal: ["g", "r"] }, { text: "FSLogix lädt das Profil.", reveal: ["f", "rf"] }] }] });
const flowLesson = () => { const l = { ...sampleLesson(), id: "l1", language: "de" }; l.steps[0] = { ...l.steps[0], flow: ["a", "b"], lines: [{ text: "Der Benutzer meldet sich an.", reveal: ["a"], focus: "a" }, { text: "Er landet im Host Pool.", reveal: ["b", "ab"] }] }; return l; };

// sample: routes by prompt; each call returns a promise the test resolves
function gatedSample() {
  const calls = [];
  const fn = (input, opts) => new Promise((resolve, reject) => { calls.push({ input, opts, resolve: (t) => resolve({ text: t, truncated: false }), reject }); });
  fn.calls = calls; return fn;
}
async function boot({ lesson = flowLesson(), settings = {}, store = null, sample = gatedSample(), extraDb = {} } = {}) {
  const db = fakeDb();
  db.data.set("lessons/l1", lesson);
  db.data.set("settings/main", { autoPlay: false, voice: "off", autoChosen: true, listenThrough: false, lastBackup: "2026-12-05", ...settings });
  for (const [k, v] of Object.entries(extraDb)) db.data.set(k, v);
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://x.test/" });
  if (store) for (const [k, v] of Object.entries(store)) win.localStorage.setItem(k, v);
  await startApp({ claude: { use: async (n) => ({ db, sample })[n] ?? null }, document: win.document, now: () => NOW, wait: noWait, undoMs: 50 });
  await tick();
  return { win, doc: win.document, db, sample, $: (q) => win.document.querySelector(q), $$: (q) => [...win.document.querySelectorAll(q)] };
}
async function openLesson(app) {
  app.$('svg.map [data-id="l1"]').dispatchEvent(new app.win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => app.win.location.hash === "#lektion" && app.$('[data-act="play"]'));
  await tick(30);
}
const P = (app, type, x, y, extra = {}) => { const e = new app.win.MouseEvent(type, { bubbles: true, clientX: x, clientY: y, ...extra }); e.pointerId = 1; return e; };

const { scrubPart } = await import("../src/flow-scrub.js");
const { thin } = await import("../src/ink-part.js");
const { makeSvg } = await import("./dom.js");
const { renderScene, revealQuiet } = await import("../src/scene.js");
const { validateLesson, sceneOf } = await import("../src/schema.js");
const zoomTo = async (app) => {
  app.$('svg.board [data-el="b"]').dispatchEvent(new app.win.MouseEvent("dblclick", { bubbles: true }));
  await waitFor(() => app.sample.calls.length === 1);
  app.sample.calls[0].resolve(INSIDE("Host Pool"));
  await waitFor(() => app.$("#draft-bar"));
  await tick(30);
};
const esc = (app) => app.doc.body.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));

test("P6-B1 Selbst zeichnen: ein langer Strich bleibt bis zum Ende erhalten (ausgedünnt statt abgeschnitten)", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="ink"]').click(); app.$('[data-act="ink-pen"]').click();
  const svg = app.$("svg.board");
  app.$("svg.board rect.ink-pad").dispatchEvent(P(app, "pointerdown", 0.0, 0.0));
  for (let k = 1; k <= 900; k++) svg.dispatchEvent(P(app, "pointermove", k / 1000, (k % 2) / 100));
  assert.equal(app.$$("svg.board g.ink polyline").length, 1, "nur der laufende Strich");
  assert.ok(app.$("svg.board g.ink polyline").getAttribute("points").split(" ").length > 800);
  svg.dispatchEvent(P(app, "pointerup", 0.9, 0));
  await waitFor(() => inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0)).length === 1);
  const saved = inkOf(app.db.data.get("extras/l1"), stepSig(flowLesson(), 0))[0].p;
  const shown = app.$("svg.board g.ink polyline").getAttribute("points").split(" ");
  assert.ok(saved.length <= 400 && saved.length > 100);
  assert.equal(shown.at(-1), saved.at(-1).join(","), "gezeigt wie gespeichert");
  const live = [];
  for (let k = 0; k <= 900; k++) live.push([k, 0]);
  assert.deepEqual([thin(live).length, thin(live)[0], thin(live).at(-1)], [400, [0, 0], [900, 0]]);
  assert.equal(thin(live.slice(0, 50)).length, 50);
  // der letzte gespeicherte Punkt liegt am Ende des Strichs, nicht bei 400/900 davon
  const xs = saved.map((p) => p[0]); assert.equal(Math.max(...xs), xs.at(-1));
  assert.ok(xs.at(-1) > xs[Math.floor(xs.length / 2)] * 1.5 || xs.at(-1) === xs[Math.floor(xs.length / 2)], "Ende weit hinter der Mitte");
});

test("P6-B8 Selbst zeichnen: die rechte Maustaste beginnt keinen Strich", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="ink"]').click(); app.$('[data-act="ink-pen"]').click();
  const svg = app.$("svg.board");
  app.$("svg.board rect.ink-pad").dispatchEvent(P(app, "pointerdown", 0.1, 0.1, { button: 2, buttons: 2 }));
  svg.dispatchEvent(P(app, "pointermove", 0.3, 0.3));
  assert.ok(!app.$("svg.board g.ink polyline"));
});

test("P6-B3 Spielwiese: Lektion gelöscht, während Claude die Regeln schreibt: es wird nichts mehr für sie gespeichert", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="playground"]').click();
  await waitFor(() => app.sample.calls.length === 1);
  app.$('[data-act="delete"]').click();
  await waitFor(() => !app.db.data.has("lessons/l1"), { timeout: 4000 });
  await tick(50);
  app.sample.calls[0].resolve(JSON.stringify(RULES));
  await tick(120);
  assert.ok(!app.db.data.has("extras/l1"));
});

test("P6-B4 Spielwiese: Ansicht inzwischen neu aufgebaut: die Regeln erscheinen in der neuen Ansicht, mit Meldung", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="playground"]').click();
  await waitFor(() => app.sample.calls.length === 1);
  app.$('svg.board [data-el="b"]').dispatchEvent(new app.win.MouseEvent("dblclick", { bubbles: true }));
  await waitFor(() => app.sample.calls.length === 2);
  app.sample.calls[1].resolve(INSIDE("Host Pool"));
  await waitFor(() => app.$("#draft-bar"));
  app.sample.calls[0].resolve(JSON.stringify(RULES));
  await waitFor(() => app.db.data.get("extras/l1")?.play?.rules);
  await waitFor(() => !app.$(".playground").hidden);
  assert.ok(!app.$("#tab-demo").disabled);
  assert.match(app.$("#lesson-msg").textContent, /Spielwiese/);
});

test("P6-B6 Spielwiese-Regeln: riesige Spanne, zu grosse Stufe, null und true als Zahl", () => {
  const out = [{ id: "y", label: "Y", expr: "x*2" }];
  assert.equal(cleanRules({ inputs: [{ id: "x", label: "X", min: -1e308, max: 1e308 }], outputs: out }), null);
  const stuck = cleanRules({ inputs: [{ id: "x", label: "X", min: 0, max: 10, step: 1000, start: 5 }], outputs: out }).inputs[0];
  assert.ok(stuck.step <= 10 && stuck.start >= 0 && stuck.start <= 10 && Number.isFinite(stuck.start));
  assert.equal(cleanRules({ inputs: [{ id: "x", label: "X", min: null, max: true }], outputs: out }), null);
  assert.equal(cleanRules({ inputs: [{ id: "x", label: "X", min: "", max: [5] }], outputs: out }), null);
  const ok = cleanRules({ inputs: [{ id: "x", label: "X", min: "0", max: 300, step: 10, start: 120 }], outputs: out }).inputs[0];
  assert.deepEqual([ok.min, ok.max, ok.step, ok.start], [0, 300, 10, 120]);
  assert.equal(evaluate(cleanRules(RULES), { users: 120, per: 12 }).outputs[0].value, 10);
});

test("P6-B2 Hineinzoomen: Escape beim Zeichnen beendet das Zeichnen und behält die hineingezoomte Tafel", async () => {
  const app = await boot();
  await openLesson(app);
  await zoomTo(app);
  app.$('[data-act="ink"]').click(); app.$('[data-act="ink-pen"]').click();
  assert.ok(app.$("svg.board").classList.contains("inking"));
  app.doc.activeElement.blur();
  esc(app);
  await tick(40);
  assert.ok(app.$("#draft-bar"), "die Tafel bleibt");
  assert.ok(!app.$("svg.board").classList.contains("inking"), "das Zeichnen endet");
  assert.ok(app.doc.activeElement !== app.doc.body, "Fokus nicht verloren");
  esc(app);
  await waitFor(() => !app.$("#draft-bar"));
});

test("P6-B2 Selbst zeichnen: Escape beendet das Zeichnen auch mit Fokus auf der Seite", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="ink"]').click(); app.$('[data-act="ink-pen"]').click();
  app.doc.activeElement.blur();
  esc(app);
  assert.ok(!app.$("svg.board").classList.contains("inking"));
  assert.ok(app.doc.activeElement !== app.doc.body);
});

test("P6-B9 Zeitregler: der Hinweis beim Schrittwechsel wird nicht angesagt; ◀ ▶ sagen die Station an, der Regler nur über aria-valuetext", async () => {
  const l = flowLesson(); l.steps[1] = { ...l.steps[1], flow: ["a", "b"] };
  const app = await boot({ lesson: l });
  await openLesson(app);
  const lab = app.$(".scrub-label");
  assert.equal(lab.getAttribute("aria-live"), "off");
  app.$('[data-act="flow-next"]').click();
  assert.equal(lab.getAttribute("aria-live"), "polite");
  const r = app.$('[data-act="flow-scrub"]'); r.value = "2"; r.dispatchEvent(new app.win.Event("input", { bubbles: true }));
  assert.equal(lab.getAttribute("aria-live"), "off");
  assert.match(r.getAttribute("aria-valuetext"), /Station 2 von 2/);
  app.$('[data-act="flow-prev"]').click();
  assert.equal(lab.getAttribute("aria-live"), "polite");
  app.$('[data-act="next"]').click();
  await waitFor(() => app.$("h3.step-title").textContent === "Schritt 2");
  assert.equal(lab.getAttribute("aria-live"), "off");
});

test("P6-B7 Spielwiese: Texte von Claude bleiben in der englischen Oberfläche stehen; der Regler nennt die Einheit von Anfang an", async () => {
  const sample = gatedSample();
  const app = await boot({ sample, settings: { uiLanguage: "en" } });
  await waitFor(() => app.doc.documentElement.lang === "en");
  await openLesson(app);
  app.$('[data-act="playground"]').click();
  await waitFor(() => sample.calls.length === 1);
  sample.calls[0].resolve(JSON.stringify({ ...RULES, takeaway: "Fertig", inputs: [{ id: "users", label: "Notiz", min: 0, max: 10, step: 1, start: 5, unit: "Mbit/s" }], outputs: [{ id: "hosts", label: "Fertig", expr: "users*2" }] }));
  await waitFor(() => app.$(".playground .play-slider"));
  await tick(80);
  assert.match(app.$(".playground .play-slider span").textContent, /^Notiz: /);
  assert.equal(app.$(".playground input").getAttribute("aria-label"), "Notiz");
  assert.match(app.$(".play-result").textContent, /^Fertig: /);
  assert.equal(app.$(".playground input").getAttribute("aria-valuetext"), "5 Mbit/s");
  assert.match(app.$(".playground").textContent, /Remember: Fertig/);
});

test("P6-B5 Zeitregler auf einem Denkfehler-Schritt: nur das richtige Bild, nie beide zugleich", () => {
  const raw = { ...sampleLesson(), language: "de" };
  raw.steps[0] = { title: "Denkfehler", myth: true, flow: ["a", "c"], demo: null, scene: { elements: [
    { type: "box", id: "a", col: 0, row: 0, label: "Benutzer" }, { type: "box", id: "w", col: 2, row: 0, label: "Falsch", wrong: true }, { type: "box", id: "c", col: 2, row: 2, label: "Richtig" }] },
    lines: [{ text: "Viele denken: falsch.", reveal: ["a", "w"] }, { text: "Richtig ist es so.", anim: { type: "swap", hide: ["w"], show: ["c"] } }] };
  const v = validateLesson(raw); const lesson = v.lesson ?? v.value ?? v;
  const win = makeDom(); const doc = win.document; const svg = makeSvg(win); doc.body.appendChild(svg);
  const h = (tag, attrs = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, val] of Object.entries(attrs)) { if (k === "text") n.textContent = val; else if (k.startsWith("on")) n.addEventListener(k.slice(2), val); else n.setAttribute(k, val); } for (const c of kids) if (c != null) n.append(c); return n; };
  renderScene(svg, sceneOf(lesson, 0));
  revealQuiet(svg, lesson.steps[0].lines[0].reveal);
  const vis = (id) => { const c = svg.querySelector(`[data-el="${id}"]`).classList; return !c.contains("hidden") && !c.contains("gone"); };
  const scrub = scrubPart({ h }, { svg, lesson, index: () => 0, pause: () => {}, away: () => {} });
  doc.body.appendChild(scrub.el); scrub.sync(0); scrub.go(2);
  assert.deepEqual([vis("w"), vis("c")], [false, true]);
});

test("P6-E11 Selbst zeichnen: eine Notiz mit Enter landet unten links, nicht auf dem ersten Kasten, und nicht zweimal am selben Ort", async () => {
  const app = await boot();
  await openLesson(app);
  app.$('[data-act="ink"]').click(); app.$('[data-act="ink-note"]').click();
  const inp = app.$('[data-act="ink-text"]');
  const put = (t) => { inp.value = t; inp.dispatchEvent(new app.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); };
  put("eins"); put("zwei");
  const notes = app.$$("svg.board g.ink text.ink-note").map((n) => [Number(n.getAttribute("x")), Number(n.getAttribute("y"))]);
  const vb = (app.$("svg.board").getAttribute("viewBox") ?? "0 0 960 520").split(/\s+/).map(Number);
  assert.equal(notes.length, 2);
  assert.ok(notes[0][1] > vb[1] + vb[3] - 60, "unten");
  assert.ok(notes[0][0] < vb[0] + 60, "links");
  assert.notDeepEqual(notes[0], notes[1]);
});

// Kreide weicher bewegen (1.12.2026): Variante A «Weich» (Standard) und B «Im Bogen», wählbar in den Einstellungen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sampleLesson, waitFor } from "./helpers.js";
import { makeDom, makeSvg } from "./dom.js";
import { fakeDb, noWait } from "./fakes.js";
import { createNarrator } from "../src/narrate.js";
import { renderScene } from "../src/scene.js";
import { createStore, DEFAULT_SETTINGS } from "../src/store.js";
import { startApp } from "../src/app.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const ms = (v) => Number(String(v).replace("ms", ""));
function board(chalk) {
  const raw = sampleLesson(); const st = raw.steps[0];
  st.scene.elements.push({ type: "box", id: "c", col: 5, row: 3, label: "Speicher" });
  st.lines.push({ text: "Der Benutzer wartet.", language: "de", reveal: [] }, { text: "Der Speicher liegt weit weg.", language: "de", reveal: ["c"] }, { text: "Der Benutzer ist fertig.", language: "de", reveal: [] });
  const win = makeDom(), svg = makeSvg(win); win.document.body.appendChild(svg);
  const textEl = win.document.createElement("div"); win.document.body.appendChild(textEl);
  for (const l of st.lines) { const p = win.document.createElement("p"); p.textContent = l.text; textEl.appendChild(p); }
  renderScene(svg, st.scene);
  const n = createNarrator({ svg, textEl, mode: () => "story", ...(chalk === undefined ? {} : { chalk: () => chalk }) });
  n.prepare(st, st.scene.elements);
  const ptr = () => svg.querySelector("g.pointer");
  return { n, svg, ptr };
}
// Satz 0 zeigt a, Satz 1 zieht den Pfeil zu b, Satz 2 zeigt wieder a (kurzer Weg), Satz 3 c (weiter Weg).
function tour(b) {
  const hops = [];
  b.n.line(0); b.n.word(0, 1, 900); hops.push(b.ptr().style.getPropertyValue("--hop"));
  b.n.line(1); b.n.word(1, 4, 600); // b erscheint, die Kreide zieht den Pfeil nach und ruht an seinem Ende
  b.n.line(2); b.n.word(2, 1, 600); hops.push(b.ptr().style.getPropertyValue("--hop")); // kurzer Weg zurück zu a
  b.n.line(3); b.n.word(3, 1, 900); hops.push(b.ptr().style.getPropertyValue("--hop"));
  return hops.map(ms);
}

test("Standard ist «Weich»: die Dauer richtet sich nach dem Weg (0,4 bis 0,9 s), der erste Auftritt hat keinen Weg", () => {
  const b = board(undefined);
  const [first, near, far] = tour(b);
  assert.equal(b.svg.getAttribute("data-chalk"), "soft");
  assert.equal(first, 0);
  assert.ok(near >= 400 && near <= 900, `nah ${near}`); assert.ok(far >= 400 && far <= 900, `weit ${far}`);
  assert.ok(far > near, `weit ${far} > nah ${near}`);
  assert.equal(b.svg.querySelector("g.pointer .lift.lifting"), null, "kein Bogen");
  b.n.stop();
});
test("Unbekannter Wert gilt als «Weich»", () => {
  const b = board("zickzack"); tour(b);
  assert.equal(b.svg.getAttribute("data-chalk"), "soft");
  b.n.stop();
});
test("«Im Bogen»: die Kreide hebt ab (Hub nach Weglänge) und neigt sich in Fahrtrichtung", () => {
  const b = board("arc"); tour(b);
  assert.equal(b.svg.getAttribute("data-chalk"), "arc");
  const lift = b.svg.querySelector("g.pointer > g.lift");
  assert.ok(lift && lift.querySelector("g.hand rect.chalk"), "Kreide liegt in der Hub-Gruppe");
  assert.ok(lift.classList.contains("lifting"));
  const hub = Number(b.ptr().style.getPropertyValue("--lift").replace("px", ""));
  assert.ok(hub > 10 && hub <= 54, `Hub ${hub}`);
  assert.match(b.ptr().style.getPropertyValue("--tilt"), /^-?\d+(\.\d+)?deg$/);
  b.n.stop();
});
test("Antippen und Aufleuchten warten die Fahrt ab: das angetippte Element bekommt dieselbe Dauer", () => {
  const b = board("soft"); tour(b);
  const el = b.svg.querySelector('[data-el="c"]');
  assert.ok(el.classList.contains("tapped"));
  assert.match(el.style.getPropertyValue("--hop"), /^\d+ms$/);
  assert.equal(el.style.getPropertyValue("--hop"), b.ptr().style.getPropertyValue("--hop"));
  b.n.stop();
});
test("Ausserhalb des Erzählmodus gibt es keine Kreide-Variante an der Tafel", () => {
  const raw = sampleLesson(); const st = raw.steps[0];
  const win = makeDom(), svg = makeSvg(win); win.document.body.appendChild(svg);
  const textEl = win.document.createElement("div"); win.document.body.appendChild(textEl);
  renderScene(svg, st.scene);
  const n = createNarrator({ svg, textEl, mode: () => "calm", chalk: () => "arc" });
  n.prepare(st, st.scene.elements);
  assert.equal(svg.hasAttribute("data-chalk"), false);
  n.stop();
});
test("Stil: beide Varianten nur im Erzählmodus mit Bewegung; weiches Antippen; Bogen nur bei «arc»", () => {
  const guard = String.raw`@media \(prefers-reduced-motion: no-preference\) \{ :root:not\(\.calm\) svg\.board\[data-narr="story"\]`;
  assert.match(css, new RegExp(guard + String.raw`\[data-chalk\] \.pointer \{ transition: transform var\(--hop, \.5s\) cubic-bezier\(\.65, 0, \.35, 1\); \}`));
  assert.match(css, new RegExp(guard + String.raw`\[data-chalk\] \.pointer\.tap \.hand \{ animation: chalk-tap-soft \.42s ease-in-out var\(--hop, \.45s\); \}`));
  assert.match(css, new RegExp(guard + String.raw`\[data-chalk\] \.el\.tapped \{ animation: chalk-mark \.9s ease-out var\(--hop, \.4s\); \}`));
  assert.match(css, new RegExp(guard + String.raw`\[data-chalk="arc"\] \.pointer \.lift\.lifting \{ animation: chalk-lift var\(--hop, \.5s\)`));
  assert.match(css, /@keyframes chalk-tap-soft/); assert.match(css, /@keyframes chalk-lift/);
});
test("Einstellung: «Bewegung der Kreide» steht bei Stimme und Wiedergabe, Standard «Weich», die Wahl wird gespeichert und gilt in der Lektion", async () => {
  assert.equal(DEFAULT_SETTINGS.chalkMotion, "soft");
  const db = fakeDb(); db.data.set("lessons/l1", { ...sampleLesson(), id: "l1" }); db.data.set("settings/main", { voice: "off", calm: false, narration: "story" });
  const win = makeDom('<!DOCTYPE html><body><div id="app"></div></body>', { url: "https://example.test/#profil" });
  await startApp({ claude: { use: async (n) => ({ db })[n] ?? null }, document: win.document, now: () => new Date("2026-12-01T09:00:00Z"), wait: noWait, shrink: async (f) => f });
  const $ = (s) => win.document.querySelector(s);
  await waitFor(() => $("#set-chalk"));
  const sel = $("#set-chalk");
  assert.equal(sel.value, "soft"); assert.deepEqual([...sel.options].map((o) => o.value), ["soft", "arc"]);
  assert.ok($("#set-voice-group").contains(sel));
  sel.value = "arc"; sel.dispatchEvent(new win.Event("change", { bubbles: true }));
  await waitFor(() => db.data.get("settings/main").chalkMotion === "arc");
  win.location.hash = "#karte"; await waitFor(() => $('svg.map [data-id="l1"]'));
  $('svg.map [data-id="l1"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await waitFor(() => $("svg.board")?.getAttribute("data-chalk") === "arc");
});
test("Sicherung: nur erlaubte Werte für die Kreide; Englisch ist übersetzt", async () => {
  const db = fakeDb(); const store = createStore(db);
  await store.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [], settings: { chalkMotion: "<script>" } });
  assert.notEqual(db.data.get("settings/main")?.chalkMotion, "<script>");
  await store.importAll({ app: "wandtafel-lernstudio", version: 2, lessons: [], settings: { chalkMotion: "arc" } });
  assert.equal(db.data.get("settings/main").chalkMotion, "arc");
  const pats = EN_PATTERNS.map(([re, to]) => [new RegExp(re), to]);
  for (const t of ["Bewegung der Kreide (Erzählmodus)", "Weich: gerader Weg, sanft anfahren und abbremsen", "Im Bogen: hebt leicht ab, wie eine Hand"]) assert.ok(lookup(EN, pats, t), t);
});

// ---------- Nachprüfung ----------
import { pointAt } from "../src/scene.js";
test("Der Zeiger wird nicht bei jedem Zeigen neu eingehängt (sonst startet der Browser keine Fahrt, die Kreide springt)", () => {
  const st = sampleLesson().steps[0];
  const win = makeDom(), svg = makeSvg(win); win.document.body.appendChild(svg);
  renderScene(svg, st.scene);
  for (const n of svg.querySelectorAll(".hidden")) n.classList.remove("hidden");
  pointAt(svg, "a");
  const ptr = svg.querySelector("g.pointer");
  let moved = 0; const real = svg.appendChild.bind(svg); svg.appendChild = (n) => { if (n === ptr) moved++; return real(n); };
  pointAt(svg, "b"); pointAt(svg, "a");
  assert.equal(moved, 0);
  assert.equal(svg.querySelector("g.pointer"), ptr);
  assert.match(ptr.getAttribute("transform"), /translate/);
});
// Prüfung 13: Die Kreide hält seit Prüfung 11 mitten in der Fahrt an; der Bogen hält mit ihr an (statt in einem Bild abzufallen)
// und läuft nach der Pause mit dem Rest der Fahrt weiter. Ist die Fahrt schon zu Ende, bleibt kein Bogen stehen.
test("P15-N1: Pause mitten in der Drehung: die Kreide bleibt beim Winkel von vor dem Anhalten stehen und dreht danach weiter", () => {
  const b = board("soft"); tour(b);
  const rect = b.svg.querySelector("g.pointer rect.chalk"), win = b.svg.ownerDocument.defaultView;
  const real = win.getComputedStyle;
  // wie Chrome: läuft die Drehung, liefert der Stil den Zwischenwinkel; ist sie (durch narr-paused) aufgehoben, schon den Zielwinkel
  win.getComputedStyle = (el, ...r) => (el === rect ? { transform: b.svg.classList.contains("narr-paused") ? "matrix(0, 1, -1, 0, 0, 0)" : "matrix(0.809, 0.588, -0.588, 0.809, 0, 0)" } : real.call(win, el, ...r));
  try { b.n.rest(); } finally { win.getComputedStyle = real; }
  assert.equal(rect.style.transform, "matrix(0.809, 0.588, -0.588, 0.809, 0, 0)", "der gemessene Zwischenwinkel, nicht der Zielwinkel");
  b.n.resume();
  assert.match(rect.style.transform, /^rotate\(-?\d+deg\)$/, "nach der Pause zum Zielwinkel");
});
test("Pause mitten im Bogen: der Bogen hält mit der Kreide an; nach einer beendeten Fahrt bleibt keiner stehen", () => {
  const b = board("arc"); tour(b);
  const lift = b.svg.querySelector("g.pointer .lift");
  assert.ok(lift.classList.contains("lifting"));
  b.n.rest();
  assert.ok(lift.classList.contains("lifting"), "angehalten, nicht abgefallen");
  assert.ok(b.svg.classList.contains("narr-paused"));
  b.n.resume();
  const real = Date.now; Date.now = () => real() + 5000; // die Fahrt ist längst zu Ende
  try { b.n.rest(); } finally { Date.now = real; }
  assert.equal(lift.classList.contains("lifting"), false);
  b.n.stop();
});
test("Umkehr mitten in der Fahrt: die Dauer richtet sich nach dem wirklichen Standort, nicht nach dem letzten Ziel", () => {
  const b = board("soft"); const [, , far] = tour(b);
  b.n.line(4); b.n.word(4, 1, 600); // sofort zurück zu a, die Kreide ist kaum losgefahren
  const back = ms(b.ptr().style.getPropertyValue("--hop"));
  assert.ok(back < far, `zurück ${back} < weit ${far}`);
  b.n.stop();
});

// ---------- Linien schneller (1.12.2026) ----------
test("Pfeile zeichnet die Kreide zügig: Dauer nach Länge (höchstens 0,9 s), nicht mehr über den ganzen Rest des Satzes – in beiden Varianten", () => {
  for (const kind of ["soft", "arc"]) {
    const b = board(kind);
    b.n.line(0); b.n.word(0, 1, 900);
    b.n.line(1); b.n.word(1, 4, 5000); // b und der Pfeil erscheinen, der Satz dauert noch 5 s
    const arrow = b.svg.querySelector('[data-el="ab"]'), seg = arrow.querySelector("line");
    const len = Math.hypot(seg.getAttribute("x2") - seg.getAttribute("x1"), seg.getAttribute("y2") - seg.getAttribute("y1"));
    const draw = ms(arrow.style.getPropertyValue("--draw-ms")) + ms(arrow.style.getPropertyValue("--draw-wait")); // Anflug und Strich zusammen
    assert.ok(draw >= 300 && draw <= 900, `${kind}: ${draw} ms für ${Math.round(len)} px`);
    assert.equal(draw, Math.round(Math.max(300, Math.min(900, 220 + len * 1.1))), kind);
    assert.ok(b.ptr().classList.contains("writing"));
    b.n.stop();
  }
});
test("Ein sehr kurzer Rest des Satzes begrenzt den Strich weiterhin", () => {
  const b = board("soft");
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); b.n.word(1, 4, 320);
  const short = b.svg.querySelector('[data-el="ab"]');
  assert.ok(ms(short.style.getPropertyValue("--draw-ms")) + ms(short.style.getPropertyValue("--draw-wait")) <= 420);
  b.n.stop();
});

// ---------- Nachprüfung «Linien schneller» ----------
test("Der Strich wartet den Anflug der Kreide ab und endet mit ihr (sonst läuft er ihr davon)", () => {
  const b = board("soft");
  b.n.line(0); b.n.word(0, 1, 900);
  b.n.line(1); b.n.word(1, 4, 5000);
  const arrow = b.svg.querySelector('[data-el="ab"]'), seg = arrow.querySelector("line");
  const len = Math.hypot(seg.getAttribute("x2") - seg.getAttribute("x1"), seg.getAttribute("y2") - seg.getAttribute("y1"));
  const total = Math.round(Math.max(300, Math.min(900, 220 + len * 1.1)));
  assert.equal(arrow.style.getPropertyValue("--draw-wait"), "220ms");
  assert.equal(ms(arrow.style.getPropertyValue("--draw-ms")), Math.max(200, total - 220));
  assert.match(css, /svg\.board\[data-narr="story"\] \.el-arrow\.draw \.stroke \{ animation: draw var\(--draw-ms, \.6s\) linear var\(--draw-wait, 0s\) backwards(, draw-head var\(--draw-ms, \.6s\) linear var\(--draw-wait, 0s\) backwards)?; \}/); // seit Prüfung 16 mit der Pfeilspitze (draw-head)
  b.n.stop();
});

// Rahmen, Teil 2, und Pfeile über Text (Design 3.12.2026, docs/superpowers/specs/2026-12-03-rahmen-beschriftung-2-design.md).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layoutScene, renderScene, estWidth, elIdOf } from "../src/scene.js";
import { makeDom, makeSvg } from "./dom.js";

const grp = (id, col, row, colSpan, rowSpan, label) => ({ type: "group", id, col, row, colSpan, rowSpan, label });
const bx = (id, col, row, o = {}) => ({ type: "box", id, col, row, colSpan: 1, rowSpan: 1, label: id, ...o });
const byId = (l, id) => l.boxes.find((b) => b.id === id);
const titleBox = (b) => ({ x: b.title.x, y: b.title.y - 18, w: Math.min(b.title.room, estWidth(b.title.text) * 20 / 24), h: 24 });
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// ---------- 1. Innere Rahmen sind Hindernis für die äussere Beschriftung ----------
test("1A: äussere Beschriftung nur in einer Lücke ausserhalb des inneren Rahmens", () => {
  const l = layoutScene({ elements: [grp("o", 0, 0, 6, 4, "Rechenzentrum Zürich"), grp("i", 0, 0, 3, 3, "Netzwerk-Zone DMZ"), bx("p", 0, 1)] });
  const o = byId(l, "o"), i = byId(l, "i");
  assert.deepEqual([i.x, i.y, i.w, i.h], [10, 10, 466, 376], "innerer Rahmen 6 px weiter innen, wo er die Kante teilt");
  assert.equal(o.title.variant, "A");
  assert.equal(o.title.x, 476 + 16, "rechts vom inneren Rahmen");
  assert.equal(i.title.x, 10 + 16);
  assert.ok(o.title.x >= i.x + i.w, "nie innerhalb des inneren Rahmens");
});
test("1B: ohne Lücke rückt der innere Rahmen samt Inhalt 26 px nach unten; seine Beschriftung bleibt frei", () => {
  const l = layoutScene({ elements: [grp("o", 0, 0, 3, 3, "Aussen"), grp("i", 0, 0, 2, 2, "Innen"), bx("r", 0, 0), bx("q", 2, 0)] });
  const o = byId(l, "o"), i = byId(l, "i"), r = byId(l, "r"), q = byId(l, "q");
  assert.equal(o.title.variant, "B");
  assert.equal(o.title.x, 4 + 16);
  assert.deepEqual([i.x, i.y, i.w, i.h], [10, 36, 306, 220], "innerer Rahmen 26 px tiefer und niedriger");
  assert.deepEqual([r.y, r.h, q.y, q.h], [38, 80, 38, 80]);
  assert.equal(i.title.variant, "A");
  assert.equal(i.title.x, 148 + 16);
  assert.equal(i.title.y, 36 + 24, "Band des inneren Rahmens mitgerückt, 24 px unter seiner Linie");
  assert.ok(r.x >= i.x && r.y >= i.y && r.x + r.w <= i.x + i.w && r.y + r.h <= i.y + i.h, "Inhalt bleibt innen");
  for (const b of l.boxes) if (b.type !== "group") { assert.ok(!hit(titleBox(o), b), `aussen überlappt ${b.id}`); assert.ok(!hit(titleBox(i), b), `innen überlappt ${b.id}`); }
  assert.ok(!hit(titleBox(o), titleBox(i)));
  assert.ok(titleBox(o).y + titleBox(o).h <= i.y + 1, "äussere Beschriftung über der Linie des inneren Rahmens");
});

test("1B doppelt: auch der innere Rahmen braucht B – oben links in seinem Rahmen, Kästen mit gleichem Abstand wie aussen (Chrome)", () => {
  const l = layoutScene({ elements: [grp("o", 0, 0, 3, 3, "Azure Landing Zone"), grp("i", 0, 0, 2, 2, "Hub-Netz"), bx("r", 0, 0), bx("s", 1, 0), bx("q", 2, 0), bx("u", 0, 1)] });
  const o = byId(l, "o"), i = byId(l, "i");
  assert.equal(i.title.variant, "B");
  assert.equal(i.title.x, i.x + 16, "äussere Beschriftung über der inneren Linie ist kein Hindernis");
  for (const id of ["r", "s"]) assert.equal(byId(l, id).y, i.title.y + 10, `${id}: 10 px unter der Grundlinie wie bei o (28 → 38)`);
  assert.equal(byId(l, "q").y, o.title.y + 10);
  for (const b of l.boxes) if (b.type !== "group") assert.ok(!hit(titleBox(i), b), `innen überlappt ${b.id}`);
});

// ---------- 2. Linien verschachtelter Rahmen ----------
test("2: eine innere Ebene 6 px weiter innen, nur an gemeinsamen Kanten; nie auf einem Kasten", () => {
  const l = layoutScene({ elements: [grp("o", 1, 1, 3, 2, "Aussen"), grp("i", 1, 1, 2, 2, "Innen"), bx("a", 1, 1)] });
  const o = byId(l, "o"), i = byId(l, "i"), a = byId(l, "a");
  assert.deepEqual([o.x, o.y], [164, 134]);
  assert.deepEqual([i.x, i.y], [170, 140]);
  assert.equal(i.x + i.w, 480 - 4, "rechte Kante nicht gemeinsam: wie bisher");
  assert.equal(i.y + i.h, o.y + o.h - 6, "untere Kante gemeinsam");
  assert.ok(i.x < a.x && i.y < a.y, "Linie nicht auf dem Kasten");
});
test("2: zwei innere Ebenen an derselben Kante: Schritt 3 px", () => {
  const l = layoutScene({ elements: [grp("a", 0, 0, 4, 4, "A"), grp("b", 0, 0, 3, 3, "B"), grp("c", 0, 0, 2, 2, "C"), bx("k", 0, 1)] });
  assert.deepEqual(["a", "b", "c"].map((id) => byId(l, id).x), [4, 7, 10]);
  assert.ok(byId(l, "c").x < byId(l, "k").x);
});
test("2: gleiche Zellen – der spätere Rahmen ist innen, die Linien fallen nicht zusammen", () => {
  const l = layoutScene({ elements: [grp("g1", 1, 1, 2, 2, "Eins"), grp("g2", 1, 1, 2, 2, "Zwei")] });
  const a = byId(l, "g1"), b = byId(l, "g2");
  assert.deepEqual([a.x, a.w], [164, 312]);
  assert.deepEqual([b.x, b.w], [170, 300]);
});

test("2: die Beschriftung eines inneren Rahmens steht gleich weit unter seiner eigenen Linie wie aussen (Chrome: ragte über die Linie)", () => {
  const l = layoutScene({ elements: [grp("a", 0, 0, 4, 4, "Tenant"), grp("b", 0, 0, 3, 3, "Abonnement"), grp("c", 0, 0, 2, 2, "Ressourcengruppe"), bx("v", 0, 1)] });
  for (const id of ["a", "b", "c"]) { const g = byId(l, id); assert.equal(g.title.y - g.y, 24, id); }
  const n = layoutScene({ elements: [grp("o", 0, 0, 3, 3, "Aussen"), grp("i", 0, 0, 2, 2, "Innen"), bx("r", 0, 0), bx("q", 2, 0)] });
  assert.equal(byId(n, "i").title.y - byId(n, "i").y, 24, "auch nach dem Rücken in B");
});

// ---------- 3. Teilweise im Rahmen ----------
test("3: in B bleibt ein Kasten, der hinausragt, stehen und ist Hindernis", () => {
  const l = layoutScene({ elements: [grp("h", 1, 0, 4, 2, "Header"), bx("gw", 0, 0, { colSpan: 2, label: "Gateway" }), bx("m", 2, 0), bx("x", 3, 0, { colSpan: 2, label: "x-api-key" })] });
  const h = byId(l, "h"), gw = byId(l, "gw");
  assert.equal(h.title.variant, "B");
  assert.deepEqual([gw.y, gw.h], [12, 106], "ragt hinaus: bleibt stehen");
  assert.deepEqual([byId(l, "m").y, byId(l, "x").y], [38, 38]);
  assert.equal(h.title.x, 308 + 16, "erster freier Abschnitt rechts vom Kasten");
  for (const b of l.boxes) if (b.type !== "group") assert.ok(!hit(titleBox(h), b), `überlappt ${b.id}`);
});
test("Gleiche Szene, gleiches Ergebnis (verschachtelt)", () => {
  const s = { elements: [grp("o", 0, 0, 3, 3, "Aussen"), grp("i", 0, 0, 2, 2, "Innen"), bx("r", 0, 0), bx("q", 2, 0), { type: "arrow", id: "rq", from: "r", to: "q" }] };
  assert.deepEqual(layoutScene(s), layoutScene(s));
});

// ---------- 4. Pfeile unter Text ----------
const scene = () => ({ elements: [grp("g", 0, 0, 3, 2, "Zone"), bx("a", 0, 0, { sub: "Unterzeile", icon: "key" }), bx("b", 2, 1, { label: "Incidents" }),
  { type: "icon", id: "i", col: 4, row: 0, icon: "user", label: "Benutzer" }, { type: "label", id: "t", col: 4, row: 2, text: "Notiz" },
  { type: "arrow", id: "ab", from: "a", to: "b", label: "meldet" }, { type: "arrow", id: "it", from: "i", to: "t" }] });
test("4: im SVG liegen alle Pfeile vor (unter) Rahmen, Kästen, Symbolen und Texten", () => {
  const win = makeDom(), svg = makeSvg(win);
  renderScene(svg, scene());
  const order = [...svg.children].filter((n) => n.hasAttribute("data-el")).map((n) => n.getAttribute("data-el"));
  const lastArrow = Math.max(order.indexOf("ab"), order.indexOf("it"));
  for (const id of ["g", "a", "b", "i", "t"]) assert.ok(order.indexOf(id) > lastArrow, `${id} nach den Pfeilen`);
  assert.deepEqual(order.filter((id) => ["g", "a", "b", "i", "t"].includes(id)), ["g", "a", "b", "i", "t"], "übrige Reihenfolge wie bisher");
});
test("4: Pfeilbeschriftungen liegen über Kästen (Chrome, modern: «eskaliert» unter einem gefüllten Kasten); ihre Klassen folgen dem Pfeil", async () => {
  const win = makeDom(), svg = makeSvg(win);
  renderScene(svg, scene());
  const lbl = [...svg.querySelectorAll("text")].find((t) => t.textContent === "meldet");
  const all = [...svg.querySelectorAll("text")], boxTexts = ["Unterzeile", "Incidents", "Benutzer", "Notiz"].map((s) => all.findIndex((t) => t.textContent === s));
  for (const k of boxTexts) assert.ok(k >= 0 && all.indexOf(lbl) > k, "Pfeilbeschriftung nach den Texten der Kästen");
  const arrow = svg.querySelector('[data-el="ab"]'), host = lbl.closest("g.el-arrow-label");
  assert.ok(host && !arrow.contains(lbl), "eigene Ebene");
  assert.ok(host.classList.contains("hidden"));
  arrow.classList.remove("hidden"); arrow.classList.add("draw", "said");
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(!host.classList.contains("hidden") && host.classList.contains("draw") && host.classList.contains("said"));
  assert.ok(lbl.classList.contains("halo"));
});
test("4: jeder Text der Tafel trägt die Klasse halo (auch Rahmen, Unterzeile, Pfeilbeschriftung)", () => {
  const win = makeDom(), svg = makeSvg(win);
  renderScene(svg, scene());
  const texts = [...svg.querySelectorAll("[data-el] text")];
  assert.ok(texts.length >= 6);
  for (const t of texts) assert.ok(t.classList.contains("halo"), t.textContent);
});
test("4: Halo im CSS – Tafelfarbe, unter der Schrift; im Druck weiss", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const rule = /svg\.board text\.halo\s*{([^}]*)}/.exec(css)?.[1] ?? "";
  assert.match(rule, /stroke:\s*var\(--halo, var\(--surface\)\)/);
  assert.match(rule, /paint-order:\s*stroke/);
  assert.match(rule, /stroke-width:\s*4px/);
  assert.match(css, /#print-root svg\.board text[^{]*{[^}]*stroke:\s*#fff !important/);
});

// ---------- Befunde des Prüfers ----------
test("Prüfer A2: eine tiefe Verschachtelung anderswo ändert den Abstand hier nicht (Abstand je Kette)", () => {
  const base = [grp("a", 0, 0, 3, 3, "Azure Landing Zone"), grp("b", 0, 0, 2, 2, "Hub-Netz"), bx("r", 0, 0), bx("s", 1, 0), bx("q", 2, 0), bx("u", 0, 1)];
  const alone = layoutScene({ elements: base }), more = layoutScene({ elements: [...base, grp("c", 3, 1, 3, 3, "Spoke"), grp("d", 4, 2, 2, 2, "AKS"), grp("e", 5, 3, 1, 1, "Pod")] });
  for (const id of ["a", "b", "r", "s", "q", "u"]) assert.deepEqual([byId(more, id).x, byId(more, id).y, byId(more, id).w, byId(more, id).h, byId(more, id).title], [byId(alone, id).x, byId(alone, id).y, byId(alone, id).w, byId(alone, id).h, byId(alone, id).title], id);
  assert.deepEqual(["c", "d", "e"].map((id) => byId(more, id).x + byId(more, id).w), [956, 953, 950], "dort zwei Ebenen an der rechten Kante: 3 px");
});
test("Prüfer A2: bei 3 px Abstand liegt die innere Linie nach B mindestens 8 px unter der äusseren Grundlinie", () => {
  const l = layoutScene({ elements: [grp("a", 0, 0, 3, 3, "Azure Landing Zone"), grp("b", 0, 0, 3, 2, "Hub-Netz"), grp("c", 0, 0, 2, 2, "Spoke"), bx("r", 0, 0), bx("s", 1, 0), bx("q", 2, 0)] });
  const a = byId(l, "a"), b = byId(l, "b"), c = byId(l, "c");
  assert.equal(a.title.variant, "B");
  assert.ok(b.y >= a.title.y + 8, `Linie b ${b.y} vs. Grundlinie ${a.title.y}`);
  assert.ok(c.y - b.y >= 3, "Linien bleiben getrennt");
  for (const g of [b, c]) assert.equal(g.title.x, g.x + 16, `${g.id} oben links in seinem Rahmen`);
});
test("Prüfer A3/A4: Halo in der Farbe der Fläche – Vollbild auf der Seite, Tönung nur bei Kasten und Rahmen", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(/svg\.board text\.halo\s*{([^}]*)}/.exec(css)[1], /stroke:\s*var\(--halo, var\(--surface\)\)/);
  assert.match(css, /svg\.board\s*{\s*--surface:\s*var\(--board\)/);
  assert.match(css, /:root\.focus-mode svg\.board\s*{\s*--surface:\s*var\(--page\)/, "Vollbild: auch Mini-Tafeln liegen auf der Seite (Nachprüfung A6)");
  assert.match(css, /:root\.focus-mode\[data-theme="flexunite"\] svg\.board:not\(\.mini\)\s*{\s*--surface:\s*var\(--board\)/, "nur die grosse fleXunite-Tafel hat einen eigenen Verlauf");
  for (const m of css.matchAll(/svg\.board \.el-(?:box|group)\.(?:state-on|what-down|chk-bad|chk-ok)[^{]*{\s*--halo:([^}]*)}/g)) assert.doesNotMatch(m[1], /box-halo/, "getönte Füllung ist halbtransparent über der Tafel (Nachprüfung A5)");
  assert.doesNotMatch(css, /svg\.board \.el\.(what-down|chk-bad|chk-ok)[^{]*{\s*--halo/, "nicht bei Symbolen, Texten, Pfeilen");
  assert.match(css, /svg\.board \.el-box\.what-down, svg\.board \.el-box\.chk-bad, svg\.board \.el-group\.chk-bad[^{]*{\s*--halo/);
});
test("Prüfer C2: Fahren über eine Pfeilbeschriftung findet den Pfeil (data-of)", () => {
  const win = makeDom(), svg = makeSvg(win);
  renderScene(svg, scene());
  const lbl = [...svg.querySelectorAll("text")].find((t) => t.textContent === "meldet");
  assert.equal(lbl.closest("[data-of]")?.getAttribute("data-of"), "ab");
  assert.equal(elIdOf(lbl), "ab");
  assert.equal(elIdOf(svg.querySelector('[data-el="a"] text')), "a");
});

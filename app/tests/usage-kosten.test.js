// Vorschlag 3 (16.12.2026): Stückkosten in der Verbrauchsanzeige: Ø Token je Aufruf und ein von Hand eingetragener Preis.
import test from "node:test";
import assert from "node:assert/strict";
import { createUsage, PRICE_KEY, costOf } from "../src/usage.js";
import { usageBox } from "../src/usage-view.js";
import { makeDom } from "./dom.js";
import { EN, EN_PATTERNS } from "../src/i18n-en.js";
import { lookup } from "../src/i18n.js";

const memStorage = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }; };
const throwing = () => ({ getItem() { throw new Error("blockiert"); }, setItem() { throw new Error("blockiert"); }, removeItem() { throw new Error("blockiert"); } });
const at = () => new Date("2026-12-16T10:00:00");
const h = (doc) => (tag, props = {}, ...kids) => { const n = doc.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === "text") n.textContent = v; else if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : String(v)); } for (const c of kids) if (c) n.append(c); return n; };

test("summary: Ø Token je Aufruf je Funktion und gesamt", () => {
  const u = createUsage({ storage: memStorage(), now: at });
  u.record({ name: "Lektion", tier: "default", sent: 3500, recv: 3500 }); // 2000 Tokens
  u.record({ name: "Lektion", tier: "default", sent: 7000, recv: 7000 }); // 4000 Tokens
  const s = u.summary(7);
  assert.equal(s.rows[0].avg, 3000);
  assert.equal(s.total.avg, 3000);
});
test("Preis: wird auf diesem Gerät gemerkt, ungültige Werte gelten als «kein Preis», ein gesperrter Speicher stört nicht", () => {
  const st = memStorage(), u = createUsage({ storage: st, now: at });
  assert.equal(u.price(), null);
  u.setPrice(12.5); assert.equal(u.price(), 12.5); assert.equal(st.m.get(PRICE_KEY), "12.5");
  assert.equal(createUsage({ storage: st, now: at }).price(), 12.5, "bleibt nach dem Neuladen");
  for (const bad of [-1, 0, NaN, "abc", 5000, null]) { u.setPrice(bad); assert.equal(u.price(), null, `Wert ${bad}`); }
  const t = createUsage({ storage: throwing(), now: at }); t.setPrice(3); assert.equal(t.price(), 3, "wenigstens in dieser Sitzung");
});
test("costOf: Tokens mal Preis je Million", () => {
  assert.equal(costOf(2_000_000, 3), 6);
  assert.equal(costOf(1000, null), null);
});
test("Anzeige: Spalte «Ø Tokens je Aufruf»; mit Preis erscheinen Kosten und Ø je Aufruf «Lektion»; ohne Preis kein Betrag", () => {
  const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), doc = win.document;
  const u = createUsage({ storage: memStorage(), now: at });
  u.record({ name: "Lektion", tier: "default", sent: 7000, recv: 7000 }); // 4000 Tokens
  const box = usageBox({ h: h(doc), usage: u }); doc.body.append(box);
  assert.ok([...box.querySelectorAll("th")].some((t) => t.textContent === "Ø Tokens je Aufruf"));
  assert.ok(!box.querySelector("#usage-cost"), "ohne Preis kein Betrag");
  const input = box.querySelector("#usage-price"); assert.ok(input);
  input.value = "10"; input.dispatchEvent(new win.Event("change", { bubbles: true }));
  const cost = box.querySelector("#usage-cost").textContent;
  assert.equal(cost, "CHF 0.04", "4000 Tokens zu 10 Fr. je Million");
  assert.equal(box.querySelector("#usage-lesson").textContent, "CHF 0.04", "Ø je Aufruf «Lektion»");
  assert.doesNotMatch(box.querySelector("#usage-cost-box").textContent, /\.\./, "kein doppelter Punkt (C-3)");
  assert.equal(u.price(), 10);
});
test("englische Texte der neuen Zeilen sind übersetzt", () => {
  for (const t of ["Ø Tokens je Aufruf", "Preis je 1 Mio. Tokens in Franken (deine Annahme, ein Mischpreis)", "Geschätzte Kosten in diesem Zeitraum:", "Ø je Aufruf «Lektion»:", "Der Recherche-Task ist nicht eingerechnet."]) assert.ok(lookup(EN, EN_PATTERNS, t), t);
});
test("C-6: Preisfeld nimmt Komma und Punkt, sonst nur Dezimalzahlen; Kostenzeile wird angesagt und hat einen Hinweis", () => {
  const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), doc = win.document;
  const u = createUsage({ storage: memStorage(), now: at });
  u.record({ name: "Lektion", tier: "default", sent: 7000, recv: 7000 });
  const box = usageBox({ h: h(doc), usage: u }); doc.body.append(box);
  const input = box.querySelector("#usage-price");
  assert.equal(input.getAttribute("type"), "text"); assert.equal(input.getAttribute("inputmode"), "decimal");
  const hint = doc.getElementById(input.getAttribute("aria-describedby"));
  assert.ok(hint && /12,5/.test(hint.textContent), "Hinweis zur Eingabe");
  assert.equal(box.querySelector("#usage-cost-box").getAttribute("role"), "status");
  input.value = "3,5"; input.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(u.price(), 3.5); assert.equal(input.value, "3.5");
  for (const bad of ["0x10", "1e2", "Infinity", "12.5.1", "-3"]) { u.setPrice(bad); assert.equal(u.price(), null, bad); }
  u.setPrice(" 12,25 "); assert.equal(u.price(), 12.25);
  assert.ok(lookup(EN, EN_PATTERNS, hint.textContent), "Hinweis übersetzt");
});
test("Nachprüfung: ungültiger Preis bleibt stehen, Meldung statt stillem Löschen", () => {
  const win = makeDom("<!DOCTYPE html><body></body>", { url: "https://x.test/" }), doc = win.document;
  const u = createUsage({ storage: memStorage(), now: at }); u.setPrice(10);
  u.record({ name: "Lektion", tier: "default", sent: 7000, recv: 7000 });
  const box = usageBox({ h: h(doc), usage: u }); doc.body.append(box);
  const input = box.querySelector("#usage-price");
  input.value = "12.50 CHF"; input.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(u.price(), 10); assert.equal(input.getAttribute("aria-invalid"), "true");
  assert.ok(box.querySelector("#usage-cost"), "Kosten bleiben sichtbar");
  assert.match(box.textContent, /Kein gültiger Preis/);
  assert.ok(lookup(EN, EN_PATTERNS, "Kein gültiger Preis. Zum Beispiel 12.5 oder 12,5."));
  input.value = ""; input.dispatchEvent(new win.Event("change", { bubbles: true }));
  assert.equal(u.price(), null); assert.equal(input.hasAttribute("aria-invalid"), false);
});

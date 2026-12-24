// Lektion teilen (Mockup 9.12.2026, Entscheid Guy): die ganze Lektion als eine HTML-Datei, die ohne App, ohne Konto und ohne Internet läuft.
// Inhalt: Tafelbild Schritt für Schritt mit Erklärtext und Vorlesen (Browserstimme), Testfragen, Fragen zum Aufdecken, Begriffe, Quellen.
// Ohne Skript (z. B. in einer Mail-Vorschau) stehen alle Schritte untereinander; das Skript macht daraus den Player.
// Format erweiterbar: Die Daten stehen zusätzlich als JSON in der Datei (format/version, später z. B. Absender und Logo).
import { stepLabel, mainCount } from "./branch-view.js";
import { isProof } from "./schema.js";
import { hostOf } from "./lesson-links.js";
import { cleanQuiz } from "./extras.js";
import { needsCheck } from "./crosscheck-run.js"; import { judgedCount, claimCount, openCount } from "./cross-live.js";

export const SHARE_FORMAT = "wandtafel-lektion", SHARE_VERSION = 1;
const IMAGE_DATA = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const FONT_DATA = /^data:font\/woff2;base64,[A-Za-z0-9+/=]+$/;
const THEMES = ["chalk", "modern", "slate", "paper", "flexunite"];

const str = (v) => (typeof v === "string" ? v : "");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// JSON in <script type="application/json">: nichts darin kann das Element beenden oder als Markup gelten
const jsonIn = (v) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const dateOf = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().map((x, i) => (i < 2 ? String(Number(x)) : x)).join(".") : "");
const lang2 = (l) => (/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(str(l)) ? l : "");

// Eigene Unterlage (Upload/Text) oder Bilder: vor dem Teilen warnen (Mockup)
export const isOwnSource = (lesson) => lesson?.sourceType === "document";
export const imageCount = (lesson) => (lesson?.steps ?? []).filter((s) => s?.image).length;

// Quellen, die die App selbst als Beleg zeigt: öffentlich, https, nicht gesperrt
// Website-Lektion: Adressen ohne Abfrageteil und Fragment (sie können ein Freigabe-Token tragen, vgl. Prüfung 8)
const bare = (u) => { try { const x = new URL(u); x.search = ""; x.hash = ""; return x.href; } catch { return ""; } };
export const isWebsite = (lesson) => lesson?.sourceType === "website";
export const shareSources = (lesson) => (Array.isArray(lesson?.sources) ? lesson.sources : [])
  .filter((s) => s && isProof(s) && !s.blocked).slice(0, 30)
  .map((s) => { const url = isWebsite(lesson) ? bare(s.url) : s.url; return { title: str(s.title).slice(0, 150) || hostOf(url), url, host: hostOf(url), date: dateOf(str(s.date)) }; })
  .filter((s) => s.url);

// Fragen zum Aufdecken: die Karten der Lektion (ohne Wiederholungsplan, der bleibt in der App)
const sideText = (v) => str(v && typeof v === "object" ? v.text : v).trim();
export const shareCards = (lesson, list = lesson?.cards) => (Array.isArray(list) ? list : [])
  .map((c) => ({ front: sideText(c?.front).slice(0, 1000), back: sideText(c?.back).slice(0, 1000), language: lang2(c?.front?.language) }))
  .filter((c) => c.front && c.back).slice(0, 60);

// CSS der Tafel aus den Stilregeln der App: Theme-Farben (:root …) und alles, was svg.board betrifft (ohne Druck, Spickzettel, Fokus-Modus, Karten-Ansicht, Bedienung)
const SKIP = /#print-root|\.sheet\b|focus-mode|svg\.map|\.quiz|:hover|:focus|svg\.board\.mini|cursor/; // «svg.board:not(.mini)» bleibt (Verlauf von fleXunite)
export function boardCss(sheets) {
  const out = [];
  for (const sheet of sheets ?? []) {
    if (!/\/styles\.css(\?|#|$)/.test(String(sheet?.href ?? ""))) continue; // nur das eigene Stilblatt, nichts von Erweiterungen oder der Host-Seite
    let rules; try { rules = sheet.cssRules ?? []; } catch { continue; } // fremde Stilblätter lassen sich nicht lesen
    for (const r of rules) {
      const sel = str(r.selectorText);
      if (!sel) continue;
      // Selektorliste einzeln: «… svg.board:not(.mini), … svg.map» behält den Teil für die Tafel
      const parts = sel.split(/,(?![^(]*\))/).map((x) => x.trim()), keep = parts.filter((x) => /svg\.board/.test(x) && !SKIP.test(x));
      if (keep.length) { out.push(keep.length === parts.length ? r.cssText : `${keep.join(", ")} { ${r.style?.cssText ?? ""} }`); continue; }
      // Farben des Designs: Regeln nur für :root selbst, nur Variablen und color-scheme
      if (/^:root/.test(sel) && !/\s(?![^(]*\))/.test(sel.replace(/,\s*/g, ",")) && Array.from({ length: r.style?.length ?? 0 }, (_, k) => r.style[k]).every((p) => p.startsWith("--") || p === "color-scheme")) out.push(r.cssText);
    }
  }
  return out.join("\n").replace(/<\/style/gi, "<\\/style");
}

// Was die Datei enthält (für den Kasten in der App und für Tests)
export function shareInfo(lesson, extras, cards) {
  return { steps: (lesson?.steps ?? []).length, quiz: cleanQuiz(extras?.quiz).length, cards: shareCards(lesson, cards).length, branches: (lesson?.steps ?? []).filter((s) => s?.branch).length, website: isWebsite(lesson), terms: (lesson?.terms ?? []).length, sources: shareSources(lesson).length,
    images: imageCount(lesson), own: isOwnSource(lesson), notes: (extras?.notes ?? []).filter((n) => str(n?.question) && str(n?.answer)).length };
}

export const DEFAULT_LABELS = { shared: "Geteilte Lektion", offline: "Läuft ohne App und ohne Internet", step: "Schritt", back: "Zurück", next: "Weiter", play: "Vorlesen", stop: "Anhalten",
  test: "Teste dich", testHint: "Erst selbst überlegen, dann wählen.", question: "Frage", of: "von", right: "Richtig.", wrong: "Nicht ganz.", nextQuestion: "Nächste Frage", solution: "Lösung zeigen", restart: "Nochmals von vorn",
  cards: "Fragen zum Aufdecken", terms: "Begriffe", sources: "Quellen", notes: "Notizen", asOf: "Stand", sharedAt: "Geteilt am", made: "Erstellt mit Wandtafel Lernstudio",
  appOnly: "Karteikarten mit Wiederholungsplan und Lernstand gibt es nur in der App.", imageLeft: "Bild weggelassen", board: "Tafelbild", steps: "Schritte",
  unchecked: "Recherchiert · nicht gegengeprüft", partly: "Recherchiert · {n} von {m} geprüft",
  unproven: "Recherchiert · {n} nicht belegt",
  researched: "Recherchiert", own: "Eigene Unterlage", web: "Aus Website (ungeprüft)", quick: "Schnellversion", sourcesN: "Quellen" };
const dateFor = (iso, lang) => (lang === "en" && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : dateOf(iso)); // Englisch: 2026-12-09 statt 9.12.2026

function badgeOf(lesson, L, nSources) {
  if (isOwnSource(lesson)) return L.own;
  if (lesson?.sourceType === "website") return L.web;
  if (lesson?.status === "researched") { // offene Aussagen: die Datei sagt es (Entscheid Guy, 24.12.2026)
    const done = judgedCount(lesson), part = () => L.partly.replace("{n}", done).replace("{m}", claimCount(lesson));
    const bad = openCount(lesson);
    const word = !needsCheck(lesson) ? (bad ? L.unproven.replace("{n}", bad) : L.researched) : done ? part() : L.unchecked;
    return nSources ? `${word} · ${L.sourcesN}: ${nSources}` : word;
  }
  return L.quick;
}

// Die Datei. svgs[i]: fertig gezeichnetes Tafelbild des Schritts (Markup aus der App) oder ""; images: assetId → data:-Adresse.
export function shareHtml({ lesson, extras = null, cards: cardList, svgs = [], theme = "chalk", lang = "de", labels = {}, css = "", font = "", images = new Map(), withImages = true, withNotes = false, sharedAt = "" }) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const steps = Array.isArray(lesson?.steps) ? lesson.steps : [];
  const quiz = cleanQuiz(extras?.quiz), cards = shareCards(lesson, cardList), sources = shareSources(lesson);
  const terms = (lesson?.terms ?? []).map((t) => ({ term: str(t?.term), hint: str(t?.hint) })).filter((t) => t.term);
  const notes = withNotes ? (extras?.notes ?? []).map((n) => ({ q: str(n?.question), a: str(n?.answer) })).filter((n) => n.q && n.a) : [];
  const th = THEMES.includes(theme) ? theme : "chalk";
  const contentLang = lang2(lesson?.language) || "de";
  const data = { format: SHARE_FORMAT, version: SHARE_VERSION, title: str(lesson?.title), language: contentLang, sharedAt: str(sharedAt),
    labels: { step: L.step, play: L.play, stop: L.stop, right: L.right, wrong: L.wrong, question: L.question, of: L.of, next: L.nextQuestion, restart: L.restart }, main: mainCount(lesson), // Zähler wie in der App: Abzweigungen zählen nicht mit
    steps: steps.map((s, i) => ({ label: stepLabel(lesson, i), title: str(s?.title), lines: (s?.lines ?? []).map((l) => ({ language: lang2(l?.language) || contentLang, reveal: (Array.isArray(l?.reveal) ? l.reveal : []).map(String).slice(0, 40), focus: str(l?.focus) })) })) };
  const out = [`<!DOCTYPE html><html lang="${lang === "en" ? "en" : "de"}" data-theme="${th}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`,
    // Keine Verbindungen nach aussen: nur eingebettete Bilder, Schrift, Stile und das eine Skript
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src '${PLAYER_HASH}'; base-uri 'none'; form-action 'none'">`,
    `<meta name="generator" content="Wandtafel Lernstudio"><title>${esc(str(lesson?.title))}</title>`,
    font && FONT_DATA.test(font) && th === "chalk" ? `<style>@font-face{font-family:"Caveat";font-weight:400 700;font-display:swap;src:url(${font}) format("woff2")}</style>` : "",
    `<style>${css}\n${FILE_CSS}</style></head><body>`,
    `<main class="sx"><div class="sx-top"><span><b>${esc(L.shared)}</b> · Wandtafel Lernstudio</span><span class="sx-pill">${esc(L.offline)}</span></div>`,
    `<div class="frame"><h1 class="hand" lang="${contentLang}" translate="no">${esc(str(lesson?.title))}</h1>`,
    `<div class="sx-meta"><span class="badge">${esc(badgeOf(lesson, L, sources.length))}</span>${dateOf(str(lesson?.asOf)) ? `<span class="meta">${esc(L.asOf)} ${dateFor(lesson.asOf, lang)}</span>` : ""}</div>`,
    `<div class="sx-bar" hidden><span class="sx-count" aria-live="polite"></span><button type="button" data-sx="prev">${esc(L.back)}</button><button type="button" class="play" data-sx="play" hidden><span aria-hidden="true">▶ </span><span>${esc(L.play)}</span></button><button type="button" data-sx="next">${esc(L.next)}</button></div>`,
    `<nav class="sx-steps" aria-label="${esc(L.steps)}" hidden>${steps.map((s, i) => `<button type="button" data-i="${i}">${esc(stepLabel(lesson, i))} ${esc(str(s?.title))}</button>`).join("")}</nav>`];
  steps.forEach((s, i) => {
    let pic = "";
    if (s?.image) {
      const src = withImages ? images.get(s.image.assetId) : "";
      const spots = withImages ? (Array.isArray(s.image.spots) ? s.image.spots : []).filter((x) => str(x?.label)).slice(0, 20) : []; // ohne Bild auch ohne seine Markierungen
      pic = (src && IMAGE_DATA.test(src) ? `<img class="sx-img" src="${src}" alt="${esc(str(s.image.alt) || str(s.title))}">` : `<p class="meta sx-noimg">${esc(L.imageLeft)}</p>`)
        + (spots.length ? `<ul class="sx-spots" lang="${contentLang}" translate="no">${spots.map((x) => `<li><strong>${esc(str(x.label))}</strong>${str(x.text) ? ": " + esc(str(x.text)) : ""}</li>`).join("")}</ul>` : "");
    } else if (svgs[i]) pic = String(svgs[i]);
    out.push(`<section class="sx-step" data-step="${i}"><h2 class="sx-h" lang="${contentLang}" translate="no">${esc(stepLabel(lesson, i))} ${esc(str(s?.title))}</h2>`,
      pic ? (s?.image ? `<div class="boardwrap sx-picture">${pic}</div>` : `<div class="boardwrap" role="img" tabindex="0" aria-label="${esc(L.board)}: ${esc(str(s?.title))}">${pic}</div>`) : "", // Bild: Alt-Text zählt, nicht «Tafelbild»
      `<div class="sx-text">${(s?.lines ?? []).map((l) => `<p lang="${esc(lang2(l?.language) || contentLang)}" translate="no">${esc(str(l?.text))}</p>`).join("")}</div>`,
      s?.warn ? `<p class="meta sx-warn" lang="${esc(lang2(s.warnLang) || contentLang)}">${esc(str(s.warn))}</p>` : "", "</section>"); // nur zum Lesen
  });
  out.push("</div>");
  if (quiz.length) {
    out.push(`<section class="sx-card sx-quiz"><h2>${esc(L.test)}</h2><p class="meta">${esc(L.testHint)}</p>`);
    quiz.forEach((q, k) => out.push(`<div class="sx-q" data-q="${k}" data-correct="${q.correct}"><p class="mc-q" lang="${contentLang}" translate="no">${esc(L.question)} ${k + 1}: ${esc(q.q)}</p><div class="mc-options">${q.options.map((o, j) => `<button type="button" class="mc-option" data-k="${j}" lang="${contentLang}" translate="no">${esc(o)}</button>`).join("")}</div>`
      + `<p class="mc-why" aria-live="polite"></p><details class="sx-sol"><summary>${esc(L.solution)}</summary><p lang="${contentLang}" translate="no">${esc(q.options[q.correct])}${q.why ? ". " + esc(q.why) : ""}</p></details>`
      + `<template class="sx-why">${esc(q.why)}</template></div>`));
    out.push(`<div class="sx-qbar" hidden><button type="button" data-sx="nextq">${esc(L.nextQuestion)}</button></div></section>`);
  }
  if (cards.length) out.push(`<section class="sx-card"><h2>${esc(L.cards)}</h2><div class="sx-flip">${cards.map((c) => `<details lang="${c.language || contentLang}" translate="no"><summary>${esc(c.front)}</summary><p>${esc(c.back)}</p></details>`).join("")}</div></section>`);
  if (terms.length) out.push(`<section class="sx-card"><h2>${esc(L.terms)}</h2><dl lang="${contentLang}" translate="no">${terms.map((t) => `<dt>${esc(t.term)}</dt><dd>${esc(t.hint)}</dd>`).join("")}</dl></section>`);
  if (notes.length) out.push(`<section class="sx-card"><h2>${esc(L.notes)}</h2>${notes.map((n) => `<p class="meta" translate="no">${esc(n.q)}</p><p translate="no">${esc(n.a)}</p>`).join("")}</section>`);
  if (sources.length) out.push(`<section class="sx-card sx-src"><h2>${esc(L.sources)}</h2><ul>${sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a> · ${esc(s.host)}${s.date ? " · " + esc(s.date) : ""}</li>`).join("")}</ul></section>`);
  out.push(`<p class="sx-foot">${dateOf(str(sharedAt)) ? `${esc(L.sharedAt)} ${dateFor(sharedAt, lang)} · ` : ""}${esc(L.made)} · ${esc(L.appOnly)}</p></main>`,
    `<script type="application/json" id="sx-data">${jsonIn(data)}</script>`,
    `<script>${PLAYER_JS}</script></body></html>`);
  return out.join("");
}

// Das Skript der Datei, wie es eingebettet wird (sein Hash steht in der Schutzregel)
export const PLAYER_JS = `(${player.toString()})();`;
export const PLAYER_HASH = "sha256-" + sha256b64(PLAYER_JS);

// SHA-256 (FIPS 180-4) als Base64, ohne crypto.subtle: der Hash für die Schutzregel steht damit auch in Fenstern ohne sicheren Kontext fest
export function sha256b64(text) {
  const K = [], H = [], isPrime = (n) => { for (let f = 2; f * f <= n; f++) if (n % f === 0) return false; return true; }, frac = (x) => ((x - Math.floor(x)) * 4294967296) >>> 0;
  for (let n = 2, k = 0; k < 64; n++) if (isPrime(n)) { if (k < 8) H[k] = frac(Math.sqrt(n)); K[k++] = frac(Math.cbrt(n)); }
  const bytes = [...new TextEncoder().encode(text)], bits = bytes.length * 8;
  bytes.push(0x80); while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bits >>> (i * 8)) & 0xff);
  const r = (x, n) => (x >>> n) | (x << (32 - n)), w = new Array(64);
  for (let o = 0; o < bytes.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = ((bytes[o + 4 * i] << 24) | (bytes[o + 4 * i + 1] << 16) | (bytes[o + 4 * i + 2] << 8) | bytes[o + 4 * i + 3]) >>> 0;
    for (let i = 16; i < 64; i++) { const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0; }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
  }
  const out = H.flatMap((v) => [v >>> 24, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; let b64 = "";
  for (let i = 0; i < out.length; i += 3) { const n = (out[i] << 16) | ((out[i + 1] ?? 0) << 8) | (out[i + 2] ?? 0); b64 += A[n >> 18] + A[(n >> 12) & 63] + (i + 1 < out.length ? A[(n >> 6) & 63] : "=") + (i + 2 < out.length ? A[n & 63] : "="); }
  return b64;
}


// Dateiname aus dem Titel: nur Kleinbuchstaben, Ziffern und Bindestriche
export const shareFilename = (title) => `lektion-${String(title ?? "").toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "wandtafel"}.html`;

// Das Skript in der Datei (läuft beim Empfänger, ohne App). Nur textContent und Klassen, keine Selektoren aus den Daten.
/* eslint-disable no-undef */
function player() {
  const doc = document, D = JSON.parse(doc.getElementById("sx-data").textContent), Lb = D.labels;
  const sections = [...doc.querySelectorAll(".sx-step")], bar = doc.querySelector(".sx-bar"), nav = doc.querySelector(".sx-steps");
  const count = bar.querySelector(".sx-count"), playBtn = bar.querySelector('[data-sx="play"]'), chips = [...nav.querySelectorAll("button")];
  const prevBtn = bar.querySelector('[data-sx="prev"]'), nextBtn = bar.querySelector('[data-sx="next"]');
  const playIcon = playBtn.firstElementChild, playText = playBtn.lastElementChild;
  const synth = window.speechSynthesis, canSpeak = !!synth && typeof window.SpeechSynthesisUtterance === "function";
  let cur = 0, line = -1, speaking = false, run = 0;
  const els = (svg) => (svg ? [...svg.querySelectorAll("[data-el], [data-of]")] : []), idOf = (n) => n.getAttribute("data-el") ?? n.getAttribute("data-of"); // data-of: Beschriftung eines Pfeils
  const ofIds = (svg, ids) => els(svg).filter((n) => ids.includes(idOf(n)));
  const lit = (svg, id) => { for (const n of els(svg)) n.classList.toggle("lit", !!id && idOf(n) === id); };
  const texts = (i) => [...sections[i].querySelectorAll(".sx-text p")];
  // Ganzen Schritt zeigen (Lesen im eigenen Tempo)
  const full = (i) => { if (!sections[i]) return; const svg = sections[i].querySelector("svg"); const lines = D.steps[i]?.lines ?? [];
    for (const n of ofIds(svg, lines.flatMap((l) => l.reveal))) n.classList.remove("hidden"); lit(svg, ""); for (const p of texts(i)) p.classList.remove("now", "later"); };
  // Satz k: was die Sätze danach aufdecken, bleibt noch verborgen
  const upTo = (i, k) => { const svg = sections[i].querySelector("svg"); const lines = D.steps[i]?.lines ?? [];
    const shown = lines.slice(0, k + 1).flatMap((l) => l.reveal), later = lines.slice(k + 1).flatMap((l) => l.reveal).filter((id) => !shown.includes(id));
    for (const n of ofIds(svg, shown)) n.classList.remove("hidden"); for (const n of ofIds(svg, later)) n.classList.add("hidden");
    lit(svg, lines[k]?.focus || ""); texts(i).forEach((p, j) => { p.classList.toggle("now", j === k); p.classList.toggle("later", j > k); }); };
  const show = (i) => {
    cur = Math.max(0, Math.min(sections.length - 1, i)); line = -1;
    sections.forEach((s, j) => { s.hidden = j !== cur; });
    // Leiste unter das Bild, Schritt-Knöpfe unter den Text; der Fokus bleibt auf dem Knopf, der ihn hatte (Prüfung: sonst landet er auf body)
    const had = doc.activeElement, wrap = sections[cur].querySelector(".boardwrap");
    (wrap ?? sections[cur].querySelector(".sx-h")).after(bar); sections[cur].querySelector(".sx-text").after(nav);
    if (had && had !== doc.activeElement && (bar.contains(had) || nav.contains(had))) had.focus({ preventScroll: true });
    chips.forEach((c, j) => { if (j === cur) c.setAttribute("aria-current", "step"); else c.removeAttribute("aria-current"); });
    prevBtn.setAttribute("aria-disabled", String(cur === 0)); nextBtn.setAttribute("aria-disabled", String(cur === sections.length - 1));
    const st = D.steps[cur] ?? {};
    count.textContent = `${Lb.step} ${st.label ?? cur + 1} / ${D.main || sections.length}${st.title ? " · " + st.title : ""}`;
    full(cur);
  };
  const setPlay = (on) => { playIcon.textContent = on ? "■ " : "▶ "; playText.textContent = on ? Lb.stop : Lb.play; };
  // Anhalten zeigt den Schritt wieder ganz (auch nach einem Fehler der Browserstimme)
  const stop = () => { run++; const was = speaking; speaking = false; if (canSpeak) synth.cancel(); setPlay(false); if (was) full(cur); };
  const say = (my) => {
    if (my !== run) return;
    const lines = D.steps[cur]?.lines ?? [];
    if (line + 1 >= lines.length) { if (cur + 1 < sections.length) { show(cur + 1); return say(my); } return stop(); }
    line++; upTo(cur, line);
    const u = new window.SpeechSynthesisUtterance(texts(cur)[line]?.textContent ?? ""); u.lang = lines[line].language || D.language;
    const v = synth.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith(u.lang.slice(0, 2).toLowerCase())); if (v) u.voice = v;
    u.onend = () => setTimeout(() => say(my), 350); u.onerror = () => { if (my === run) stop(); };
    synth.speak(u);
  };
  doc.querySelector(".sx")?.classList.add("sx-js"); bar.hidden = false; nav.hidden = false;
  if (canSpeak) playBtn.hidden = false;
  playBtn.addEventListener("click", () => { if (speaking) return stop(); speaking = true; const my = ++run; setPlay(true); line = -1; say(my); });
  prevBtn.addEventListener("click", () => { stop(); show(cur - 1); });
  nextBtn.addEventListener("click", () => { stop(); show(cur + 1); });
  chips.forEach((c, j) => c.addEventListener("click", () => { stop(); show(j); }));
  // Pfeiltasten nur ohne Zusatztaste und nur, wenn der Fokus nirgends oder im Player liegt
  const frame = doc.querySelector(".frame");
  doc.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    const at = doc.activeElement; if (at && at !== doc.body && !frame?.contains(at)) return;
    stop(); show(cur + (e.key === "ArrowRight" ? 1 : -1));
  });
  if (sections.length) show(0);
  // Drucken: alle Schritte ganz, Lösungen und Antworten aufgeklappt; danach wie vorher
  let opened = [];
  window.addEventListener("beforeprint", () => { stop(); sections.forEach((_, i) => full(i)); opened = [...doc.querySelectorAll("details:not([open])")]; for (const d of opened) d.open = true; });
  window.addEventListener("afterprint", () => { for (const d of opened) d.open = false; opened = []; });
  // Testfragen: eine nach der anderen, Rückmeldung sofort (ohne Punkte)
  const qs = [...doc.querySelectorAll(".sx-q")], qbar = doc.querySelector(".sx-qbar"), qBtn = qbar?.querySelector("button");
  let q = 0;
  const showQ = (k) => { q = k; qs.forEach((x, j) => { x.hidden = j !== k; }); if (qbar) qbar.hidden = true; };
  for (const x of qs) {
    const right = Number(x.getAttribute("data-correct")), why = x.querySelector(".sx-why")?.content?.textContent ?? "", res = x.querySelector(".mc-why");
    const head = x.querySelector(".mc-q"); head.textContent = head.textContent.replace(/^[^:]*:\s*/, ""); head.before(Object.assign(doc.createElement("p"), { className: "meta", textContent: `${Lb.question} ${qs.indexOf(x) + 1} ${Lb.of} ${qs.length}` }));
    for (const b of x.querySelectorAll(".mc-option")) b.addEventListener("click", () => {
      const k = Number(b.getAttribute("data-k")), ok = k === right;
      b.setAttribute("data-state", ok ? "right" : "wrong");
      res.textContent = (ok ? Lb.right : Lb.wrong) + (ok && why ? " " + why : "");
      if (ok) { for (const o of x.querySelectorAll(".mc-option")) o.disabled = true; if (qbar) { qBtn.textContent = q === qs.length - 1 ? Lb.restart : Lb.next; qbar.hidden = false; qBtn.focus(); } }
    });
  }
  if (qBtn) qBtn.addEventListener("click", () => { const nx = (q + 1) % qs.length; if (nx === 0) for (const x of qs) { for (const o of x.querySelectorAll(".mc-option")) { o.disabled = false; o.removeAttribute("data-state"); } x.querySelector(".mc-why").textContent = ""; } showQ(nx); qs[nx].querySelector(".mc-option")?.focus(); });
  if (qs.length) showQ(0);
}
/* eslint-enable no-undef */

// Eigene Stile der Datei (Seite, Leiste, Karten); Farben aus den Variablen des Designs
const FILE_CSS = `*{box-sizing:border-box}body{margin:0;background:var(--page,#1d2a21);color:var(--chalk,#F1EFE8);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
.hand{font-family:var(--hand-font,system-ui)}.meta{font-size:13px;color:var(--chalk-dim);margin:2px 0 6px}
button{font:inherit;color:inherit;background:transparent;border:1px solid var(--line);border-radius:8px;padding:6px 12px;cursor:pointer}button:focus-visible,summary:focus-visible,a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.sx{max-width:980px;margin:0 auto;padding:18px 18px 40px}.sx-top{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13px;color:var(--chalk-dim);margin:0 0 10px}.sx-top b{color:var(--chalk);font-weight:600}
.sx-pill{border:1px solid var(--line);border-radius:999px;padding:2px 10px;font-size:12px;white-space:nowrap}
.frame{background:var(--board);border:var(--frame-width,0) solid var(--wood);border-radius:14px;padding:14px 18px;box-shadow:var(--shadow,none)}.frame h1{font-size:30px;margin:0;font-weight:700}
.badge{font-size:12px;background:var(--accent);color:var(--accent-ink);padding:2px 10px;border-radius:6px;white-space:nowrap}.sx-meta{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:4px 0 10px}
.sx-step+.sx-step{border-top:1px solid var(--line);margin-top:14px;padding-top:10px}.sx-step[hidden]{display:none}.sx-js .sx-sol{display:none}.sx-text,.sx-card,.sx-h,.sx-steps button,.sx-spots,.frame h1,.sx-count{overflow-wrap:anywhere}.sx-js .sx-h{display:none}.sx-js .sx-step+.sx-step{border-top:0;margin-top:0;padding-top:0}.sx-h{font-size:18px;margin:6px 0}
.boardwrap{overflow-x:auto}svg.board{width:100%;height:auto;display:block}.sx-img{max-width:100%;height:auto;display:block;border-radius:8px;margin:6px auto}.sx-spots{margin:6px 0;padding-left:1.2em}
.sx-bar{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin:10px 0 0}.sx-bar[hidden],.sx-steps[hidden]{display:none}.sx-bar .play{background:var(--accent);color:var(--accent-ink);border-color:var(--accent);font-weight:600;padding:8px 20px;border-radius:999px}
.sx-count{font-size:13px;color:var(--chalk-dim);margin-right:auto}.sx-steps{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 0}.sx-steps button{font-size:13px;padding:3px 10px;border-radius:999px}[aria-disabled="true"]{opacity:.45}
.sx-steps button[aria-current]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.sx-text{margin:12px 0 0;font-size:18px}.sx-text p{margin:4px 0}.sx-text p.later{color:var(--chalk-dim)}.sx-text p.now{color:var(--chalk);font-weight:500}
.sx-card{background:var(--board);border:1px solid var(--line);border-radius:14px;padding:14px 18px;margin:16px 0 0}.sx-card h2{font-size:19px;margin:0 0 8px}.sx-q[hidden],.sx-qbar[hidden]{display:none}
.mc-q{font-size:21px;margin:4px 0 10px}.mc-options{display:grid;gap:8px;margin:0 0 10px}.mc-option{text-align:left;padding:10px 14px;white-space:normal}
.mc-option[data-state="right"]{border-color:#7CC08A;box-shadow:inset 4px 0 0 #7CC08A}.mc-option[data-state="right"]::after{content:" ✓"}.mc-option[data-state="wrong"]{border-color:var(--warn,#E07A6A);box-shadow:inset 4px 0 0 var(--warn,#E07A6A)}
.mc-why{color:var(--chalk-dim);min-height:1.4em}.sx-flip{display:grid;gap:8px}.sx-flip details{border:1px solid var(--line);border-radius:10px;padding:8px 12px}.sx-flip summary{cursor:pointer}.sx-flip details p{margin:6px 0 0;color:var(--accent)}
dt{font-weight:600}dd{margin:0 0 .4em 1em}.sx-src li{margin:4px 0}.sx-src a{color:var(--accent)}.sx-foot{font-size:13px;color:var(--chalk-dim);margin:18px 0 0;text-align:center}
@media (max-width:600px){.sx{padding:10px}.frame{padding:10px}.frame h1{font-size:24px}.sx-text{font-size:16px}.sx-top span:last-child{display:none}.sx-bar{flex-wrap:wrap;justify-content:center}.sx-count{flex-basis:100%;text-align:center;margin:0}svg.board{min-width:640px}}
@media print{.sx-bar,.sx-steps,.sx-qbar,.sx-pill{display:none!important}.sx-step[hidden],.sx-q[hidden]{display:block!important}.sx-js .sx-h{display:block!important}
body,.frame,.sx-card{background:#fff!important;color:#000!important;box-shadow:none!important}.frame{border:1px solid #999!important}.meta,.sx-foot,.mc-why,.sx-text p.later,.sx-top,.sx-top b{color:#444!important}.sx-text p,.sx-text p.now{color:#000!important}.sx-js .sx-sol{display:block!important}.sx-src a,.sx-flip details p{color:#000!important}.badge{background:#fff!important;color:#000!important;border:1px solid #000}
svg.board{background:#fff!important}svg.board rect{fill:none!important}svg.board rect,svg.board path,svg.board line,svg.board circle,svg.board ellipse,svg.board polyline,svg.board polygon,svg.board .icon *{stroke:#000!important}svg.board text{fill:#000!important;stroke:#fff!important}}`;

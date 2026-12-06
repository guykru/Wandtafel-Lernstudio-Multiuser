// Propaganda und Desinformation aus der Recherche fernhalten (Wunsch Guy, 6.12.2026):
// feste Sperrliste, eigene Listen aus den Einstellungen, Ampel je Schritt und Quelle, Protokoll der ausgeschlossenen Quellen.
// Hängt von keiner anderen Datei ab (schema.js nutzt die Sperrliste).

// Staatlich gelenkte Propaganda-Medien und bekannte Desinformationsseiten: zählen nie als Beleg, was immer der Task einträgt.
// Bewusst kurz und eindeutig; alles Weitere gehört in die eigene Liste «Nie verwenden» (Einstellungen).
export const PROPAGANDA = [
  // Russland (staatlich gelenkt oder sanktioniert)
  "rt.com", "russiatoday.com", "sputniknews.com", "sputnikglobe.com", "snanews.de", "ria.ru", "tass.com", "tass.ru", "vesti.ru", "1tv.ru", "ntv.ru", "ren.tv", "tvzvezda.ru",
  "tsargrad.tv", "southfront.org", "southfront.press", "news-front.info", "news-front.su", "strategic-culture.org", "strategic-culture.su", "katehon.com", "geopolitica.ru",
  "journal-neo.org", "journal-neo.su", "orientalreview.org", "orientalreview.su", "inforos.ru", "riafan.ru", "rubaltic.ru", "voiceofeurope.com",
  // China, Iran, Nordkorea (Staatsmedien)
  "globaltimes.cn", "cgtn.com", "chinadaily.com.cn", "xinhuanet.com", "news.cn", "people.cn", "presstv.ir", "presstv.co.uk", "kcna.kp",
  // Bekannte Desinformations- und Verschwörungsseiten
  "infowars.com", "naturalnews.com", "globalresearch.ca", "thegatewaypundit.com", "veteranstoday.com", "beforeitsnews.com", "newspunch.com", "thepeoplesvoice.tv",
  "principia-scientific.com", "principia-scientific.org", "kla.tv", "compact-online.de", "pi-news.net", "anonymousnews.org", "report24.news", "uncutnews.ch", "auf1.tv",
  "wochenblick.at", "legitim.ch", "kenfm.de", "apolut.net"
];

const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
export const MAX_HOSTS = 50;
const SUFFIX = /^(?:co|com|org|net|ac|gov|edu|gv|or)\.[a-z]{2}$/;
// Sammeldienste mit vielen fremden Autoren: als Ganzes nie «immer vertrauen»
const SHARED = ["github.io", "blogspot.com", "wordpress.com", "medium.com", "substack.com", "youtube.com", "facebook.com", "x.com", "twitter.com", "linkedin.com", "tiktok.com", "telegram.org", "t.me"];
// Eigene Liste aus einem Textfeld: eine Adresse pro Zeile (auch mit Komma oder Leerzeichen getrennt, mit https:// oder Pfad). Nur gültige Hostnamen, ohne «www.».
export function parseHosts(text) {
  const out = [];
  for (const raw of (Array.isArray(text) ? text.join("\n") : String(text ?? "")).slice(0, 8000).split(/[\s,;]+/)) {
    const host = raw.toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/+/, "").replace(/^[^@/]*@/, "").split(/[/?#:]/)[0].replace(/^www\./, "").replace(/\.+$/, "");
    if (HOST.test(host) && !SUFFIX.test(host) && !out.includes(host)) out.push(host); // «co.uk» allein träfe jede Seite des Landes
    if (out.length >= MAX_HOSTS) break;
  }
  return out;
}

const under = (host, list) => list.some((b) => host === b || host.endsWith(`.${b}`));
const hostOf = (u) => { try { return new URL(String(u)).hostname.toLowerCase().replace(/\.+$/, ""); } catch { return ""; } };
let own = { block: [], trust: [] };
// Die eigenen Listen gelten für die ganze App (gesetzt, sobald die Einstellungen gelesen oder gespeichert sind). Steht eine Adresse in beiden, gilt «Nie verwenden».
export function setOwnLists(settings) {
  const block = parseHosts(settings?.blockHosts);
  own = { block, trust: parseHosts(settings?.trustHosts).filter((h) => !under(h, block) && !under(h, PROPAGANDA) && !SHARED.includes(h)) };
  return own;
}
export const ownLists = () => ({ block: [...own.block], trust: [...own.trust] });
export const propagandaHost = (host) => under(String(host ?? ""), PROPAGANDA);
export const ownBlockedHost = (host) => under(String(host ?? ""), own.block);
export const trustedUrl = (url) => { const h = hostOf(url); return !!h && under(h, own.trust); };
// Warum eine gesperrte Adresse nicht zählt: "own" (eigene Liste), "propaganda" (feste Liste), sonst "forum" (Mitmach-Lexikon, Forum, Frage-Antwort-Seite).
export const blockKind = (url) => { const h = hostOf(url); return ownBlockedHost(h) ? "own" : propagandaHost(h) ? "propaganda" : "forum"; };
export const BLOCK_TEXT = { own: "kein Beleg: deine Sperrliste", propaganda: "kein Beleg: Propaganda-Sperrliste", forum: "kein Beleg" };

// Herausgeber einer Adresse, grob: die letzten zwei Namensteile (drei bei «co.uk», «com.au» usw.). Zwei Seiten desselben Herausgebers sind nicht unabhängig.
const SECOND = ["co", "com", "org", "net", "ac", "gov", "edu", "gv", "or"];
export function siteOf(url) {
  const parts = hostOf(url).replace(/^www\./, "").split(".").filter(Boolean);
  if (parts.length <= 2) return parts.join(".");
  return parts.slice(parts[parts.length - 1].length === 2 && SECOND.includes(parts[parts.length - 2]) ? -3 : -2).join(".");
}

// Ampel je Schritt. sources: nur Quellen, die als Beleg zählen (schema.js: proves). counted: Indizes der gezählten Schritte (ab 0).
// Grün («belegt»): zwei voneinander unabhängige Quellen, oder die Primärquelle (Hersteller, Norm, Behörde, Wissenschaft) bei einem Thema, das nicht umstritten ist.
// Gelb («unsicher»): nur eine Quelle bzw. nur ein Herausgeber. Rot («nicht belegt»): keine.
export function stepLevels(sources, counted, { contested = false } = {}) {
  return counted.map((i) => {
    const mine = sources.filter((s) => Array.isArray(s.supports) && s.supports.includes(i + 1));
    const sites = new Set(mine.map((s) => siteOf(s.url)).filter(Boolean)).size;
    const primary = !contested && mine.some((s) => s.kind === "vendor" || s.kind === "science");
    return { i, n: mine.length, level: !mine.length ? "open" : sites >= 2 || primary ? "ok" : "unsure" };
  });
}

// Ampel je Quelle: "high" (Hersteller, Wissenschaft, eigene Vertrauensliste), "mid" (Fachblog, Redaktion, ohne Angabe), "none" (zählt nicht als Beleg).
export const sourceLevel = (s) => (s?.blocked ? "none" : s?.kind === "vendor" || s?.kind === "science" || trustedUrl(s?.url) ? "high" : "mid");
export const LEVEL_TEXT = { high: "Glaubwürdigkeit hoch", mid: "Glaubwürdigkeit mittel", none: "zählt nicht als Beleg" };

// Protokoll der ausgeschlossenen Quellen: fremder Text aus dem Task, bereinigt. Höchstens 20 Einträge; der Grund ist eine feste Kennung.
export const REASONS = { propaganda: "Propaganda oder Desinformation", campaign: "Kampagne oder Lobby-Seite", ad: "Werbung als Bericht", emotional: "emotionale, einseitige Sprache",
  anonymous: "ohne Autorin, Autor oder Impressum", unsourced: "Behauptungen ohne Beleg", listed: "auf deiner Sperrliste", other: "nicht vertrauenswürdig" };
export const MAX_EXCLUDED = 20;
const line = (v, n) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩﻿]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");
export function cleanExcluded(list) {
  const seen = new Set(), out = [];
  for (const x of Array.isArray(list) ? list.slice(0, 200) : []) {
    if (!x || typeof x !== "object" || Array.isArray(x)) continue;
    const host = typeof x.url === "string" ? (x.url.length <= 2000 && /^https:\/\//i.test(x.url) ? hostOf(x.url).replace(/^www\./, "") : "") : typeof x.host === "string" ? x.host.slice(0, 260).toLowerCase() : ""; // neu vom Task: "url"; schon gespeichert: "host"
    if (!HOST.test(host) || seen.has(host)) continue; // je Seite ein Eintrag; gespeichert wird nur der Hostname (kein Link auf eine ausgeschlossene Seite)
    seen.add(host);
    const note = line(x.note, 200);
    out.push({ host, title: line(x.title, 150), reason: Object.hasOwn(REASONS, x.reason) ? x.reason : "other", ...(note ? { note } : {}) });
    if (out.length >= MAX_EXCLUDED) break;
  }
  return out;
}
// Neue Einträge aus einer Prüfung vor die schon gespeicherten: je Seite einer.
export const mergeExcluded = (fresh, old) => cleanExcluded([...(Array.isArray(fresh) ? fresh : []), ...(Array.isArray(old) ? old : [])]);

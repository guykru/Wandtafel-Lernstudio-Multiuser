// Lektionsformat (schemaVersion 1): prüfen und reparieren. Wirft nie.
import { alignReveals } from "./reveal-align.js";
import { cleanClaims, stepClaims, cleanCrossCheck, cleanGrade, cleanAuthors, claimSummary, claimLevel, stepLevelOf } from "./claims.js";
import { newRule, TRUST_RULE, MAX_CLAIMS, claimOpts, checkedOk, INVISIBLE } from "./claims.js";
import { searchPage, hiddenPage, proofpointOf, kidsPlatform } from "./source-trust.js";
import { PROPAGANDA, BLOCKED, BLOCKED_SHORT, MIRRORS, AMP_PATH, ownLists, blockKind, propagandaHost, ownBlockedHost, shortenerHost, cleanExcluded, stepLevels, cleanOrigin, independentCount } from "./source-trust.js";
export const ROLES = ["data", "process", "person", "risk"]; // Daten blau, Prozess orange, Mensch grün, Risiko rot (Farbe und Symbol)
export const GRID = { cols: 6, rows: 4 };
export const MAX_STEPS = 16;
export const MIN_STEPS = 5;
export const ICON_NAMES = ["user", "users", "server", "cloud", "database", "disk", "lock", "key", "shield", "network", "clock", "desktop", "laptop", "mobile", "folder", "file", "globe", "gear", "mail", "app", "warning", "check"];

const CAP = 4000; // kein Text einer Lektion ist länger (Prüfung 9): sonst füllt ein einzelnes Feld die Seite
const str = (v, fallback = "") => (typeof v === "string" ? (v.length > CAP ? v.slice(0, CAP) : v) : fallback);
const cut = (v, n) => str(v).slice(0, n);
// Unsichtbare Steuer- und Richtungszeichen können einen Titel anders aussehen lassen, als er ist.
const plain = (v) => str(v).replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "");
const MAX = { elements: 60, lines: 20, text: 1500, id: 64, label: 200, board: 120, raw: 64 }; // je Schritt; weit über dem, was eine Lektion braucht (8 bis 12 Elemente, 2 bis 5 Sätze)
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const int = (v) => (Number.isInteger(v) ? v : null);

// Sperrlisten (Mitmach-Lexika, Foren, Kurzadressen, Spiegel): BLOCKED, BLOCKED_SHORT und MIRRORS stehen seit Prüfung 8 in source-trust.js.
const hostOf = (u) => { try { return new URL(String(u)).hostname.toLowerCase().replace(/\.+$/, ""); } catch { return ""; } }; // ohne Punkt am Ende: «wikipedia.org.» ist dieselbe Seite
// Auch Kurzadressen, die Übersetzungs-Umleitung von Google (en-m-wikipedia-org.translate.goog) und archivierte Kopien (web.archive.org/web/…/https://…) der gesperrten Seiten (Prüfung 13).
// Seit Prüfung 16 auch wikipedia.com, Nebenadressen von Reddit und Kopien im AMP-Cache von Google (www-reddit-com.cdn.ampproject.org).
const BLOCKED_ALL = [...BLOCKED, ...BLOCKED_SHORT, ...MIRRORS];
const MIRROR_LABEL = /(^|[.-])(redlib|libreddit|teddit|wikiless)([.-]|$)/;
// Eine gesperrte Domain im Hostnamen vor einer fremden Domain («en.wikipedia.org.ezproxy…») oder im Pfad eines Lesedienstes oder Archivs,
// nach NFKC (Vollbreite-Zeichen) und mit oder ohne https:// davor: gilt als Kopie der gesperrten Seite. Bei anderen Seiten zählt nur eine Adresse im Pfad oder in der Abfrage (carried).
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Alle gesperrten Domains samt Propaganda-Liste und eigener Liste «Nie verwenden»: auch ihre Kopien (Bindestrich-Form, EZproxy, Lesedienst) zählen nicht (Prüfer, 6.12.2026).
// Die eigene Liste kann sich ändern: die Muster entstehen neu, sobald sie anders ist.
let known = null;
// Pfad eines Lesedienstes oder Archivs: feste Listen auch vor «.Endung», eigene Sperre nicht («news.com» sperrt nicht «news.com.au/…»; Nachprüfung 8)
const mentionIn = (fixed, own) => { const f = new RegExp(`(?:^|[^a-z0-9-])(?:[a-z0-9-]+\\.)*(?:${fixed.map(esc).join("|")})(?=$|[^a-z0-9-])`, "i"),
  o = own.length ? new RegExp(`(?:^|[^a-z0-9-])(?:[a-z0-9-]+\\.)*(?:${own.map(esc).join("|")})(?=$|[^a-z0-9.-]|\\.(?![a-z0-9]))`, "i") : null;
  return { test: (t) => f.test(t) || !!o?.test(t) }; };
const every = () => { const own = ownLists().block, key = own.join(" "); if (known?.key === key) return known;
  const fixed = [...BLOCKED_ALL, ...PROPAGANDA], all = [...fixed, ...own], alt = all.map(esc).join("|"), before = (list, ahead) => new RegExp(`(?:^|[^a-z0-9-])(?:[a-z0-9-]+\\.)*(?:${list.map(esc).join("|")})(?=${ahead})`, "i");
  // Eigene Sperre vor nur einem weiteren Namensteil ist eine andere Seite («news.com» sperrt nicht «news.com.au»): erst ab zwei Teilen gilt sie als Kopie (EZproxy). Die festen Listen bleiben streng (Prüfung 8).
  const fixedOwn = before(fixed, "\\.[a-z0-9]"), mineOwn = own.length ? before(own, "\\.[a-z0-9-]+\\.[a-z0-9]") : null;
  return (known = { key, all, mention: mentionIn(fixed, own), mentionOwn: { test: (t) => fixedOwn.test(t) || !!mineOwn?.test(t) } }); };
// Im eigenen Hostnamen zählt nur eine gesperrte Domain vor einer fremden (en.wikipedia.org.ezproxy…); die eigene Domain prüft blockedHost
// (mentionOwn in every())
// Kopie mit «Bindestrich-Name» der gesperrten Seite vor einer Weiterleitungs-Domain (en-m-wikipedia-org.translate.goog, …cdn.ampproject.org)
// Google schreibt im Hostnamen «.» als «-» und «-» als «--» (news--front-info.translate.goog): beide Formen zählen (Prüfung 9).
const dashForms = (b) => (b.includes("-") ? [b.replace(/\./g, "-"), b.replace(/-/g, "--").replace(/\./g, "-")] : [b.replace(/\./g, "-")]);
const dashedIn = (label) => every().all.some((b) => dashForms(b).some((t) => label === t || label.endsWith(`-${t}`)));
const dashed = (host, tail) => host.endsWith(tail) && dashedIn(host.slice(0, -tail.length));
// Dazu Propaganda- und Desinformationsseiten (feste Liste) und die eigene Liste «Nie verwenden» (source-trust.js, 6.12.2026)
const blockedHost = (host) => propagandaHost(host) || ownBlockedHost(host) || shortenerHost(host) /* Kurzlinks verbergen das Ziel (Prüfung 7) */ || [...BLOCKED, ...MIRRORS].some((b) => host === b || host.endsWith(`.${b}`)) || BLOCKED_SHORT.some((b) => host === b || (b === "stackoverflow.co" ? host === `www.${b}` : host.endsWith(`.${b}`))) /* stackoverflow.co nur selbst: survey.stackoverflow.co ist keine Quelle von Stack Overflow (Prüfung 5.12. Abend) */ || dashed(host, ".translate.goog") || dashed(host, ".cdn.ampproject.org");
// Das Urteil über eine Adresse hängt nur an ihr und an der eigenen Liste: gemerkt, bis diese sich ändert (dreizehnte Prüfung, B-3: die Wandtafel
// fragt bei jedem Zeichnen jede Quelle jeder Lektion).
const verdicts = new Map(); let verdictsOf = null;
export const blockedSource = (url) => {
  const list = ownLists().block.join(" ");
  if (verdictsOf !== list || verdicts.size > 5000) { verdicts.clear(); verdictsOf = list; }
  let v = verdicts.get(url);
  if (v === undefined) { v = blockedUrl(url); if (typeof url === "string" && url.length <= 2000) verdicts.set(url, v); }
  return v;
};
const blockedUrl = (url) => {
  const host = hostOf(url);
  if (blockedHost(host)) return true;
  if (searchPage(url) || hiddenPage(url)) return true; // Trefferliste oder Ziel unsichtbar: keine Seite, kein Beleg (fünfzehnte Prüfung, A-1)
  if (host === "web.archive.org" || host === "archive.org") { const m = /\/web\/[^/]*\/(?:https?:\/\/)?([^/?#]+)/i.exec(String(url).replace(/^https?:\/\/[^/]+/i, "")); if (m && blockedHost(m[1].toLowerCase().replace(/:\d+$/, "").replace(/\.+$/, ""))) return true; }
  // Kopien bei archive.today (archive.ph/is/…) und im Google-Cache, die die gesperrte Adresse im Pfad oder in q=cache: tragen (Prüfung 15)
  let raw = String(url); try { raw = decodeURIComponent(raw); } catch { /* bleibt */ } // auch kodierte Adressen (Nachprüfung 15)
  const inner = /^(www\.)?archive\.(ph|is|today|li|vn|fo|md)$/.test(host) ? /^https?:\/\/[^/]+\/(?:[^/]+\/)*?(https?:\/\/\S+)/i.exec(raw)?.[1]
    : host === "webcache.googleusercontent.com" ? /[?&]q=cache:(?:[^:/.@]*:)?(https?:\/\/[^&\s]+|[^&\s]+)/i.exec(raw)?.[1] /* Kennung ohne Punkt: «host:443» ist keine Kennung (N-2) */
      : /^translate\.google\.[a-z.]+$/.test(host) ? /[?&]u=(https?:\/\/[^&\s]+|[^&\s]+)/i.exec(raw)?.[1] // Google Übersetzer mit der Adresse in u= (Prüfung 16), jede Länder-Domain
        : /^(www\.)?google\.[a-z.]+$/.test(host) ? /^https?:\/\/[^/]+\/amp\/(?:s\/)?([^\s?#]+)/i.exec(raw)?.[1] // Google AMP: google.com/amp/s/<Adresse> (Nachprüfung 16), auch ohne /s/ (Prüfung 9)
          : /(^|\.)cdn\.ampproject\.org$/.test(host) ? AMP_PATH.exec(raw.replace(/^https?:\/\/[^/?#]*/i, ""))?.[1] : null; // AMP-Cache in der Pfadform: cdn.ampproject.org/c/s/<Adresse> (Prüfung 8)
  if (inner) { const h = hostOf(/^https?:/i.test(inner) ? inner : `https://${inner}`); if (h && blockedHost(h)) return true; }
  if (MIRROR_LABEL.test(host)) return true;
  if (host.split(".").slice(0, -1).some(dashedIn)) return true; // Bindestrich-Form vor jeder fremden Domain (EZproxy: en-wikipedia-org.ezproxy…; Prüfer)
  const [path, own, ...more] = carried(url, true);
  if (every().mentionOwn.test(own)) return true; // gesperrte Domain vor einer fremden: en.wikipedia.org.ezproxy…, reddit.com.translate.goog
  // Lesedienst oder Archiv: die gelesene Seite steht im Pfad, auch mit :443 oder ohne https://
  const bare = host.replace(/^www\./, "");
  const reads = READERS.includes(bare) || PATH_COPIES.includes(bare) || /(^|\.)archive\.(org|ph|is|today|li|vn|fo|md)$/.test(host);
  if ((reads || (/^yandex\.[a-z.]+$/.test(bare) && /^\/turbo\//i.test(path))) && [path, ...more].some((t) => every().mention.test(t))) return true;
  // archive.today nur mit Kurzkennung (archive.ph/abcde): das Ziel ist unsichtbar wie bei einem Kurzlink, nie ein Beleg (Prüfung 12, A-2)
  // Die Seite muss als eigener Teil im Pfad stehen (archive.ph/2024/seite.ch/x); ein Punkt in Abfrage oder Anhang zählt nicht (N-6).
  const inPath = (t) => t.split(/[?#]/)[0].split("/").some((seg) => /^(?:[^@]*@)?(?:[a-z0-9-]+\.)+[a-z]{2,}\.?(?::\d+)?$/i.test(seg));
  if (ARCHIVE_TODAY.test(bare) && ![path, ...more].some(inPath)) return true;
  if (carriedTexts(url).crowded) return true;
  // Jede getragene Adresse einmal prüfen; trägt eine Adresse mehr als MAX_CARRIED verschiedene, gilt sie als gesperrt statt als teuer (Prüfung 12, A-3)
  const inside = carried(url);
  return inside.length > MAX_CARRIED || inside.some(blockedHost);
};
// Umleitungen und Lesedienste (google.com/url?q=…, r.jina.ai/https://…, duckduckgo.com/l/?uddg=…, l.facebook.com/l.php?u=…, bing.com/ck/a?u=a1…)
// tragen die eigentliche Adresse in sich: jede darin genannte Adresse zählt mit (Prüfung 5.12.2026, Befund 6).
const ARCHIVE_TODAY = /^archive\.(ph|is|today|li|vn|fo|md)$/;
const PATH_COPIES = ["megalodon.jp"]; // Archiv mit der Seite hinter dem Datum im Pfad (megalodon.jp/<Datum>/<Seite>; Prüfung 12, A-2)
// Umleiter, deren ganze Abfrage die Adresse ist (href.li/?rt.com/x; Prüfung 12, A-2)
const BARE_REDIRECT = ["href.li", "anon.to", "nullrefer.com", "dereferer.me", "dereferer.org"];
// Abfrage-Schlüssel, die eine Adresse tragen, auch ohne https:// (Prüfung 12, A-2: a, href, r, next, return, continue, uri). Ein Wert, der keine
// gesperrte Adresse ist («r=25», «next=/login»), sperrt nichts: geprüft wird nur sein Hostname.
const CARRY_KEYS = "u|url|uddg|target|dest|to|link|redirect|redirect_uri|goto|a|href|r|next|return|continue|uri";
const CARRY = new RegExp(`[?&](?:q|${CARRY_KEYS})=([^&#\\s]+)`, "gi"), CARRY_SEARCH = new RegExp(`[?&](?:${CARRY_KEYS})=([^&#\\s]+)`, "gi");
const MAX_CARRIED = 24;
const MAX_BING = 4; // wie spelled() in source-trust.js: mehr Fundstellen «u=a1…» liest niemand (Prüfung 12, A-3: sonst rund 1 ms je Adresse)
const READERS = ["r.jina.ai", "12ft.io", "1ft.io", "removepaywall.com", "www.removepaywall.com", "smry.ai", "archive.is", "archive.ph"]; // nur dort ist ein Name am Anfang des Pfads die gelesene Seite
let lastTexts = null; // blockedSource liest die Texte einer Adresse zweimal: einmal rechnen (Prüfung 12, A-3)
function carriedTexts(url) {
  if (lastTexts?.url === url) return lastTexts.texts;
  const tail = String(url).normalize("NFKC").replace(/^https?:\/\/[^/?#]*/i, ""); // ohne die eigene Adresse; NFKC: Vollbreite-Zeichen wie normale
  const texts = [tail, String(url).normalize("NFKC").replace(/^https?:\/\//i, "").split(/[/?#]/)[0]]; // dazu der eigene Hostname (gesperrte Domain vor einer fremden)
  // nur gültige %-Folgen entschlüsseln: ein kaputtes %-Zeichen irgendwo hält den Rest nicht verschlüsselt (Nachprüfung)
  const decode = (t) => t.replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return m; } });
  for (let i = 0, t = tail; i < 3; i++) { const d = decode(t); if (d === t) break; texts.push(d); t = d; } // auch doppelt kodiert
  // Bing: u=a1<Base64-Adresse>
  let crowded = false; // mehr Fundstellen als MAX_BING: die Adresse gilt als gesperrt, sonst versteckt sich die echte hinter vier leeren (N-5)
  for (const t of [...texts]) { const found = [...t.matchAll(/[?&]u=a1([A-Za-z0-9_-]+)/g)]; if (found.length > MAX_BING) crowded = true;
    for (const m of found.slice(0, MAX_BING)) { try { texts.push(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { /* keine Adresse */ } }
  }
  const packed = proofpointOf(url); if (packed) texts.push(packed); // E-Mail-Schutz mit umgeschriebener Adresse (fünfzehnte Prüfung, A-1)
  texts.crowded = crowded;
  lastTexts = { url, texts };
  return texts;
}
function carried(url, asTexts = false) {
  const hosts = [], texts = carriedTexts(url), bareRedirect = BARE_REDIRECT.includes(hostOf(url).replace(/^www\./, ""));
  if (asTexts) return texts.map((t) => t.normalize("NFKC"));
  for (const t of texts.slice(0, 1).concat(texts.slice(2))) {
    for (const m of t.matchAll(/https?:\/+([^/?#&\s"'<>]+)/gi)) hosts.push(m[1]);
    for (const m of t.matchAll(/\/https?\/(?:[^/?#@\s]*@)?((?:[a-z0-9-]+\.)+[a-z]{2,})\.?(?=[/?#:]|$)/gi)) hosts.push(m[1]); // Übersetzer in der Pfadform: …/proxy_u/en-de.de/https/en.wikipedia.org/… (turbopages; elfte Prüfung, A-8); auch mit Schlusspunkt, Port oder Benutzerteil (N-2)
    if (READERS.includes(hostOf(url))) for (const m of t.matchAll(/^\/((?:[a-z0-9-]+\.)+[a-z]{2,})(?=[/?#]|$)/gi)) hosts.push(m[1]); // Lesedienst mit der Adresse ohne https:// im Pfad (r.jina.ai/en.wikipedia.org/…)
    const search = /(?:^|\/)search\/?$/i.test(t.split(/[?#]/)[0]) && !/[?&]btnI=/i.test(t); // Suchseite (…/search?q=): q= ist die Suche, keine Umleitung (Prüfung 5.12. Abend); «Auf gut Glück» (btnI) springt aber auf den Treffer (Prüfer)
    for (const m of t.matchAll(search ? CARRY_SEARCH : CARRY)) hosts.push(m[1].replace(/^\/+/, "").split(/[/?#]/)[0]); // Adresse ohne https://
    if (bareRedirect) { const m = /^\/?\?(?:https?:\/+)?([^/?#&\s]+)/i.exec(t); if (m) hosts.push(m[1]); }
  }
  const seen = new Set(); // dieselbe Adresse hundertfach kostet nur eine Prüfung (Prüfung 12, A-3)
  for (const x of hosts) {
    const v = x.toLowerCase().replace(/^[^@]*@/, "").replace(/:\d+$/, "").replace(/\.+$/, "");
    if (v) seen.add(v);
    if (seen.size > MAX_CARRIED) break;
  }
  return [...seen];
}
// Zählt diese Quelle als Beleg? Eine Regel für Karte, Lektion und Teil-Aktualisierung.
export const isProof = (x) => typeof x?.url === "string" && x.url.length <= 2000 && /^https:\/\//i.test(x.url) && !!hostOf(x.url) && publicHttps(x.url) && !blockedSource(x.url); // öffentlich: kein localhost, keine IP (Mittel 4)
export const BAD_URL = "Die Adresse muss öffentlich erreichbar sein (kein internes Gerät, keine IP-Adresse, höchstens 2000 Zeichen).";
// Öffentliche https-Adresse für einen Website-Auftrag: kein Benutzerteil, keine IP, kein interner oder einteiliger Name.
export function publicHttps(url) {
  if (typeof url !== "string" || url.length > 2000) return false;
  // Backslash, Leerraum und Steuerzeichen liest nicht jedes Programm gleich (https://gut.ch\@192.168.1.1/): abgelehnt (Prüfung 7)
  if (/[\\\s\u0000-\u001f\u007f-\u009f]/.test(url)) return false;
  let u; try { u = new URL(url); } catch { return false; }
  const host = u.hostname.toLowerCase().replace(/\.+$/, "");
  return u.protocol === "https:" && !u.username && !u.password && host.includes(".") && !host.includes(":") && !/^[\d.]+$/.test(host)
    && !/\.(local|lokal|localhost|localdomain|internal|intern|priv|private|svc|cluster|onion|lan|home|arpa|corp|intranet|box|test|invalid)$/.test(host);
}
// Echter Kalendertag (JJJJ-MM-TT), höchstens einen Tag nach heute (Zeitzonen).
export function realDay(v, { future = false } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof v === "string" ? v : "");
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return false;
  return future || d.getTime() <= Date.now() + 86400000;
}

// «Recherchiert» für Karte, Legende und Liste (rohe Dokumente): «nicht belegt» und Website-Lektionen zählen nie dazu;
// sonst braucht es eine eigene Unterlage oder mindestens eine Quelle, die als Beleg zählt (wie validateLesson).
export const isVerifiedDoc = (l) => l?.sourceType === "document" && /^\d{4}-\d{2}-\d{2}$/.test(l?.verifiedAt ?? ""); // eigene Unterlage, mit der Recherche geprüft: zählt als recherchiert
// Kennung eines eigenen Abschnitts in Aufträgen und Verbindungen («Diesen Abschnitt gründlich recherchieren»): nie freier Text
export const SECTION_KEY = /^[A-Za-z0-9_-]{1,40}(\.\d{1,2})?$/;
export const isResearched = (l) => l?.status === "researched" && l?.unverified !== true && l.sourceType !== "website"
  && Array.isArray(l.steps) && l.steps.length > 0 && (l.sourceType === "document" || (Array.isArray(l.sources) && l.sources.slice(0, 30).some((x) => isProof(x) && x?.check !== true))); // Quellen einer Prüfung belegen nur Probleme und Praxis, nicht die Schritte (Prüfung 15)

export function normalizeTitle(s) {
  return str(s).trim().replace(/\s+/g, " ").toLowerCase();
}

// Nimmt das erste vollständige JSON-Objekt aus einem Text. null, wenn keines.
// Rettet aus einer abgeschnittenen oder kaputten Antwort, was vollständig ist: die Felder vor "steps" und jeden ganz
// geschriebenen Schritt. Liefert null, wenn kein einziger Schritt fertig ist.
export function parsePartial(text) {
  if (typeof text !== "string") return null;
  const key = text.search(/"steps"\s*:\s*\[/);
  if (key < 0) return null;
  const open = text.indexOf("[", key);
  const steps = [];
  let depth = 0, inString = false, escaped = false, from = -1, closed = false;
  for (let i = open + 1; i < text.length; i++) {
    const c = text[i];
    if (inString) { if (escaped) escaped = false; else if (c === "\\") escaped = true; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === "{") { if (depth === 0) from = i; depth++; }
    else if (c === "}") {
      depth--;
      if (depth === 0 && from >= 0) { try { steps.push(JSON.parse(text.slice(from, i + 1))); } catch { break; } from = -1; }
      else if (depth < 0) break;
    } else if (c === "]" && depth === 0) { closed = true; break; } // die Liste der Schritte ist zu Ende: es fehlt höchstens der Schluss
  }
  if (!steps.length) return null;
  let head = {};
  const start = text.indexOf("{");
  if (start >= 0 && start < key) { try { head = JSON.parse(text.slice(start, key).replace(/,\s*$/, "") + "}"); } catch { head = {}; } }
  return { ...(isObj(head) ? head : {}), steps, stepsClosed: closed };
}

export function parseLessonText(text) {
  if (typeof text !== "string") return null;
  // Steht vor dem JSON schon eine geschweifte Klammer im Begleittext («{wie gewünscht}: {…}»), geht es beim nächsten «{» weiter (Prüfung 9); höchstens 20 Versuche.
  for (let start = text.indexOf("{"), n = 0; start >= 0 && n < 20; start = text.indexOf("{", start + 1), n++) { const v = objectAt(text, start); if (v !== undefined) return v; }
  return null;
}
function objectAt(text, start) {
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(text.slice(start, i + 1)); } catch { return undefined; }
      }
    }
  }
  return undefined;
}

export function cleanElements(rawElements, problems, where, known = new Set()) {
  const out = [];
  const ids = new Set();
  const has = (id) => ids.has(id) || known.has(id);
  const placed = [];
  // Obergrenzen (Prüfung 8): eine überfüllte Lektion (Task, Sicherung) darf die App nicht lahmlegen.
  if (arr(rawElements).length > MAX.elements) problems.push(`${where}: zu viele Elemente, auf ${MAX.elements} gekürzt`);
  for (const e of arr(rawElements).slice(0, MAX.elements)) {
    if (!isObj(e) || !str(e.id) || e.id.length > MAX.id || has(e.id)) { problems.push(`${where}: Element ohne gültige id entfernt`); continue; }
    if (e.type === "arrow") { placed.push(e); continue; }
    if (!["box", "group", "label", "icon"].includes(e.type)) { problems.push(`${where}: unbekannter Elementtyp entfernt`); continue; }
    const col = int(e.col), row = int(e.row);
    const colSpan = int(e.colSpan) ?? 1, rowSpan = int(e.rowSpan) ?? 1;
    const inside = col !== null && row !== null && col >= 0 && row >= 0 && colSpan >= 1 && rowSpan >= 1 &&
      col + colSpan <= GRID.cols && row + rowSpan <= GRID.rows;
    if (!inside) { problems.push(`${where}: Element «${e.id}» liegt ausserhalb des Rasters`); continue; }
    ids.add(e.id);
    const icon = ICON_NAMES.includes(e.icon) ? e.icon : null;
    // Ein freistehendes Symbol ohne gültigen Namen wird ein gewöhnlicher Kasten.
    const type = e.type === "icon" && !icon ? "box" : e.type;
    const clean = { type, id: e.id, col, row, colSpan, rowSpan };
    if (icon && (type === "box" || type === "icon")) clean.icon = icon;
    if (type === "label") clean.text = cut(str(e.text, str(e.label)), MAX.label);
    else clean.label = cut(e.label, MAX.label);
    if (type === "box" && str(e.sub)) clean.sub = cut(e.sub, MAX.label);
    if (e.role !== undefined && e.role !== null && e.role !== "") { // feste Bildsprache (Lernideen Paket 2): nur diese vier Rollen, nur an Kästen; Abweichungen werden zurückgewiesen
      if (ROLES.includes(e.role) && type === "box") clean.role = e.role; else problems.push(`${where}: Rolle bei «${e.id}» zurückgewiesen`);
    }
    if (e.accent === true) clean.accent = true;
    if (e.wrong === true) clean.wrong = true; // Denkfehler: gehört zum falschen Bild (Idee 6)
    out.push(clean);
  }
  for (const e of placed) {
    if (!has(e.from) || !has(e.to) || e.from === e.to || has(e.id) || out.some((o) => o.id === e.id)) {
      problems.push(`${where}: Pfeil «${e.id}» ohne gültiges Ziel entfernt`); continue;
    }
    const clean = { type: "arrow", id: e.id, from: e.from, to: e.to };
    if (str(e.label)) clean.label = cut(e.label, MAX.label);
    if (e.wrong === true) clean.wrong = true;
    out.push(clean);
  }
  // Pfeil-ids zählen auch als bekannte ids
  return { elements: out, ids: new Set(out.map((e) => e.id)) };
}

// Wirkung eines Zustands in «Ausprobieren»: höchstens drei kurze Punkte mit Richtung (↑ mehr, ↓ weniger).
const cleanEffects = (v) => arr(v).filter((e) => isObj(e) && str(e.text).trim() && ["up", "down"].includes(e.dir)).slice(0, 3).map((e) => ({ text: e.text.trim().slice(0, 60), dir: e.dir }));
const takeawayOf = (raw) => (str(raw.takeaway).trim() ? { takeaway: raw.takeaway.trim().slice(0, 200) } : {});
function cleanDemo(raw, ids) {
  if (!isObj(raw)) return null;
  if (raw.type === "toggle") {
    const switches = arr(raw.switches).filter((s) => isObj(s) && str(s.id) && s.id.length <= MAX.id).slice(0, 8)
      .map((s) => ({ id: s.id, label: cut(str(s.label, s.id), MAX.label), on: s.on === true }));
    if (!switches.length) return null;
    const known = new Set(switches.map((s) => s.id));
    const outcomes = arr(raw.outcomes).filter((o) => isObj(o) && isObj(o.when) && str(o.text)).slice(0, 32).map((o) => ({
      when: Object.fromEntries(Object.entries(o.when).filter(([k, v]) => known.has(k) && typeof v === "boolean")),
      text: cut(o.text, 600),
      highlight: arr(o.highlight).filter((id) => ids.has(id)),
      ...(cleanEffects(o.effects).length ? { effects: cleanEffects(o.effects) } : {}),
    }));
    const base = cleanEffects(raw.baseEffects);
    return { type: "toggle", prompt: cut(raw.prompt, 600), switches, outcomes, fallback: cut(raw.fallback, 600), ...(base.length ? { baseEffects: base } : {}), ...takeawayOf(raw) };
  }
  if (raw.type === "window") {
    const screens = arr(raw.screens).filter((s) => isObj(s) && str(s.id)).slice(0, 8).map((s) => ({
      id: s.id, heading: cut(s.heading, MAX.label),
      fields: arr(s.fields).filter(isObj).slice(0, 12).map((f) => ({ label: cut(f.label, MAX.label), value: cut(f.value, MAX.label) })),
      buttons: arr(s.buttons).filter((b) => isObj(b) && str(b.label)).slice(0, 6).map((b) => ({
        label: cut(b.label, 100), goto: str(b.goto) || null, ...(str(b.note) ? { note: cut(b.note, 400) } : {}),
      })),
    }));
    if (!screens.length) return null;
    const start = screens.some((s) => s.id === raw.start) ? raw.start : screens[0].id;
    return { type: "window", title: cut(raw.title, MAX.label), start, screens, ...takeawayOf(raw) };
  }
  if (raw.type === "slider") {
    // Regler: ein Wert, mehrere Bereiche mit je einer Folge
    const num = (v, d) => (typeof v === "number" && Number.isFinite(v) ? v : d);
    const min = num(raw.min, 0), max = Math.max(min + 1, num(raw.max, 100));
    const ranges = arr(raw.ranges).filter((r) => isObj(r) && Number.isFinite(r.upTo) && str(r.text))
      .map((r) => ({ upTo: r.upTo, text: cut(r.text, 600), highlight: arr(r.highlight).filter((id) => ids.has(id)) }))
      .sort((a, b) => a.upTo - b.upTo).slice(0, 5);
    if (!ranges.length) return null;
    const step = typeof raw.step === "number" && raw.step > 0 && raw.step <= max - min ? raw.step : 1;
    // Der Startwert liegt auf einer Stufe: sonst rückt ihn der Browser zurecht und «Zurücksetzen» stimmt nie.
    const snap = (v) => Number((min + Math.round((Math.max(min, Math.min(max, v)) - min) / step) * step).toFixed(6));
    return { type: "slider", prompt: cut(raw.prompt, 600), label: cut(raw.label, 100).trim() || "Wert", unit: str(raw.unit).slice(0, 20), min, max, step, start: Math.min(max, snap(num(raw.start, min))), ranges, ...takeawayOf(raw) };
  }
  return null;
}

// Animation zu einer Zeile (siehe anim.js). kinds: { all, solid (keine Pfeile), boxes (nur Kästen) } – ids, die an der Tafel stehen.
function cleanAnim(raw, kinds) {
  if (!isObj(raw) || !kinds) return null;
  const { all, solid, boxes } = kinds;
  const uniq = (v, ok) => [...new Set(arr(v).filter((id) => typeof id === "string" && ok(id)))];
  if (raw.type === "flow") { const along = uniq(raw.along, (id) => all.has(id) && !solid.has(id)).slice(0, 4); return along.length ? { type: "flow", along } : null; }
  if (raw.type === "state") return boxes.has(raw.el) ? { type: "state", el: raw.el, sub: str(raw.sub).trim().slice(0, 30) } : null;
  if (raw.type === "swap") { const hide = uniq(raw.hide, (id) => all.has(id)), show = uniq(raw.show, (id) => all.has(id) && !hide.includes(id)); return hide.length || show.length ? { type: "swap", hide, show } : null; }
  if (raw.type === "zoom") return solid.has(raw.el) ? { type: "zoom", el: raw.el } : null;
  if (raw.type === "count") {
    const to = num(raw.to);
    if (!boxes.has(raw.el) || to === null || to < 0 || to > 1e9) return null;
    const r2 = (v) => Math.round(v * 100) / 100; // ohne Rechenrauschen wie 0.30000000000000004
    return { type: "count", el: raw.el, to: r2(to), max: r2(Math.min(1e9, Math.max(to, num(raw.max) ?? 0))) || 1, unit: str(raw.unit).trim().slice(0, 16) };
  }
  return null;
}

// kinds.dropped zählt Animationen, die nicht brauchbar waren (für die Meldung).
function cleanLines(rawLines, ids, all = ids, lang = "de", kinds = null) {
  return arr(rawLines).filter((l) => isObj(l) && str(l.text).trim()).slice(0, MAX.lines).map((l) => {
    const anim = cleanAnim(l.anim, kinds);
    if (kinds && l.anim !== undefined && l.anim !== null && !anim) kinds.dropped = (kinds.dropped ?? 0) + 1;
    return {
      text: l.text.slice(0, MAX.text), language: str(l.language, lang) || lang,
      reveal: arr(l.reveal).filter((id) => ids.has(id)),
      ...(all.has(l.focus) ? { focus: l.focus } : {}),
      ...(anim ? { anim } : {}),
    };
  });
}

const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const round1 = (v) => Math.round(v * 10) / 10;
export const MAX_SPOTS = 20;

const ASSET_ID = /^[A-Za-z0-9_-]{4,128}$/;
// Bild mit Markierungen in Prozent der Bildgrösse. null, wenn es kein gültiges Bild ist.
export function cleanImage(raw) {
  if (!isObj(raw) || !ASSET_ID.test(str(raw.assetId))) return null;
  const ids = new Set();
  let hasNext = false;
  const spots = [];
  for (const sp of arr(raw.spots)) {
    if (!isObj(sp) || !str(sp.id) || ids.has(sp.id) || spots.length >= MAX_SPOTS) continue;
    const x = num(sp.x), y = num(sp.y), w = num(sp.w), h = num(sp.h);
    if (x === null || y === null || w === null || h === null) continue;
    if (x < 0 || y < 0 || x >= 100 || y >= 100 || w <= 0 || h <= 0) continue;
    const cw = round1(Math.min(w, 100 - x)), ch = round1(Math.min(h, 100 - y));
    if (cw < 0.5 || ch < 0.5 || round1(x) >= 100 || round1(y) >= 100) continue;
    ids.add(sp.id);
    const next = sp.next === true && !hasNext;
    if (next) hasNext = true;
    spots.push({ id: sp.id, x: round1(x), y: round1(y), w: cw, h: ch,
      label: cut(sp.label, MAX.label), text: cut(sp.text, 600), next });
  }
  return { assetId: raw.assetId, alt: str(raw.alt), spots };
}

// Suchbegriffe für die Prüfung einer eigenen Unterlage (3.12.2026): nur sie gehen ins Web. Leer = gültig, sonst der Grund.
// Vollbreite und andere Varianten werden zu gewöhnlichen Zeichen, unsichtbare und Richtungszeichen fallen weg:
// geprüft und gesendet wird genau, was der Dialog zeigt (Prüfer 3.12.2026).
// Unsichtbar: alle Formatzeichen (auch Tag-Zeichen U+E0000\u2026), dazu F\u00FCllzeichen und der Grapheme Joiner. \u2122 \u00AE \u00A9 fallen vorher weg (NFKC machte aus \u2122 \u00ABTM\u00BB).
export const normTerm = (t) => (typeof t === "string" ? t.replace(/[\u2122\u00AE\u00A9\u2120]/gu, "").normalize("NFKC").replace(/[\u3002\uFF61]/gu, ".").replace(/[\p{Cf}\u034F\u115F\u1160\u3164\uFFA0]/gu, "").replace(/[ \t]+/g, " ").trim() : "");
const HOST_END = "gmbh|ag|local|lan|intern|internal|corp|home|ch|swiss|zuerich|de|at|li|fr|it|eu|uk|nl|be|es|se|dk|no|fi|pl|cz|us|co|com|net|org|gov|edu|int|io|cloud|online|site|biz|info";
// Seit Prüfung 8 umgekehrt: jedes «name.endung» gilt als Rechner- oder Domänenname, was immer die Endung ist (kunde.dev, Server01.firma, SRV01.KUNDE).
// Erlaubt bleiben Dateiendungen, die keine Domain-Endung sind (Node.js, web.config), und Namen in Wortform wie «Az.Accounts» oder «System.Net.Http»
// (jeder Teil beginnt gross, keiner mischt Buchstaben mit Ziffern oder Bindestrich).
const FILE_END = /^(?:js|ts|jsx|tsx|mjs|json|yaml|yml|xml|config|conf|ini|exe|dll|msi|msix|bat|cmd|php|html|htm|css|txt|log|csv|pdf|docx|xlsx|pptx|vhd|vhdx|iso|sys|reg|admx|adml|lnk|toml|sql|pem|cer|crt|pfx|ica|rdp|cpp|java|md|sh|py|ps1|psm1|psd1|cs|vbs|rb|go|rs|tf|bicep|lock|mod|gradle|service|sock|pub|asax|allow|deny)$/;
// «.dev» ist auch eine Domain-Endung: nur nach Dateinamen wie «Dockerfile.dev» erlaubt (Nachprüfung 8). Gegenseite: «kunde.sh», «kunde.md» usw. gehen durch (seltene Domain-Endungen, Dateinamen gehen vor).
const DEV_FILE = /^(?:dockerfile|containerfile|env|\.env|compose|docker-compose|appsettings)$/i;
function hostLike(s) {
  for (const m of s.matchAll(/(?:^|[^\p{L}\d.-])((?:[\p{L}\d-]+\.)+)(\p{L}{2,24})(?![\p{L}\d-])/gu)) {
    const end = m[2], parts = m[1].split(".").filter(Boolean);
    if (end === end.toLowerCase()) { if (!FILE_END.test(end) && !(end === "dev" && parts.length === 1 && DEV_FILE.test(parts[0]))) return true; continue; }
    if (end === end.toUpperCase()) return true;
    if (parts.some((p) => /-/.test(p) || (/\d/.test(p) && /\p{L}/u.test(p)) || !/^\p{Lu}|^\p{Ll}\p{Lu}/u.test(p))) /* «vSphere.Client», «iPad.Os» (Nachprüfung 8) */ return true;
  }
  return false;
}
export function termProblem(t) {
  const s = normTerm(t);
  if (!s) return "Der Begriff ist leer.";
  if (/[\r\n\u0085\u2028\u2029]/.test(t)) return "Ein Begriff steht auf einer Zeile.";
  if (s.length > 60) return "Ein Begriff hat höchstens 60 Zeichen.";
  if (/:\/\/|(^|\s)www\.|@|[([{]\s*at\s*[)\]}]/i.test(s) || /\S\s+AT\s+\S.*\s+DOT\s+\S/.test(s)) return "Adressen und E-Mail-Adressen gehen nicht ins Web."; // auch «user(at)firma.ch» (Prüfung 8) und «hmuster AT firma DOT ch» (Prüfung 9)
  if (/\b\d{1,3}(\.\d{1,3}){3}\b/.test(s) || /(^|[^\p{L}\d.])\d{1,3}(\.(\d{1,3}|x{1,3}|\*)){3}(?![\p{L}\d])/iu.test(s) /* «192.168.1.x» (Prüfung 8) */ || /(?<![\p{L}\d:])(?=[0-9a-f:]*\d)[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}(?![\p{L}\d:])/iu.test(s) /* IPv6; «AWS::S3::Bucket» und «std::chrono» sind keine (Prüfung 9) */) return "IP-Adressen gehen nicht ins Web.";
  if (/\\|\/\/|(^|\s)~?\/|^[a-z]:\//i.test(s)) return "Pfade gehen nicht ins Web."; // «TCP/IP» oder «CI/CD» bleiben erlaubt
  // Rechner- und Domänennamen: bekannte Endung (gross oder klein) oder klein geschrieben mit zwei Punkten. Erlaubt bleiben «Node.js»,
  // «ASP.NET», «.NET 8», «System.Net.Http» und Versionsnummern wie «7.4.1».
  const host = s.replace(/\b(ASP|ADO|VB|ML)\.NET\b/gi, "$1 NET").replace(/\bSystem\.(IO|Net)\b/g, "System $1").replace(/\bSocket\.IO\b/g, "Socket IO").replace(/\s*[[({]\s*(?:\.|dot|punkt)\s*[\])}]\s*/gi, ".") // «firma[.]ch», «firma{.}ch», «firma(dot)ch» zählen als Punkt (Prüfung 9)
    .replace(new RegExp(`(?<=[\\p{L}\\d])(?: \\.|\\. )(?=(?:${HOST_END})(?:$|\\s))`, "gu"), "."); // «kunde .ch», «kunde. ch»: nur vor einer klein geschriebenen bekannten Endung («Microsoft .NET» bleibt)
  // Kennungen aus einem Verzeichnis oder Netz (Prüfung 9): GUID (Tenant-ID), SID, MAC-Adresse, IBAN, LDAP-Namen (DC=, CN=, OU=)
  if (/(?<![0-9a-f])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])/i.test(s) || /(?<![\p{L}\d])S-1-\d+(?:-\d+){2,}/u.test(s) || /(?<![0-9a-f])[0-9a-f]{2}(?:-[0-9a-f]{2}){5}(?![0-9a-f-])/i.test(s) || /(?<![0-9a-f.])[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}(?![0-9a-f.])/i.test(s)
    || /(?<![A-Z\d])[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){3,7}(?: ?[A-Z\d]{1,3})?(?![A-Z\d])/.test(s) || /(?<![\p{L}\d])(?:DC|CN|OU)=[\p{L}\d]/u.test(s) /* «Common Name (CN=)» ist eine Erklärung, kein Name (Nachprüfung 9) */) return "Rechner- und Domänennamen gehen nicht ins Web.";
  if (new RegExp(`(^|[\\s("'])[\\p{L}\\d-]+(\\.[\\p{L}\\d-]+)*\\.(${HOST_END})(?=$|[\\s/:),;!?"']|\\.(?:$|\\s))`, "iu").test(host)
    || /(^|\s)[\p{Ll}\d-]+(\.[\p{Ll}\d-]*\p{Ll}[\p{Ll}\d-]*){2,}(?=$|[\s/.,;:)])/u.test(host) || hostLike(host)) return "Rechner- und Domänennamen gehen nicht ins Web.";
  if (/^[\d\s.,'’:/()+-]+$/.test(s)) return "Reine Zahlen gehen nicht ins Web.";
  return "";
}
export const cleanTerms = (list) => { const seen = new Set(), out = [];
  for (const t of arr(list)) { if (termProblem(t)) continue; const s = normTerm(t), k = s.toLowerCase(); if (seen.has(k)) continue; seen.add(k); out.push(s); if (out.length === 8) break; }
  return out; };
// Form der veralteten Stellen an der Lektion (die Prüfung gegen Schritte und Quellen macht verify.js beim Übernehmen).
const PRE = 30; // so viele Einträge mit Adresse werden je Liste höchstens geprüft (Prüfung 12, A-3: vorher 200, rund 0,7 s je präparierter Lektion)
const cleanOutdatedShape = (v) => arr(v).slice(0, PRE) /* Obergrenze vor der teuren Prüfung (Sicherheitsprüfung 12.2026) */.filter((x) => isObj(x) && Number.isInteger(x.step) && x.step >= 1 && plain(x.note).trim() /* nicht nur Steuerzeichen (Prüfung 5, F3) */ && typeof x.url === "string" && /^https:\/\//.test(x.url) && x.url.length <= 2000 && publicHttps(x.url) && !blockedSource(x.url) /* Sperrliste (Entscheid Guy, 5.12.2026) */).slice(0, 12)
  .map((x) => ({ step: x.step, find: plain(str(x.find)).trim().slice(0, 200), now: plain(str(x.now)).trim().slice(0, 200), note: plain(str(x.note)).trim().slice(0, 500), ...(typeof x.element === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(x.element) ? { element: x.element } : {}), url: x.url, ...(x.hidden === true ? { hidden: true } : {}) }));
export const hasImages = (lesson) => arr(lesson?.steps).some((st) => !!st?.image);
// Auch auf ungeprüften Lektionen (Sicherung, Löschen): nur Kennungen, die cleanImage erlaubt (Sicherheit, Prüfung 7: kein "../../x?a=1")
export const imageAssetIds = (lesson) => [...new Set(arr(lesson?.steps).map((st) => st?.image?.assetId).filter((id) => typeof id === "string" && ASSET_ID.test(id)))];

// Befehle eines Schritts (cmd, PowerShell, CLI …): wörtlich, getrennt vom gesprochenen Text.
export const MAX_COMMANDS = 6;
export const MAX_COMMAND_LENGTH = 4000;
export const visibleCode = (t) => String(t ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029]/g, "").replace(INVISIBLE, "").trim(); // auch Füllzeichen und Variantenwähler, wie normTerm (Prüfung 7)
function cleanCommands(raw) {
  // Ein abgeschnittener Befehl wäre beim Kopieren falsch: überlange fallen ganz weg.
  // Unsichtbares (Steuerzeichen ausser Zeilenumbruch und Tabulator, Richtungs- und Null-Breite-Zeichen) fällt weg: kopiert wird genau, was man sieht (Sicherheitsprüfung 12.2026).
  const list = arr(raw).slice(0, 200).filter(isObj).map((c) => ({ ...c, code: typeof c.code === "string" && c.code.length <= 5 * MAX_COMMAND_LENGTH ? visibleCode(c.code) : "" })).filter((c) => c.code && c.code.length <= MAX_COMMAND_LENGTH).slice(0, MAX_COMMANDS)
    .map((c) => ({ code: c.code, shell: str(c.shell).trim().slice(0, 30), note: str(c.note).trim().slice(0, 400) }));
  return list.length ? { commands: list } : {};
}

// «In der Praxis»: Voraussetzungen, häufige Fehler und eine optionale Schritt-für-Schritt-Anleitung.
export const MAX_GUIDE_STEPS = 12;
export function cleanGuide(raw) {
  return arr(raw).filter((g) => isObj(g) && str(g.title).trim() && str(g.action).trim()).slice(0, MAX_GUIDE_STEPS)
    .map((g) => ({ title: g.title.trim().slice(0, 120), action: g.action.trim().slice(0, 800), check: str(g.check).trim().slice(0, 300), commands: cleanCommands(g.commands).commands ?? [] }));
}
function cleanPractice(raw) {
  if (!isObj(raw)) return {};
  const requirements = arr(raw.requirements).filter((x) => typeof x === "string" && x.trim()).slice(0, 8).map((x) => x.trim().slice(0, 400));
  const pitfalls = arr(raw.pitfalls).filter((x) => isObj(x) && str(x.symptom).trim()).slice(0, 6)
    .map((x) => ({ symptom: x.symptom.trim().slice(0, 300), cause: str(x.cause).trim().slice(0, 400), fix: str(x.fix).trim().slice(0, 400) }));
  const guide = cleanGuide(raw.guide);
  if (!requirements.length && !pitfalls.length && !guide.length) return {};
  return { practice: { requirements, pitfalls, ...(guide.length ? { guide, guideVia: raw.guideVia === "cli" ? "cli" : "portal" } : {}) } };
}

// board: die Tafel, auf der ein Schritt mit "builds" weiterzeichnet ({ ids, stations }), sonst null.
function cleanStep(raw, index, problems, board = null, lang = "de") {
  const where = `Schritt ${index + 1}`;
  if (!isObj(raw)) { problems.push(`${where}: unbrauchbar`); return null; }
  let elements = [], ids = new Set();
  const image = cleanImage(raw.image);
  if (image) {
    // Bildschritt: keine Szene, keine Demo; Zeilen dürfen Markierungen aufblinken lassen.
    ids = new Set(image.spots.map((sp) => sp.id));
    let imgLines = cleanLines(raw.lines, ids, ids, lang);
    const imgTitle = cut(str(raw.title, where), MAX.label);
    if (!imgLines.length) imgLines = [{ text: image.alt || imgTitle, language: lang, reveal: [] }]; // Ersatzzeile in der Sprache der Lektion
    return { title: imgTitle, scene: { elements: [] }, lines: imgLines, demo: null, image, ...cleanCommands(raw.commands) };
  }
  if (isObj(raw.scene) && Array.isArray(raw.scene.elements)) {
    ({ elements, ids } = cleanElements(raw.scene.elements, problems, where, board?.ids));
  } else {
    problems.push(`${where}: Szene fehlt, wird als Textschritt gezeigt`);
  }
  const all = board ? new Set([...board.ids, ...ids]) : ids;
  // Ablauf: Stationen (Kästen, keine Pfeile) in Besuchsreihenfolge
  const stations = new Set([...(board?.stations ?? []), ...elements.filter((e) => e.type !== "arrow").map((e) => e.id)]);
  const boxes = new Set([...(board?.boxes ?? []), ...elements.filter((e) => e.type === "box").map((e) => e.id)]);
  const kinds = { all, solid: stations, boxes };
  if (arr(raw.lines).length > MAX.lines) problems.push(`${where}: zu viele Sätze, auf ${MAX.lines} gekürzt`);
  let lines = cleanLines(raw.lines, ids, all, lang, kinds);
  const title = cut(str(raw.title, where), MAX.label);
  if (!lines.length) lines = [{ text: title, language: lang, reveal: [] }]; // Ersatzzeile in der Sprache der Lektion
  lines = alignReveals(lines, elements); // ein Kasten erscheint im Satz, der ihn nennt (Lerntest 1.12.2026)
  const flow = arr(raw.flow).filter((id) => stations.has(id)).filter((id, i, a) => i === 0 || a[i - 1] !== id).slice(0, 8);
  const demo = cleanDemo(raw.demo, all);
  // Zoom verdeckt den Rest der Tafel: nur beim letzten Satz und nicht, wenn danach noch ein Ablauf oder eine Demo auf der Tafel spielt.
  lines = lines.map((l, i) => { if (l.anim?.type !== "zoom" || (i === lines.length - 1 && flow.length < 2 && !demo)) return l; kinds.dropped = (kinds.dropped ?? 0) + 1; const { anim: _zoom, ...rest } = l; return rest; });
  if (kinds.dropped) problems.push(`${where}: ${kinds.dropped === 1 ? "eine Animation" : `${kinds.dropped} Animationen`} ohne gültige Angaben entfernt`);
  // branch: als Abzweigung angehängte Antwort auf eine Frage (Idee 1, «Die Frage wird zur Tafel»); im Inhalt als «3a» numeriert.
  const branch = isObj(raw.branch) && plain(raw.branch.question).trim() ? { branch: { question: cut(plain(raw.branch.question).trim(), 300), ...(typeof raw.branch.id === "string" && /^[a-z0-9]{1,12}$/.test(raw.branch.id) ? { id: raw.branch.id } : {}), ...(raw.branch.fixed === true ? { fixed: true } : {}), ...(["other", "zoom"].includes(raw.branch.kind) ? { kind: raw.branch.kind } : {}) /* kind: «Anders erklärt» oder «Hineingeschaut», keine Frage der Person */ /* fixed: die Korrektur der Recherche steht schon im Abschnitt (section-research.js) */ } } : {};
  // myth: der Schritt zeigt einen verbreiteten Denkfehler (Idee 6); nur mit einem falschen Element sinnvoll.
  // Prüfung 6: «wrong» gilt nur in einem Denkfehler-Schritt, dessen swap alle falschen Elemente ausblendet. Blendet er nur einen Teil aus,
  // kommt der Rest dazu; sonst fallen «wrong» und «myth» weg (keine bleibende Warnfarbe, kein falsches Bild in der geerbten Tafel).
  const wrongIds = elements.filter((e) => e.wrong).map((e) => e.id), swapAt = lines.findIndex((l) => l.anim?.type === "swap" && l.anim.hide.some((id) => wrongIds.includes(id)));
  const isMyth = raw.myth === true && wrongIds.length > 0 && swapAt >= 0;
  if (isMyth) lines = lines.map((l, i) => (i === swapAt ? { ...l, anim: { ...l.anim, hide: [...new Set([...l.anim.hide, ...wrongIds])], show: l.anim.show.filter((id) => !wrongIds.includes(id)) } } : l));
  else if (wrongIds.length) elements = elements.map(({ wrong: _w, ...e }) => e);
  const myth = isMyth ? { myth: true } : {};
  return { title, scene: { elements }, lines, demo, ...(flow.length >= 2 ? { flow } : {}), ...(board ? { builds: true } : {}), ...cleanCommands(raw.commands), ...branch, ...myth };
}

// Das ganze Tafelbild eines Schritts: bei "builds" samt allem, was davor schon stand.
// Welche Antwort eine Abzweigung ist: ihre Kennung, bei älteren Lektionen der Fragetext.
const branchKey = (st) => (st?.branch ? (st.branch.id ? `#${st.branch.id}` : `?${st.branch.question}`) : null);
export function sceneOf(lesson, index) {
  const steps = arr(lesson?.steps);
  const step = steps[index];
  if (!step || step.image) return { elements: [], inherited: [], carried: [] };
  const chain = [];
  let j = index;
  // Ein gewöhnlicher Schritt zeichnet auf der Tafel des letzten gewöhnlichen weiter: Bildschritte und Abzweigungen (3a) dazwischen überspringt er
  // (Prüfung 11: bisher wurde er beim Anhängen flachgelegt, und die geerbte Tafel blieb bis zum Schrittende versteckt).
  // Prüfung 12: je Glied neu entschieden. Eine Abzweigung baut auf der Abzweigung derselben Frage direkt davor auf, sonst auf dem gewöhnlichen Schritt;
  // Abzweigungen anderer Fragen (2a vor einer zweiten Frage zu Schritt 2) zählen nicht.
  while (steps[j]?.builds) {
    const q = branchKey(steps[j]);
    let k = j - 1;
    while (k >= 0 && steps[k].image) k--;
    if (k >= 0 && steps[k].branch && (q === null || branchKey(steps[k]) !== q)) while (k >= 0 && (steps[k].image || steps[k].branch)) k--;
    if (k < 0) break;
    chain.unshift(steps[k]); j = k;
  }
  const before = chain.flatMap((st) => st.scene.elements);
  // carried: die Zeilen der Schritte davor (was sie zeigen und ihre Animation) – ihr Endzustand gilt auf der geerbten Tafel weiter, in dieser Reihenfolge.
  return { elements: [...before, ...step.scene.elements], inherited: before.map((e) => e.id), carried: chain.flatMap((st) => arr(st.lines).map((l) => ({ reveal: arr(l.reveal), anim: l.anim }))) };
}

// Ersatz in der Sprache der Lektion: der Satz ist Inhalt und wird so auch vorgelesen (6.12.2026)
function fallbackLesson(base = {}) {
  const en = base.language === "en";
  return {
    ...base,
    steps: [{ title: en ? "Note" : "Hinweis", scene: { elements: [] }, demo: null,
      lines: [{ text: en ? "This lesson could not be shown. Please try again." : "Diese Lektion konnte nicht dargestellt werden. Versuch es noch einmal.", language: en ? "en" : "de", reveal: [] }] }],
  };
}

// Eine Kartenseite ist ein blosser Text oder { text, language }; ohne Angabe gilt die Sprache der Lektion.
const side = (v, lang = "de") => ({ text: cut(isObj(v) ? v.text : v, 1000), language: (isObj(v) && str(v.language)) || lang });

// Tipps zum Weiterlernen: [{ topic, why }]
export function cleanTips(raw, max = 6) {
  return arr(raw).filter((t) => isObj(t) && str(t.topic).trim()).slice(0, max)
    .map((t) => ({ topic: t.topic.trim().slice(0, 200), why: str(t.why).trim().slice(0, 400), ...(t.language === "en" || t.language === "de" ? { language: t.language } : {}) })); // Sprache der Tipps (6.12.2026)
}

// Datum einer Quelle: JJJJ, JJJJ-MM oder JJJJ-MM-TT; Zeitstempel werden gekürzt, eine Jahreszahl angenommen.
// Unmögliche Daten und solche nach dem Stand der Lektion (sonst nach heute) fallen weg.
function sourceDate(d, asOf) {
  let t = typeof d === "number" && Number.isInteger(d) ? String(d) : str(d).trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(t)) t = t.slice(0, 10);
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(t);
  if (!m) return "";
  const [y, mo, da] = [Number(m[1]), m[2] ? Number(m[2]) : 0, m[3] ? Number(m[3]) : 0];
  if (y < 1900 || y > 2100 || (m[2] && (mo < 1 || mo > 12)) || (m[3] && !realDay(t, { future: true }))) return "";
  const limit = realDay(asOf) ? asOf : new Date().toISOString().slice(0, 10);
  return t > limit && t.slice(0, limit.length) !== limit.slice(0, t.length) ? "" : t;
}
// Grund einer Änderungsprüfung «geändert» (Paket offene Punkte, Punkt 1): fremder Text aus dem Task, bereinigt.
// Höchstens 5 Einträge, je eine Zeile bis 300 Zeichen, Adresse nur https; gilt nur für die Fassung mit diesem Stand (asOf).
const reasonLine = (v) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) : ""); // ohne Steuer- und Richtungszeichen (Prüfer, Befund 6)
export function cleanReason(x, asOf) {
  if (!isObj(x) || !realDay(x.at) || !asOf || x.asOf !== asOf) return null;
  const changed = arr(x.changed).slice(0, PRE).filter(isObj).map((c) => ({ url: typeof c.url === "string" && c.url.length <= 2000 && publicHttps(c.url) && !blockedSource(c.url) /* Sperrliste (Entscheid Guy, 5.12.2026) */ ? c.url : "", /* wie Aufträge mit Adresse: kein localhost, keine IP, kein interner Name (Prüfer, Befund 6) */ claim: reasonLine(c.claim), finding: reasonLine(c.finding) }))
    .filter((c) => c.claim || c.finding).slice(0, 5);
  return changed.length ? { at: x.at, asOf, changed } : null;
}
// Aus dem Ergebnis eines refresh «geändert»: nur, wenn die Lektion in diesem Lauf neu geschrieben wurde (Stand nicht älter als die Prüfung).
export function reasonOf(result, lesson, today) {
  const at = realDay(result?.checkedAt) ? result.checkedAt : today, asOf = realDay(lesson?.asOf) ? lesson.asOf : "";
  return asOf && asOf >= at ? cleanReason({ at, asOf, changed: result?.changed }, asOf) : null;
}

// Was eine Quelle belegt (4.12.2026, «Mehr Quellen»): Schritt-Indizes ab 1 und die Teile «Aktuelle Probleme», Voraussetzungen, häufige Fehler.
// Nur ganze Zahlen 1…n und diese drei Wörter; Doppeltes und alles andere fällt weg. Geprüft werden höchstens die ersten 40 Einträge.
// Eine Liste bleibt eine Liste, auch leer: «belegt nichts» ist das neue Format, kein fehlendes Feld einer alten Lektion (Prüfer, Befund 1).
const SUPPORT_WORDS = ["issues", "requirements", "pitfalls"];
export function cleanSupports(raw, n) {
  if (!Array.isArray(raw)) return undefined;
  const list = raw.slice(0, 40);
  const nums = [...new Set(list.filter((x) => Number.isInteger(x) && x >= 1 && x <= n))].sort((a, b) => a - b);
  const words = SUPPORT_WORDS.filter((w) => list.includes(w));
  return [...nums, ...words];
}
// Schrittnummern in "supports" auf eine neue Schrittfolge umrechnen (map: alter Index → neuer, ab 0); weggefallene Schritte fallen weg.
export const moveSupports = (sources, map) => arr(sources).map((s) => {
  if (!isObj(s) || !Array.isArray(s.supports)) return s;
  const moved = s.supports.map((x) => (Number.isInteger(x) ? (map(x - 1) ?? -2) + 1 : x)).filter((x) => !Number.isInteger(x) || x >= 1);
  return { ...s, supports: moved };
});
// «N von M Schritten belegt»: gezählt werden Schritte ohne Bild und ohne Abzweigung, belegt von einer Quelle, die als Beleg zählt.
// Ohne ein einziges "supports" (Lektion von vor dem 4.12.2026) gibt es keine Zählung. open: nicht belegte Schritte (Index ab 0).
// Quellen einer Prüfung («check», Änderungsprüfung) belegen die Schritte einer recherchierten Lektion nicht (Prüfung 15, Prüfer Befund 2);
// bei einer eigenen Unterlage sind sie die einzigen Belege («verify»).
export const proves = (s, lesson) => isObj(s) && isProof(s) && !s.blocked && (s.check !== true || lesson?.sourceType === "document");
export function coverage(lesson) {
  const sources = arr(lesson?.sources).filter(isObj);
  if (!newRule(lesson) && !sources.some((s) => Array.isArray(s.supports) && proves(s, lesson))) return null; // nur Belege, die zählen, lösen die Zählung aus (Nachprüfung N1)
  const hit = new Set(sources.filter((s) => proves(s, lesson)).flatMap((s) => arr(s.supports).filter(Number.isInteger)));
  // eigene Unterlage: Schritte ohne Sachaussage («braucht keinen Beleg», 14.12.2026) zählen nicht mit, ausser eine Quelle belegt sie doch
  const free = lesson?.sourceType === "document" ? new Set(arr(lesson?.noClaim).filter((k) => Number.isInteger(k) && !hit.has(k)).map((k) => k - 1)) : new Set();
  const counted = arr(lesson?.steps).map((s, i) => [s, i]).filter(([s, i]) => isObj(s) && !s.image && !s.branch && !free.has(i)).map(([, i]) => i);
  const open = counted.filter((i) => !hit.has(i + 1));
  // levels: Ampel je gezähltem Schritt («belegt», «unsicher»: nur eine Quelle, «nicht belegt»), siehe source-trust.js
  if (["website", "document"].includes(lesson?.sourceType)) return { n: counted.length - open.length, m: counted.length, open, free: [...free].sort((a, b) => a - b) }; // die Seite bzw. Unterlage ist selbst die Quelle: keine Ampel; free: ohne Beleg nötig (Index ab 0)
  // n zählt mit Ampel nur «belegt» (grün): die Kopfzeile nennt dieselbe Zahl wie die Ampel darunter (Prüfung 7); open bleibt «ohne jede Quelle»
  if (newRule(lesson)) return claimCoverage(lesson, counted);
  const levels = stepLevels(sources.filter((s) => proves(s, lesson)), counted); // jede Quelle zählt als eine, auch bei einem Thema, das nicht umstritten ist (Entscheid Guy, 11.12.2026)
  return { n: levels.filter((x) => x.level === "ok").length, m: counted.length, open, levels };
}
// Neue Regel (23.12.2026): die Ampel je Schritt kommt aus seinen Aussagen (claims.js), dazu die Summe je Stufe über alle gezählten Schritte.
const claimProofs = (lesson) => arr(lesson?.sources).filter((s) => isObj(s) && proves(s, lesson) && s.check !== true);
// Neue Regel: «ohne Beleg» (open) sind die Schritte ohne belegbare Aussage, auch wenn die Recherche kein "supports" schrieb
// Gesprochener Text und «abgeschnitten» des Schritts dazu (Prüfung PR 285, A4)
// Übersetzte Lektion (original): die Aussagen bleiben in der Sprache der Recherche, der Vergleich mit den Zeilen entfällt (B9)
export const translatedClaims = (l) => !!l?.claimsLang && l.claimsLang !== (l.language === "en" ? "en" : "de");
// übersetzt: ohne Vergleich mit den Zeilen, dafür höchstens «unsicher» (Prüfung PR 287, W6)
export const stepOpts = (base, st, translated = false) => ({ ...base, lines: translated ? null : arr(st?.lines).map((l) => l?.text ?? "").join(" "),
  more: st?.claimsMore === true, ...(translated ? { translated: true } : {}) });
function claimCoverage(lesson, counted) {
  const ok = claimProofs(lesson), base = claimOpts(lesson), steps = arr(lesson.steps), sum = { ok: 0, one: 0, new: 0, wait: 0, open: 0 };
  let weak = 0, noHint = 0, noHintWait = 0;
  const levels = counted.map((i) => { const c = stepClaims(steps[i]), opts = stepOpts(base, steps[i], translatedClaims(lesson));
    const s = { ok: 0, one: 0, new: 0, wait: 0, open: 0 };
    for (const x of c) { const { level, why } = claimLevel(x, ok, opts), no = !x.reported && (x.cross === "weak" || x.cross === "notfound");
      s[level]++; sum[level]++;
      if (["tooStrong", "crossFail", "outranked"].includes(why) || (why === "nohint" && no)) weak++; // von der Gegenprüfung nicht bestätigt
      else if (x.reported) noHintWait++; // gemeldet: noch zu prüfen
      // Fehlt «noch nicht erwiesen» im Satz, bleibt die Stufe «nicht belegt»; das Urteil der Gegenprüfung zählt trotzdem mit (Meldung Guy, 24.12.2026)
      else if (why === "nohint") { if (checkedOk(x, base.cross)) noHint++; else noHintWait++; } }
    return { i, n: c.length, level: stepLevelOf(c, ok, opts, s), wait: s.wait > 0 }; });
  const open = levels.filter((x) => x.level === "open").map((x) => x.i), done = sum.ok + sum.one + sum.new + noHint;
  // Zahlen der Gegenprüfung aus den Aussagen selbst gezählt, nicht aus den Angaben des Tasks (Prüfung PR 285, A2); «entfernt» kann nur der Task wissen
  const cc = base.cross ? lesson.crossCheck : null;
  const cross = cc ? { at: cc.at, checked: done + weak, confirmed: done, weakened: weak, removed: cc.removed ?? 0,
    wait: sum.wait + noHintWait, ...(noHint ? { noHint } : {}) } : null;
  return { n: levels.filter((x) => x.level === "ok").length, m: counted.length, open, levels, claims: sum, rule: TRUST_RULE, cross };
}
// "supports" erst prüfen, wenn die Schritte feststehen (gültig ist nur ein Schritt, den es gibt).
// newAt: alte → neue Schrittnummer (ab 1); fällt beim Einlesen ein Schritt weg, wandert der Beleg mit (Prüfung 5.12.2026)
const withSupports = (lesson, raws, newAt = null) => ({ ...lesson, sources: lesson.sources.map((s, k) => {
  const given = raws[k]?.supports, moved = newAt && Array.isArray(given) ? given.map((x) => (Number.isInteger(x) ? newAt.get(x) ?? 0 : x)) : given;
  const sup = cleanSupports(moved, arr(lesson.steps).length);
  return sup !== undefined ? { ...s, supports: sup } : s;
}) });

// Vertrauenslogik je Aussage (23.12.2026, claims.js): Art der Evidenz, Behörde statt Hersteller, Erst- und Letztautor
const sourceExtras = (s) => { const kind = ["vendor", "science", "expert", "press"].includes(s.kind) ? s.kind : "";
  const grade = cleanGrade(s.grade, kind), authors = cleanAuthors(s.authors);
  return { ...(grade ? { grade } : {}), ...(kind === "vendor" && s.authority === true ? { authority: true } : {}), ...(authors.length ? { authors } : {}) }; };
export function validateLesson(raw) {
  const problems = [];
  const r = isObj(raw) ? raw : {};
  // Grenze für das Datum einer Quelle: der letzte Tag, an dem Quellen gelesen wurden (Stand, Prüfung, «unverändert», Unterlagen-Prüfung).
  // Sonst fiele das Datum jeder neuen Prüf-Quelle weg, die jünger ist als der Stand (Prüfung 5.12.2026, Befund 2).
  const readAt = [r.asOf, r.checkedAt, r.confirmedAt, r.verifiedAt].filter((d) => realDay(d)).sort().at(-1) ?? "";
  // Sprache der Lektion: gilt für jede Zeile und Kartenseite, die keine eigene nennt.
  // Ältere Lektionen tragen die Sprache nur an den Zeilen: fehlt sie an der Lektion, gilt die der ersten Zeile (Prüfung 5, E3) – sonst gälte eine englische Lektion als deutsch.
  // Nur Englisch und nur, wenn jede Zeile mit Angabe englisch ist: eine Italienisch-Lektion mit deutscher Erklärung bleibt deutsch (Nachprüfung).
  const okLang = (v) => /^[a-z]{2}(-[A-Za-z]{2})?$/.test(str(v)), lineLangs = arr(r.steps).flatMap((s) => arr(s?.lines).map((l) => l?.language)).filter((v) => v != null);
  const lang = okLang(r.language) ? r.language : r.language == null && arr(arr(r.steps)[0]?.lines)[0]?.language === "en" && lineLangs.every((v) => v === "en") ? "en" : "de";
  const base = {
    schemaVersion: 1,
    id: str(r.id),
    language: lang,
    title: (str(r.title, "Ohne Titel") || "Ohne Titel").slice(0, 200),
    topic: str(r.topic, str(r.title)).slice(0, 200),
    status: r.status === "researched" && r.unverified !== true ? "researched" : "quick", // «nicht belegt» ist nie «recherchiert»
    asOf: realDay(r.asOf) ? r.asOf : "",
    // Wann «Aktuelle Probleme» und «In der Praxis» zuletzt für sich geprüft wurden (Teil-Aktualisierung)
    checkedAt: realDay(r.checkedAt) ? r.checkedAt : "",
    // Wann eine Änderungsprüfung die Lektion zuletzt als «unverändert» bestätigt hat (refresh mit ifChanged, 4.12.2026)
    confirmedAt: realDay(r.confirmedAt) ? r.confirmedAt : "",
    ...((c) => (c ? { changedReason: c } : {}))(cleanReason(r.changedReason, realDay(r.asOf) ? r.asOf : "")), // Grund einer Neufassung (Punkt 1)
    // Prüfung einer eigenen Unterlage (3.12.2026): veraltete Stellen, Datum und die bestätigten Suchbegriffe
    outdated: cleanOutdatedShape(r.outdated), verifiedAt: realDay(r.verifiedAt) ? r.verifiedAt : "", verifyTerms: cleanTerms(r.verifyTerms),
    sourceType: ["claude", "document", "website", "research"].includes(r.sourceType) ? r.sourceType : "claude",
    // «nicht belegt» trägt keine Quellen. Gesperrte Adressen bleiben sichtbar, zählen aber nicht als Beleg (bei einer Website-Lektion ist die Seite selbst die Quelle).
    sources: r.unverified === true ? [] : arr(r.sources).filter(isObj).slice(0, 30).map((s) => {
      const url = typeof s.url === "string" && s.url.length <= 2000 && /^https:\/\//i.test(s.url) && hostOf(s.url) && publicHttps(s.url) /* wie Belege: kein Benutzerteil, keine IP, kein internes Gerät (Sicherheitsprüfung 12.2026) */ ? s.url : "" /* auch HTTPS:// (Prüfung 5.12. Abend) */, blocked = !!url && blockedSource(url) && (r.sourceType !== "website" || s.check === true); // Quellen einer Prüfung sind nie die Seite selbst (Prüfung 14)
      // Datum der Quelle (Veröffentlichung oder letzte Aktualisierung) und Art: Hersteller, Wissenschaft, Fachblog, Redaktion
      return { title: plain(str(s.title, str(s.url))).trim().slice(0, 150), url, date: sourceDate(s.date, readAt), kind: (!blocked || blockKind(url) === "own") /* eigene Sperrliste: die Art bleibt gespeichert, falls die Adresse wieder freigegeben wird; angezeigt wird sie nicht */ && ["vendor", "science", "expert", "press"].includes(s.kind) ? s.kind : "", ...(blocked ? { blocked: true } : {}), ...(s.check === true ? { check: true } : {}),
        ...((o) => (o ? { origin: o } : {}))(cleanOrigin(s.origin)) /* Ursprung (Agentur, Pressemitteilung, Studie): dieselbe Meldung zählt einmal (11.12.2026) */,
        ...sourceExtras(s) };
    }),
    usedProfile: r.usedProfile === true,
    // Zielgruppe (zehnte Prüfung, 8.12.2026): im Modus «Kinder» entstandene Lektion; nur dieser eine feste Wert
    ...(r.audience === "kids" ? { audience: "kids" } : {}),
    // Propaganda-Schutz (6.12.2026): Protokoll der ausgeschlossenen Quellen; "contested": umstrittenes Thema (Politik, Zeitgeschehen); gesprochene Aussagen mit nur einer Quelle als Angabe dieser Quelle
    ...((e) => (e.length ? { excluded: e } : {}))(r.unverified === true ? [] : cleanExcluded(r.excluded)), ...(r.contested === true ? { contested: true } : {}),
    // Neue Vertrauenslogik (23.12.2026): vom Auftrag nach Regel 2 geschrieben, mit Ergebnis der Gegenprüfung; ohne: «nach alter Regel bewertet»
    ...(r.trust === TRUST_RULE && r.sourceType === "research" && r.unverified !== true
      ? { trust: TRUST_RULE, ...((c) => (c ? { crossCheck: c } : {}))(cleanCrossCheck(r.crossCheck)), ...(r.crossHold === true ? { crossHold: true } : {}), // aus einer Sicherung, wartet auf «Jetzt prüfen» (A-1)
        ...(["de", "en"].includes(r.claimsLang) && isObj(r.original) ? { claimsLang: r.claimsLang } : {}) } : {}), // nur mit übersetztem Original (W6)
    // Urteil der Recherche über die schnelle Antwort auf eine Frage (Unterlektion zu einem Abschnitt, 9.12.2026): fester Wert und ein Satz
    ...(isObj(r.answerCheck) && ["confirmed", "corrected", "partly", "open"].includes(r.answerCheck.verdict) && r.status === "researched" && r.unverified !== true ? { answerCheck: { verdict: r.answerCheck.verdict, note: cut(plain(typeof r.answerCheck.note === "string" ? r.answerCheck.note.replace(/\s+/g, " ") : "").trim(), 400) } } : {}),
    // Recherche ohne vertrauenswürdige Quelle: Lektion aus KI-Wissen, in der Lektion als «nicht belegt» gekennzeichnet
    ...(r.unverified === true ? { unverified: true } : {}),
    cloud: r.cloud === true,
    terms: arr(r.terms).filter((t) => isObj(t) && str(t.term).trim()).slice(0, 30).map((t) => ({ term: t.term.trim().slice(0, 200), hint: str(t.hint).slice(0, 1000) })),
    next: cleanTips(r.next, 5),
    // Bekannte aktuelle Probleme der Technologie: [{ title, text }]
    issues: arr(r.issues).filter((x) => isObj(x) && str(x.title).trim()).slice(0, 4).map((x) => ({ title: x.title.trim().slice(0, 200), text: str(x.text).trim().slice(0, 1000) })),
    cards: arr(r.cards).filter(isObj).slice(0, 60).map((c) => ({ front: side(c.front, lang), back: side(c.back, lang) }))
      .filter((c) => c.front.text && c.back.text),
    ...cleanPractice(r.practice),
    // «Echt ansehen»: Videos, Hersteller-Demos, Labs. Nur aus der gründlichen Recherche (geprüft); die Schnellversion würde Adressen erfinden.
    watch: (r.status === "researched" || (r.status === "quick" && r.downgraded === true)) && r.unverified !== true ? arr(r.watch).slice(0, PRE).filter((x) => isObj(x) && plain(x.title).trim() /* nicht nur Steuerzeichen (Prüfung 5, F3) */ && typeof x.url === "string" && x.url.length <= 2000 && /^https:\/\/\S+$/.test(x.url) && publicHttps(x.url) /* kein Benutzerteil (https://gut.ch@boese.ch), keine IP, kein internes Gerät (Sicherheitsprüfung 12.2026) */ && !blockedSource(x.url) /* Sperrliste (Entscheid Guy, 5.12.2026) */).slice(0, 3)
      .map((x) => ({ title: plain(x.title).trim().slice(0, 120), url: x.url, kind: ["video", "doc", "lab"].includes(x.kind) ? x.kind : "doc", ...(str(x.note).trim() ? { note: x.note.trim().slice(0, 80) } : {}) })) : [],
  };
  // Lektion für Kinder (Guy, 13.12.2026): als Quelle zählen nur Hersteller, Behörden und Wissenschaft (auch Museen, Hochschulen); keine Links
  // zum Ansehen (Videos, YouTube erst ab 16). Gilt auch, wenn der Task anderes schreibt.
  // Plattformen für Video, soziale Medien, Chat und Foren sowie Kurzlinks fallen weg, auch als «vendor» oder «science» (fünfzehnte Prüfung, A-3).
  const kidsKeep = base.audience === "kids" ? base.sources.map((x, i) => (["vendor", "science"].includes(x.kind) && !kidsPlatform(x.url) ? i : -1)).filter((i) => i >= 0) : null; // Stellen der erlaubten Quellen (für "supports")
  if (kidsKeep) { base.sources = kidsKeep.map((i) => base.sources[i]); base.watch = []; }
  // Prüfung 12 (A-1): dieselbe Regel für die übrigen Stellen mit Adresse oder Befehl. Der Grund der Neufassung bleibt als Text ohne Adresse;
  // veraltete Stellen (immer mit Adresse), aktuelle Probleme und Befehle zum Kopieren gibt es bei Kindern nicht, was immer der Task schreibt.
  // Befehle und «Aktuelle Probleme» fallen nur bei der Recherche weg (der Task liest fremde Seiten; sein Auftrag sagt «ohne commands»).
  // Nur die Schnellversion aus KI-Wissen (keine Website, keine Unterlage, keine Recherche) liest nichts Fremdes: eine Lektion für 12–18 zu «Python» behält ihre Code-Zeilen (Nachprüfung 12, N-4).
  const kidsTask = !!kidsKeep && !(base.sourceType === "claude" && r.status !== "researched" && r.downgraded !== true && r.unverified !== true);
  if (kidsKeep) {
    if (base.changedReason) base.changedReason = { ...base.changedReason, changed: base.changedReason.changed.map((c) => ({ ...c, url: "" })) };
    base.outdated = [];
    if (kidsTask) base.issues = [];
    if (kidsTask && base.practice?.guide) base.practice = { ...base.practice, guide: base.practice.guide.map((g) => ({ ...g, commands: [] })) };
  }
  // Eine Recherche ohne eine einzige brauchbare Quelle ist nicht «recherchiert» (Prüfung 9).
  // Gilt auch, wenn der Task die Art der Lektion falsch oder gar nicht angibt (Prüfung 10). Eine Website-Lektion ist nie «recherchiert», behält aber ihre Links.
  if (base.status === "researched" && base.sourceType === "website") base.status = "quick";
  // Herabgestuft (downgraded): gilt als Schnellversion, wird aber nicht «sofort» aus KI-Wissen ersetzt; die Lektion nennt den Grund.
  // Schon herabgestuft (eine zweite Prüfung, eine Sicherung): bleibt es, samt den Links zum Selbst-Ansehen (Prüfung 5.12. Abend)
  else if (base.status === "quick" && r.downgraded === true && base.sourceType !== "document" && base.sourceType !== "website") base.downgraded = true;
  else if (base.status === "researched" && base.sourceType !== "document" && !base.sources.some((x) => x.url && !x.blocked && !x.check /* Quellen einer Prüfung belegen die Schritte nicht (Prüfung 15) */)) { base.status = "quick"; base.downgraded = true; if (base.sourceType === "research") base.watch = []; }
  const rawAll = r.unverified === true ? [] : arr(r.sources).filter(isObj).slice(0, 30), rawSources = kidsKeep ? kidsKeep.map((i) => rawAll[i]) : rawAll; // dieselbe Reihenfolge wie base.sources
  if (!isObj(raw)) { problems.push("Lektion unbrauchbar"); return { lesson: fallbackLesson(base), problems }; }
  // Ein Schritt mit "builds" zeichnet auf der Tafel des letzten Tafelschritts weiter (Bildschritte dazwischen zählen nicht).
  // Wie in sceneOf: Eine Abzweigung (3a) baut auf dem Schritt direkt davor auf, ein gewöhnlicher Schritt auf dem letzten gewöhnlichen
  // (Abzweigungen dazwischen zählen nicht; Nachprüfung 11: sonst fielen beim Neueinlesen Pfeile und Elemente des Folgeschritts weg).
  let board = null, mainBoard = null, prevQ = null;
  // Vor dem Prüfen begrenzt (Prüfung 9): sonst kostet eine Datei mit tausenden weiterzeichnenden Schritten Minuten.
  const rawSteps = arr(r.steps), claimUrls = new Set(base.sources.map((x) => x.url).filter(Boolean));
  if (rawSteps.length > MAX_STEPS) problems.push(`Zu viele Schritte, auf ${MAX_STEPS} gekürzt`);
  const mapped = rawSteps.slice(0, MAX.raw).map((s, i) => {
    // Weiterzeichnen hat eine Grenze: steht schon zu viel an der Tafel, beginnt der Schritt mit leerer Tafel.
    const isBranch = isObj(s) && isObj(s.branch) && !!plain(s.branch.question).trim(); // gleiche Regel wie in cleanStep
    const q = isBranch ? branchKey({ branch: { question: cut(plain(s.branch.question).trim(), 300), id: typeof s.branch.id === "string" && /^[a-z0-9]{1,12}$/.test(s.branch.id) ? s.branch.id : "" } }) : null;
    const under = isBranch && prevQ === q ? board : mainBoard; // wie in sceneOf
    const full = isObj(s) && s.builds === true && !!under && under.ids.size >= MAX.board;
    if (full) problems.push(`Schritt ${i + 1}: Tafel voll, beginnt neu`);
    const st = cleanStep(s, i, problems, isObj(s) && s.builds === true && !full ? under : null, lang);
    const claims = st && !st.image && isObj(s) ? cleanClaims(s.claims, claimUrls) : [];
    if (claims.length) st.claims = claims; // Aussagen mit Belegstelle (23.12.2026)
    const over = claims.length >= MAX_CLAIMS && (s.claimsMore === true || cleanClaims(s.claims, claimUrls, MAX_CLAIMS + 1).length > MAX_CLAIMS);
    if (over) st.claimsMore = true; // abgeschnitten: höchstens «unsicher» (bleibt beim nächsten Einlesen)
    if (st && !st.image) {
      const own = st.scene.elements;
      board = {
        ids: new Set([...(st.builds ? under.ids : []), ...own.map((e) => e.id)]),
        stations: new Set([...(st.builds ? under.stations : []), ...own.filter((e) => e.type !== "arrow").map((e) => e.id)]),
        boxes: new Set([...(st.builds ? under.boxes : []), ...own.filter((e) => e.type === "box").map((e) => e.id)]),
      };
      if (!st.branch) mainBoard = board;
      prevQ = branchKey(st);
    }
    return st;
  });
  let steps = mapped.filter(Boolean);
  const newAt = new Map(); mapped.forEach((st, i) => { if (st) newAt.set(i + 1, newAt.size + 1); });
  if (steps.length > MAX_STEPS) steps = steps.slice(0, MAX_STEPS);
  if (kidsTask) steps = steps.map(({ commands: _c, ...st }) => st); // Lektion für Kinder: keine Befehle zum Kopieren (Prüfung 12, A-1)
  if (!steps.length) { problems.push("Keine Schritte"); return { lesson: fallbackLesson({ ...base, status: "quick" }), problems }; }
  if (steps.length < MIN_STEPS) problems.push(`Nur ${steps.length} Schritte`);
  // Veraltete Stellen wandern wie die Belege mit; ein weggefallener oder nicht vorhandener Schritt nimmt seine Stelle mit (Prüfung 5.12.2026, Klein)
  const outdated = base.outdated.map((x) => ({ ...x, step: newAt.get(x.step) ?? 0 })).filter((x) => x.step >= 1 && x.step <= steps.length);
  // «braucht keinen Beleg» (14.12.2026): Schritte einer Unterlage ohne prüfbare Sachaussage (Überblick, Zusammenfassung, eigene Entscheide), vom Task gemeldet
  const nc = [...new Set(arr(r.noClaim).filter((k) => Number.isInteger(k)).map((k) => newAt.get(k) ?? 0))].filter((k) => k >= 1 && k <= steps.length && isObj(steps[k - 1]) && !steps[k - 1].image && !steps[k - 1].branch).sort((a, b) => a - b);
  return { lesson: withSupports({ ...base, steps, outdated, ...(nc.length ? { noClaim: nc } : {}) }, rawSources, newAt), problems };
}
// Eigener Abschnitt (Abzweigung) nach «Ganze Lektion gründlich recherchieren» (i ab 0): "ok" = belegt (zwei voneinander unabhängige Quellen, wie bei jedem
// Schritt; Entscheid Guy, 11.12.2026), "unsure" = nur eine unabhängige Quelle, "" = keine Quelle oder kein eigener Abschnitt (Prüfung 12.12.2026: vorher genügte eine).
// Ampel eines Schritts nach neuer Regel (aus seinen Aussagen), für Unterlektionen und Abzweigungen
export const stepClaimLevel = (lesson, i) => { const st = arr(lesson?.steps)[i];
  return stepLevelOf(arr(st?.claims), claimProofs(lesson), stepOpts(claimOpts(lesson), st, translatedClaims(lesson))); };
export const branchLevel = (lesson, i) => { if (!arr(lesson?.steps)[i]?.branch || !isResearched(lesson)) return "";
  if (newRule(lesson)) { const lv = stepClaimLevel(lesson, i);
    return lv === "open" ? "" : lv; }
  const n = independentCount(arr(lesson.sources).slice(0, 30).filter((s) => proves(s, lesson) && s.check !== true && arr(s.supports).includes(i + 1))); return n >= 2 ? "ok" : n ? "unsure" : ""; };
export const branchProven = (lesson, i) => branchLevel(lesson, i) === "ok";
// Kennung je eigenem Abschnitt (wie branchKey): mit ihr lässt sich prüfen, ob nach einer Neufassung jeder Abschnitt noch da ist.
export const branchKeys = (lesson) => [...new Set(arr(lesson?.steps).map(branchKey).filter(Boolean))];
// Neufassung durch den Task seit der Sicherung former/{id}? Stand ab dem Vortag der Sicherung (Zeitzone des Tasks), recherchiert oder «nicht belegt»,
// Schritte anders als gesichert und keine eigene Bearbeitung danach: eigene Bearbeitungen setzen editedAt, der Task schreibt ohne (Prüfung 9.12.2026).
// lesson: geprüfte Lektion; editedAt: aus dem gespeicherten Dokument (validateLesson lässt es weg).
export function rewroteSince(lesson, editedAt, former) {
  if (!isObj(former) || !isObj(former.lesson) || !isObj(lesson) || !(lesson.status === "researched" || lesson.unverified === true)) return false;
  const saved = Date.parse(former.savedAt), at = /^\d{4}-\d{2}-\d{2}$/.test(lesson.asOf ?? "") ? Date.parse(lesson.asOf) : NaN;
  if (!Number.isFinite(saved) || !Number.isFinite(at) || at < Math.floor(saved / 86400000) * 86400000 - 86400000) return false;
  if (typeof editedAt === "string" && editedAt.slice(0, 24) > String(former.savedAt)) return false;
  return JSON.stringify(validateLesson(former.lesson).lesson.steps) !== JSON.stringify(arr(lesson.steps));
}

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
  "sputniknews.cn", "sputniknews.africa", "sputnikportal.rs", "rtde.site", "freedert.online", "swentr.site", // Nebenadressen und Spiegel (Prüfung 7)
  // China, Iran, Nordkorea (Staatsmedien)
  "globaltimes.cn", "cgtn.com", "chinadaily.com.cn", "xinhuanet.com", "news.cn", "people.cn", "people.com.cn", "presstv.ir", "presstv.co.uk", "kcna.kp",
  // Bekannte Desinformations- und Verschwörungsseiten
  "infowars.com", "naturalnews.com", "globalresearch.ca", "thegatewaypundit.com", "veteranstoday.com", "beforeitsnews.com", "newspunch.com", "thepeoplesvoice.tv",
  "principia-scientific.com", "principia-scientific.org", "kla.tv", "compact-online.de", "pi-news.net", "anonymousnews.org", "report24.news", "uncutnews.ch", "auf1.tv",
  "wochenblick.at", "legitim.ch", "kenfm.de", "apolut.net"
];

// Kurzlink-Dienste verbergen das Ziel: nie ein Beleg (Prüfung 7)
export const SHORTENERS = ["t.co", "bit.ly", "bitly.com", "tinyurl.com", "goo.gl", "ow.ly", "is.gd", "v.gd", "buff.ly", "lnkd.in", "cutt.ly", "rb.gy", "tiny.cc", "t.ly", "shorturl.at", "rebrand.ly", "j.mp"]; // auch mit Unteradresse (preview.tinyurl.com; Prüfung 8)
// Offene Mitmach-Lexika, Foren und Frage-Antwort-Seiten (Prüfung 10): zählen nie als Beleg, was immer der Task dazu einträgt. Seit Prüfung 8 hier, damit auch «Immer vertrauen» sie kennt.
export const BLOCKED = ["wikipedia.org", "wiktionary.org", "wikibooks.org", "wikiwand.com", "reddit.com", "redd.it", "mathoverflow.net", "stackoverflow.com", "stackexchange.com", "superuser.com", "serverfault.com", "askubuntu.com", "stackapps.com", "quora.com", "wikipedia.de", "wikidata.org", "wikimedia.org", "wikiversity.org", "wikiquote.org", "wikisource.org", "wikivoyage.org", "wikinews.org"]; // Wikimedia-Projekte und stackapps.com seit Prüfung 15
// Kurzadressen der gesperrten Seiten (Prüfung 13); seit Prüfung 16 auch wikipedia.com und Nebenadressen von Reddit
export const BLOCKED_SHORT = ["w.wiki", "qr.ae", "stackoverflow.co", "wikipedia.com", "redditmedia.com", "reddit.app.link"];
// Spiegel der gesperrten Seiten (Prüfung vom 5.12.2026, Nachmittag)
export const MIRRORS = ["wikizero.com", "wikimili.com", "dewiki.de", "wiki2.org", "wikiless.org", "wikiwand.net", "wiki.edu.vn", "infogalactic.com"];
// Endung aus Buchstaben oder in Punycode («xn--p1ai» für .рф): Umlaut- und kyrillische Adressen werden in Punycode gespeichert (Prüfung 7)
const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,24}|xn--[a-z0-9-]{1,59})$/;
const puny = (host) => { if (/^[a-z0-9.-]*$/.test(host)) return host; try { return new URL(`https://${host}/`).hostname.toLowerCase().replace(/\.+$/, ""); } catch { return ""; } };
export const MAX_HOSTS = 50;
const SUFFIX = /^(?:co|com|org|net|ac|gov|edu|gv|or)\.[a-z]{2}$/;
// Sammeldienste mit vielen fremden Autoren: als Ganzes nie «immer vertrauen»
const SHARED = ["github.io", "blogspot.com", "wordpress.com", "medium.com", "substack.com", "youtube.com", "facebook.com", "x.com", "twitter.com", "linkedin.com", "tiktok.com", "telegram.org", "t.me",
  // Hosting-Endungen, unter denen jede und jeder eine Seite anlegt (Prüfung 9): die eigene Unteradresse («meinblog.pages.dev») bleibt möglich
  "web.app", "firebaseapp.com", "azurewebsites.net", "azurestaticapps.net", "pages.dev", "workers.dev", "netlify.app", "vercel.app", "herokuapp.com", "onrender.com", "fly.dev", "glitch.me", "replit.app", "repl.co", "github.com", "githubusercontent.com", "gitlab.io", "gitlab.com", "bitbucket.io",
  "readthedocs.io", "sites.google.com", "docs.google.com", "drive.google.com", "notion.site", "wixsite.com", "weebly.com", "tumblr.com", "livejournal.com", "wordpress.org", "ghost.io", "hashnode.dev", "dev.to", "blob.core.windows.net", "web.core.windows.net", "s3.amazonaws.com", "amazonaws.com", "cloudfront.net",
  "translate.goog", "cdn.ampproject.org", "instagram.com", "threads.net", "vk.com", "pastebin.com"];
const sharedHost = (h) => SHARED.includes(h) || /^blogspot\.(?:[a-z]{2,3}|com?\.[a-z]{2})$/.test(h); // blogspot.ch, blogspot.co.uk …
// Eigene Liste aus einem Textfeld: eine Adresse pro Zeile (auch mit Komma oder Leerzeichen getrennt, mit https:// oder Pfad). Nur gültige Hostnamen, ohne «www.».
export function parseHosts(text) { return readHosts(text).hosts; }
// Wie parseHosts, dazu die Zeilen, die keine gültige Adresse sind (rejected): die Einstellungen nennen sie, statt sie still zu verwerfen.
export function readHosts(text) {
  const out = [], rejected = [];
  for (const raw of (Array.isArray(text) ? text.join("\n") : String(text ?? "")).slice(0, 8000).split(/[\s,;]+/)) {
    if (!raw) continue;
    const host = puny(raw.toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/+/, "").replace(/^[^@/]*@/, "").split(/[/?#:]/)[0].replace(/^www\./, "").replace(/\.+$/, "")).replace(/^www\./, "");
    if (!HOST.test(host) || SUFFIX.test(host)) { if (rejected.length < 10 && !rejected.includes(raw.slice(0, 80))) rejected.push(raw.slice(0, 80)); continue; } // «co.uk» allein träfe jede Seite des Landes
    if (!out.includes(host)) out.push(host);
    if (out.length >= MAX_HOSTS) break;
  }
  return { hosts: out, rejected };
}

const under = (host, list) => list.some((b) => host === b || host.endsWith(`.${b}`));
const hostOf = (u) => { try { return new URL(String(u)).hostname.toLowerCase().replace(/\.+$/, ""); } catch { return ""; } };
let own = { block: [], trust: [] }, device = { block: [], trust: [] };
// Bestätigte Listen je Gerät (Prüfung 7, Sicherheit): in settings/main kann auch ein fehlgeleiteter Task schreiben. Wie bei der Task-ID gilt darum nur,
// was auf diesem Gerät eingetragen oder bestätigt wurde. Weicht die Datenbank ab: «Immer vertrauen» = nur was beide nennen (Schnittmenge),
// «Nie verwenden» = was eine von beiden nennt (Vereinigung); Sperren aus einer Sicherung (hold) gelten erst nach «Übernehmen».
// Ohne Merkliste auf dem Gerät (erster Start, kein localStorage) gilt der Stand der Datenbank und wird gemerkt.
const LIST_KEY = "wandtafel.sourceLists";
let memory = null, pending = null;
export function setListStorage(storage) { memory = storage && typeof storage.getItem === "function" ? storage : null; pending = null; }
const remembered = () => { if (!memory) return null;
  try { const v = JSON.parse(memory.getItem(LIST_KEY) ?? "null"); return v && typeof v === "object" && !Array.isArray(v) ? { trust: parseHosts(v.trust), block: parseHosts(v.block), hold: parseHosts(v.hold) } : null; } catch { return null; } };
const remember = (v) => { try { memory?.setItem(LIST_KEY, JSON.stringify(v)); return true; } catch { return false; } };
// Nie vertrauenswürdig, was immer in «Immer vertrauen» steht: feste Sperrlisten (Propaganda, Mitmach-Lexika, Foren), Kurzlinks, Sammeldienste (Prüfung 8: vorher nur Propaganda und Sammeldienste)
const neverTrust = (h) => under(h, PROPAGANDA) || under(h, BLOCKED) || under(h, MIRRORS) || under(h, BLOCKED_SHORT) || under(h, SHORTENERS) || sharedHost(h);
const usable = (trust, block) => trust.filter((h) => !under(h, block) && !neverTrust(h));
// Die eigenen Listen gelten für die ganze App (gesetzt, sobald die Einstellungen gelesen oder gespeichert sind). Steht eine Adresse in beiden, gilt «Nie verwenden».
// confirm: die Listen wurden eben auf diesem Gerät eingetragen oder mit «Übernehmen» bestätigt.
export function setOwnLists(settings, { confirm = false } = {}) {
  const block = parseHosts(settings?.blockHosts), trust = parseHosts(settings?.trustHosts);
  // confirm: true = beide Listen, sonst die genannten ("trust", "block"): nur was hier geändert wurde, gilt als bestätigt (Nachprüfung 7)
  const keys = confirm === true ? ["trust", "block"] : Array.isArray(confirm) ? confirm : [];
  let mem = remembered();
  pending = null;
  if (!memory || !mem) { if (memory) remember({ trust, block, hold: [] }); device = { trust, block }; own = { block, trust: usable(trust, block) }; return own; }
  if (keys.length) { mem = { trust: keys.includes("trust") ? trust : mem.trust, block: keys.includes("block") ? block : mem.block, hold: keys.includes("block") ? [] : mem.hold }; remember(mem); }
  const hold = mem.hold.filter((h) => block.includes(h) && !mem.block.includes(h));
  // Die Merkliste folgt nur der sicheren Richtung: was die Datenbank nicht mehr vertraut, vertraut auch dieses Gerät nicht mehr; was sie neu sperrt, bleibt hier gesperrt.
  const keep = mem.trust.filter((h) => trust.includes(h)), all = [...new Set([...mem.block, ...block.filter((h) => !hold.includes(h))])].slice(0, MAX_HOSTS);
  if (keep.length !== mem.trust.length || all.length !== mem.block.length || hold.length !== mem.hold.length) remember({ trust: keep, block: all, hold });
  const diff = { trustNew: trust.filter((h) => !keep.includes(h)), blockGone: all.filter((h) => !block.includes(h)), blockHeld: hold };
  if (Object.values(diff).some((l) => l.length)) pending = diff;
  device = { trust: keep, block: all };
  own = { block: all, trust: usable(keep, all) };
  return own;
}
// Was die Datenbank anders nennt als dieses Gerät (null: nichts). trustNew und blockHeld gelten noch nicht, blockGone bleibt gesperrt.
export const pendingLists = () => (pending ? Object.fromEntries(Object.entries(pending).map(([k, v]) => [k, [...v]])) : null);
// Die auf diesem Gerät gültigen Listen, wie die Einstellungen sie zeigen (auch Einträge, die nie gelten): ohne unbestätigte fremde Einträge, mit den eigenen Sperren.
export const deviceLists = () => ({ trustHosts: device.trust.join("\n"), blockHosts: device.block.join("\n") });
// Sperren aus einer eingelesenen Sicherung: gelten erst nach «Übernehmen» (nur wo es eine Merkliste gibt).
export function holdBlocks(hosts) { const mem = remembered(); if (!mem) return; remember({ ...mem, hold: [...new Set([...mem.hold, ...parseHosts(hosts).filter((h) => !mem.block.includes(h))])].slice(0, MAX_HOSTS) }); }
// Einträge in «Immer vertrauen», die nie gelten: feste Sperrliste, Sammeldienst oder zugleich in «Nie verwenden».
export const uselessTrust = (trustText, blockText) => { const block = parseHosts(blockText); return parseHosts(trustText).filter((h) => under(h, block) || neverTrust(h)); };
// Eine Prüfung ohne die eigene Sperrliste (beim Einlesen und Speichern: eine eigene Sperre soll umkehrbar bleiben und nichts dauerhaft herabstufen).
export function withoutOwnBlock(fn) { const kept = own; own = { ...own, block: [] }; try { return fn(); } finally { own = kept; } }
export const ownLists = () => ({ block: [...own.block], trust: [...own.trust] });
export const propagandaHost = (host) => under(String(host ?? ""), PROPAGANDA);
export const shortenerHost = (host) => under(String(host ?? ""), SHORTENERS);
export const ownBlockedHost = (host) => under(String(host ?? ""), own.block);
export const trustedUrl = (url) => { const h = hostOf(url); return !!h && under(h, own.trust); };
// Warum eine gesperrte Adresse nicht zählt: "own" (eigene Liste), "propaganda" (feste Liste), sonst "forum" (Mitmach-Lexikon, Forum, Frage-Antwort-Seite).
// Auch für Kopien (Lesedienst, Archiv, Übersetzer, EZproxy), die eine gesperrte Adresse in sich tragen (Prüfung 8): sonst stünde bei einer eigenen Sperre nur «kein Beleg».
// Auch mehrfach kodiert, hinter der Bing-Umleitung (u=a1<Base64>) und in der Google-Form mit «--» (Prüfung 9): sonst hiesse der Grund «forum» und die Adresse bliebe ein Link.
const spelled = (url) => { const texts = [String(url ?? "").normalize("NFKC")];
  for (let i = 0; i < 3; i++) { const t = texts[texts.length - 1], d = t.replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return m; } }); if (d === t) break; texts.push(d); }
  for (const t of [...texts]) for (const m of [...t.matchAll(/[?&]u=a1([A-Za-z0-9_-]+)/g)].slice(0, 4)) { try { texts.push(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { /* keine Adresse */ } }
  return texts.map((t) => t.normalize("NFKC").toLowerCase()); };
const names = (texts, list) => list.length > 0 && texts.some((t) => list.some((b) => { for (const f of new Set([b, b.replace(/\./g, "-"), b.replace(/-/g, "--").replace(/\./g, "-")])) for (let i = t.indexOf(f); i >= 0; i = t.indexOf(f, i + 1)) if (!/[a-z0-9]/.test(t[i - 1] ?? "") && !/[a-z0-9-]/.test(t[i + f.length] ?? "")) return true; return false; }));
export const blockKind = (url) => { const h = hostOf(url); if (ownBlockedHost(h)) return "own"; if (propagandaHost(h)) return "propaganda"; const t = spelled(url); return names(t, own.block) ? "own" : names(t, PROPAGANDA) ? "propaganda" : "forum"; };
export const BLOCK_TEXT = { own: "kein Beleg: deine Sperrliste", propaganda: "kein Beleg: Propaganda-Sperrliste", forum: "kein Beleg" };

// Herausgeber einer Adresse, grob: die letzten zwei Namensteile (drei bei «co.uk», «com.au» usw.). Zwei Seiten desselben Herausgebers sind nicht unabhängig.
const SECOND = ["co", "com", "org", "net", "ac", "gov", "edu", "gv", "or"];
// Archiv-, Lese- und Übersetzerkopie: die getragene Adresse ("" = keine). Dieselbe Seite unter zwei Adressen ist ein Beleg, nicht zwei (Prüfung 7).
const COPY_PATH = ["r.jina.ai", "12ft.io", "1ft.io", "removepaywall.com", "smry.ai"];
const REDIRECTS = [[/^google\.[a-z.]+$/, /^\/url\?/i, "q|url"], [/^(?:[a-z0-9-]+\.)?bing\.com$/, /^\/ck\/a\?/i, "u"], [/^duckduckgo\.com$/, /^\/l\/?\?/i, "uddg"],
  [/^lm?\.facebook\.com$/, /^\/l\.php\?/i, "u"], [/^translate\.yandex\.[a-z.]+$/, /^\/translate\/?\?/i, "url"]];
export const AMP_PATH = /^\/(?:c|v|i|wp)\/(?:s\/)?((?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]\S*)?)$/i;
const hostLike = (v) => /^(?:https?:\/\/)?(?:[^/@\s]*@)?(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+(?:[:/?#]|$)/i.test(String(v ?? "")); // beginnt mit einem Hostnamen mit Punkt
function carriedUrl(url) {
  const host = hostOf(url).replace(/^www\./, ""); let raw = String(url ?? ""); try { raw = decodeURIComponent(raw); } catch { /* bleibt */ }
  const tail = raw.replace(/^https?:\/\/[^/?#]*/i, ""), abs = (v) => (v ? (/^https?:\/\//i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`) : "");
  if (host === "web.archive.org" || host === "archive.org") return abs(/^\/web\/[^/]*\/(.+)$/i.exec(tail)?.[1]);
  if (/^archive\.(ph|is|today|li|vn|fo|md)$/.test(host)) return abs(/(https?:\/\/\S+)$/i.exec(tail)?.[1] ?? /^\/(?:[^/]+\/)?((?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/.*)?)$/i.exec(tail)?.[1]);
  if (COPY_PATH.includes(host)) return abs(/^\/(?:proxy\/?\?[^#]*?(?:url|q)=)?(https?:\/\/\S+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/.*)?)$/i.exec(tail)?.[1]);
  if (host === "webcache.googleusercontent.com") return abs(/[?&]q=cache:(?:[^:/]*:)?(https?:\/\/[^&\s]+|[^&\s]+)/i.exec(tail)?.[1]);
  if (/^translate\.google\.[a-z.]+$/.test(host)) return abs(/[?&]u=(https?:\/\/[^&\s]+|[^&\s]+)/i.exec(tail)?.[1]);
  if (/^google\.[a-z.]+$/.test(host) && /^\/amp\//i.test(tail)) { const v = /^\/amp\/(?:s\/)?([^\s?#]+)/i.exec(tail)?.[1] ?? ""; return hostLike(v) ? abs(v) : ""; }
  // Reine Umleitungen tragen die Seite in der Abfrage: dieselbe Seite direkt und über die Umleitung ist ein Herausgeber, nicht zwei (Prüfung 9).
  for (const [h, path, key] of REDIRECTS) if (h.test(host) && path.test(tail)) {
    const v = new RegExp(`[?&](?:${key})=(https?:\\/\\/[^&\\s]+|[^&#\\s]+)`, "i").exec(tail)?.[1] ?? "";
    if (host.endsWith("bing.com")) { try { const d = /^a1/.test(v) ? atob(v.slice(2).replace(/-/g, "+").replace(/_/g, "/")) : ""; return hostLike(d) ? abs(d) : ""; } catch { return ""; } }
    return hostLike(v) ? abs(v) : ""; // nur eine Adresse mit Hostnamen; «q=foo» ist ein Suchwort, kein Herausgeber (Nachprüfung 9)
  }
  // AMP-Cache in der Pfadform: cdn.ampproject.org/c/s/<Seite> (Prüfung 8)
  if (host === "cdn.ampproject.org" || host.endsWith(".cdn.ampproject.org")) { const m = AMP_PATH.exec(tail); if (m) return abs(m[1]); }
  for (const end of [".translate.goog", ".cdn.ampproject.org"]) if (host.endsWith(end)) return abs(host.slice(0, -end.length).replace(/--/g, "\u0000").replace(/-/g, ".").replace(/\u0000/g, "-"));
  return "";
}
// Kopien lösen sich beliebig tief zur getragenen Seite auf; nach MAX_COPY Hüllen gilt die Adresse als keine Seite ("": kein Beleg) statt als eigene Seite (Nachprüfung 7).
const MAX_COPY = 8;
export function siteOf(url) {
  let u = url;
  for (let n = 0; ; n++) { const inner = carriedUrl(u); if (!inner || !hostOf(inner)) break; if (n >= MAX_COPY) return ""; u = inner; }
  const parts = hostOf(u).replace(/^www\./, "").split(".").filter(Boolean);
  if (parts.length <= 2) return parts.join(".");
  return parts.slice(parts[parts.length - 1].length === 2 && SECOND.includes(parts[parts.length - 2]) ? -3 : -2).join(".");
}

// Agenturen (Entscheid Guy, 11.12.2026): Dieselbe Agenturmeldung auf mehreren Zeitungsseiten ist eine Quelle, nicht mehrere.
// Belegt: Zeitungen übernehmen Agenturtexte oft fast wörtlich (Boumans u. a. 2018, International Journal of Communication 12; Lewis, Williams, Franklin 2008, Journalism Studies 9).
// id: feste Kennung; hosts: eigene Adressen der Agentur; names: Schreibweisen im Feld origin; title: Muster im Titel (nur eindeutige Namen).
export const AGENCIES = [
  { id: "reuters", hosts: ["reuters.com"], names: ["reuters", "thomson reuters"], title: /\breuters\b/i },
  { id: "ap", hosts: ["apnews.com", "ap.org"], names: ["ap", "associated press", "the associated press"], title: /\bassociated press\b|\(ap\)/i },
  { id: "afp", hosts: ["afp.com"], names: ["afp", "agence france-presse", "agence france presse"], title: /\bafp\b|\bagence france[- ]presse\b/i },
  { id: "dpa", hosts: ["dpa.com", "dpa-international.com", "dpa.de"], names: ["dpa", "deutsche presse-agentur", "deutsche presse agentur", "dpa-afx"], title: /\bdpa\b|\bdeutsche presse-agentur\b/i },
  { id: "keystone-sda", hosts: ["keystone-sda.ch", "sda.ch"], names: ["keystone-sda", "keystone sda", "sda", "ats", "keystone-ats", "sda-ats", "schweizerische depeschenagentur"], title: /\bkeystone-sda\b|\bkeystone-ats\b|\(sda\)|\(ats\)/i },
  { id: "apa", hosts: ["apa.at"], names: ["apa", "austria presse agentur"], title: /\baustria presse agentur\b/i },
  { id: "ansa", hosts: ["ansa.it"], names: ["ansa"], title: /\(ansa\)/i },
  { id: "efe", hosts: ["efe.com"], names: ["efe", "agencia efe"], title: /\bagencia efe\b|\(efe\)/i },
  { id: "epd", hosts: ["epd.de"], names: ["epd", "evangelischer pressedienst"], title: /\(epd\)/i },
  { id: "kna", hosts: ["kna.de"], names: ["kna", "katholische nachrichten-agentur"], title: /\(kna\)/i },
  { id: "anp", hosts: ["anp.nl"], names: ["anp"], title: /\(anp\)/i },
  { id: "belga", hosts: ["belganewsagency.eu", "belga.be"], names: ["belga"], title: /\bbelga\b/i },
  { id: "pa", hosts: ["pa.media"], names: ["pa media", "press association"], title: /\bpa media\b/i },
  { id: "upi", hosts: ["upi.com"], names: ["upi", "united press international"], title: /\bunited press international\b/i },
  { id: "kyodo", hosts: ["kyodonews.net"], names: ["kyodo", "kyodo news"], title: /\bkyodo\b/i },
  { id: "bloomberg", hosts: ["bloomberg.com"], names: ["bloomberg", "bloomberg news"], title: /\bbloomberg\b/i }
];
// Ursprung einer Quelle (Feld "origin" der Recherche): Agentur, Pressemitteilung oder Studie, die die Seite wiedergibt. Fremder Text: bereinigt, kurz.
export const cleanOrigin = (v) => line(v, 100);
const ORIGIN_NORM = (v) => cleanOrigin(v).toLowerCase().replace(/[«»"'“”‘’()[\]]/g, "").replace(/\s+/g, " ").trim();
// Kennung des Ursprungs ("" = keiner erkennbar): "agency:<id>" für eine Agentur (aus origin, eigener Adresse oder Titel), "site:<Herausgeber>" für eine Adresse, sonst "text:<origin>".
export function originOf(s) {
  const o = ORIGIN_NORM(s?.origin);
  if (o) {
    const a = AGENCIES.find((x) => x.names.includes(o) || x.names.includes(o.replace(/^(?:nach |laut |quelle:? |mit material von )/, "")));
    if (a) return `agency:${a.id}`;
    if (hostLike(o) && !/\s/.test(o)) { const site = siteOf(/^https?:\/\//.test(o) ? o : `https://${o}`); if (site) { const ag = AGENCIES.find((x) => x.hosts.includes(site)); return ag ? `agency:${ag.id}` : `site:${site}`; } }
    return `text:${o}`;
  }
  const site = siteOf(s?.url), own = AGENCIES.find((x) => x.hosts.includes(site));
  if (own) return `agency:${own.id}`;
  const t = typeof s?.title === "string" ? s.title.slice(0, 300) : "", byTitle = AGENCIES.find((x) => x.title.test(t));
  return byTitle ? `agency:${byTitle.id}` : "";
}
// Wie viele voneinander unabhängige Quellen: Zwei Quellen hängen zusammen, wenn sie denselben Herausgeber (siteOf) oder denselben Ursprung haben,
// auch über Ketten. Der Ursprung kann nur verbinden, nie trennen: Zwei Seiten eines Hauses bleiben eine Quelle, was immer "origin" sagt.
export function independentCount(list) {
  const items = (Array.isArray(list) ? list : []).map((s) => { const site = siteOf(s?.url); if (!site) return null; const keys = [`site:${site}`]; const own = AGENCIES.find((x) => x.hosts.includes(site)); if (own) keys.push(`agency:${own.id}`); const o = originOf(s); if (o) keys.push(o); return keys; }).filter(Boolean);
  const parent = items.map((_, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i]))), seen = new Map();
  items.forEach((keys, i) => { for (const k of keys) { if (seen.has(k)) parent[find(i)] = find(seen.get(k)); else seen.set(k, i); } });
  return new Set(items.map((_, i) => find(i))).size;
}

// Ampel je Schritt. sources: nur Quellen, die als Beleg zählen (schema.js: proves). counted: Indizes der gezählten Schritte (ab 0).
// Grün («belegt»): zwei voneinander unabhängige Quellen, ohne Ausnahme (Entscheid Guy, 11.12.2026: «jede einzelne Quelle zählt als eine Quelle»;
// vorher genügte eine Hersteller- oder Wissenschaftsquelle). Gelb («unsicher»): nur eine unabhängige Quelle. Rot («nicht belegt»): keine.
// Belegt: Korroboration durch zwei unabhängige Quellen ist Grundregel der Faktenprüfung; Pressemitteilungen und Agenturtexte werden oft ungeprüft übernommen
// (Lewis, Williams, Franklin 2008), Übertreibungen einer Pressemitteilung finden sich in den Berichten wieder (Sumner u. a. 2014, BMJ 349:g7015).
export function stepLevels(sources, counted) {
  return counted.map((i) => {
    const mine = sources.filter((s) => Array.isArray(s.supports) && s.supports.includes(i + 1));
    return { i, n: mine.length, level: !mine.length ? "open" : independentCount(mine) >= 2 ? "ok" : "unsure" };
  });
}

// Politik, Zeitgeschehen und andere umstrittene Themen (Entscheid Guy, 11.12.2026: «Politik immer streng»): Die App erkennt sie am Thema und setzt im Auftrag
// "contested": true, auch wenn die Recherche-KI das Thema nicht selbst als umstritten einstuft. Lieber einmal zu streng als zu locker.
const CONTESTED = [/politi[ck]|politisch/, /partei/, /parlament/, /regierung/, /abstimmung/, /(?<!aus)(?<!zahl)wahl(?:en|kampf|recht|kreis|programm)?(?![a-zäöü])/, /\bwählen\b/, /initiative\b/, /referendum/,
  /nationalrat|ständerat|bundesrat|bundestag|bundeskanzler|präsident|minister/, /krieg/, /konflikt/, /migration/, /asyl/, /flüchtling/, /\bimpf/, /sanktion/, /terror/, /protest/,
  /abtreibung/, /klimawandel|klimapolitik|klimaschutz/, /propaganda/, /zeitgeschehen/, /nahost|ukraine|gaza|israel|palästin|taiwan/,
  /\belection|\bgovernment|\bpolitic|\bwarfare|\bconflict|\bimmigra|\bvaccin|\bsanction|\bparliament|\bcongress\b|\bsenate\b|\bpresident|\babortion|climate change/];
export const contestedTopic = (...texts) => { const t = texts.filter((x) => typeof x === "string").join(" ").slice(0, 2000).toLowerCase(); return !!t && CONTESTED.some((r) => r.test(t)); };

// Ampel je Quelle: "high" (Hersteller, Wissenschaft), "mid" (Fachblog, Redaktion, ohne Angabe), "none" (zählt nicht als Beleg).
// Die eigene Vertrauensliste zählt «wie ein renommierter Fachblog», also "mid" mit dem Zusatz «deine Vertrauensliste» (Prüfung 7: vorher "high").
export const sourceLevel = (s) => (s?.blocked ? "none" : s?.kind === "vendor" || s?.kind === "science" ? "high" : "mid");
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

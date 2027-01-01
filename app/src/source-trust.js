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
// auch mit Unteradresse (preview.tinyurl.com; Prüfung 8)
export const SHORTENERS = ["t.co", "bit.ly", "bitly.com", "tinyurl.com", "goo.gl", "ow.ly", "is.gd", "v.gd", "buff.ly", "lnkd.in", "cutt.ly",
  "rb.gy", "tiny.cc", "t.ly", "shorturl.at", "rebrand.ly", "j.mp",
  // zwölfte Prüfung (A-2): weitere Kurzlinks und Link-Sammelseiten; ghostarchive.org zeigt nur eine Kurzkennung, das Ziel bleibt unsichtbar
  "shorturl.asia", "s.id", "dub.sh", "lnk.bio", "linktr.ee", "ghostarchive.org",
  // 26.12.2026 (A-3): Teilen-Links von Google (g.co ganz, nicht nur /kgs: das Ziel ist nie sichtbar) und weitere Kurzlinks
  "search.app", "share.google", "g.co", "urlz.fr", "kutt.it",
  // fünfzehnte Prüfung (A-1): Archiv mit blosser Kennung (wie ghostarchive.org) und Kurzlinks auf Firmenprofile
  "perma.cc", "g.page"];
// Offene Mitmach-Lexika, Foren und Frage-Antwort-Seiten (Prüfung 10): zählen nie als Beleg, was immer der Task dazu einträgt. Seit Prüfung 8 hier, damit auch «Immer vertrauen» sie kennt.
export const BLOCKED = ["wikipedia.org", "wiktionary.org", "wikibooks.org", "wikiwand.com", "reddit.com", "redd.it", "mathoverflow.net", "stackoverflow.com", "stackexchange.com", "superuser.com", "serverfault.com", "askubuntu.com", "stackapps.com", "quora.com", "wikipedia.de", "wikidata.org", "wikimedia.org", "wikiversity.org", "wikiquote.org", "wikisource.org", "wikivoyage.org", "wikinews.org"]; // Wikimedia-Projekte und stackapps.com seit Prüfung 15
// Kurzadressen der gesperrten Seiten (Prüfung 13); seit Prüfung 16 auch wikipedia.com und Nebenadressen von Reddit
export const BLOCKED_SHORT = ["w.wiki", "qr.ae", "stackoverflow.co", "wikipedia.com", "redditmedia.com", "reddit.app.link"];
// Spiegel der gesperrten Seiten (Prüfung vom 5.12.2026, Nachmittag)
export const MIRRORS = ["wikizero.com", "wikimili.com", "dewiki.de", "wiki2.org", "wikiless.org", "wikiwand.net", "wiki.edu.vn", "infogalactic.com",
  // elfte Prüfung (A-8, B-7): weitere Kopien und Auszüge von Wikipedia, Lese-Kopien von Reddit, Druckansicht von Stack Overflow / Stack Exchange
  "wikizero.org", "wikibrief.org", "second.wiki", "zxc.wiki", "everybodywiki.com", "wikimonde.com", "dbpedia.org", "unddit.com", "reveddit.com", "removeddit.com", "safereddit.com", "rdt.li", "stackprinter.appspot.com",
  // zwölfte Prüfung (A-2): Wikipedia auf IPFS und bei TheFreeDictionary (nur diese zwei Unteradressen), Justapedia, Encycloreader, Lese-Kopien von Reddit
  "wikipedia-on-ipfs.org", "wikipedia.thefreedictionary.com", "encyclopedia.thefreedictionary.com", "justapedia.org", "encycloreader.org",
  "l.opnxng.com", "troddit.com", "redditp.com",
  // 26.12.2026 (A-3): Druckansicht von Stack Overflow, Lese-Kopie von Reddit, aus Wikipedia abgeleitete Lexika
  "stackprinter.com", "libredd.it", "alchetron.com", "newworldencyclopedia.org",
  // fünfzehnte Prüfung (A-1): Kopien von Wikipedia (Kiwix nur die Bibliothek), Lese-Kopien von Reddit, abgeschriebene Antworten von Stack Overflow
  "linkfang.org", "de-academic.com", "en-academic.com", "thereaderwiki.com", "hmong.wiki", "gaz.wiki", "library.kiwix.org", "wl.vern.cc",
  "pullpush.io", "rareddit.com", "photon-reddit.com", "reddit.invak.id",
  "qastack.com", "stackoom.com", "newbedev.com", "it-swarm.dev", "exchangetuts.com", "syntaxfix.com", "stackovergo.com",
  "9to5answer.com", "itecnote.com", "py4u.net"];
// Plattformen für Video, soziale Medien, Chat und Foren: in einer Lektion für Kinder nie eine Quelle,
// egal welche Art der Task nennt (fünfzehnte Prüfung, A-3).
const KIDS_PLATFORMS = [
  "youtube.com", "youtu.be", "youtube-nocookie.com", "vimeo.com", "dailymotion.com", "dai.ly", "twitch.tv", "rumble.com", "odysee.com",
  "bitchute.com", "bilibili.com", "kick.com", "tiktok.com", "facebook.com", "fb.com", "fb.watch", "fb.me", "instagram.com", "threads.net",
  "threads.com", "x.com", "twitter.com", "nitter.net", "snapchat.com", "pin.it", "linkedin.com", "tumblr.com", "bsky.app", "mastodon.social",
  "mastodon.online", "vk.com", "ok.ru", "weibo.com", "bereal.com", "truthsocial.com", "gab.com", "9gag.com", "imgur.com", "onlyfans.com",
  "discord.com", "discord.gg", "discordapp.com", "t.me", "telegram.org", "telegram.me", "whatsapp.com", "wa.me", "signal.group", "slack.com",
  "messenger.com", "m.me", "kik.com", "line.me", "viber.com", "wechat.com", "omegle.com", "ome.tv", "chatroulette.com", "character.ai", "4chan.org",
  "4channel.org", "8kun.top", "gutefrage.net", "wer-weiss-was.de", "ask.fm", "tellonym.me", "jodel.com", "disqus.com", "lemmy.world",
  "news.ycombinator.com", "steamcommunity.com"];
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
  const packed = proofpointOf(url); if (packed) texts.push(packed);
  return texts.map((t) => t.normalize("NFKC").toLowerCase()); };
const names = (texts, list) => list.length > 0 && texts.some((t) => list.some((b) => { for (const f of new Set([b, b.replace(/\./g, "-"), b.replace(/-/g, "--").replace(/\./g, "-")])) for (let i = t.indexOf(f); i >= 0; i = t.indexOf(f, i + 1)) if (!/[a-z0-9]/.test(t[i - 1] ?? "") && !/[a-z0-9-]/.test(t[i + f.length] ?? "")) return true; return false; }));
export const blockKind = (url) => { const h = hostOf(url); if (ownBlockedHost(h)) return "own"; if (propagandaHost(h)) return "propaganda"; const t = spelled(url); return names(t, own.block) ? "own" : names(t, PROPAGANDA) ? "propaganda" : "forum"; };
export const BLOCK_TEXT = { own: "kein Beleg: deine Sperrliste", propaganda: "kein Beleg: Propaganda-Sperrliste", forum: "kein Beleg" };

// Herausgeber einer Adresse, grob: die letzten zwei Namensteile (drei bei «co.uk», «com.au» usw.). Zwei Seiten desselben Herausgebers sind nicht unabhängig.
const SECOND = ["co", "com", "org", "net", "ac", "gov", "edu", "gv", "or"];
// Weitere Endungen aus zwei Teilen, an das Land gebunden («ne.ch» ist der Kanton Neuenburg, «ne.jp» eine Endung; Prüfung 12.12.2026)
const SECOND_PAIR = ["go.jp", "ne.jp", "go.kr", "re.kr", "gouv.fr", "nhs.uk", "sch.uk", "ltd.uk", "plc.uk", "me.uk", "govt.nz", "gob.mx", "gob.es", "gob.ar", "gob.cl"];
// Archiv-, Lese- und Übersetzerkopie: die getragene Adresse ("" = keine). Dieselbe Seite unter zwei Adressen ist ein Beleg, nicht zwei (Prüfung 7).
const COPY_PATH = ["r.jina.ai", "12ft.io", "1ft.io", "removepaywall.com", "smry.ai"];
const REDIRECTS = [[/^google\.[a-z.]+$/, /^\/url\?/i, "q|url"], [/^(?:[a-z0-9-]+\.)?bing\.com$/, /^\/ck\/a\?/i, "u"], [/^duckduckgo\.com$/, /^\/l\/?\?/i, "uddg"],
  [/^lm?\.facebook\.com$/, /^\/l\.php\?/i, "u"], [/^translate\.yandex\.[a-z.]+$/, /^\/translate\/?\?/i, "url"]];
// Hostname in einer getragenen Adresse: auch mit Benutzerteil, Schlusspunkt und Port (Nachprüfung 11, N-2); new URL() liest ihn danach einheitlich.
const IN_HOST = String.raw`(?:[^/?#@\s]*@)?(?:[a-z0-9-]+\.)+[a-z]{2,}\.?(?::\d+)?`;
export const AMP_PATH = new RegExp(String.raw`^\/(?:c|v|i|wp)\/(?:s\/)?(${IN_HOST}(?:[/?#]\S*)?)$`, "i");
// E-Mail-Schutz von Proofpoint: v3 trägt die Adresse im Klartext (…/v3/__https://seite/x__;…), v2 in «u=» mit «-3A» für «:» und «_» für «/»
// (fünfzehnte Prüfung, A-1)
export function proofpointOf(url) {
  const s = String(url ?? ""), m = /^https?:\/\/urldefense(?:\.proofpoint)?\.com\/(?:v3\/__(https?:\/.+?)__;|v2\/url\?(?:[^#]*?&)?u=([^&#\s]+))/i.exec(s);
  if (!m) return "";
  if (m[1]) return m[1].replace(/^(https?):\/+/i, "$1://");
  try { return decodeURIComponent(m[2].replace(/_/g, "/").replace(/-([0-9a-f]{2})/gi, "%$1")); } catch { return ""; }
}
const hostLike = (v) => /^(?:https?:\/\/)?(?:[^/@\s]*@)?(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+\.?(?:[:/?#]|$)/i.test(String(v ?? "")); // beginnt mit einem Hostnamen mit Punkt
function carriedUrl(url) {
  const host = hostOf(url).replace(/^www\./, ""); let raw = String(url ?? ""); try { raw = decodeURIComponent(raw); } catch { /* bleibt */ }
  const packed = proofpointOf(url); if (/^https?:\/\//i.test(packed)) return packed;
  const tail = raw.replace(/^https?:\/\/[^/?#]*/i, ""), abs = (v) => (v ? (/^https?:\/\//i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`) : "");
  if (host === "web.archive.org" || host === "archive.org") return abs(/^\/web\/[^/]*\/(.+)$/i.exec(tail)?.[1]);
  if (/^archive\.(ph|is|today|li|vn|fo|md)$/.test(host)) return abs(/(https?:\/\/\S+)$/i.exec(tail)?.[1] ?? new RegExp(String.raw`^\/(?:[^/]+\/)?(${IN_HOST}(?:\/.*)?)$`, "i").exec(tail)?.[1]);
  if (COPY_PATH.includes(host)) return abs(new RegExp(String.raw`^\/(?:proxy\/?\?[^#]*?(?:url|q)=)?(https?:\/\/\S+|${IN_HOST}(?:\/.*)?)$`, "i").exec(tail)?.[1]);
  if (host === "webcache.googleusercontent.com") return abs(/[?&]q=cache:(?:[^:/.@]*:)?(https?:\/\/[^&\s]+|[^&\s]+)/i.exec(tail)?.[1]);
  if (/^translate\.google\.[a-z.]+$/.test(host)) return abs(/[?&]u=(https?:\/\/[^&\s]+|[^&\s]+)/i.exec(tail)?.[1]);
  if (/^google\.[a-z.]+$/.test(host) && /^\/amp\//i.test(tail)) { const v = /^\/amp\/(?:s\/)?([^\s?#]+)/i.exec(tail)?.[1] ?? ""; return hostLike(v) ? abs(v) : ""; }
  // Reine Umleitungen tragen die Seite in der Abfrage: dieselbe Seite direkt und über die Umleitung ist ein Herausgeber, nicht zwei (Prüfung 9).
  for (const [h, path, key] of REDIRECTS) if (h.test(host) && path.test(tail)) {
    const v = new RegExp(`[?&](?:${key})=(https?:\\/\\/[^&\\s]+|[^&#\\s]+)`, "i").exec(tail)?.[1] ?? "";
    if (host.endsWith("bing.com")) { try { const d = /^a1/.test(v) ? atob(v.slice(2).replace(/-/g, "+").replace(/_/g, "/")) : ""; return hostLike(d) ? abs(d) : ""; } catch { return ""; } }
    return hostLike(v) ? abs(v) : ""; // nur eine Adresse mit Hostnamen; «q=foo» ist ein Suchwort, kein Herausgeber (Nachprüfung 9)
  }
  // Yandex-Übersetzer in der Pfadform: translated.turbopages.org/proxy_u/<Sprachen>/https/<Seite> (elfte Prüfung, A-8)
  if (host === "turbopages.org" || host.endsWith(".turbopages.org")) { const m = new RegExp(String.raw`^\/proxy_u\/[^/]+\/(https?)\/(${IN_HOST}(?:[/?#]\S*)?)$`, "i").exec(tail); if (m) return `${m[1].toLowerCase()}://${m[2]}`; }
  // AMP-Cache in der Pfadform: cdn.ampproject.org/c/s/<Seite> (Prüfung 8)
  if (host === "cdn.ampproject.org" || host.endsWith(".cdn.ampproject.org")) { const m = AMP_PATH.exec(tail); if (m) return abs(m[1]); }
  for (const end of [".translate.goog", ".cdn.ampproject.org"]) if (host.endsWith(end)) return abs(host.slice(0, -end.length).replace(/--/g, "\u0000").replace(/-/g, ".").replace(/\u0000/g, "-"));
  return "";
}
// Kopien lösen sich beliebig tief zur getragenen Seite auf; nach MAX_COPY Hüllen gilt die Adresse als keine Seite ("": kein Beleg) statt als eigene Seite (Nachprüfung 7).
const MAX_COPY = 8;
const ALL_PARTS = (u) => hostOf(u).replace(/^www\./, "").split(".").filter(Boolean);
// Kopien (Archiv, Lesedienst, Übersetzer) bis zur getragenen Seite auflösen; null: zu tief verschachtelt (kein Beleg).
function innermost(url) { let u = url; for (let n = 0; ; n++) { const inner = carriedUrl(u); if (!inner || !hostOf(inner)) return u; if (n >= MAX_COPY) return null; u = inner; } }
// Trefferliste einer Suchmaschine: keine Seite mit einer Aussage, also kein Beleg (fünfzehnte Prüfung, A-1). Nur die Liste selbst («/search» mit Suchwort),
// nicht die übrigen Seiten der Anbieter; auch hinter einem Archiv oder einer Umleitung.
const SEARCHES = [[/^google\.[a-z.]+$/, /^\/(?:search\/?)?$/, "q"], [/^scholar\.google\.[a-z.]+$/, /^\/scholar\/?$/, "q"],
  [/^(?:[a-z0-9-]+\.)?bing\.com$/, /^\/(?:(?:images|videos|news)\/)?search\/?$/, "q"], [/^(?:html\.|lite\.)?duckduckgo\.com$/, /^\/(?:html|lite)?\/?$/, "q"],
  [/^(?:search\.brave\.com|ecosia\.org|kagi\.com)$/, /^\/search\/?$/, "q"], [/^startpage\.com$/, /^\/(?:do|sp)\/[a-z]*search\/?$/, "query"],
  [/^qwant\.com$/, /^\/$/, "q"], [/^(?:[a-z]+\.)?search\.yahoo\.com$/, /^\/search/, "p"], [/^yandex\.[a-z.]+$/, /^\/search\/?$/, "text"],
  [/^baidu\.com$/, /^\/s$/, "wd"]];
export function searchPage(url) {
  let u; try { u = new URL(innermost(String(url))); } catch { return false; }
  const host = u.hostname.toLowerCase().replace(/\.+$/, "").replace(/^www\./, "");
  return SEARCHES.some(([h, path, key]) => h.test(host) && path.test(u.pathname) && u.searchParams.has(key));
}
// Merkliste (Pocket): zeigt eine fremde Seite nur über eine Nummer, das Ziel bleibt unsichtbar wie bei einem Kurzlink
export const hiddenPage = (url) => /^https?:\/\/(?:www\.|app\.)?getpocket\.com\/(?:[a-z]{2}\/)?read\/\d+/i.test(String(url ?? ""));
export const kidsPlatform = (url) => { const u = innermost(url), h = u === null ? "" : hostOf(u);
  return u === null || under(h, KIDS_PLATFORMS) || under(h, SHORTENERS) || /(?:^|\.)pinterest\.[a-z.]{2,6}$/.test(h); };
export function siteOf(url) {
  const u = innermost(url); if (u === null) return "";
  const parts = ALL_PARTS(u);
  if (parts.length <= 2) return parts.join(".");
  return parts.slice((parts[parts.length - 1].length === 2 && SECOND.includes(parts[parts.length - 2])) || SECOND_PAIR.includes(parts.slice(-2).join(".")) ? -3 : -2).join(".");
}

// Herausgeber für die Zählung (Prüfung 12.12.2026). Zweitadressen desselben Hauses zählen als ein Herausgeber (bewusst kurze, feste Liste).
const ALIAS = { "bbc.co.uk": "bbc.com", "youtu.be": "youtube.com", "azure.com": "microsoft.com", "office.com": "microsoft.com", "windows.com": "microsoft.com", "microsoft365.com": "microsoft.com",
  "cloud.com": "citrix.com", "netscaler.com": "citrix.com", "googleblog.com": "google.com",
  "visualstudio.com": "microsoft.com", "aka.ms": "microsoft.com", "android.com": "google.com", "fedoraproject.org": "redhat.com",
  "amazon.science": "amazon.com", "fb.com": "meta.com", "facebook.com": "meta.com" }; // elfte (A-9) und fünfzehnte Prüfung (A-2): Nebenadressen
// Schwestertitel eines Verlags haben eine gemeinsame Redaktion und zählen als ein Herausgeber (Entscheid Guy, 13.12.2026); bewusst kurze, feste Liste von Schweizer Verlagen.
const HOUSES = { "tamedia.ch": ["tagesanzeiger.ch", "bernerzeitung.ch", "derbund.ch", "bazonline.ch", "20min.ch", "20minutes.ch", "24heures.ch", "tdg.ch", "lematin.ch", "sonntagszeitung.ch", "fuw.ch", "bilan.ch", "zsz.ch", "thunertagblatt.ch", "bielertagblatt.ch", "langenthalertagblatt.ch", "landbote.ch", "zuonline.ch"],
  "chmedia.ch": ["aargauerzeitung.ch", "luzernerzeitung.ch", "tagblatt.ch", "bzbasel.ch", "solothurnerzeitung.ch", "limmattalerzeitung.ch", "watson.ch", "grenchnertagblatt.ch", "oltnertagblatt.ch"],
  "ringier.ch": ["blick.ch", "handelszeitung.ch", "beobachter.ch", "schweizerillustrierte.ch"],
  "srgssr.ch": ["srf.ch", "rts.ch", "rsi.ch", "rtr.ch", "swissinfo.ch"] }; // SRG: ein Haus (elfte Prüfung, A-9)
for (const [root, titles] of Object.entries(HOUSES)) for (const t of titles) ALIAS[t] = root;
// Marken-Endung «.google» (blog.google, research.google): immer dasselbe Haus (fünfzehnte Prüfung, A-2)
const houseOf = (site) => ALIAS[site] ?? (site.endsWith(".google") ? "google.com" : undefined);
// Organisationen bei GitHub, deren Name nicht wie die Adresse des Herstellers beginnt; sonst entscheidet der Namensvergleich (sameFirm).
const ORGS = { "microsoft.com": ["microsoft", "microsoftdocs", "azure", "azure-samples", "azuread", "powershell", "dotnet", "mspnp", "officedev"],
  "amazon.com": ["aws", "awslabs", "awsdocs", "aws-samples", "aws-solutions", "aws-ia"],
  "google.com": ["google", "googleapis", "googlecloudplatform", "googlechrome", "google-research", "google-deepmind", "android", "firebase"],
  "meta.com": ["facebook", "facebookresearch", "facebookincubator", "meta-llama"], "citrix.com": ["citrix", "netscaler"],
  "redhat.com": ["redhat", "redhat-developer", "openshift", "ansible"] };
const ORG_TAIL = new RegExp("^[-_]?(?:docs?|learn|learning|samples|examples|labs|oss|hq|inc|dev|developers?|official|open-?source|research|cloud"
  + "|community|devnet|platform|tools|ai|io|com|ag|s)?$");
// «github.com/citrix/…» gehört zu «citrix.com»: gleicher Name, höchstens mit einem üblichen Zusatz («MicrosoftDocs»).
// Gilt nur, wenn der Hersteller selbst unter den Quellen ist.
const sameFirm = (org, siteKeyText) => { const site = siteKeyText.slice(5), name = site.split(".")[0];
  return !!ORGS[site]?.includes(org) || (name.length >= 3 && org.startsWith(name) && ORG_TAIL.test(org.slice(name.length))); };
function orgOf(u) {
  const host = hostOf(u).replace(/^www\./, ""), own = /^([a-z0-9-]+)\.github\.io$/.exec(host)?.[1]; if (own) return own;
  if (host !== "github.com" && host !== "raw.githubusercontent.com") return "";
  try { return /^\/(?:orgs\/)?([a-z0-9-]+)(?:\/|$)/i.exec(new URL(u).pathname)?.[1].toLowerCase() ?? ""; } catch { return ""; }
}
// Ämter derselben Verwaltung zählen als ein Herausgeber (admin.ch, europa.eu: schon eine Zeile; «ons.gov.uk» und «bmf.gv.at» haben drei Teile)
const ADMIN = /(?:^|\.)(gov\.uk|gv\.at)$/;
// Dienste, bei denen jede Unteradresse jemand anderem gehört: Herausgeber ist die ganze Unteradresse («a.github.io» und «b.github.io» sind zwei).
const PER_USER = ["github.io", "gitlab.io", "bitbucket.io", "blogspot.com", "wordpress.com", "medium.com", "substack.com", "pages.dev", "workers.dev", "netlify.app", "vercel.app", "web.app", "firebaseapp.com",
  "herokuapp.com", "azurewebsites.net", "readthedocs.io", "tumblr.com", "ghost.io", "hashnode.dev", "wixsite.com", "weebly.com", "notion.site", "onrender.com", "fly.dev", "glitch.me", "replit.app"];
const perUser = (host) => PER_USER.some((b) => host.endsWith(`.${b}`)) || /^[a-z0-9-]+\.blogspot\.(?:[a-z]{2,3}|com?\.[a-z]{2})$/.test(host);
// Sammelstellen der Wissenschaft (DOI, PubMed, arXiv) sind kein Herausgeber: dort zählt die einzelne Arbeit. Eine DOI im Pfad einer Verlagsseite verbindet zusätzlich.
const WORK_HOSTS = ["doi.org", "dx.doi.org", "pubmed.ncbi.nlm.nih.gov", "pmc.ncbi.nlm.nih.gov", "arxiv.org",
  "europepmc.org", "researchgate.net", "semanticscholar.org"]; // die letzten drei seit der fünfzehnten Prüfung (A-2)
// Dieselbe Arbeit unter Zusätzen der Verlagsseite (Logikprüfung 13.12.2026): «/» am Ende, Anhänge (/full, /pdf, /suppl_file/…), «.full» und bei bioRxiv/medRxiv (10.1101) die Version (v1).
const DOI_TAIL = /\/(?:full|abstract|pdf|epdf|fulltext|suppl_file|suppl|supplementary|figures|references|html)(?:\/.*)?$/;
const cleanDoi = (d) => { let x = d; for (let i = 0; i < 3; i++) x = x.replace(/[/.,;:)\]]+$/, "").replace(DOI_TAIL, "").replace(/\.(?:full|abstract)(?:\.pdf|\.html?)?$/, "");
  return /^10\.1101\/(?:\d{4}\.\d{2}\.\d{2}\.)?\d{6,}/.exec(x)?.[0] ?? x; };
const doiOf = (text) => { const m = /(?<![0-9.])10\.\d{4,9}\/[^\s"<>?#&]+/.exec(String(text ?? "")); return m ? cleanDoi(m[0].toLowerCase()) : ""; };
const workOfDoi = (doi) => { const ax = /^10\.48550\/arxiv\.(.+)$/.exec(doi); return ax ? `arxiv:${ax[1].replace(/v\d+$/, "")}` : `doi:${doi}`; }; // die DOI einer arXiv-Arbeit ist die Arbeit
function workKey(u) {
  const host = hostOf(u).replace(/^www\./, ""); let path = ""; try { path = decodeURIComponent(new URL(String(u)).pathname); } catch { return ""; }
  const doi = doiOf(path); if (doi) return workOfDoi(doi);
  if (host === "pubmed.ncbi.nlm.nih.gov") { const m = /^\/(\d+)/.exec(path); return m ? `pmid:${m[1]}` : ""; }
  if (host.endsWith("ncbi.nlm.nih.gov")) { const m = /\/(pmc\d+)/i.exec(path); return m ? `pmc:${m[1].toLowerCase()}` : ""; }
  if (host === "arxiv.org") { const m = /^\/(?:abs|pdf|html)\/([a-z-]+\/\d{7}|\d{4}\.\d{4,5})/i.exec(path); return m ? `arxiv:${m[1].toLowerCase()}` : ""; }
  if (host === "europepmc.org") { const m = /\/(?:med\/(\d+)|(?:pmc\/)?(pmc\d+))/i.exec(path);
    return m ? (m[1] ? `pmid:${m[1]}` : `pmc:${m[2].toLowerCase()}`) : ""; }
  if (host === "researchgate.net") { const m = /^\/publication\/(\d+)/i.exec(path); return m ? `rg:${m[1]}` : ""; }
  if (host === "semanticscholar.org") { const m = /^\/paper\/(?:[^/]+\/)?([0-9a-f]{6,40})(?:\/|$)/i.exec(path); return m ? `s2:${m[1].toLowerCase()}` : ""; }
  return "";
}
// Titel einer Arbeit, zum Vergleich zwischen Verlag und Sammelstelle (fünfzehnte Prüfung, A-2): ohne Satzzeichen und ohne den Namen der Seite am Ende
// («… | NEJM», «… - PubMed»); bei ResearchGate steht der Titel auch in der Adresse.
// Ein längerer Titel («… in Adolescents») ist eine andere Arbeit.
const HUB_NAME = /^(?:pubmed(?: central)?|pmc|europe pmc|researchgate|semantic scholar|sciencedirect|arxiv(?: org)?|doi(?: org)?)$/;
const plainTitle = (t) => fold(t).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
function workTitles(title, u) {
  const parts = String(title ?? "").slice(0, 500).split(/\s+[|–—-]\s+/), name = siteOf(u).split(".")[0];
  while (parts.length > 1) { const last = plainTitle(parts[parts.length - 1]);
    if (!HUB_NAME.test(last) && !last.replace(/ /g, "").startsWith(name)) break; parts.pop(); }
  const slug = /^https?:\/\/(?:www\.)?researchgate\.net\/publication\/\d+_([^/?#]+)/i.exec(u)?.[1] ?? "";
  return [parts.join(" "), slug].map(plainTitle).filter((t) => t && !HUB_NAME.test(t));
}
// Gleicher Titel = dieselbe Arbeit, wenn eine der beiden Adressen eine Sammelstelle ist. Kurze Titel («Editorial») nicht gegen zwei verschiedene Kennungen.
const WORK_ID = /^(doi|pmid|pmc|arxiv):/;
function sameWork(a, b) {
  if (!a.hub && !b.hub) return false;
  const title = a.titles.find((t) => b.titles.includes(t)); if (!title) return false;
  if (title.length >= 25 && title.split(" ").length >= 4) return true;
  return ![...a.keys].some((k) => WORK_ID.test(k) && !b.keys.has(k) && [...b.keys].some((x) => x.startsWith(k.slice(0, k.indexOf(":") + 1))));
}
// «medium.com/@alice» und «alice.medium.com» sind dieselbe Autorin
const atName = (u) => { try { return /^\/@([a-z0-9_-]{1,60})(?:\/|$)/i.exec(new URL(String(u)).pathname)?.[1].toLowerCase() ?? ""; } catch { return ""; } };
// Bundesämter unter admin.ch zählen je Amt (Entscheid Guy, 23.12.2026): «bag.admin.ch» und «bfs.admin.ch» sind zwei Herausgeber.
// Nur nach neuer Regel und nicht bei umstrittenen Themen (Prüfung PR 285, A5): alte Lektionen zählen wie bisher.
const office = (u, site, on) => (on && site === "admin.ch" ? hostOf(u).replace(/^www\./, "").split(".").slice(-3).join(".") : site);
// Portale der Verwaltung (admin.ch, news.admin.ch) geben meist die Mitteilung eines Amts wieder: kein eigenes Amt
const PORTAL = /^(?:www\.|news\.)?admin\.ch$/;
const siteKey = (u, on = false) => { const host = hostOf(u).replace(/^www\./, ""), site = siteOf(u), at = ["medium.com", "substack.com"].includes(host) ? atName(u) : ""; return !site ? "" : `site:${at ? `${at}.${host}` : perUser(host) ? host.replace(/^([a-z0-9-]+\.blogspot)\..+$/, "$1.com") /* Länderendungen leiten auf denselben Blog um */ : houseOf(site) ?? ADMIN.exec(site)?.[1] ?? office(u, site, on)}`; };
// Schlüssel einer Adresse: die Arbeit (bei einer Sammelstelle statt des Herausgebers) und der Herausgeber. null: keine gültige Seite.
function addressKeys(url, offices = false) {
  const u = innermost(url); if (u === null) return null;
  const site = siteKey(u, offices); if (!site) return null;
  const work = workKey(u), host = hostOf(u).replace(/^www\./, ""), hub = !!work && (WORK_HOSTS.includes(host) || host.endsWith("ncbi.nlm.nih.gov"));
  const org = orgOf(u);
  return { keys: [...(work ? [work] : []), ...(hub ? [] : [site]), ...(org ? [`org:${org}`] : [])], hub, u };
}

// Agenturen (Entscheid Guy, 11.12.2026): Dieselbe Agenturmeldung auf mehreren Zeitungsseiten ist eine Quelle, nicht mehrere.
// Belegt: Zeitungen übernehmen Agenturtexte oft fast wörtlich (Boumans u. a. 2018, International Journal of Communication 12; Lewis, Williams, Franklin 2008, Journalism Studies 9).
// id: feste Kennung; hosts: eigene Adressen der Agentur; names: Schreibweisen im Feld origin und im Titel.
export const AGENCIES = [
  { id: "reuters", hosts: ["reuters.com"], names: ["reuters", "thomson reuters"] },
  { id: "ap", hosts: ["apnews.com", "ap.org"], names: ["ap", "associated press", "the associated press"] },
  { id: "afp", hosts: ["afp.com"], names: ["afp", "agence france-presse", "agence france presse"] },
  { id: "dpa", hosts: ["dpa.com", "dpa-international.com", "dpa.de"], names: ["dpa", "deutsche presse-agentur", "deutsche presse agentur", "dpa-afx"] },
  { id: "keystone-sda", hosts: ["keystone-sda.ch", "sda.ch"], names: ["keystone-sda", "keystone sda", "keystone", "sda", "ats", "keystone-ats", "sda-ats", "schweizerische depeschenagentur"] },
  { id: "awp", hosts: ["awp.ch"], names: ["awp", "awp finanznachrichten"] },
  { id: "apa", hosts: ["apa.at"], names: ["apa", "austria presse agentur"] },
  { id: "ansa", hosts: ["ansa.it"], names: ["ansa"] },
  { id: "efe", hosts: ["efe.com"], names: ["efe", "agencia efe"] },
  { id: "epd", hosts: ["epd.de"], names: ["epd", "evangelischer pressedienst"] },
  { id: "kna", hosts: ["kna.de"], names: ["kna", "katholische nachrichten-agentur"] },
  { id: "anp", hosts: ["anp.nl"], names: ["anp"] },
  { id: "belga", hosts: ["belganewsagency.eu", "belga.be"], names: ["belga"] },
  { id: "pa", hosts: ["pa.media"], names: ["pa", "pa media", "press association"] },
  { id: "upi", hosts: ["upi.com"], names: ["upi", "united press international"] },
  { id: "kyodo", hosts: ["kyodonews.net"], names: ["kyodo", "kyodo news"] },
  { id: "bloomberg", hosts: ["bloomberg.com"], names: ["bloomberg", "bloomberg news"] }
];
// Mehrdeutige Kürzel (AP = Access Point, APA = American Psychological Association, ATS = American Thoracic Society, Keystone = vieles): im Feld origin nur als
// ganzer Eintrag und nie bei Hersteller oder Wissenschaft. Alle anderen Namen gelten im Feld origin auch als ganzes Wort in einem längeren Text.
const AMBIGUOUS = ["ap", "pa", "ats", "apa", "anp", "efe", "epd", "kna", "upi", "keystone"];
const agencyOfSite = (site) => AGENCIES.find((x) => x.hosts.includes(site));
const agencyOfName = (name) => AGENCIES.find((x) => x.names.includes(name));
// Ursprung einer Quelle (Feld "origin" der Recherche): Agentur, Pressemitteilung oder Studie, die die Seite wiedergibt. Fremder Text: bereinigt, kurz.
export const cleanOrigin = (v) => line(v, 100);
const fold = (v) => String(v ?? "").normalize("NFKC").replace(/[­​-‏⁠﻿]/g, "").toLowerCase();
const ORIGIN_NORM = (v) => fold(cleanOrigin(v)).replace(/[«»"'“”‘’()[\]]/g, " ").replace(/\s+/g, " ").trim();
const EDGE = /^[\s.:–—-]+|[\s.:–—-]+$/g;
const FILL = /^(?:nach angaben von|mit material von|with material from|according to|nachrichtenagentur|agentur|agency|quelle|source|nach|laut|via|von|by)[:\s]+/;
// Einträge eines origin-Textes: «Reuters/dpa», «dpa, AFP», «Reuters und AP»; ohne Füllwörter («Nachrichtenagentur …», «via …», «… News», «…-Meldung»).
const originParts = (o) => o.split(/[/,;&+|]|\s(?:und|and|et)\s/).map((p) => { let x = p.replace(EDGE, ""); for (let i = 0; i < 2; i++) x = x.replace(FILL, ""); x = x.replace(/[\s-]+(?:news|meldung|bericht)$/, "").replace(EDGE, ""); return /^(?:[a-z]\.){1,4}[a-z]?$/.test(x) ? x.replace(/\./g, "") : x; }).filter(Boolean);
const wholeWord = (t, w) => { for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (!/[a-z0-9]/.test(t[i - 1] ?? "") && !/[a-z0-9]/.test(t[i + w.length] ?? "")) return true; return false; };
// Kein Ursprung: allgemeine Wörter verbinden nichts (zwei Quellen mit «eigene Recherche» sind gerade unabhängig).
const ORIGIN_TLD = /[a-z0-9-]{3,}\.(?:ch|de|at|li|fr|it|eu|com|org|net|gov|edu|int|info|io|uk|us|nl|es|se)$/;
const GENERIC = /^(?:eigene[rs]? (?:recherche|bericht|beitrag)|redaktion|keine?[rs]?|unbekannt|n\/a|na|none|unknown|own (?:research|reporting)|pressemitteilung|medienmitteilung|mitteilung|press release|studie|study|agentur(?:meldung)?|agency)$/;
// Agentur im Titel: nur in Agenturform, also in Klammern («(dpa)», «(dpa/AFP)»), am Anfang vor einem Doppelpunkt («Reuters: …»), am Ende nach einem
// Trennzeichen («… | Keystone-SDA») oder als ausgeschriebener Name aus mehreren Wörtern. «Bloomberg Terminal» oder «Was ist ein DPA?» ist keine Agenturmeldung.
// Mehrdeutige Kürzel («(AP)», «(APA)», «(ATS)») gelten nur bei einem Pressebericht und nur in Klammern. Bei einem Pressebericht (kind "press") zählt ein
// eindeutiger Name auch im Fliesstext («Laut dpa …», «REUTERS/Name»), ausser er gehört zu etwas anderem («Reuters Institute», «Bloomberg Terminal»); bei «expert»
// nur eindeutige Kürzel in Klammern (Nachprüfung 12.12.2026).
const NOT_AGENCY = /^[ -](?:foundation|institute?|school|law|philanthropies|films?|terminal|stiftung|businessweek)/;
const agencyWord = (t, w) => { for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (!/[a-z0-9]/.test(t[i - 1] ?? "") && !/[a-z0-9]/.test(t[i + w.length] ?? "") && !NOT_AGENCY.test(t.slice(i + w.length, i + w.length + 16))) return true; return false; };
function titleAgencies(title, kind) {
  const t = fold(typeof title === "string" ? title.slice(0, 300) : ""), found = new Set(), press = kind === "press";
  const take = (text, ambiguous) => { for (const p of originParts(String(text ?? ""))) { const a = agencyOfName(p); if (a && (ambiguous || !AMBIGUOUS.includes(p))) found.add(a.id); } };
  if (!t) return found;
  for (const m of t.matchAll(/[([]([^()[\]]{2,40})[)\]]/g)) take(m[1], press);
  if (kind === "expert") return found;
  take(/^([a-z][a-z ./-]{1,30}?)\s*:\s/.exec(t)?.[1], false);
  take(/(?:\s[|–—-]\s|\||\bquelle:\s*|\bsource:\s*)([^|–—:]{2,30})$/.exec(t)?.[1], false);
  for (const a of AGENCIES) if (a.names.some((n) => !AMBIGUOUS.includes(n) && (press || /[ -]/.test(n)) && agencyWord(t, n))) found.add(a.id);
  return found;
}
// Schlüssel des Ursprungs einer Quelle (leer: keiner erkennbar): "agency:<id>" je Agentur (aus origin und Titel), "doi:…" / "pmid:…" / "arxiv:…" für eine Studie,
// "site:<Herausgeber>" für eine Adresse im Text, sonst "text:<origin>". Der Titel zählt immer mit: Ein beliebiges origin schaltet ihn nicht ab (Prüfung 12.12.2026).
export function originKeys(s) {
  const keys = new Set(), raw = fold(cleanOrigin(s?.origin)), o = ORIGIN_NORM(s?.origin), firm = s?.kind === "vendor" || s?.kind === "science";
  if (o) {
    const doi = doiOf(raw.replace(/^doi:?\s*/, "")); if (doi) keys.add(workOfDoi(doi));
    const ax = /\barxiv:\s*(\d{4}\.\d{4,5})/.exec(raw); if (ax) keys.add(`arxiv:${ax[1]}`);
    const pm = /\bpmid:?\s*(\d{4,9})\b/.exec(raw); if (pm) keys.add(`pmid:${pm[1]}`);
    // Adresse im Text: nur mit «https://», «www.» oder Pfad, sonst nur mit einer gängigen Endung und nie als Teil einer E-Mail-Adresse («bericht.pdf», «Node.js», «Dr.med.» sind keine Seiten)
    for (const m of raw.matchAll(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,24}(?:\/[^\s"<>]*)?/g)) {
      if (/[@.]/.test(raw[m.index - 1] ?? "") || raw[m.index + m[0].length] === "@") continue;
      if (!/^https?:\/\/|^www\.|\//.test(m[0]) && (!ORIGIN_TLD.test(m[0]) || m[0] === "asp.net")) continue;
      const u = innermost(/^https?:\/\//.test(m[0]) ? m[0] : `https://${m[0]}`); if (u === null) continue;
      const work = workKey(u), site = siteOf(u), ag = agencyOfSite(site);
      if (work) keys.add(work); else if (ag) keys.add(`agency:${ag.id}`); else if (site && site.includes(".")) keys.add(siteKey(u));
    }
    const parts = originParts(o);
    // Ganzer Eintrag («dpa», «Reuters/dpa») oder, bei einem längeren Namen, als Wort im Text («Nachrichtenagentur Reuters meldet»), nicht als Teil eines anderen Namens
    // («Thomson Reuters Foundation»). Kurze Kürzel (dpa, sda, afp, awp) nur als ganzer Eintrag («Cisco SDA Design Guide» ist keine Agentur); bei Hersteller und Wissenschaft nie mehrdeutige.
    for (const a of AGENCIES) if (a.names.some((n) => (AMBIGUOUS.includes(n) ? !firm && parts.includes(n) : parts.includes(n) || (!firm && n.length >= 5 && agencyWord(o, n))))) keys.add(`agency:${a.id}`);
    if (![...keys].some((k) => k.startsWith("agency:")) && !GENERIC.test(o) && /[a-z0-9]/.test(o)) keys.add(`text:${o}`); // gleicher Wortlaut verbindet, auch neben einer Adresse; eine erkannte Agentur ist schon der Ursprung
  }
  if (!firm) for (const id of titleAgencies(s?.title, s?.kind)) keys.add(`agency:${id}`);
  return [...keys];
}
// Der wichtigste Schlüssel als Text ("" = keiner): Agentur vor Studie vor Adresse vor freiem Text; ohne Ursprung die Agentur der eigenen Adresse.
export function originOf(s) {
  const keys = originKeys(s), pick = ["agency:", "doi:", "pmid:", "pmc:", "arxiv:", "site:", "text:"].map((p) => keys.find((k) => k.startsWith(p))).find(Boolean);
  if (pick) return pick;
  const own = agencyOfSite(siteOf(s?.url));
  return own ? `agency:${own.id}` : "";
}
// Autorin oder Autor als Schlüssel: Nachname und erste Initiale («Drake, C.», «Christopher Drake» → «drake c»).
// Umlaute wie ihre Umschrift (Müller = Mueller), Akzente ohne Zeichen; «Meier A» = «Meier, A.» (Prüfung PR 285, B9)
const latin = (t) => t.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").normalize("NFD").replace(/\p{M}/gu, "");
const authorKey = (a) => { const t = latin(fold(a)).replace(/[^\p{L}\s,'-]/gu, " ").replace(/\s+/g, " ").trim(); if (!t) return "";
  const w = t.split(" "), initLast = !t.includes(",") && w.length > 1 && w.at(-1).length === 1;
  const [fam, giv] = t.includes(",") ? t.split(",").map((x) => x.trim()) : initLast ? [w.slice(0, -1).join(" "), w.at(-1)] : [w.at(-1), w.slice(0, -1).join(" ")];
  return fam && fam.length >= 2 ? `author:${fam}${giv ? ` ${giv[0]}` : ""}` : ""; };
const authorKeys = (list) => (Array.isArray(list) ? list.slice(0, 2).map(authorKey).filter(Boolean) : []);
// Wie viele voneinander unabhängige Quellen: Zwei Quellen hängen zusammen, wenn sie denselben Herausgeber oder denselben Ursprung haben,
// auch über Ketten. Der Ursprung kann nur verbinden, nie trennen: Zwei Seiten eines Hauses bleiben eine Quelle, was immer "origin" sagt.
// Gesperrte Quellen und Quellen ohne gültige Adresse zählen nicht.
// offices: Ämter unter admin.ch einzeln (neue Regel); ein Portal zählt dann nicht neben einem Amt.
export function independentCount(list, { offices = false } = {}) {
  const all = Array.isArray(list) ? list : [], admin = (s) => /(?:^|\.)admin\.ch$/.test(hostOf(s?.url ?? ""));
  const anyOffice = offices && all.some((s) => admin(s) && !PORTAL.test(hostOf(s.url)));
  const items = all.map((s) => {
    if (!s || typeof s !== "object" || s.blocked === true) return null;
    if (anyOffice && admin(s) && PORTAL.test(hostOf(s.url))) return null;
    const address = addressKeys(s.url, offices); if (!address) return null;
    const keys = new Set([...address.keys, ...originKeys(s)]), own = agencyOfSite(siteOf(s.url)); if (own) keys.add(`agency:${own.id}`);
    for (const a of authorKeys(s.authors)) keys.add(a); // dieselbe Erst- oder Letztautorin: nicht unabhängig (23.12.2026)
    return { keys, url: fold(s.url), hub: address.hub, titles: workTitles(s.title, address.u) };
  }).filter(Boolean);
  // Die Studie selbst auf der Seite des Verlags: Ihre Adresse trägt meist das Ende der DOI («…/bmj.g7015»), nicht die ganze DOI.
  const tails = [...new Set(items.flatMap((x) => [...x.keys].filter((k) => k.startsWith("doi:"))))].map((k) => [k, k.slice(k.indexOf("/") + 1)]).filter(([, tail]) => tail.length >= 8 && /\d/.test(tail) && /[a-z]/.test(tail) && /[.-]/.test(tail)); // nur eine eindeutige Endung, als ganzes Stück der Adresse
  for (const x of items) for (const [k, tail] of tails) { const i = x.url.indexOf(tail); if (i >= 0 && !/[a-z0-9]/.test(x.url[i - 1] ?? "") && !/[a-z0-9]/.test(x.url[i + tail.length] ?? "")) x.keys.add(k); }
  // GitHub-Organisation und Hersteller mit passendem Namen (fünfzehnte Prüfung, A-2)
  const sites = [...new Set(items.flatMap((x) => [...x.keys].filter((k) => k.startsWith("site:"))))];
  // Gehört das Konto dem Hersteller, ist GitHub nicht mehr der Herausgeber: sonst hinge ein fremdes Konto über GitHub am Hersteller.
  for (const x of items) { const org = [...x.keys].find((k) => k.startsWith("org:"))?.slice(4), firms = org ? sites.filter((k) => sameFirm(org, k)) : [];
    if (firms.length) { for (const k of firms) x.keys.add(k); x.keys.delete("site:github.com"); x.keys.delete("site:githubusercontent.com"); } }
  const parent = items.map((_, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i]))), seen = new Map();
  items.forEach((x, i) => { for (const k of x.keys) { if (seen.has(k)) parent[find(i)] = find(seen.get(k)); else seen.set(k, i); } });
  items.forEach((x, i) => { for (let j = 0; j < i; j++) if (sameWork(x, items[j])) parent[find(i)] = find(j); });
  return new Set(items.map((_, i) => find(i))).size;
}

// Ampel je Schritt. sources: nur Quellen, die als Beleg zählen (schema.js: proves). counted: Indizes der gezählten Schritte (ab 0).
// Grün («belegt»): zwei voneinander unabhängige Quellen, ohne Ausnahme (Entscheid Guy, 11.12.2026: «jede einzelne Quelle zählt als eine Quelle»;
// vorher genügte eine Hersteller- oder Wissenschaftsquelle). Gelb («unsicher»): nur eine unabhängige Quelle. Rot («nicht belegt»): keine.
// Begründung: Unabhängige Bestätigung ist Grundsatz der Verifikation («seek multiple sources», Verification Handbook, Kap. 2; NPR Ethics Handbook, «Accuracy»:
// mehrere Berichte mit derselben einen Quelle sind keine Bestätigung). Die feste Zahl zwei ist eine verbreitete Redaktionskonvention und hier Guys Entscheid.
// Pressemitteilungen und Agenturtexte werden oft ungeprüft übernommen (Lewis, Williams, Franklin 2008); Übertreibungen einer Pressemitteilung hängen eng mit
// Übertreibungen in den Berichten zusammen (Sumner u. a. 2014, BMJ 349:g7015).
export function stepLevels(sources, counted) {
  return counted.map((i) => {
    const mine = sources.filter((s) => Array.isArray(s.supports) && s.supports.includes(i + 1));
    return { i, n: mine.length, level: !mine.length ? "open" : independentCount(mine) >= 2 ? "ok" : "unsure" };
  });
}

// Politik, Zeitgeschehen und andere umstrittene Themen (Entscheid Guy, 11.12.2026: «Politik immer streng»): Die App erkennt sie am Thema und setzt im Auftrag
// "contested": true, auch wenn die Recherche-KI das Thema nicht selbst als umstritten einstuft. Lieber einmal zu streng als zu locker; gewöhnliche
// IT-Begriffe («Migration», «Merge-Konflikt», «Azure Government», «leader election») zählen aber nicht (Prüfung 12.12.2026).
const CONTESTED = [/politi[ck]|politisch|politique/, /\bpartei(?!en (?:eines|des) vertrag|en im (?:zivil)?prozess|en im oauth)[a-zäöü]*|volkspartei/, /parlament/, /regierung/, /\b(?:volks)?abstimmung(?:en|s[a-zäöü]+)?\b(?! im team| mit dem team| mit de[mn] kund| zwischen)/,
  /(?<![a-zäöü])wahl(?!weise|pflicht|frei|fach|fäch|los|taste|möglich|wiederhol| de[sr] )[a-zäöü]*/, /[a-zäöü](?<!au)swahl(?:en|kampf)?\b/, /\b(?:stich|neu|ab|wieder|ur|brief)wahl/, /\bw(?:ä|ae)hler|\babgew(?:ä|ae)hlt/,
  /volksinitiative|initiativkomitee|[a-zäöü]{3}(?<!eigen)(?<!privat)initiativen?\b|\binitiativen? (?:zur|für|gegen)\b/, /referendum/,
  /nationalrat|st(?:ä|ae)nderat|bundesrat|bundestag|bundeskanzler|kantonsrat|grossrat|gemeinderat|landsgemeinde|bundesversammlung|bundesverfassung|vernehmlassung|stimmvolk|stimmrecht(?! (?:der |von )?aktionär)|urnengang|personenfreizügigkeit|wehrpflicht|eigenmietwert|koalition|die grünen/,
  /(?<!vize)(?<!vereins)pr(?:ä|ae)sident(?! des vereins| der firma)/, /(?<!vice[ -])\bpresident(?!s? of (?:engineering|sales|product|marketing|technology))/, /\b(?:[a-zäöü]+s|aussen|innen|finanz|premier|prime )?minister/,
  /(?<![a-zäöü])krieg(?:e|es|s)?(?![a-zäöü])|[a-zäöü]krieg(?:e|es|s)?(?![a-zäöü])|(?<![a-zäöü])kriegs(?!fuss)[a-zäöü]+/,
  /(?<!merge[- ]?)(?<!ip[- ])(?<!versions)(?<!namens)(?<!datei)(?<!schreib)(?<!sync[- ])(?<!synchronisierungs)konflikt(?!lösung|management|e? im team)/, /(?<!merge )(?<!pod )(?<!ip )(?<!version )(?<!naming )(?<!file )(?<!sync )\bconflict/,
  /migrationspolit|\bmigrant|zuwander|einwander|\bimmigra|ausschaffung|asyl|fl(?:ü|ue)chtling|gefl(?:ü|ue)chtet|\brefugee/, /\bimpf|\bvaccin|corona-?massnahm|lockdown(?! mode)(?<!kiosk lockdown)|maskenpflicht|\bcovid|pandemie|holocaust/, /sanktion|\bsanction/, /terror(?!vogel)/, /protest(?!ant)/,
  /abtreibung|schwangerschaftsabbruch|\babortion|sterbehilfe|todesstrafe/, /klimawandel|klimapolitik|klimaschutz|klimakrise|erderwärmung|global warming|climate change|co2-gesetz|energiewende|atomkraft|kernkraft|atomausstieg|atomwaffen/,
  /propaganda|desinformation|fake news|verschwörung|zensur|meinungsfreiheit|zeitgeschehen/, /nahost|ukrain(?!isch (?:lernen|für))|gaza|israel|palästin|taiwan(?! semiconductor)|russland|\brussia|\biran\b|\bira[kq]|nordkorea|north korea|syrien|\bsyria|\bchinas?\b|\bkrim\b/,
  /\btrump\b|\bputin|\bbiden\b|netan[jy]ahu|selenskyj|zelensky|xi jinping|erdogan|\bmacron\b|blocher|\bafd\b|\bsvp\b|\bfdp\b|\bcdu\b|\bcsu\b|\bspd\b(?! serial)|\bnato\b(?![- ]?(?:alphabet|phonetic))|kamala harris|friedrich merz|\bhamas\b|hisbollah|hezbollah|eu-kommission|\beu-(?:vertr|rahmen|beitritt)|bilaterale(?! filter)|rahmenabkommen|brexit|(?<!ph-)(?<!klima)neutralität/,
  /\bahv\b|steuerreform|mindestlohn|krankenkassenprämie|\bgender(?![- ]?feld)|transgender|\bzölle?\b|strafz[oö]ll|\barmee\b|militär(?!standard)|waffenexport|demokratie|diktatur|putsch|extremis|rassismus|antisemit|waffenstillstand|annexion|impeachment|\bsenat\b/,
  /(?<!leader )\belections?\b|\breelection|\bvoters?\b|\bvoting rights|\bvote (?:on|for|against)\b|\bwar (?:on|of|against|crimes?)\b|\b(?:civil|world|cold|the) war\b|(?<!star )\bwars\b|\bwarfare|(?<!azure )(?<!aws )(?<!365 )(?<!for )\bgovernment|\bparliament|\bcongress\b|\bsenate\b|gun control/,
  /(?<![a-z])élections?\b|\belezion|\bguerr[ae]\b|\bvotation|\bvotazion/];
// Jeder Text einzeln (Thema, Frage, Titel der Lektion), je höchstens 2000 Zeichen; zerlegte Umlaute, Breitzeichen und unsichtbare Zeichen zählen wie die gewöhnliche Schreibweise.
export const contestedTopic = (...texts) => texts.some((x) => { if (typeof x !== "string") return false; const t = fold(x.slice(0, 2000)); return !!t && CONTESTED.some((r) => r.test(t)); });

// Ampel je Quelle: "high" (Hersteller, Wissenschaft), "mid" (Fachblog, Redaktion, ohne Angabe), "none" (zählt nicht als Beleg).
// Die eigene Vertrauensliste zählt «wie ein renommierter Fachblog», also "mid" mit dem Zusatz «deine Vertrauensliste» (Prüfung 7: vorher "high").
// Seit 23.12.2026: eine Einzelstudie oder ein Preprint ist "mid" (die Art der Evidenz zählt, nicht nur «Wissenschaft»).
export const sourceLevel = (s) => (s?.blocked ? "none" : ["study", "preprint"].includes(s?.grade) ? "mid"
  : s?.kind === "vendor" || s?.kind === "science" ? "high" : "mid");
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

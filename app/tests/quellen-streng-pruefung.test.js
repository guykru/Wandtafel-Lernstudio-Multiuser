// Unabhängige Prüfung der strengen Quellen-Regel (12.12.2026, PR 252): Lücken und Umgehungen, je mit Test.
// Regel (Entscheid Guy, 11.12.2026): jede Quelle zählt als eine; «belegt» erst ab zwei unabhängigen; dieselbe Agenturmeldung, Pressemitteilung
// oder Studie zählt einmal; Politik immer streng.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { originOf, originKeys, independentCount, contestedTopic, siteOf } from "../src/source-trust.js";
import { branchProven, branchLevel } from "../src/schema.js";
import { createStore, DEFAULT_SETTINGS } from "../src/store.js";
import { fakeDb } from "./fakes.js";
import { sampleLesson } from "./helpers.js";

const prompt = readFileSync(new URL("../task/queue-prompt.md", import.meta.url), "utf8");
const two = (a, b) => independentCount([{ url: "https://www.nzz.ch/a", ...a }, { url: "https://www.tagesanzeiger.ch/b", ...b }]);

test("Agentur im Feld origin: übliche Schreibweisen und mehrere Agenturen verbinden", () => {
  for (const [a, b] of [["dpa", "Reuters/dpa"], ["dpa", "dpa, AFP"], ["dpa", "dpa/AFP"], ["AP", "AP News"], ["Reuters", "Reuters."], ["dpa", "DPA:"], ["dpa", "dpa-Meldung"],
    ["sda", "Keystone-SDA / awp"], ["sda", "SDA/Keystone"], ["sda", "Keystone-SDA-ATS"], ["Reuters", "Nachrichtenagentur Reuters"], ["Reuters", "via Reuters"], ["AP", "AP (Associated Press)"],
    ["dpa", "Agentur: dpa"], ["Reuters", "nach Angaben von Reuters"], ["sda", "SRF/sda"], ["AP", "A.P."], ["awp", "AWP Finanznachrichten"], ["Reuters", "Reuters und AP"], ["Reuters", "ＲＥＵＴＥＲＳ"]])
    assert.equal(two({ origin: a }, { origin: b }), 1, `${a} | ${b}`);
  assert.equal(two({ origin: "dpa" }, { origin: "Reuters" }), 2, "zwei verschiedene Agenturen bleiben zwei");
  assert.equal(two({ origin: "dpa/AFP" }, { origin: "Reuters, AP" }), 2);
  // Mehrdeutige Kürzel bei Wissenschaft und Hersteller sind keine Agentur (APA = American Psychological Association, ATS = American Thoracic Society)
  assert.equal(independentCount([{ url: "https://www.apa.org/a", kind: "science", origin: "APA" }, { url: "https://www.derstandard.at/b", kind: "press", origin: "APA" }]), 2);
  assert.equal(independentCount([{ url: "https://www.thoracic.org/a", kind: "science", origin: "ATS" }, { url: "https://www.keystone-sda.ch/b" }]), 2);
});

test("origin kann die Zählung nie erhöhen: der Titel zählt weiter, was immer origin sagt", () => {
  const t = "Bundesrat beschliesst X (dpa)";
  assert.equal(two({ title: t, origin: "eigener Bericht" }, { title: t, origin: "Redaktion" }), 1);
  assert.equal(two({ title: t, origin: "." }, { title: t, origin: "-" }), 1);
  assert.equal(two({ title: t, origin: "dpa/Reuters" }, { title: t, origin: "dpa" }), 1);
  assert.equal(two({ title: "X (dpa/AFP)" }, { title: "Y", origin: "AFP" }), 1, "mehrere Agenturen in der Klammer");
  assert.equal(two({ title: "SDA: Bundesrat beschliesst X" }, { origin: "sda" }), 1, "Kürzel am Anfang des Titels");
});

test("Agentur im Titel nur in Agenturform und nie bei Hersteller, Wissenschaft, Fachblog", () => {
  const ic = (a, b) => independentCount([a, b]);
  assert.equal(ic({ url: "https://learn.microsoft.com/a", kind: "vendor", title: "Microsoft Products and Services DPA" }, { url: "https://gdpr.eu/b", kind: "expert", title: "What is a DPA (Data Processing Agreement)?" }), 2);
  assert.equal(ic({ url: "https://www.cisco.com/a", kind: "vendor", title: "Wireless Access Point (AP)" }, { url: "https://www.arubanetworks.com/b", kind: "vendor", title: "Access Point (AP) Guide" }), 2);
  assert.equal(ic({ url: "https://support.apple.com/a", kind: "vendor", title: "AFP und SMB" }, { url: "https://kb.synology.com/b", kind: "vendor", title: "AFP aktivieren" }), 2);
  assert.equal(ic({ url: "https://www.nzz.ch/a", kind: "press", title: "Bloomberg Terminal erklärt" }, { url: "https://www.ft.com/b", kind: "press", title: "How the Bloomberg Terminal works" }), 2);
  for (const title of ["Reuters Institute Digital News Report 2026", "Michael Bloomberg spendet", "Kyodo-Stil im Karate", "Die AFP-Freigabe am Mac", "Was ist ein DPA?"]) assert.equal(originOf({ url: "https://example.org/a", title }), "", title);
  assert.equal(originOf({ url: "https://www.blick.ch/a", kind: "press", title: "Bundesrat beschliesst X (sda)" }), "agency:keystone-sda");
});

test("Studien: dieselbe Studie zählt einmal, zwei verschiedene bleiben zwei", () => {
  const doi = "10.1136/bmj.g7015";
  assert.equal(two({ origin: `https://doi.org/${doi}` }, { origin: "https://doi.org/10.1038/s41586-020-1" }), 2, "zwei Berichte über zwei Studien");
  for (const o of [`doi:${doi}`, doi, `https://doi.org/${doi.toUpperCase()}`, `DOI ${doi}.`]) assert.equal(two({ origin: `https://doi.org/${doi}` }, { origin: o }), 1, o);
  assert.equal(independentCount([{ url: "https://news.example.org/a", origin: `doi.org/${doi}` }, { url: "https://www.bmj.com/content/349/bmj.g7015", kind: "science" }]), 1, "Bericht über die Studie und die Studie selbst");
  assert.equal(independentCount([{ url: "https://news.example.org/a", origin: `doi.org/${doi}` }, { url: `https://doi.org/${doi}`, kind: "science" }]), 1);
  // Sammelstellen der Wissenschaft sind kein Herausgeber: zwei Arbeiten bleiben zwei, dieselbe Arbeit eine
  assert.equal(independentCount([{ url: "https://pubmed.ncbi.nlm.nih.gov/111/" }, { url: "https://pubmed.ncbi.nlm.nih.gov/222/" }]), 2);
  assert.equal(independentCount([{ url: "https://pubmed.ncbi.nlm.nih.gov/111/" }, { url: "https://pubmed.ncbi.nlm.nih.gov/111/?x=1" }]), 1);
  assert.equal(independentCount([{ url: "https://doi.org/10.1000/a" }, { url: "https://doi.org/10.2000/b" }]), 2);
  assert.equal(independentCount([{ url: "https://arxiv.org/abs/2401.00001" }, { url: "https://arxiv.org/pdf/2402.00002" }]), 2);
  assert.equal(independentCount([{ url: "https://arxiv.org/abs/2401.00001" }, { url: "https://arxiv.org/pdf/2401.00001v2" }]), 1);
});

test("Pressemitteilung: Adresse im Text von origin verbindet; allgemeine Wörter verbinden nichts", () => {
  assert.equal(independentCount([{ url: "https://www.novartis.com/news/x", kind: "vendor" }, { url: "https://www.nzz.ch/a", origin: "Pressemitteilung auf novartis.com" }]), 1);
  assert.equal(independentCount([{ url: "https://www.novartis.com/news/x", kind: "vendor" }, { url: "https://www.nzz.ch/a", origin: "www.novartis.com." }]), 1);
  for (const o of ["Pressemitteilung", "Studie", "press release", "eigene Recherche", "keine", "-", "unbekannt", "n/a", "Medienmitteilung"]) assert.equal(two({ origin: o }, { origin: o }), 2, o);
  assert.deepEqual(originKeys({ url: "https://a.ch/x", origin: "eigene Recherche" }), []);
});

test("Herausgeber: Sammeldienste, Länder-Endungen und Zweitadressen", () => {
  const ic = (a, b) => independentCount([{ url: a }, { url: b }]);
  assert.equal(ic("https://a.github.io/x", "https://b.github.io/y"), 2);
  assert.equal(ic("https://a.github.io/x", "https://a.github.io/y"), 1);
  assert.equal(ic("https://alice.medium.com/x", "https://bob.substack.com/y"), 2);
  assert.equal(ic("https://alice.blogspot.com/x", "https://bob.blogspot.com/y"), 2);
  assert.equal(ic("https://www.mhlw.go.jp/a", "https://www.meti.go.jp/b"), 2);
  assert.equal(siteOf("https://www.mhlw.go.jp/a"), "mhlw.go.jp");
  assert.equal(ic("https://www.bbc.co.uk/a", "https://www.bbc.com/b"), 1);
  assert.equal(ic("https://youtu.be/a", "https://www.youtube.com/watch?v=b"), 1);
  assert.equal(ic("https://learn.microsoft.com/a", "https://azure.com/b"), 1);
  assert.equal(ic("https://docs.citrix.com/a", "https://www.cloud.com/b"), 1);
});

test("independentCount zählt gesperrte Quellen und Quellen ohne Adresse selbst nicht", () => {
  assert.equal(independentCount([{ url: "https://a.ch/x" }, { url: "https://b.ch/y", blocked: true }]), 1);
  assert.equal(independentCount([{ url: "https://a.ch/x" }, { title: "ohne Adresse" }, null, 5]), 1);
});

test("Politik erkannt: Parteien, Personen, Wahl-Formen, Schweizer Begriffe, andere Sprachen, zerlegte Umlaute", () => {
  for (const t of ["SVP und FDP", "EU-Verträge", "Bilaterale III", "Rahmenabkommen", "Neutralität der Schweiz", "AHV-Reform", "13. AHV-Rente", "Steuerreform", "Volksinitiativen", "Initiativkomitee", "Begrenzungsinitiative",
    "Stimmrecht", "Urnengang", "Vernehmlassung", "Kantonsrat", "Landsgemeinde", "Bundesversammlung", "Wähler", "Wählerschaft", "Wahlergebnisse 2027", "Wahlbeteiligung", "Wahlsieg", "Wahlbetrug", "Wahlsystem der USA",
    "Landtagswahl in Bayern", "Stichwahl", "Trump und die Zölle", "Putin", "Biden", "Netanyahu", "Selenskyj", "Erdogan", "AfD", "NATO-Osterweiterung", "Hamas", "Corona-Massnahmen", "Lockdown", "Covid", "Gender", "Atomkraft",
    "Energiewende", "Klimakrise", "Brexit", "Armee", "Waffenexporte", "Zuwanderung", "Ausschaffung", "Demokratie", "Putsch", "Rassismus", "Antisemitismus", "Verschwörungstheorie", "Desinformation", "Meinungsfreiheit",
    "Waffenstillstand", "Russland", "Iran", "Nordkorea", "Syrien", "Mindestlohn", "the war in Sudan", "war crimes", "civil war", "voting rights", "votation fédérale", "élection présidentielle", "elezioni", "guerra", "reelection",
    "Präsident".normalize("NFD"), "Flüchtling".normalize("NFD"), "Ständerat".normalize("NFD"), "Po­litik", "Po​litik", "Ｐolitik", "Praesident", "Fluechtlinge", "Weltkrieg", "Kriegsverbrechen", "Verteidigungsminister"])
    assert.equal(contestedTopic(t), true, t);
  assert.equal(contestedTopic("x".repeat(3000), "Bundesratswahl?"), true, "jeder Text einzeln begrenzt: die Frage zählt auch nach einem langen Thema");
});

test("Kein Politik-Thema: gewöhnliche IT- und Alltagsbegriffe", () => {
  for (const t of ["SharePoint Migration", "Cloud-Migration", "Migration Exchange zu M365", "Datenbank-Migration", "Merge-Konflikt in Git", "IP-Konflikt", "Versionskonflikt", "Kubernetes pod conflict", "Azure Government",
    "leader election raft", "Microsoft Secure Future Initiative", "Eigeninitiative", "Initiative ergreifen", "Vice President of Engineering", "Protestantismus", "Kriegsfuss", "kriegen", "Kriegel-Protokoll", "Administer Citrix",
    "Auswahl", "Vorauswahl", "Vorwahl", "Durchwahl", "Kurzwahl", "Wahlpflichtfach", "Wahlweise Tastenkürzel in Word", "Die Wahl des richtigen Hypervisors", "Menü wählen", "Konfliktlösung im Team", "Abstimmung im Team",
    "Farbabstimmung", "Präsident des Vereins", "Taiwan Semiconductor", "Group Policy", "Citrix StoreFront einrichten", "Photosynthese", "Excel Pivot-Tabellen", "Spanisch für Anfänger", "Software"])
    assert.equal(contestedTopic(t), false, t);
});

test("Auftrag zu einer bestehenden Lektion: Politik auch aus Titel und Thema der Lektion und aus ihrer früheren Einstufung", async () => {
  const db = fakeDb(), store = createStore(db);
  await store.saveSettings({ ...DEFAULT_SETTINGS });
  const mk = async (id, extra) => { const l = { ...sampleLesson(), id, status: "researched", sourceType: "research", sources: [{ title: "A", url: "https://www.admin.ch/a", kind: "vendor", supports: [1] }], ...extra }; await db.collection("lessons").doc(id).set(l); return id; };
  await mk("pol1", { title: "Abstimmung vom 8. März", topic: "Schweiz 2026" });
  await mk("pol2", { title: "Neutrales", topic: "Neutrales Thema", contested: true });
  await mk("it1", { title: "PowerShell", topic: "PowerShell Grundlagen" });
  const a = await store.enqueue({ type: "refresh", topic: "Schweiz 2026", lessonId: "pol1" });
  const b = await store.enqueue({ type: "check", topic: "Neutrales Thema", lessonId: "pol2" });
  const c = await store.enqueue({ type: "refresh", topic: "PowerShell Grundlagen", lessonId: "it1" });
  const q = Object.fromEntries((await store.listQueue()).map((x) => [x.id, x]));
  assert.equal(q[a].contested, true, "Titel der Lektion"); assert.equal(q[b].contested, true, "frühere Einstufung der Lektion"); assert.equal(q[c].contested, undefined);
});

test("Eigener Abschnitt: «belegt» erst mit zwei unabhängigen Quellen, mit einer «unsicher»", () => {
  const l = { ...sampleLesson(), status: "researched", sourceType: "research" };
  l.steps = l.steps.map((s, i) => (i === 1 ? { ...s, branch: { id: "b1", question: "Warum?" } } : s));
  const src = (url, extra = {}) => ({ title: "x", url, kind: "press", supports: [2], ...extra });
  l.sources = [src("https://www.nzz.ch/a")];
  assert.equal(branchLevel(l, 1), "unsure"); assert.equal(branchProven(l, 1), false);
  l.sources = [src("https://www.nzz.ch/a", { origin: "dpa" }), src("https://www.zeit.de/b", { origin: "dpa" })];
  assert.equal(branchLevel(l, 1), "unsure", "dieselbe Agenturmeldung");
  l.sources = [src("https://www.nzz.ch/a"), src("https://www.srf.ch/b")];
  assert.equal(branchLevel(l, 1), "ok"); assert.equal(branchProven(l, 1), true);
  l.sources = [src("https://www.nzz.ch/a", { supports: [1] })];
  assert.equal(branchLevel(l, 1), ""); assert.equal(branchLevel(l, 0), "", "kein eigener Abschnitt");
});

test("Urteil zur Frage: gezählt werden die Quellen der Antwort (Schritt 1); auch «Teilweise bestätigt» trägt «nur eine Quelle»", async () => {
  const { answerCheckOf, verdictText } = await import("../src/section-research.js");
  const sub = (verdict, sources) => ({ ...sampleLesson(), id: "s", status: "researched", sourceType: "research", sources, answerCheck: { verdict, note: "x" } });
  const A = { title: "A", url: "https://www.rfc-editor.org/rfc/rfc1035", kind: "science" }, B = { title: "B", url: "https://www.cloudflare.com/learning/dns/ttl/", kind: "expert" };
  let c = answerCheckOf(sub("confirmed", [{ ...A, supports: [1, 2] }, { ...B, supports: [3] }])); assert.equal(c.verdict, "partly", "die zweite Quelle stützt nur Schritt 3"); assert.equal(c.single, true);
  c = answerCheckOf(sub("confirmed", [{ ...A, supports: [1] }, { ...B, supports: [] }])); assert.equal(c.single, true);
  c = answerCheckOf(sub("confirmed", [{ ...A, supports: [1] }, { ...B, supports: [1, 3] }])); assert.equal(c.verdict, "confirmed"); assert.equal(c.single, undefined);
  c = answerCheckOf(sub("partly", [{ ...A, supports: [1] }])); assert.equal(c.verdict, "partly"); assert.equal(c.single, true); assert.equal(verdictText(c), "Teilweise bestätigt (nur eine Quelle)");
  c = answerCheckOf(sub("partly", [{ ...A, supports: [1] }, { ...B, supports: [1] }])); assert.equal(c.single, undefined);
  assert.equal(answerCheckOf(sub("open", [{ ...A, supports: [1] }])).single, undefined, "«Nicht geklärt» braucht keinen Zusatz");
});

test("Quellenliste: eine einzelne Quelle «stützt» einen Schritt (belegt ist er erst mit zweien)", async () => {
  const src = readFileSync(new URL("../src/lesson-links.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /`belegt Schritt/); assert.match(src, /`stützt Schritt/);
  const { EN, EN_PATTERNS } = await import("../src/i18n-en.js"); const { lookup } = await import("../src/i18n.js");
  assert.equal(lookup(EN, EN_PATTERNS, "stützt Schritt 2, 5"), "supports step 2, 5");
  assert.equal(lookup(EN, EN_PATTERNS, "Eigener Abschnitt, von zwei unabhängigen Quellen belegt"), "Own section, supported by two independent sources");
  assert.equal(lookup(EN, EN_PATTERNS, "Eigener Abschnitt, nur eine Quelle"), "Own section, only one source");
});

test("Task-Text: zwei unabhängige Quellen als Ziel für jede tragende Aussage, kein «eine genügt als belegt», Urteil und origin eindeutig", () => {
  assert.match(prompt, /als «belegt» gilt eine Aussage erst mit zwei voneinander unabhängigen Quellen/);
  assert.doesNotMatch(prompt, /braucht mindestens eine Quelle nach «Quellen und Aktualität»; die wichtigsten/);
  assert.doesNotMatch(prompt, /Findest du keine zweite, genügt die eine/);
  assert.doesNotMatch(prompt, /Primärquelle (?:genügt|zählt allein)|eine Hersteller-?[Qq]uelle genügt/);
  assert.match(prompt, /Jede tragende Aussage der Belegliste braucht zwei voneinander unabhängige Quellen/);
  assert.match(prompt, /bleibt die Aussage mit der einen Quelle stehen; sie gilt dann nicht als belegt/);
  assert.match(prompt, /Sind alle geplanten Aussagen mit zwei unabhängigen Quellen belegt/);
  assert.match(prompt, /"confirmed" und "corrected" nur, wenn zwei voneinander unabhängige Quellen den ersten Schritt stützen/);
  assert.doesNotMatch(prompt, /"corrected" \(eine Quelle widerspricht der Kernaussage\)/);
  assert.match(prompt, /bei einer Studie ihre DOI in der Form "https:\/\/doi\.org\/…"/);
  assert.match(prompt, /mehrere Agenturen mit Schrägstrich/);
  assert.match(prompt, /Trägt die bestehende Lektion "contested": true, bleibt es/);
  // Jede Schreibweise einer Agentur, die der Text nennt, erkennt die App
  const names = /Kürzel in der Autorenzeile[^)]*z\. B\. ([^;]+);/.exec(prompt)[1].match(/«([^»]+)»/g).map((x) => x.slice(1, -1));
  assert.ok(names.length >= 10);
  for (const n of names) assert.match(originOf({ url: "https://example.org/a", kind: "press", origin: n }), /^agency:/, n);
});

// ---------- Nachprüfung der Fixes (12.12.2026) ----------
const pair = (a, b) => independentCount([{ url: "https://www.nzz.ch/a", kind: "press", ...a }, { url: "https://www.tagesanzeiger.ch/b", kind: "press", ...b }]);
test("Nachprüfung: Agentur im Titel eines Presseberichts auch im Fliesstext, in eckigen Klammern und nach «Quelle:»", () => {
  for (const [a, b] of [["Laut dpa steigt die Zahl", "Zahl steigt, meldet dpa am Montag"], ["dpa-Meldung: X passiert", "Y (dpa)"], ["X [dpa]", "Y (dpa)"], ["Von Reuters: X", "Y (Reuters)"], ["X. REUTERS/John Doe", "Y (Reuters)"], ["X steigt. Quelle: dpa", "Y (dpa)"]])
    assert.equal(pair({ title: a }, { title: b }), 1, `${a} | ${b}`);
  assert.equal(independentCount([{ url: "https://a.ch/1", kind: "expert", title: "X (dpa)" }, { url: "https://b.ch/1", kind: "expert", title: "Y (dpa)" }]), 1, "eindeutiges Kürzel in Klammern auch bei «expert»");
  assert.equal(pair({ title: "Bloomberg Terminal erklärt" }, { title: "How the Bloomberg Terminal works" }), 2);
  assert.equal(pair({ title: "Reuters Institute Digital News Report" }, { title: "Studie des Reuters Institute" }), 2);
});
test("Nachprüfung: mehrdeutige Kürzel im Titel nur bei Presse und nur in Klammern", () => {
  const free = (a, b) => independentCount([{ url: "https://a.ch/1", title: a }, { url: "https://b.ch/1", title: b }]);
  for (const [a, b] of [["Zitieren (APA)", "Zitierstil (APA)"], ["Wireless Access Point (AP)", "Access Point (AP) Guide"], ["Bewerbermanagement (ATS)", "Applicant Tracking System (ATS)"], ["Keystone: Identity Service", "OpenStack Identity (Keystone)"], ["PA: Lautsprecher im Test", "Beschallung (PA)"]])
    assert.equal(free(a, b), 2, `${a} | ${b}`);
  assert.equal(pair({ title: "AP: Was ein Access Point kann" }, { title: "AP: Roaming erklärt" }), 2, "vor dem Doppelpunkt nur eindeutige Namen");
  assert.equal(pair({ title: "Wahl in Ohio (AP)" }, { title: "Ohio vote count (AP)" }), 1);
});
test("Nachprüfung: Namen im Feld origin, die nur wie eine Agentur aussehen, und Dateinamen, Abkürzungen, E-Mail-Adressen", () => {
  for (const o of ["Cisco SDA Design Guide", "Thomson Reuters Foundation", "Bloomberg School of Public Health", "SDA Bocconi", "Belga Films"]) assert.doesNotMatch(originOf({ url: "https://example.org/a", origin: o }), /^agency:/, o);
  for (const o of ["Microsoft DPA", "AFP Protokoll Apple", "AFP-Spezifikation"]) assert.doesNotMatch(originOf({ url: "https://example.org/a", kind: "vendor", origin: o }), /^agency:/, o);
  for (const o of ["bericht.pdf", "Jahresbericht 2025.pdf", "Node.js Blog", "ASP.NET Team", "St.Gallen Symposium", "Prof.Dr.Meier", "M.Sc. Arbeit Huber", "README.md", "Auskunft hans@gmail.com"])
    assert.ok(!originKeys({ url: "https://example.org/a", origin: o }).some((k) => k.startsWith("site:")), o);
  assert.equal(two({ origin: "Studie Dr.med. Huber" }, { origin: "Studie Dr.med. Meier" }), 2);
  assert.equal(two({ origin: "Auskunft hans@gmail.com" }, { origin: "Auskunft peter@gmail.com" }), 2);
  assert.equal(two({ origin: "Medienmitteilung BAG (bag.admin.ch)" }, { origin: "Medienmitteilung BAG (bag.admin.ch)" }), 1);
  assert.equal(two({ origin: "arXiv:2401.00001" }, { origin: "https://doi.org/10.48550/arXiv.2401.00001" }), 1);
  assert.equal(independentCount([{ url: "https://arxiv.org/abs/2401.00001" }, { url: "https://www.nzz.ch/a", origin: "arXiv:2401.00001" }]), 1);
  assert.equal(independentCount([{ url: "https://pubmed.ncbi.nlm.nih.gov/25504322/" }, { url: "https://www.nzz.ch/a", origin: "PMID 25504322" }]), 1);
});
test("Nachprüfung: Herausgeber und DOI-Endung genauer", () => {
  const ic = (a, b) => independentCount([{ url: a }, { url: b }]);
  assert.equal(ic("https://www.ne.ch/a", "https://hopital.ne.ch/b"), 1, "ne.ch ist der Kanton, keine Endung");
  assert.equal(ic("https://www.go.at/a", "https://shop.go.at/b"), 1);
  assert.equal(ic("https://www.nhs.uk/a", "https://www.gov.uk/b"), 2);
  assert.equal(ic("https://alice.medium.com/x", "https://medium.com/@alice/y"), 1);
  assert.equal(ic("https://medium.com/@alice/x", "https://medium.com/@bob/y"), 2);
  assert.equal(independentCount([{ url: "https://www.nzz.ch/a", origin: "https://doi.org/10.1234/2026-12" }, { url: "https://www.srf.ch/news/2026-12-03/x" }]), 2);
  assert.equal(independentCount([{ url: "https://www.nzz.ch/a", origin: "10.1000/windows11" }, { url: "https://learn.microsoft.com/windows11/x" }]), 2);
});
test("Nachprüfung Politik: weitere IT-Begriffe zählen nicht, frühere Treffer und weitere Politik-Begriffe zählen", () => {
  for (const t of ["Failover Cluster Quorum Vote", "Oracle RAC Voting Disk", "Teams Voting in Meetings", "Lockdown Mode iPhone", "Kiosk Lockdown Windows", "NATO-Alphabet", "SPD Serial Presence Detect", "Wahlwiederholung",
    "Abwählen von Features im Installer", "Bilaterale Filter Bildverarbeitung", "pH-Neutralität", "Gender-Feld in Formularen", "Militärstandard MIL-STD-810", "Star Wars", "Ukrainisch lernen", "Stimmrecht der Aktionäre", "Parteien eines Vertrags"])
    assert.equal(contestedTopic(t), false, t);
  for (const t of ["Abstimmungen im Juni", "Abstimmung im Kanton Zürich", "Abstimmung mit dem Stimmzettel", "Parteienfinanzierung", "Parteispenden", "Iraq war", "Irakkrieg", "Koalitionsvertrag", "Die Grünen", "Annexion der Krim", "Pandemie",
    "Holocaust", "Kamala Harris", "Personenfreizügigkeit", "Wehrpflicht", "Eigenmietwert", "China und Taiwan", "Corona-Lockdown", "Stimmrecht für Ausländer"])
    assert.equal(contestedTopic(t), true, t);
});
test("Nachprüfung: neu geschriebener Abschnitt mit einer Quelle zeigt kein altes Urteil; Urteil ohne Quelle für Schritt 1 zählt alle Quellen", async () => {
  const src = readFileSync(new URL("../src/section-research.js", import.meta.url), "utf8");
  assert.match(src, /const rewrittenHere = \(\) => [^\n]*branchLevel\(/); assert.match(src, /!rewrittenHere\(\) && !rewriting\(\)/);
  const { answerCheckOf } = await import("../src/section-research.js");
  const sub = (verdict, sources) => ({ ...sampleLesson(), id: "s", status: "researched", sourceType: "research", sources, answerCheck: { verdict, note: "x" } });
  const A = { title: "A", url: "https://www.rfc-editor.org/rfc/rfc1035", kind: "science" }, B = { title: "B", url: "https://www.cloudflare.com/learning/dns/ttl/", kind: "expert" };
  // Logikprüfung 13.12.2026: Tragen Quellen supports, zählen nur die für Schritt 1 (die Antwort); sonst stünde «Bestätigt» neben der Ampel «nicht belegt».
  assert.equal(answerCheckOf(sub("confirmed", [{ ...A, supports: [2] }, { ...B, supports: [2] }])).single, true, "keine Quelle nennt Schritt 1: die Antwort ist nicht belegt");
  assert.equal(answerCheckOf(sub("confirmed", [{ ...A, supports: [1] }, { ...B }])).single, true, "Quelle ohne supports zählt nicht, wenn andere supports tragen");
  assert.equal(answerCheckOf(sub("confirmed", [{ ...A }, { ...B }])).single, undefined, "ältere Unterlektion ohne supports: alle zählen");
});

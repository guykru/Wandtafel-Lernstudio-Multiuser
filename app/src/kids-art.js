// Bilder für den Kindermodus (25.12.2026): eigene Zeichnungen, eine feste Sammlung. Welches Bild ein Thema bekommt, entscheidet ein Stichwort
// im Titel; ohne Treffer ein neutrales Bild (Buch). Nur Zierde: für Vorleseprogramme unsichtbar. Farben aus dem Design (--k-… in styles.css).
const NS = "http://www.w3.org/2000/svg";
const COLOR = { sky: "var(--k-sky)", pink: "var(--k-pink)", mint: "var(--k-mint)", sun: "var(--k-sun)", cream: "var(--k-cream)", ink: "var(--k-ink)",
  deep: "var(--k-deep)", dim: "var(--k-dim)", line: "var(--k-line)", wood: "var(--k-wood)", dark: "#3A2205", now: "currentColor", c: "var(--c)", none: "none" };
const color = (k) => COLOR[k] ?? "none";

// Eine Form je Zeile: Art | Masse | Füllung | Strich | Strichbreite | weitere Angaben (name=wert, mit Komma getrennt)
const SHAPE = { p: ["d"], c: ["cx", "cy", "r"], e: ["cx", "cy", "rx", "ry"], r: ["x", "y", "width", "height", "rx"] };
const TAG = { p: "path", c: "circle", e: "ellipse", r: "rect" };
function shape(doc, line) {
  const [kind, size, fill, stroke, width, more] = line.split("|"), n = doc.createElementNS(NS, TAG[kind]);
  const vals = kind === "p" ? [size] : size.split(" ");
  SHAPE[kind].forEach((k, i) => { if (vals[i] !== undefined) n.setAttribute(k, vals[i]); });
  n.setAttribute("fill", color(fill));
  if (stroke) { n.setAttribute("stroke", color(stroke)); n.setAttribute("stroke-width", width || "3"); }
  for (const kv of (more ?? "").split(",").filter(Boolean)) { const at = kv.indexOf("="); n.setAttribute(kv.slice(0, at), kv.slice(at + 1)); }
  return n;
}
export function draw(doc, lines, { box, cls, chalk = false, attrs = {} }) {
  const svg = doc.createElementNS(NS, "svg"), g = doc.createElementNS(NS, "g");
  const all = { viewBox: box, class: cls, "aria-hidden": "true", focusable: "false", "stroke-linecap": "round", "stroke-linejoin": "round", ...attrs };
  for (const [k, v] of Object.entries(all)) svg.setAttribute(k, v);
  if (chalk) g.setAttribute("class", "k-chalk");
  g.append(...lines.map((l) => shape(doc, l)));
  svg.append(g);
  return svg;
}

const LEAF = ["p|M18 104Q62 50 184 82Q120 124 18 104Z|mint", "p|M18 104Q92 92 184 82||deep|3"];
const RAILS = "p|M10 116H190||line|5";
const ART = {
  egg: [...LEAF, "e|96 72 15 20|cream|line|2", "p|M89 62q3-7 8-7||sun|3", "e|128 76 9 12|cream|line|2"],
  raupe: [...LEAF, "c|52 78 15|sun", "c|74 68 16|sun", "c|98 64 17|sun", "c|122 68 16|sun", "c|147 60 20|pink", "p|M140 42l-6-14M154 42l7-13||ink|3.5",
    "c|143 58 3.4|dark", "c|156 58 3.4|dark", "p|M143 67q6 6 12 0||dark|3"],
  puppe: ["p|M14 26Q90 8 188 30||wood|9", "p|M100 20v12||ink|3", "p|M100 30C130 42 128 88 100 118C72 88 70 42 100 30Z|mint",
    "p|M80 58q20 10 41 0M79 76q21 10 42 0M87 95q13 7 26 0||deep|3"],
  falter: ["p|M97 62C72 14 22 14 26 48c2 20 34 26 70 20-34 4-50 22-40 38 12 18 38-4 42-34z|sky",
    "p|M103 62C128 14 178 14 174 48c-2 20-34 26-70 20 34 4 50 22 40 38-12 18-38-4-42-34z|sky",
    "c|48 44 9|pink", "c|152 44 9|pink", "c|70 94 6|sun", "c|130 94 6|sun", "p|M100 46v52||ink|9", "p|M99 44q-6-18-18-22M101 44q6-18 18-22||ink|3"],
  biene: ["e|84 40 20 26|sky|line|2|opacity=.8", "e|116 40 20 26|sky|line|2|opacity=.8", "e|100 74 46 30|sun", "p|M84 47v54M104 45v58M124 50v48||dark|9",
    "c|60 68 4|dark", "p|M58 48q-8-14-18-14M66 45q-2-14-10-20||ink|3"],
  saturn: ["c|24 26 2.5|ink", "c|170 20 3|ink", "c|182 100 2|ink", "c|44 112 2.5|ink", "p|M34 86C20 70 176 22 168 46||pink|7", "c|101 66 36|sun",
    "p|M70 54q34 12 62-8M68 74q34 12 66-6||pink|5|opacity=.7", "p|M34 86C44 100 176 60 168 46||pink|7"],
  merkur: ["c|100 65 22|dim", "c|92 58 5|line", "c|108 73 4|line"],
  venus: ["c|100 65 36|sun", "p|M68 54q32 14 64-4M66 74q34 14 68-2||ink|5|opacity=.6"],
  erde: ["c|100 65 42|sky", "p|M74 42q15-15 30-6 5 13-10 17-2 13-15 9zM104 71q20-9 29 4-7 22-22 26-11-15-7-30z|mint"],
  mars: ["c|100 65 28|pink", "p|M78 60q20 10 42-4||ink|4|opacity=.5", "p|M90 40q10 5 20 0||ink|5"],
  mond: ["c|30 30 2.5|ink", "c|172 34 3|ink", "c|160 104 2|ink", "p|M118 22A46 46 0 1 0 142 100A40 40 0 0 1 118 22Z|sun"],
  sonne: ["c|100 65 28|sun", "p|M100 24V10M100 106v14M59 65H45M141 65h14M71 36l-10-10M129 36l10-10M71 94l-10 10M129 94l10 10||sun|7"],
  himmel: ["c|52 46 22|sun", "p|M52 12v-4M26 24l-6-6M18 48h-8M28 72l-5 6M78 24l6-6||sun|5", "p|M20 122Q100 6 190 116||pink|8",
    "p|M34 126Q102 26 176 122||sun|8",
    "p|M48 130Q104 46 162 128||sky|8", "p|M128 66c-14 0-14-19 1-19 3-15 27-14 29 0 16-2 18 19 3 19z|cream|line|2"],
  wetter: ["c|68 44 20|sun", "p|M68 84c-22 0-22-28 1-29 5-24 45-22 47 0 26-4 29 29 4 29z|cream|line|2", "p|M74 98l-6 14M98 98l-6 14M122 98l-6 14||sky|6"],
  vulkan: ["p|M12 122L76 48h42l70 74z|wood", "p|M76 48h42l8 10-12 6-5 20-9-14-8 26-9-32-14-2z|pink", "p|M97 44V22M84 42L70 22M110 42l14-20||sun|7",
    "c|58 16 5|sun", "c|136 14 5|sun", "c|98 10 4|pink"],
  dino: [
    "p|M24 108C30 74 66 58 100 66C122 70 128 52 130 34Q132 14 152 16T172 34Q170 44 148 42C152 76 144 96 122 100V118H106V102H76V118H60V98Q42 98 24 108Z|mint",
    "c|152 28 3.5|dark", "p|M70 62l5-13 9 10 8-11 8 13||sun|6"],
  tier: ["e|100 86 32 26|sun", "e|58 58 12 17|sun", "e|84 36 12 18|sun", "e|116 36 12 18|sun", "e|142 58 12 17|sun"],
  fisch: ["p|M30 65Q80 14 134 58L172 32V98L134 72Q80 116 30 65Z|sky", "c|58 58 5|dark", "p|M84 46q12 19 0 38M104 48q10 17 0 34||deep|4", "c|22 40 5||sky|3",
    "c|34 22 4||sky|3"],
  vogel: ["p|M50 78Q52 38 92 40Q126 42 134 70L176 60Q160 104 104 106Q54 106 50 78Z|sky", "p|M52 70L28 78L52 84Z|sun", "c|72 62 4.5|dark",
    "p|M92 74q18 18 38 4||deep|4", "p|M90 106v14M108 106v14||sun|5"],
  baum: ["p|M92 122V74h16v48z|wood", "c|100 48 30|mint", "c|72 62 22|mint", "c|128 62 22|mint", "c|86 48 5|pink", "c|116 58 5|pink", "p|M30 122H170||mint|5"],
  blume: ["p|M100 124V68M100 104q-26 4-34-16M100 96q24 2 32-16||mint|7", "c|100 26 15|pink", "c|78 42 15|pink", "c|122 42 15|pink", "c|86 66 15|pink",
    "c|114 66 15|pink", "c|100 48 13|sun"],
  meer: ["p|M58 74H146L130 96H74Z|wood", "p|M100 70V14L138 66Z|cream|line|2", "p|M94 70V28L68 66Z|pink",
    "p|M14 104q14-12 28 0t28 0t28 0t28 0t28 0t28 0||sky|7", "p|M28 120q14-12 28 0t28 0t28 0t28 0||sky|5"],
  wasser: ["p|M100 12C126 48 138 62 138 82A38 38 0 0 1 62 82C62 62 74 48 100 12Z|sky", "p|M80 82q2 16 16 20||cream|6"],
  zug: [RAILS, "r|30 56 62 44 6|pink", "r|98 38 66 62 8|sky", "r|112 48 38 22 4|cream", "r|42 32 16 26 3|line", "c|50 104 11|ink", "c|78 104 11|ink",
    "c|116 104 11|ink", "c|148 104 11|ink"],
  auto: [RAILS, "p|M22 98V74q2-8 14-10l20-4 18-24q4-6 12-6h38q8 0 14 7l16 22 18 4q12 3 12 14v21z|pink", "p|M72 60l12-17h16v17zM108 60V43h16l12 17z|cream",
    "c|60 100 15|ink", "c|146 100 15|ink", "c|60 100 6|line", "c|146 100 6|line"],
  rakete: ["p|M100 8Q130 40 122 92H78Q70 40 100 8Z|cream|line|2", "p|M78 66L56 100L80 92ZM122 66L144 100L120 92Z|pink", "c|100 50 11|sky|line|3",
    "p|M86 96L100 124L114 96Z|sun", "c|40 30 3|ink", "c|164 40 3|ink", "c|28 84 2.5|ink"],
  musik: ["p|M76 98V30L144 18V86||ink|7", "e|62 98 17 13|pink", "e|130 86 17 13|sky", "p|M76 46L144 34||ink|7"],
  zahlen: ["r|22 58 46 46 8|pink", "r|76 24 46 46 8|sun", "r|132 58 46 46 8|sky",
    "p|M42 72l6-4v26M90 40q10-9 17 0 1 7-17 20h18M147 70q16-6 14 5-2 5-7 5 9 0 9 7-3 11-18 5||dark|5"],
  sprache: ["p|M22 22H112a10 10 0 0 1 10 10V66a10 10 0 0 1-10 10H60L40 94V76H22a10 10 0 0 1-10-10V32a10 10 0 0 1 10-10Z|sky",
    "p|M96 88H128V60H178a10 10 0 0 1 10 10V98a10 10 0 0 1-10 10H166V122L148 108H106a10 10 0 0 1-10-10Z|pink",
      "p|M32 40H98M32 56H78M140 78H172M112 94H160||dark|5"],
  koerper: ["p|M100 112C38 72 44 24 76 24Q94 24 100 44Q106 24 124 24C156 24 162 72 100 112Z|pink", "p|M44 68H80L90 50L104 86L114 68H156||cream|6"],
  haus: ["r|52 60 96 58 3|cream|line|2", "p|M38 64L100 16L162 64Z|pink", "r|90 82 22 36 2|wood", "r|62 74 18 18 2|sky", "r|122 74 18 18 2|sky"],
  computer: ["r|38 18 124 74 8|dim", "r|46 26 108 58 4|deep", "p|M64 44l12 10-12 10M86 66h24||mint|6", "p|M84 94h32l6 20H78z|line"],
  essen: ["p|M100 42C70 20 40 46 52 84Q66 120 100 112Q134 120 148 84C160 46 130 20 100 42Z|pink", "p|M100 42Q98 24 110 14||wood|6",
    "p|M112 26Q132 10 146 22Q132 38 112 26Z|mint"],
  buch: ["p|M100 34Q62 14 22 28V104Q62 90 100 110Q138 90 178 104V28Q138 14 100 34Z|cream|line|2", "p|M100 34V110||line|4",
    "p|M38 48Q62 42 84 52M38 66Q62 60 84 70M116 52Q138 42 162 48M116 70Q138 60 162 66||sky|5"],
};

// Stichwörter, das genauere zuerst. «wort*» trifft den Wortanfang, sonst zählt nur das ganze Wort («Ei» trifft nicht «Seite»).
const WORDS = [
  ["falter", "schmetterling* falter tagfalter butterfl*"], ["raupe", "raupe raupen caterpillar*"], ["puppe", "puppe chrysalis"], ["biene",
    "biene* honig* hummel* bee bees honey*"],
  ["vulkan", "vulkan* lava magma volcano*"], ["dino", "dino* saurier* dinosaur*"],
  ["merkur", "merkur mercury"], ["venus", "venus"], ["mars", "mars"], ["saturn",
    "saturn* planet* sonnensystem* weltall weltraum universum galaxie* solar space universe"],
  ["rakete", "rakete* raumfahrt* astronaut* rocket*"], ["mond", "mond mondphasen mondlandung moon"], ["himmel", "himmel regenbogen* rainbow* sky"],
  ["wetter", "wetter* regen gewitter wolke wolken blitz* schnee* weather rain clouds"], ["sonne", "sonne sonnen* sun"],
  ["erde", "erde erdkugel globus länder kontinent* geografie earth countries continent*"],
  ["fisch", "fisch* hai haie wal wale delfin* fish shark* whale*"], ["vogel", "vogel* vögel eule* pinguin* adler bird* penguin* owl*"],
  ["tier", "tier tiere tierwelt haustier* hund hunde katze katzen löwe* wolf wölfe bär bären igel animal* dog dogs cat cats lion* wolves"],
  ["baum", "baum bäume wald wälder regenwald tree trees forest*"], ["blume", "blume* blüte* pflanze* samen flower* plant plants seed*"],
  ["meer", "meer meere ozean* schiff schiffe segel* sea ocean* ship ships"], ["wasser", "wasser* tropfen water*"],
  ["zug", "zug züge eisenbahn* lokomotive* bahnhof* train trains railway*"], ["auto", "auto autos fahrzeug* car cars"],
  ["musik", "musik* noten instrument* klavier gitarre* music* piano"], ["zahlen", "zahl zahlen mathe* rechnen einmaleins number* maths math"],
  ["sprache", "sprache* englisch* deutsch französisch* italienisch* spanisch* wörter language* english words"],
  ["koerper", "körper* herz* blut* muskel* body heart blood"], ["haus", "haus häuser burg burgen house houses castle*"],
  ["computer", "computer* internet* roboter* programmier* robot* coding"], ["essen", "essen apfel äpfel obst gemüse ernährung food apple* fruit*"],
  ["egg", "ei eier egg eggs"],
].map(([key, list]) => [key, list.split(" ").map((w) => (w.endsWith("*") ? { start: w.slice(0, -1) } : { word: w }))]);
export const ART_KEYS = Object.keys(ART);

export function artFor(text) {
  const words = String(text ?? "").toLowerCase().normalize("NFC").split(/[^\p{L}]+/u).filter(Boolean);
  return WORDS.find(([, list]) => list.some((m) => words.some((w) => (m.word ? w === m.word : w.startsWith(m.start)))))?.[0] ?? "";
}
export const art = (doc, key) => draw(doc, ART[key] ?? ART.buch, { box: "0 0 200 130", cls: "k-art", chalk: true });

// Die Hügel hinter Pico auf der Startseite (nie bei «Ruhig und vorhersehbar»)
export function landscape(doc) {
  const svg = draw(doc, [
    "c|905 122 30||sun|5", "p|M905 78v-12M949 122h12M861 122h-12M936 91l9-9M874 91l-9-9M936 153l9 9M874 153l-9 9||sun|5",
    "p|M548 132c-24 0-22-32 2-30 6-26 46-24 48 0 26-4 28 30 4 30z||ink|4|opacity=.55,class=k-cloud",
    "p|M0 262Q190 200 420 252T800 240T1000 262V320H0Z|mint|||opacity=.22", "p|M0 262Q190 200 420 252T800 240T1000 262||mint|4",
    "p|M0 298Q300 246 620 290T1000 284V320H0Z|mint|||opacity=.3", "p|M92 284v-34M440 282v-30M918 280v-36||mint|4", "c|92 242 9|pink", "c|918 236 9|pink",
      "c|440 246 8|sky",
  ], { box: "0 0 1000 320", cls: "k-land", chalk: true, attrs: { preserveAspectRatio: "xMidYMax slice" } });
  return svg;
}

const ICONS = {
  pico: ["c|31 34 20|sun", "p|M31 14V6||sun|4", "c|31 5 4|pink", "c|24 32 4|dark", "c|38 32 4|dark", "p|M24 42q7 6 14 0||dark|3"],
  mirror: ["e|31 25 18 21||c|5", "p|M31 47v11M20 58h22||c|5", "p|M23 20q3-7 9-8||ink|3"],
  watch: ["r|5 11 52 36 6||c|5", "p|M26 21v16l13-8z|c", "p|M22 57h18||c|5"],
  quiz: ["c|18 17 11|c", "p|M45 5l13 23H32z|c", "r|8 35 21 21 4|c", "p|M35 46l7 8 14-18||ink|5"],
  cards: ["r|8 10 34 44 6|c|||opacity=.55,transform=rotate(-10 25 32)", "r|20 9 34 44 6|c", "p|M28 23h18M28 31h18M28 39h11||deep|4"],
  order: ["r|6 36 22 20 4|c", "r|34 36 22 20 4|c|||opacity=.65", "r|20 10 22 20 4||c|4|stroke-dasharray=6 6"],
  plus: ["p|M31 11v40M11 31h40||sun|7"],
};
export const icon = (doc, key) => draw(doc, ICONS[key] ?? ICONS.quiz, { box: "0 0 62 62", cls: "k-icon" });

// Jede Antwort hat Farbe und Form: so hängt nichts an der Farbe allein
const MARKS = ["c|19 19 15|c", "p|M19 3l17 31H2z|c", "r|4 4 30 30 6|c", "p|M19 1l18 18-18 18L1 19z|c", "p|M19 2l16 12-6 20H9L3 14z|c"];
export const COLORS = ["var(--k-sky)", "var(--k-pink)", "var(--k-mint)", "var(--k-sun)"];
export const mark = (doc, i) => draw(doc, [MARKS[i % MARKS.length]], { box: "0 0 38 38", cls: "k-mark" });
export const ear = (doc) => draw(doc, ["p|M4 10v6h4l6 5V5l-6 5zM18 9q3 4 0 8M21 6q6 7 0 14||now|2.4"], { box: "0 0 26 26", cls: "k-ear" });

// Der körnige Kreidestrich: ein Filter für die ganze Seite, einmal je Ansicht eingefügt
export function chalkDefs(doc) {
  const el = (tag, attrs) => { const n = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const svg = el("svg", { class: "k-defs", "aria-hidden": "true", focusable: "false", width: "0", height: "0" });
  const filter = el("filter", { id: "k-chalk", x: "-5%", y: "-5%", width: "110%", height: "110%" });
  filter.append(el("feTurbulence", { type: "fractalNoise", baseFrequency: ".045", numOctaves: "2", seed: "4", result: "n" }),
    el("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "3.2" }));
  svg.append(filter);
  return svg;
}

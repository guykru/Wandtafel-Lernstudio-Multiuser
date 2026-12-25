// Ansicht «Einstellungen». Bekommt von der App alles, was sie braucht, als ein Paket (ctx).
import { openProfileQuiz } from "./profile-quiz-view.js";
import { reportLog } from "./report-view.js";
import { crossBox, heldText } from "./crosscheck-settings.js"; import { TRUST_TASK } from "./renew-policy.js";
import { trustFields } from "./trust-settings.js"; import { setOwnLists, pendingLists, deviceLists, parseHosts, MAX_HOSTS } from "./source-trust.js";
import { resetUse } from "./menu-tidy.js";
import { cleanLength, cleanLanguage } from "./generate.js";
import { restoreImages, saveBackup, backupSentences } from "./backup.js";
import { deleteImages } from "./images.js";
import { imageAssetIds } from "./schema.js";
import { voiceLogParts } from "./voice-log.js";
import { CLAUDE_VOICES, claudeVoiceOf } from "./voice.js";
import { CLAUDE_VOICE_LABEL } from "./messages.js";
import { jumpLogLines } from "./jump-log.js";
import { renewBox } from "./renew-all.js";
import { translateAllBox } from "./lesson-translate.js";
import { taskBox } from "./task-box.js";
import { usageBox } from "./usage-view.js";
import { compareLesson } from "./tier-compare.js";
import { voiceChoice } from "./voice-choice.js";
import { changedMarks } from "./settings-changed.js";
import { segmentFor, settingsSearch, settingsSections } from "./settings-layout.js";
import { purposeOf } from "./modes.js";
import { cleanAge, cleanLikes, LIKES, MAX_LIKES } from "./pico.js";

// Probehören der natürlichen Stimme in der Sprache neuer Lektionen, mit Fachbegriffen (6.12.2026)
export const probeLine = (lang) => (lang === "en" ? { text: "The host pool distributes the sessions across the session hosts.", language: "en" } : { text: "Der Host Pool verteilt die Sitzungen auf die Session Hosts.", language: "de" });
export async function showSettings(ctx) {
  const { autoOn, fullscreen, reroute, signature, applyPurpose, TASK_ID, RATES, VOICE_LABEL, messageOf, applyCalm, applyTheme, applyUiLanguage, assets, calmOn, canSendImages, clearMode, contentLanguage, desktop, dictation, doc, downloads, fetchBlob, h, jumps, keepSetting, lessonLength, now, reload, sample, settingsLoaded, speechRate, state, stopCurrent, store, themeSel, today, view, voice, win, band } = ctx;
  const again = () => showSettings(ctx);
  stopCurrent();
  const s = state.settings;
  const interests = h("input", { id: "set-interests", type: "text", value: s.interests ?? "", placeholder: "z. B. Netzwerke, Modellbau", maxlength: "500" });
  const prof = h("input", { id: "set-profile", type: "text", value: s.profile ?? "", maxlength: "500" });
  const profOn = h("input", { id: "set-profile-on", type: "checkbox" }); profOn.checked = !!s.profileOn;
  // Fragebogen «Was du schon kannst»: füllt die drei Felder; gespeichert wie jede Änderung hier (saveNow)
  const quizBtn = h("button", { type: "button", "data-act": "profile-quiz", text: "Fragebogen ausfüllen", onclick: () => openProfileQuiz(ctx, { from: quizBtn, apply: (patch) => {
    const { profileQuiz, profileAsk, ...fields } = patch;
    if ("profile" in fields) prof.value = fields.profile; if ("interests" in fields) interests.value = fields.interests; if ("profileOn" in fields) profOn.checked = fields.profileOn;
    ctx.keepSetting({ profileAsk, ...(profileQuiz ? { profileQuiz } : {}) }); if (Object.keys(fields).length) save(); // in der Reihe: ein laufendes Speichern überholt es nicht
  } }) });
  if (store.ready && !settingsLoaded) quizBtn.disabled = true; // nicht geladen: nichts überschreiben (wie beim Speichern)
  const calm = h("input", { id: "set-calm", type: "checkbox" }); calm.checked = calmOn();
  const auto = h("input", { id: "set-autoplay", type: "checkbox" }); auto.checked = autoOn(); let autoChosen = !!s.autoChosen; auto.addEventListener("change", () => { autoChosen = true; });
  // Lernhilfen: nur im Modus «Lernen», jede für sich abschaltbar
  const AIDS = [["aidTrouble", "Fehlersuche üben: Fälle aus «In der Praxis» (im Reiter «Üben»)"], ["aidMixed", "Gemischte Wiederholung: alle fälligen Karten quer über die Lektionen"],
    ["aidExplain", "Erklär es selbst: Rückmeldung der KI auf deine eigenen Worte (ein kurzer Aufruf)"], ["aidHard", "Schwierige Karten: eigene Liste mit Sprung zum passenden Schritt"],
    ["aidQuiz", "Multiple Choice: Auswahlfragen der KI zur Lektion (ein Aufruf pro Lektion)"],
    ["aidRebuild", "Tafel aus dem Kopf aufbauen: Kästen in die richtige Reihenfolge setzen (im Reiter «Üben»)"], ["aidExplainBoard", "Tafel erklären: Du erklärst die Beziehungen, die Tafel zeigt, was fehlt (im Reiter «Üben»)"],
    ["aidIncident", "Störfall üben: eine Lage aus «In der Praxis», Schritt für Schritt prüfen (ein Aufruf pro Lektion)"], ["aidRound", "Fünf-Minuten-Runde: Karten, eine Tafel und ein Fall gemischt (Zeile «Heute»)"],
    ["aidFade", "Tafel wird leerer: bei jeder Wiederholung fehlt mehr, die Stufe steigt nur, wenn du es sicher konntest (im Reiter «Üben»)"], ["aidConfuse", "Verwechsler-Training: Paare, die du im Multiple Choice vertauscht hast, nebeneinander (im Reiter «Üben»)"],
    ["aidChalk", "Verblassende Kreide: Lektionen auf der Wandtafel werden blasser, je länger die Wiederholung her ist"], ["aidDraw", "Aus dem Gedächtnis zeichnen: freies Bild, danach das Original darüber (im Reiter «Üben»)"],
    ["aidPlan", "Wenn–dann-Plan: am Ende einer Lektion festlegen, wann und wo du wiederholst (Zeile «Heute»)"], ["aidFeel", "Gefühl gegen Wirklichkeit: vor dem Selbsttest deine Sicherheit, danach der Vergleich"],
    ["aidVariants", "Karten anders fragen: beim Wiederholen wechselt die Formulierung der Frage (nicht bei «Klar strukturiert»; ein KI-Aufruf je Lektion)"],
    ["aidMemo", "Einprägehilfe: bei neuen Karten «Wie merkst du dir das?» (höchstens drei je Runde, ohne KI)"],
    ["aidErrors", "Meine Fehler: was im Multiple Choice, im Verwechsler-Training oder bei den Karten nicht stimmte, zum Nochmals-Versuchen"]];
  // Lernideen Paket 2: drei Schalter ausserhalb der Lernhilfen (Vorhersage und Merkbild sind aus, bis du sie einschaltest)
  const predictBox = h("input", { id: "set-predict", type: "checkbox" }); predictBox.checked = s.predictOn === true;
  // Vorschlag 5: vier Stufen beim Wiederholen
  const gradesBox = h("input", { id: "set-grades4", type: "checkbox" }); gradesBox.checked = s.cardGrades4 === true;
  const mnemonicBox = h("input", { id: "set-mnemonic", type: "checkbox" }); mnemonicBox.checked = s.mnemonicOn === true;
  const legendBox = h("input", { id: "set-role-legend", type: "checkbox" }); legendBox.checked = s.roleLegend !== false;
  const priorBox = h("input", { id: "set-prior", type: "checkbox" }); priorBox.checked = s.priorCheck === true; // Vorwissens-Check, Standard aus
  const ANIMS = [["anim", "Animationen in Lektionen"], ["animFlow", "Datenfluss auf Pfeilen"], ["animState", "Zustandswechsel"], ["animSwap", "Vorher / Nachher"], ["animZoom", "Hineinzoomen"], ["animCount", "Zähler und Balken"], ["animFeedback", "Rückmeldung beim Üben"]];
  const animBoxes = ANIMS.map(([key, label]) => { const box = h("input", { id: `set-${key}`, type: "checkbox" }); box.checked = s[key] !== false; return [key, label, box]; });
  // Ohne Hauptschalter wirken die einzelnen Arten nicht: gesperrt, ihr Wert bleibt.
  // Bei «Ruhiger Darstellung» läuft keine Animation: dann sind alle Schalter gesperrt, und ein Satz sagt warum.
  const animNote = h("p", { class: "meta" });
  const lockAnims = () => {
    animBoxes[0][2].disabled = calm.checked;
    for (const [, , box] of animBoxes.slice(1)) box.disabled = calm.checked || !animBoxes[0][2].checked;
    animNote.textContent = calm.checked ? "«Ruhige Darstellung» ist an: Es läuft keine Animation. Schalte sie oben aus, damit diese Schalter gelten." : "Bewegung zeigt Abläufe, Zustände und Mengen. «Ruhige Darstellung» schaltet alle Animationen ab.";
  };
  animBoxes[0][2].addEventListener("change", lockAnims); calm.addEventListener("change", lockAnims); lockAnims();
  const aidBoxes = AIDS.map(([key, label]) => { const box = h("input", { id: `set-${key}`, type: "checkbox" }); box.checked = s[key] !== false; return [key, label, box]; });
  const pauseDemo = h("input", { id: "set-pause-demo", type: "checkbox" }); pauseDemo.checked = s.pauseAtDemo !== false;
  const recapBox = h("input", { id: "set-recap", type: "checkbox" }); recapBox.checked = s.recap !== false; // Idee 8
  const shortBox = h("input", { id: "set-short-head", type: "checkbox" }); shortBox.checked = s.shortHead !== false; // Handy: Kopf kürzen (short-head.js)
  const cmdBox = h("input", { id: "set-voice-commands", type: "checkbox" }); cmdBox.checked = s.voiceCommands === true; // Idee 13, Standard aus
  const tidyBox = h("input", { id: "set-menu-tidy", type: "checkbox" }); tidyBox.checked = s.menuTidy !== false; // Ideen-Paket 3: Menü «Mehr» nach Nutzung ordnen
  const tidyReset = h("button", { type: "button", "data-act": "menu-use-reset", text: "Zählung zurücksetzen", onclick: () => { resetUse(ctx.win, ctx.now?.() ?? new Date()); tidyReset.textContent = "Zählung zurückgesetzt"; } });
  // Am Stück (Standard seit 30.11.2026): die Wiedergabe läuft bis zum Schluss; die beiden Schalter darunter gelten nur, wenn das aus ist.
  const through = h("input", { id: "set-listen-through", type: "checkbox" }); through.checked = s.listenThrough !== false;
  // Erzählmodus (30.11.2026): wie Schrift, Stimme und Tafel zusammenspielen. Unbekannte Werte gelten als Erzählmodus.
  const NARR = [["story", "Erzählmodus (mit Bewegung)"], ["calm", "Ruhig: Satz am Kasten"], ["classic", "Klassisch: Satz für Satz"]];
  const narrNow = NARR.some(([v]) => v === s.narration) ? s.narration : "story";
  const narrRadios = NARR.map(([v]) => { const r = h("input", { type: "radio", name: "narration", value: v, id: `set-narr-${v}`, "aria-describedby": "narration-note" }); r.checked = v === narrNow; return r; });
  const narrNote = h("p", { id: "narration-note", class: "meta" });
  // Bewegung der Kreide im Erzählmodus: A «Weich» (Standard) oder B «Im Bogen»
  const chalkSel = h("select", { id: "set-chalk" }, h("option", { value: "soft", text: "Weich: gerader Weg, sanft anfahren und abbremsen" }), h("option", { value: "arc", text: "Im Bogen: hebt leicht ab, wie eine Hand" }));
  chalkSel.value = s.chalkMotion === "arc" ? "arc" : "soft";
  const showNarr = () => { narrNote.textContent = !calm.checked && !animBoxes[0][2].checked ? "«Animationen in Lektionen» ist aus: Statt des Erzählmodus gilt «Ruhig: Satz am Kasten»." : calm.checked || !!win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "«Ruhige Darstellung» ist an oder das System meldet «Bewegung reduzieren»: Statt des Erzählmodus gilt «Ruhig: Satz am Kasten»." : "Mit «Ruhiger Darstellung» oder «Bewegung reduzieren» im System gilt statt des Erzählmodus «Ruhig: Satz am Kasten»."; };
  showNarr();
  const fallback = h("input", { id: "set-voice-fallback", type: "checkbox" }); fallback.checked = s.voiceTakeover !== false;
  const voiceSel = h("select", { id: "set-voice" });
  for (const m of ["claude", "system", "off"]) voiceSel.appendChild(h("option", { value: m, text: VOICE_LABEL[m] }));
  voiceSel.value = ["claude", "system", "off"].includes(s.voice) ? s.voice : "claude";
  // Die beiden Schalter darunter bleiben immer bedienbar (Prüfung 9): sie gelten ohne Ton (Stimme aus, stumm, keine Stimme im Fenster)
  // und ohne «am Stück»; ein Hinweis sagt das, statt sie zu sperren.
  const playNote = h("p", { id: "play-note", class: "meta" });
  const lockPlay = () => { playNote.textContent = through.checked && voiceSel.value !== "off" ? "Die nächsten beiden Schalter gelten ohne Ton oder ohne «am Stück»." : ""; };
  through.addEventListener("change", lockPlay); voiceSel.addEventListener("change", lockPlay); lockPlay();
  const msg = h("p", { id: "settings-msg", class: "msg", role: "status" });
  const headSel = h("select", { id: "set-mapHeader" }, h("option", { value: "compact", text: "Kompakt: Eingabe auf Klick, mehr Platz für die Wandtafel" }), h("option", { value: "full", text: "Ausführlich: Eingabe immer sichtbar" }));
  headSel.value = s.mapHeader === "full" ? "full" : "compact"; // Standard: kompakt
  const lenSel = h("select", { id: "set-length" },
    h("option", { value: "normal", text: "Normal (5–8 Schritte)" }), h("option", { value: "auto", text: "Nach Thema (5–16 Schritte)" }), h("option", { value: "long", text: "Lang (10–16 Schritte)" }), h("option", { value: "story", text: "Als Geschichte (5–8 Schritte)" }));
  lenSel.value = lessonLength();
  // Schnell oder gründlich (Guy, 6.12.2026): wie eine Lektion zu einem Thema aus dem Feld «Neue Lektion» entsteht
  const newSel = h("select", { id: "set-new-mode" }, h("option", { value: "quick", text: "Schnell: sofort als Schnellversion" }), h("option", { value: "thorough", text: "Gründlich: gleich recherchieren" }));
  newSel.value = s.newLessons === "thorough" ? "thorough" : "quick";
  // «Fragen in der Lektion» (9.12.2026): wie gründlich eine Frage beantwortet wird; die Recherche braucht KI-Kontingent, darum wählbar
  const askSel = h("select", { id: "set-ask-research" }, h("option", { value: "off", text: "Nur schnelle Antwort" }), h("option", { value: "button", text: "Dazu Recherche per Knopf" }), h("option", { value: "auto", text: "Dazu Recherche automatisch" }));
  askSel.value = ["off", "auto"].includes(s.askResearch) ? s.askResearch : "button";
  const rateSet = h("select", { id: "set-rate" }, ...RATES.map(([v, t]) => h("option", { value: v, text: t })));
  rateSet.value = String(speechRate());
  const uiSel = h("select", { id: "set-ui-language" }, h("option", { value: "de", text: "Deutsch" }), h("option", { value: "en", text: "English" }));
  uiSel.value = state.settings.uiLanguage === "en" ? "en" : "de";
  // Englische Oberfläche (Guy, 2.12.2026): neue Lektionen folgen der Sprache der Oberfläche, damit die Stimme englisch liest; danach einzeln wählbar.
  uiSel.addEventListener("change", () => { langSel.value = uiSel.value === "en" ? "en" : "de"; });
  const langSel = h("select", { id: "set-language" }, h("option", { value: "de", text: "Deutsch" }), h("option", { value: "en", text: "English" }));
  langSel.value = contentLanguage();
  const translateBox = translateAllBox(ctx); // bestehende Lektionen in die Sprache neuer Lektionen übersetzen (6.12.2026)
  // Version: Standard oder klar strukturiert (für Lernende im Autismus-Spektrum optimiert)
  const modeClear = h("input", { id: "mode-clear", type: "radio", name: "mode", value: "clear" });
  const modeNormal = h("input", { id: "mode-normal", type: "radio", name: "mode", value: "normal" });
  (clearMode() ? modeClear : modeNormal).checked = true;
  const preset = () => { calm.checked = modeClear.checked; auto.checked = !modeClear.checked; autoChosen = false; lockAnims(); };
  modeClear.addEventListener("change", preset); modeNormal.addEventListener("change", preset);
  const modeBox = h("fieldset", { class: "modes seg-radios" }, h("legend", { text: "Version" }),
    h("label", { class: "mode" }, modeClear, h("span", {}, h("strong", { text: "Klar strukturiert" }),
      h("span", { class: "meta", text: " Für Lernende im Autismus-Spektrum: eindeutige, wörtliche Sprache, fester Aufbau vom Gesamtbild zum Detail, Vorschau auf Umfang und nächsten Schritt, ruhige Darstellung." }))),
    h("label", { class: "mode" }, modeNormal, h("span", {}, h("strong", { text: "Standard" }),
      h("span", { class: "meta", text: " Lockerer erklärt, mit Zeichen-Animationen." }))));
  // Zweck: frei entdecken oder gezielt lernen (mit Wiederholen nach Abstand und Lernbegleiter)
  const purposeExplore = h("input", { id: "purpose-explore", type: "radio", name: "purpose", value: "explore" });
  const purposeLearn = h("input", { id: "purpose-learn", type: "radio", name: "purpose", value: "learn" });
  if (purposeOf(s) === "learn") purposeLearn.checked = true; else if (purposeOf(s) === "explore") purposeExplore.checked = true; // ein zusätzlicher Modus (Kinder) ist gewählt: keiner der beiden
  const purposeBox = h("fieldset", { class: "modes seg-radios" }, h("legend", { text: "Modus" }),
    h("label", { class: "mode" }, purposeExplore, h("span", {}, h("strong", { text: "Entdecken" }),
      h("span", { class: "meta", text: " Frei von Thema zu Thema, ohne Bewertung. Karteikarten zum Durchblättern." }))),
    h("label", { class: "mode" }, purposeLearn, h("span", {}, h("strong", { text: "Lernen" }),
      h("span", { class: "meta", text: " Karteikarten kommen nach 1, 3, 7, 14 und 30 Tagen wieder, die Wandtafel zeigt, was fällig ist, und bei Fragen stellt der Lernbegleiter eine Rückfrage." }))));
  // Zusätzliche Modi (Guy, 8.12.2026): aktiviert erscheinen sie als Schalter neben «Entdecken» und «Lernen» (modes.js)
  const kidsOn = h("input", { id: "set-kids-on", type: "checkbox" }); kidsOn.checked = s.kidsOn === true;
  const kidsAge = h("select", { id: "set-kids-age" }, ...[["6-8", "6 bis 8 Jahre"], ["9-12", "9 bis 12 Jahre"], ["12-18", "12 bis 18 Jahre"]].map(([v, t]) => h("option", { value: v, text: t }))); kidsAge.value = cleanAge(s.kidsAge);
  const kidsBox = (id, on) => { const b = h("input", { id, type: "checkbox" }); b.checked = on === true; return b; };
  const kidsLiteral = kidsBox("set-kids-literal", s.kidsLiteral), kidsRead = kidsBox("set-kids-read", s.kidsRead), kidsShort = kidsBox("set-kids-short", s.kidsShort), kidsAll = kidsBox("set-kids-all", s.kidsAllLessons); kidsAll.setAttribute("aria-describedby", "set-kids-all-note");
  // Nur bei aktivem Kinder-Modus sichtbar: Freigabe der Lektionen, die nicht für Kinder geschrieben sind (zehnte Prüfung)
  const kidsAllRow = h("label", { class: "check sub", id: "set-kids-all-row" }, kidsAll, h("span", {}, h("span", { text: "Pico darf auch die übrigen Lektionen verwenden" }), h("small", { text: "Sie sind nicht für Kinder geschrieben. Ohne diese Freigabe fragt Pico nur Lektionen, die im Modus «Kinder» entstanden sind." }), h("small", { id: "set-kids-all-note", text: "Was das Kind in diesen Lektionen früher beantwortet hat, steht in deinen Karteikarten und wird nicht in den Lernstand des Kindes kopiert." })));
  kidsAllRow.hidden = !kidsOn.checked; kidsOn.addEventListener("change", () => { kidsAllRow.hidden = !kidsOn.checked; });
  // Lernstand des Kindes (9.12.2026): eigener Stand (Standard) oder gemeinsam mit den Karteikarten der Erwachsenen
  // Interessen des Kindes (24.12.2026): feste Liste, höchstens zwei; kein freier Text, damit nichts Fremdes in den Auftrag an die KI gelangt
  const liked = cleanLikes(s.kidsLikes).split(",");
  const likeBoxes = Object.keys(LIKES).map((k) => { const b = kidsBox(`set-like-${k}`, liked.includes(k)); b.value = k; return b; });
  const readLikes = () => cleanLikes(likeBoxes.filter((b) => b.checked).map((b) => b.value).join());
  const lockLikes = () => { const full = likeBoxes.filter((b) => b.checked).length >= MAX_LIKES; for (const b of likeBoxes) b.disabled = full && !b.checked; };
  for (const b of likeBoxes) b.addEventListener("change", lockLikes);
  lockLikes();
  const likesBox = h("fieldset", { class: "sub kids-own", id: "set-kids-likes", "aria-describedby": "set-kids-likes-note" },
    h("legend", { text: "Das mag das Kind (höchstens 2)" }),
    h("div", { class: "kids-likes" }, ...likeBoxes.map((b) => h("label", { class: "check" }, b, h("span", { text: LIKES[b.value] })))),
    h("p", { class: "meta", id: "set-kids-likes-note", text: "Beispiele in neuen Lektionen knüpfen daran an, wenn es sachlich passt. "
      + "Die Auswahl geht dabei zusammen mit der Altersgruppe an die KI. «Gründlich recherchieren» verwendet sie nicht." }));
  const ownRadio = (id, on) => { const r = h("input", { id, type: "radio", name: "kids-own" }); r.checked = on; return r; };
  const kidsOwnOn = ownRadio("set-kids-own", s.kidsOwn !== false), kidsOwnOff = ownRadio("set-kids-shared", s.kidsOwn === false);
  const kidsOwnBox = h("fieldset", { class: "sub kids-own", id: "set-kids-own-box", "aria-describedby": "set-kids-own-note" }, h("legend", { text: "Lernstand des Kindes" }),
    h("label", { class: "check" }, kidsOwnOn, h("span", {}, h("span", { text: "Eigener Lernstand (empfohlen)" }), h("small", { text: "Was das Kind bei Pico lernt, bleibt getrennt von deinen Karteikarten." }))),
    h("label", { class: "check" }, kidsOwnOff, h("span", {}, h("span", { text: "Gemeinsam mit meinen Karteikarten" }), h("small", { text: "Pico und deine Karteikarten teilen sich einen Stand, wie bisher." }))),
    h("p", { class: "meta", id: "set-kids-own-note", text: "Umschalten führt die beiden Stände nicht zusammen: Jeder bleibt, wie er ist, und Pico zeigt den gewählten." }));
  const kidsOpen = h("p", { class: "meta sub", id: "set-kids-open", text: "Der Kinder-Modus ist kein abgeschlossener Bereich: Einstellungen und die übrige App bleiben erreichbar. Kinder bis 12 nicht allein lassen." });
  const lockRows = ctx.lock?.settingsBox({ kidsOn, kidsAge, hint: kidsOpen }) ?? []; // Eltern-Sperre mit PIN (kids-lock-view.js); setzt auch den Text des Hinweises
  const companyBox = h("input", { id: "set-company", type: "checkbox" }); companyBox.checked = s.companyOn === true;
  const modesBox = h("fieldset", { class: "modes", id: "set-modes" }, h("legend", { text: "Weitere Modi" }),
    h("label", { class: "check" }, kidsOn, h("span", {}, h("strong", { text: "Kinder-Modus" }), h("span", { class: "meta", text: " Schalter «Kinder» neben «Entdecken» und «Lernen». Das Kind bringt der Figur Pico etwas bei und erinnert sie später daran. Neue Lektionen entstehen in einfacher Sprache nach Alter, immer als Schnellversion ohne Websuche; dabei geht die Altersgruppe an die KI." }))),
    kidsOpen,
    h("label", { class: "sub" }, "Altersgruppe", kidsAge), ...lockRows, kidsOwnBox, kidsAllRow,
    // Unterschiedliche Bedürfnisse (Guy, 8.12.2026): einzeln wählbare Anpassungen, nie eine Diagnose; Belege in docs/Kinder-Modus.md
    h("p", { class: "meta sub", text: "Anpassungen, einzeln wählbar, für alle offen. Die Lernmethode (Abrufen in Abständen) bleibt für alle gleich." }),
    h("label", { class: "check sub" }, kidsShort, h("span", {}, h("span", { text: "Kurze Schritte" }), h("small", { text: "Kürzere Runde (2 statt 3, 3 statt 5, 5 statt 7 Fragen), «noch … Fragen» immer sichtbar" }))),
    h("label", { class: "check sub" }, kidsRead, h("span", {}, h("span", { text: "Lesehilfe" }), h("small", { text: "Fragen, Lösungen und Rückmeldungen werden in jeder Altersgruppe von selbst vorgelesen; mehr Abstand zwischen Buchstaben, Wörtern und Zeilen" }))),
    h("label", { class: "check sub" }, kidsLiteral, h("span", {}, h("span", { text: "Ruhig und vorhersehbar" }), h("small", {
      text: "Wörtliche Sprache ohne Spielgeschichte, auch in neuen Lektionen. "
        + "Die Sprachregel geht dabei an die KI. Ablauf zum Abhaken, genauer Tag der nächsten Frage, Pico rät nicht. "
        + "Kein Ton ohne Knopfdruck: das hat Vorrang vor der Lesehilfe" }))),
    likesBox,
    h("label", { class: "check", id: "set-company-row" }, companyBox, h("span", {}, h("strong", { text: "Firmen-Modus" }), h("span", { class: "meta", text: " Schalter «Firma» neben «Entdecken» und «Lernen»: Vorführung für Firmenkunden mit Beispieldaten (Behalten-Nachweis statt Teilnahme-Nachweis)." }))));
  const taskId = h("input", { id: "set-queue-task", type: "text", value: s.queueTask ?? "", placeholder: "trig_…", autocomplete: "off", spellcheck: "false", "aria-describedby": "set-queue-task-hint" });
  const TASK_HINT = "Die ID beginnt mit trig_, danach 6 bis 64 Buchstaben oder Ziffern. Sie wird erst gespeichert, wenn sie stimmt.";
  const taskHint = h("p", { id: "set-queue-task-hint", class: "msg", role: "status" });
  // Sicherheit (Prüfung 6): Steht in den Einstellungen eine ID, die dieses Gerät nicht kennt (anderswo geändert), startet «Jetzt abarbeiten» sie erst nach Bestätigen.
  const taskConfirm = h("p", { id: "set-queue-task-confirm", class: "note" });
  // Neue Task-ID bei «Automatisch» (Prüfung 5.12.2026, Befund 7): der neue Task hat den Zeitplan nie bekommen, der alte läuft weiter.
  const taskOld = h("p", { id: "set-queue-task-old", class: "note", role: "status" }); taskOld.hidden = true;
  const showOld = (old, cleared = false, both = false) => { taskOld.hidden = false; taskOld.replaceChildren(h("span", { text: both ? "Task-ID gewechselt: Dieser Task läuft schon automatisch alle 3 Stunden. Auch der bisherige Task läuft weiter alle 3 Stunden und braucht Kontingent:" : cleared ? "Task-ID geleert: Der Zeitplan steht jetzt auf «Nur von Hand». Der bisherige Task läuft weiter alle 3 Stunden und braucht Kontingent:" : "Neue Task-ID: Der Zeitplan steht jetzt auf «Nur von Hand», denn der neue Task hat ihn noch nicht. Der bisherige Task läuft weiter alle 3 Stunden und braucht Kontingent:" }), " ",
    h("code", { translate: "no", text: old || "–" }), " ", h("span", { text: both ? "Stell ihn in claude.ai auf «Nur von Hand» oder lösche ihn." : "Stell ihn in claude.ai auf «Nur von Hand» oder lösche ihn. Danach kannst du hier wieder «Automatisch» wählen." })); };
  const showConfirm = () => {
    const id = ctx.queueTaskId?.() ?? "";
    if (!id || ctx.taskTrusted?.() !== false) { taskConfirm.replaceChildren(); taskConfirm.hidden = true; return; }
    taskConfirm.hidden = false;
    // Bestätigt wird genau die ID, die beim Zeichnen zu sehen war; hat sie sich inzwischen geändert, wird nur neu gezeichnet.
    // Sicherheit (Prüfung 7): bisher gemerkte und neue ID nebeneinander, damit eine fremd eingetragene auffällt
    const known = ctx.knownTask?.() ?? "";
    taskConfirm.replaceChildren(h("span", { text: "Die Task-ID wurde geändert. Prüf sie und bestätige sie, damit «Jetzt abarbeiten» diesen Task startet." }), " ",
      h("span", { class: "task-ids" }, h("span", { text: "Bisher auf diesem Gerät:" }), " ", h("code", { translate: "no", text: known && known !== "-" ? known : "–" }), " ",
        h("span", { text: "Neu in den Einstellungen:" }), " ", h("code", { translate: "no", text: id })), " ",
      h("button", { type: "button", "data-act": "confirm-task", text: "Bestätigen", onclick: () => {
        if ((ctx.queueTaskId?.() ?? "") === id) { ctx.confirmTask?.(id); msg.textContent = "Gespeichert"; }
        showConfirm();
        const a = taskId.ownerDocument.activeElement; if (!a || a === taskId.ownerDocument.body || !a.isConnected) taskId.focus(); // der Knopf ist weg: Fokus aufs Feld der Task-ID (Prüfung 5.12.2026)
      } }));
  };
  const updateBtn = h("button", { type: "button", "data-act": "update", text: "App aktualisieren",
    onclick: () => { jumps.event("«App aktualisieren» gedrückt"); if (reload) reload(); else win.location.reload(); } });
  // Eingebaute Stimmen des Systems (nur wenn das Fenster überhaupt eine hat)
  const hasSystem = voice.available().includes("system");
  // Probehören (Punkt 7d): während es spielt, heisst der Knopf «Stopp» und daneben steht «spielt …»; «Stopp» hält an.
  const probeButton = (act, id, run) => {
    const st = h("span", { id, class: "meta", role: "status" });
    let on = false;
    const b = h("button", { type: "button", "data-act": act, text: "Probehören", onclick: () => {
      if (on) { voice.stop(); return; }
      on = true; b.textContent = "Stopp"; st.textContent = "spielt …";
      Promise.resolve().then(run).catch(() => {}).finally(() => { on = false; b.textContent = "Probehören"; st.textContent = ""; });
    } });
    return [b, st];
  };
  // Stimme je Sprache (7.12.2026, voice-choice.js): natürliche Stimmen der Plattform und eingebaute Stimmen, je für Deutsch und Englisch.
  const choice = voiceChoice({ h, win, voice, s, state, probeButton, probeLine, speechRate });
  // Wahl der natürlichen Stimme (Guy, 2.12.2026): vier Stimmen der Plattform; «Probehören» liest in der Sprache neuer Lektionen, mit Fachbegriffen.
  // Nennt die Plattform ihre Stimmen je Sprache (choice.hasNatural), gilt stattdessen diese Wahl.
  let claudeSel = null, claudeRow = null;
  if (voice.available().includes("claude") && !choice.hasNatural) {
    claudeSel = h("select", { id: "set-claude-voice" }, ...CLAUDE_VOICES.map((v) => h("option", { value: v, text: CLAUDE_VOICE_LABEL[v] })));
    claudeSel.value = claudeVoiceOf(s.claudeVoice);
    const [hear, hearState] = probeButton("preview-claude-voice", "claude-voice-state", () =>
      voice.speak([probeLine(contentLanguage())], { mode: "claude", claudeVoice: claudeSel.value, rate: speechRate(), probe: true }));
    claudeRow = h("label", {}, "Natürliche Stimme", h("span", { class: "controls" }, claudeSel, hear, hearState));
  }
  // Jede Änderung wird sofort gespeichert (kein Knopf): nacheinander, damit die letzte Eingabe gewinnt.
  let saving = Promise.resolve();
  const save = () => { saving = saving.then(saveNow, saveNow); return saving; };
  const saveNow = async () => {
    // Konnten die gespeicherten Einstellungen nicht geladen werden, zeigt das Formular nur Standardwerte: nichts überschreiben.
    if (store.ready && !settingsLoaded) { msg.textContent = "Die Einstellungen konnten nicht geladen werden. Lade die App neu, bevor du speicherst."; return; }
    const task = taskId.value.trim();
    // Eine ungültige ID hält die übrigen Einstellungen nicht auf: sie bleibt ungespeichert, der Hinweis steht beim Feld.
    const badTask = !!task && !TASK_ID.test(task);
    taskId.setAttribute("aria-invalid", badTask ? "true" : "false"); taskHint.textContent = badTask ? TASK_HINT : "";
    // Verglichen wird mit dem, was das Formular zuletzt zeigte – nicht mit dem Stand im Speicher: sonst schriebe die nächste Änderung
    // die noch angezeigten alten Werte über das, was ein anderes Fenster inzwischen geändert hat.
    if (!purposeLearn.checked && !purposeExplore.checked && keptPurpose() === "explore") purposeExplore.checked = true; // gewählter Zusatzmodus ausgeschaltet
    const now = read();
    if (badTask) now.queueTask = shown.queueTask;
    const patch = Object.fromEntries(Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(shown[k])));
    if ("purpose" in patch) patch.tutor = null; // der Lernbegleiter folgt wieder dem Modus
    const before = shown; shown = now;
    const oldTask = "queueTask" in patch && state.settings.taskAuto === true ? String(before.queueTask ?? "") : null;
    // Verlassene Tasks, die noch automatisch laufen, stehen als Liste in den Einstellungen (gilt nach Neuladen und im zweiten Fenster).
    // Wird einer davon wieder eingetragen, gilt «Automatisch» wieder (Prüfung 5.12. Abend, M7) – auch nach mehreren Wechseln (A → B → A, Prüfung 6.12.2026).
    const left = String(state.settings.taskAutoLeft ?? "").split(/\s+/).filter(Boolean);
    const back = "queueTask" in patch && !!patch.queueTask && left.includes(patch.queueTask);
    if ("queueTask" in patch && (oldTask !== null || back)) {
      patch.taskAuto = back; // ein neuer Task läuft nur von Hand, bis er selbst umgestellt ist
      patch.taskAutoLeft = [...left.filter((x) => x !== patch.queueTask && x !== oldTask), ...(oldTask ? [oldTask] : [])].slice(-5).join(" ");
    }
    // Einträge in «Immer vertrauen», die ein anderes Gerät eingetragen hat und die hier noch nicht übernommen sind, stehen nicht im Feld:
    // sie bleiben in der Datenbank (sonst verschwänden sie dort ohne Hinweis), gelten hier aber weiter erst nach «Übernehmen» (Prüfung 8, a-1).
    let fieldTrust = null;
    if ("trustHosts" in patch) { const typed = parseHosts(patch.trustHosts), held = (pendingLists()?.trustNew ?? []).filter((x) => !typed.includes(x));
      if (held.length) { fieldTrust = patch.trustHosts; patch.trustHosts = [...typed, ...held].slice(0, MAX_HOSTS).join("\n"); } }
    // Nur eine neu gewählte Stimme hebt deren Sperre auf.
    state.settings = { ...state.settings, ...patch }; if ("trustHosts" in patch || "blockHosts" in patch) { const confirm = [...("trustHosts" in patch ? ["trust"] : []), ...("blockHosts" in patch ? ["block"] : [])];
      if (fieldTrust !== null) { setOwnLists({ ...state.settings, trustHosts: fieldTrust }, { confirm }); setOwnLists(state.settings); } else setOwnLists(state.settings, { confirm }); trustBox.refresh(); } /* hier eingetragen = auf diesem Gerät bestätigt, aber nur die geänderte Liste: die andere bleibt beim bestätigten Stand (Nachprüfung 7) */ /* nur bei einer Änderung hier: sonst brächte ein zweites Fenster alte Listen zurück */ applyPurpose(); applyUiLanguage(now.uiLanguage); applyCalm(now.calm); if ("voice" in patch) voice.setMode(state.settings.voice); choice.apply(state.settings);
    try {
      if (Object.keys(patch).length) state.settings = { ...(await store.patchSettings(patch)), ...state.settings, ...patch };
      if ("queueTask" in patch) { ctx.confirmTask?.(TASK_ID.test(patch.queueTask) ? patch.queueTask : ""); showConfirm(); if (oldTask !== null) { showOld(oldTask, !patch.queueTask, back); state.taskBox?.refresh?.(); } else if (back) { taskOld.hidden = true; taskOld.replaceChildren(); state.taskBox?.refresh?.(); } /* auch beim Leeren (Prüfung 5.12. Nachmittag, Mittel 1) */ } // eine hier eingetragene ID gilt auf diesem Gerät als bestätigt
      if ("language" in patch) translateBox.refresh();
      if ("kidsOn" in patch || "companyOn" in patch) applyPurpose?.(); // Schalter «Kinder» und «Firma» in der Kopfzeile ein- oder ausblenden
      msg.textContent = badTask && !Object.keys(patch).length ? "" : "Gespeichert"; } catch (e) {
      // Nicht gespeichert: diese Felder gelten weiter als geändert, die nächste Änderung nimmt sie wieder mit.
      shown = { ...shown, ...Object.fromEntries(Object.keys(patch).filter((k) => k in before).map((k) => [k, before[k]])) };
      if (oldTask !== null) { state.settings = { ...state.settings, taskAuto: true }; state.taskBox?.refresh?.(); } // nicht gespeichert: der Zeitplan steht weiter auf «Automatisch» (Nachprüfung)
      msg.textContent = messageOf(e); }
  };
  // Was das Formular gerade zeigt (ohne das Design: das speichert sein eigener Knopf).
  const textSel = h("select", { id: "set-textSize" }, ...[["normal", "Normal"], ["large", "Gross"], ["xlarge", "Sehr gross"]].map(([v, t]) => h("option", { value: v, text: t })));
  textSel.value = ["large", "xlarge"].includes(s.textSize) ? s.textSize : "normal";
  // Abstand im Lesetext (Vorschlag 2, 16.12.2026): Zorzi et al. 2012 (PNAS); Spezialschriften ohne Vorteil (Wery & Diliberto 2017).
  const SPACING = [["normal", "Normal"], ["wide", "Weit"], ["xwide", "Sehr weit"]];
  const spaceSel = h("select", { id: "set-textSpacing" }, ...SPACING.map(([v, t]) => h("option", { value: v, text: t })));
  spaceSel.value = ["wide", "xwide"].includes(s.textSpacing) ? s.textSpacing : "normal";
  // «Übernehmen»: die Listen aus der Datenbank frisch lesen und auf diesem Gerät bestätigen (Prüfung 7)
  // «Übernehmen»: die Listen frisch lesen und auf diesem Gerät bestätigen (Prüfung 7) – aber nur, wenn die Datenbank noch nennt, was der Hinweis zeigte; sonst zeigt der Hinweis den neuen Stand (again).
  const acceptLists = async (seen) => { try { const got = await store.readSettings(); const lists = { trustHosts: got.trustHosts, blockHosts: got.blockHosts };
    if (seen && JSON.stringify(pendingLists()) !== JSON.stringify(seen)) return { again: true };
    setOwnLists(lists, { confirm: true }); state.settings = { ...state.settings, ...lists }; shown = { ...shown, ...lists }; return lists; } catch { return null; } };
  const trustBox = trustFields(h, deviceLists(), { pending: pendingLists, accept: acceptLists }); // die Felder zeigen, was auf diesem Gerät gilt, nicht den Stand der Datenbank (Nachprüfung 7)
  // Ein zusätzlicher Modus (Kinder, Firma) bleibt nur gewählt, solange er aktiviert ist: beim Ausschalten gilt wieder «Entdecken»
  // (sonst bliebe purpose stehen, kein Feld wäre gewählt, und beim Wiedereinschalten spränge die Kopfzeile ohne Klick; zehnte Prüfung)
  const extraOn = { kids: () => kidsOn.checked, company: () => companyBox.checked };
  const keptPurpose = () => { const p = state.settings.purpose ?? s.purpose; return extraOn[p] ? (extraOn[p]() ? p : "explore") : p; };
  const read = () => ({ ...trustBox.read(), textSize: textSel.value, mapHeader: headSel.value === "full" ? "full" : "compact", purpose: purposeLearn.checked ? "learn" : purposeExplore.checked ? "explore" : keptPurpose(), kidsOn: kidsOn.checked, kidsAllLessons: kidsAll.checked, kidsOwn: !kidsOwnOff.checked, companyOn: companyBox.checked, kidsAge: cleanAge(kidsAge.value), kidsLiteral: kidsLiteral.checked,
    kidsLikes: readLikes(), kidsRead: kidsRead.checked, kidsShort: kidsShort.checked,
    queueTask: taskId.value.trim(), interests: interests.value.trim(), profile: prof.value.trim(), profileOn: profOn.checked, voice: voiceSel.value, autoPlay: auto.checked, autoChosen, voiceTakeover: fallback.checked,
    priorCheck: priorBox.checked, // Vorwissens-Check (vierte Ideenrunde)
    ...Object.fromEntries(aidBoxes.map(([key, , box]) => [key, box.checked])), predictOn: predictBox.checked, mnemonicOn: mnemonicBox.checked, roleLegend: legendBox.checked, ...Object.fromEntries(animBoxes.map(([key, , box]) => [key, box.checked])), pauseAtDemo: pauseDemo.checked, recap: recapBox.checked, voiceCommands: cmdBox.checked, menuTidy: tidyBox.checked, listenThrough: through.checked, narration: narrRadios.find((r) => r.checked)?.value ?? "story", chalkMotion: chalkSel.value, ...choice.read(), ...(claudeSel ? { claudeVoice: claudeSel.value } : {}), lessonLength: cleanLength(lenSel.value), newLessons: newSel.value === "thorough" ? "thorough" : "quick", askResearch: ["off", "auto"].includes(askSel.value) ? askSel.value : "button", rate: Number(rateSet.value),
    language: cleanLanguage(langSel.value), uiLanguage: uiSel.value === "en" ? "en" : "de", calm: calm.checked, mode: modeNormal.checked ? "normal" : "clear",
    textSpacing: spaceSel.value, shortHead: shortBox.checked, cardGrades4: gradesBox.checked });
  let shown = null;
  // Aufgeräumt nach Mockup (30.11.2026): fünf Kästen nach Thema, Einzelheiten zugeklappt, oben Sprungmarken.
  const extra = h("div", { class: "tech-extra" });
  const count = (boxes) => boxes.filter(([, , b]) => b.checked).length;
  const animSum = h("summary", {}), aidSum = h("summary", {});
  const sums = () => { animSum.textContent = `Animationen einzeln (${calm.checked || !animBoxes[0][2].checked ? 0 : count(animBoxes.slice(1))} von ${animBoxes.length - 1} ein)`; /* gesperrte zählen nicht */ aidSum.textContent = `Lernhilfen im Modus «Lernen» (${count(aidBoxes)} von ${aidBoxes.length} ein)`; };
  sums();
  // Schnell/Gründlich gehört zur Recherche (Guy, 8.12.2026): steht im Abschnitt «Recherche-Task»
  const newField = [
      h("label", {}, "Neue Lektion zu einem Thema", newSel),
      h("p", { class: "meta", text: "Schnell: Die KI schreibt die Lektion sofort aus ihrem Wissen. Gründlich: Der Recherche-Task sucht gleich aktuelle Quellen, das dauert einige Minuten. Bilder, eigener Text und PDF entstehen wie bisher. Ohne eingetragenen Recherche-Task entsteht die Schnellversion; ebenso, wenn er sich in diesem Fenster nicht starten lässt und auf «Nur von Hand» steht." }),
      h("label", {}, "Fragen in der Lektion", askSel),
      h("p", { class: "meta", text: "Die schnelle Antwort kommt sofort aus KI-Wissen. Die gründliche Recherche beantwortet genau deine Frage mit Quellen und prüft die schnelle Antwort; sie läuft über den Recherche-Task und braucht KI-Kontingent. Automatisch: startet, sobald du eine Antwort als Abzweigung anhängst. Die Fachbegriffe deiner Frage gehen dabei an die Websuche. Nie bei Lektionen aus eigenen Unterlagen oder Websites und nie im Kinder-Modus." })
  ];
  const group = (id, legend, ...kids) => h("fieldset", { class: "group", id, tabindex: "-1" }, h("legend", { text: legend }), ...kids);
  const form = h("form", { id: "settings-form", class: "form", onsubmit: (ev) => { ev.preventDefault(); save(); },
    onchange: (ev) => { sums(); showNarr(); if (ev.target?.id === "backup-file") return; save(); } }, // die Sicherungsdatei ist keine Einstellung
    // Eine Spalte in der Reihenfolge des Mockups (Guy 7.12.2026): Aussehen, Lernen, Neue Lektionen, Stimme, Recherche-Task, Quellen, Daten und Technik.
    group("set-look", "Aussehen",
      h("div", { class: "set-row set-design" }, h("span", { class: "set-row-name", text: "Design" }), themeSel, segmentFor(h, themeSel, { label: "Design", cls: "seg swatches", item: (o) => [h("i", { class: "swatch", "data-swatch": o.value }), h("span", { text: o.value === "auto" ? "Automatisch" : o.textContent })] })),
      h("div", { class: "set-row" }, h("span", { class: "set-row-name" }, h("span", { text: "Textgrösse" }), h("small", { text: "Erklärtext und Begriffe" })), textSel, segmentFor(h, textSel, { label: "Textgrösse" })),
      h("div", { class: "set-row" },
        h("span", { class: "set-row-name" }, h("span", { text: "Abstand" }), h("small", { text: "Buchstaben- und Wortabstand im Lesetext" })),
        spaceSel, segmentFor(h, spaceSel, { label: "Abstand" })),
      h("label", {}, "Kopfbereich der Wandtafel", headSel),
      h("label", {}, "Sprache der Bedienoberfläche", uiSel),
      h("label", { class: "check" }, calm, h("span", {}, h("span", { text: "Ruhige Darstellung" }), h("small", { text: "Ohne Animationen und ohne Blinken" }))),
      h("details", { id: "anim-more", class: "set-more" }, animSum,
        h("fieldset", { class: "modes", id: "anim-set" }, h("legend", { text: "Animationen" }), ...animBoxes.map(([, label, box], i) => h("label", { class: i ? "check sub" : "check" }, box, label)), animNote))),
    group("set-learn", "Lernen",
      purposeBox, modesBox, modeBox,
      h("details", { id: "aids-more", class: "set-more" }, aidSum,
        h("fieldset", { class: "modes" }, h("legend", { text: "Lernhilfen (nur im Modus «Lernen»)" }), ...aidBoxes.map(([, label, box]) => h("label", { class: "check" }, box, label)),
          h("label", { class: "check" }, gradesBox, "Vier Stufen beim Wiederholen: Nochmals, Schwer, Gewusst, Leicht"),
          h("label", { class: "check" }, predictBox, "Vorhersage vor einem neuen Schritt: «Was glaubst du, wie geht es weiter?» (einmal je Schritt, ohne Bewertung, überspringbar)"),
          h("label", { class: "check" }, priorBox, "Vor einer neuen Lektion kurz prüfen, was ich schon weiss (drei Fragen; Bekanntes wird kürzer)"),
          h("label", { class: "check" }, mnemonicBox, "Merkbild für Auswendig-Fakten auf Karteikarten vorschlagen (nur auf Wunsch; nie bei «Klar strukturiert» und «Ruhig und vorhersehbar»)"),
          h("label", { class: "check" }, legendBox, "Legende der festen Bildsprache über der Tafel zeigen (Daten, Prozess, Mensch, Risiko)")))),
    group("set-new", "Neue Lektionen",
      h("p", { class: "meta", text: "Gilt für Lektionen, die ab jetzt entstehen." }),
      h("label", {}, "Dein Vorwissen", prof),
      h("label", { class: "check" }, profOn, "Vorwissen für Vergleiche verwenden"),
      h("label", {}, "Deine Interessen (Beispiele knüpfen daran an, wenn es passt)", interests),
      h("p", {}, quizBtn),
      h("div", { class: "set-pair" }, h("div", {}, h("label", {}, "Länge", lenSel)), h("div", {}, h("label", {}, "Sprache", langSel)))),
    group("set-voice-group", "Stimme und Wiedergabe",
      h("label", {}, "Standardstimme", voiceSel), ...choice.rows.natural, claudeRow, ...choice.rows.system,
      h("div", { class: "set-row" }, h("span", { class: "set-row-name", text: "Sprechtempo" }), rateSet, segmentFor(h, rateSet, { label: "Sprechtempo" })),
      h("label", { class: "check" }, through, "Lektionen am Stück abspielen: bis zum Schluss, auch über Demos und Bilder hinweg"), playNote,
      h("label", { class: "check" }, auto, "Schritte automatisch nacheinander abspielen"),
      h("label", { class: "check" }, pauseDemo, "Nach einem Schritt mit Demo oder Bild wartet die Wiedergabe auf dich"),
      h("label", { class: "check" }, recapBox, "Nach einigen Tagen Pause zeigt eine Lektion beim Öffnen kurz, wo du warst"),
      h("label", { class: "check" }, shortBox, "Lektionskopf auf dem Handy kürzen, sobald die Wiedergabe startet («Details» öffnet ihn wieder)"),
      ctx.dictation?.available ? h("label", { class: "check" }, cmdBox, "Sprachbefehle: Knopf «Hören» (Taste H) in der Lektion, z. B. «weiter», «stopp», «langsamer», «Was ist …?»") : null,
      h("div", { class: "check-row" }, h("label", { class: "check" }, tidyBox, "Menü «Mehr» nach Nutzung ordnen (selten Benutztes nach 30 Tagen unter «Seltener benutzt»)"), tidyReset),
      h("fieldset", { class: "modes seg-radios", id: "set-narration" }, h("legend", { text: "Schrift, Stimme und Tafel" }), ...NARR.map(([, label], i) => h("label", { class: "check" }, narrRadios[i], label)), narrNote, h("label", {}, "Bewegung der Kreide (Erzählmodus)", chalkSel)),
      h("label", { class: "check" }, fallback, "Bei Limit oder Ausfall der natürlichen Stimme springt die eingebaute Stimme ein (sonst läuft die Lektion ohne Ton weiter)")),
    ctx.scheduler ? taskBox(ctx, { newField, idField: [h("label", {}, "Geplanter Task (ID, siehe EINRICHTUNG.md)", taskId), taskHint, taskConfirm, taskOld] }) : group("set-task", "Recherche-Task", ...[h("label", {}, "Geplanter Task (ID, siehe EINRICHTUNG.md)", taskId), taskHint, taskConfirm, taskOld], ...newField),
    trustBox.box,
    group("set-tech", "Daten und Technik",
      translateBox.box, renewBox(ctx), extra));
  const NAV = [["set-look", "Aussehen"], ["set-learn", "Lernen"], ["set-new", "Neue Lektionen"], ["set-voice-group", "Stimme"], ["set-task", "Recherche-Task"], ["set-sources", "Quellen"], ["set-tech", "Daten und Technik"]]; // in der Reihenfolge der Seite
  // Gegenprüfung (24.12.2026): erst sichtbar, wenn der Recherche-Task den neuen Auftrag hat (Stufe 2); vorher hätte sie keine Wirkung
  if (ctx.crossCheck && TRUST_TASK) form.querySelector("#set-task")?.append(crossBox(h, ctx.crossCheck), reportLog(h, ctx));
  const nav = h("nav", { class: "settings-nav", "aria-label": "Abschnitte der Einstellungen" }, ...NAV.map(([id, t]) => h("button", { type: "button", text: t, "data-target": id })));
  const page = h("div", { class: "frame settings-page" });
  const search = settingsSearch(h, { form, open: (id) => sections.openSection(id) });
  const sections = settingsSections(h, { win, root: page, nav, items: NAV.map(([id]) => id) });
  page.append(h("div", { class: "set-layout" },
    h("aside", { class: "set-side" }, search.input, search.note, nav, h("p", { class: "meta set-saved", text: "Änderungen werden sofort gespeichert." }), msg),
    h("div", { class: "set-main" }, sections.back, h("h2", { class: "hand", text: "Einstellungen" }), form)));
  view.replaceChildren(page);
  sections.watch(); // erst jetzt hängen die Abschnitte im Dokument
  if (store.ready && settingsLoaded) changedMarks(h, form); // Geändertes erkennen und zurücksetzen (Idee 6); sonst stehen nur Ersatzwerte da
  shown = read(); // Ausgangsstand des Formulars
  showConfirm();
  const yes = (v) => (v ? "verfügbar" : "nicht verfügbar");
  const DELETING = "Es werden gerade Lektionen gelöscht. Lies die Sicherung ein, sobald das fertig ist.";
  const backupMsg = h("p", { id: "backup-msg", class: "msg", role: "status" });
  // Jeder Satz als eigenes Stück: so lässt sich jeder für sich übersetzen.
  const sentences = (el, parts) => el.replaceChildren(...parts.filter(Boolean).flatMap((t, i) => [...(i ? [doc.createTextNode(" ")] : []), h("span", { text: t })]));
  // Rückfrage in der Seite (kein Dialogfenster): löst mit true oder false auf.
  const askImport = (total, dup) => new Promise((done) => {
    const end = (v) => { backupMsg.replaceChildren(); backupFile.focus?.(); done(v); }; // der Knopf ist weg: Fokus zurück aufs Feld der Sicherung (Prüfung 15)
    const yes = h("button", { type: "button", class: "primary", "data-act": "import-yes", text: "Einlesen", onclick: () => end(true) });
    sentences(backupMsg, [`Die Sicherung enthält ${total === 1 ? "1 Lektion" : `${total} Lektionen`}.`, `${dup} davon gibt es schon: Inhalt und Fortschritt werden durch den Stand aus der Datei ersetzt.`,
      "Notizen, eigene Karten und Auswahlfragen bleiben und werden ergänzt."]);
    backupMsg.append(" ", yes, " ", h("button", { type: "button", "data-act": "import-no", text: "Abbrechen", onclick: () => end(false) }));
    yes.focus?.();
  });
  const backupFile = h("input", { id: "backup-file", class: "sr-only", type: "file", accept: "application/json,.json", "aria-label": "Sicherung einlesen: Datei auswählen" });
  backupFile.addEventListener("change", async () => {
    band("import-band", []); // ein Hinweis vom letzten Einlesen gilt nicht mehr
    const file = backupFile.files?.[0];
    if (!file) return;
    if (state.deleting) { backupMsg.textContent = DELETING; return; } // das laufende Löschen nähme eingelesene Lektionen wieder mit (Prüfung 5.12. Abend, M4)
    backupMsg.textContent = "Die Sicherung wird eingelesen …";
    try {
      if (file.size > 150 * 1024 * 1024) throw { code: "bad_backup", message: "Die Datei ist zu gross für eine Sicherung dieser App." };
      const text = await (file.text ? file.text() : new Promise((res, rej) => { const r = new win.FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(file); }));
      let dump; try { dump = JSON.parse(text); } catch { throw { code: "bad_backup", message: "Die Datei ist keine gültige Sicherung." }; }
      // Während des Einlesens setzt die App keinen Fortschritt zurück: er kommt aus der Datei.
      if (!dump || dump.app !== "wandtafel-lernstudio" || !Array.isArray(dump.lessons)) throw { code: "bad_backup", message: "Das ist keine Sicherung dieser App." }; // vor dem ersten Hochladen prüfen
      // Gibt es Lektionen aus der Datei schon, zuerst fragen: sie werden samt Fortschritt ersetzt.
      const mine = new Set(state.lessons.map((l) => l.id)), dup = dump.lessons.filter((l) => l && mine.has(l.id)).length;
      if (dup && !(await askImport(dump.lessons.length, dup))) { backupMsg.textContent = "Nichts eingelesen."; try { backupFile.value = ""; } catch { /* egal */ } return; }
      backupMsg.textContent = "Die Sicherung wird eingelesen …";
      state.importing = true;
      let res, pics;
      try {
        pics = await restoreImages(dump, assets, await store.getImageMap().catch(() => ({}))); // Bilder zuerst: die Lektionen zeigen danach auf die neuen Kennungen
        ctx.keepPending?.(); // vorgemerkte Löschungen gelten nicht für frisch eingelesene Lektionen
        let replaced = 0, total = 0;
        store.pauseWatch(); // ein Abgleich am Schluss statt nach jeder geschriebenen Lektion (Prüfung 5, L1)
        try { res = await store.importAll(pics.dump, { onLesson: (n, of) => { replaced = n; total = of; } }); } catch (e) {
          // Nichts Verwaistes zurücklassen – aber Bilder behalten, auf die schon geschriebene Lektionen zeigen.
          const used = new Set((await store.listLessons().catch(() => pics.dump.lessons)).flatMap(imageAssetIds));
          await deleteImages(assets, pics.uploaded.filter((id) => !used.has(id)));
          throw replaced ? { code: e?.code, message: e?.message, replaced, total } : e; // mittendrin abgebrochen: die Meldung nennt den Stand (F4)
        } finally { store.resumeWatch(); }
        // Bilder von Lektionen, die das Einlesen übersprungen hat (Kennung, keine Schritte): auf sie zeigt nichts, also wieder löschen (Prüfung 8, c-3)
        if (pics.uploaded.length) { const used = await store.listLessons().then((ls) => new Set(ls.flatMap(imageAssetIds)), () => null); if (used) await deleteImages(assets, pics.uploaded.filter((id) => !used.has(id))); }
        if (pics.moved) await store.saveImageMap(pics.moved).catch(() => {}); // beim nächsten Einlesen derselben Datei nichts doppelt hochladen
        state.extras = await store.listExtras({ fresh: true }); state.queue = await store.listQueue(); state.tips = await store.getTips();
        state.lessons = await store.listLessons();
        for (const l of state.lessons) { state.signatures.set(l.id, signature(l)); state.edits?.set(l.id, String(l.editedAt ?? "")); }
        stopCurrent(); state.current = null; // eine offene Lektion könnte jetzt eine andere Fassung haben: neu öffnen statt die alte weiterzeigen
      } finally { state.importing = false; }
      // Eingelesene Einstellungen gelten sofort, sonst schriebe das nächste Speichern die alten zurück.
      state.settings = await store.getSettings();
      // Die eingelesene Datei ist die Sicherung – aber nur, wenn jede Lektion der App in ihr stand; sonst erinnert die App weiter an die Sicherung (Prüfung 8, a-6)
      const inFile = new Set(pics.dump.lessons.map((l) => l?.id));
      if (state.lessons.every((l) => inFile.has(l.id))) keepSetting({ lastBackup: now().toISOString() });
      applyTheme(state.settings.theme); applyCalm(calmOn()); applyPurpose(); applyUiLanguage(state.settings.uiLanguage);
      voice.setMode(state.settings.voice); choice.apply(state.settings);
      const done = [`${res.lessons} ${res.lessons === 1 ? "Lektion" : "Lektionen"} eingelesen${res.skipped ? `, ${res.skipped} übersprungen` : ""}. Einträge mit derselben Kennung wurden ersetzt.`,
        pics.restored ? `${pics.restored === 1 ? "1 Bild" : `${pics.restored} Bilder`} wiederhergestellt.` : "", pics.failed ? `${pics.failed === 1 ? "1 Bild liess" : `${pics.failed} Bilder liessen`} sich nicht wiederherstellen.` : "",
        res.queue ? `${res.queue === 1 ? "1 Auftrag aus der Sicherung wartet" : `${res.queue} Aufträge aus der Sicherung warten`} in der Warteschlange auf deine Freigabe («Nochmals versuchen»).` : "",
        res.held && ctx.crossCheck?.isOn() ? heldText(res.held) : "",
        res.queueDropped ? `${res.queueDropped === 1 ? "1 weiterer Auftrag wurde" : `${res.queueDropped} weitere Aufträge wurden`} nicht eingelesen (höchstens 50).` : ""];
      // Inzwischen in einer anderen Ansicht: die Einstellungen nicht darüberzeichnen, sondern jene Ansicht mit dem neuen Stand zeigen – die Meldung kommt als Hinweis oben.
      if ((win.location.hash || "#karte") !== "#profil") { reroute(); band("import-band", done.filter(Boolean)); return; }
      await again();
      const m = doc.getElementById("backup-msg");
      if (m) sentences(m, done);
      doc.getElementById("backup-file")?.focus?.(); // die Ansicht ist neu gezeichnet: Fokus wieder beim Feld der Sicherung (Prüfung 15)
      return;
    } catch (e) {
      const why = e?.code === "bad_backup" ? e.message : messageOf(e);
      // Mittendrin abgebrochen (Prüfung 5, F4): sagen, wie weit es kam und was zu tun ist – ein Teil der Lektionen ist schon ersetzt, Fortschritt und Notizen dazu fehlen noch.
      if (e?.replaced > 0) sentences(backupMsg, [why, `${e.replaced} von ${e.total} Lektionen ${e.replaced === 1 ? "ist" : "sind"} schon ersetzt, der Rest fehlt noch.`, "Lies die Datei nochmals ein, damit alles vollständig ist."]);
      else backupMsg.textContent = why;
    }
    try { backupFile.value = ""; } catch { /* egal */ }
  });
  const backupSave = h("button", { type: "button", "data-act": "backup-save", text: "Sicherung herunterladen", onclick: async () => {
    if (!downloads) { backupMsg.textContent = "Herunterladen ist in diesem Fenster nicht möglich. Öffne die App in einem normalen Browserfenster."; return; }
    try {
      backupMsg.textContent = "Die Sicherung wird zusammengestellt …";
      const r = await saveBackup({ store, downloads, fetchBlob, today });
      keepSetting({ lastBackup: now().toISOString() });
      sentences(backupMsg, backupSentences(r));
    } catch (e) { backupMsg.textContent = "Die Sicherung wurde nicht gespeichert. Versuch es nochmals."; }
  } });
  if (store.ready) {
    extra.appendChild(h("h3", { text: "Sicherung" }));
    extra.appendChild(h("p", { class: "meta", text: "Eine Datei mit allem: Lektionen und eigene Bilder, Notizen und eigene Karten, Wandtafel, Fortschritt, offene Warteschlange, Tipps und Einstellungen." }));
    extra.appendChild(h("div", { class: "controls" }, backupSave, h("label", { class: "filebtn" }, "Sicherung einlesen", backupFile)));
    extra.appendChild(backupMsg);
  }
  extra.appendChild(h("h3", { text: "App aktualisieren" }));
  extra.appendChild(h("p", { class: "meta", text: "Lädt die neueste Version der App und alle Lektionen neu. Deine Daten bleiben erhalten." }));
  extra.appendChild(h("p", {}, updateBtn));
  const local = (() => { try { return win.localStorage; } catch { return null; } })(); // Stufenvergleich (Idee 8): nur Zählung, auf diesem Gerät
  // Zwölfte Prüfung (A-4): nur bereinigte Lektionen mit Schritten als Liste gehen in den Vergleich (roh liess eine kaputte ihn stumm stehen)
  const compareLessons = () => ctx.allLessons().map((l) => [l, compareLesson(l)]).filter(([, c]) => c)
    .map(([l, c]) => ({ ...c, language: ctx.languageOf?.(l) ?? "de" }));
  // Verbrauch dieser App (Spec 2026-12-04, Festlegung 3)
  if (ctx.usage) extra.appendChild(usageBox({ h, usage: ctx.usage, sample, lessons: compareLessons, storage: local }));
  const FEATURES = [voice.available().includes("claude"), hasSystem, dictation.available, !!sample, store.ready, fullscreen.enabled(), !!assets, canSendImages];
  const statusBox = h("details", { id: "status-more", class: "set-more" }, h("summary", { text: `Dieses Fenster: ${FEATURES.filter(Boolean).length} von ${FEATURES.length} Funktionen verfügbar` }));
  extra.appendChild(statusBox);
  statusBox.appendChild(h("ul", { id: "status", class: "queue" },
    h("li", { text: `Natürliche Stimme: ${yes(voice.available().includes("claude"))}` }),
    h("li", { text: `Eingebaute Stimme: ${yes(hasSystem)}` }),
    h("li", { text: `Mikrofon: ${yes(dictation.available)}` }),
    h("li", { text: `Lektionen erzeugen: ${yes(!!sample)}` }),
    h("li", { text: `Speichern: ${yes(store.ready)}` }),
    h("li", { text: `Browser-Vollbild: ${yes(fullscreen.enabled())}` }),
    h("li", { text: `Bilder speichern: ${yes(!!assets)}` }),
    h("li", { text: `Bilder an die KI senden: ${yes(canSendImages)}` })));
  // Warum hat die natürliche Stimme nicht gesprochen? Die letzten Abbrüche dieser Sitzung, neueste zuerst.
  const voiceLog = voiceLogParts(voice.log()); // jedes Stück für sich: so lässt es sich übersetzen
  const logs = h("details", { id: "logs-more", class: "set-more" }, h("summary", { text: "Protokolle zur Fehlersuche" })); extra.appendChild(logs);
  logs.appendChild(h("details", { id: "voice-log" }, h("summary", { text: voiceLog.length === 1 ? "Stimme: 1 Eintrag in dieser Sitzung" : `Stimme: ${voiceLog.length} Einträge in dieser Sitzung` }),
    voiceLog.length ? h("ul", { class: "queue" }, ...voiceLog.map((parts) => h("li", {}, ...parts.flatMap((t, i) => [...(i ? [" · "] : []), h("span", { text: t })])))) : h("p", { class: "meta", text: "Die natürliche Stimme wurde in dieser Sitzung nicht unterbrochen." })));
  // Fehlersuche: Ist die Ansicht gesprungen, ohne dass du gescrollt hast? (Steht hier nichts, obwohl sie gesprungen ist, bewegt das Fenster ausserhalb der App.)
  const jumpLines = jumpLogLines(jumps.list());
  logs.appendChild(h("details", { id: "jump-log" }, h("summary", { text: jumpLines.length === 1 ? "Ansicht und Vollbild: 1 Eintrag in dieser Sitzung" : `Ansicht und Vollbild: ${jumpLines.length} Einträge in dieser Sitzung` }),
    jumpLines.length ? h("ul", { class: "queue" }, ...jumpLines.map((t) => h("li", { translate: "no", text: t }))) : h("p", { class: "meta", text: "Die App hat keinen Sprung der Ansicht bemerkt." })));
  if (!voice.available().includes("claude")) doc.getElementById("set-voice-group")?.appendChild(h("p", { class: "meta", text: "Die natürliche Stimme gibt es in diesem Fenster nicht. Hier spricht die eingebaute Stimme." }));
  if (hasSystem) doc.getElementById("set-voice-group")?.appendChild(h("p", { class: "meta", text: "Natürlichere Stimmen lädst du in den macOS-Systemeinstellungen unter Bedienungshilfen, Gesprochene Inhalte, Systemstimme, Stimmen verwalten. Danach erscheinen sie in der Auswahl." }));
  try {
    if (desktop && !desktop.fs && (await desktop.install.state()) === "available") {
      extra.appendChild(h("button", { type: "button", text: "Als Mac-App installieren", onclick: () => { desktop.install.request().catch(() => {}); } }));
    }
  } catch { /* kein Installationsknopf */ }
}

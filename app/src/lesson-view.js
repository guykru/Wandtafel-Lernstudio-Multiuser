// Ansicht «Lektion». Bekommt von der App alles, was sie braucht, als ein Paket (ctx).
import { recapOf, recapCard } from "./recap.js"; import { overviewPart } from "./overview-part.js"; import { lowerPart } from "./lesson-lower.js";
import { endCard } from "./lesson-end.js"; import { sectionResearch } from "./section-research.js"; import { renderWatch } from "./demo.js";
import { headPills, tocToggle, linkPanel } from "./lesson-head.js"; import { practiceTiles } from "./practice-tiles.js";
import { crossLive, researchedText, badgeClass } from "./cross-live.js"; import { stepsMoved4 } from "./ideen4-view.js";
import { validateLesson, normalizeTitle, hasImages, MAX_STEPS, sceneOf, moveSupports, branchLevel } from "./schema.js";
import { createGrowth, watchIdle, refreshWhenIdle } from "./lesson-grow.js";
import { createPlayer } from "./player.js";
import { generateQuick, generateImageStep, progressNote } from "./generate.js";
import { regenPart, takeFlash } from "./lesson-regen.js"; import { translatePart } from "./lesson-translate.js"; import { keepLang } from "./content-lang.js"; import { renderCommands } from "./lesson-commands.js"; import { sourcesPart } from "./lesson-links.js";
import { deleteImages, imageUrl } from "./images.js";
import { spotEditing } from "./spot-edit.js"; import { flowStations } from "./flow-scrub.js"; import { inkPart } from "./ink-part.js"; import { tidyMenu } from "./menu-tidy.js";
import { askPart } from "./ask-view.js"; import { ownEdit } from "./sync.js";
import { researchButton } from "./research-progress.js"; import { confirmText, confirmLaterText, shownConfirmed } from "./renew-policy.js"; import { outdatedPart } from "./verify-view.js"; import { moveOutdated, moveSteps } from "./verify.js";
import { sharePart } from "./share-view.js"; import { claimsFor } from "./claims-view.js"; import { warnedLesson } from "./refuted.js"; // W7
import { issuesPart, practicePart, sheetPart, backlinksPart, selftestPart, checkPart, voiceHintText } from "./lesson-parts.js";
import { renderScene, revealAll, elIdOf } from "./scene.js"; import { settle } from "./anim.js";
import { notesPart } from "./notes-view.js";
import { createTabs, hideFocused, answerTab } from "./tabs.js"; import { priorPart } from "./ideen4-view.js";
import { onSwipe } from "./swipe.js";
import { aidsPart } from "./aids-view.js"; import { narrationHint } from "./narration-hint.js"; import { stepLabel, originalIndex, previewBranch, draftBar, branchAt, VERIFY_BUSY } from "./branch-view.js"; import { whatIfNote, applyWhatIf } from "./what-if.js"; import { canBuildOn, MAX_ANSWER_STEPS } from "./board-answer.js"; import { comparePart } from "./compare.js"; import { otherPart, momentButton } from "./explain-other.js"; import { commandsPart } from "./voice-commands.js";
import { predictPart, roleLegend } from "./lernideen-view.js"; // Lernideen Paket 2
import { stepStrip, placeForWidth } from "./player-bar.js"; import { zoomPart } from "./zoom-in.js"; import { playPart } from "./playground.js"; import { wherePart } from "./poster-view.js"; import { shortHead } from "./short-head.js"; // Ideen-Paket 4

let offMenu = null, onResize = null, branchRun = null, liveView = null; // branchRun: Unterlektion, eine je Fenster, überlebt einen Neuaufbau (Prüfung 5.12. Nachmittag, Mittel 8)

export function showLesson(ctx) {
  const { autoOn, markJump, setVoiceNotice, INCOMPLETE, RATES, VOICE_LABEL, SVG_NS, messageOf, assets, canSendImages, clearMode, deleteLesson, changeLater, contentLanguage, doc, h, keepLesson, keepSetting, languageOf, lessonLength, now, onLesson, openLesson, pendingFor, profile, lessonProfile, sample, setFocusBtn, setFocusMode, signature, speechRate, state, store, storeImages, today, translator, tutorOn, view, voice, wait, win, extrasOf, startQueue } = ctx;
  const again = ctx.again ?? (() => showLesson(ctx)); // über die App, damit sie ihren eigenen Zustand mitführt
  const cur = state.current;
  if (!cur) { setFocusMode(false); voice.stop(); /* z. B. Probehören aus den Einstellungen */ view.replaceChildren(h("div", { class: "empty" }, h("p", { text: "Öffne zuerst eine Lektion auf der Wandtafel." }), h("a", { href: "#karte", text: "Zur Wandtafel" }))); return; }
  const { lesson } = cur, quick = lesson.status !== "researched";
  const svg = doc.createElementNS(SVG_NS, "svg"); svg.setAttribute("class", "board"); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", translator.text("Tafelbild")); svg.setAttribute("translate", "no");
  const spoken = h("div", { class: "spoken", translate: "no" });
  const demo = h("div", { class: "demo" }); let demoFocus = null; demo.addEventListener("focusin", (ev) => { demoFocus = ev.target; }); // der Schrittwechsel ersetzt die Demo: lag der Fokus darin, geht er auf den Schritttitel (onStep)
  const count = h("span", { class: "count" });
  const confirmed = !!cur.confirmed, msg = h("p", { id: "lesson-msg", class: "msg", role: "status", text: (confirmed ? "" : cur.flash) || takeFlash(state, cur.id) }); // confirmed: eben als «unverändert» geprüft – die Meldung steht beim Knopf «Trotzdem neu schreiben», nicht unten // takeFlash: eine verworfene Neufassung, während die Lektion nicht offen war (lesson-regen.js)
  cur.flash = ""; cur.confirmed = false; cur.onIdle = cur.freshSwap ?? null; // ein wartender Neuaufbau der vorigen Ansicht ist mit diesem Aufbau erledigt
  const say = (t) => { msg.textContent = t; };
  // Steht der Grund schon dauerhaft oben, kommt er nicht noch einmal in die Meldezeile.
  setVoiceNotice((t) => { if (onLesson(cur) && msg.isConnected) { showVoiceHint(); if (voiceHint.hidden) say(t); } }); // Ausfall der natürlichen Stimme sichtbar machen

  const sourcesNow = () => sourcesPart(h, lesson.sources, { lesson, cloud: lesson.cloud, asOf: lesson.checkedAt || lesson.asOf, steps: (cur.draft?.original ?? lesson).steps, sourceType: lesson.sourceType, contested: lesson.contested, excluded: lesson.excluded, label: (i) => stepLabel(lesson, cur.draft && i >= cur.draft.at ? i + cur.draft.n : i) }); const sourcesBox = sourcesNow(); // "supports" zählt gespeicherte Schritte
  const own = lesson.sourceType === "document";
  const claims = claimsFor(h, cur, lesson, { stepLabel, originalIndex, now, state, store }), showSec = (i) => { sec.show(i); claims.show(i); };
  // Kopf als Abzeichen (lesson-head.js); der Umfang ist vorhersehbar vorab genannt, nur in der klaren Version
  const pills = headPills(ctx, lesson, { quick, own: own || lesson.sourceType === "website" }), plan = pills.plan, showPlan = pills.showPlan;
  // Bekannte aktuelle Probleme: ausdrücklich nennen und den Troubleshooting-Weg anbieten
  const issuesBox = issuesPart(ctx, lesson, quick, (...a) => branch(...a));
  // In der Praxis: Voraussetzungen, häufige Fehler, Anleitung auf Wunsch (wird in der Lektion gespeichert)
  const practiceBox = practicePart(ctx, cur, lesson, quick);
  const playBtn = h("button", { type: "button", "data-act": "play", class: "primary ico", "data-state": "play", title: "Wiedergabe (Leertaste)", text: "Wiedergabe" });
  const updatePlay = () => { const on = !!cur.player?.state().playing; playBtn.textContent = on ? "Pause" : "Wiedergabe"; playBtn.dataset.state = on ? "pause" : "play"; playBtn.title = on ? "Pause (Leertaste)" : "Wiedergabe (Leertaste)"; /* übersetzt der Beobachter (i18n.js) */ cur.head?.play(cur.player?.state()); };
  const web = lesson.sourceType === "website"; // nie «Recherchiert»: eigenes Abzeichen (Prüfung 10)
  const rb = researchButton(ctx, cur, lesson, { quick, say, said: () => msg.textContent }), research = rb.button, updateResearch = rb.update; if (confirmed || shownConfirmed(lesson)) rb.offerRewrite(confirmed || lesson.confirmedAt === today() ? confirmText(lesson) : confirmLaterText(lesson)); // auch am Tag der Prüfung (Prüfer, Befund 5) und später, solange der Kopf «unverändert» zeigt (Punkt 4)
  const old = outdatedPart(ctx, cur, lesson, { svg, spoken, stepBtns: () => stepBtns, at: () => cur.player?.position?.().index ?? 0, go: (i) => toStep(i), focusTitle: () => stepTitle.focus({ preventScroll: true }), say, toView: (i) => toDraft(i) }); // eigene Unterlage: veraltete Stellen zeigen (verify-view.js) // Knopf, Ladebalken und Fehlerzeile (research-progress.js)
  const sec = sectionResearch(ctx, cur, lesson, { say, said: () => msg.textContent, saveSteps: (steps, at) => saveEdited(steps, at), focusTitle: () => stepTitle.focus({ preventScroll: true }) }); // «Diesen Abschnitt gründlich recherchieren» bei einer Abzweigung (section-research.js)
  plan.hidden = !clearMode(); cur.updateResearch = () => { updateResearch(); sec.update(); };
  cur.crossFresh = crossLive({ h, view, lesson, sources: sourcesNow, show: () => claims.show(cur.player?.position?.().index ?? 0) }); // Gegenprüfung
  cur.notice = (t) => { if (onLesson(cur)) say(t); }; cur.offerRewrite = (t) => { if (onLesson(cur)) rb.offerRewrite(t); };
  cur.canRefresh = () => !cur.draft && !claims.busy() && !cur.aidBusy?.() && !cur.askBusy?.() && !ink.active() && /* laufende Frage, Lernhilfe, Zeichnen (Prüfung 8) */ !cur.player?.state().playing && !askInput.value.trim() && !(cur.answering && noteBox.firstChild) && !editBox.firstChild && !view.contains(doc.activeElement?.closest?.("input, textarea, select") ?? null);

  const voiceSel = h("select", { id: "voice-mode", "aria-label": "Stimme" });
  for (const m of voice.available()) voiceSel.appendChild(h("option", { value: m, text: VOICE_LABEL[m] }));
  voiceSel.value = voice.available().includes(voice.wanted()) ? voice.wanted() : voice.mode(); // die gewählte Stimme, auch wenn sie gerade aussetzt
  // Spricht nicht die gewählte Natürliche Stimme (Limit, Ausfall, Fenster ohne sie), steht der Grund dauerhaft oben in der Lektion (ohne Scrollen sichtbar).
  const voiceHint = h("p", { id: "voice-hint", class: "voice-hint", role: "status" });
  const showVoiceHint = () => { const t = voiceHintText(voice); if (voiceHint.textContent !== t) voiceHint.textContent = t; voiceHint.hidden = !t; };
  // Stumm (30.11.2026): ein Klick in der Bedienleiste schaltet die Stimme aus und wieder auf die vorherige.
  // Die letzte hörbare Stimme gilt über Lektionen hinweg (state.lastVoice), sonst die aus den Einstellungen, sonst die erste verfügbare.
  const usable = (m) => !!m && m !== "off" && voice.available().includes(m);
  let lastVoice = voiceSel.value !== "off" ? voiceSel.value : [state.lastVoice, state.settings.voice].find(usable) ?? voice.available().find((m) => m !== "off") ?? "off";
  const muteBtn = h("button", { type: "button", "data-act": "mute", text: "Stumm", title: "Stimme aus oder ein (Taste M)", onclick: () => {
    voiceSel.value = voiceSel.value === "off" ? lastVoice : "off";
    voiceSel.dispatchEvent(new win.Event("change", { bubbles: true }));
  } });
  muteBtn.hidden = !voice.available().some((m) => m !== "off");
  const showMute = () => { if (voiceSel.value !== "off") state.lastVoice = lastVoice = voiceSel.value; muteBtn.setAttribute("aria-pressed", String(voiceSel.value === "off")); };
  showMute();
  voiceSel.addEventListener("change", () => {
    voice.setMode(voiceSel.value); showVoiceHint(); showMute();
    // Gilt sofort (1.12.2026): der laufende Satz beginnt mit der neuen Stimme bzw. ohne Ton neu, «am Stück» läuft dabei weiter
    const live = player.state().playing && player.isSpeaking();
    // Stumm gilt für alles, was gerade spricht: auch eine vorgelesene Antwort, ein pausierter Satz oder «nochmals sprechen» (ruhiger Modus) – dort nur verstummen.
    if (voiceSel.value === "off" && (!live || player.replaying())) { voice.stop(); return; }
    if (!live || editing() || player.replaying()) return;
    player.resay(Math.max(0, player.position().line));
    if (voiceSel.value === "off" && !autoOn() && !player.isThrough()) say("Ohne Ton hält die Wiedergabe am Ende des Schritts. «Weiter» oder → blättert.");
  });
  showVoiceHint();

  const busy = state.busy ?? (state.busy = new Map()), busyOf = () => busy.get(cur.id)?.kind ?? null, release = (m) => { if (busy.get(cur.id) === m) busy.delete(cur.id); }; // laufende Arbeiten je Lektion als Marker ({ kind }), über erneutes Öffnen hinweg; gelöscht wird nur der eigene
  // Die Fassung, die diese Ansicht zeigt: beim ersten Aufbau festgehalten und für Neuaufbau und Entwurf ({...cur}) behalten (Nachprüfung 12:
  // wartet eine fremde Änderung, stünde sonst schon ihre Kennung hier, und «Anhängen» überschriebe sie).
  cur.shownSig ??= state.signatures.get(cur.id) ?? null; const shownSig = cur.shownSig;
  // Gespeicherter Stand = gezeigte Fassung? (Prüfung 15) Die Kennungen in state.signatures stammen vom gespeicherten Dokument, wie es ist;
  // ein Dokument des Recherche-Tasks ist nicht in der Form von validateLesson. Darum beide Formen vergleichen (Prüfung 16: sonst scheiterte jedes «Anhängen»).
  const sameStored = (f) => { if (shownSig === null) return true; const mine = [shownSig, signature(lesson)]; return mine.includes(signature(f)) || mine.includes(signature(validateLesson(f).lesson)); };
  const stale = () => { const at = state.signatures.get(cur.id) ?? null; return shownSig !== null && at !== shownSig && at !== signature(lesson); }; // zweiter Vergleich: eine hier gewachsene Lektion
  const seenSet = cur.seen ?? (cur.seen = new Set());
  const lang = languageOf(lesson) === "en" ? "en" : "de"; // Sprache des Inhalts: so liest ein Vorleseprogramm ihn mit der richtigen Stimme
  const stepList = h("ol", { id: "steps", class: "steps toc", "aria-label": translator.text("Schritte"), translate: "no", lang });
  const seenHint = h("span", { id: "seen-hint", text: "gesehen" }); seenHint.hidden = true; // Beschreibung für gesehene Schritte (nicht nur Farbe)
  const stepBtn = (st, i) => h("button", { type: "button", title: st.title, onclick: () => { if (editing()) return; player.go(i); updatePlay(); } }, h("b", { text: stepLabel(lesson, i) }), h("span", { class: "step-name", text: st.title }), st.myth ? h("span", { class: "myth-tag", text: translator.text("Denkfehler") }) : null, ((lv) => (lv ? h("span", { class: `proof-tag${lv === "ok" ? "" : " unsure"}`, title: translator.text(lv === "ok" ? "Eigener Abschnitt, belegt" : "Eigener Abschnitt, noch nicht alles belegt"), text: translator.text(lv === "ok" ? "belegt" : "unsicher") }) : null))(branchLevel(lesson, i))); // «belegt» erst mit zwei unabhängigen Quellen (Prüfung 12.12.2026) // eigener Abschnitt nach «Ganze Lektion gründlich recherchieren» // Idee 6: der Schritt zeigt einen Denkfehler
  const stepBtns = lesson.steps.map((st, i) => { const b = stepBtn(st, i); stepList.appendChild(h("li", {}, b)); return b; });
  // Entsteht die Lektion noch (Sofort starten), stehen die geplanten Schritte gesperrt da und werden einzeln freigegeben (lesson-grow.js).
  const growth = createGrowth({ tr: (t) => translator.text(t), h, lesson, stepList, stepBtns, stepBtn, planned: ctx.planOf?.(cur.id) ?? null });
  const total = growth.total;
  const lab = (i) => (i < lesson.steps.length ? stepLabel(lesson, i) : String(i + 1 - lesson.steps.filter((st) => st.branch).length)), mainTotal = () => total() - lesson.steps.filter((st) => st.branch).length; // Abzweigungen heissen «1a»
  if (growth.building() && !msg.textContent) say(lesson.steps.length === 1 ? "Schritt 1 ist da. Die weiteren Schritte werden noch geschrieben." : "Die weiteren Schritte werden noch geschrieben.");
  const strip = stepStrip(h, { lang, total: () => total(), steps: () => lesson.steps, label: (k) => lab(k), seen: seenSet, at: () => player.state().index, go: (k) => toStep(k) }); // Player-Leiste (player-bar.js)
  const showCount = (i) => { where.step(i, mainTotal());
    count.textContent = `Schritt ${lab(i)} / ${mainTotal()} · ${[...seenSet].filter((k) => !lesson.steps[k]?.branch).length} gesehen`; strip.draw(i); // Abzweigungen zählen nicht (Prüfung 8, d-6)
    stepBtns.forEach((b, k) => { if (k === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); b.classList.toggle("seen", seenSet.has(k)); if (seenSet.has(k)) b.setAttribute("aria-describedby", "seen-hint"); else b.removeAttribute("aria-describedby"); });
  };
  // Vorhersehbar: immer sichtbar, was als Nächstes kommt
  // Variante A (7.12.2026): Knopf neben den Reitern, Klick geht zum nächsten Schritt; ohne nächsten Schritt gesperrt (aria-disabled: bleibt fokussierbar)
  const nextUp = h("button", { type: "button", id: "next-up", class: "meta next-up", "aria-disabled": "false", onclick: () => { if (nextUp.getAttribute("aria-disabled") !== "true") cur.keys?.next(); } });
  nextUp.hidden = !clearMode();
  const showNextUp = (i) => {
    nextUp.setAttribute("aria-disabled", String(i >= lesson.steps.length - 1));
    nextUp.textContent = i < lesson.steps.length - 1 ? `Als Nächstes: Schritt ${lab(i + 1)}${ctx.aid?.("predictOn") ? "" : ` – ${lesson.steps[i + 1].title}`}` /* mit Vorhersage verriete der Titel die Antwort */ : growth.pendingAfter(i) !== null ? `Als Nächstes: Schritt ${lab(i + 1)} – ${growth.pendingAfter(i)} (wird noch geschrieben)` : "Das ist der letzte Schritt. Danach endet die Lektion.";
  };
  const { overviewBox, overviewBtn } = overviewPart(ctx, lesson); // Gesamtbild (overview-part.js)
  // Befehle des Schritts als eigene Liste
  const commandsBox = h("section", { id: "commands", class: "commands", "aria-label": "Befehle in diesem Schritt" });
  commandsBox.hidden = true;
  // Lag der Fokus im ersetzten Bereich, geht er auf den Schritttitel statt auf die Seite (lesson-commands.js: Prüfhinweis und Warnungen).
  const showCommands = (i) => { const had = commandsBox.contains(doc.activeElement); commandsBox.hidden = !renderCommands(commandsBox, lesson.steps[i].commands ?? [], { h, win, lesson }); if (had) focusTitle(); };
  const focusTitle = () => { const a = doc.activeElement; if (!a || a === doc.body || !a.isConnected) stepTitle.focus({ preventScroll: true }); };
  // Mehr zu einem Thema: Kasten auf der Tafel oder Begriff im Text
  const moreBox = h("div", { id: "more-box" }); let moreFrom = null;
  const explainQuestion = (t) => (lang === "en" ? `What is “${t}” and what role does it play here?` : translator.text(`Was ist «${t}» und welche Rolle spielt es hier?`)); // «Kurz erklären»: englisch bei englischer Lektion oder Oberfläche (wird auch als Notiz gespeichert)
  const offerMore = (topic, elId = null) => {
    const t = String(topic ?? "").trim();
    if (!t || editing()) return;
    applyWhatIf(svg, null); // eine offene «Was wäre, wenn»-Färbung gehört zum vorigen Kasten
    if (!player.replaying()) player.pause(); updatePlay(); // ruhiger Modus: der Klick spricht eben den Satz nochmals (narrate-board.js)
    const from = moreBox.contains(doc.activeElement) || doc.activeElement === doc.body ? moreFrom : doc.activeElement; moreFrom = from; // «Schliessen» gibt den Fokus dorthin zurück
    const back = () => { if (!moreBox.contains(doc.activeElement) && doc.activeElement !== doc.body && doc.activeElement) return; (from?.isConnected ? from : playBtn)?.focus?.({ preventScroll: true }); }; // die Box leert sich: Fokus zurück, woher er kam (Prüfung 14)
    moreBox.replaceChildren(h("div", { class: "note" }, h("p", { class: "hand", text: `Mehr zu «${t}»` }),
      h("div", { class: "controls" },
        h("button", { type: "button", class: "primary", "data-act": "explain", text: "Kurz erklären", onclick: () => sendQuestion(explainQuestion(t), () => { moreBox.replaceChildren(); back(); }) }), /* leeren erst, wenn die Frage gestellt wird */
        h("button", { type: "button", "data-act": "deepen-term", text: "Als Lektion vertiefen", onclick: () => { moreBox.replaceChildren(); back(); branch(t); } }),
        elId && sample ? h("button", { type: "button", "data-act": "what-if", text: `Was wäre, wenn «${t}» ausfällt?`, onclick: () => { const i = player.state().index; moreBox.replaceChildren(whatIfNote(ctx, { cur, lesson, stepIndex: i, elements: sceneOf(lesson, i).elements, id: elId, label: t, svg, close: () => moreBox.replaceChildren() })); moreBox.querySelector("button")?.focus(); } }) : null, elId && zoom ? zoom.button(t, () => { moreBox.replaceChildren(); back(); }) : null,
        h("button", { type: "button", "data-act": "later", text: "Für später merken", onclick: async () => {
          moreBox.replaceChildren(); back();
          try { await changeLater((list) => (list.includes(t) ? list : [...list, t])); say(`«${t}» steht auf der Merkliste. Du findest sie auf der Wandtafel.`); } catch (e) { say(messageOf(e)); }
        } }),
        h("button", { type: "button", text: "Schliessen", onclick: () => { moreBox.replaceChildren(); back(); } }))));
    moreBox.querySelector("button")?.focus(); // holt die Wahl ins Bild und zur Tastatur
  };
  const topicOf = (id) => {
    const e = sceneOf(lesson, player.state().index).elements.find((x) => x.id === id);
    return e && (e.type === "box" || e.type === "icon") ? String(e.label ?? "").trim() : "";
  };
  svg.addEventListener("click", (ev) => {
    const id = elIdOf(ev.target);
    if (id && topicOf(id)) offerMore(topicOf(id), id);
  });
  svg.addEventListener("keydown", (ev) => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const id = elIdOf(ev.target);
    if (!id || !topicOf(id)) return;
    ev.preventDefault(); ev.stopPropagation(); offerMore(topicOf(id), id);
  });
  // Beschriftete Kästen und Symbole sind auch mit der Tastatur wählbar.
  const markTopics = () => {
    for (const g of svg.querySelectorAll("[data-el]")) {
      const t = topicOf(g.getAttribute("data-el"));
      if (!t) continue;
      g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", translator.text(`Mehr zu ${t}`));
    }
  };
  // Spul-Balken: von Satz zu Satz innerhalb des Schritts
  let shownStep = -1; // Spulen im selben Schritt lässt Reiter und «Mehr zu …» stehen
  const seek = h("input", { id: "seek", type: "range", min: "0", max: "0", step: "1", value: "0", "aria-label": "Im Schritt spulen" });
  const seekLabel = h("span", { id: "seek-label", class: "meta" });
  // Hat der Schritt einen Ablauf, läuft der Regler nach den Sätzen durch dessen Stationen weiter (statt eines eigenen Zeitreglers, Rückmeldung Guy 7.12.2026).
  let lines = 1;
  const showLine = (i, k, n) => {
    markJump(`Satz ${Math.max(0, k) + 1} von Schritt ${lab(i)} beginnt`); // für das Protokoll «Ansicht: Sprünge»
    lines = Math.max(1, n); const all = lines + stations.count(i);
    seek.max = String(all - 1); seek.value = String(Math.max(0, k)); seek.setAttribute("aria-disabled", String(all < 2)); // nicht «disabled»: ein gesperrtes Feld verlöre den Fokus; mit max 0 hat es ohnehin nur eine Stellung
    sayLine(Math.max(0, k) + 1, n);
  };
  const sayLine = (k, n) => { seekLabel.textContent = `Satz ${k} / ${n}`; seek.setAttribute("aria-valuetext", `Satz ${k} von ${n}`); };
  const sayStation = (r) => { seekLabel.textContent = `Ablauf ${r.n} / ${r.total}`; seek.setAttribute("aria-valuetext", `Station ${r.n} von ${r.total}: ${r.text}`); }; // übersetzt der Beobachter (i18n.js)
  const seekTo = (k = Number(seek.value)) => { if (editing() || !seek.isConnected) return; if (k >= lines) { const r = stations.go(k - lines + 1); if (r) { sayStation(r); updatePlay(); } return; } player.seek(k); updatePlay(); };
  // Mit den Pfeiltasten löst jeder Tastendruck «change» aus: erst nach kurzer Ruhe springen, sonst startet jede Taste eine neue Lesung.
  let byKey = false, seekTimer = null;
  seek.addEventListener("keydown", () => { byKey = true; }); seek.addEventListener("pointerdown", () => { byKey = false; });
  seek.addEventListener("change", () => { win.clearTimeout(seekTimer); const k = Number(seek.value), at = shownStep; if (byKey) seekTimer = win.setTimeout(() => { if (at === shownStep) seekTo(k); }, 350); else seekTo(k); }); // Ziel und Schritt gelten vom Tastendruck, nicht vom Ablauf der Wartezeit
  seek.addEventListener("input", () => { const v = Number(seek.value), all = Number(seek.max) + 1; if (v >= lines) { seekLabel.textContent = `Ablauf ${v - lines + 1} / ${all - lines}`; return; } sayLine(v + 1, lines); });
  // Den laufenden Schritt nochmals von vorn
  const replayBtn = h("button", { type: "button", "data-act": "replay", title: "Schritt wiederholen (Taste R)", text: "Schritt wiederholen", onclick: () => { if (editing()) return; player.go(player.position().index, 0); updatePlay(); } });
  // Spickzettel: das Wichtigste auf einer Seite, zum Drucken oder als Datei
  const { sheetBox, sheetBtn } = sheetPart(ctx, lesson, cur.id);
  const { shareBox, shareBtn } = sharePart(ctx, cur.draft?.original ?? lesson, cur.id); // offener Entwurf: die gespeicherte Fassung (Prüfung) // Lektion als Datei teilen (Mockup 9.12.2026)
  const rateSel = h("select", { id: "rate", "aria-label": "Sprechtempo" }, ...RATES.map(([v, t]) => h("option", { value: v, text: t })));
  rateSel.value = String(speechRate());
  rateSel.addEventListener("change", () => {
    keepSetting({ rate: Number(rateSel.value) });
    // Gilt sofort. Die natürliche Stimme ändert das Tempo ohne Neustart (schont ihr Kontingent); sonst beginnt der laufende Satz noch einmal.
    if (!voice.setRate(Number(rateSel.value)) && player.state().playing && player.isSpeaking() && !player.replaying()) player.resay(Math.max(0, player.position().line)); // «Am Stück anhören» bleibt dabei an
  });
  const focusBtn = h("button", { type: "button", "data-act": "focus", class: "ico", "aria-pressed": "false", title: "Vollbild (Taste F)", text: "Vollbild",
    onclick: () => setFocusMode(!doc.documentElement.classList.contains("focus-mode")) });
  setFocusBtn(focusBtn);
  setFocusMode(doc.documentElement.classList.contains("focus-mode"));
  const firstUnseen = lesson.steps.findIndex((_, i) => !seenSet.has(i));
  // Rückblick beim Wiederöffnen (Idee 8): nur einmal je Öffnen und nicht bei einem gezielten Sprung. Er ersetzt das sofortige Abspielen
  // (Klick auf der Wandtafel): Abgespielt wird erst mit «Weiter» oder «nochmals».
  const recap = !cur.recapSeen && !Number.isInteger(cur.startAt) && state.settings.recap !== false ? recapOf({ lastVisit: cur.lastVisit, seen: seenSet, steps: lesson.steps, now: now() }) : null;
  if (recap) { cur.recapSeen = true; cur.play = false; } const priorBox = priorPart(ctx, cur, lesson, { recap, seen: seenSet.size, stepBtns, again });
  const startAt = recap ? recap.last : Number.isInteger(cur.startAt) ? Math.min(cur.startAt, lesson.steps.length - 1) : firstUnseen < 0 ? 0 : firstUnseen;
  cur.startAt = undefined;
  const imageEl = h("div", { class: "imagestep" }); imageEl.hidden = true; // translate="no" tragen nur die Inhalte aus der Lektion (imageview.js), die Texte der App werden übersetzt
  const editBox = h("div", { id: "edit-box" });
  const editBtn = h("button", { type: "button", "data-act": "edit-spots", text: "Markierungen bearbeiten" });
  editBtn.hidden = true;
  const flowBtn = h("button", { type: "button", "data-act": "flow", text: "Ablauf abspielen", onclick: () => { cur.recap?.dismiss(); cur.player?.replayFlow(); } }); // der Rückblick verdeckte sonst den Ablauf (Prüfung 6)
  flowBtn.hidden = true;
  const stations = flowStations(ctx, { svg, lesson, index: () => player.state().index, pause: () => { player.pause(); updatePlay(); } }), ink = inkPart(ctx, cur, lesson, { svg, index: () => player.state().index, pause: () => { player.pause(); updatePlay(); }, say }); // Zeitregler, Selbst zeichnen (Ideen-Paket 3)
  // Reiter unter der Tafel: Erklärung, Befehle, Ausprobieren, Fragen und Notizen, Selbsttest. Bei jedem Schritt gilt wieder «Erklärung».
  // Zu einem Schritt springen (aus Notizen und Lernhilfen)
  // Offener Entwurf: Notizen und Lernhilfen zählen nach der gespeicherten Lektion (Schritte der Antwort gehören zum Schritt davor).
  const saved = cur.draft?.original ?? lesson, toDraft = (i) => (cur.draft && i >= cur.draft.at ? i + cur.draft.n : i), toSaved = (i) => originalIndex(cur, i) ?? (cur.draft.base ?? Math.max(0, cur.draft.at - 1)); // eine Antwort gehört zum Schritt, bei dem gefragt wurde
  function toStep(i) { if (editing()) return; shownStep = -1; player.go(i); updatePlay(); svg.scrollIntoView?.({ block: "nearest" }); }
  // Lernhilfen (nur Modus «Lernen»): mit ihnen heisst der Reiter «Üben» und zeigt mehrere aufklappbare Bereiche.
  const aids = aidsPart(ctx, cur, saved, { goStep: (i) => toStep(toDraft(i)) });
  const tabs = createTabs(h, [["text", "Erklärung"], ["commands", "Befehle"], ["demo", "Ausprobieren"], ["ask", "Fragen und Notizen"], ["test", "Üben"]],
    { label: "Bereiche der Lektion", onPick: (id) => { if (id === "test" && selfBox && !aidCount) selfBox.open = true; if (id === "test") freshTiles(); } });
  // Stand der Übungen frisch lesen (anderes Fenster oder Gerät), dann die Kacheln nachführen
  const freshTiles = () => { if (store?.ready) Promise.resolve(store.getExtras(cur.id)).then((x) => { if (!onLesson(cur)) return; state.extras = { ...state.extras, [cur.id]: x }; cur.tilesRefresh?.(); }, () => {}); };
  const zoom = zoomPart(ctx, cur, lesson, { svg, say, index: () => player.state().index, pause: () => { player.pause(); updatePlay(); }, ok: () => !growth.building() && !editing(), show: (b, from) => previewBranch(ctx, from, b), topicOf }), play = playPart(ctx, cur, lesson, { say, opened: (late) => { showTabs(player.state().index); if (!(late && (cur.aidBusy?.() || doc.activeElement?.matches?.("input, textarea, select")))) tabs.pick("demo", { focus: true }); /* später fertig: beim Tippen oder Üben nur Punkt und Meldung (neunte Prüfung, D1) */ } }), where = wherePart(ctx, cur, lesson, { goStep: (i) => toStep(i) }); // Hineinzoomen, Spielwiese, «Wo bin ich?»
  let aidCount = 0;
  const showTabs = (i) => {
    const st = lesson.steps[i], hasCmd = (st.commands ?? []).length > 0, hasDemo = !!st.demo || play.has(); // die Spielwiese gilt für alle Schritte
    if ([["commands", hasCmd], ["demo", hasDemo]].some(([id, on]) => !on && doc.getElementById(`panel-${id}`)?.contains(doc.activeElement))) stepTitle.focus({ preventScroll: true }); // der Bereich mit dem Fokus fällt weg: Fokus auf den Schritttitel (Prüfung 5)
    tabs.enable("commands", hasCmd); tabs.dot("commands", hasCmd); tabs.enable("demo", hasDemo); tabs.dot("demo", hasDemo);
    tabs.enable("test", !!selfBox || aidCount > 0); tabs.dot("ask", extrasOf(cur.id).notes.length);
    // Zurück auf «Erklärung» – ausser im offenen Reiter wird gerade getippt oder geübt (die Wiedergabe soll einem nichts unter den Händen wegnehmen).
    const tab = tabs.current(), here = doc.getElementById(`panel-${tab}`);
    if (!((tab === "test" && cur.aidBusy?.()) || (tab === "ask" && askInput.value.trim()) || here?.contains(doc.activeElement) || tabs.bar.contains(doc.activeElement) /* wer gerade die Reiter bedient, behält seinen (neunte Prüfung, D7) */)) tabs.pick("text", { silent: true });
  };
  let end = null; // Abschlusskarte, entsteht weiter unten
  const predict = predictPart(ctx, cur, lesson, { focusTitle: () => stepTitle.focus({ preventScroll: true }), showText: () => tabs.pick("text", { silent: true }) }), legend = roleLegend(ctx, lesson); // Vorhersage vor dem Schritt, Legende der Bildsprache
  const player = createPlayer({ predict: predict.gate, stepwise: !!cur.stepwise, demoExtra: (el, st) => renderWatch(el, { watch: lesson.watch ?? [], quick: quick && !hasImages(lesson), query: lesson.sourceType === "document" || lesson.audience === "kids" ? "" : `${lesson.title} ${st.title}`.slice(0, 100) }) /* eigene Unterlage: Titel nicht an YouTube; Kinder: keine ungeprüfte Suche nach aussen (11. Prüfung, B-3) */, lesson: warnedLesson(lesson), svg, textEl: spoken, demoEl: demo, imageEl, imageUrl, voice, autoPlay: autoOn(), pauseAtDemo: () => state.settings.pauseAtDemo !== false, listenThrough: () => state.settings.listenThrough !== false && voice.wanted() !== "off" && (voice.mode() !== "off" || !!voice.blocked()), /* nur ein vorübergehendes Aussetzen zählt, nicht «in diesem Fenster gar keine Stimme» */ onHold: () => say("Die Wiedergabe wartet, solange du die Demo bedienst. Weiter mit «Wiedergabe»."), /* ohne Stimme (aus, stumm): eigenes Lesetempo; die gewählte Stimme zählt, auch wenn sie gerade aussetzt */ busy: () => demo.contains(doc.activeElement), /* wer die Demo bedient, wird nicht weggeblättert */ wait, rate: speechRate, onLine: showLine,
    terms: lesson.terms.map((t) => t.term), onTerm: (t) => offerMore(t), narration: () => state.settings.narration, decorate: (i) => old.mark(i), chalk: () => state.settings.chalkMotion, tr: (t) => translator.text(t),
    onStep: (i) => { predict.hide(); markJump(`Schritt ${lab(i)} beginnt`); showSec(i); old.step(i); if (i !== total() - 1) { end?.hide(); cur.endShown = false; } const same = i === shownStep; if (!same) cur.answering = false; shownStep = i; if (!same) { showTabs(i); const had = moreBox.contains(doc.activeElement); moreBox.replaceChildren(); if (had) stepTitle.focus({ preventScroll: true }); /* «Mehr zu …» war offen: der Fokus bleibt in der Lektion (Prüfung 6.12.2026) */ } stepTitle.textContent = lesson.steps[i].title; showVoiceHint(); showCount(i); showCommands(i); showNextUp(i); markTopics(); hideFocused(doc, editBtn, !lesson.steps[i].image || !store.ready || !assets, stepTitle); editBox.replaceChildren(); if (demoFocus && !demoFocus.isConnected) { demoFocus = null; focusTitle(); }
      ink.show(i); where.show(i); hideFocused(doc, flowBtn, !lesson.steps[i].flow || !!lesson.steps[i].image || doc.documentElement.classList.contains("calm") || doc.documentElement.classList.contains("no-anim-flow") || svg.getAttribute("data-narr") === "calm" || !!win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches, stepTitle); }, /* ruhige Darstellung, Datenfluss aus oder «Bewegung reduzieren» im System: kein Ablauf (wie scene.js) */
    onSeen: (i) => { const fresh = !seenSet.has(i); seenSet.add(i); showCount(i); if (i === total() - 1 && growth.pendingAfter(i) === null) { end?.show(); cur.endShown = true; } if (!autoOn() && i < total() - 1 && !player?.isThrough?.()) { showNextUp(i); nextUp.replaceChildren(h("span", { text: `Schritt ${lab(i)} fertig. Weiter mit → oder «Weiter».` }), " ", h("span", { text: nextUp.textContent })); } if (fresh) { const b = stepBtns[i]; b?.classList.add("fresh"); setTimeout(() => b?.classList.remove("fresh"), 700); } /* nur einmal: sonst springt das Häkchen nach dem Fokusmodus erneut */ { const o = originalIndex(cur, i); if (o !== null && cur.waitingEdit) (cur.heldSeen ??= new Set()).add(o); /* eine Änderung aus einem anderen Fenster wartet: die Nummern stimmen vielleicht nicht mehr, sync.js rechnet sie beim Erscheinen um */ else if (o !== null && !cur.newVersion) store.markSeen(cur.id, o).catch(() => {}); } /* ein Entwurf (Antwort an der Tafel) schreibt keinen Fortschritt */
      if (selfBox && !cur.selfHint && seenSet.size >= lesson.steps.length) { cur.selfHint = true; if (!msg.textContent && end?.box.hidden) say("Alle Schritte gesehen. Im Reiter «Üben» warten Fragen zur Lektion."); } }, /* mit Abschlusskarte: kein doppelter Hinweis */
    onState: () => { updatePlay(); setTimeout(tryIdle, 0); }, onFocusLost: () => focusTitle() });
  cur.player = player;
  // Wartet ein Neuaufbau (der Anhang ist da), läuft er, sobald er nichts wegnimmt (lesson-grow.js).
  const tryIdle = watchIdle({ view, doc, alive: () => state.current === cur && cur.player === player, quiet: () => !player.state().playing && player.stepDone() && !moreBox.firstChild && cur.canRefresh?.() !== false, pending: () => cur.onIdle }); if (cur.onIdle) setTimeout(tryIdle, 0); // zurück in der Lektion: eine wartende Fassung erscheint gleich, nicht erst beim nächsten Klick (Prüfung 6.12.2026)
  cur.tryIdle = tryIdle;
  const afterGrowth = () => { const at = Math.min(player.state().index, lesson.steps.length - 1); if (at < total() - 1) end?.hide(); /* gewachsen: noch nicht fertig */ if (at !== player.state().index) player.show(at); showCount(at); showNextUp(at); showPlan(); };
  // Die Lektion wächst: neue Schritte anhängen, ohne die Ansicht neu aufzubauen. War die Wiedergabe von selbst am Ende, läuft sie weiter.
  cur.grow = (steps, outline) => { if (editing()) return; growth.grow(steps, outline); afterGrowth(); player.more(); updatePlay(); };
  // Das Entstehen ist zu Ende: der Anhang kommt in die Lektion; «Neu erzeugen» und «Bild hinzufügen» sind wieder da.
  cur.settle = (full) => { growth.settle(full); afterGrowth(); lockBuilding(false); player.more(); if (/werden noch geschrieben/.test(msg.textContent)) say(""); };
  cur.keys = {
    next: () => { if (!editing()) { player.next(); updatePlay(); } },
    prev: () => { if (!editing()) { player.prev(); updatePlay(); } },
    toggle: () => { if (editing()) return; if (player.state().playing) player.pause(); else player.play(); updatePlay(); },
    replay: () => replayBtn.click(), focus: () => focusBtn.click(), mute: () => { if (!muteBtn.hidden) muteBtn.click(); }, mark: () => markBtn.click(), step: (i) => { const j = lesson.steps.findIndex((_, k) => lab(k) === String(i + 1)); if (j >= 0) toStep(j); }, // die Taste meint die Nummer im Inhalt: Abzweigungen («2a») zählen nicht mit (Prüfung 13)
  };
  onSwipe(spoken, { left: () => cur.keys.next(), right: () => cur.keys.prev() }); // Handy: über den Text wischen
  const stepTitle = h("h3", { class: "hand step-title", translate: "no", tabindex: "-1" }); // Ziel für den Fokus, wenn ein Schrittwechsel den fokussierten Knopf ersetzt
  const editing = () => { if (!editBox.firstChild) return false; say("Speichere die Markierungen oder brich ab."); return true; };
  playBtn.addEventListener("click", () => { if (editing()) return; if (player.state().playing) player.pause(); else player.play(); updatePlay(); });

  // Fragen (eigene Datei): Eingabe, Antwort mit Skizze, Lernbegleiter, Mikrofon
  const compare = comparePart(ctx, cur, lesson); // Zwei Dinge nebeneinander
  const notes = notesPart(ctx, cur, saved, { onChange: (n) => tabs.dot("ask", n), goStep: (i) => toStep(toDraft(i)) });
  const selfBox = selftestPart(ctx, cur, lesson);
  end = endCard(ctx, { lesson, cards: () => ctx.cardsOf(lesson, cur.id), onTest: () => { tabs.pick("test", { focus: true }); if (selfBox) selfBox.open = true; }, onNext: (report) => { const t = lesson.next?.[0]?.topic; return t ? branch(t, report) : false; } });
  const { askInput, noteBox, askRow, tutorRow, sendQuestion } = askPart(ctx, cur, lesson, { say, notes, onAnswer: () => answerTab(tabs, doc, { busy: () => !!cur.aidBusy?.(), say }) /* nicht umschalten, wenn anderswo getippt oder geübt wird (Prüfung 5) */, branch: (q) => branch(q), canBranch: () => !growth.building() && !editing() && !cur.draft && lesson.steps.length + 1 <= MAX_STEPS && canBuildOn(lesson, branchAt(lesson, player.state().index).base), roomFor: () => Math.min(MAX_ANSWER_STEPS, MAX_STEPS - lesson.steps.length), showBranch: (b) => previewBranch(ctx, cur, b), pause: () => { player.pause(); updatePlay(); }, stepIndex: () => player.state().index, noteStep: () => toSaved(player.state().index) });
  if (cur.askNow) { const q = cur.askNow; cur.askNow = ""; askInput.value = q; setTimeout(() => { if (ctx.onLesson(cur)) sendQuestion(q); }, 0); } /* andere Lesart der Frage gewählt (ask-context.js): gleich stellen; sie steht im Feld, bis die Antwort da ist (scheitert die Frage, geht sie nicht verloren) */ if (cur.askText) { askInput.value = cur.askText; if (ctx.dictation?.listening && !cur.listening) ctx.dictation.fresh?.(cur.askText); } // vor dem Entwurf getippt oder diktiert (branch-view.js): das Diktat hängt daran an
  const other = otherPart(ctx, cur, lesson, { say, index: () => player.state().index, pause: () => { player.pause(); updatePlay(); }, ok: () => !growth.building() && !editing(), show: (b) => previewBranch(ctx, cur, b) }), markBtn = momentButton(ctx, cur, lesson, { say, at: () => player.position() }); // Ideen-Paket 2
  const rateBy = (d) => { const j = rateSel.selectedIndex + d; if (j < 0 || j >= rateSel.options.length) return ""; rateSel.selectedIndex = j; rateSel.dispatchEvent(new win.Event("change", { bubbles: true })); return rateSel.options[j].textContent; };
  const cmds = commandsPart(ctx, cur, { say, speaking: () => voice.mode() !== "off" && ((player.state().playing && !!player.isSpeaking?.()) || !!cur.hushAnswer), /* nur eine hörbare Stimme kann sich selbst als Befehl hören (auch die vorgelesene Antwort) */ acts: { ...cur.keys, stop: () => { cur.hushAnswer?.(); if (player.state().playing) cur.keys.toggle(); }, play: () => { if (!player.state().playing) cur.keys.toggle(); }, rate: rateBy, ask: (q) => sendQuestion(q), mute: () => { if (muteBtn.hidden) { say("Hier gibt es keine Stimme zum Stummschalten."); return false; } muteBtn.click(); return true; },
    other: (k) => { if (!other) { say("Anders erklären ist hier nicht möglich."); return; } if (!k) { other.open = true; other.querySelector(".other-items button")?.focus({ preventScroll: true }); } else other.querySelector(`[data-act="other-${k}"]`)?.click(); } } }); if (cmds) cur.keys.listen = cmds.toggle; // Sprachbefehle (Idee 13)
  // Rückverweise: wo diese Lektion erwähnt wird
  const backBox = backlinksPart(ctx, cur);
  // Am Stück anhören: von vorn bis zum Schluss ohne Klick
  const listenBtn = h("button", { type: "button", "data-act": "listen-all", text: "Am Stück anhören", onclick: () => {
    if (editing()) return;
    if (voiceSel.value === "off") { say("Die Stimme ist ausgeschaltet. Wähl im Menü «Mehr» eine Stimme."); return; }
    cur.stepwise = false; player.listenAll(); updatePlay();
    say("Die Lektion läuft bis zum Schluss durch. «Pause» hält sie an.");
  } });
  // «Am Stück» ist Standard: dann dreht die Kachel um und hält nach jedem Schritt (Wunsch Guy, 1.12.2026).
  const wiseBtn = h("button", { type: "button", "data-act": "step-wise", text: "Schritt für Schritt anhören", "aria-pressed": "false", onclick: () => {
    if (editing()) return;
    const on = !player.stepping(); wiseBtn.setAttribute("aria-pressed", String(on));
    cur.stepwise = on; // bleibt über einen Neuaufbau der Ansicht hinweg (Abzweigung anhängen oder verwerfen), bis die Lektion neu geöffnet wird
    if (on) { player.stepByStep(true); say("Die Wiedergabe hält nach jedem Schritt an. «Wiedergabe» spielt den nächsten."); }
    else { player.stepByStep(false); say("Die Lektion läuft wieder am Stück."); }
    updatePlay();
  } });
  listenBtn.hidden = state.settings.listenThrough !== false; wiseBtn.hidden = !listenBtn.hidden; wiseBtn.setAttribute("aria-pressed", String(!!cur.stepwise));

  // Eigene Änderungen speichern, ohne dass sie als «neue Fassung» gelten (Fortschritt bleibt).
  const DRAFT_OPEN = "Häng die Antwort an der Tafel zuerst an oder verwirf sie.";
  // remap: alte → neue Nummer der Schritte dieser Ansicht; stored: dasselbe für den gespeicherten Fortschritt (bei einem Entwurf zählt die Ansicht schon mit den neuen Schritten).
  async function saveEdited(steps, startAt, remap = (i) => i, stored = remap) {
    if (cur.draft) throw { code: "draft", message: DRAFT_OPEN }; // «Anhängen» räumt den Entwurf vorher weg
    if (stale()) throw { code: "replaced", message: "Die Lektion wurde inzwischen geändert. Öffne sie neu und versuch es nochmals." }; if (pendingFor(cur.id)?.type === "verify" && [...Array(lesson.steps.length).keys()].some((k) => stored(k) !== k)) throw { code: "busy_verify", message: VERIFY_BUSY }; // Schritte verschieben sich: nicht während einer Unterlagen-Prüfung (M2) // andere Fassung als die hier gezeigte: nichts speichern (Markierungen, Schritt löschen, Bild)
    const moveOld = (list) => moveOutdated(list, stored), moveSup = (list) => moveSupports(list, stored), moveNc = (list) => moveSteps(list, stored), next = validateLesson({ ...lesson, steps, outdated: moveOld(lesson.outdated), sources: moveSup(lesson.sources), noClaim: moveNc(lesson.noClaim) }).lesson; // veraltete Stellen wandern mit ihrem Schritt
    let full = { ...next, id: cur.id, editedAt: now().toISOString() }; // editedAt: daran erkennen andere Fenster eine eigene Änderung (keine neue Fassung)
    const before = state.signatures.get(cur.id), end = ownEdit(state, cur.id); // der Abgleich übergeht die Lektion, bis sie gespeichert ist (Prüfung 8, a-5)
    state.signatures.set(cur.id, signature(full)); // vor dem Schreiben, sonst hält der Abgleich die eigene Änderung für eine neue Fassung
    // saveEdit behält, was andere inzwischen daneben geschrieben haben (Anleitung, Prüfergebnis); die Ansicht zeigt danach genau das Gespeicherte.
    try { if (store.ready) { const { editedAt } = full; full = { ...validateLesson(await store.saveEdit(full, { same: sameStored, outdated: moveOld, supports: moveSup, noClaim: moveNc, claims: stored })).lesson, id: cur.id, editedAt }; } else state.local.set(cur.id, full); }
    catch (e) { state.signatures.set(cur.id, before); end(true); throw e; }
    state.lessons = state.lessons.map((l) => (l.id === cur.id ? full : l)); end();
    // Gesehene Schritte wandern mit, wenn Schritte dazukommen oder wegfallen.
    const seen = [...seenSet].map(remap).filter((i) => Number.isInteger(i) && i >= 0 && i < full.steps.length);
    store.remapSeen(cur.id, stored, seen, full.steps.length).catch(() => {}); // unter der Sperre aus dem gespeicherten Stand: was ein anderes Fenster gesehen hat, bleibt
    await stepsMoved4(ctx, cur.id, stored); // Vorwissens-Marken und «Zum Schritt» im Fehlerheft wandern mit (Prüfung 12, B-1)
    if (state.current !== cur) { showNewer(full, "Die Lektion wurde geändert. Die Änderung erscheint, sobald du hier fertig bist.", true); return; } // inzwischen woanders: die andere Ansicht nur nachführen, wenn es dort nicht stört
    player.stop();
    state.current = { ...cur, lesson: full, player: null, play: false, startAt, seen: new Set(seen), endShown: false, shownSig: undefined }; // shownSig: die eben gespeicherte Fassung
    if ((win.location.hash || "#karte") === "#lektion") again();
  }
  // Lektion inzwischen neu geöffnet: dort die neue Fassung zeigen, sobald es nicht stört (ohne offene Ansicht beim Zurückkehren). keep: eigene Änderung, Position und Gesehenes bleiben.
  function showNewer(full, waiting, keep = false) {
    const c = state.current, at = () => (keep ? c.player?.position?.().index ?? c.startAt : undefined); if (c?.id !== cur.id) return;
    if (c !== cur && win.location.hash === "#lektion") refreshWhenIdle(c, () => openLesson(cur.id, { startAt: at() }), waiting);
    else state.current = { id: cur.id, lesson: full, play: false, player: null, startAt: at(), seen: keep ? c.seen : new Set() };
  }
  editBtn.addEventListener("click", spotEditing(ctx, { lesson, player, updatePlay, editBox, imageEl, playBtn, saveEdited, say })); // Markierungen bearbeiten (spot-edit.js)
  // Bild nachträglich anhängen
  let addBox = null;
  if (assets && store.ready) {
    const file = h("input", { id: "add-image-file", type: "file", accept: "image/png,image/jpeg,image/webp", "aria-label": "Bild für einen neuen Schritt auswählen" });
    const hold = h("input", { id: "add-image-hold", type: "checkbox" });
    if (!canSendImages) { hold.checked = true; hold.disabled = true; }
    let adding = false;
    const addBtn = h("button", { type: "button", "data-act": "add-image", text: "Bild hinzufügen" });
    addBtn.addEventListener("click", async () => {
      const picked = Array.from(file.files ?? []).slice(0, 1);
      if (adding) return;
      if (busyOf()) { say(busyOf() === "image" ? "Es wird gerade ein Bild eingefügt. Warte, bis es fertig ist." : busyOf() === "translate" ? "Die Lektion wird gerade übersetzt. Füg das Bild danach hinzu." : "Die Lektion wird gerade neu erzeugt. Füg das Bild danach hinzu."); return; }
      if (!picked.length) { say("Wähl zuerst ein Bild aus."); return; }
      const send = canSendImages && !hold.checked; // der Haken zählt in dem Moment, in dem du klickst
      adding = true; addBtn.setAttribute("aria-disabled", "true"); // behält den Fokus; «adding» sperrt
      let uploaded = null;
      const mark = { kind: "image" }; busy.set(cur.id, mark); // solange das Bild bei Claude ist, startet «Neu erzeugen» nicht
      try {
        if (cur.draft) throw { code: "draft", message: DRAFT_OPEN };
        if (lesson.steps.length >= MAX_STEPS) throw { code: "too_many_steps", message: `Eine Lektion hat höchstens ${MAX_STEPS} Schritte. Lösch zuerst einen Schritt.` };
        if (pendingFor(cur.id)) throw { code: "busy_research", message: "Für diese Lektion läuft eine Recherche. Füge das Bild danach hinzu, sonst ginge es beim Ersetzen verloren." };
        const i = player.state().index;
        player.pause();
        const { images: stored } = await storeImages(picked, say);
        uploaded = stored[0].assetId;
        if (!onLesson(cur)) throw { code: "left" };
        say(send ? "Das Bild wird angeschaut …" : "Das Bild wird eingefügt …");
        const step = await generateImageStep(sample, { lesson, stepIndex: i, profile: lessonProfile(lesson) /* Zielgruppe der Lektion; «profile» ist die des Modus (N-8) */, language: languageOf(lesson), clear: clearMode(), image: { assetId: uploaded, blob: stored[0].blob, send } });
        await saveEdited([...lesson.steps.slice(0, i + 1), step, ...lesson.steps.slice(i + 1)], i + 1, (k) => (k > i ? k + 1 : k));
        uploaded = null;
      } catch (e) {
        if (uploaded) await deleteImages(assets, [uploaded]);
        if (e?.code !== "left" && onLesson(cur)) say(messageOf(e));
      } finally { adding = false; addBtn.setAttribute("aria-disabled", "false"); release(mark); }
    });
    addBox = h("div", { class: "newtopic" }, h("label", { for: "add-image-file", text: "Bild wählen" }), file,
      h("label", { class: "check" }, hold, "nicht an die KI senden"), h("div", { class: "controls" }, addBtn),
      h("p", { class: "meta", text: canSendImages ? "Das Bild wird privat gespeichert und zum Erklären an die KI gesendet." : "Das Bild wird privat gespeichert. Du beschriftest es selbst." }));
  }

  // Geprüfte Videos und Demos: ohne Demo-Schritt unten in der Lektion (sonst stehen sie unter der Demo)
  let watchBox = null;
  if ((lesson.watch ?? []).length && !lesson.steps.some((st) => st.demo)) { watchBox = h("div", { class: "demo low-watch" }); renderWatch(watchBox, { watch: lesson.watch, id: "watch" }); }
  // Löschen mit Rückfrage in der Seite
  // Kein Rückfragen: die Lektion verschwindet, oben steht 10 Sekunden lang «Rückgängig» (undo-delete.js).
  const deleteBtn = h("button", { type: "button", "data-act": "delete", text: "Lektion löschen", onclick: () => deleteLesson(cur.id, lesson.title) });

  // Verzweigen. report: wohin die Rückmeldung geht; ohne Angabe in die Meldezeile der gerade gezeigten Lektion, die dafür ins Bild geholt wird.
  const sayInView = (t) => { say(t); if (t) msg.scrollIntoView?.({ block: "nearest" }); };
  liveView = { id: cur.id, cur, say: sayInView }; const seen = () => liveView?.id === cur.id && onLesson(liveView.cur);
  if (branchRun?.lessonId === cur.id && (branchRun.busy || branchRun.missed)) { say(branchRun.text); if (!branchRun.busy) branchRun = null; }
  async function branch(term, report = null) {
    if (!term) return false; if (branchRun?.busy) { (report ?? sayInView)("Es läuft schon eine Vorbereitung. Warte, bis sie fertig ist."); return false; }
    const run = branchRun = { lessonId: cur.id, busy: true, text: "", missed: false }, out = (t) => { run.text = t; if (report && liveView?.cur === cur) report(t); else if (seen()) liveView.say(t); }; // neu aufgebaut: in die Meldezeile der neuen Ansicht
    out(`«${term}» wird vorbereitet … Das dauert bis zu einer Minute.`);
    try {
      let partial = false;
      const make = async () => { const r = await generateQuick(sample, { topic: term, title: term, profile: profile(lesson), parentTitle: lesson.title, today: today(), length: lessonLength(), language: contentLanguage(), clear: clearMode(),
        onProgress: (p) => out(`«${term}» wird vorbereitet … ${progressNote(p)}`) }); partial = !!r.incomplete; return r.lesson; };
      let targetId;
      if (store.ready) targetId = (await store.linkTerm(cur.id, term, make, state.lessons)).id;
      else {
        const key = normalizeTitle(term);
        const known = [...state.local.values()].find((l) => normalizeTitle(l.title) === key || normalizeTitle(l.topic) === key);
        targetId = known ? known.id : await keepLesson(await make());
      }
      if (onLesson(cur) || seen()) await openLesson(targetId, { play: true, flash: partial ? INCOMPLETE : "" }); // auch nach einem Neuaufbau derselben Lektion (Prüfer)
      return true;
    } catch (e) { out(messageOf(e)); run.missed = !seen(); return false; } finally { run.busy = false; if (branchRun === run && !run.missed) branchRun = null; }
  }
  // Neu erzeugen: dieselbe Lektion mit den heutigen Möglichkeiten (lesson-regen.js)
  const { regenBox, regenBtn } = regenPart(ctx, cur, lesson, { editing, busy, busyOf, release, say, stale, sameStored, showNewer, stop: () => { player.stop(); updatePlay(); } }), trans = translatePart(ctx, cur, lesson, { busy, busyOf, release, say, stop: () => { player.stop(); updatePlay(); }, at: () => player.state().index, focusAfter: () => focusTitle(), building: () => growth.building() });
  // Nur Schnellversionen aus KI-Wissen: recherchierte Lektionen haben «Aktualisieren» und würden ihre Quellen verlieren. Eigene Bilder und Abzweigungen bleiben geschützt.
  const noRegen = !sample || hasImages(lesson) || lesson.steps.some((st) => st?.branch) || lesson.sourceType !== "claude" || lesson.status === "researched" || lesson.downgraded === true;
  // Solange die Lektion entsteht, lässt sie sich nicht neu erzeugen und bekommt keine Bildschritte: das Entstehen würde beides überschreiben.
  function lockBuilding(on) { regenBtn.hidden = on || noRegen; if (addBox) { addBox.hidden = on; if (addBox.parentElement) addBox.parentElement.hidden = on; } }
  lockBuilding(growth.building());
  // Läuft für diese Lektion noch «Neu erzeugen» (aus einer früheren Ansicht), bleibt der Knopf gesperrt, bis es fertig ist.
  regenBtn.disabled = busyOf() === "regenerate"; if (busyOf() === "regenerate" && !msg.textContent) say("Die Lektion wird neu erzeugt …");
  cur.unlock = () => { regenBtn.disabled = !!busyOf(); };
  const tiles = practiceTiles(h, [selfBox, ...aids.nodes], { results: () => extrasOf(cur.id).tiles, now }), testPanel = tabs.panel("test", ...tiles.nodes); testPanel.classList.add("tiles"); cur.tilesRefresh = tiles.refresh; // Kacheln (Mockup «weitere Teile» 3)
  // Gilt sofort bei einem Moduswechsel: Lernhilfen zeigen oder verstecken, Reiter umbenennen, Lernbegleiter nachführen.
  cur.applyMode = () => {
    aidCount = aids.sync(); selfBox?.syncMode?.(); tiles.sync();
    tabs.rename("test", "Üben"); /* ein fester Name, mit und ohne Lernhilfen */
    testPanel.classList.toggle("single", !aidCount); // nur der Selbsttest: ohne Aufklappen direkt zeigen
    tabs.enable("test", !!selfBox || aidCount > 0);
    const t = doc.getElementById("tutor"); if (t) t.checked = tutorOn();
  };
  cur.applyMode();
  const toPlay = () => playBtn.focus?.({ preventScroll: true });
  const recapBox = cur.recap = recap ? recapCard(ctx, { cur, lesson, info: recap, lang, go: (i) => { player.go(i); updatePlay(); toPlay(); }, play: (i) => { player.go(i); updatePlay(); toPlay(); }, closed: toPlay }) : null;
  view.replaceChildren(...[
    h("div", { class: "frame" },
      h("div", { class: "head" }, h("div", { class: "head-title" }, where.kicker(), h("h2", { class: "hand", translate: "no", lang, text: lesson.title })), h("div", { class: "lesson-info head-acts" }, where.button, research)),
      // Kopf der Lektion (Mockup «weitere Teile» 2, Guy 7.12.2026): Aktionen oben rechts, Angaben als ruhige Zeile, darunter «Inhalt · Quellen · In der Praxis»
      h("div", { class: "lesson-info lesson-meta" }, h("span", { class: badgeClass(quick, lesson), text: own ? (lesson.verifiedAt ? `Eigene Unterlage · recherchiert am ${ctx.formatDate(lesson.verifiedAt)}` : "Eigene Unterlage") : web ? "Aus Website (ungeprüft)" : quick ? "Schnellversion" : researchedText(lesson) }), pills.date, pills.reason, pills.plan, pills.source, pills.age, issuesBox, old.head),
      h("div", { class: "lesson-info lesson-links" }, tocToggle(ctx, stepList), linkPanel(h, sourcesBox), linkPanel(h, practiceBox), legend), rb.el, voiceHint, trans.hint, narrationHint(ctx, () => focusTitle()), stepList, seenHint, stepTitle, recapBox?.outside ? recapBox.box : null, h("div", { class: "boardwrap" }, svg, recapBox?.outside ? null : recapBox?.box ?? null, where.el), ink.bar, imageEl, old.box, sec.el, editBox,
      // Player-Leiste (Mockup 7.12.2026): oben Status und Regler, darunter links «Anders erklären», in der Mitte ⏮ ▶ ⏭, rechts Symbole und das Menü ⋯
      h("div", { class: "controls playbar player" }, h("div", { class: "seekbar" }, h("div", { class: "pb-status" }, count, seekLabel), strip.el, seek),
        h("div", { class: "pb-left" }, other),
        h("div", { class: "pb-mid" }, h("button", { type: "button", "data-act": "prev", class: "ico", title: "Zurück (←)", text: "Zurück", onclick: () => { if (editing()) return; player.prev(); updatePlay(); } }), playBtn,
          h("button", { type: "button", "data-act": "next", class: "ico", title: "Weiter (→)", text: "Weiter", onclick: () => { if (editing()) return; player.next(); updatePlay(); } })),
        h("div", { class: "pb-right" }, cmds?.button ?? null, muteBtn, markBtn, focusBtn, h("span", { class: "pb-sep", "aria-hidden": "true" }),
        h("details", { id: "lesson-more", class: "moremenu" }, h("summary", { class: "ico", title: "Mehr", text: "Mehr" }),
          h("div", { class: "moremenu-items" },
            h("div", { class: "menu-step" }, replayBtn, editBtn), // aus der Leiste ins Menü (Player-Leiste)
            h("div", { class: "menu-selects" }, h("label", {}, "Stimme", voiceSel), h("label", {}, "Sprechtempo", rateSel)), // Variante B (Entscheid Guy 1.12.2026)
            h("div", { class: "menu-tiles" }, listenBtn, wiseBtn, ink.btn, flowBtn, overviewBtn, sheetBtn, shareBtn, h("a", { href: "#karten", "data-act": "cards", text: "Karteikarten" })),
            h("div", { class: "menu-claude" }, h("p", { class: "menu-head", text: "Ruft die KI auf" }), sample && compare ? h("button", { type: "button", "data-act": "compare", text: "Vergleichen mit …", onclick: () => compare.open() }) : null, checkPart(ctx, cur, lesson, say), regenBtn, trans.btn, play.tile))))),
      regenBox, sheetBox, shareBox, overviewBox, draftBar(ctx, cur, lesson, { saveEdited, say, keepNote: (q, t) => notes.keepButton(q, t, toSaved(cur.draft?.at ?? 0)) }), moreBox, compare.box, h("div", { class: "tabrow" }, tabs.bar, nextUp),
      tabs.panel("text", predict.box, spoken, claims.el, claims.ask, end.box), tabs.panel("commands", commandsBox), tabs.panel("demo", demo, play.box),
      tabs.panel("ask", askRow, tutorRow, noteBox, notes.box), testPanel,
      msg),
    ...lowerPart(ctx, { lesson, branch, backBox, addBox, deleteBtn, watchBox })].filter(Boolean));
  for (const el of view.children) keepLang(el, lang); // Inhalte in Üben, Notizen, Antworten … mit der Sprache der Lektion (Prüfung 16)
  // Menü «Mehr»: nach einer Aktion, mit Escape oder einem Klick daneben schliessen
  const moreMenu = view.querySelector("#lesson-more");
  if (moreMenu) { tidyMenu(ctx, moreMenu); // Aufräumen nach Nutzung (Ideen-Paket 3)
    moreMenu.addEventListener("click", (ev) => { if (!ev.target?.closest?.(".moremenu-items button, .moremenu-items a")) return; moreMenu.open = false; const a = doc.activeElement; if (!a || a === doc.body || (moreMenu.contains(a) && a.tagName !== "SUMMARY")) moreMenu.querySelector("summary")?.focus(); }); // der Knopf ist nun verborgen: Fokus aufs Menü, sofern die Aktion ihn nicht selbst gesetzt hat (Prüfung 14)
    // Steht «Mehr» nach dem Umbruch der Bedienleiste links (z. B. iPad hochkant), ragte das rechtsbündige Menü aus dem Fenster: dann öffnet es nach rechts (Prüfung 15)
    const placeMenu = () => { const items = moreMenu.querySelector(".moremenu-items"); if (!items || !moreMenu.open || !moreMenu.isConnected) return; items.classList.remove("open-right"); if ((items.getBoundingClientRect?.().left ?? 0) < 8) items.classList.add("open-right"); };
    moreMenu.addEventListener("toggle", placeMenu);
    moreMenu.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && moreMenu.open) { ev.preventDefault(); ev.stopPropagation(); moreMenu.open = false; moreMenu.querySelector("summary")?.focus(); } });
    // Nur ein Lauscher am Dokument, auch wenn die Ansicht mehrmals aufgebaut wird
    if (offMenu) doc.removeEventListener("click", offMenu);
    offMenu = (ev) => { if (moreMenu.isConnected && moreMenu.open && !moreMenu.contains(ev.target)) moreMenu.open = false; };
    doc.addEventListener("click", offMenu);
    // auch beim Drehen oder Ändern der Fenstergrösse bei offenem Menü (Nachprüfung 15); nur ein Lauscher
    const win0 = doc.defaultView;
    if (onResize) win0?.removeEventListener("resize", onResize);
    const placeNarrow = placeForWidth({ win: win0, doc, right: view.querySelector(".pb-right"), menuBox: moreMenu.querySelector(".menu-step"), buttons: [markBtn, focusBtn] }); placeNarrow(); // Handy: Merken und Vollbild ins Menü ⋯ (player-bar.js)
    onResize = () => { placeMenu(); placeNarrow(); }; win0?.addEventListener("resize", onResize);
  }
  updateResearch(); old.show(startAt); cur.head = shortHead(ctx, cur, view.querySelector(".frame"));
  if (cur.play) { cur.play = false; player.go(startAt, cur.startLine ?? 0); cur.startLine = undefined; } else player.show(startAt); // startLine: ein gemerkter Moment (Paket 2)
  // Neuaufbau am Lektionsende (z. B. der Anhang einer neuen Lektion kam an): die Abschlusskarte bleibt stehen (Prüfung 8).
  if (cur.endShown && startAt === total() - 1 && growth.pendingAfter(startAt) === null) end.show();
  updatePlay();
  if (recapBox) recapBox.show(); else if (priorBox) { svg.closest(".boardwrap")?.before(priorBox.box); priorBox.show(); } // Vorwissens-Check
  if (cur.askText) { if (cur.askFocus) { tabs.pick("ask", { silent: true }); askInput.focus({ preventScroll: true }); } cur.askText = ""; cur.askFocus = false; }
  if (cur.focusPlay) { cur.focusPlay = false; if (!recapBox) playBtn.focus?.({ preventScroll: true }); } // offener Rückblick: der Fokus bleibt auf ihm // nach «Anhängen» oder «Verwerfen» (branch-view.js)
}

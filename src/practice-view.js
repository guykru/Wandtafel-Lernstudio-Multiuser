// Kasten «In der Praxis»: Voraussetzungen, häufige Fehler und eine Schritt-für-Schritt-Anleitung auf Wunsch.
import { riskyCommand, FROM_SOURCE, RISK_NOTE } from "./lesson-commands.js";
export const GUIDE_WAYS = [["portal", "Grafische Oberfläche (Portal, Konsole)"], ["cli", "Befehlszeile (PowerShell, CLI)"]];

// fromSource: die Lektion stammt aus einer Website oder Unterlage (Prüfhinweis bei Befehlen). note: Hinweis zum Stand; onGenerate(via) liefert die Schritte der Anleitung oder wirft; messageOf macht aus einem Fehler einen Text.
export function buildPractice(doc, { practice, fromSource = false, note = "", canGenerate = true, onGenerate = async () => [], messageOf = () => "Das hat nicht geklappt. Versuch es nochmals." }) {
  if (!practice) return null;
  const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const own = (n) => { n.setAttribute("translate", "no"); return n; }; // Inhalt der Lektion
  const box = el("details", "practice"); box.id = "practice";
  box.appendChild(el("summary", "", "In der Praxis"));
  if (note) box.appendChild(el("p", "meta", note));
  if (practice.requirements?.length) {
    box.appendChild(el("h4", "", "Voraussetzungen und Abhängigkeiten"));
    const ul = own(el("ul", "practice-req"));
    for (const r of practice.requirements) ul.appendChild(el("li", "", r));
    box.appendChild(ul);
  }
  if (practice.pitfalls?.length) {
    box.appendChild(el("h4", "", "Häufige Fehler"));
    for (const p of practice.pitfalls) {
      const row = el("div", "pitfall");
      row.appendChild(own(el("strong", "", p.symptom)));
      const line = (label, text) => { if (!text) return; const d = el("p"); d.appendChild(el("span", "meta", label + ": ")); d.appendChild(own(el("span", "", text))); row.appendChild(d); };
      line("Ursache", p.cause); line("Behebung", p.fix);
      box.appendChild(row);
    }
  }
  // Anleitung
  box.appendChild(el("h4", "", "Schritt-für-Schritt-Anleitung"));
  const via = el("select"); via.id = "guide-via"; via.setAttribute("aria-label", "Weg der Anleitung");
  for (const [id, label] of GUIDE_WAYS) { const o = el("option", "", label); o.value = id; via.appendChild(o); }
  via.value = practice.guideVia === "cli" ? "cli" : "portal";
  const btn = el("button"); btn.type = "button"; btn.setAttribute("data-act", "guide");
  const msg = el("span", "msg"); msg.id = "guide-msg"; msg.setAttribute("role", "status");
  const tools = el("div", "controls"); tools.append(via, btn, msg);
  const slot = el("div");
  const show = (guide) => {
    btn.textContent = guide?.length ? "Anleitung neu erzeugen" : "Anleitung erzeugen";
    slot.replaceChildren();
    if (!guide?.length) return;
    if (fromSource && guide.some((g) => (g.commands ?? []).length)) slot.appendChild(el("p", "meta source-note", FROM_SOURCE));
    const ol = el("ol", "guide"); ol.id = "guide-steps";
    for (const g of guide) {
      const li = el("li");
      li.appendChild(own(el("strong", "", g.title)));
      li.appendChild(own(el("p", "", g.action)));
      for (const c of g.commands ?? []) {
        if (c.shell) li.appendChild(own(el("p", "meta", c.shell)));
        if (riskyCommand(c.code)) li.appendChild(el("p", "risk-note", RISK_NOTE)); // Warnung als Text, wie im Reiter «Befehle»
        const pre = own(el("pre")); pre.appendChild(el("code", "", c.code)); li.appendChild(pre);
        if (c.note) li.appendChild(own(el("p", "meta", c.note)));
      }
      if (g.check) { const p = el("p", "guide-check"); p.appendChild(el("span", "meta", "Woran du es erkennst: ")); p.appendChild(own(el("span", "", g.check))); li.appendChild(p); }
      ol.appendChild(li);
    }
    slot.appendChild(ol);
  };
  btn.addEventListener("click", async () => {
    if (btn.getAttribute("aria-disabled") === "true") return; // aria-disabled statt disabled: der Fokus bleibt (Prüfung 13)
    if (!canGenerate) { msg.textContent = "Erzeugen ist in diesem Fenster nicht möglich."; return; }
    btn.setAttribute("aria-disabled", "true"); msg.textContent = "Die Anleitung wird erzeugt …";
    try { show(await onGenerate(via.value)); msg.textContent = "Die Anleitung beruht auf Claude-Wissen. Prüf Namen und Befehle, bevor du sie in einer produktiven Umgebung ausführst."; }
    catch (e) { msg.textContent = messageOf(e) || "Die Anleitung konnte nicht erzeugt werden. Versuch es nochmals."; }
    finally { btn.setAttribute("aria-disabled", "false"); }
  });
  box.append(tools, slot);
  show(practice.guide);
  return box;
}

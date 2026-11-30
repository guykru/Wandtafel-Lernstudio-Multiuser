// Befehle eines Schritts (Reiter «Befehle»): Kopieren, Prüfhinweis bei Befehlen aus einer Quelle, Warnung bei riskanten Mustern.

// Muster, die Code nachladen oder verschleiert starten. Sie werden in jeder Lektion gewarnt, egal woher der Befehl stammt.
const RISKY = [
  /(?<![\w-])iex(?![\w-])/i,                                  // Kurzform von Invoke-Expression
  /Invoke-Expression/i,
  /DownloadString/i,
  /(?:^|\s)-ec(?=\s)/i,                                       // -ec: Kurzform von -EncodedCommand
  /\b(?:curl|wget)\b[^|\n]*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b/i, // curl … | sh, wget … | sh
  /\|\s*(?:sudo\s+)?bash\b/i,                                 // … | bash
];
// -enc, -enco … -EncodedCommand (PowerShell nimmt jede eindeutige Abkürzung ab drei Buchstaben)
const encoded = (code) => [...String(code).matchAll(/(?:^|\s)-(\w{3,})(?=\s|$)/g)].some((m) => "encodedcommand".startsWith(m[1].toLowerCase()));
export const riskyCommand = (code) => RISKY.some((re) => re.test(String(code ?? ""))) || encoded(code);

export const FROM_SOURCE = "Aus der Quelle übernommen – vor dem Ausführen prüfen.";
export const RISK_NOTE = "Achtung: Dieser Befehl lädt oder startet Code, den du nicht siehst. Führ ihn nur aus, wenn du genau weisst, was er tut.";

// Füllt den Kasten mit den Befehlen eines Schritts (list). Gibt true zurück, wenn es Befehle gibt.
export function renderCommands(box, list, { h, win, lesson }) {
  if (!list.length) { box.replaceChildren(); return false; }
  const fromSource = ["website", "document"].includes(lesson.sourceType); // nicht von Claude geschrieben, sondern aus der Quelle übernommen
  box.replaceChildren(h("h4", { text: list.length > 1 ? "Befehle in diesem Schritt" : "Befehl in diesem Schritt" }),
    fromSource ? h("p", { class: "meta source-note", text: FROM_SOURCE }) : null,
    ...list.map((c) => {
      const copied = h("span", { class: "meta", role: "status" });
      const copy = h("button", { type: "button", "data-act": "copy", text: "Kopieren", onclick: async () => {
        try { await win.navigator.clipboard.writeText(c.code); copied.textContent = "Kopiert"; }
        catch { copied.textContent = "Kopieren geht hier nicht. Markiere den Befehl von Hand."; }
      } });
      const risky = riskyCommand(c.code);
      return h("div", { class: "command" + (risky ? " risky" : "") },
        h("div", { class: "command-head" }, h("span", { class: "shell", translate: c.shell ? "no" : null, text: c.shell || "Befehl" }), copy, copied),
        risky ? h("p", { class: "risk-note", role: "note", text: RISK_NOTE }) : null, // Warnung als Text, nicht nur als Farbe
        h("pre", { translate: "no" }, h("code", { text: c.code })), c.note ? h("p", { class: "meta", translate: "no", text: c.note }) : null);
    }));
  return true;
}

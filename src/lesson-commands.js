// Befehle eines Schritts (Reiter «Befehle»): Kopieren, Prüfhinweis bei Befehlen aus einer Quelle, Warnung bei riskanten Mustern.

// Muster, die Code nachladen oder verschleiert starten. Sie werden in jeder Lektion gewarnt, egal woher der Befehl stammt.
const SHELLS = String.raw`(?:sudo(?:\s+-{1,2}[\w-]+(?:=\S+)?)*\s+)?(?:ba|z|da|k|c|tc|fi)?sh|python[\d.]*|perl|ruby|node|php`; // Ziel einer Pipe, auch mit sudo und Optionen (sudo -E bash)
const RISKY = [
  /(?<![\w\-/\\.])iex(?![\w\-/\\.])/i,                             // Kurzform von Invoke-Expression (nicht als Teil eines Pfads wie …/iex/…)
  /Invoke-Expression/i,
  /DownloadString|DownloadFile/i,
  /\[scriptblock\]::Create/i,
  /[$<]\(\s*(?:curl|wget|irm|iwr|Invoke-RestMethod|Invoke-WebRequest)\b/i, // $(curl …), <(curl …)
  new RegExp(String.raw`\|\s*\(?\s*(?:${SHELLS})(?![\w.-])`, "i"),             // … | sh, | sudo -E bash, | python3, | perl
];
// PowerShell mit verschlüsseltem Befehl: -e, -en, -ec, -enc … -EncodedCommand (jede Abkürzung), auch in Anführungszeichen oder mit Komma
// (Start-Process powershell -ArgumentList '-enc','AAA'). Nur nach powershell oder pwsh, sonst gäbe es Fehlalarme (grep -ec, -Encode).
const ENC = /^(?:e|ec|encodedcommand|encodedcomman|encodedcomma|encodedcomm|encodedcom|encodedco|encodedc|encoded|encode|encod|enco|enc|en)$/i;
function encoded(code) {
  const m = /(?<![\w-])(?:powershell|pwsh)(?:\.exe)?(?![\w-])/i.exec(code);
  if (!m) return false;
  return [...code.slice(m.index).matchAll(/(?:^|[\s,'"(])-([a-z]+)(?=$|[\s,'":)])/gi)].some((x) => ENC.test(x[1]));
}
export const riskyCommand = (code) => { const c = String(code ?? ""); return RISKY.some((re) => re.test(c)) || encoded(c); };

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

// Befehle eines Schritts (Reiter «Befehle»): Kopieren, Prüfhinweis bei Befehlen aus einer Quelle, Warnung bei riskanten Mustern.

// Muster, die Code nachladen oder verschleiert starten. Sie werden in jeder Lektion gewarnt, egal woher der Befehl stammt.
// Ziel einer Pipe: auch mit sudo samt Optionen und Werten (sudo -u root bash), mit env, mit Pfad (/bin/bash, /usr/bin/env bash) und PowerShell (… | pwsh -).
const SHELLS = String.raw`(?:sudo(?:[ \t]+\S+){0,6}?[ \t]+)?(?:(?:/[\w./-]*/)?env[ \t]+)?(?:/[\w./-]*/)?(?:(?:ba|z|da|k|c|tc|fi)?sh|python[\d.]*|perl|ruby|node|php|pwsh|powershell(?:\.exe)?)`;
const LOADERS = String.raw`(?:curl|wget|irm|iwr|Invoke-RestMethod|Invoke-WebRequest|Start-BitsTransfer)`;
// Herunterladen in eine Datei (im selben Befehl) und gleich danach starten. Nur mit Zieldatei (-o, -OutFile, >; wget schreibt immer eine),
// damit unabhängige Folgebefehle (curl …/health; ./deploy.sh) nicht warnen. Ohne verschachtelte Wiederholung über Zeilenumbrüche (Laufzeit).
const SAVES = String.raw`(?<![\w-])(?:wget(?![\w-])[^\n;&|]*|${LOADERS}(?![\w-])[^\n;&|]*(?:[ \t]-o\b|[ \t]--output\b|[ \t]-OutFile\b|>)[^\n;&|]*)`;
const RUNS = String.raw`(?:(?:sudo[ \t]+)?(?:ba|z|da|k)?sh[ \t]+\S|source[ \t]+\S|\.[\\/](?!configure\b)\S|(?:pwsh|powershell)(?:\.exe)?[ \t]+\S|python[\d.]*[ \t]+(?!-)\S|chmod[ \t]+\+x)`;
const RISKY = [
  /(?<![\w\-/\\.])iex(?![\w\-/\\.])/i,                             // Kurzform von Invoke-Expression (nicht als Teil eines Pfads wie …/iex/…)
  /Invoke-Expression/i,
  /DownloadString|DownloadFile/i,
  /\[scriptblock\]::Create/i,
  new RegExp("(?:[$<]\\(|`)\\s*" + LOADERS + "\\b", "i"),                      // $(curl …), <(curl …), `curl …`
  new RegExp(String.raw`\|&?\s*\(?\s*(?:${SHELLS})(?![\w.-])`, "i"),           // … | sh, |& bash, | sudo -E bash, | /bin/bash, | env bash, | python3, | pwsh -
  new RegExp(String.raw`${SAVES}(?:;|&&|\n)[\s;]*${RUNS}`, "i"),                 // curl -o a.sh …; bash a.sh · iwr … -OutFile a.ps1; .\a.ps1
  /(?<![\w-])mshta(?:\.exe)?\s+["']?(?:https?:|javascript:|vbscript:)/i,
  /(?<![\w-])certutil(?:\.exe)?\b[^\n]*-urlcache/i,
  /(?<![\w-])bitsadmin(?:\.exe)?\b[^\n]*\/transfer/i,
  /(?<![\w-])regsvr32(?:\.exe)?\b[^\n]*\/i:\s*https?:/i,
];
// PowerShell mit verschlüsseltem Befehl: -e, -en, -ec, -enc … -EncodedCommand (jede Abkürzung), auch in Anführungszeichen oder mit Komma
// (Start-Process powershell -ArgumentList '-enc','AAA'). PowerShell nimmt als Parameterzeichen auch / und den Halbgeviertstrich an. Nur nach powershell oder pwsh, sonst gäbe es Fehlalarme (grep -ec, -Encode).
const ENC = /^(?:e|ec|encodedcommand|encodedcomman|encodedcomma|encodedcomm|encodedcom|encodedco|encodedc|encoded|encode|encod|enco|enc|en)$/i;
function encoded(code) {
  const m = /(?<![\w-])(?:powershell|pwsh)(?:\.exe)?(?![\w-])/i.exec(code);
  if (!m) return false;
  // «/E» gehört meist einem anderen Programm (robocopy /E): mit Schrägstrich zählt erst /enc und länger.
  return [...code.slice(m.index).matchAll(/(?:^|[\s,'"(])([-/–—])([a-z]+)(?=$|[\s,'":)])/gi)].some((x) => ENC.test(x[2]) && (x[1] !== "/" || x[2].length >= 3));
}
// Verschleiert: Anführungszeichen, Zirkumflex und Backslash mitten im Namen (| "bash", | b""ash, | \bash, c""url) ändern für die Shell nichts.
// Geprüft wird darum auch die Fassung ohne sie. Dazu: Pipe an $SHELL, exec, xargs oder & (…), und python -c, das selbst nachlädt (Sicherheitsprüfung 12.2026).
const HIDDEN = [
  new RegExp(String.raw`(?<![\w-])${LOADERS}(?![\w-])[^\n;]*\|&?\s*(?:\$\{?SHELL\b|exec\b|xargs\b[^\n|;]*?(?<![\w-])(?:ba|z|da|k)?sh(?![\w.-])|&\s*\()`, "i"),
  /(?<![\w-])python[\d.]*\s+-c\b(?=[^\n]*(?:urlopen|urlretrieve|requests\.get|http\.client))[^\n]*(?:exec|eval)\s*\(/i,
];
const bare = (c) => c.replace(/["'`]/g, "").replace(/(?<=\w)\^(?=\w)/g, "").replace(/\\(?=[a-z])/gi, "");
export const riskyCommand = (code) => { const c = String(code ?? ""), b = bare(c); return [c, b].some((x) => RISKY.some((re) => re.test(x)) || HIDDEN.some((re) => re.test(x)) || encoded(x)); };

export const FROM_SOURCE = "Aus der Quelle übernommen – vor dem Ausführen prüfen.";
export const RISK_NOTE = "Achtung: Dieser Befehl lädt oder startet Code, den du nicht siehst. Führ ihn nur aus, wenn du genau weisst, was er tut.";

// Füllt den Kasten mit den Befehlen eines Schritts (list). Gibt true zurück, wenn es Befehle gibt.
export function renderCommands(box, list, { h, win, lesson }) {
  if (!list.length) { box.replaceChildren(); return false; }
  const fromSource = ["website", "document"].includes(lesson.sourceType); // nicht von Claude geschrieben, sondern aus der Quelle übernommen
  box.replaceChildren(...[h("h4", { text: list.length > 1 ? "Befehle in diesem Schritt" : "Befehl in diesem Schritt" }),
    fromSource ? h("p", { class: "meta source-note", text: FROM_SOURCE }) : null, // replaceChildren schriebe null als Text «null»: darum gefiltert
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
    })].filter(Boolean));
  return true;
}

// Befehle eines Schritts (Reiter «Befehle»): Kopieren, Prüfhinweis bei Befehlen aus einer Quelle, Warnung bei riskanten Mustern.

// Muster, die Code nachladen oder verschleiert starten. Sie werden in jeder Lektion gewarnt, egal woher der Befehl stammt.
// Ziel einer Pipe: auch mit Vorsätzen samt Optionen und Werten (sudo -u root bash, doas sh, nohup bash, timeout 60 bash, busybox sh), mit env,
// mit Pfad (/bin/bash, /usr/bin/env bash), in Klammern ({ bash; }) und PowerShell (… | pwsh -).
// Neunte Prüfung: Vorsatz mit Pfad (/usr/bin/sudo bash), pkexec, und die Shell mit Pfad ab «.» oder «~» (./bash, ~/bin/bash).
const WRAP = String.raw`(?:(?:/[\w./-]*/)?(?:sudo|doas|pkexec|nohup|timeout|nice|ionice|time|command|busybox|setsid|stdbuf|exec)(?:[ \t]+\S+){0,6}?[ \t]+){0,3}`;
// Achte Prüfung: auch mit Zuweisungen davor (INSTALL_EXEC="server" sh -), env mit Optionen und Zuweisungen (env -i bash, env PATH=/bin bash) und .exe (bash.exe).
const ASSIGN = String.raw`(?:[A-Za-z_]\w*=\S*[ \t]+){0,4}`;
const ENV = String.raw`(?:(?:/[\w./-]*/)?env[ \t]+(?:(?:-\S+|[A-Za-z_]\w*=\S*)[ \t]+){0,6})?`;
const SHELLS = String.raw`${WRAP}${ASSIGN}${ENV}(?:[.~]{0,2}/(?:[\w.-]+/)*)?(?:(?:ba|z|da|k|c|tc|fi|a)?sh|python[\d.]*|perl|ruby|node|php|pwsh|powershell)(?:\.exe)?`;
const LOADERS = String.raw`(?:curl|wget|irm|iwr|Invoke-RestMethod|Invoke-WebRequest|Start-BitsTransfer|aria2c|scp)(?:\.exe)?`;
// Herunterladen in eine Datei und danach starten. Gewarnt wird nur, wenn ein späteres Stück genau eine der heruntergeladenen Dateien
// startet, installiert oder ausführbar macht: unabhängige Folgebefehle (curl …/health; ./deploy.sh; python3 analyze.py data.csv;
// Start-Process notepad out.json) warnen nicht. Stück für Stück geprüft statt mit einem einzigen Ausdruck: der alte lief auf langen
// Befehlen mit vielen Ladern sekundenlang (siebte Prüfung).
const LOADER_AT = new RegExp(String.raw`(?<![\w-])${LOADERS}(?![\w-])`, "i");
// Zieldatei: -o/-O (auch in zusammengesetzten Kurzoptionen wie -fsSLo), --output, -OutFile, -Destination, >, | tee
// PowerShell kürzt Parameter ab (-OutF) und schreibt auch über die Pipe in eine Datei (| Out-File a.ps1, | Set-Content a.ps1).
const TARGET = /(?:[ \t](?:(?<!-)-[a-z]{0,8}o|--output|--output-document|-OutF[a-z]{0,3}|-Destination)(?:[ \t]+|=)|[ \t]-o(?=[\w.~/])|>>?[ \t]*|\|[ \t]*(?:tee[ \t]+(?:-a[ \t]+)?|(?:Out-File|Set-Content|Add-Content)[ \t]+(?:-(?:FilePath|Path|LiteralPath)[ \t]+)?))["']?([^\s"';&|>]+)/gi;
const SCP_FROM = /(?:^|[ \t])[^\s:]+:([^\s"';&|>]+)/g; // scp user@host:pfad/datei .
const REMOTE_NAME = /[ \t](?:-[A-Za-z]*O(?![A-Za-z-])|--remote-name)/; // curl -O, -LO, -fsSLO: der Dateiname kommt aus der Adresse
const URL_AT = /https?:\/\/[^\s"';&|>]+/gi;
const base = (f) => f.replace(/[?#].*$/, "").replace(/^.*[\\/]/, "").toLowerCase();
const WRAPPERS = /^(?:sudo|doas|nohup|env|exec|command|time|nice|ionice|timeout|setsid|stdbuf|busybox)$/i;
const KEYWORDS = /^(?:then|do|else|elif|if|while|until|!)$/; // Schlüsselwörter der Shell vor dem eigentlichen Befehl (if …; then bash a.sh; fi)
const INTERPRETER = /^(?:(?:ba|z|da|k|c|tc|fi|a)?sh|python[\d.]*|perl|ruby|node|php|pwsh|powershell|cmd|start|start-process|saps|invoke-item|ii|rundll32|wscript|cscript|java|call|osascript)(?:\.exe)?$/i;
const STARTER = /^(?:cmd|start|start-process|saps|call)(?:\.exe)?$/i; // starten ein weiteres Programm: «cmd /c start a.exe», «Start-Process msiexec -ArgumentList "/i a.msi"»
const INSTALLER = /^(?:msiexec(?:\.exe)?|dpkg|rpm|apt|apt-get|yum|dnf|zypper|installer|gdebi|pip[\d.]*|npm)$/i;
const CODE_OPT = [[/^(?:perl|ruby)[\d.]*(?:\.exe)?$/, /^-[A-Za-z0-9]*[eE]$/], [/^node(?:\.exe)?$/, /^(?:-e|-p|-pe|--eval|--print)$/], [/^php[\d.]*(?:\.exe)?$/, /^-r$/]];
const isOption = (t) => t.startsWith("-") || /^\/[a-z?]{1,2}$/i.test(t) || /^\/\/\w+$/.test(t); // auch «//nologo» (cscript)
// Die Datei, die ein Interpreter startet: das erste Argument, das keine Option ist. Ein Optionswert davor (-ExecutionPolicy Bypass, -o errexit,
// -W ignore) wird übersprungen, wenn er kein Dateiname sein kann (ohne Punkt und Schrägstrich): «python3 -u analyze.py data.csv» startet analyze.py.
const scriptArg = (rest) => { for (let k = 0; k < rest.length; k++) { const x = rest[k]; if (isOption(x)) continue; if (k > 0 && isOption(rest[k - 1]) && !/[./\\]/.test(x)) continue; return x; } return ""; };
// Startet dieses Stück (ohne Pipes) eine der Dateien? Der Kopf nach den Vorsätzen (sudo -E, sudo -u root, /usr/bin/env, nohup, timeout 60 …)
// ist die Datei selbst (./a, a.exe), ein Punkt oder source, ein Interpreter mit der Datei als erstem Argument, ein Installer oder chmod.
function runsFile(segment, files, depth = 0) {
  // Klammern um den Befehl ((bash a.sh), { bash a.sh; }) und die Umleitung als Eingabe (bash < a.sh) ändern nichts am Start (achte Prüfung).
  const t = segment.replace(/["'`<]/g, " ").split(/\s+/).map((x) => x.replace(/^[({]+|[)}]+$/g, "")).filter(Boolean);
  let i = 0;
  while (i < t.length) {
    const w = base(t[i]);
    if (KEYWORDS.test(t[i])) { i++; continue; }
    if (WRAPPERS.test(w)) { i++; while (i < t.length && (t[i].startsWith("-") || /^\d+[smhd]?$/.test(t[i]) || /^\w+=/.test(t[i]) || (/^-[ugUCDhpr]$/.test(t[i - 1] ?? "") && !WRAPPERS.test(base(t[i])) && !INTERPRETER.test(base(t[i]))))) i++; continue; }
    if (/^\w+=/.test(t[i])) { i++; continue; }
    break;
  }
  if (i >= t.length) return false;
  const head = base(t[i]), rest = t.slice(i + 1);
  if (files.has(head)) return true;
  // Nachprüfung 9: «cmd /c <Befehl>» und «/k» – der Befehl danach wird wie ein eigenes Stück geprüft (cmd /c type a.bat zeigt nur an, cmd /c a.bat startet).
  const cmdAt = /^cmd(?:\.exe)?$/.test(head) ? rest.findIndex((x) => /^\/[ck]$/i.test(x)) : -1;
  if (cmdAt >= 0) return depth < 2 && runsFile(rest.slice(cmdAt + 1).join(" "), files, depth + 1);
  // Code oder Modul statt Datei: nach «perl -ne», «ruby -e», «node -e», «php -r» folgt Code, die Dateien danach sind Daten (perl -ne 'print' a.log).
  if (CODE_OPT.some(([h, o]) => h.test(head) && rest.some((x) => o.test(x)))) return false;
  // «python3 -m json.tool r.json» liest r.json nur; gestartet wird das Modul – gewarnt wird, wenn es selbst die geladene Datei ist (python3 -m i nach curl -o i.py).
  const mAt = /^python/.test(head) ? rest.indexOf("-m") : -1;
  if (mAt >= 0) { const mod = (rest[mAt + 1] ?? "").toLowerCase(); return !!mod && (files.has(`${mod}.py`) || files.has(mod)); }
  const firstArg = scriptArg(rest);
  // bash -c 'source a.sh', powershell -Command .\a.ps1: der Befehl nach -c wird wie ein eigenes Stück geprüft
  const cAt = INTERPRETER.test(head) ? rest.findIndex((x) => /^-(?:c|command)$/i.test(x)) : -1;
  if (cAt >= 0) return depth < 2 && runsFile(rest.slice(cAt + 1).join(" "), files, depth + 1); // was nach -c steht, ist ein Befehl und keine Datei (powershell -Command Get-Content r.json)
  if (STARTER.test(head) && depth < 2) { const inner = rest.filter((x) => !x.startsWith("-") && !/^\/[a-z]$/i.test(x)); if (inner.length && runsFile(inner.join(" "), files, depth + 1)) return true; }
  if (head === "eval") return rest.some((x) => files.has(base(x))); // eval "$(cat i.sh)"
  if (head === "." || head === "source" || INTERPRETER.test(head)) return !!firstArg && files.has(base(firstArg));
  if (INSTALLER.test(head)) return rest.some((x) => files.has(base(x)));
  if (head === "chmod") return rest.some((x) => /^(?:[ugoa]*\+[rwXst]*x|[0-7]*[1357][0-7]{0,2}|[0-7]*[0-7][1357][0-7]?|[0-7]*[0-7]{2}[1357])$/.test(x)) && rest.some((x) => files.has(base(x)));
  return false;
}
function savesThenRuns(code) {
  if (!LOADER_AT.test(code)) return false;
  const parts = code.split(/;|&&?|\|\||\n/).map((x) => x.trim()); // auch ein einzelnes & trennt (curl … -o i.sh & bash i.sh; PowerShell: & .\a.exe)
  const files = new Set(); // Zieldateien früherer Stücke
  for (const part of parts) {
    if (files.size && part.split("|").some((seg) => runsFile(seg, files))) return true;
    const at = LOADER_AT.exec(part);
    if (!at) continue;
    const tail = part.slice(at.index);
    for (const m of tail.matchAll(TARGET)) { const f = base(m[1]); if (f) files.add(f); }
    if (/^scp/i.test(at[0])) for (const m of tail.matchAll(SCP_FROM)) { const f = base(m[1]); if (f) files.add(f); }
    if (/^(?:wget|aria2c)/i.test(at[0]) || REMOTE_NAME.test(tail)) for (const m of tail.matchAll(URL_AT)) { const f = base(m[0].replace(/\/+$/, "")); if (f) files.add(f); }
  }
  return false;
}
const RISKY = [
  /(?<![\w\-/\\.])iex(?![\w\-/\\.])/i,                             // Kurzform von Invoke-Expression (nicht als Teil eines Pfads wie …/iex/…)
  /Invoke-Expression/i,
  /DownloadString|DownloadFile/i,
  /\[scriptblock\]::Create/i,
  new RegExp("(?:[$<]\\(|`)\\s*" + LOADERS + "\\b", "i"),                      // $(curl …), <(curl …), `curl …`
  new RegExp(String.raw`\|&?\s*(?:[({!]\s*)?(?:${SHELLS})(?![\w./-])`, "i"),        // … | sh, |& bash, | sudo -E bash, | /bin/bash, | env bash, | python3, | pwsh -, | { bash; }
  /(?<![\w-])msiexec(?:\.exe)?[ \t][^\n]{0,200}?\/(?:i|package|a)[ \t]+["']?https?:/i, // msiexec /i https://… installiert direkt aus dem Netz
  /(?<![\w-])mshta(?:\.exe)?\s+["']?(?:https?:|javascript:|vbscript:)/i,
  /(?<![\w-])certutil(?:\.exe)?\b[^\n]*-urlcache/i,
  /(?<![\w-])bitsadmin(?:\.exe)?\b[^\n]*\/transfer/i,
  /(?<![\w-])regsvr32(?:\.exe)?\b[^\n]*\/i:\s*https?:/i,
  /\.InvokeScript\s*\(/i,                                           // $ExecutionContext.InvokeCommand.InvokeScript(…)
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
  new RegExp(String.raw`(?<![\w-])${LOADERS}(?![\w-])[^\n;]*\|&?\s*(?:\$\{?(?:SHELL|BASH|ZSH_NAME)\b|exec\b|xargs\b[^\n|;]*?(?<![\w-])(?:ba|z|da|k)?sh(?![\w.-])|&\s*\()`, "i"),
  new RegExp(String.raw`(?<![\w-])${LOADERS}(?![\w-])[^\n;]*\|&?\s*(?:sudo|doas)\s+(?:-i|-s|su)(?![\w-])`, "i"), // … | sudo -i, | sudo su: die Root-Shell liest das Skript
  // Achte Prüfung: Pipe an «. /dev/stdin» oder «source /dev/stdin», an cmd, an eine Shell auf einem anderen Rechner (ssh … bash), an su und an Invoke-Command (icm)
  new RegExp(String.raw`(?<![\w-])${LOADERS}(?![\w-])[^\n;]*\|&?\s*(?:(?:\.|source)\s+/dev/(?:stdin|fd/0)|(?:cmd(?:\.exe)?|osascript)(?![\w.-])|(?:sudo\s+)?su(?![\w.-])|(?:ssh|wsl(?:\.exe)?|chroot|docker|podman|kubectl)\s[^\n|;]{0,200}?(?<![\w.-])(?:ba|z|da|k)?sh(?![\w.-])|(?:icm|Invoke-Command)(?![\w-]))`, "i"),
  // Neunte Prüfung: Geladenes an eine Startdatei der Shell oder an die SSH-Schlüssel anhängen oder sie damit ersetzen (>, >>, -o, --output, | tee); PowerShell: … | ForEach-Object { . $_ }
  { test: (x) => /bashrc|bash_profile|bash_login|profile|zshrc|zprofile|zshenv|authorized_keys/i.test(x) && new RegExp(String.raw`(?<![\w-])${LOADERS}(?![\w-])[^\n;]*(?:>>?[ \t]*|[ \t](?:-[A-Za-z]{0,8}o|--output|--output-document)(?:[ \t]+|=)|\|[ \t]*tee[ \t]+(?:-a[ \t]+)?)["']?[^\s"';&|>]{0,200}?(?:\.(?:bashrc|bash_profile|bash_login|profile|zshrc|zprofile|zshenv)|authorized_keys)(?![\w.-])`, "i").test(x) }, // der billige Vortest hält die Prüfung auf langen Befehlen schnell
  { test: (x) => x.includes("$_") && new RegExp(String.raw`(?<![\w-])${LOADERS}(?![\w-])[^\n;]*\|\s*(?:ForEach-Object|foreach|%)\s*\{\s*[.&]\s*\(?\s*\$_`, "i").test(x) },
  /(?<![\w-])python[\d.]*\s+-c\b(?=[^\n]*(?:urlopen|urlretrieve|requests\.get|http\.client))[^\n]*(?:exec|eval)\s*\(/i,
];
// $s = irm …; & $s (oder . $s): das Geladene liegt in einer Variablen und wird danach gestartet.
const VAR_FROM = new RegExp(String.raw`\$(\w{1,40})\s*=\s*\(?\s*${LOADERS}(?![\w-])`, "gi");
function runsLoadedVar(code) {
  let n = 0;
  for (const m of code.matchAll(VAR_FROM)) {
    if (++n > 5) break;
    if (new RegExp(String.raw`(?:^|[;\n|({])\s*[&.]\s*\(?\s*\$${m[1]}(?![\w.[])|(?<![\w-])(?:powershell|pwsh)(?:\.exe)?(?![\w-])[^\n;|]{0,200}?[ \t]-c(?:ommand)?[ \t]+["']?\$${m[1]}(?![\w.[])`, "i").test(code.slice(m.index))) return true; // auch «powershell -Command $s»
  }
  return false;
}
const bare = (c) => c.replace(/["'`]/g, "").replace(/(?<=\w)\^(?=\w)/g, "").replace(/\\(?=[a-z])/gi, "");
// Zeilenfortsetzung (Backslash oder PowerShell-Backtick am Zeilenende) zuerst zu einem Leerzeichen: «… | \» + neue Zeile + «sudo bash» ist ein Befehl.
export const riskyCommand = (code) => { const c = String(code ?? "").replace(/[\\`]\r?\n/g, " "), b = bare(c); return [c, b].some((x) => RISKY.some((re) => re.test(x)) || HIDDEN.some((re) => re.test(x)) || encoded(x) || savesThenRuns(x) || runsLoadedVar(x)); };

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

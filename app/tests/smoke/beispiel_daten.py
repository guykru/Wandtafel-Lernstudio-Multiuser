"""Beispieldaten für die Bildschirmfotos im README (nur IT-Themen, frei erfunden, keine echten Daten)."""
import json, pathlib

HERE = pathlib.Path(__file__).parent
SRC = [{"title": "Azure Virtual Desktop documentation", "url": "https://learn.microsoft.com/azure/virtual-desktop/", "kind": "vendor", "date": "2026-11-20"},
       {"title": "FSLogix overview", "url": "https://learn.microsoft.com/fslogix/overview-what-is-fslogix", "kind": "vendor", "date": "2026-10-02"},
       {"title": "Windows 365 documentation", "url": "https://learn.microsoft.com/windows-365/", "kind": "vendor", "date": "2026-11-05"}]

def L(text, reveal=(), focus=None, anim=None):
    d = {"text": text, "language": "de", "reveal": list(reveal)}
    if focus: d["focus"] = focus
    if anim: d["anim"] = anim
    return d

def box(i, c, r, label, sub=None, icon=None, accent=False, **kw):
    d = {"type": "box", "id": i, "col": c, "row": r, "label": label}
    if sub: d["sub"] = sub
    if icon: d["icon"] = icon
    if accent: d["accent"] = True
    d.update(kw); return d

def arrow(i, a, b, label): return {"type": "arrow", "id": i, "from": a, "to": b, "label": label}

def lesson(id_, title, steps, terms, cards, nxt, issues=(), practice=None, researched=False, cloud=False):
    d = {"schemaVersion": 1, "id": id_, "title": title, "topic": title, "language": "de", "cloud": cloud, "steps": steps,
         "terms": terms, "cards": [{"front": f, "back": b} for f, b in cards], "next": [{"topic": t, "why": w} for t, w in nxt],
         "issues": [{"title": t, "text": x} for t, x in issues],
         "practice": practice or {"requirements": [], "pitfalls": []}, "asOf": "2026-12-01"}
    if researched:
        d.update({"status": "researched", "sourceType": "research", "sources": SRC})
    return d

def avd():
    d = json.loads((HERE / "lesson.json").read_text())
    d.update({"id": "avd", "language": "de", "asOf": "2026-12-01", "status": "researched", "sourceType": "research", "sources": SRC,
              "practice": {"requirements": ["Microsoft Entra ID und eine Azure-Subscription mit Berechtigung für Host Pools.", "Lizenz mit AVD-Nutzungsrecht (z. B. Microsoft 365 E3).", "Netzwerkverbindung der Session Hosts zu den Domain Controllern."],
                           "pitfalls": [{"symptom": "Anmeldung bleibt bei «Profil wird geladen» stehen.", "cause": "Die Profilfreigabe ist nicht erreichbar.", "fix": "Berechtigungen und SMB-Verbindung zur Freigabe prüfen."},
                                        {"symptom": "Neue Sitzungen landen alle auf einem Host.", "cause": "Load Balancing steht auf Depth-first.", "fix": "Auf Breadth-first umstellen oder das Sitzungslimit senken."}]}})
    d["steps"][0]["lines"][0]["anim"] = None
    for s in d["steps"]:
        for l in s["lines"]:
            if l.get("anim") is None: l.pop("anim", None)
    return d

def fslogix():
    steps = [
        {"title": "Die Bausteine im Überblick", "scene": {"elements": [
            {"type": "group", "id": "rz", "col": 0, "row": 0, "colSpan": 4, "rowSpan": 4, "label": "Rechenzentrum"},
            box("dc", 0, 1, "Domain Controller", icon="key"), box("fs", 2, 1, "Dateiserver", "profiles$", icon="folder", accent=True),
            box("cc", 4, 1, "Cloud Cache", icon="cloud"), arrow("a1", "dc", "fs", "Rechte"), arrow("a2", "fs", "cc", "repliziert"),
            {"type": "label", "id": "n", "col": 1, "row": 3, "colSpan": 4, "text": "Alles Wichtige liegt im Container"}]},
         "lines": [L("Der Domain Controller regelt, wer auf die Profile zugreifen darf.", ["dc"], "dc"),
                   L("Der Dateiserver hält pro Person eine VHDX-Datei mit dem ganzen Profil.", ["fs", "a1"], "fs"),
                   L("Cloud Cache hält eine zweite Kopie bereit und überbrückt so einen Ausfall der Freigabe.", ["cc", "a2", "n"], "cc", {"type": "flow", "along": ["a2"]})]},
        {"title": "Anmeldung mit Profil", "scene": {"elements": [
            {"type": "icon", "id": "u", "col": 0, "row": 1, "icon": "user", "label": "Benutzer"}, box("sh", 2, 1, "Session Host", "frxsvc", icon="server"),
            box("vh", 4, 1, "VHDX", "nicht eingehängt", icon="disk"), arrow("b1", "u", "sh", "meldet an"), arrow("b2", "sh", "vh", "hängt ein")]},
         "flow": ["u", "sh", "vh"],
         "lines": [L("Der Benutzer meldet sich am Session Host an.", ["u", "sh", "b1"], "sh"),
                   L("Der FSLogix-Dienst hängt die VHDX ein, das Profil ist sofort da.", ["vh", "b2"], "vh", {"type": "state", "el": "vh", "sub": "eingehängt"})],
         "commands": [{"shell": "PowerShell", "code": "Get-Service frxsvc", "note": "Zeigt, ob der FSLogix-Dienst läuft."},
                      {"shell": "cmd", "code": "frx list-redirects", "note": "Listet die aktiven Umleitungen."}]},
        {"title": "Grösse im Blick", "scene": {"elements": [box("vh", 1, 1, "Profil-VHDX", "Grösse", icon="disk", colSpan=2), box("lim", 4, 1, "SizeInMBs", "Grenze")]},
         "lines": [L("Die Profil-VHDX wächst mit jeder Sitzung.", ["vh"], "vh", {"type": "count", "el": "vh", "to": 24, "max": 30, "unit": "GB"}),
                   L("SizeInMBs legt die Grenze fest.", ["lim"], "lim")],
         "demo": {"type": "slider", "prompt": "Was passiert, wenn das Profil wächst?", "label": "Belegung", "unit": "%", "min": 0, "max": 100, "step": 10, "start": 40,
                  "ranges": [{"upTo": 80, "text": "Alles normal, die Anmeldung bleibt schnell.", "highlight": ["vh"]}, {"upTo": 100, "text": "Die VHDX ist fast voll, Anwendungen melden Speicherfehler.", "highlight": ["lim"]}],
                  "takeaway": "Grenze grosszügig setzen und die Belegung überwachen."}},
    ]
    return lesson("fslogix", "FSLogix Profile Container", steps,
                  [{"term": "VHDX", "hint": "Virtuelle Festplatte, die das Profil enthält"}, {"term": "Cloud Cache", "hint": "Zweite Kopie des Profils für Ausfallsicherheit"}],
                  [("Wo liegt das Profil bei FSLogix?", "In einer VHDX-Datei auf der Freigabe"), ("Was macht Cloud Cache?", "Hält eine zweite Kopie und überbrückt Ausfälle")],
                  [("Kerberos", "Die Freigabe braucht eine saubere Anmeldung."), ("App Attach", "Anwendungen auf dieselbe Art einhängen.")],
                  [("Langsame Anmeldung nach Windows-Update", "Betrifft Hosts mit dem November-Update; das Einhängen dauert länger.")],
                  {"requirements": ["SMB-Freigabe mit NTFS-Rechten pro Benutzer.", "FSLogix-Agent auf jedem Session Host."], "pitfalls": [{"symptom": "Temporäres Profil", "cause": "VHDX noch in einer anderen Sitzung gesperrt", "fix": "Alte Sitzung abmelden, Sperre lösen"}]},
                  researched=True)

def fslogix_quellen(d):
    d["sources"] = [{"title": "FSLogix Profile Containers", "url": "https://learn.microsoft.com/fslogix/concepts-container-types", "kind": "vendor", "date": "2026-10-14", "supports": [1, 2]},
                    {"title": "Citrix Profile Management und FSLogix", "url": "https://docs.citrix.com/en-us/profile-management", "kind": "vendor", "date": "2026-09-02", "supports": [2, "requirements"]},
                    {"title": "Profil-Container richtig dimensionieren", "url": "https://www.beispiel-fachblog.ch/fslogix-groesse", "kind": "expert", "date": "2026-05-11", "supports": [3, "pitfalls"]},
                    {"title": "Analyse zu FSLogix", "url": "https://rt.com/tech/fslogix", "kind": "", "supports": [3]}]
    d["excluded"] = [{"url": "https://vdi-insider-news.example/a", "reason": "ad", "note": "Als Bericht aufgemachte Werbung eines Anbieters, ohne Kennzeichnung."},
                     {"url": "https://it-wahrheit.example/b", "reason": "emotional", "note": "Alarmierende Sprache, keine Autorin, keine Belege."}]
    return d

def simple(id_, title, labels, nxt, cloud=False):
    a, b, c = labels
    steps = [{"title": f"{title} im Überblick", "scene": {"elements": [box("a", 0, 1, a, icon="user"), box("b", 2, 1, b, icon="server", accent=True), box("c", 4, 1, c, icon="cloud"),
                                                                     arrow("p1", "a", "b", "fragt"), arrow("p2", "b", "c", "nutzt")]},
              "lines": [L(f"{a} beginnt.", ["a"], "a"), L(f"{b} ist der Kern.", ["b", "p1"], "b"), L(f"{c} kommt dazu.", ["c", "p2"], "c")]},
             {"title": "Wie es zusammenspielt", "scene": {"elements": [box("x", 1, 1, b, colSpan=2), box("y", 3, 1, c, colSpan=2), arrow("q", "x", "y", "Daten")]},
              "lines": [L(f"{b} schickt Daten an {c}.", ["x", "y", "q"], "x", {"type": "flow", "along": ["q"]})]},
             {"title": "Zusammenfassung", "scene": {"elements": [{"type": "label", "id": "n", "col": 1, "row": 1, "colSpan": 4, "text": f"{b} verbindet {a} und {c}"}]},
              "lines": [L(f"Kurz gesagt: {b} verbindet {a} und {c}.", ["n"])]}]
    return lesson(id_, title, steps, [{"term": b, "hint": f"Kern von {title}"}], [(f"Was ist der Kern von {title}?", b)], nxt, cloud=cloud)

def all_data():
    ls = [avd(), fslogix_quellen(fslogix()),
          simple("appattach", "App Attach", ("Benutzer", "MSIX-Paket", "Freigabe"), [("FSLogix Profile Container", "Gleiche Technik für Profile.")]),
          simple("w365", "Windows 365", ("Benutzer", "Cloud-PC", "Intune"), [("Intune", "Verwaltet die Cloud-PCs.")], cloud=True),
          simple("intune", "Intune", ("Gerät", "Richtlinie", "Entra ID"), [("Entra ID Join", "Grundlage der Verwaltung.")], cloud=True),
          simple("entra", "Entra ID Join", ("Gerät", "Entra ID", "PRT"), [("Kerberos", "Zugriff auf lokale Freigaben.")], cloud=True),
          simple("kerberos", "Kerberos", ("Client", "KDC", "Dienst"), [("Entra ID Join", "Cloud Kerberos Trust.")]),
          simple("citrix-dg", "Citrix Delivery Group", ("Benutzer", "Delivery Group", "VDA"), [("Azure Virtual Desktop", "Host Pool als Gegenstück.")])]
    edges = [("avd", "fslogix", "FSLogix"), ("avd", "appattach", "App Attach"), ("avd", "w365", "Windows 365"), ("w365", "intune", "Intune"),
             ("intune", "entra", "Entra ID"), ("entra", "kerberos", "Kerberos"), ("fslogix", "kerberos", "Kerberos")]
    db = {}
    for l in ls: db[f"lessons/{l['id']}"] = l
    for f, t, term in edges: db[f"edges/{f}_{t}"] = {"from": f, "to": t, "term": term}
    today = "2026-12-06T09:00:00.000Z"
    prog = {"avd": [0, 1], "fslogix": [0, 1, 2], "appattach": [0], "w365": [0, 1, 2], "kerberos": [0, 1, 2], "citrix-dg": [0]}
    for k, seen in prog.items(): db[f"progress/{k}"] = {"lessonId": k, "seen": seen, "lastVisit": today}
    db["settings/main"] = {"autoPlay": False, "autoChosen": True, "listenThrough": False, "profileAsk": False, "lastBackup": "2026-12-05T20:00:00.000Z", "calm": False, "trustHosts": "beispiel-fachblog.ch", "blockHosts": "it-wahrheit.example"}
    db["settings/later"] = {"items": ["Conditional Access", "Defender for Endpoint"]}
    return db

if __name__ == "__main__":
    print(json.dumps(all_data(), ensure_ascii=False)[:300])

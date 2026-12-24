// Portal of the Wandtafel platform: sign-in, the status of the personal environment, setup (AI provider, models,
// voices), the user's data, and for admins an overview of people, load and costs. Text only through textContent.
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NAMES = { anthropic: "Anthropic", github: "GitHub Copilot", foundry: "Microsoft Foundry", get platform() { return t("platform.name"); } };
const TIERS = ["quick", "default", "complex"];

// ---------------- Language ----------------
const T = {
  de: {
    skip: "Zum Inhalt", loading: "Einen Moment …", "nav.home": "Meine Wandtafel", "nav.admin": "Verwaltung", signout: "Abmelden", "lang.switch": "Switch to English", foot: "Wandtafel-Plattform",
    "signin.title": "Willkommen bei der Wandtafel", "signin.lead": "Lerne jedes Thema an einer animierten Wandtafel: Sie zeichnet, erklärt, liest vor und fragt nach – mit der KI deiner Wahl.",
    "signin.button": "Mit Microsoft anmelden", "signin.access": "Der Zugang ist für Personen im Pilotprogramm freigeschaltet. Fehlt dir der Zugang, wende dich an die Person, die dich eingeladen hat.",
    "signin.expired": "Deine Sitzung ist abgelaufen. Bitte melde dich neu an.", "signin.deleted": "Deine Daten wurden gelöscht. Du kannst dich jederzeit neu anmelden.",
    "journey.1.t": "Anmelden", "journey.1.d": "mit deinem Microsoft-Konto oder als eingeladener Gast", "journey.2.t": "KI wählen", "journey.2.d": "Anthropic, GitHub Copilot oder Microsoft Foundry – mit deinem eigenen Zugang",
    "journey.3.t": "Loslegen", "journey.3.d": "deine persönliche Wandtafel ist in etwa 20 Sekunden bereit",
    "trust.1": "Eigene, abgeschottete Umgebung für jede Person", "trust.2": "Schlüssel verschlüsselt im Key Vault, nie im Browser", "trust.3": "Deine Daten löschst du selbst, jederzeit",
    "hello.new": "Willkommen, {name}!", "hello.new.anon": "Willkommen!", "hello.new.sub": "Schön, dass du da bist. In zwei Schritten ist deine Wandtafel startklar.", "hello.new.ready": "Alles eingerichtet – viel Freude mit deiner Wandtafel.",
    "hello.back": "Willkommen zurück, {name}", "hello.back.anon": "Willkommen zurück", "hello.last": "Zuletzt angemeldet am {when}.", "hello.sub": "Hier verwaltest du deine Wandtafel.",
    "hello.local": "Deine Wandtafel auf diesem PC", "hello.local.sub": "Lokaler Prototyp: alles läuft und speichert auf diesem Computer.", "local.user": "Lokal",
    "st.local.pill": "Lokal", "st.local.title": "Läuft auf diesem Computer", "st.local.text": "Der lokale Prototyp speichert Lektionen, Bilder und Schlüssel auf diesem PC.",
    "st.new.pill": "Neu", "st.new.title": "Deine Wandtafel ist noch nicht eingerichtet", "st.new.text": "Verbinde unten deinen KI-Anbieter und wähle die Modelle. Deine persönliche, abgeschottete Umgebung legen wir beim ersten Öffnen an – das dauert etwa 20 Sekunden.",
    "st.needsSetup.pill": "Einrichtung offen", "st.needsSetup.title": "Es fehlt ein KI-Anbieter", "st.needsSetup.text": "Deine Umgebung und deine Lektionen sind da. Verbinde einen KI-Anbieter und wähle die Modelle, dann geht es weiter.",
    "st.first.pill": "Bereit", "st.first.title": "Alles bereit für den ersten Start", "st.first.text": "Beim ersten Öffnen legen wir deine persönliche Umgebung an. Das dauert etwa 20 Sekunden – danach geht es sofort los.",
    "st.resting.pill": "Ruht", "st.resting.title": "Deine Wandtafel ruht", "st.resting.text": "Deine Umgebung ist eingerichtet und deine Lektionen sind gespeichert. Sie startet beim Öffnen in etwa 10 Sekunden und ruht wieder nach {idle} Minuten ohne Nutzung.",
    "st.starting.pill": "Startet", "st.starting.title": "Deine Wandtafel startet", "st.starting.text": "Einen Moment, deine Umgebung fährt hoch. Du kannst sie schon öffnen – die Wandtafel wartet, bis alles bereit ist.",
    "st.running.pill": "Läuft", "st.running.title": "Deine Wandtafel läuft", "st.running.text": "Gestartet um {since}. Sie ruht nach {idle} Minuten ohne Nutzung; deine Daten bleiben gespeichert.",
    "st.stopping.pill": "Hält an", "st.stopping.title": "Deine Wandtafel wird angehalten", "st.stopping.text": "Sie war eine Weile nicht in Gebrauch. Öffnen startet sie neu.",
    "st.failed.pill": "Problem", "st.failed.title": "Beim letzten Start gab es ein Problem", "st.failed.text": "Öffnen versucht es erneut. Klappt es wiederholt nicht, melde dich bei der Betreuung der Plattform.",
    "st.unknown.pill": "Unbekannt", "st.unknown.title": "Der Status ist gerade nicht abrufbar", "st.unknown.text": "Öffnen funktioniert trotzdem.",
    "open.default": "Wandtafel öffnen", "open.first": "Umgebung anlegen und öffnen", "open.setup": "Jetzt einrichten", "open.needsSetup": "Zuerst KI-Anbieter und Modelle einrichten.", "open.opening": "Wird geöffnet …",
    "open.expired": "Der Link war abgelaufen. Öffne die Wandtafel noch einmal.", "ready.now": "Fertig eingerichtet – du kannst loslegen.",
    "fact.env": "Umgebung", "fact.disk": "Speicher", "fact.ai": "KI", "fact.month": "Diesen Monat",
    "env.local": "Dieser PC", "env.since": "Seit {date}", "env.none": "Noch nicht angelegt", "disk.reserved": "{size} reserviert", "disk.used": "{used} von {total}", "disk.local": "Auf diesem PC",
    "ai.none": "Nicht verbunden", "month.value": "{time} · {calls}", "month.none": "Noch nichts", "calls.one": "1 KI-Aufruf", "calls.n": "{n} KI-Aufrufe",
    "setup.title": "Einrichtung", "setup.sub.2": "Zwei Schritte, dann kann es losgehen.", "setup.sub.1": "Noch ein Schritt, dann kann es losgehen.",
    "setup.done.title": "Einstellungen", "setup.done.sub": "Anbieter, Modelle und Stimmen – jederzeit änderbar.",
    "step.provider": "KI-Anbieter verbinden", "step.models": "Modelle wählen", "step.voice": "Stimmen", change: "Ändern", close: "Schliessen", details: "Details",
    "sum.provider": "{name} verbunden", "sum.provider.models": "{name} verbunden · {n} Modelle verfügbar", "sum.provider.none": "Noch kein Anbieter verbunden",
    "sum.models.none": "Noch keine Modelle gewählt", "sum.voice.on": "Natürliche Stimmen (Azure AI Speech)", "sum.voice.off": "Stimmen des Browsers",
    "provider.choose": "KI-Anbieter wählen", "provider.hint.platform": "Die Wandtafel nutzt deinen eigenen KI-Zugang. Schlüssel und Tokens liegen verschlüsselt im Key Vault der Plattform und werden nur für deine KI-Aufrufe verwendet – die App im Browser sieht sie nie.",
    "provider.hint.local": "Die Wandtafel nutzt deinen eigenen KI-Zugang. Schlüssel und Tokens liegen verschlüsselt auf diesem Computer und werden nur für deine KI-Aufrufe verwendet – die App im Browser sieht sie nie.",
    "provider.anthropic.d": "Claude mit deinem API-Schlüssel, Abrechnung nach Verbrauch", "provider.github.d": "Modelle aus deinem Copilot-Abo, mit einem persönlichen Token", "provider.foundry.d": "Modelle aus deiner eigenen Azure-Ressource",
    "provider.anthropic.help": "Abrechnung pro Token über dein Konto auf console.anthropic.com. Ein Claude.ai-Abo enthält keine API-Nutzung.",
    "provider.github.help": "Anfragen zählen auf die Premium-Requests deines Copilot-Plans. Die Copilot-Richtlinien deiner Organisation gelten.",
    "field.apikey": "API-Schlüssel", "field.token": "Fine-grained Token", "field.endpoint": "Endpunkt", "field.api": "Schnittstelle", "field.key": "Schlüssel", "field.key.ph": "Schlüssel der Ressource",
    connect: "Verbinden", "github.device": "Mit GitHub anmelden", "github.how": "So erstellst du das Token",
    "github.how.1": "Auf GitHub unter Settings › Developer settings › Personal access tokens › Fine-grained tokens ein neues Token erstellen.",
    "github.how.2": "Repository access: «Public repositories» – Zugriff auf Repositories braucht es nicht.", "github.how.3": "Account permissions: nur «Copilot Requests» einschalten.",
    "github.how.4": "Ablauf kurz wählen, zum Beispiel 30 Tage, und das Token hier einfügen.", "github.open": "Token-Seite auf GitHub öffnen",
    "github.code.pre": "Gib den Code", "github.code.post": "ein auf", "github.done": "Angemeldet.",
    "foundry.openai": "Azure OpenAI (Chat Completions)", "foundry.anthropic": "Claude in Foundry (Anthropic API)", "foundry.images": "Die Deployments können Bilder lesen",
    "connect.checking": "{name} wird geprüft …", "connect.ok": "{name} ist verbunden.", "connect.ok.models": "{name} ist verbunden · {n} Modelle verfügbar.", "connect.disconnected": "{name} wurde getrennt.",
    "badge.active": "aktiv", "badge.saved": "gespeichert", use: "Verwenden", disconnect: "Trennen",
    "models.hint": "Die Wandtafel fragt in drei Stufen. Wähle für jede ein Modell; nur «Standard» ist Pflicht. Ohne Angabe nimmt die Wandtafel das Standard-Modell.",
    "tier.quick": "Schnell", "tier.quick.d": "kurze Prüfungen und Antworten", "tier.default": "Standard", "tier.default.d": "Fragen, Quiz, Erklärungen", "tier.complex": "Gründlich", "tier.complex.d": "ganze Lektionen",
    "models.save": "Modelle speichern", "models.suggest": "Empfehlung übernehmen", "models.saved": "Gespeichert.", "models.nosuggest": "Für diesen Anbieter gibt es keine Empfehlung; trage die Namen deiner Deployments ein.",
    "voice.on": "Natürliche Stimmen von Azure AI Speech lesen die Lektionen vor – unabhängig vom KI-Anbieter. Die Stimme je Sprache wählst du in der Wandtafel unter Einstellungen › Stimme und Wiedergabe.",
    "voice.off": "Natürliche Stimmen sind auf dieser Plattform noch nicht eingerichtet. Die Wandtafel liest mit den Stimmen deines Browsers vor.",
    "data.title": "Deine Daten verwalten", "data.text": "Löscht deine Lektionen, Bilder, gespeicherten Schlüssel und Modellwahl auf dieser Plattform, dazu deine persönliche Umgebung. Das lässt sich nicht rückgängig machen.",
    "data.delete": "Meine Daten löschen", "data.confirm": "Wirklich alle deine Wandtafel-Daten, Schlüssel und Einstellungen auf dieser Plattform löschen?", "data.deleted": "Deine Daten wurden gelöscht.",
    "err.not_granted": "Der Anbieter hat den Schlüssel oder das Token abgelehnt.", "err.rate_limited": "Der Dienst ist gerade ausgelastet. Versuche es in einer Minute noch einmal.", "err.failed": "Der Anbieter war nicht erreichbar.", "err.forbidden": "Dafür fehlen die Rechte.",
    "admin.title": "Verwaltung", "admin.refresh": "Aktualisieren", "admin.asof": "Stand {time} · aktualisiert sich alle 30 Sekunden", "admin.load": "Auslastung", "admin.costs": "Kosten", "admin.people": "Personen", "admin.gateway": "Gateway",
    "health.ok": "Alles in Ordnung – keine Auffälligkeiten.", "health.users_unavailable": "Profile konnten nicht gelesen werden: {detail}", "health.nodes_unavailable": "Die Knoten konnten nicht abgefragt werden (Rechte des Gateways?).",
    "health.node_not_ready": "Knoten {detail} ist nicht bereit.", "health.node_cpu_high": "CPU-Last auf {detail} über 85 %.", "health.node_memory_high": "Arbeitsspeicher auf {detail} über 85 % belegt.",
    "health.places_full": "Alle Plätze sind belegt – weitere Personen müssen warten.", "health.places_almost_full": "Nur noch ein Platz frei.", "health.metrics_unavailable": "Messwerte (metrics-server) sind nicht verfügbar.",
    "health.container_failed": "Die Umgebung von {detail} ist fehlgeschlagen.", "health.container_restarts": "Die Umgebung von {detail} startet wiederholt neu.", "health.disk_almost_full": "Der Speicher von {detail} ist zu über 80 % belegt.",
    "health.speech_off": "Natürliche Stimmen sind nicht eingerichtet.", "health.cost_over_budget": "Die Hochrechnung ({forecast}) liegt über dem Budget ({budget}).", "health.cost_unavailable": "Kostendaten sind nicht verfügbar: {detail}",
    "tile.people": "Personen", "tile.people.s": "{signedIn} angemeldet · {active} aktiv diesen Monat", "tile.env": "Umgebungen", "tile.env.s": "laufend von {max} Plätzen · {disks} eingerichtet",
    "tile.cpu": "CPU", "tile.cpu.s": "{used} von {total} Kernen", "tile.mem": "Arbeitsspeicher", "tile.mem.s": "{used} von {total}", "tile.ai": "KI-Aufrufe", "tile.ai.s": "diesen Monat · {errors} Fehler · {time} Laufzeit",
    "tile.cost": "Kosten diesen Monat", "tile.cost.s": "Hochrechnung {forecast}", "tile.cost.sb": "Hochrechnung {forecast} · Budget {budget}", "tile.cost.na": "nicht verfügbar", "tile.cost.nodata": "noch keine Daten",
    "load.cpu": "CPU", "load.mem": "Arbeitsspeicher", "load.places": "Plätze für Umgebungen", "load.places.v": "{used} von {max} belegt", "load.node": "Knoten {name}", "load.nometrics": "Ohne metrics-server keine Lastwerte.",
    "cost.mtd": "Bisher", "cost.forecast": "Hochrechnung", "cost.budget": "Budget", "cost.daily": "Pro Tag", "cost.services": "Nach Dienst",
    "cost.note": "Azure Cost Management, Daten bis {date}, bis zu 24 Stunden verzögert. KI-Aufrufe sind nicht enthalten.", "cost.stale": "Letzter Stand; die Aktualisierung ist gerade fehlgeschlagen.",
    "cost.reason.not_configured": "Kostenabfrage nicht eingerichtet (WT_COST_SCOPES).", "cost.reason.not_granted": "Keine Berechtigung: Das Gateway braucht die Rolle «Cost Management Reader».",
    "cost.reason.rate_limited": "Cost Management ist gerade ausgelastet. Später erneut versuchen.", "cost.reason.unavailable": "Cost Management war nicht erreichbar.",
    "cost.reason.no_data": "Noch keine Kostendaten. Azure liefert sie mit bis zu 24 Stunden Verzögerung.",
    "people.person": "Person", "people.env": "Umgebung", "people.ai": "KI", "people.month": "Diesen Monat", "people.disk": "Speicher", "people.load": "Last", "people.cost": "Kosten*", "people.active": "Zuletzt aktiv",
    "people.empty": "Noch hat sich niemand angemeldet.", "people.costnote": "* Geschätzt: Plattformkosten dieses Monats, verteilt nach Laufzeit der Umgebungen.", "people.signedin": "angemeldet", "people.calls": "{n} Aufrufe", "people.errors": "{n} Fehler",
    "env.ready": "Läuft", "env.starting": "Startet", "env.stopping": "Hält an", "env.failed": "Fehler", "env.resting": "Ruht", "env.new": "Neu",
    "gw.version": "Version", "gw.started": "Läuft seit", "gw.requests": "Anfragen", "gw.errors": "Fehler", "gw.signIns": "Anmeldungen", "gw.memory": "Arbeitsspeicher", "gw.idle": "Leerlauf-Stopp", "gw.idle.v": "nach {n} Minuten", "gw.speech": "Natürliche Stimmen", yes: "ja", no: "nein", since: "seit Start",
    "platform.name": "KI der Plattform", "provider.platform.d": "Inklusive, mit Tageslimit. Kein eigener Schlüssel nötig", "platform.today": "Heute verbraucht", "platform.use": "KI der Plattform verwenden", "platform.left": "Dein Anteil gilt pro Tag und beginnt um Mitternacht (UTC) neu.",
    "platform.limit": "Dein Tageslimit ist erreicht. Um Mitternacht (UTC) geht es weiter, oder du verbindest einen eigenen Anbieter.", "platform.paused": "Das Monatsbudget der Plattform ist aufgebraucht. Mit einem eigenen Anbieter kannst du weiterlernen.",
    "platform.unknown": "Der Verbrauch ist gerade nicht abrufbar.", "platform.active": "Du verwendest die KI der Plattform.", "sum.platform": "KI der Plattform · heute {n} % verbraucht", "sum.models.platform": "Von der Plattform festgelegt", "sum.rejected": "{name}: Schlüssel abgelehnt",
    "own.note": "Dein Schlüssel wird nach dem Verbinden nie mehr angezeigt. Du kannst ihn nur ersetzen oder löschen. Solange er in Gebrauch ist, laufen alle KI-Aufrufe über dein Konto.",
    "own.rejected": "{name} hat deinen Schlüssel abgelehnt. Ersetze ihn, lösche ihn oder wechsle zur KI der Plattform. Von selbst wechselt die Wandtafel nicht.", "own.rejected.only": "{name} hat deinen Schlüssel abgelehnt. Ersetze ihn, um weiterzulernen.",
    "provider.hint.both": "Nutze die KI der Plattform oder deinen eigenen Zugang. Schlüssel liegen verschlüsselt im Key Vault; die Plattform zeigt sie niemandem an, auch dir nicht.", "badge.rejected": "abgelehnt", "replace": "Ersetzen", "delete.key": "Löschen",
    "health.platform_ai_no_key": "Die KI der Plattform ist eingeschaltet, aber der Schlüssel fehlt im Key Vault.", "health.platform_ai_paused": "Das Monatsbudget der KI ist aufgebraucht: Die KI der Plattform pausiert.",
    "health.platform_ai_high": "Das Monatsbudget der KI ist zu über 80 % verbraucht.", "gw.ai": "KI der Plattform", "gw.ai.v": "{used} von {max} diesen Monat, {day} pro Person und Tag",
    "signin.own": "Anmelden", "signin.create": "Neu hier? Konto erstellen", "signin.team": "Team: mit Microsoft anmelden", "signin.access.own": "Ein Konto erstellst du mit deiner E-Mail-Adresse. Danach wird dein Zugang einmal von Hand freigegeben.",
    "journey.1.t.own": "Konto erstellen", "journey.1.d.own": "mit deiner E-Mail-Adresse", "journey.2.t.own": "Freigabe abwarten", "journey.2.d.own": "dein Zugang wird einmal geprüft",
    "wait.sub": "Dein Konto ist erstellt.", "wait.pending.pill": "Wartet auf Freigabe", "wait.pending.title": "Deine Anfrage ist angekommen", "wait.pending.text": "Sobald dein Zugang freigegeben ist, richtest du hier deine Wandtafel ein. Du musst nichts weiter tun, schau einfach später wieder vorbei.",
    "wait.declined.pill": "Kein Zugang", "wait.declined.title": "Dein Zugang ist nicht freigegeben", "wait.declined.text": "Im Moment kannst du die Wandtafel nicht nutzen. Frage die Person, die dir von der Wandtafel erzählt hat.", "wait.declined.delete": "Löscht alles, was die Plattform über dich gespeichert hat. Das lässt sich nicht rückgängig machen. Nur eine Kennung ohne Namen und E-Mail bleibt, damit dein Zugang gesperrt bleibt.",
    "wait.note": "Nachricht (freiwillig), zum Beispiel wer dich eingeladen hat", "wait.send": "Nachricht senden", "wait.sent": "Gesendet.", "wait.check": "Status prüfen", "wait.same": "Noch keine Änderung.",
    "wait.delete.title": "Konto auf dieser Plattform löschen", "wait.delete": "Konto löschen", "wait.delete.text": "Löscht deine Anfrage und alles, was die Plattform über dich gespeichert hat. Das lässt sich nicht rückgängig machen. Deine Anmeldung mit E-Mail bleibt bestehen; meldest du dich wieder an, beginnt eine neue Anfrage.",
    "wait.delete.confirm": "Wirklich dein Konto und alles, was die Plattform über dich gespeichert hat, löschen?",
    "req.title": "Anfragen", "req.none": "Keine offenen Anfragen.", "req.approve": "Freigeben", "req.decline": "Ablehnen", "req.block": "Zugang sperren", "req.again": "Doch freigeben", "req.when": "registriert {when}", "req.declined": "Abgelehnt oder gesperrt ({n})", "req.open": "{n} offene Anfragen",
    "req.open.one": "1 offene Anfrage", "req.changed": "Die Liste hat sich geändert.", "req.show": "Liste aktualisieren", "err.conflict": "Jemand anderes hat über diese Person schon entschieden. Die Liste ist jetzt aktuell.", "err.not_found": "Dieses Konto gibt es nicht mehr. Die Liste ist jetzt aktuell.", "err.generic": "Das hat nicht geklappt. Versuche es bitte später noch einmal.",
    "req.approved.msg": "{name} hat jetzt Zugang.", "req.declined.msg": "{name} hat keinen Zugang.", "req.block.confirm": "Zugang von {name} sperren? Eine laufende Wandtafel wird sofort beendet. Die Daten bleiben, du kannst die Person später wieder freigeben.",
    never: "noch nie", now: "gerade eben",
  },
  en: {
    skip: "Skip to content", loading: "One moment …", "nav.home": "My Wandtafel", "nav.admin": "Admin", signout: "Sign out", "lang.switch": "Auf Deutsch wechseln", foot: "Wandtafel platform",
    "signin.title": "Welcome to Wandtafel", "signin.lead": "Learn any topic at an animated chalkboard: it draws, explains, reads aloud and asks back – with the AI of your choice.",
    "signin.button": "Sign in with Microsoft", "signin.access": "Access is open to people in the pilot programme. If you can't get in, contact the person who invited you.",
    "signin.expired": "Your session has ended. Please sign in again.", "signin.deleted": "Your data was deleted. You can sign in again at any time.",
    "journey.1.t": "Sign in", "journey.1.d": "with your Microsoft account or as an invited guest", "journey.2.t": "Choose your AI", "journey.2.d": "Anthropic, GitHub Copilot or Microsoft Foundry – with your own access",
    "journey.3.t": "Start learning", "journey.3.d": "your personal Wandtafel is ready in about 20 seconds",
    "trust.1": "A separate, isolated environment for every person", "trust.2": "Keys encrypted in Key Vault, never in the browser", "trust.3": "You delete your data yourself, at any time",
    "hello.new": "Welcome, {name}!", "hello.new.anon": "Welcome!", "hello.new.sub": "Good to have you here. Two steps and your Wandtafel is ready.", "hello.new.ready": "All set – enjoy your Wandtafel.",
    "hello.back": "Welcome back, {name}", "hello.back.anon": "Welcome back", "hello.last": "Last signed in on {when}.", "hello.sub": "Manage your Wandtafel here.",
    "hello.local": "Your Wandtafel on this PC", "hello.local.sub": "Local prototype: everything runs and is stored on this computer.", "local.user": "Local",
    "st.local.pill": "Local", "st.local.title": "Running on this computer", "st.local.text": "The local prototype keeps lessons, images and keys on this PC.",
    "st.new.pill": "New", "st.new.title": "Your Wandtafel isn't set up yet", "st.new.text": "Connect your AI provider below and choose the models. Your personal, isolated environment is created the first time you open it – that takes about 20 seconds.",
    "st.needsSetup.pill": "Setup open", "st.needsSetup.title": "An AI provider is missing", "st.needsSetup.text": "Your environment and your lessons are still there. Connect an AI provider and choose the models to continue.",
    "st.first.pill": "Ready", "st.first.title": "All set for the first start", "st.first.text": "The first time you open it, we create your personal environment. That takes about 20 seconds – then you're in.",
    "st.resting.pill": "Resting", "st.resting.title": "Your Wandtafel is resting", "st.resting.text": "Your environment is set up and your lessons are saved. It starts in about 10 seconds when you open it and rests again after {idle} minutes without use.",
    "st.starting.pill": "Starting", "st.starting.title": "Your Wandtafel is starting", "st.starting.text": "One moment, your environment is starting up. You can open it already – Wandtafel waits until everything is ready.",
    "st.running.pill": "Running", "st.running.title": "Your Wandtafel is running", "st.running.text": "Started at {since}. It rests after {idle} minutes without use; your data stays saved.",
    "st.stopping.pill": "Stopping", "st.stopping.title": "Your Wandtafel is being paused", "st.stopping.text": "It wasn't used for a while. Opening it starts it again.",
    "st.failed.pill": "Problem", "st.failed.title": "The last start ran into a problem", "st.failed.text": "Opening tries again. If it keeps failing, contact the people who run the platform.",
    "st.unknown.pill": "Unknown", "st.unknown.title": "The status isn't available right now", "st.unknown.text": "Opening works anyway.",
    "open.default": "Open Wandtafel", "open.first": "Create environment and open", "open.setup": "Set up now", "open.needsSetup": "Set up the AI provider and models first.", "open.opening": "Opening …",
    "open.expired": "That link had expired. Open Wandtafel again.", "ready.now": "All set – you can start.",
    "fact.env": "Environment", "fact.disk": "Storage", "fact.ai": "AI", "fact.month": "This month",
    "env.local": "This PC", "env.since": "Since {date}", "env.none": "Not created yet", "disk.reserved": "{size} reserved", "disk.used": "{used} of {total}", "disk.local": "On this PC",
    "ai.none": "Not connected", "month.value": "{time} · {calls}", "month.none": "Nothing yet", "calls.one": "1 AI call", "calls.n": "{n} AI calls",
    "setup.title": "Setup", "setup.sub.2": "Two steps and you're ready.", "setup.sub.1": "One more step and you're ready.",
    "setup.done.title": "Settings", "setup.done.sub": "Provider, models and voices – change them any time.",
    "step.provider": "Connect your AI provider", "step.models": "Choose the models", "step.voice": "Voices", change: "Change", close: "Close", details: "Details",
    "sum.provider": "{name} connected", "sum.provider.models": "{name} connected · {n} models available", "sum.provider.none": "No provider connected yet",
    "sum.models.none": "No models chosen yet", "sum.voice.on": "Natural voices (Azure AI Speech)", "sum.voice.off": "Browser voices",
    "provider.choose": "Choose an AI provider", "provider.hint.platform": "Wandtafel uses your own AI access. Keys and tokens are stored encrypted in the platform's Key Vault and only used for your AI calls – the app in the browser never sees them.",
    "provider.hint.local": "Wandtafel uses your own AI access. Keys and tokens are stored encrypted on this computer and only used for your AI calls – the app in the browser never sees them.",
    "provider.anthropic.d": "Claude with your API key, billed by use", "provider.github.d": "Models from your Copilot plan, with a personal token", "provider.foundry.d": "Models from your own Azure resource",
    "provider.anthropic.help": "Billed per token to your account on console.anthropic.com. A Claude.ai subscription does not include API use.",
    "provider.github.help": "Requests count against your Copilot plan's premium requests. Your organisation's Copilot policies apply.",
    "field.apikey": "API key", "field.token": "Fine-grained token", "field.endpoint": "Endpoint", "field.api": "API", "field.key": "Key", "field.key.ph": "Resource key",
    connect: "Connect", "github.device": "Sign in with GitHub", "github.how": "How to create the token",
    "github.how.1": "On GitHub, create a new token under Settings › Developer settings › Personal access tokens › Fine-grained tokens.",
    "github.how.2": "Repository access: “Public repositories” – no repository access is needed.", "github.how.3": "Account permissions: turn on “Copilot Requests” only.",
    "github.how.4": "Pick a short expiry, e.g. 30 days, and paste the token here.", "github.open": "Open the token page on GitHub",
    "github.code.pre": "Enter the code", "github.code.post": "at", "github.done": "Signed in.",
    "foundry.openai": "Azure OpenAI (chat completions)", "foundry.anthropic": "Claude in Foundry (Anthropic API)", "foundry.images": "The deployments can read images",
    "connect.checking": "Checking {name} …", "connect.ok": "{name} is connected.", "connect.ok.models": "{name} is connected · {n} models available.", "connect.disconnected": "{name} was disconnected.",
    "badge.active": "in use", "badge.saved": "saved", use: "Use", disconnect: "Disconnect",
    "models.hint": "Wandtafel asks at three levels. Choose a model for each; only “Default” is required. Levels without a model use the default model.",
    "tier.quick": "Quick", "tier.quick.d": "short checks and answers", "tier.default": "Default", "tier.default.d": "questions, quizzes, explanations", "tier.complex": "Thorough", "tier.complex.d": "whole lessons",
    "models.save": "Save models", "models.suggest": "Use suggestion", "models.saved": "Saved.", "models.nosuggest": "There's no suggestion for this provider; enter the names of your deployments.",
    "voice.on": "Natural voices from Azure AI Speech read the lessons, whichever AI provider you use. Choose the voice for each language in Wandtafel under Einstellungen › Stimme und Wiedergabe.",
    "voice.off": "Natural voices aren't set up on this platform yet. Wandtafel reads with your browser's voices.",
    "data.title": "Manage your data", "data.text": "Deletes your lessons, images, saved keys and model choices on this platform, and your personal environment. This can't be undone.",
    "data.delete": "Delete my data", "data.confirm": "Delete all your Wandtafel data, keys and settings on this platform?", "data.deleted": "Your data was deleted.",
    "err.not_granted": "The provider refused the key or token.", "err.rate_limited": "The service is busy. Try again in a minute.", "err.failed": "The provider could not be reached.", "err.forbidden": "You don't have the rights for this.",
    "admin.title": "Admin", "admin.refresh": "Refresh", "admin.asof": "As of {time} · refreshes every 30 seconds", "admin.load": "Load", "admin.costs": "Costs", "admin.people": "People", "admin.gateway": "Gateway",
    "health.ok": "All good – nothing to look at.", "health.users_unavailable": "Profiles could not be read: {detail}", "health.nodes_unavailable": "The nodes could not be queried (gateway permissions?).",
    "health.node_not_ready": "Node {detail} is not ready.", "health.node_cpu_high": "CPU load on {detail} above 85 %.", "health.node_memory_high": "Memory on {detail} above 85 % used.",
    "health.places_full": "All places are taken – more people have to wait.", "health.places_almost_full": "Only one place left.", "health.metrics_unavailable": "Metrics (metrics-server) are not available.",
    "health.container_failed": "The environment of {detail} failed.", "health.container_restarts": "The environment of {detail} keeps restarting.", "health.disk_almost_full": "The storage of {detail} is more than 80 % full.",
    "health.speech_off": "Natural voices are not set up.", "health.cost_over_budget": "The projection ({forecast}) is above the budget ({budget}).", "health.cost_unavailable": "Cost data is not available: {detail}",
    "tile.people": "People", "tile.people.s": "{signedIn} signed in · {active} active this month", "tile.env": "Environments", "tile.env.s": "running of {max} places · {disks} set up",
    "tile.cpu": "CPU", "tile.cpu.s": "{used} of {total} cores", "tile.mem": "Memory", "tile.mem.s": "{used} of {total}", "tile.ai": "AI calls", "tile.ai.s": "this month · {errors} errors · {time} running",
    "tile.cost": "Cost this month", "tile.cost.s": "Projection {forecast}", "tile.cost.sb": "Projection {forecast} · budget {budget}", "tile.cost.na": "not available", "tile.cost.nodata": "no data yet",
    "load.cpu": "CPU", "load.mem": "Memory", "load.places": "Places for environments", "load.places.v": "{used} of {max} taken", "load.node": "Node {name}", "load.nometrics": "No load values without metrics-server.",
    "cost.mtd": "So far", "cost.forecast": "Projection", "cost.budget": "Budget", "cost.daily": "Per day", "cost.services": "By service",
    "cost.note": "Azure Cost Management, data up to {date}, delayed by up to 24 hours. AI calls are not included.", "cost.stale": "Last known values; the refresh just failed.",
    "cost.reason.not_configured": "Cost query not set up (WT_COST_SCOPES).", "cost.reason.not_granted": "No permission: the gateway needs the role “Cost Management Reader”.",
    "cost.reason.rate_limited": "Cost Management is busy. Try again later.", "cost.reason.unavailable": "Cost Management could not be reached.",
    "cost.reason.no_data": "No cost data yet. Azure delivers it with a delay of up to 24 hours.",
    "people.person": "Person", "people.env": "Environment", "people.ai": "AI", "people.month": "This month", "people.disk": "Storage", "people.load": "Load", "people.cost": "Cost*", "people.active": "Last active",
    "people.empty": "Nobody has signed in yet.", "people.costnote": "* Estimate: this month's platform cost, split by how long each environment ran.", "people.signedin": "signed in", "people.calls": "{n} calls", "people.errors": "{n} errors",
    "env.ready": "Running", "env.starting": "Starting", "env.stopping": "Stopping", "env.failed": "Failed", "env.resting": "Resting", "env.new": "New",
    "gw.version": "Version", "gw.started": "Running since", "gw.requests": "Requests", "gw.errors": "Errors", "gw.signIns": "Sign-ins", "gw.memory": "Memory", "gw.idle": "Idle stop", "gw.idle.v": "after {n} minutes", "gw.speech": "Natural voices", yes: "yes", no: "no", since: "since start",
    "platform.name": "Platform AI", "provider.platform.d": "Included, with a daily limit. No key of your own needed", "platform.today": "Used today", "platform.use": "Use the platform AI", "platform.left": "Your share is per day and starts again at midnight (UTC).",
    "platform.limit": "You have reached your daily limit. It continues at midnight (UTC), or connect a provider of your own.", "platform.paused": "The platform's budget for this month is used up. You can keep learning with a provider of your own.",
    "platform.unknown": "Your usage is not available right now.", "platform.active": "You are using the platform AI.", "sum.platform": "Platform AI · {n}% used today", "sum.models.platform": "Set by the platform", "sum.rejected": "{name}: key refused",
    "own.note": "Once connected, your key is never shown again. You can only replace or delete it. While it is in use, all AI calls run on your account.", "own.rejected": "{name} refused your key. Replace it, delete it or switch to the platform AI. Wandtafel never switches by itself.",
    "own.rejected.only": "{name} refused your key. Replace it to keep learning.", "provider.hint.both": "Use the platform AI or your own access. Keys are stored encrypted in Key Vault; the platform shows them to nobody, not even you.", "badge.rejected": "refused", "replace": "Replace",
    "delete.key": "Delete", "health.platform_ai_no_key": "The platform AI is on, but its key is missing in Key Vault.", "health.platform_ai_paused": "The AI budget for this month is used up: the platform AI is paused.", "health.platform_ai_high": "More than 80% of this month's AI budget is used.",
    "gw.ai": "Platform AI", "gw.ai.v": "{used} of {max} this month, {day} per person and day",
    "signin.own": "Sign in", "signin.create": "New here? Create an account", "signin.team": "Team: sign in with Microsoft", "signin.access.own": "You create an account with your email address. After that, your access is approved once by hand.",
    "journey.1.t.own": "Create an account", "journey.1.d.own": "with your email address", "journey.2.t.own": "Wait for approval", "journey.2.d.own": "your access is checked once",
    "wait.sub": "Your account has been created.", "wait.pending.pill": "Waiting for approval", "wait.pending.title": "Your request has arrived", "wait.pending.text": "As soon as your access is approved, you set up your Wandtafel here. There's nothing else to do, just come back later.",
    "wait.declined.pill": "No access", "wait.declined.title": "Your access is not approved", "wait.declined.text": "You can't use Wandtafel at the moment. Ask the person who told you about it.", "wait.declined.delete": "Deletes everything the platform has stored about you. This can't be undone. Only an identifier without your name and email remains, so that your access stays blocked.",
    "wait.note": "Message (optional), for example who invited you", "wait.send": "Send message", "wait.sent": "Sent.", "wait.check": "Check status", "wait.same": "No change yet.",
    "wait.delete.title": "Delete the account on this platform", "wait.delete": "Delete account", "wait.delete.text": "Deletes your request and everything the platform has stored about you. This can't be undone. Your email sign-in remains; if you sign in again, a new request starts.",
    "wait.delete.confirm": "Delete your account and everything the platform has stored about you?",
    "req.title": "Requests", "req.none": "No open requests.", "req.approve": "Approve", "req.decline": "Decline", "req.block": "Block access", "req.again": "Approve after all", "req.when": "registered {when}", "req.declined": "Declined or blocked ({n})", "req.open": "{n} open requests",
    "req.open.one": "1 open request", "req.changed": "The list has changed.", "req.show": "Update the list", "err.conflict": "Someone else has already decided about this person. The list is now up to date.", "err.not_found": "This account no longer exists. The list is now up to date.", "err.generic": "That didn't work. Please try again later.",
    "req.approved.msg": "{name} now has access.", "req.declined.msg": "{name} has no access.", "req.block.confirm": "Block access for {name}? A running Wandtafel ends at once. The data stays, and you can approve the person again later.",
    never: "never", now: "just now",
  },
};
let lang = (() => {
  try { const v = localStorage.getItem("wt-lang"); if (v === "de" || v === "en") return v; } catch { /* storage off */ }
  return /^de\b/i.test(navigator.language || "") ? "de" : "en";
})();
const t = (key, vars = {}) => String(T[lang][key] ?? T.de[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
const locale = () => (lang === "de" ? "de-CH" : "en-GB");

function applyLang() {
  document.documentElement.lang = lang;
  for (const el of $$("[data-t]")) el.textContent = t(el.dataset.t);
  for (const el of $$("[data-t-ph]")) el.placeholder = t(el.dataset.tPh);
  for (const el of $$("[data-t-label]")) el.setAttribute("aria-label", t(el.dataset.tLabel));
  const b = $("#lang");
  b.textContent = lang === "de" ? "EN" : "DE";
  b.setAttribute("aria-label", t("lang.switch")); b.title = t("lang.switch");
}

// ---------------- Formatting ----------------
const num = (n, d = 0, min = d) => new Intl.NumberFormat(locale(), { maximumFractionDigits: d, minimumFractionDigits: min }).format(n);
const fmtDate = (v) => (v ? new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric" }).format(new Date(v)) : "–");
const fmtDateTime = (v) => (v ? new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(v)) : "–");
const fmtTime = (v) => (v ? new Intl.DateTimeFormat(locale(), { hour: "2-digit", minute: "2-digit" }).format(new Date(v)) : "–");
function fmtBytes(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "–";
  const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${num(n, i && n < 10 ? 1 : 0, 0)} ${u[i]}`;
}
function fmtMinutes(m) {
  m = Math.round(m || 0);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
function fmtMoney(n, cur) {
  if (n === null || n === undefined) return "–";
  if (!cur) return num(n, 2);
  try { return new Intl.NumberFormat(locale(), { style: "currency", currency: cur, maximumFractionDigits: n < 100 ? 2 : 0 }).format(n); }
  catch { return `${num(n, 2)} ${cur}`; }
}
function fmtAgo(ms) {
  if (!ms) return t("never");
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return t("now");
  const rtf = new Intl.RelativeTimeFormat(locale(), { numeric: "auto" });
  for (const [unit, sec] of [["day", 86400], ["hour", 3600], ["minute", 60]]) if (s >= sec) return rtf.format(-Math.floor(s / sec), unit);
  return t("now");
}
const calls = (n) => (n === 1 ? t("calls.one") : t("calls.n", { n: num(n) }));
const initials = (name) => (String(name).trim().split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?");

// Builds DOM nodes; strings become text nodes.
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k === "width") el.style.setProperty("width", v);
    else if (k === "height") el.style.setProperty("height", v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
function meter(ratio, { warn = 0.7, bad = 0.85 } = {}) {
  const r = Math.max(0, Math.min(1, ratio || 0));
  return h("div", { class: `meter${r >= bad ? " bad" : r >= warn ? " warn" : ""}`, role: "img", "aria-label": `${Math.round(r * 100)} %` }, h("span", { width: `${(r * 100).toFixed(1)}%` }));
}
const say = (el, text, kind = "") => { el.textContent = text; el.className = `msg ${kind}`.trim(); };

// ---------------- API ----------------
class SignedOut extends Error {}
const signUp = () => document.body.hasAttribute("data-sign-up"); // may people create an account themselves? (set by the gateway)
async function api(method, url, json) {
  const broken = (status, code) => Object.assign(new Error(t(`err.${code}`)), { status, code });
  let r;
  try { r = await fetch(url, { method, credentials: "same-origin", headers: { "x-wt": "1", ...(json ? { "content-type": "application/json" } : {}) }, body: json ? JSON.stringify(json) : undefined }); }
  catch { throw broken(0, "generic"); }
  let body = null; try { body = await r.json(); } catch { /* empty */ }
  if (r.status === 401) throw new SignedOut(body?.error?.message ?? "signed out");
  if (!r.ok) {
    const code = body?.error?.code;
    if (["forbidden", "conflict", "not_found"].includes(code)) throw broken(r.status, code);
    const known = ["not_granted", "rate_limited", "failed"].includes(code) ? code : "generic";
    throw Object.assign(broken(r.status, known), body?.error?.message ? { message: body.error.message } : {});
  }
  return body;
}
async function fail(e, el) {
  if (e instanceof SignedOut) { showSignIn(t("signin.expired")); return; }
  // Refused: the access may have changed meanwhile (blocked, no longer admin). Then the page shows the current state.
  if (e.status === 403 && S) {
    const before = JSON.stringify([S.access, S.admin]);
    try { render(await api("GET", "/api/portal/state")); if (JSON.stringify([S.access, S.admin]) !== before) return; }
    catch (x) { if (x instanceof SignedOut) return showSignIn(t("signin.expired")); }
  }
  if (el) say(el, e.message, "bad");
}

// ---------------- State ----------------
let S = null;
const ui = { view: "home", provider: null, open: new Set(), current: null, poll: null, adminTimer: null, overview: null, costs: null, costsAt: 0 };
const platform = () => !!S?.signOut;
const setupDone = () => !!(S?.provider && S?.models?.default);

function showSignIn(message = "") {
  S = null;
  stopPolling(); stopAdmin();
  for (const v of $$(".view")) v.hidden = v.id !== "v-signin";
  $("#me").hidden = true; $("#nav").hidden = true;
  $("#signin-own").hidden = !signUp();
  $("#signin-button").className = signUp() ? "btn ghost small" : "btn primary big";
  $("#signin-button span").dataset.t = signUp() ? "signin.team" : "signin.button";
  $("#signin-access").dataset.t = signUp() ? "signin.access.own" : "signin.access";
  for (const n of [1, 2]) for (const k of ["t", "d"]) $(`[data-t^="journey.${n}.${k}"]`).dataset.t = `journey.${n}.${k}${signUp() ? ".own" : ""}`;
  applyLang();
  say($("#signin-msg"), message, message ? "bad" : "");
  document.body.classList.remove("booting");
}

function show(view) {
  if (S?.access) view = "wait"; else if (view === "wait" || (view === "admin" && !S?.admin)) view = "home";
  const moved = ui.view !== view && !document.body.classList.contains("booting");
  ui.view = view;
  $("#v-signin").hidden = true;
  $("#v-wait").hidden = view !== "wait";
  $("#v-home").hidden = view !== "home";
  $("#v-admin").hidden = view !== "admin";
  for (const b of $$("#nav button")) { if (b.dataset.view === view) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
  if (location.hash !== (view === "admin" ? "#admin" : "")) history.replaceState(null, "", view === "admin" ? "#admin" : location.pathname);
  if (view === "admin") startAdmin(); else stopAdmin();
  // The view changed by itself (approved, blocked): what had the focus is gone.
  const active = document.activeElement;
  if (moved && (!active || active === document.body || !active.checkVisibility())) $(view === "wait" ? "#wait-title" : "#hello").focus();
}

function render(s) {
  S = s;
  const name = s.userName || (s.user === "local" ? t("local.user") : s.user) || "";
  $("#me").hidden = false;
  $("#me-name").textContent = name;
  $("#me-mail").textContent = s.userName && s.user && s.user !== s.userName ? s.user : "";
  $("#avatar").textContent = initials(name);
  $("#signout").hidden = !platform();
  $("#nav").hidden = !s.admin;
  showCount($("#nav-count"), s.requests);
  if (s.access) { stopPolling(); renderWait(); if (ui.access !== s.access) say($("#wait-msg"), ""); ui.access = s.access; if (ui.view !== "wait") show("wait"); return; }
  ui.access = null;
  if (ui.view === "wait" || (ui.view === "admin" && !s.admin)) show("home");
  renderHello(); renderStatus(); renderSetup();
}

function showCount(el, n) {
  el.hidden = !n; el.textContent = n || "";
  if (n) { el.setAttribute("role", "img"); el.setAttribute("aria-label", t(n === 1 ? "req.open.one" : "req.open", { n })); }
}

// ---------------- Waiting for approval ----------------
function renderWait() {
  const first = String(S.userName ?? "").trim().split(/\s+/)[0] ?? "", k = S.access === "declined" ? "declined" : "pending";
  $("#wait-hello").textContent = first ? t("hello.new", { name: first }) : t("hello.new.anon");
  $("#wait-sub").textContent = k === "pending" ? t("wait.sub") : "";
  $("#wait-status").dataset.tone = k === "pending" ? "accent" : "bad";
  $("#wait-pill").className = `pill ${k === "pending" ? "accent" : "bad"}`;
  for (const x of ["pill", "title", "text"]) $(`#wait-${x}`).textContent = t(`wait.${k}.${x}`);
  $("#wait-delete-text").textContent = t(k === "pending" ? "wait.delete.text" : "wait.declined.delete");
  $("#wait-form").hidden = k !== "pending";
  if (!ui.noteEdited) $("#wait-note").value = S.note ?? "";
}
async function checkAccess() {
  try {
    const before = S.access;
    render(await api("GET", "/api/portal/state"));
    if (S.access) say($("#wait-msg"), S.access === before ? t("wait.same") : "");
    else $("#open").focus();
  } catch (e) { fail(e, $("#wait-msg")); }
}
async function deleteAccount(question, msg) {
  if (!confirm(question)) return;
  try {
    const r = await api("DELETE", "/api/portal/account");
    if (r?.deleted) { ui.noteEdited = false; showSignIn(); say($("#signin-msg"), t("signin.deleted"), "ok"); }
    else { render(r); say(msg, t("data.deleted"), "ok"); }
  } catch (e) { fail(e, msg); }
}

// ---------------- Home ----------------
function renderHello() {
  const first = String(S.userName ?? "").trim().split(/\s+/)[0] ?? "";
  if (!platform()) { $("#hello").textContent = t("hello.local"); $("#hello-sub").textContent = t("hello.local.sub"); return; }
  if (!S.previousLogin) {
    $("#hello").textContent = first ? t("hello.new", { name: first }) : t("hello.new.anon");
    $("#hello-sub").textContent = setupDone() ? t("hello.new.ready") : t("hello.new.sub");
  } else {
    $("#hello").textContent = first ? t("hello.back", { name: first }) : t("hello.back.anon");
    $("#hello-sub").textContent = S.previousLogin ? t("hello.last", { when: fmtDateTime(S.previousLogin) }) : t("hello.sub");
  }
}

function envState() {
  const e = S.environment ?? { phase: "unknown" };
  if (e.phase === "local") return { key: "local", tone: "info" };
  if (!setupDone()) return e.disk || e.phase === "ready" ? { key: "needsSetup", tone: "warn" } : { key: "new", tone: "accent" };
  switch (e.phase) {
    case "ready": return { key: "running", tone: "ok" };
    case "starting": return { key: "starting", tone: "warn", busy: true };
    case "stopping": return { key: "stopping", tone: "info", busy: true };
    case "failed": return { key: "failed", tone: "bad" };
    case "absent": return e.disk ? { key: "resting", tone: "info" } : { key: "first", tone: "accent" };
    default: return { key: "unknown", tone: "" };
  }
}

function renderStatus() {
  const st = envState(), e = S.environment ?? {};
  const vars = { idle: e.idleMinutes ?? 30, since: fmtTime(e.startedAt) };
  $("#status").dataset.tone = st.tone;
  const pill = $("#st-pill");
  pill.textContent = t(`st.${st.key}.pill`);
  pill.className = `pill ${st.tone}${st.busy ? " pulse" : ""}`.trim();
  $("#st-title").textContent = t(`st.${st.key}.title`, vars);
  $("#st-text").textContent = t(`st.${st.key}.text`, vars);
  const open = $("#open");
  open.disabled = false;
  open.textContent = !setupDone() ? t("open.setup") : st.key === "first" ? t("open.first") : t("open.default");
  if ($("#open-msg").textContent === t("open.needsSetup")) say($("#open-msg"), "");

  // Facts
  const d = e.disk;
  $("#f-env").textContent = e.phase === "local" ? t("env.local") : d ? t("env.since", { date: fmtDate(d.createdAt) }) : t("env.none");
  const disk = $("#f-disk"); disk.replaceChildren();
  if (e.phase === "local") disk.textContent = t("disk.local");
  else if (d?.used !== undefined && d?.used !== null && d.total) disk.append(t("disk.used", { used: fmtBytes(d.used), total: fmtBytes(d.total) }), meter(d.used / d.total));
  else disk.textContent = d ? t("disk.reserved", { size: fmtBytes(d.capacity) }) : "–";
  const ai = $("#f-ai"); ai.replaceChildren();
  if (S.provider) ai.append(NAMES[S.provider], S.models?.default ? h("small", { class: "fine", text: ` · ${S.models.default}` }) : "");
  else ai.textContent = t("ai.none");
  $("#f-month").textContent = S.usage && (S.usage.minutes || S.usage.aiCalls) ? t("month.value", { time: fmtMinutes(S.usage.minutes), calls: calls(S.usage.aiCalls) }) : S.usage ? t("month.none") : "–";

  if (st.busy) startPolling(); else stopPolling();
}

// While the environment starts or stops: ask every 3 s, at most 80 times per busy phase, and not while the tab is hidden.
function startPolling() {
  if (ui.poll) return;
  ui.polls ??= 0;
  ui.poll = setTimeout(pollStep, 3000);
}
async function pollStep() {
  ui.poll = null;
  if (!S) return;
  if (document.hidden) { ui.poll = setTimeout(pollStep, 3000); return; }
  if (++ui.polls > 80) return;
  try { S.environment = await api("GET", "/api/portal/environment"); }
  catch (e) { if (e instanceof SignedOut) return fail(e); }
  renderStatus();
}
function stopPolling() { clearTimeout(ui.poll); ui.poll = null; ui.polls = 0; }

function stepStates() {
  const p = !!S.provider, m = !!S.models?.default;
  return { provider: p ? "done" : "current", models: m ? "done" : p ? "current" : "upcoming", voice: p && m ? "done" : "upcoming" };
}

function renderSetup() {
  const states = stepStates(), done = setupDone();
  if (S.provider === "platform") ui.open.delete("models"); // nothing to choose there
  const current = done ? null : states.provider === "current" ? "provider" : "models";
  if (current !== ui.current) { ui.open = new Set(current ? [current] : []); ui.current = current; }
  $("#setup-title").textContent = done ? t("setup.done.title") : t("setup.title");
  $("#setup-sub").textContent = done ? t("setup.done.sub") : states.provider === "current" ? t("setup.sub.2") : t("setup.sub.1");
  for (const [key, st] of Object.entries(states)) {
    const li = $(`#step-${key}`);
    li.className = `step ${st}${ui.open.has(key) ? " open" : ""}`;
    const tog = li.querySelector(".step-toggle");
    tog.textContent = ui.open.has(key) ? t("close") : key === "voice" ? t("details") : t("change");
    tog.setAttribute("aria-expanded", String(ui.open.has(key)));
  }

  // Step 1: provider
  const avail = S.available?.length;
  const plat = S.platformAi ?? null, percent = plat?.today === null ? "?" : Math.round((plat?.today ?? 0) * 100);
  $("#sum-provider").textContent = S.keyRejected ? t("sum.rejected", { name: NAMES[S.provider] }) : S.provider === "platform" ? t("sum.platform", { n: percent }) : S.provider ? (avail ? t("sum.provider.models", { name: NAMES[S.provider], n: avail }) : t("sum.provider", { name: NAMES[S.provider] })) : t("sum.provider.none");
  $("#provider-hint").textContent = plat ? t("provider.hint.both") : platform() ? t("provider.hint.platform") : t("provider.hint.local");
  $(".providers").classList.toggle("four", !!plat);
  $(".provider[data-p=platform]").hidden = !plat;
  if (!plat && ui.provider === "platform") ui.provider = null;
  $("#step-provider").classList.toggle("refused", !!S.keyRejected);
  selectProvider(ui.provider ?? S.provider ?? (plat ? "platform" : "anthropic"));
  if (plat) {
    $("#quota-v").textContent = `${percent} %`;
    $("#quota-meter").replaceChildren(meter(plat.today ?? 0, { warn: 0.8, bad: 1 }));
    $("#quota-text").textContent = t(plat.today === null ? "platform.unknown" : plat.paused ? "platform.paused" : plat.limitReached ? "platform.limit" : "platform.left");
    $("#platform-use").hidden = S.provider === "platform";
  }
  const note = $("#own-note");
  note.hidden = !platform();
  note.classList.toggle("bad", !!S.keyRejected);
  note.textContent = S.keyRejected ? t(plat ? "own.rejected" : "own.rejected.only", { name: NAMES[S.provider] }) : t("own.note");
  for (const b of $$(".provider")) {
    const p = b.dataset.p, badge = b.querySelector(".badge");
    const refused = !!S.keyRejected && S.provider === p;
    badge.hidden = p === "platform" ? S.provider !== p : !S.connected?.[p];
    badge.classList.toggle("bad", refused);
    badge.textContent = refused ? t("badge.rejected") : S.provider === p ? t("badge.active") : t("badge.saved");
    badge.classList.toggle("active", S.provider === p && !refused);
  }
  $("#gh-device-row").hidden = !S.githubDevice;
  if (S.foundry) { const f = $(".pane[data-p=foundry]"); f.endpoint.value = S.foundry.endpoint ?? ""; f.flavor.value = S.foundry.flavor ?? "openai"; f.images.checked = S.foundry.images !== false; }
  const list = $("#connected"); list.replaceChildren();
  for (const [p, on] of Object.entries(S.connected ?? {})) {
    if (!on) continue;
    const off = h("button", { type: "button", class: "btn ghost small", text: t("delete.key") });
    const swap = h("button", { type: "button", class: "btn ghost small", text: t("replace") });
    swap.onclick = () => { selectProvider(p); $(".pane.on input[name=secret]")?.focus(); };
    off.onclick = async () => { try { render(await api("POST", "/api/portal/disconnect", { provider: p })); say($("#connect-msg"), t("connect.disconnected", { name: NAMES[p] }), "ok"); keepFocus(); } catch (e) { fail(e, $("#connect-msg")); } };
    const use = S.provider !== p ? h("button", { type: "button", class: "btn small", text: t("use") }) : null;
    if (use) use.onclick = () => connect(p, {});
    list.append(h("li", {}, h("span", { class: "name" }, NAMES[p], h("small", { text: S.keyRejected && S.provider === p ? t("badge.rejected") : S.provider === p ? t("badge.active") : t("badge.saved") })), use, swap, off));
  }

  // Step 2: models
  const sm = TIERS.filter((x) => S.models?.[x]).map((x) => `${t(`tier.${x}`)}: ${S.models[x]}`);
  const fixed = S.provider === "platform";
  $("#step-models .step-toggle").hidden = fixed;
  $("#sum-models").textContent = fixed ? t("sum.models.platform") : sm.length ? sm.join(" · ") : t("sum.models.none");
  const dl = $("#model-list"); dl.replaceChildren();
  for (const m of S.available ?? []) dl.append(h("option", { value: m.id, label: m.name + (m.vision ? " · 🖼" : "") }));
  const f = $("#models"), sug = suggest(S.provider, S.available);
  for (const x of TIERS) f[x].value = S.models?.[x] || sug[x] || "";
  for (const el of f.elements) el.disabled = !S.provider || fixed;

  // Step 3: voices
  $("#sum-voice").textContent = S.speech?.enabled ? t("sum.voice.on") : t("sum.voice.off");
  $("#voice-text").textContent = S.speech?.enabled ? t("voice.on") : t("voice.off");
}

function selectProvider(p) {
  ui.provider = p;
  for (const b of $$(".provider")) b.setAttribute("aria-checked", String(b.dataset.p === p));
  for (const f of $$(".pane")) f.classList.toggle("on", f.dataset.p === p);
  $("#own-note").classList.toggle("off", p === "platform" && !S?.keyRejected);
}

function pick(models, ...patterns) {
  for (const p of patterns) { const m = models.find((x) => p.test(x.id)); if (m) return m.id; }
  return "";
}
// Suggests a model per level from what the provider offers.
function suggest(provider, models) {
  if (!models?.length) return {};
  if (provider === "anthropic") return { quick: pick(models, /haiku/), default: pick(models, /sonnet/), complex: pick(models, /opus/, /sonnet/) };
  if (provider === "github") return { quick: pick(models, /haiku/, /mini/, /flash/), default: pick(models, /sonnet/, /^gpt-5(?!.*mini)/), complex: pick(models, /opus/, /sonnet/, /^gpt-5(?!.*mini)/) };
  return {};
}

async function connect(provider, extra) {
  const msg = $("#connect-msg");
  say(msg, t("connect.checking", { name: NAMES[provider] }));
  try {
    const s = await api("POST", "/api/portal/connect", { provider, ...extra });
    ui.provider = provider;
    render(s);
    say(msg, s.available?.length ? t("connect.ok.models", { name: NAMES[provider], n: s.available.length }) : t("connect.ok", { name: NAMES[provider] }), "ok");
    keepFocus();
    if (!s.models?.default) $("#step-models").scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (e) { fail(e, msg); }
}

// After an action whose button is gone or rebuilt: the focus stays in the step, on the chosen provider.
function keepFocus() { if (!document.activeElement || document.activeElement === document.body) $(".provider[aria-checked=true]")?.focus(); }

async function usePlatformAi() {
  const msg = $("#connect-msg");
  try { ui.provider = "platform"; render(await api("POST", "/api/portal/platform-ai", {})); say(msg, t("platform.active"), "ok"); keepFocus(); } catch (e) { fail(e, msg); }
}

// ---------------- Admin ----------------
function startAdmin() {
  loadAdmin({ list: true });
  clearInterval(ui.adminTimer);
  ui.adminTimer = setInterval(() => { if (!document.hidden && ui.view === "admin") loadAdmin(); }, 30000);
}
function stopAdmin() { clearInterval(ui.adminTimer); ui.adminTimer = null; }

async function loadAdmin({ refreshCosts = false, list = refreshCosts } = {}) {
  const decided = ui.decided;
  try {
    const costsDue = refreshCosts || !ui.costs || Date.now() - ui.costsAt > 10 * 60 * 1000;
    const [o, c] = await Promise.all([
      api("GET", "/api/admin/overview"),
      costsDue ? api("GET", `/api/admin/costs${refreshCosts ? "?refresh=1" : ""}`).catch((e) => (e instanceof SignedOut ? Promise.reject(e) : { available: false, reason: "unavailable", message: e.message })) : ui.costs,
    ]);
    if (decided === ui.decided) ui.overview = o; // an answer from before the last decision is out of date
    if (costsDue) { ui.costs = c; ui.costsAt = Date.now(); }
    if (list) showRequests();
    renderAdmin();
  } catch (e) {
    if (e instanceof SignedOut || e.status === 403) return fail(e);
    $("#a-health").replaceChildren(h("div", { class: "item bad", text: e.message }));
  }
}

const nameOfPerson = (p) => p.name || p.email || p.id.slice(0, 8);
function blockButton(p) {
  const name = nameOfPerson(p), b = h("button", { type: "button", class: "btn ghost small block", "aria-label": `${t("req.block")}: ${name}`, text: t("req.block") });
  b.onclick = () => { if (confirm(t("req.block.confirm", { name }))) decide(p, "approved", "declined"); };
  return b;
}
// `from` is what the admin saw: the server refuses when another admin decided meanwhile.
async function decide(p, from, access) {
  if (ui.deciding) return;
  ui.deciding = true;
  const msg = $("#a-requests-msg");
  try {
    ui.overview = await api("POST", "/api/admin/access", { id: p.id, from, access });
    ui.decided = (ui.decided ?? 0) + 1;
    showRequests(); renderAdmin();
    say(msg, t(access === "approved" ? "req.approved.msg" : "req.declined.msg", { name: nameOfPerson(p) }), "ok");
    $("#a-requests-title").focus();
  } catch (e) {
    if (["conflict", "not_found"].includes(e.code)) { await loadAdmin({ list: true }); $("#a-requests-title").focus(); }
    await fail(e, msg);
  } finally { ui.deciding = false; }
}
// The list on screen changes only when the admin acts. Requests that come in or go meanwhile are announced below it:
// a list that moves by itself puts another person's button under the pointer.
function renderRequests(o) {
  $("#a-requests-card").hidden = !o.signUp && !o.declined.length;
  S.requests = o.requests.length;
  showCount($("#nav-count"), o.requests.length); showCount($("#a-requests-count"), o.requests.length);
  if (!ui.shown || !(ui.shown.requests.length + ui.shown.declined.length)) return showRequests();
  const key = (x) => JSON.stringify([x.requests, x.declined]);
  $("#a-requests-new").hidden = key(o) === key(ui.shown);
}
function showRequests() {
  const o = ui.shown = ui.overview;
  $("#a-requests-new").hidden = true;
  const button = (p, label, from, access, cls) => {
    const b = h("button", { type: "button", class: `btn ${cls}`, "aria-label": `${t(label)}: ${nameOfPerson(p)}`, text: t(label) });
    b.onclick = (ev) => { if (ev.detail <= 1) decide(p, from, access); }; // the second half of a double-click would hit the next person
    return b;
  };
  const row = (p, ...buttons) => h("li", {}, h("div", { class: "who" }, h("strong", { text: nameOfPerson(p) }),
    h("small", { text: [p.name && p.email, t("req.when", { when: fmtDateTime(p.createdAt) }), p.disk && t("disk.reserved", { size: fmtBytes(p.disk) })].filter(Boolean).join(" · ") }),
    p.note ? h("p", { text: p.note }) : null), h("div", { class: "row" }, ...buttons));
  $("#a-requests").replaceChildren(...(o.requests.length ? o.requests.map((p) => row(p, button(p, "req.approve", "pending", "approved", "primary"), button(p, "req.decline", "pending", "declined", "ghost"))) : [h("li", { class: "empty-state", text: t("req.none") })]));
  $("#a-declined").hidden = !o.declined.length;
  $("#a-declined-title").textContent = t("req.declined", { n: o.declined.length });
  $("#a-declined-list").replaceChildren(...o.declined.map((p) => row(p, button(p, "req.again", "declined", "approved", "ghost"))));
}

function renderAdmin() {
  const o = ui.overview, raw = ui.costs ?? { available: false, reason: "unavailable" };
  if (!o) return;
  // A new platform has no cost rows until Azure has billed its first usage (up to a day).
  const c = raw.available && !raw.dataThrough ? { available: false, reason: "no_data", budget: raw.budget } : raw;
  const reasonText = (x) => (T[lang][`cost.reason.${x.reason}`] ? t(`cost.reason.${x.reason}`) : x.message || x.reason);
  $("#a-asof").textContent = t("admin.asof", { time: new Intl.DateTimeFormat(locale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(o.asOf)) });
  const nameOf = (id) => { const p = o.people.find((x) => x.id === id); return p ? p.name || p.email || id.slice(0, 8) : id; };

  renderRequests(o);

  // Health
  const items = [...o.warnings];
  if (c.available && c.budget && c.forecast > c.budget) items.push({ level: "warn", code: "cost_over_budget" });
  if (!c.available && !["not_configured", "no_data"].includes(c.reason)) items.push({ level: "info", code: "cost_unavailable", detail: reasonText(c) });
  const order = { bad: 0, warn: 1, info: 2 };
  items.sort((a, b) => order[a.level] - order[b.level]);
  const health = $("#a-health"); health.replaceChildren();
  if (!items.some((w) => w.level !== "info")) health.append(h("div", { class: "item ok", text: t("health.ok") }));
  for (const w of items) {
    const detail = ["container_failed", "container_restarts", "disk_almost_full"].includes(w.code) ? nameOf(w.detail) : w.detail ?? "";
    health.append(h("div", { class: `item ${w.level}`, text: t(`health.${w.code}`, { detail, forecast: fmtMoney(c.forecast, c.currency), budget: fmtMoney(c.budget, c.currency) }) }));
  }

  // Tiles
  const nodes = o.nodes ?? [];
  const sum = (f) => nodes.reduce((n, x) => n + (f(x) ?? 0), 0);
  const cpuUsed = sum((x) => x.cpu.used), cpuAll = sum((x) => x.cpu.allocatable), memUsed = sum((x) => x.memory.used), memAll = sum((x) => x.memory.allocatable);
  const cpuR = o.metrics && cpuAll ? cpuUsed / cpuAll : null, memR = o.metrics && memAll ? memUsed / memAll : null;
  const tone = (r) => (r === null ? "" : r >= 0.85 ? "bad" : r >= 0.7 ? "warn" : "");
  const placesFull = o.places.max && o.places.used >= o.places.max;
  const tile = (k, v, s, cls = "") => h("div", { class: `tile ${cls}`.trim() }, h("span", { class: "k", text: k }), h("span", { class: "v", text: v }), h("span", { class: "s", text: s }));
  $("#a-tiles").replaceChildren(
    tile(t("tile.people"), num(o.totals.people), t("tile.people.s", { signedIn: o.totals.signedIn, active: o.totals.activeThisMonth })),
    tile(t("tile.env"), num(o.totals.running), t("tile.env.s", { max: o.places.max ?? "–", disks: o.totals.disks }), placesFull ? "warn" : ""),
    tile(t("tile.cpu"), cpuR === null ? "–" : `${num(cpuR * 100)} %`, cpuR === null ? t("load.nometrics") : t("tile.cpu.s", { used: num(cpuUsed / 1000, 1), total: num(cpuAll / 1000, 1) }), tone(cpuR)),
    tile(t("tile.mem"), memR === null ? "–" : `${num(memR * 100)} %`, memR === null ? t("load.nometrics") : t("tile.mem.s", { used: fmtBytes(memUsed), total: fmtBytes(memAll) }), tone(memR)),
    tile(t("tile.ai"), num(o.totals.aiCalls), t("tile.ai.s", { errors: num(o.totals.aiErrors), time: fmtMinutes(o.totals.minutes) }), o.totals.aiErrors > o.totals.aiCalls * 0.1 && o.totals.aiErrors > 3 ? "warn" : ""),
    tile(t("tile.cost"), c.available ? fmtMoney(c.monthToDate, c.currency) : "–",
      c.available ? (c.budget ? t("tile.cost.sb", { forecast: fmtMoney(c.forecast, c.currency), budget: fmtMoney(c.budget, c.currency) }) : t("tile.cost.s", { forecast: fmtMoney(c.forecast, c.currency) })) : c.reason === "no_data" ? t("tile.cost.nodata") : t("tile.cost.na"),
      c.available && c.budget && c.forecast > c.budget ? "warn" : ""),
  );

  // Load
  const gauge = (label, value, ratio) => h("div", { class: "gauge" }, h("div", { class: "top" }, h("span", { text: label }), h("span", { text: value })), meter(ratio));
  const load = $("#a-load"); load.replaceChildren();
  if (o.places.max) load.append(gauge(t("load.places"), t("load.places.v", { used: o.places.used, max: o.places.max }), o.places.used / o.places.max));
  for (const n of nodes) {
    load.append(h("p", { class: "fine", text: `${t("load.node", { name: n.name })}${n.version ? ` · ${n.version}` : ""}` }));
    if (n.cpu.used !== null) load.append(gauge(t("load.cpu"), `${num(n.cpu.used / 1000, 2)} / ${num(n.cpu.allocatable / 1000, 1)}`, n.cpu.used / n.cpu.allocatable));
    if (n.memory.used !== null) load.append(gauge(t("load.mem"), `${fmtBytes(n.memory.used)} / ${fmtBytes(n.memory.allocatable)}`, n.memory.used / n.memory.allocatable));
  }
  if (!o.metrics) load.append(h("p", { class: "note", text: t("load.nometrics") }));

  // Costs
  const costs = $("#a-costs"); costs.replaceChildren();
  if (!c.available) costs.append(h("p", { class: "empty-state", text: reasonText(c) }));
  else {
    costs.append(h("div", { class: "cost-head" },
      h("div", {}, h("small", { text: t("cost.mtd") }), h("strong", { text: fmtMoney(c.monthToDate, c.currency) })),
      h("div", {}, h("small", { text: t("cost.forecast") }), h("strong", { text: fmtMoney(c.forecast, c.currency) })),
      c.budget ? h("div", {}, h("small", { text: t("cost.budget") }), h("strong", { text: fmtMoney(c.budget, c.currency) })) : null));
    if (c.budget && c.forecast !== null) costs.append(meter(c.forecast / c.budget, { warn: 0.8, bad: 1 }));
    const max = Math.max(...c.daily.map((d) => d.cost ?? 0), 0.01);
    costs.append(h("p", { class: "fine", text: t("cost.daily") }), h("div", { class: "spark" }, c.daily.map((d) => h("span", {
      class: d.cost === null ? "empty" : "", height: d.cost === null ? null : `${Math.max(4, (d.cost / max) * 100)}%`, title: `${fmtDate(d.date)}: ${d.cost === null ? "–" : fmtMoney(d.cost, c.currency)}` }))));
    if (c.byService.length) costs.append(h("p", { class: "fine", text: t("cost.services") }), h("ul", { class: "services" }, c.byService.slice(0, 6).map((s) => h("li", {}, h("span", { text: s.service }), h("span", { text: fmtMoney(s.cost, c.currency) })))));
    costs.append(h("p", { class: "note", text: t("cost.note", { date: c.dataThrough ? fmtDate(c.dataThrough) : "–" }) }));
    if (c.stale) costs.append(h("p", { class: "note", text: t("cost.stale") }));
  }

  // People
  const table = $("#a-people"); table.replaceChildren();
  const share = c.available && o.totals.minutes > 0;
  $("#a-people-note").textContent = share && o.people.length ? t("people.costnote") : "";
  if (!o.people.length) table.append(h("tbody", {}, h("tr", {}, h("td", { class: "empty-state", text: t("people.empty") }))));
  else {
    const envTone = { ready: "ok", starting: "warn", stopping: "info", failed: "bad", resting: "info", new: "accent" };
    table.append(h("thead", {}, h("tr", {}, ["people.person", "people.env", "people.ai", "people.month", "people.disk", "people.load", ...(share ? ["people.cost"] : []), "people.active"].map((k) => h("th", { class: ["people.cost", "people.month"].includes(k) ? "num" : null, text: t(k) })))));
    table.append(h("tbody", {}, o.people.map((p) => h("tr", {},
      h("td", { class: "person" }, h("strong", {}, p.name || p.email || p.id.slice(0, 8), p.signedIn ? h("span", { class: "dot-on", title: t("people.signedin") }) : null), h("small", { text: p.email })),
      h("td", {}, h("span", { class: `pill ${envTone[p.environment] ?? ""}`, text: t(`env.${p.environment}`) }), p.startedAt && p.environment === "ready" ? h("small", { text: fmtTime(p.startedAt) }) : null),
      h("td", {}, p.provider ? NAMES[p.provider] : "–", p.model ? h("small", { text: p.model }) : null),
      h("td", { class: "num" }, fmtMinutes(p.month.minutes), h("small", { text: t("people.calls", { n: num(p.month.aiCalls) }) + (p.month.aiErrors ? ` · ${t("people.errors", { n: p.month.aiErrors })}` : "") })),
      h("td", {}, p.disk ? (p.disk.used !== null && p.disk.total ? [`${fmtBytes(p.disk.used)} / ${fmtBytes(p.disk.total)}`, meter(p.disk.used / p.disk.total, { warn: 0.7, bad: 0.8 })] : fmtBytes(p.disk.capacity)) : "–"),
      h("td", {}, p.cpu !== null ? `${num(p.cpu)} mCPU` : "–", p.memory !== null ? h("small", { text: fmtBytes(p.memory) + (p.memoryLimit ? ` / ${fmtBytes(p.memoryLimit)}` : "") }) : null),
      share ? h("td", { class: "num", text: `≈ ${fmtMoney((c.monthToDate * p.month.minutes) / o.totals.minutes, c.currency)}` }) : null,
      h("td", {}, fmtAgo(p.lastActive), h("small", { text: p.lastLogin ? fmtDateTime(p.lastLogin) : "" }), p.self ? null : blockButton(p)),
    ))));
  }

  // Gateway
  const g = o.gateway;
  const kv = (k, v) => h("div", {}, h("dt", { text: t(k) }), h("dd", { text: v }));
  $("#a-gateway").replaceChildren(
    kv("gw.version", g.version ?? "–"), kv("gw.started", `${fmtDateTime(g.startedAt)} (${fmtAgo(Date.parse(g.startedAt))})`),
    kv("gw.requests", `${num(g.requests)} ${t("since")}`), kv("gw.errors", num(g.errors)), kv("gw.signIns", `${num(g.signIns)} ${t("since")}`),
    kv("gw.memory", fmtBytes(g.memory)), kv("gw.idle", t("gw.idle.v", { n: g.idleMinutes })), kv("gw.speech", g.speech ? t("yes") : t("no")),
    ...(o.platformAi ? [kv("gw.ai", o.platformAi.monthUsd === null ? "–" : t("gw.ai.v", { used: fmtMoney(o.platformAi.monthUsd, "USD"), max: fmtMoney(o.platformAi.monthLimit, "USD"), day: fmtMoney(o.platformAi.dayLimit, "USD") }))] : []),
  );
  $("#foot-version").textContent = g.version ?? "";
}

// ---------------- Wiring ----------------
function wire() {
  $("#lang").onclick = () => {
    lang = lang === "de" ? "en" : "de";
    try { localStorage.setItem("wt-lang", lang); } catch { /* storage off */ }
    applyLang();
    say($("#wait-msg"), ""); say($("#a-requests-msg"), "");
    if (S) { render(S); if (ui.view === "admin" && ui.overview) { showRequests(); renderAdmin(); } }
  };
  for (const b of $$("#nav button")) b.onclick = () => show(b.dataset.view);
  for (const b of $$(".provider")) b.onclick = () => selectProvider(b.dataset.p);
  for (const b of $$(".step-toggle")) b.onclick = () => {
    const k = b.dataset.step;
    if (ui.open.has(k)) ui.open.delete(k); else ui.open.add(k);
    renderSetup();
  };
  for (const f of $$(".pane")) {
    f.onsubmit = (ev) => {
      ev.preventDefault();
      if (f.dataset.p === "platform") { usePlatformAi(); return; }
      const p = f.dataset.p, extra = { secret: f.secret?.value ?? "" };
      if (p === "foundry") extra.foundry = { endpoint: f.endpoint.value, flavor: f.flavor.value, images: f.images.checked };
      if (f.secret) f.secret.value = "";
      connect(p, extra);
    };
  }
  $("#gh-device").onclick = async () => {
    const st = $("#gh-device-state");
    try {
      const d = await api("POST", "/api/portal/github/device");
      st.replaceChildren(`${t("github.code.pre")} `, h("code", { text: d.userCode }), ` ${t("github.code.post")} `, h("a", { href: d.verificationUri, target: "_blank", rel: "noopener noreferrer", text: d.verificationUri }));
      const poll = setInterval(async () => {
        const s = await api("GET", "/api/portal/github/device").catch(() => null);
        if (s?.state === "done") { clearInterval(poll); st.textContent = t("github.done"); connect("github", {}); }
        else if (s?.state === "error") { clearInterval(poll); st.textContent = s.error; }
      }, 3000);
    } catch (e) { fail(e, st); }
  };
  $("#suggest").onclick = () => {
    const sug = suggest(S?.provider, S?.available);
    if (!sug.default) { say($("#models-msg"), t("models.nosuggest")); return; }
    for (const x of TIERS) if (sug[x]) $("#models")[x].value = sug[x];
  };
  $("#models").onsubmit = async (ev) => {
    ev.preventDefault();
    const before = setupDone(), f = ev.target, models = Object.fromEntries(TIERS.map((x) => [x, f[x].value.trim()]));
    try {
      render(await api("PUT", "/api/portal/profile", { models }));
      say($("#models-msg"), t("models.saved"), "ok");
      if (!before && setupDone()) { say($("#open-msg"), t("ready.now"), "ok"); $("#status").scrollIntoView({ behavior: "smooth", block: "start" }); $("#open").focus({ preventScroll: true }); }
    } catch (e) { fail(e, $("#models-msg")); }
  };
  $("#open").onclick = async () => {
    if (!setupDone()) {
      const step = $("#step-provider").classList.contains("current") ? "#step-provider" : "#step-models";
      $(step).scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => $(`${step} .pane.on input, ${step} input`)?.focus({ preventScroll: true }), 400);
      return;
    }
    const b = $("#open"), label = b.textContent;
    b.disabled = true; b.textContent = t("open.opening");
    try { const { url } = await api("POST", "/api/portal/launch"); location.href = url; }
    catch (e) { fail(e, $("#open-msg")); b.disabled = false; b.textContent = label; }
  };
  $("#delete").onclick = () => deleteAccount(t("data.confirm"), $("#delete-msg"));
  $("#wait-delete").onclick = () => deleteAccount(t("wait.delete.confirm"), $("#wait-msg"));
  $("#wait-check").onclick = checkAccess;
  $("#wait-note").oninput = () => { ui.noteEdited = true; };
  $("#wait-form").onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const s = await api("POST", "/api/portal/request", { note: $("#wait-note").value });
      ui.noteEdited = false; render(s);
      if (S.access === "pending") say($("#wait-msg"), t("wait.sent"), "ok");
    } catch (e) { fail(e, $("#wait-msg")); }
  };
  $("#a-requests-show").onclick = () => { showRequests(); $("#a-requests-title").focus(); };
  $("#a-refresh").onclick = () => loadAdmin({ refreshCosts: true });
  // Back from Wandtafel (or another tab): show the current status; the setup only when it changed elsewhere.
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || !S) return;
    try {
      const s = await api("GET", "/api/portal/state");
      const key = (x) => JSON.stringify([x.provider, x.models, x.connected, x.admin, x.keyRejected, x.platformAi, x.access, x.requests]);
      if (key(s) !== key(S)) render(s);
      else { S = s; if (!s.access) { renderHello(); renderStatus(); } }
    } catch (e) { if (e instanceof SignedOut) fail(e); }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  applyLang();
  wire();
  try {
    render(await api("GET", "/api/portal/state"));
    show(location.hash === "#admin" ? "admin" : "home");
  } catch (e) {
    if (e instanceof SignedOut) showSignIn();
    else { showSignIn(); say($("#signin-msg"), e.message, "bad"); }
  }
  document.body.classList.remove("booting");
  if (new URLSearchParams(location.search).has("expired")) { say($("#open-msg"), t("open.expired"), "bad"); history.replaceState(null, "", location.pathname + location.hash); }
});

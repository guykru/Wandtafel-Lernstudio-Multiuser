"""Bilder des Kinder-Modus «Pico» mit erfundenen Beispieldaten.
Aufruf: python3 tests/smoke/pico_bilder.py [Ausgabeordner]   (braucht Playwright und Chromium)"""
import json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from playwright.sync_api import sync_playwright
import readme_bilder as rb
from beispiel_daten import lesson, box, L

out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path("/tmp/pico")
out.mkdir(parents=True, exist_ok=True)

def key(front):  # wie cardKey in src/review.js (FNV-1a über den kleingeschriebenen Text)
    t = " ".join(front.lower().split()); h = 0x811c9dc5
    for ch in t: h ^= ord(ch); h = (h * 0x01000193) & 0xffffffff
    return "c_%08x" % h

def kid(id_, title, cards):
    steps = [{"title": title, "scene": {"elements": [box("a", 1, 1, title, colSpan=3)]}, "lines": [L(f"Heute geht es um: {title}.", ["a"], "a")]}]
    return lesson(id_, title, steps, [{"term": title, "hint": title}], cards, [])

BUTTERFLY = [("Was schlüpft aus dem Ei?", "Eine kleine Raupe"), ("Was macht die Raupe den ganzen Tag?", "Sie frisst Blätter und wächst"),
             ("Wie heisst die Hülle, in der sich die Raupe verwandelt?", "Die Puppe"), ("Was kommt am Schluss aus der Puppe?", "Ein Schmetterling")]
PLANETS = [("Welcher Planet ist der Sonne am nächsten?", "Merkur"), ("Auf welchem Planeten leben wir?", "Auf der Erde"), ("Welcher Planet hat grosse Ringe?", "Saturn")]
SKY = [("Warum ist der Himmel blau?", "Das Sonnenlicht wird in der Luft gestreut, blaues Licht am stärksten")]

def seed(age, extra=None, theme="chalk"):
    db = {}
    for l in (kid("schmetterling", "Vom Ei zum Schmetterling", BUTTERFLY), kid("planeten", "Unsere Planeten", PLANETS), kid("himmel", "Warum ist der Himmel blau?", SKY)):
        db[f"lessons/{l['id']}"] = {**l, "audience": "kids"}  # Lektionen für Kinder: nur solche fragt Pico (zehnte Prüfung)
    yesterday, later = "2026-12-05T09:00:00.000Z", "2026-12-20T09:00:00.000Z"
    db["progress/schmetterling"] = {"lessonId": "schmetterling", "seen": [0], "lastVisit": yesterday, "cards": {key(q): {"box": 1, "due": yesterday} for q, _ in BUTTERFLY[:3]}}
    db["progress/planeten"] = {"lessonId": "planeten", "seen": [0], "lastVisit": yesterday, "cards": {key(PLANETS[0][0]): {"box": 3, "due": later}, key(PLANETS[1][0]): {"box": 3, "due": later}, key(PLANETS[2][0]): {"box": 1, "due": yesterday}}}
    db["settings/main"] = {"autoPlay": False, "autoChosen": True, "profileAsk": False, "lastBackup": "2026-12-05T20:00:00.000Z", "calm": False, "voice": "off",
                           "kidsOn": True, "kidsAge": age, "purpose": "kids", "theme": theme, **(extra or {})}
    return db

FIX = "Math.random = (() => { let s = 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })(); const _D = Date; Date = class extends _D { constructor(...a) { super(...(a.length ? a : [_D.parse('2026-12-06T09:00:00Z')])); } static now() { return _D.parse('2026-12-06T09:00:00Z'); } };"

def boot(b, theme, age, vp, extra=None):
    page = b.new_page(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=2)
    page.add_init_script(FIX + "localStorage.setItem('wandtafel.theme', %s); window.__seed = %s;" % (json.dumps(theme), json.dumps(seed(age, extra, theme))) + rb.STUB)
    page.goto(rb.url); page.click('[data-act="kids-ask"]', timeout=15000); page.wait_for_selector("#pico-say"); page.wait_for_timeout(500)
    return page

def shot(page, name):
    page.evaluate("document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0)")
    p = out / f"{name}.png"; page.screenshot(path=str(p), full_page=True); print("bild", p.name)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/opt/pw-browsers/chromium" if pathlib.Path("/opt/pw-browsers/chromium").is_file() else None)
    for theme in ["chalk", "slate", "flexunite", "modern", "paper"]:
        page = boot(b, theme, "6-8", (1280, 900)); shot(page, f"{theme}-6-8-frage")
        if theme == "chalk":
            page.locator('[data-act="pico-choice"][data-right="false"]').first.click(); page.wait_for_timeout(200); shot(page, "chalk-6-8-falsch")
            page.locator('[data-act="pico-choice"][data-right="true"]').first.click(); page.wait_for_timeout(200); shot(page, "chalk-6-8-richtig")
            page.close(); page = boot(b, theme, "6-8", (390, 844)); shot(page, "chalk-6-8-handy")
        page.close()
    page = boot(b, "chalk", "9-12", (1280, 900)); page.fill("#pico-explain", "Ein Raupe kommt raus"); shot(page, "chalk-9-12-erklaeren")
    page.click('[data-act="pico-explain"]'); page.wait_for_timeout(200); shot(page, "chalk-9-12-vergleichen")
    page.click('[data-act="pico-yes"]'); page.click('[data-act="pico-next"]'); page.wait_for_timeout(200); shot(page, "chalk-9-12-pico-raet"); page.close()
    page = boot(b, "modern", "12-18", (1280, 900)); shot(page, "modern-12-18-spiegel-schaetzen")
    page.locator('[data-act="mirror-sure"]').nth(2).click(); page.click('[data-act="pico-explain"]'); page.click('[data-act="pico-notyet"]'); page.wait_for_timeout(200); shot(page, "modern-12-18-spiegel-sicher-falsch")
    for _ in range(8):
        if not page.locator('[data-act="pico-next"]').count(): break
        page.click('[data-act="pico-next"]')
        if page.locator('[data-act="mirror-sure"]').count(): page.locator('[data-act="mirror-sure"]').nth(1).click(); page.click('[data-act="pico-explain"]'); page.click('[data-act="pico-yes"]')
    page.wait_for_timeout(200); shot(page, "modern-12-18-spiegel-fertig"); page.close()
    page = boot(b, "paper", "6-8", (1280, 900), {"kidsLiteral": True, "kidsRead": True, "kidsShort": True}); shot(page, "paper-6-8-anpassungen"); page.close()
    page = boot(b, "paper", "9-12", (1280, 900))
    for _ in range(12):
        n = page.locator('[data-act="pico-yes"], [data-act="pico-disagree"], [data-act="pico-explain"], [data-act="pico-next"]').first
        if not n.count(): break
        n.click(); page.wait_for_timeout(120)
    page.locator("#pico-parents summary").click(); shot(page, "paper-9-12-fertig"); page.close()
    page = boot(b, "chalk", "6-8", (1280, 900)); page.goto(rb.url.replace("index.html", "index.html#profil")); page.wait_for_selector("#set-modes"); page.wait_for_timeout(400)
    page.locator("#set-learn").screenshot(path=str(out / "chalk-einstellungen.png")); print("bild chalk-einstellungen.png")
    page.locator("nav.topbar").screenshot(path=str(out / "chalk-kopfzeile.png")); print("bild chalk-kopfzeile.png")
    b.close()
rb.srv.shutdown()

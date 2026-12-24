"""Erzeugt die Bildschirmfotos für das README (docs/bilder/) mit Beispieldaten.
Aufruf: python3 tests/smoke/readme_bilder.py [Ausgabeordner]   (braucht Playwright und Chrome)"""
import json, sys, threading, http.server, functools, pathlib
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from beispiel_daten import all_data

root = pathlib.Path(__file__).resolve().parents[2]
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / "docs" / "bilder"
out.mkdir(parents=True, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/index.html"

STUB = """
(() => {
  const data = new Map(Object.entries(window.__seed)); const subs = [];
  const snapDoc = (p) => ({ id: p.split('/').pop(), exists: data.has(p), data: () => data.get(p), metadata: {} });
  const coll = (name) => { const depth = name.split('/').length + 1;
    const read = () => { const docs = [...data.keys()].filter(k => k.startsWith(name + '/') && k.split('/').length === depth).sort().map(snapDoc); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: {} }; };
    return { path: name, get: async () => read(), doc: (id) => docRef(name + '/' + id),
      onSnapshot: (cb) => { const f = () => cb(read()); subs.push(f); setTimeout(f, 0); return () => {}; } }; };
  const fire = () => subs.forEach(f => setTimeout(f, 0));
  const docRef = (p) => ({ id: p.split('/').pop(), path: p, get: async () => snapDoc(p),
    set: async (v) => { data.set(p, JSON.parse(JSON.stringify(v))); fire(); },
    update: async (v) => { data.set(p, { ...data.get(p), ...v }); fire(); }, delete: async () => { data.delete(p); fire(); } });
  const db = { doc: docRef, collection: coll };
  const sample = async (input) => { const t = typeof input === 'string' ? input : JSON.stringify(input);
    return { text: window.__answer(t), truncated: false }; };
  window.__answer = () => 'Ein Host Pool ist eine Gruppe gleichartiger Session Hosts. Er entspricht deiner Delivery Group bei Citrix.';
  let lineCb = () => {}; let stop = false;
  const tts = { onLine(cb) { lineCb = cb; }, onState() {}, stop() { stop = true; }, pause() {}, resume() {},
    async speak(lines) { stop = false; for (const l of lines) { if (stop) break; lineCb({ line: 0, id: l.id }); await new Promise(r => setTimeout(r, 900)); } } };
  const caps = { db, sample, tts };
  window.__db = data;
  window.claude = { use: async (n) => caps[n] ?? null };
})();
"""

def boot(b, vp=(1280, 900), theme="chalk", seed=None, extra=""):
    page = b.new_page(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=1)
    page.add_init_script("localStorage.setItem('wandtafel.theme', %s); window.__seed = %s;" % (json.dumps(theme), json.dumps(seed or all_data())) + STUB + extra)
    page.goto(url); page.wait_for_selector("svg.map .node", timeout=15000); page.wait_for_timeout(800)
    return page

def shot(page, name, full=False, el=None):
    p = out / f"{name}.png"
    (page.locator(el).first.screenshot(path=str(p)) if el else page.screenshot(path=str(p), full_page=full))
    print("bild", p.name)


def lesson(b, lid="fslogix", step=1, theme="chalk", vp=(1280, 900), settings=None, extra=""):
    seed = all_data()
    if settings: seed["settings/main"] = {**seed["settings/main"], **settings}
    page = boot(b, vp, theme, seed, extra)
    page.locator("svg.map .node", has_text=seed["lessons/" + lid]["title"].split()[0]).first.click()
    page.wait_for_selector("svg.board [data-el]", state="attached")
    page.wait_for_timeout(2000)
    for _ in range(3):
        page.evaluate("document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0)")
        page.keyboard.press(str(step)); page.wait_for_timeout(700)
        if f"Schritt {step} /" in page.inner_text("#view"): break
    page.click('[data-act="play"]')
    page.wait_for_timeout(6000)
    if page.locator('[data-act="where-close"]').first.is_visible(): page.locator('[data-act="where-close"]').first.click()
    page.evaluate("document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0)"); page.wait_for_timeout(300)
    return page

def tab(page, name, offset=330):
    t = page.get_by_role("tab", name=name); t.click(); page.wait_for_timeout(600)
    page.evaluate("(o) => { const r = document.querySelector('[role=tablist]').getBoundingClientRect(); window.scrollBy(0, r.top - o); }", offset)
    page.wait_for_timeout(500)

def more(page):
    page.click('#lesson-more summary'); page.wait_for_timeout(600)

SCENES = {}
def scene(f): SCENES[f.__name__] = f; return f

@scene
def wandtafel(b):
    page = boot(b); shot(page, "wandtafel")
@scene
def wandtafel_unten(b):
    page = boot(b); page.evaluate("() => { const r = document.querySelector('svg.map').getBoundingClientRect(); window.scrollBy(0, r.bottom - 60); }"); page.wait_for_timeout(500); shot(page, "wandtafel-unten")
@scene
def wandtafel_liste(b):
    page = boot(b); page.click('[data-act="list-view"]'); page.wait_for_timeout(700); shot(page, "wandtafel-liste")
@scene
def poster(b):
    page = boot(b); page.click('[data-act="poster"]'); page.wait_for_timeout(1200); shot(page, "poster")
@scene
def schnellsuche(b):
    page = lesson(b, step=1); page.keyboard.press("Control+k"); page.keyboard.type("Cloud"); page.wait_for_timeout(700); shot(page, "schnellsuche")
@scene
def anleitung(b):
    page = boot(b); page.click('[data-act="intro"]'); page.wait_for_timeout(700); shot(page, "anleitung")
@scene
def lektion(b):
    page = lesson(b, vp=(1280, 1180)); shot(page, "lektion")
@scene
def menue_mehr(b):
    page = lesson(b); more(page); shot(page, "menue-mehr")
@scene
def befehle(b):
    page = lesson(b, step=2); tab(page, "Befehle"); shot(page, "befehle")
@scene
def ausprobieren(b):
    page = lesson(b, step=3); tab(page, "Ausprobieren"); shot(page, "ausprobieren")
@scene
def fragen(b):
    page = lesson(b, "avd", 1); tab(page, "Fragen und Notizen"); page.fill("#ask-input", "Was ist ein Host Pool?"); page.click('[data-act="ask-send"]')
    page.wait_for_selector(".note .answer"); page.wait_for_timeout(800); page.locator(".note .answer").first.scroll_into_view_if_needed(); shot(page, "fragen")
@scene
def karteikarten(b):
    page = lesson(b); page.evaluate("location.hash = '#karten'"); page.wait_for_timeout(800); shot(page, "karteikarten")
@scene
def karteikarten_lernen(b):
    page = lesson(b, settings={"purpose": "learn"}); page.evaluate("location.hash = '#karten'"); page.wait_for_timeout(900)
    b2 = page.get_by_role("button", name="Antwort zeigen")
    if b2.count(): b2.first.click(); page.wait_for_timeout(500)
    shot(page, "karteikarten-lernen")
@scene
def einstellungen(b):
    seed = all_data(); seed["settings/main"]["textSize"] = "large"  # zeigt «Geändert … Zurücksetzen»
    page = boot(b, seed=seed); page.evaluate("location.hash = '#profil'"); page.wait_for_selector("#set-theme"); page.wait_for_timeout(800); shot(page, "einstellungen")
@scene
def ueben(b):
    page = lesson(b, settings={"purpose": "learn"}); tab(page, "Üben"); shot(page, "ueben")
@scene
def handy(b):
    page = lesson(b, vp=(390, 844)); shot(page, "handy-lektion")
    page2 = boot(b, (390, 844)); shot(page2, "handy-wandtafel")
@scene
def designs(b):
    for t in ["chalk", "slate", "flexunite", "modern", "paper"]:
        page = lesson(b, theme=t, settings={"theme": t}); shot(page, f"design-{t}"); page.close()
@scene
def fragebogen(b):
    seed = all_data(); seed["settings/main"]["profileAsk"] = True
    page = boot(b, seed=seed); shot(page, "fragebogen-einladung")
    page.click('[data-act="profile-invite-start"]'); page.wait_for_timeout(800); shot(page, "fragebogen")
@scene
def zeichnen(b):
    page = lesson(b); more(page); page.get_by_role("button", name="Zeichnen").first.click(); page.wait_for_timeout(600)
    box = page.locator("svg.board").bounding_box(); x, y = box["x"] + 200, box["y"] + 300
    page.mouse.move(x, y); page.mouse.down()
    for i in range(30): page.mouse.move(x + i * 8, y + (i % 10) * 3)
    page.mouse.up(); page.wait_for_timeout(400); shot(page, "zeichnen")
@scene
def anders_erklaeren(b):
    page = lesson(b); page.click('[data-act="other-menu"]'); page.wait_for_timeout(600); shot(page, "anders-erklaeren")
@scene
def wo_bin_ich(b):
    page = lesson(b, step=2); page.click('[data-act="where"]'); page.wait_for_timeout(1500)
    page.evaluate("() => { const r = document.getElementById('where-mini').getBoundingClientRect(); window.scrollBy(0, Math.max(0, r.bottom - (innerHeight - 200))); }"); page.wait_for_timeout(500); shot(page, "wo-bin-ich")
@scene
def quellen(b):
    page = lesson(b, vp=(1280, 2000)); page.locator("#sources > summary").first.click(); page.wait_for_timeout(500)
    ex = page.locator(".src-excluded summary").first
    if ex.count(): ex.click(); page.wait_for_timeout(300)
    page.evaluate("window.scrollTo(0, 0)"); page.wait_for_timeout(300)
    bottom = page.evaluate("() => Math.max(...[...document.querySelectorAll('#sources *')].map(e => e.getBoundingClientRect().bottom))")
    page.screenshot(path=str(out / "quellen.png"), clip={"x": 106, "y": 0, "width": 1068, "height": bottom + 30}, full_page=True); print("bild quellen.png")
@scene
def spickzettel(b):
    page = lesson(b); more(page); page.click('[data-act="sheet"]'); page.wait_for_timeout(900)
    page.evaluate("() => { const r = document.querySelector('[data-act=sheet-print]').getBoundingClientRect(); window.scrollBy(0, r.top - 40); }"); page.wait_for_timeout(400); shot(page, "spickzettel")

def finish():
    """Fünf Designs zu einem Bild, Einzelbilder weg; alle Bilder auf 256 Farben (kleinere Dateien). Braucht Pillow."""
    try: from PIL import Image
    except ImportError: print("Pillow fehlt: Bilder bleiben unverkleinert"); return
    ts = ["chalk", "slate", "flexunite", "modern", "paper"]
    if all((out / f"design-{t}.png").exists() for t in ts):
        W, H = 640, 450; sheet = Image.new("RGB", (W * 3, H * 2), (30, 40, 35))
        for k, t in enumerate(ts):
            sheet.paste(Image.open(out / f"design-{t}.png").resize((W, H)), ((k % 3) * W, (k // 3) * H)); (out / f"design-{t}.png").unlink()
        sheet.save(out / "designs.png")
    for f in out.glob("*.png"):
        Image.open(f).convert("RGB").quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(f, optimize=True)

if __name__ == "__main__":
    only = sys.argv[2:]
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", headless=True)
        for name, f in SCENES.items():
            if only and name not in only: continue
            try: f(b)
            except Exception as e: print("FEHLER", name, str(e).splitlines()[0])
        b.close()
    finish()

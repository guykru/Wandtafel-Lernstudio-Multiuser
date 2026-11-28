import json, threading, http.server, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[2]
PNG = pathlib.Path("/tmp/desktop-5-profil.png").read_bytes()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(root), **k)
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.startswith("/_blob/"):
            self.send_response(200); self.send_header("Content-Type", "image/png"); self.send_header("Content-Length", str(len(PNG))); self.end_headers(); self.wfile.write(PNG); return
        super().do_GET()
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
base = json.loads((pathlib.Path(__file__).parent / "lesson.json").read_text())
shot = {"title": "Profil-Ansicht der Lern-App", "topic": "Profil", "cloud": False, "steps": [
 {"title": "Was du siehst", "image": {"index": 0, "alt": "Profil-Ansicht", "spots": [
   {"id": "s1", "x": 7.5, "y": 17.5, "w": 47, "h": 6, "label": "Dein Vorwissen", "text": "Hier steht, was du schon kannst. Die App erklärt dann über Vergleiche.", "next": False},
   {"id": "s2", "x": 7.5, "y": 31, "w": 47, "h": 5, "label": "Standardstimme", "text": "Welche Stimme vorliest.", "next": False},
   {"id": "s3", "x": 7.5, "y": 49.5, "w": 47, "h": 5, "label": "Speichern", "text": "Übernimmt die Einstellungen.", "next": False},
   {"id": "s4", "x": 7.5, "y": 66, "w": 85, "h": 18, "label": "In diesem Fenster", "text": "Zeigt, welche Funktionen verfügbar sind.", "next": False}]},
  "lines": [{"text": "Oben stellst du dein Vorwissen ein.", "language": "de", "reveal": ["s1"]}, {"text": "Darunter wählst du die Stimme.", "language": "de", "reveal": ["s2"]}, {"text": "Unten siehst du den Status.", "language": "de", "reveal": ["s4"]}]},
 *base["steps"][:3]], "terms": [{"term": "Dein Vorwissen", "hint": ""}], "cards": [], "next": []}
STUB = """
(() => { const data = new Map(); const subs = [];
  const snapDoc = (p) => ({ id: p.split('/').pop(), exists: data.has(p), data: () => data.get(p), metadata: {} });
  const coll = (name) => { const depth = name.split('/').length + 1;
    const read = () => { const docs = [...data.keys()].filter(k => k.startsWith(name + '/') && k.split('/').length === depth).sort().map(snapDoc); return { docs }; };
    return { get: async () => read(), doc: (id) => docRef(name + '/' + id), onSnapshot: (cb) => { const f = () => cb(read()); subs.push(f); setTimeout(f, 0); return () => {}; } }; };
  const fire = () => subs.forEach(f => setTimeout(f, 0));
  const docRef = (p) => ({ get: async () => snapDoc(p), set: async (v) => { data.set(p, JSON.parse(JSON.stringify(v))); fire(); }, update: async (v) => { data.set(p, { ...data.get(p), ...v }); fire(); }, delete: async () => { data.delete(p); fire(); } });
  const sample = async (input, opts) => { window.__img = (opts && opts.images || []).length; return { text: window.__shot, truncated: false }; };
  sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 5, maxInputBytes: 2e7, mediaTypes: ['image/png','image/jpeg','image/webp'] } });
  let n = 0; const assets = { upload: async () => ({ id: 'asset00' + (++n), url: '/_blob/asset00' + n }), delete: async () => {}, list: async () => ({ assets: [] }) };
  const caps = { db: { doc: docRef, collection: coll }, sample, assets };
  window.claude = { use: async (n) => caps[n] ?? null }; })();
"""
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    page = b.new_page(viewport={"width": 1200, "height": 900})
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("window.__shot = " + json.dumps(json.dumps(shot)) + ";" + STUB)
    page.goto(url); page.wait_for_selector("#new-topic")
    page.click("details summary")
    page.set_input_files("#new-images", "/tmp/desktop-5-profil.png")
    page.wait_for_selector("#image-list .img-hold")
    page.screenshot(path="/tmp/img-1-form.png")
    page.click("#new-form button[type=submit]")
    page.wait_for_selector(".shot img"); page.wait_for_timeout(2500)
    page.screenshot(path="/tmp/img-2-step.png", full_page=True)
    page.click('.shot [data-spot="s2"]'); page.wait_for_timeout(300)
    info = page.inner_text(".spotinfo")
    page.click('[data-act="edit-spots"]'); page.wait_for_selector(".spot-edit")
    page.locator(".spot-edit").nth(0).scroll_into_view_if_needed()
    box = page.locator(".spot-edit").nth(0).bounding_box()
    page.mouse.move(box["x"] + 30, box["y"] + 15); page.mouse.down(); page.mouse.move(box["x"] + 130, box["y"] + 65, steps=5); page.mouse.up()
    page.wait_for_timeout(300)
    page.screenshot(path="/tmp/img-3-edit.png", full_page=True)
    moved = page.evaluate("document.querySelector('.spot-edit').style.left + ' ' + document.querySelector('.spot-edit').style.top")
    page.click('[data-act="spots-save"]'); page.wait_for_selector(".shot button.spot")
    saved = page.evaluate("document.querySelector('.shot button.spot').style.left")
    print("images sent:", page.evaluate("window.__img"), "| info:", info.replace("\n", " / "), "| moved to:", moved, "| saved left:", saved)
    b.close()
print("errors:", errors)

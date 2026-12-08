import json, sys, threading, http.server, functools, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[2]
lesson = (pathlib.Path(__file__).parent / "lesson.json").read_text()
Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root))
class Quiet(Handler.func):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/index.html"
STUB = """
(() => {
  const data = new Map(); const subs = [];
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
  const sample = async (input) => { window.__prompts = (window.__prompts || []).concat([input]);
    if (input.includes('Frage:')) return { text: 'Ein Host Pool ist eine Gruppe gleichartiger Session Hosts, vergleichbar mit deiner Delivery Group.', truncated: false };
    return { text: window.__lesson, truncated: false }; };
  const caps = { db, sample };
  window.__db = data;
  window.claude = { use: async (n) => caps[n] ?? null };
})();
"""
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    for name, vp in (("desktop", {"width": 1200, "height": 900}), ("phone", {"width": 390, "height": 800})):
        page = b.new_page(viewport=vp)
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("window.__lesson = " + json.dumps(lesson) + ";" + STUB)
        page.goto(url); page.wait_for_selector("#new-topic")
        page.screenshot(path=f"/tmp/{name}-1-empty.png")
        page.fill("#new-topic", "Azure Virtual Desktop"); page.click("#new-form button[type=submit]")
        page.wait_for_selector("svg.board [data-el]")
        page.wait_for_timeout(2500)
        page.screenshot(path=f"/tmp/{name}-2a-pointing.png")
        page.wait_for_timeout(6500)
        page.screenshot(path=f"/tmp/{name}-2-lesson.png", full_page=True)
        page.click('[data-act="next"]'); page.wait_for_timeout(6000)
        page.screenshot(path=f"/tmp/{name}-3-window.png", full_page=True)
        page.fill("#ask-input", "Was ist ein Host Pool?"); page.click('[data-act="ask-send"]'); page.wait_for_selector(".note .answer")
        page.click(".chips .chip"); page.wait_for_timeout(1500)
        page.click('a[href="#karte"]'); page.wait_for_selector("svg.map .node")
        page.wait_for_timeout(500)
        page.screenshot(path=f"/tmp/{name}-4-map.png", full_page=True)
        page.click('a[href="#lektion"]'); page.wait_for_selector("svg.board"); page.click('a[href="#karten"]'); page.wait_for_timeout(400)
        page.screenshot(path=f"/tmp/{name}-6-quiz.png", full_page=True)
        page.click('a[href="#profil"]'); page.wait_for_selector("#status"); page.wait_for_timeout(300)
        page.screenshot(path=f"/tmp/{name}-5-profil.png", full_page=True)
        over = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        print(name, "horizontal overflow:", over, "| lessons:", page.evaluate("[...window.__db.keys()].filter(k=>k.startsWith('lessons/')).length"))
        page.close()
    b.close()
print("errors:", errors)

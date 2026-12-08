// Erzählmodus mit Bewegung (story): Kreidestrich der Pfeile im Satztakt, Zeiger als aktives Kreidestück, fliegendes Wort.
// Die Kamera (Hineinzoomen auf das Element) ist seit 30.11.2026 entfernt: sie schnitt Elemente am Rand ab und war nicht nötig.
// Hier werden nur Klassen und Stile gesetzt; ob sich etwas bewegt, entscheidet das CSS (nie bei «Ruhiger Darstellung»
// oder «Bewegung reduzieren» – dann gilt ohnehin calm).
import { BOARD, atLength, arrowLength, strokeGeom } from "./scene.js";

const NS = "http://www.w3.org/2000/svg";
const FLY_MS = 650;         // so lange fliegt ein Wort (styles.css: .narr-fly)
const byId = (svg, id) => [...svg.querySelectorAll("[data-el]")].find((n) => n.getAttribute("data-el") === id) ?? null;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// chalk(): Einstellung «Bewegung der Kreide»: "soft" (gerader Weg, Dauer nach Weglänge) oder "arc" (hebt im Bogen ab).
// Winkel, der «deg» entspricht und am nächsten bei «prev» liegt (beide in Grad; prev null: deg selbst).
export function nearestAngle(prev, deg) {
  if (prev === null || prev === undefined) return deg;
  const diff = ((((deg - prev) % 360) + 540) % 360) - 180;
  return prev + diff;
}

// now: Uhr in ms (für Tests); Fahrten der Kreide laufen wie ihr CSS-Übergang nach der Uhrzeit.
export function createMotion({ svg, textEl, chalk = () => "soft", now = () => Date.now() }) {
  const doc = svg.ownerDocument, win = doc.defaultView;
  let plan = null, on = false, boxes = new Map(), flies = [];
  let at = null; // wo die Kreide zuletzt stand (für Dauer und Bogen der nächsten Fahrt)
  let hopFrozen = null, hopTimer = null; // { to, rest }: Ziel und Restzeit einer in der Pause angehaltenen Fahrt zu einem Kasten
  // Wo die Kreide im laufenden Übergang gerade wirklich steht (nur im Browser; die Test-DOM kennt keine Stilberechnung).
  const measured = (ptr) => { try { const t = win?.getComputedStyle?.(ptr)?.transform; if (!t || t === "none" || typeof win.DOMMatrixReadOnly !== "function") return null; const m = new win.DOMMatrixReadOnly(t); return Number.isFinite(m.e) && Number.isFinite(m.f) ? [m.e, m.f] : null; } catch { return null; } };
  let trip = null; // laufende Fahrt { from, to, t0, ms }: bei einer Umkehr unterwegs zählt der wirkliche Standort
  // CSS «ease-out» = cubic-bezier(0, 0, .58, 1): Fortschritt zur Zeit t (0 bis 1).
  const easeOut = (t) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const s = (lo + hi) / 2; if (3 * (1 - s) * s * s * 0.58 + s * s * s < t) lo = s; else hi = s; } const s = (lo + hi) / 2; return 3 * (1 - s) * s * s + s * s * s; };
  const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const whereNow = () => { if (!trip || !at) return at; const t = (now() - trip.t0) / trip.ms; if (!(t < 1)) return at; const k = inOut(Math.max(0, t)); return [trip.from[0] + (trip.to[0] - trip.from[0]) * k, trip.from[1] + (trip.to[1] - trip.from[1]) * k]; };
  const spot = (ptr) => { const m = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/.exec(ptr.getAttribute("transform") ?? ""); return m ? [Number(m[1]), Number(m[2])] : null; };
  let trace = null, taps = [], going = null, frozen = null; // going: laufende Fahrt auf einem Pfeil; frozen: in der Pause angehalten
  // Wo die Beschriftung eines Elements auf dem Bildschirm steht.
  function landing(id) {
    const b = boxes.get(id), r = svg.getBoundingClientRect?.();
    if (!b || !r || !r.width) return null;
    const T = b.type === "group" && b.title?.text ? b.title : null; // Rahmen: das Wort landet bei seiner Beschriftung (linksbündig, scene.js)
    const cx = (T ? T.x + Math.min(T.room, T.text.length * 9) / 2 : b.x + b.w / 2) / BOARD.w, cy = (T ? T.y : b.type === "group" ? b.y + 24 : b.y + b.h / 2) / BOARD.h;
    return { x: r.left + r.width * cx, y: r.top + r.height * cy, size: 24 * (r.width / BOARD.w) };
  }
  function land() { for (const f of flies.splice(0)) { win?.clearTimeout(f.timer); f.node.remove(); for (const s of f.spans) s.classList.remove("flying"); } }
  // Das gesprochene Wort fliegt aus dem Erklärtext zur Beschriftung. Ist der Text nicht sichtbar, entfällt der Flug.
  function fly(id, k) {
    const link = plan.lines[k]?.links.find((l) => l.id === id), g = byId(svg, id), p = textEl.children[k];
    if (!link || !g || !p || !win) return;
    const spans = [...p.querySelectorAll(".w")].filter((s) => { const w = Number(s.getAttribute("data-w")); return w >= link.at && w < link.at + link.len; });
    const from = spans[0]?.getBoundingClientRect?.(), to = landing(id);
    const view = win.innerHeight || doc.documentElement?.clientHeight || 0;
    if (!from || !to || !from.width || from.bottom < 0 || (view && from.top > view)) return;
    const node = doc.createElement("div");
    node.className = `narr-fly tint-${plan.tints.get(id)}`;
    node.setAttribute("aria-hidden", "true");
    node.textContent = spans.map((s) => s.textContent).join(" ").replace(/[.,;:!?»«"]+$/u, "");
    node.style.left = `${from.left}px`; node.style.top = `${from.top}px`;
    try { node.style.fontSize = win.getComputedStyle(spans[0]).fontSize; } catch { /* Standardgrösse */ }
    doc.body.appendChild(node);
    for (const s of spans) s.classList.add("flying");
    const dx = to.x - (from.left + from.width / 2), dy = to.y - (from.top + from.height / 2);
    const scale = clamp(to.size / Math.max(1, from.height), 0.6, 2.2);
    // Erst im nächsten Bild das Ziel setzen, damit der Übergang läuft.
    const go = () => { node.style.transform = `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(${scale.toFixed(2)})`; };
    if (typeof win.requestAnimationFrame === "function") win.requestAnimationFrame(() => win.requestAnimationFrame(go)); else go();
    const f = { node, spans, timer: null };
    f.timer = win.setTimeout(() => { node.remove(); for (const s of spans) s.classList.remove("flying"); flies = flies.filter((x) => x !== f); }, FLY_MS);
    flies.push(f);
  }

  // Kreide zur Ruhe: kein Nachziehen, kein Antippen mehr unterwegs.
  function calm() {
    if (trace) { win?.clearTimeout(trace); trace = null; }
    if (hopTimer) { win?.clearTimeout(hopTimer); hopTimer = null; }
    going = null; frozen = null; hopFrozen = null; svg.classList.remove("narr-paused"); // auch eine in der Pause angehaltene Fahrt gilt nicht mehr (Prüfung 13)
    for (const t of taps.splice(0)) { win?.clearTimeout(t.timer); t.g.classList.remove("tapped"); t.g.style.removeProperty("--hop"); }
    const ptr = svg.querySelector("g.pointer");
    if (ptr) { ptr.classList.remove("writing", "tap"); ptr.style.transition = ""; ptr.querySelector(".lift")?.classList.remove("lifting"); }
  }
  // Pfeil nachziehen: kurz an den Anfang, dann im Tempo des Strichs zum Ende.
  const HOP = 220;
  const put = (ptr, x, y) => { ptr.setAttribute("transform", `translate(${x} ${y})`); ptr.style.transform = `translate(${x}px, ${y}px)`; };
  const ends = (seg) => ["x1", "y1", "x2", "y2"].map((a) => Number(seg.getAttribute(a)) || 0);
  // Dauer eines Strichs: zügig nach seiner Länge (0,3 bis 0,9 s), nie länger als der Rest des Satzes (früher lief er bis zum Satzende, bis 6 s).
  const strokeMs = (seg, rest) => Math.round(Math.min(clamp(Number(rest) || 600, 400, 6000), clamp(220 + (seg ? arrowLength(strokeGeom(seg)) : 0) * 1.1, 300, 900))); // Bogen: nach seiner Länge
  // Fahrt vom Bruchteil «from» des Pfeils bis zum Ende, in ms Millisekunden.
  // Bogen (Mockup 5.12.2026): in Teilstrecken, damit die Kreide auf der Kurve bleibt; gerade Linie: eine Strecke wie bisher.
  function run(ptr, seg, from, ms) {
    const geom = strokeGeom(seg), parts = geom.qx === undefined ? 1 : Math.max(1, Math.ceil((1 - from) * 8)), dt = Math.max(1, Math.round(ms / parts));
    ptr.classList.add("writing");
    going = { seg, from, ms, t0: now() };
    let i = 0;
    const done = () => { trace = null; going = null; ptr.classList.remove("writing"); ptr.style.transition = ""; }; // Strich fertig: die Kreide ruht am Pfeilende
    const step = () => {
      i += 1; const p = atLength(geom, i === parts ? 1 : from + (1 - from) * (i / parts)); // nach Weglänge, wie der Strich wächst
      ptr.style.transition = `transform ${parts === 1 ? ms : dt}ms linear`; put(ptr, p.x, p.y); at = [p.x, p.y]; trip = null;
      trace = win?.setTimeout(i < parts ? step : done, parts === 1 ? ms : dt) ?? null;
    };
    step();
  }
  // Lage der Kreide: Sie liegt hinter ihrer Spitze. Beim Antippen eines Kastens zeigt sie nach rechts unten aus ihm heraus;
  // beim Pfeil liegt sie zurück auf seiner Seite, schräg nach unten wie eine schreibende Hand – sonst verdeckte sie am
  // Pfeilende die Beschriftung des Zielkastens (Rückmeldung Guy, 1.12.2026).
  // Der Winkel folgt dem kürzesten Weg vom bisherigen aus (CSS dreht sonst z. B. von 40° auf 305° um 265°, Prüfung 11).
  const aim = (ptr, deg) => { const r = ptr.querySelector("rect.chalk"); if (!r) return; const prev = Number.parseFloat(r.dataset?.deg ?? r.getAttribute("data-deg") ?? ""); const d = Math.round(nearestAngle(Number.isFinite(prev) ? prev : null, deg)); r.setAttribute("data-deg", String(d)); r.setAttribute("transform", `rotate(${((d % 360) + 360) % 360})`); r.style.transform = `rotate(${d}deg)`; }; // CSS-Variante: dreht weich (styles.css)
  function trailing(seg) {
    const [x1, y1, x2, y2] = ends(seg), g = strokeGeom(seg), p = g.qx === undefined ? { x: x2, y: y2 } : atLength(g, 0.02); // Bogen: Anfangsrichtung
    const back = Math.atan2(y1 - p.y, x1 - p.x) * 180 / Math.PI;
    const down = (d) => Math.sin(d * Math.PI / 180);
    const a = back + 35, b = back - 35;
    return ((down(a) >= down(b) ? a : b) + 360) % 360;
  }
  function draw(ptr, seg, ms, shownBefore) {
    aim(ptr, trailing(seg));
    ptr.classList.remove("hidden"); ptr.classList.add("writing");
    const start = shownBefore ? whereNow() : null; // von hier fliegt die Kreide an (null: erster Auftritt, sie steht gleich am Anfang)
    approach(ptr, seg, Math.max(200, ms - HOP), start, HOP);
  }
  // Anflug zum Pfeilanfang in «hop» ms, danach der Strich. going.t0 null: noch im Anflug.
  function approach(ptr, seg, left, start, hop) {
    const [x1, y1] = ends(seg);
    ptr.style.transition = `transform ${hop}ms ease-out`;
    put(ptr, x1, y1); at = [x1, y1]; trip = null;
    going = { seg, from: 0, ms: left, t0: null, start, hop, h0: now() };
    trace = win?.setTimeout(() => run(ptr, seg, 0, left), hop) ?? null;
  }
  // Pause: Strich, Paket und Kreide halten an (die Kreide dort, wo sie auf dem Pfeil gerade ist).
  function freeze() {
    // Die Drehung der Kreide ist ein Übergang und hielte mit narr-paused nicht an: ihren Winkel VOR dem Anhalten messen (mit der Klasse
    // ist der Übergang schon aufgehoben und der Stil zeigt den Zielwinkel, Nachprüfung 15) und dort stehen lassen
    const chalkRect = svg.querySelector("g.pointer rect.chalk"), turned = chalkRect && win?.getComputedStyle ? win.getComputedStyle(chalkRect).transform : "";
    svg.classList.add("narr-paused");
    if (chalkRect && turned && turned !== "none") chalkRect.style.transform = turned;
    // Das Aufleuchten des angetippten Kastens ist eine Animation und hält an; sein Zeitgeber hält darum mit an (Nachprüfung 13:
    // sonst war die Markierung nach einer längeren Pause weg, bevor die Kreide ankam).
    for (const t of taps) { if (t.timer) { win?.clearTimeout(t.timer); t.timer = null; t.left = Math.max(0, t.until - now()); } }
    const ptr = svg.querySelector("g.pointer");
    land(); // fliegende Wörter landen sofort (Prüfung 11: ein Übergang lässt sich nicht anhalten)
    // Fahrt zu einem Kasten: Die Kreide bleibt dort stehen, wo sie gerade ist (Prüfung 11; bisher fuhr sie in der Pause zu Ende).
    // Gemessen, nicht geschätzt (Prüfung 13): die Lage kommt aus dem laufenden Übergang. Bogen und Antippen sind Animationen und halten
    // mit der Klasse narr-paused von selbst an; nach der Pause laufen sie mit dem Rest der Fahrt weiter.
    if (!going && ptr && trip) {
      const p = measured(ptr) ?? whereNow(), rest = Math.max(0, Math.round(trip.ms - (now() - trip.t0)));
      hopFrozen = { to: trip.to, rest }; trip = null;
      if (!rest) ptr.querySelector(".lift")?.classList.remove("lifting");
      if (p) { ptr.style.transition = "none"; put(ptr, p[0], p[1]); at = p; }
      return;
    }
    ptr?.querySelector(".lift")?.classList.remove("lifting");
    if (!going || !ptr) return;
    if (trace) { win?.clearTimeout(trace); trace = null; }
    const g = going; going = null;
    const [x1, y1, x2, y2] = ends(g.seg);
    // Noch im Anflug (Prüfung 13): Die Kreide hält dort, wo sie unterwegs ist. Der Strich hat seine Wartezeit (--draw-wait) erst
    // zum Teil hinter sich; nach der Pause fährt die Kreide darum zuerst den Rest des Anflugs und zieht dann mit dem Strich.
    if (g.t0 === null) {
      const t = clamp((now() - g.h0) / g.hop, 0, 1), k = easeOut(t), p = measured(ptr) ?? (g.start ? [g.start[0] + (x1 - g.start[0]) * k, g.start[1] + (y1 - g.start[1]) * k] : [x1, y1]);
      ptr.style.transition = "none"; put(ptr, p[0], p[1]); at = p;
      frozen = { seg: g.seg, from: 0, ms: g.ms, start: p, hop: Math.max(0, Math.round(g.hop * (1 - t))) };
      return;
    }
    const f = Math.min(1, g.from + (1 - g.from) * ((now() - g.t0) / g.ms));
    const p = atLength(strokeGeom(g.seg), f); // auf dem Bogen, nicht auf der Sehne
    ptr.style.transition = "none"; put(ptr, p.x, p.y);
    frozen = { seg: g.seg, from: f, ms: Math.max(120, g.ms - (now() - g.t0)) };
  }
  function thaw() {
    svg.classList.remove("narr-paused");
    // Nach der Pause dreht die Kreide vom angehaltenen Winkel zum Ziel weiter
    const turn = svg.querySelector("g.pointer rect.chalk"), deg = Number.parseFloat(turn?.getAttribute("data-deg") ?? "");
    if (turn && Number.isFinite(deg)) turn.style.transform = `rotate(${deg}deg)`;
    for (const t of taps) { if (!t.timer && win) { t.until = now() + t.left; t.timer = win.setTimeout(t.done, t.left); } }
    const ptr = svg.querySelector("g.pointer"), f = frozen; frozen = null;
    // Angehaltene Fahrt zu einem Kasten: Die Kreide fährt den Rest des Wegs in der restlichen Zeit (Prüfung 13; bisher sprang sie ans Ziel).
    if (hopFrozen && ptr) {
      const { to, rest } = hopFrozen, from = at; hopFrozen = null;
      ptr.style.transition = rest ? `transform ${rest}ms cubic-bezier(.45, .05, .35, 1)` : "";
      put(ptr, to[0], to[1]); at = to;
      if (rest && from) { trip = { from, to, t0: now(), ms: rest }; hopTimer = win?.setTimeout(() => { hopTimer = null; ptr.style.transition = ""; }, rest) ?? null; if (!hopTimer) ptr.style.transition = ""; }
    }
    if (f && ptr && on) { if (f.hop > 0) approach(ptr, f.seg, f.ms, f.start, f.hop); else run(ptr, f.seg, f.from, f.ms); }
  }

  return {
    reset() { land(); calm(); plan = null; on = false; boxes = new Map(); at = null; trip = null; svg.removeAttribute("data-chalk"); },
    prepare(p, mode, b) { plan = p; on = mode === "story"; boxes = b; at = null; trip = null; hopFrozen = null; if (on) svg.setAttribute("data-chalk", chalk() === "arc" ? "arc" : "soft"); else svg.removeAttribute("data-chalk"); },
    appeared(ids, { k, w, rest }) {
      if (!on) return;
      let traced = false; // den ersten Pfeil zieht die Kreide nach (narrate.js, point)
      for (const id of ids) {
        const e = plan.byId.get(id);
        // Pfeile: zügig gezogen, Dauer nach Länge. Beim nachgezogenen Pfeil wartet der Strich den Anflug der Kreide ab und endet mit ihr.
        if (e?.type === "arrow") {
          const g = byId(svg, id), ms = strokeMs(g?.querySelector(".stroke"), rest), wait = traced ? 0 : HOP; traced = true;
          g?.style.setProperty("--draw-wait", `${wait}ms`); g?.style.setProperty("--draw-ms", `${wait ? Math.max(200, ms - wait) : ms}ms`);
        }
        if (w >= 0 && plan.lines[k]?.links.some((l) => l.id === id && l.at === w)) fly(id, k);
      }
    },
    // Der Zeiger ist ein Kreidestück; es gleitet (CSS) statt zu springen.
    // how.arrow: diesen Pfeil nachziehen (Dauer how.rest); sonst das Element antippen.
    pointer(id, how = {}) {
      const ptr = svg.querySelector("g.pointer");
      if (!on || !ptr) return;
      if (!ptr.querySelector("rect.chalk")) {
        const hand = doc.createElementNS(NS, "g"); hand.setAttribute("class", "hand");
        const r = doc.createElementNS(NS, "rect");
        for (const [a, v] of Object.entries({ class: "chalk", x: 2, y: -5, width: 34, height: 10, rx: 3, transform: "rotate(40)" })) r.setAttribute(a, String(v));
        const lift = doc.createElementNS(NS, "g"); lift.setAttribute("class", "lift"); // hebt die Kreide beim Bogen an (styles.css: chalk-lift)
        hand.appendChild(r); lift.appendChild(hand); ptr.appendChild(lift);
      }
      const stood = !!at; // die Kreide stand schon irgendwo: sie fliegt von dort an
      calm();
      const seg = how.arrow ? byId(svg, how.arrow)?.querySelector(".stroke") : null;
      if (seg) { draw(ptr, seg, strokeMs(seg, how.rest), stood); return; }
      if (!id || ptr.classList.contains("hidden")) { at = null; trip = null; return; }
      aim(ptr, 40);
      // Dauer nach Weglänge: kurze Wege zügig, weite ohne Hast. Beim ersten Auftritt gibt es keinen Weg.
      const from = whereNow(), to = spot(ptr), d = from && to ? Math.hypot(to[0] - from[0], to[1] - from[1]) : 0;
      const hop = d ? Math.round(clamp(320 + d * 0.9, 400, 900)) : 0;
      ptr.style.setProperty("--hop", `${hop}ms`);
      const lift = ptr.querySelector(".lift");
      if (lift && d && svg.getAttribute("data-chalk") === "arc") {
        ptr.style.setProperty("--lift", `${Math.round(clamp(d * 0.18, 0, 54))}px`);
        ptr.style.setProperty("--tilt", `${clamp((to[0] - from[0]) * 0.04, -12, 12).toFixed(1)}deg`);
        lift.classList.remove("lifting"); void lift.getBoundingClientRect?.(); lift.classList.add("lifting");
      }
      trip = hop && from && to ? { from, to, t0: now(), ms: hop } : null;
      at = to;
      // Antippen: beim Ankommen (CSS wartet den Flug ab); die Klasse neu setzen, damit es jedes Mal läuft.
      ptr.classList.remove("tap"); void ptr.getBoundingClientRect?.(); ptr.classList.add("tap");
      const g = byId(svg, id);
      if (g && win) { g.style.setProperty("--hop", `${hop}ms`); g.classList.add("tapped"); const t = { g, timer: null, until: now() + hop + 1000, left: 0 }; t.done = () => { g.classList.remove("tapped"); g.style.removeProperty("--hop"); taps = taps.filter((x) => x !== t); }; t.timer = win.setTimeout(t.done, hop + 1000); taps.push(t); }
    },
    rest() { if (on) freeze(); else calm(); },
    resume() { thaw(); },
    // Von aussen beendet: eine in der Pause angehaltene Fahrt endet an ihrem Ziel (die Kreide ruht nicht mitten im Weg).
    settle() { const to = hopFrozen?.to, ptr = svg.querySelector("g.pointer"); calm(); if (to && ptr && on) { put(ptr, to[0], to[1]); at = to; trip = null; } },
    end() { calm(); },
    stop() { land(); calm(); },
  };
}

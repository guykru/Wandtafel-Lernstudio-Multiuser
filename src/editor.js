// Bearbeiten-Modus für Markierungen auf einem Bild.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const r1 = (v) => Math.round(v * 10) / 10;

export function moveSpot(s, dx, dy) {
  return { ...s, x: r1(clamp(s.x + dx, 0, 100 - s.w)), y: r1(clamp(s.y + dy, 0, 100 - s.h)) };
}
export function resizeSpot(s, dw, dh) {
  return { ...s, w: r1(clamp(s.w + dw, 2, 100 - s.x)), h: r1(clamp(s.h + dh, 2, 100 - s.y)) };
}

export function renderSpotEditor(el, image, { url = "" } = {}) {
  const doc = el.ownerDocument;
  let spots = image.spots.map((s) => ({ ...s }));
  let selected = spots[0]?.id ?? null;
  let refocus = false; // nach einem Neuzeichnen den Fokus auf die gewählte Markierung zurückgeben
  const shot = doc.createElement("div"); shot.className = "shot editing";
  const list = doc.createElement("div"); list.className = "spot-list";
  const add = doc.createElement("button"); add.type = "button"; add.textContent = "Neue Markierung";
  const hint = doc.createElement("p"); hint.className = "meta";
  hint.textContent = "Markierung mit der Maus ziehen, an der Ecke unten rechts die Grösse ändern. Mit den Pfeiltasten verschiebst du die gewählte Markierung, mit Alt und Pfeiltasten änderst du ihre Grösse.";
  const set = (id, fn) => { spots = spots.map((s) => (s.id === id ? fn(s) : s)); };
  const place = (box, s) => { box.style.left = s.x + "%"; box.style.top = s.y + "%"; box.style.width = s.w + "%"; box.style.height = s.h + "%"; };
  const pct = (ev, start) => {
    const r = shot.getBoundingClientRect();
    return { dx: r.width ? ((ev.clientX - start.x) / r.width) * 100 : 0, dy: r.height ? ((ev.clientY - start.y) / r.height) * 100 : 0 };
  };

  function draw() {
    shot.replaceChildren();
    if (url) { const img = doc.createElement("img"); img.src = url; img.alt = image.alt || "Screenshot"; img.draggable = false; shot.appendChild(img); }
    spots.forEach((s, i) => {
      const box = doc.createElement("div");
      box.className = "spot-edit" + (s.id === selected ? " selected" : "") + (s.next ? " next" : "");
      box.tabIndex = 0; box.setAttribute("role", "group");
      box.setAttribute("aria-label", `Markierung ${i + 1}: ${s.label || "ohne Beschriftung"}`);
      place(box, s);
      const n = doc.createElement("span"); n.className = "num"; n.textContent = String(i + 1); box.appendChild(n);
      const grip = doc.createElement("span"); grip.className = "grip"; grip.setAttribute("aria-hidden", "true"); box.appendChild(grip);
      const drag = (handle, apply) => handle.addEventListener("pointerdown", (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        selected = s.id;
        const start = { x: ev.clientX, y: ev.clientY }, base = spots.find((q) => q.id === s.id);
        const move = (e) => { const d = pct(e, start); set(s.id, () => apply(base, d.dx, d.dy)); place(box, spots.find((q) => q.id === s.id)); };
        const up = () => { doc.removeEventListener("pointermove", move); doc.removeEventListener("pointerup", up); doc.removeEventListener("pointercancel", up); refocus = true; draw(); };
        doc.addEventListener("pointermove", move); doc.addEventListener("pointerup", up); doc.addEventListener("pointercancel", up);
      });
      drag(box, moveSpot); drag(grip, resizeSpot);
      box.addEventListener("focus", () => { selected = s.id; });
      box.addEventListener("keydown", (ev) => {
        const step = ev.shiftKey ? 5 : 1;
        const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
        if (!d) return;
        ev.preventDefault();
        set(s.id, (q) => (ev.altKey ? resizeSpot(q, d[0], d[1]) : moveSpot(q, d[0], d[1]))); // Alt ändert die Grösse
        place(box, spots.find((q) => q.id === s.id));
      });
      shot.appendChild(box);
      if (refocus && s.id === selected) { refocus = false; box.focus(); }
    });
    if (refocus && !spots.length) add.focus?.(); // letzte Markierung gelöscht: Fokus auf «Neue Markierung» (Prüfung 14)
    refocus = false;
    list.replaceChildren();
    spots.forEach((s, i) => {
      const row = doc.createElement("fieldset"); row.className = "spot-row";
      const legend = doc.createElement("legend"); legend.textContent = `Markierung ${i + 1}`; row.appendChild(legend);
      const label = doc.createElement("input"); label.type = "text"; label.className = "spot-label"; label.value = s.label;
      label.setAttribute("aria-label", `Beschriftung von Markierung ${i + 1}`);
      label.addEventListener("input", () => set(s.id, (q) => ({ ...q, label: label.value })));
      const text = doc.createElement("textarea"); text.className = "spot-text"; text.rows = 2; text.value = s.text;
      text.setAttribute("aria-label", `Erklärung zu Markierung ${i + 1}`);
      text.addEventListener("input", () => set(s.id, (q) => ({ ...q, text: text.value })));
      const nextWrap = doc.createElement("label"); nextWrap.className = "check";
      const next = doc.createElement("input"); next.type = "checkbox"; next.className = "spot-next"; next.checked = s.next;
      next.addEventListener("change", () => {
        spots = spots.map((q) => ({ ...q, next: q.id === s.id ? next.checked : (next.checked ? false : q.next) })); draw();
        list.querySelectorAll(".spot-next")[spots.findIndex((q) => q.id === s.id)]?.focus(); // draw() ersetzt den Haken: der Fokus bleibt beim neuen Haken derselben Markierung
      });
      nextWrap.appendChild(next); nextWrap.appendChild(doc.createTextNode("führt zum nächsten Schritt"));
      const del = doc.createElement("button"); del.type = "button"; del.className = "spot-delete"; del.textContent = "Markierung löschen";
      del.addEventListener("click", () => { spots = spots.filter((q) => q.id !== s.id); if (selected === s.id) selected = spots[0]?.id ?? null; refocus = true; draw(); });
      row.appendChild(label); row.appendChild(text); row.appendChild(nextWrap); row.appendChild(del);
      list.appendChild(row);
    });
  }
  add.addEventListener("click", () => {
    let n = spots.length + 1;
    while (spots.some((s) => s.id === "m" + n)) n++;
    spots = [...spots, { id: "m" + n, x: 40, y: 40, w: 20, h: 10, label: "Neue Markierung", text: "", next: false }];
    selected = "m" + n;
    draw();
  });
  el.replaceChildren(hint, shot, add, list);
  draw();
  return { getImage: () => ({ assetId: image.assetId, alt: image.alt, spots: spots.map((s) => ({ ...s })) }) };
}

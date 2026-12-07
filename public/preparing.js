// "Deine Wandtafel wird vorbereitet": waits until the user's container is ready, then loads Wandtafel.
(() => {
  "use strict";
  const check = async () => {
    try {
      const r = await fetch("/__status", { credentials: "same-origin", headers: { "x-wt": "1" } });
      if (r.status === 401) { location.reload(); return; }
      const s = await r.json();
      if (s.phase === "ready") { location.reload(); return; }
    } catch { /* try again */ }
    setTimeout(check, 1500);
  };
  setTimeout(check, 1000);
})();

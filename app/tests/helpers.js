export function sampleLesson() {
  const step = (n) => ({
    title: "Schritt " + n,
    scene: { elements: [
      { type: "box", id: "a", col: 0, row: 0, label: "Benutzer" },
      { type: "box", id: "b", col: 2, row: 0, label: "Host Pool", accent: true },
      { type: "arrow", id: "ab", from: "a", to: "b" },
    ] },
    lines: [
      { text: "Der Benutzer meldet sich an.", language: "de", reveal: ["a"] },
      { text: "Er landet im Host Pool.", language: "de", reveal: ["b", "ab"] },
    ],
    demo: null,
  });
  return {
    schemaVersion: 1, id: "l1", title: "Azure Virtual Desktop", topic: "AVD",
    status: "quick", asOf: "2026-11-28", sourceType: "claude", sources: [],
    usedProfile: true, cloud: true,
    steps: [1, 2, 3, 4, 5].map(step),
    terms: [{ term: "Scaling Plan", hint: "Automatisches Skalieren" }],
    cards: [{ front: { text: "Host Pool?", language: "de" }, back: { text: "Gruppe von Session Hosts", language: "de" } }],
  };
}

// Wartet, bis cond() wahr ist (statt einer festen Pause): robust auch, wenn die Tests parallel laufen.
export async function waitFor(cond, { timeout = 2000, step = 5 } = {}) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await cond()) return; await new Promise((r) => setTimeout(r, step)); }
  if (!(await cond())) throw new Error("waitFor: Bedingung nicht erfüllt");
}

// Tests zum schrittweisen Verhalten (Auto-Play, Halt bei Demo): «Am Stück abspielen» ist seit 30.11.2026 Standard,
// hier bleibt es aus, solange der Test es nicht selbst setzt.
export async function startStepwise(startApp, opts) {
  const db = await opts.claude?.use?.("db");
  if (db?.data) {
    const set = db.data.set.bind(db.data);
    const fix = (v) => (v && typeof v === "object" && !("listenThrough" in v) ? { ...v, listenThrough: false } : v);
    db.data.set = (k, v) => set(k, k === "settings/main" ? fix(v) : v);
    db.data.set("settings/main", db.data.get("settings/main") ?? {});
  }
  return startApp(opts);
}

// Kindermodus seit 25.12.2026: zuerst die Startseite, die Fragen beginnen mit «Pico fragt» bzw. «Ehrlicher Spiegel».
export async function startKids($) {
  await waitFor(() => $("#kids-home"));
  if (!$("#kids-home").hidden) $('[data-act="kids-ask"]').click();
}

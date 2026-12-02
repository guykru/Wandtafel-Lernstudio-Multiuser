// Last für wacklige Tests: node --import ./tests/tools/last.mjs --test --test-name-pattern="…" tests/<datei>.test.js
// belastet den Prozess: blockiert die Ereignisschleife in kurzen Stössen, wie ein voller Testlauf
// performance.now statt Date.now: manche Tests halten Date.now an, die Last soll trotzdem enden
setInterval(() => { const t = performance.now(); while (performance.now() - t < 120) {} }, 20).unref();

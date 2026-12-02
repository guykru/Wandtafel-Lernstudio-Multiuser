// Last für wacklige Tests: node --import ./tests/tools/last.mjs --test --test-name-pattern="…" tests/<datei>.test.js
// belastet den Prozess: blockiert die Ereignisschleife in kurzen Stössen, wie ein voller Testlauf
setInterval(() => { const t = Date.now(); while (Date.now() - t < 120) {} }, 20).unref();

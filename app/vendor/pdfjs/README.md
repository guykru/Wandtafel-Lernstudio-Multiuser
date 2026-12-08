# pdf.js (eigene Kopie)

- Herkunft: npm-Paket `pdfjs-dist@3.11.174`, Dateien `build/pdf.min.js` und `build/pdf.worker.min.js`, unverändert. Lizenz: Apache-2.0 (`LICENSE`).
- Warum hier: Die Artefakt-Seite erlaubt `fetch` nur zur eigenen Herkunft (Content Security Policy `connect-src 'self' blob: data:`). Der Worker liess sich darum nicht von cdnjs holen (PDF-Import kaputt, 3.12.2026).
- Prüfsummen (SHA-512) stehen in `src/sources.js` (`PDFJS_SRI`, `WORKER_SRI`) und werden beim Laden geprüft; `tests/pdf-csp.test.js` vergleicht sie mit diesen Dateien.
- Beim Veröffentlichen beide `.js`-Dateien mit hochladen (Pfad wie im Repository).

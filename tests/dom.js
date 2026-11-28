import { JSDOM } from "jsdom";
// url: mit einer echten Adresse hat das Fenster einen localStorage (ohne nicht).
export function makeDom(html = "<!DOCTYPE html><body></body>", { url } = {}) {
  const dom = new JSDOM(html, { pretendToBeVisual: true, ...(url ? { url } : {}) });
  return dom.window;
}
export function makeSvg(win) {
  const svg = win.document.createElementNS("http://www.w3.org/2000/svg", "svg");
  win.document.body.appendChild(svg);
  return svg;
}

import { JSDOM } from "jsdom";
export function makeDom(html = "<!DOCTYPE html><body></body>") {
  const dom = new JSDOM(html, { pretendToBeVisual: true });
  return dom.window;
}
export function makeSvg(win) {
  const svg = win.document.createElementNS("http://www.w3.org/2000/svg", "svg");
  win.document.body.appendChild(svg);
  return svg;
}

import { PROPAGANDA, parseHosts, MAX_HOSTS } from "./source-trust.js";
// Einstellungen «Quellen der Recherche» (6.12.2026): eigene Listen «Immer vertrauen» und «Nie verwenden», dazu die feste Sperrliste zum Nachlesen.
// Ein Feld nimmt eine Adresse pro Zeile; beim Verlassen bleibt nur, was ein gültiger Hostname ist (ohne https://, ohne «www.»).
export function trustFields(h, s) {
  const area = (id, value) => { const t = h("textarea", { id, rows: "3", spellcheck: "false", autocomplete: "off", autocapitalize: "off", "aria-describedby": "set-sources-hint" });
    t.value = parseHosts(value).join("\n");
    t.addEventListener("change", () => { t.value = parseHosts(t.value).join("\n"); }); // vor dem Speichern des Formulars (das Ereignis steigt danach auf)
    return t; };
  const trust = area("set-trust-hosts", s.trustHosts), block = area("set-block-hosts", s.blockHosts);
  const fixed = h("details", { id: "set-fixed-block", class: "set-more" }, h("summary", { text: `Immer gesperrt (${PROPAGANDA.length} Propaganda- und Desinformationsseiten)` }),
    h("p", { class: "meta", text: "Staatlich gelenkte Propaganda-Medien und bekannte Desinformationsseiten. Dazu wie bisher: Wikipedia, Reddit, Stack Overflow / Stack Exchange und Quora." }),
    h("p", { class: "meta host-list", translate: "no", text: PROPAGANDA.join(" · ") }));
  const box = h("fieldset", { class: "group", id: "set-sources", tabindex: "-1" }, h("legend", { text: "Quellen der Recherche" }),
    h("p", { class: "meta", id: "set-sources-hint", text: `Gilt für Recherchen ab jetzt. Eine Adresse pro Zeile, z. B. citrix.com (höchstens ${MAX_HOSTS}).` }),
    h("label", {}, "Immer vertrauen (zählt wie ein renommierter Fachblog)", trust),
    h("label", {}, "Nie verwenden (zählt nie als Beleg)", block),
    h("p", { class: "meta", text: "Die Recherche prüft jede Quelle auf Warnzeichen für Propaganda (emotionale Sprache, fehlende Autoren und Belege, Werbung, Kampagnen) und lässt solche Quellen weg. Was sie weglässt, steht in der Lektion unter «Quellen»." }),
    fixed);
  return { box, read: () => ({ trustHosts: parseHosts(trust.value).join("\n"), blockHosts: parseHosts(block.value).join("\n") }) };
}

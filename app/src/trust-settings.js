import { PROPAGANDA, parseHosts, readHosts, uselessTrust, MAX_HOSTS } from "./source-trust.js";
// Einstellungen «Quellen der Recherche» (6.12.2026): eigene Listen «Immer vertrauen» und «Nie verwenden», dazu die feste Sperrliste zum Nachlesen.
// Ein Feld nimmt eine Adresse pro Zeile; beim Verlassen bleibt nur, was ein gültiger Hostname ist (ohne https://, ohne «www.»; Umlaut-Adressen in Punycode).
// Was wegfällt oder nie gilt, steht unter dem Feld (Prüfung 7): nichts verschwindet kommentarlos.
// pending(): was die Datenbank anders nennt als dieses Gerät (source-trust.js: pendingLists); accept(): «Übernehmen», liefert die dann gültigen Listen.
export function trustFields(h, s, { pending = () => null, accept = null } = {}) {
  const dropped = { trust: [], block: [] };
  // Text (wird übersetzt) und Adressen (nie übersetzt) getrennt
  const fill = (el, rows) => el.replaceChildren(...rows.filter(([, l]) => l.length).flatMap(([text, l], k) => [k ? h("span", { text: " · " }) : null, h("span", { text: `${text}: ` }), h("span", { translate: "no", text: l.join(", ") })]).filter(Boolean));
  const notes = () => {
    fill(trustNote, [["Keine gültige Adresse, weggelassen", dropped.trust], ["Gilt nicht (gesperrt, Sammeldienst oder auch unter «Nie verwenden»)", uselessTrust(trust.value, block.value)]]);
    fill(blockNote, [["Keine gültige Adresse, weggelassen", dropped.block]]);
  };
  const area = (id, value, key) => { const t = h("textarea", { id, rows: "3", spellcheck: "false", autocomplete: "off", autocapitalize: "off", "aria-describedby": `set-sources-hint ${id}-note` });
    t.value = parseHosts(value).join("\n");
    t.addEventListener("change", () => { const r = readHosts(t.value); dropped[key] = r.rejected; t.value = r.hosts.join("\n"); notes(); }); // vor dem Speichern des Formulars (das Ereignis steigt danach auf)
    return t; };
  const trust = area("set-trust-hosts", s.trustHosts, "trust"), block = area("set-block-hosts", s.blockHosts, "block");
  const trustNote = h("p", { class: "meta", id: "set-trust-hosts-note", role: "status" }), blockNote = h("p", { class: "meta", id: "set-block-hosts-note", role: "status" });
  // Hinweis: Listen aus der Datenbank, die auf diesem Gerät noch nicht bestätigt sind
  const hint = h("div", { id: "set-lists-pending", role: "status", tabindex: "-1" });
  const showPending = () => {
    const p = pending();
    const rows = p ? [[p.trustNew, "Immer vertrauen, neu (gilt hier noch nicht)"], [p.blockGone, "Nie verwenden, entfernt (bleibt hier gesperrt)"], [p.blockHeld, "Nie verwenden, neu aus einer Sicherung (gilt hier noch nicht)"]].filter(([l]) => l.length) : [];
    hint.hidden = !rows.length;
    if (!rows.length) { hint.replaceChildren(); return; }
    const btn = h("button", { type: "button", id: "set-lists-accept", text: "Übernehmen" });
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      const now = await accept?.(p);
      if (now?.again) { showPending(); hint.hidden = false; /* auch wenn nichts mehr aussteht: die Meldung bleibt sichtbar */ hint.prepend(h("p", { class: "meta", text: "Die Listen haben sich inzwischen nochmals geändert. Prüfe die Adressen erneut." })); hint.focus(); return; }
      if (now) { trust.value = parseHosts(now.trustHosts).join("\n"); block.value = parseHosts(now.blockHosts).join("\n"); }
      hint.hidden = false; hint.replaceChildren(h("p", { class: "meta", text: now ? "Übernommen. Die Listen gelten jetzt auf diesem Gerät." : "Übernehmen ist gerade nicht möglich. Versuch es nochmals." }));
      notes(); hint.focus(); // der Knopf ist weg: der Fokus bleibt beim Hinweis
    });
    hint.replaceChildren(h("p", { class: "meta", text: "Die Quellenlisten wurden auf einem anderen Gerät oder durch eine Sicherung geändert. Prüfe die Adressen; sie gelten hier erst nach «Übernehmen»." }),
      h("ul", { class: "meta" }, ...rows.map(([l, text]) => h("li", {}, h("span", { text: `${text}: ` }), h("span", { translate: "no", text: l.join(", ") })))), btn);
  };
  const fixed = h("details", { id: "set-fixed-block", class: "set-more" }, h("summary", { text: `Immer gesperrt (${PROPAGANDA.length} Propaganda- und Desinformationsseiten)` }),
    h("p", { class: "meta", text: "Staatlich gelenkte Propaganda-Medien und bekannte Desinformationsseiten. Dazu wie bisher: Wikipedia, Reddit, Stack Overflow / Stack Exchange und Quora. Kurzlinks (bit.ly, t.co …) zählen nie als Beleg." }),
    h("p", { class: "meta host-list", translate: "no", text: PROPAGANDA.join(" · ") }));
  const box = h("fieldset", { class: "group", id: "set-sources", tabindex: "-1" }, h("legend", { text: "Quellen der Recherche" }),
    h("p", { class: "meta", id: "set-sources-hint", text: `Gilt für Recherchen ab jetzt. Eine Adresse pro Zeile, z. B. citrix.com (höchstens ${MAX_HOSTS}).` }),
    hint,
    h("label", {}, "Immer vertrauen (zählt wie ein renommierter Fachblog)", trust), trustNote,
    h("label", {}, "Nie verwenden (zählt nie als Beleg)", block), blockNote,
    h("p", { class: "meta", text: "Die Recherche prüft jede Quelle auf Warnzeichen für Propaganda (emotionale Sprache, fehlende Autoren und Belege, Werbung, Kampagnen) und lässt solche Quellen weg. Was sie weglässt, steht in der Lektion unter «Quellen»." }),
    fixed);
  showPending(); notes();
  return { box, read: () => ({ trustHosts: parseHosts(trust.value).join("\n"), blockHosts: parseHosts(block.value).join("\n") }), refresh: showPending };
}

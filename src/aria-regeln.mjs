// LeifUI ARIA-Snapshot & Zustandsprüfung (reine Logik, angelehnt an Playwright MCP & Baymard UX-Ray):
// Kompakte textuelle Struktur für KI-Agenten plus Erkennung roher Technikfehler und hilfloser Leerzustände.

const ROLLE_MAP = {
  knopf: "button",
  link: "link",
  tab: "tab",
  eingabe: "textbox",
  menue: "menuitem",
};

/** Formatiert sichtbare Steuerelemente als kompakten, token-sparsamen ARIA-Snapshot. */
export function ariaBaumFormatieren(elemente = [], { maxZeilen = 80 } = {}) {
  const gueltig = (elemente || []).filter((e) => e && (e.text || e.rolle || e.tag));
  const zeilen = [];
  for (const el of gueltig.slice(0, maxZeilen)) {
    const rolle = ROLLE_MAP[el.rolle] || el.rolle || el.tag || "element";
    const name = String(el.text || "").replace(/\s+/g, " ").trim().slice(0, 60);
    const breite = el.w ?? el.b;
    const masse = breite && el.h ? ` [${Math.round(breite)}×${Math.round(el.h)}]` : "";
    const ort = el.ort ? ` (${el.ort})` : "";
    zeilen.push(`- ${rolle}${name ? ` "${name}"` : ""}${masse}${ort}`);
  }
  if (gueltig.length > maxZeilen) zeilen.push(`… (+${gueltig.length - maxZeilen} weitere)`);
  return zeilen.join("\n");
}

const ROH_FEHLER_RE = /\b(TypeError:|ReferenceError:|SyntaxError:|RangeError:|500 Internal Server Error|Unhandled Rejection|NaN|undefined)\b/;
const LEER_TEXT_RE = /\b(0 Ergebnisse|keine Einträge|keine Ergebnisse|noch nichts|empty state|no results)\b/i;

/** Prüft einen erfassten Bildschirm auf rohe Technik-Fehler oder hilflose Leerzustände ohne Handlungsweg. */
export function zustaendePruefen(bildschirm = {}) {
  const befunde = [];
  const steuer = bildschirm.steuerelemente || [];
  const text = String(bildschirm.text || bildschirm.titel || "");
  const ort = bildschirm.url || bildschirm.titel || "Bildschirm";
  const stelle = [{ text: String(bildschirm.titel || ort).slice(0, 40), ort: "bildschirm" }];

  const m = text.match(ROH_FEHLER_RE);
  if (m) {
    befunde.push({
      art: "roher-fehler",
      schwere: "hoch",
      text: `Technischer Fehlertext („${m[1]}“) sichtbar auf ${ort}.`,
      vorschlag: "Technische Fehlermeldung durch verständlichen Nutzertext und klaren Rückweg ersetzen.",
      stellen: stelle,
    });
  }

  const aktionen = steuer.filter((s) => s.rolle !== "eingabe" && s.text);
  if ((steuer.length <= 1 && text.trim().length < 40) || (LEER_TEXT_RE.test(text) && aktionen.length === 0)) {
    befunde.push({
      art: "leerzustand-ohne-hilfe",
      schwere: "mittel",
      text: `Leerzustand ohne sichtbare nächste Aktion auf ${ort}.`,
      vorschlag: "Im Leerzustand einen klaren Hinweis plus Hauptknopf (z. B. „Neu anlegen“ oder „Zurück“) anbieten.",
      stellen: stelle,
    });
  }

  return befunde;
}

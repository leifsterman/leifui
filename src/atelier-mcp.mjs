// LeifUI Atelier – MCP-Werkzeug für Claude, Codex und Gemini. Spricht mit demselben lokalen Server wie die Oberfläche.
import { readFile } from "node:fs/promises";
import { atelierVerbinden, fensterOeffnen } from "./atelier-client.mjs";
import { standText } from "./atelier.mjs";
import { speicher } from "./atelier-speicher.mjs";

const T = { type: "string" }, N = { type: "number" };
export const ATELIER_WERKZEUG = {
  name: "leifui_atelier",
  description: `Mehrere App-Designs entwerfen, vergleichen, durchklicken und verbessern. Ablauf: „neu“ legt ein Projekt an und entwirft Stilrichtungen; danach „varianten“, „ausbauen“ (ganze App klickbar), „bereich“ (neue Fassungen einer Stelle), „verbessern“ (Selbstkritik). „oeffnen“ nennt die Adresse: in einer KI-App mit eingebautem Browser dort öffnen, damit der Mensch klicken und kommentieren kann; sonst fenster=true. „stand“ zeigt Stammbaum und offene Kommentare, „kommentare“ liefert sie samt Screenshots, „tafel“ zeigt die Designs als Bild im Chat. KI-Schritte laufen im Hintergrund und dauern Minuten: mit „stand“ nachsehen. „einreichen“ nimmt ein von dir selbst entworfenes Design an, ohne weiteren KI-Aufruf. Bilder kosten Geld: „bild“ nur, wenn der Mensch es will.`,
  inputSchema: {
    type: "object", additionalProperties: false, required: ["aktion"],
    properties: {
      aktion: { type: "string", enum: ["oeffnen", "stand", "neu", "richtungen", "varianten", "ausbauen", "bereich", "uebernehmen", "verbessern", "waehlen", "zurueck", "kommentar", "kommentare", "tafel", "bild", "einreichen", "export", "stoppen"] },
      projekt: { ...T, description: "Kennung des Projekts; ohne Angabe das zuletzt benutzte" },
      auftrag: { ...T, description: "neu: was die App können soll" }, appUrl: { ...T, description: "neu: Adresse einer laufenden lokalen App, die umgestaltet wird" },
      geraet: { type: "string", enum: ["handy", "desktop"] }, seiten: { type: "array", items: T, description: "neu: Seitennamen, bei laufender App mit Adresse, z. B. „Profil=/profil“; tafel: genau eine Seiten-Kennung" }, stil: T, kriterien: { type: "array", items: T, description: "neu: eigene Kriterien als Fragen" },
      design: { ...N, description: "Nummer des Designs aus „stand“" }, designs: { type: "array", items: N, description: "tafel: welche Designs" },
      anzahl: N, runden: { ...N, description: "Runden Selbstkritik (0–5)" }, wunsch: T,
      seite: T, bereich: { ...T, description: "data-bereich, z. B. kopf" }, selektor: { ...T, description: "CSS-Selektor, nur bei laufender App" },
      runde: { ...T, description: "uebernehmen: Kennung der Runde" }, nr: { ...N, description: "uebernehmen: Nummer der Fassung ab 1" }, stand: N, text: T, platz: T, job: T, fenster: { type: "boolean" },
      entwurf: {
        type: "object", additionalProperties: false, required: ["titel", "idee", "css", "navigation", "html"],
        description: "einreichen: nur HTML und CSS, kein Skript. Farben über var(--grund), --flaeche, --tinte, --gedimmt, --akzent, --akzent-tinte. Jeder Abschnitt hat data-bereich=\"kennung\". Klickbar mit data-geh=\"seite\", data-schalter=\"#id\", data-wahl=\"gruppe\", data-haken, data-anlegen=\"#liste\".",
        properties: {
          titel: T, idee: T, css: T, navigation: T, html: { ...T, description: "Startseite ohne Navigation" }, seitenHtml: { type: "object", additionalProperties: T, description: "weitere Seiten: Kennung → HTML" },
          farben: { type: "object", additionalProperties: T, description: "grund, flaeche, tinte, gedimmt, akzent, akzentTinte als #rrggbb" }, schriftTitel: T, schriftText: T,
        },
      },
    },
  },
};

const text = (t) => ({ type: "text", text: t });
const bild = (puffer, mimeType = "image/png") => ({ type: "image", data: puffer.toString("base64"), mimeType });

export async function atelierAufrufen(a = {}, { verbinden = atelierVerbinden } = {}) {
  const c = await verbinden(), projekt = a.projekt;
  const lage = async (davor = "", p = projekt) => ({ content: [text([davor, standText(await c.holen("stand", { projekt: p }))].filter(Boolean).join("\n\n"))] });
  switch (a.aktion) {
    case "oeffnen":
      if (projekt) await c.tun("oeffnen", { projekt });
      if (a.fenster) fensterOeffnen(c.adresse);
      return lage(a.fenster ? "Das Atelier ist in einem eigenen Fenster geöffnet." : `Adresse (nur auf diesem Rechner, mit Zugangsschlüssel, nicht weitergeben): ${c.adresse}`);
    case "stand": return lage();
    case "tafel": return { content: [bild(await c.holen("tafel", { projekt, designs: (a.designs || (a.design ? [a.design] : [])).join(","), seite: a.seite || a.seiten?.[0] })), text(standText(await c.holen("stand", { projekt })))] };
    case "kommentare": {
      const { projekt: p } = await c.holen("stand", { projekt });
      if (!p) throw new Error("Noch kein Projekt.");
      const offen = p.kommentare.filter((k) => !k.erledigt), s = speicher(), aus = [];
      for (const k of offen.slice(0, 20)) {
        aus.push(text(`${k.id}: Design ${p.knoten.find((d) => d.id === k.knoten)?.nr}, ${[k.seite, k.bereich || k.selektor].filter(Boolean).join(" / ") || "ganzes Design"}: ${k.text || "(nur Bild)"}`));
        for (const b of k.bilder) { if (aus.filter((x) => x.type === "image").length >= 8) break; const x = await s.bildLesen(p.id, b).catch(() => null); if (x) aus.push(bild(x.puffer, x.media_type)); }
      }
      return { content: aus.length ? aus : [text("Keine offenen Kommentare.")] };
    }
    case "uebernehmen": await c.tun("uebernehmen", { projekt, runde: a.runde, nr: Number(a.nr) - 1 }); return lage("Übernommen.");
    case "einreichen": { const { seitenHtml, ...e } = a.entwurf || {}; const r = await c.tun("einreichen", { projekt, ...e, seiten: seitenHtml, eltern: a.design }); return lage(`Eingereicht als Design ${r.design}.`); }
    case "export": { const r = await c.tun("ausgeben", { projekt, design: a.design }); return { content: [text(`Vorlage: ${r.datei}\nAuftrag: ${r.auftrag}\n\n${await readFile(r.auftrag, "utf8")}`)] }; }
    case "stoppen": {
      const { jobs } = await c.holen("stand", { projekt });
      for (const j of jobs.filter((x) => !x.ende && (!a.job || x.id === a.job))) await c.tun("stoppen", { job: j.id });
      return lage("Gestoppt.");
    }
    case "neu": case "richtungen": case "varianten": case "ausbauen": case "bereich": case "verbessern": case "bild": case "waehlen": case "zurueck": case "kommentar": {
      const { aktion, entwurf, fenster, ...d } = a;
      const r = await c.tun(aktion, aktion === "neu" ? { ...d, anzahl: d.anzahl || 4, art: d.appUrl ? "app" : "prototyp" } : d);
      return lage(r.job ? "Läuft im Hintergrund (meist 2 bis 6 Minuten). Mit aktion „stand“ nachsehen." : "Erledigt.", r.projekt || projekt);
    }
    default: throw new Error(`Unbekannte Aktion „${a.aktion}“.`);
  }
}

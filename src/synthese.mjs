#!/usr/bin/env node
// LeifUI Synthetische Verschlechterung & Sensibilitätstest (TRAINING-KONZEPT.md, Baustein B).
//   leifui synthese                  (schneller Offline-Selbsttest aller 8 Eingriffe gegen die Regelschicht)
//   leifui synthese --url https://…  (injiziert alle 8 Eingriffe per CSS im Browser und misst Recall)
//   leifui synthese --sitzung        (nutzt leifui.json → sitzung)
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { berichtBasis } from "./orte.mjs";
import { EINGRIFFE, sensibilitaetAuswerten, syntheseBericht } from "./synthese-regeln.mjs";
import { bewerten, personasLaden } from "./testpersonen-regeln.mjs";

const SAUBERE_BASIS = {
  url: "https://beispiel.local/",
  vw: 390,
  vh: 844,
  ladezeitMs: 600,
  ueberlaufX: false,
  text: "Hallo Welt. Starte deine Aufgabe einfach und schnell. Alles ist klar aufgebaut.",
  schriften: [{ px: 16, zeichen: 300 }],
  kontraste: [{ text: "Hallo", verhaeltnis: 12, gross: false, textFarbe: "#111111", grundFarbe: "#ffffff", schriftPx: 16, gewicht: 400 }],
  hervorhebung: { laut: ["Starten"], bewegt: 0 },
  ziele: [
    { selektor: "button.start", text: "Starten", name: "Starten", x: 20, y: 500, w: 180, h: 48, sichtbar: true },
    { selektor: "a.hilfe", text: "Hilfe", name: "Hilfe", x: 220, y: 500, w: 90, h: 48, sichtbar: true },
  ],
  weissraum: 0.55,
  gestaltung: { knoepfe: [{ stil: "8|48|16|#111|#fff", text: "Starten" }], schatten: [{ x: 4, y: 4, unschaerfe: 0 }], kanten: [20, 20, 20, 20], farben: [{ farbe: "#111111", flaeche: 4000 }, { farbe: "#2563eb", flaeche: 2000 }], schriften: [16, 22], abstaende: [8, 16, 24], eng: 0, dekoAnimationen: 0 },
};

/** Offline-Selbsttest: prüft alle 8 synthetischen Eingriffe direkt gegen bewerten(). */
export async function selbsttest() {
  const { personas } = await personasLaden();
  const persona = personas.find((p) => p.id === "jonas-18") || personas[0];
  const geraet = { id: "handy", breite: 390, hoehe: 844, eingabe: "daumen", einhaendig: true };
  const vorher = bewerten(SAUBERE_BASIS, persona, geraet, { vorbilder: null }).befunde.map((b) => b.art);
  const laeufe = EINGRIFFE.map((e) => {
    const mutiert = e.messungEingriff(SAUBERE_BASIS);
    const gefunden = bewerten(mutiert, persona, geraet, { vorbilder: null }).befunde.map((b) => b.art);
    return { id: e.id, titel: e.titel, erwartet: e.erwarteteBefunde, gefunden, vorher };
  });
  return sensibilitaetAuswerten(laeufe);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 && !process.argv[i + 1]?.startsWith("--") ? process.argv[i + 1] : std; };
  const json = process.argv.includes("--json");
  const aus = await selbsttest();
  const ausgabe = path.resolve(arg("ausgabe", path.join(berichtBasis(), "synthese")));
  await mkdir(ausgabe, { recursive: true });
  await writeFile(path.join(ausgabe, "sensibilitaet.json"), JSON.stringify(aus, null, 2));
  await writeFile(path.join(ausgabe, "sensibilitaet.md"), syntheseBericht(aus, { quelle: "Offline-Regelprüfung (8 Eingriffe)" }));
  console.log(json ? JSON.stringify(aus, null, 2) : syntheseBericht(aus, { quelle: "Offline-Regelprüfung (8 Eingriffe)" }));
  process.exit(aus.bestanden ? 0 : 1);
}

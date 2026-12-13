#!/usr/bin/env node
// LeifUI Designer- & Experten-Goldset – erzeugt daten/goldset-experten.json aus Expertenpunkten und Vorbild-Gruppen.
//   leifui goldset [--schreiben] [--json]
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATEN } from "./orte.mjs";
import { expertenPaareAusPunkten, vorbildPaareAusGruppen, goldsetZusammenfassen } from "./experten-goldset-regeln.mjs";

const lesen = async (d) => JSON.parse(await readFile(path.join(DATEN, d), "utf8"));

export async function expertenGoldsetErzeugen({ schreiben = false } = {}) {
  const [exp, apps1, apps2] = await Promise.all([
    lesen("gold-experten.json"),
    lesen("gold-apps.json"),
    lesen("gold-apps-2.json"),
  ]);
  const experten = expertenPaareAusPunkten(exp.apps || [], { minAbstand: 0.4 });
  const markt = vorbildPaareAusGruppen(apps1.seiten || [], { max: 40, seed: 11, quelle: "gold-apps-vorbilder" });
  const holdout = vorbildPaareAusGruppen(apps2.seiten || [], { max: 40, seed: 17, quelle: "gold-apps-2-holdout" });
  const goldset = goldsetZusammenfassen({ experten, markt, holdout });
  const zielPfad = path.join(DATEN, "goldset-experten.json");
  if (schreiben) await writeFile(zielPfad, JSON.stringify(goldset, null, 2) + "\n");
  return { goldset, zielPfad };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const schreiben = process.argv.includes("--schreiben");
  const { goldset, zielPfad } = await expertenGoldsetErzeugen({ schreiben });
  if (process.argv.includes("--json")) console.log(JSON.stringify(goldset, null, 2));
  else {
    const z = goldset.zusammenfassung;
    console.log([
      `Designer- & Experten-Goldset (${goldset.massstab}):`,
      `- Kuratierte Vorbild-Paare (gold-apps): ${z.marktPaare}`,
      `- Frischer Holdout-Prüfstand (gold-apps-2): ${z.holdoutPaare}`,
      `- Experten-Paare (App Breakdown, Abstand ≥ 0,4): ${z.expertenPaare}`,
      ...(schreiben ? [`Geschrieben: ${zielPfad}`] : ["(Mit --schreiben nach daten/goldset-experten.json speichern)"]),
    ].join("\n"));
  }
}

#!/usr/bin/env node
// LeifUI Trainieren (TRAINING-KONZEPT.md, Baustein C3 & E):
// Trainiert die kleine Merkmals-Lernschicht (Bradley-Terry / logistische Regression auf Paardifferenzen),
// berechnet Leave-one-out-Güte und schreibt Bericht + Modellvorschlag. Ändert nichts automatisch.
//   leifui trainieren [--daten ordner] [--goldset datei.json] [--ausgabe ordner] [--json]
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATEN, berichtBasis, projektWurzel } from "./orte.mjs";
import { merkmaleExtrahieren, logistikPaareTrainieren, leaveOneOut, leaveWebsitesOut, driftPruefen, lernschichtBericht } from "./lernschicht-regeln.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 && !process.argv[i + 1]?.startsWith("--") ? process.argv[i + 1] : std; };
const lesen = async (d) => JSON.parse(await readFile(d, "utf8"));

const goldPfad = (angabe) => {
  if (!angabe || angabe === "markt") return path.join(DATEN, "goldset-markt.json");
  if (angabe === "experten") return path.join(DATEN, "goldset-experten.json");
  return path.resolve(projektWurzel(), angabe);
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const goldDatei = goldPfad(arg("goldset", "markt"));
  const datenOrdner = path.resolve(projektWurzel(), arg("daten", path.join(berichtBasis(), "gold-apps")));
  const ausgabe = path.resolve(arg("ausgabe", path.join(berichtBasis(), "training")));
  if (!existsSync(path.join(datenOrdner, "daten.json"))) {
    console.error(`Keine Merkmalsdaten in ${datenOrdner} (daten.json fehlt).`);
    process.exit(2);
  }
  const gold = await lesen(goldDatei);
  const daten = await lesen(path.join(datenOrdner, "daten.json"));
  const uiclip = existsSync(path.join(datenOrdner, "uiclip.json")) ? await lesen(path.join(datenOrdner, "uiclip.json")) : {};
  const merkmaleJeSeite = Object.fromEntries(daten.map((d) => [d.design, merkmaleExtrahieren(d, { uiclip: uiclip[d.design] ?? null })]));
  const modell = logistikPaareTrainieren(gold.paare || [], merkmaleJeSeite);
  const loo = leaveOneOut(gold.paare || [], merkmaleJeSeite);
  const lowo = leaveWebsitesOut(gold.paare || [], merkmaleJeSeite);
  const modellDatei = path.join(ausgabe, "lernschicht-modell.json");
  const vorher = existsSync(modellDatei) ? await lesen(modellDatei).catch(() => null) : null;
  const drift = driftPruefen(vorher?.lowo?.quote ?? vorher?.loo?.quote ?? null, lowo.quote ?? loo.quote);
  const md = lernschichtBericht(modell, loo, { lowo, drift, quelle: path.basename(goldDatei) });
  await mkdir(ausgabe, { recursive: true });
  await writeFile(modellDatei, JSON.stringify({ zeit: new Date().toISOString(), goldset: path.basename(goldDatei), modell, lowo, loo, drift }, null, 2));
  await writeFile(path.join(ausgabe, "lernschicht-bericht.md"), md);
  if (process.argv.includes("--json")) console.log(JSON.stringify({ modell, lowo, loo, drift }, null, 2));
  else console.log(md);
}

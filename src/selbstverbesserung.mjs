#!/usr/bin/env node
// LeifUI Selbstverbesserung (CLI & API):
// Prüft Synthese-Gate, sucht über website-disjunktes LOWO bessere Lernschicht-Gewichte,
// prüft per Sperrklinke und übernimmt Gewichte nur bei nachgewiesenem Gewinn.
//   leifui selbstverbessern [--goldset experten|markt] [--daten ordner] [--anwenden] [--json]
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATEN, berichtBasis, projektWurzel } from "./orte.mjs";
import { selbsttest as syntheseSelbsttest } from "./synthese.mjs";
import { merkmaleExtrahieren } from "./lernschicht-regeln.mjs";
import { urteileLaden } from "./urteil.mjs";
import { stabilePaare } from "./urteil-regeln.mjs";
import { hyperparameterSuchen, sperrklinkePruefen, selbstverbesserungBericht } from "./selbstverbesserung-regeln.mjs";

const lesen = async (d) => JSON.parse(await readFile(d, "utf8"));
const goldPfad = (angabe, wurzel) => {
  if (!angabe || angabe === "experten") return path.join(DATEN, "goldset-experten.json");
  if (angabe === "markt") return path.join(DATEN, "goldset-markt.json");
  return path.resolve(wurzel, angabe);
};

export async function selbstverbessern({
  goldset = "experten",
  datenOrdner = null,
  anwenden = false,
  wurzel = projektWurzel(),
} = {}) {
  const goldDatei = goldPfad(goldset, wurzel);
  const ordner = datenOrdner ? path.resolve(wurzel, datenOrdner) : path.join(berichtBasis(), "gold-apps");
  const synthese = await syntheseSelbsttest();

  const gewichteDatei = path.join(DATEN, "lernschicht-gewichte.json");
  const altStand = existsSync(gewichteDatei) ? await lesen(gewichteDatei).catch(() => null) : null;

  if (!existsSync(path.join(ordner, "daten.json"))) {
    return {
      aktion: "behalten",
      grund: `Keine Merkmalsdaten in ${ordner} (daten.json fehlt) — aktueller Stand beibehalten.`,
      synthese,
      altStand,
      bester: null,
    };
  }

  const gold = await lesen(goldDatei);
  const lokaleUrteile = await urteileLaden(wurzel);
  const stabileLokal = stabilePaare(lokaleUrteile);
  const paare = [...(gold.paare || []), ...stabileLokal];

  const daten = await lesen(path.join(ordner, "daten.json"));
  const uiclip = existsSync(path.join(ordner, "uiclip.json")) ? await lesen(path.join(ordner, "uiclip.json")) : {};
  const merkmaleJeSeite = Object.fromEntries(daten.map((d) => [d.design, merkmaleExtrahieren(d, { uiclip: uiclip[d.design] ?? null })]));

  const { bester, kandidaten } = hyperparameterSuchen(paare, merkmaleJeSeite);
  const entscheidung = sperrklinkePruefen({
    altLowo: altStand?.goldset === path.basename(goldDatei) ? altStand.lowo : null,
    neuLowo: bester?.lowo || null,
    syntheseRecall: synthese.recall ?? 0,
    testsOk: true,
  });

  const zeit = new Date().toISOString();
  const md = selbstverbesserungBericht({ zeit, goldset: path.basename(goldDatei), altStand, bester, entscheidung, kandidaten, synthese });

  let gespeichert = false;
  if (anwenden && entscheidung.aktion === "uebernehmen" && bester) {
    await writeFile(gewichteDatei, JSON.stringify({
      zeit,
      goldset: path.basename(goldDatei),
      l2: bester.l2,
      schritte: bester.schritte,
      lowo: bester.lowo,
      loo: bester.loo,
      gewichte: bester.modell.gewichte,
      merkmale: bester.modell.merkmale,
      grund: entscheidung.grund,
    }, null, 2) + "\n");
    gespeichert = true;
  }

  const berichtsOrdner = path.join(berichtBasis(), "selbstverbesserung");
  await mkdir(berichtsOrdner, { recursive: true });
  await writeFile(path.join(berichtsOrdner, "bericht.md"), md);
  await writeFile(path.join(berichtsOrdner, "bericht.json"), JSON.stringify({ zeit, goldset: path.basename(goldDatei), entscheidung, gespeichert, bester: bester ? { l2: bester.l2, schritte: bester.schritte, lowo: bester.lowo, loo: bester.loo, gewichte: bester.modell.gewichte } : null }, null, 2));

  return { zeit, goldset: path.basename(goldDatei), entscheidung, gespeichert, synthese, altStand, bester, md };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 && !process.argv[i + 1]?.startsWith("--") ? process.argv[i + 1] : std; };
  const res = await selbstverbessern({
    goldset: arg("goldset", "experten"),
    datenOrdner: arg("daten", null),
    anwenden: process.argv.includes("--anwenden"),
  });
  if (process.argv.includes("--json")) console.log(JSON.stringify(res, null, 2));
  else console.log(res.md || res.grund);
}

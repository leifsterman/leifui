#!/usr/bin/env node
// LeifUI Semantischer Layout-Diff: vergleicht zwei Messungen/Berichte auf echte Layout-Regressionen.
//   leifui diff <vorher.json> <nachher.json> [--json]
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { layoutDiff, layoutDiffBericht } from "./layout-diff-regeln.mjs";

function extrahieren(roh) {
  if (roh?.laeufe?.[0]?.messung) return roh.laeufe[0].messung;
  if (roh?.bildschirme?.[0]) return roh.bildschirme[0];
  return roh;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (args.length < 2) {
    console.error("Aufruf: leifui diff <vorher.json> <nachher.json> [--json]");
    process.exit(2);
  }
  const [vPfad, nPfad] = args.map((a) => path.resolve(a));
  const vorher = extrahieren(JSON.parse(await readFile(vPfad, "utf8")));
  const nachher = extrahieren(JSON.parse(await readFile(nPfad, "utf8")));
  const diff = layoutDiff(vorher, nachher);
  const md = layoutDiffBericht(diff, { vorherName: path.basename(vPfad), nachherName: path.basename(nPfad) });
  console.log(process.argv.includes("--json") ? JSON.stringify({ ...diff, md }, null, 2) : md);
  process.exit(diff.bestanden ? 0 : 1);
}

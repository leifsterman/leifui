#!/usr/bin/env node
// LeifUI Designziele – Profile aus daten/ziele/ laden, mischen und anzeigen.
//   leifui ziele                           (alle mitgelieferten Profile auflisten)
//   leifui ziele ultra-minimal             (ein Profil im Detail anzeigen)
//   leifui ziele ultra-minimal:70,verspielt:30 --json
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATEN } from "./orte.mjs";
import { zielAngabeParsen, zielMischen, zieleFormatieren } from "./ziele-regeln.mjs";

const ORDNER = path.join(DATEN, "ziele");

/** Alle mitgelieferten Designziel-Profile aus daten/ziele/ laden. */
export async function zieleLaden() {
  const dateien = (await readdir(ORDNER).catch(() => [])).filter((f) => f.endsWith(".json")).sort();
  const profile = [];
  for (const f of dateien) profile.push(JSON.parse(await readFile(path.join(ORDNER, f), "utf8")));
  return profile;
}

/** Löst eine Profilangabe (z. B. „ultra-minimal“ oder „ultra-minimal:70,verspielt:30“) in ein Zielprofil auf. */
export async function zielProfilAufloesen(angabe) {
  if (!angabe) return null;
  const alle = await zieleLaden();
  const karte = new Map(alle.map((p) => [p.id.toLowerCase(), p]));
  const teile = zielAngabeParsen(angabe);
  const eintraege = teile.map(({ id, anteil }) => {
    const p = karte.get(id);
    if (!p) throw new Error(`Unbekanntes Designziel-Profil „${id}“. Verfügbar: ${[...karte.keys()].join(", ")}`);
    return { profil: p, anteil };
  });
  return zielMischen(eintraege);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const json = process.argv.includes("--json");
  const angabe = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (angabe) {
    const p = await zielProfilAufloesen(angabe);
    console.log(json ? JSON.stringify(p, null, 2) : `${p.name} [${p.id}]\n${p.beschreibung}\nHinweis: ${p.hinweis}\nGrenzen: ${JSON.stringify(p.grenzen)}\nRubrik-Gewichte: ${JSON.stringify(p.rubrikGewichte)}`);
  } else {
    const alle = await zieleLaden();
    console.log(json ? JSON.stringify(alle, null, 2) : zieleFormatieren(alle));
  }
}

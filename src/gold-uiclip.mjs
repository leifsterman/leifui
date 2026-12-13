#!/usr/bin/env node
// LeifUI – UIClip-Werte (0–1) für die Fotos eines Gold-Ordners (gold-erzeugen.mjs / gold-apps.mjs) → uiclip.json.
//   node leifui/src/gold-uiclip.mjs werkzeuge/berichte/gold-apps
// Braucht die Umgebung aus `leifui modell -- --einrichten` (leifui/.venv).
import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { PAKET, SRC, projektWurzel } from "./orte.mjs";

const ordner = path.resolve(projektWurzel(), process.argv[2] || "werkzeuge/berichte/gold");
const python = path.join(PAKET, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
if (!existsSync(python)) { console.error("Keine UIClip-Umgebung. Einmalig: node leifui/src/testpersonen-modell.mjs --einrichten"); process.exit(1); }
const daten = JSON.parse(await readFile(path.join(ordner, "daten.json"), "utf8"));
const auftrag = daten.map((d) => ({ bild: path.join(ordner, d.bild), beschreibung: "mobile app home screen" }));
const datei = path.join(ordner, "uiclip-auftrag.json");
await writeFile(datei, JSON.stringify(auftrag));
const r = spawnSync(python, [path.join(SRC, "testpersonen-uiclip.py"), datei], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (r.status !== 0) { console.error(r.stderr.slice(-1500)); process.exit(1); }
const ergebnis = JSON.parse(r.stdout);
const werte = {};
daten.forEach((d, i) => { if (ergebnis[i]?.qualitaet != null) werte[d.design] = ergebnis[i].qualitaet; else console.log(`${d.design}: ${ergebnis[i]?.fehler}`); });
await writeFile(path.join(ordner, "uiclip.json"), JSON.stringify(werte, null, 2));
for (const [k, v] of Object.entries(werte).sort((a, b) => b[1] - a[1])) console.log(`${k.padEnd(12)} ${v}`);

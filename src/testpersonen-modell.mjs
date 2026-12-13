#!/usr/bin/env node
// LeifUI Live-Tester – trainiertes Qualitätsmodell (UIClip) auf die Bildschirmfotos des letzten Messlaufs.
//
//   npm run leifui-live:modell -- --einrichten   einmalig: Python-Umgebung mit torch (CPU), transformers, pillow
//   npm run leifui-live:modell                   bewertet alle Läufe aus dem Berichtsordner
//
// Die Umgebung liegt in leifui/.venv (nicht im Git). Das Modell (≈ 605 MB, MIT-Lizenz) lädt
// beim ersten Lauf in den Hugging-Face-Cache. Ohne Umgebung endet das Werkzeug mit einem Hinweis.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { personasLaden, personaVollstaendig, personaFuerAlter, berichtMd, uiclipAnwenden, uiclipBeschreibung } from "./testpersonen-regeln.mjs";

import { SRC, PAKET, berichtOrdner } from "./orte.mjs";
const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const ausgabe = path.resolve(arg("ausgabe", berichtOrdner()));
const umgebung = path.join(PAKET, ".venv");
const python = path.join(umgebung, process.platform === "win32" ? "Scripts/python.exe" : "bin/python");

if (process.argv.includes("--einrichten")) {
  const basis = process.platform === "win32" ? "py" : "python3";
  const schritt = (befehl, args) => { console.log(`> ${befehl} ${args.join(" ")}`); const r = spawnSync(befehl, args, { stdio: "inherit" }); if (r.status !== 0) process.exit(r.status || 1); };
  if (!existsSync(python)) schritt(basis, ["-m", "venv", umgebung]);
  schritt(python, ["-m", "pip", "install", "--upgrade", "pip"]);
  schritt(python, ["-m", "pip", "install", "torch", "--index-url", "https://download.pytorch.org/whl/cpu"]);
  schritt(python, ["-m", "pip", "install", "transformers", "pillow"]);
  console.log("Umgebung bereit. Das Modell lädt beim ersten Lauf: npm run leifui-live:modell");
  process.exit(0);
}

if (!existsSync(python)) {
  console.log("Kein Qualitätsmodell eingerichtet. Einmalig: npm run leifui-live:modell -- --einrichten (lädt torch CPU, transformers, pillow und beim ersten Lauf ≈ 605 MB Modell).");
  process.exit(0);
}
const berichtDatei = path.join(ausgabe, "testpersonen.json");
const bericht = JSON.parse(await readFile(berichtDatei, "utf8").catch(() => "null"));
if (!bericht) throw new Error(`Kein Messlauf in ${ausgabe}. Zuerst: npm run leifui-live`);

const laeufe = bericht.laeufe.filter((l) => l.bild && existsSync(path.join(ausgabe, l.bild)));
const auftrag = laeufe.map((l) => ({ bild: path.join(ausgabe, l.bild), beschreibung: uiclipBeschreibung(l) }));
const auftragDatei = path.join(ausgabe, "uiclip-auftrag.json");
await writeFile(auftragDatei, JSON.stringify(auftrag));
console.log(`UIClip: ${auftrag.length} Bildschirmfoto(s) …`);
const r = spawnSync(python, [path.join(SRC, "testpersonen-uiclip.py"), auftragDatei], { encoding: "utf8", maxBuffer: 1 << 24, env: { ...process.env, PYTHONIOENCODING: "utf-8", HF_HUB_DISABLE_TELEMETRY: "1" } });
if (r.status !== 0) { console.error(r.stderr.split("\n").slice(-8).join("\n")); process.exit(1); }
const ergebnisse = JSON.parse(r.stdout).map((e) => ({ ...e, bild: path.basename(e.bild || "") }));
const n = uiclipAnwenden(bericht.laeufe, ergebnisse);
for (const l of bericht.laeufe.filter((x) => x.uiclip)) console.log(`${l.uiclip.qualitaet != null ? l.uiclip.qualitaet.toFixed(2) : "Fehler"}  ${l.persona} ${l.geraet} ${l.url}${l.uiclip.tipps?.length ? `  (${l.uiclip.tipps.map((t) => t.fehler).join(", ")})` : ""}`);

await writeFile(berichtDatei, JSON.stringify(bericht, null, 2));
const benannt = (await personasLaden()).personas.map(personaVollstaendig);
const personaVon = (id) => benannt.find((p) => p.id === id) || personaFuerAlter(String(id).replace(/\D/g, "") || 30);
await writeFile(path.join(ausgabe, "testpersonen.md"), berichtMd(bericht.laeufe, { personas: bericht.personas.map((p) => ({ ...personaVon(p.id), ...p })) }));
console.log(`\n${n} Lauf/Läufe bewertet. Bericht: ${path.join(ausgabe, "testpersonen.md")}`);

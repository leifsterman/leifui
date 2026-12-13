#!/usr/bin/env node
// Kalibrierung der Testpersonen mit echten Tests: Vergleicht Ergebnisse echter Menschen
// (leifui/daten/kalibrierung/*.json, Vorlage: vorlage.json, Ablauf: TESTPROTOKOLL.md)
// mit dem letzten Simulationslauf und schlägt angepasste Werte vor. Ändert nichts selbst.
//
//   node leifui/src/testpersonen-kalibrieren.mjs [--ordner leifui/daten/kalibrierung]
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { kalibrieren } from "./testpersonen-regeln.mjs";
import { DATEN, berichtOrdner } from "./orte.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const ordner = path.resolve(arg("ordner", path.join(DATEN, "kalibrierung")));
const ausgabe = berichtOrdner();

const simulation = JSON.parse(await readFile(path.join(ausgabe, "testpersonen.json"), "utf8").catch(() => "null"));
if (!simulation) throw new Error("Kein Simulationslauf. Zuerst: leifui pruefen");
const echte = [];
for (const datei of (await readdir(ordner).catch(() => [])).filter((n) => n.endsWith(".json") && n !== "vorlage.json")) {
  const inhalt = JSON.parse(await readFile(path.join(ordner, datei), "utf8"));
  echte.push(...(Array.isArray(inhalt) ? inhalt : inhalt.ergebnisse || []));
}
if (!echte.length) { console.log(`Keine echten Ergebnisse in ${ordner}. Vorlage: vorlage.json kopieren und ausfüllen.`); process.exit(0); }

const k = kalibrieren(simulation, echte);
const z = [
  "# LeifUI Live-Tester – Kalibrierung mit echten Menschen", "", `${k.anzahl} echte Ergebnisse gegen den Lauf vom ${simulation.zeit.slice(0, 16).replace("T", " ")} UTC.`, "",
  `- Aufgabenerfolg stimmt überein: ${k.aufgabenUebereinstimmung ?? "–"} %`,
  `- Echte Zeit ÷ simulierte Zeit (Median): ${k.zeitFaktor ?? "–"}`,
  `- Farbigkeit echt − Modell (Mittel): ${k.farbigkeitAbweichung ?? "–"}`,
  `- Komplexität echt − Modell (Mittel): ${k.komplexitaetAbweichung ?? "–"}`, "",
  "## Vorschläge", "", ...(k.vorschlaege.length ? k.vorschlaege.map((v) => `- ${v}`) : ["- Keine: Modell und echte Tests liegen nah beieinander."]), "",
  "## Wo echte Menschen gezögert haben", "", ...(echte.filter((e) => e.zoegern?.length || e.notiz).map((e) => `- ${e.seite} (${e.alter} J., ${e.geraet}, ${e.aufgabe || "Eindruck"}): ${[...(e.zoegern || []), e.notiz].filter(Boolean).join("; ")}`)), "",
  "## Einzelne Ergebnisse", "", "| Seite | Alter | Gerät | Aufgabe | echt | simuliert | Sekunden echt / sim. |", "|---|---:|---|---|---|---|---|",
  ...k.zeilen.map((r) => r.fehlt ? `| ${r.e.seite} | ${r.e.alter} | ${r.e.geraet} | ${r.e.aufgabe} | ${r.e.erfolg ? "geschafft" : "nicht geschafft"} | kein passender Lauf | – |`
    : `| ${r.e.seite} | ${r.e.alter} | ${r.e.geraet} | ${r.e.aufgabe} | ${r.e.erfolg ? "geschafft" : "nicht geschafft"} | ${r.simErfolg} | ${r.e.sekunden ?? "–"} / ${r.simZeit ?? "–"} |`),
];
await writeFile(path.join(ausgabe, "kalibrierung.md"), z.join("\n") + "\n");
console.log(z.slice(0, z.indexOf("## Einzelne Ergebnisse")).join("\n"));
console.log(`\nBericht: ${path.join(ausgabe, "kalibrierung.md")}`);

#!/usr/bin/env node
// LeifUI – Wiederholungstest: dieselben Paare noch einmal, Seiten vertauscht (misst, wie stabil dein Urteil ist; Obergrenze für jeden Bewerter).
//   node leifui/src/gold-wiederholung.mjs begruendung.json [--ausgabe werkzeuge/berichte/gold-apps]
// Schreibt wiederholung.html (Urteile speichern → urteile.json) und wiederholung-paare.json (Zuordnung für gold-wiederholung-auswerten.mjs).
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { projektWurzel } from "./orte.mjs";
import { urteilSeite } from "./gold-urteilseite.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const ausgabe = path.resolve(projektWurzel(), arg("ausgabe", "werkzeuge/berichte/gold-apps"));
const quelle = process.argv.slice(2).find((a, i, l) => !a.startsWith("--") && l[i - 1] !== "--ausgabe");
const roh = JSON.parse(await readFile(quelle, "utf8"));
// Quelle: begruendungen.json (Liste mit id, wahl) oder urteile.json (Objekt mit urteile); „gleich“ und Übersprungene entfallen nicht, sie werden mit wiederholt.
const alt = (Array.isArray(roh) ? roh : roh.urteile).map((x) => ({ id: x.id, wahl: x.wahl || x.urteil }));
const paare = JSON.parse(await readFile(path.join(ausgabe, "paare.json"), "utf8"));
const neu = alt.map((x, n) => {
  const p = paare.find((q) => q.id === x.id);
  return { id: 1000 + x.id, ursprung: x.id, a: p.b, b: p.a, bildA: p.bildB, bildB: p.bildA, frueher: x.wahl === "A" ? p.a : x.wahl === "B" ? p.b : "gleich" };
});
// Reihenfolge mischen, damit die Paare nicht in der alten Reihenfolge kommen.
let s = 7; const z = () => (s = (s * 48271) % 2147483647) / 2147483647;
for (let i = neu.length - 1; i > 0; i--) { const k = Math.floor(z() * (i + 1)); [neu[i], neu[k]] = [neu[k], neu[i]]; }
await writeFile(path.join(ausgabe, "wiederholung-paare.json"), JSON.stringify(neu, null, 2));
await writeFile(path.join(ausgabe, "wiederholung.html"), urteilSeite(neu.map(({ frueher, ursprung, ...p }) => p), "Wiederholung: Welche App-Startseite ist besser gestaltet und leichter zu bedienen (am Handy)?"));
console.log(`${neu.length} Paare mit vertauschten Seiten: ${path.join(ausgabe, "wiederholung.html")}`);

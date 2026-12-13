#!/usr/bin/env node
// LeifUI – Stabilität deines Urteils (zwei Durchgänge, Seiten vertauscht) und Güte der Bewerter auf den stabilen Paaren.
//   node leifui/src/gold-wiederholung-auswerten.mjs <urteile-durchgang1.json> <urteile-durchgang2.json> [--ausgabe werkzeuge/berichte/gold-apps]
// Durchgang 2 stammt aus wiederholung.html (ids 1000+id, A/B vertauscht). Schreibt gold-stabil.json (Goldset) und stabilitaet.md.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { projektWurzel } from "./orte.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const ausgabe = path.resolve(projektWurzel(), arg("ausgabe", "werkzeuge/berichte/gold-apps"));
const dateien = process.argv.slice(2).filter((a, i, l) => !a.startsWith("--") && l[i - 1] !== "--ausgabe");
const lesen = async (d) => JSON.parse(await readFile(d, "utf8"));
const liste = (r) => (Array.isArray(r) ? r : r.urteile || []);
const d1 = liste(await lesen(dateien[0])), d2 = liste(await lesen(dateien[1]));
const daten = Object.fromEntries((await lesen(path.join(ausgabe, "daten.json"))).map((d) => [d.design, d]));
const uiclip = await lesen(path.join(ausgabe, "uiclip.json")).catch(() => ({}));
const sieger = (u) => (u.urteil === "A" ? u.a : u.urteil === "B" ? u.b : null);
const zweite = new Map(d2.map((u) => [u.id - 1000, u]));

let gleich = 0, umgekehrt = 0, einMalGleich = 0, beideGleich = 0;
const stabil = [];
for (const u of d1) {
  const v = zweite.get(u.id); if (!v) continue;
  const s1 = sieger(u), s2 = sieger(v);
  if (!s1 && !s2) { beideGleich++; continue; }
  if (!s1 || !s2) { einMalGleich++; continue; }
  if (s1 === s2) { gleich++; stabil.push({ id: u.id, sieger: s1, verlierer: s1 === u.a ? u.b : u.a }); } else umgekehrt++;
}
const entschieden = gleich + umgekehrt;
const pr = (x) => `${(x * 100).toFixed(0)} %`;
const aposition = (L) => { const n = L.filter((u) => u.urteil === "A" || u.urteil === "B"); return n.length ? n.filter((u) => u.urteil === "A").length / n.length : null; };

function gueteAuf(paare, wert) {
  let ok = 0, n = 0;
  for (const p of paare) { const a = wert(p.sieger), b = wert(p.verlierer); if (a == null || b == null) continue; n++; ok += a === b ? 0.5 : a > b ? 1 : 0; }
  return { n, quote: n ? ok / n : null, unsicher: n ? Math.sqrt((ok / n) * (1 - ok / n) / n) * 1.96 : null };
}
const bewerter = [["Heutiger Punktwert", (k) => daten[k]?.punkte], ["UIClip", (k) => uiclip[k]], ["Ruf (gut/schwach)", (k) => (daten[k]?.gruppe === "gut" ? 1 : 0)]];
const zeile = ([n, w]) => { const g = gueteAuf(stabil, w); return `| ${n} | ${g.n} | ${g.quote == null ? "–" : pr(g.quote)} | ${g.unsicher == null ? "–" : "±" + (g.unsicher * 100).toFixed(0) + " Pp"} |`; };

const text = [
  `# Stabilität des Urteils (${new Date().toISOString().slice(0, 10)})`,
  "",
  `Verglichen: ${d1.length} Paare im 1. Durchgang, ${d2.length} im 2. (Seiten vertauscht).`,
  "",
  "| | Paare |", "|---|---:|",
  `| beide Male derselbe Sieger | ${gleich} |`,
  `| beide Male umgekehrt entschieden | ${umgekehrt} |`,
  `| einmal „gleich“, einmal Sieger | ${einMalGleich} |`,
  `| beide Male „gleich“ | ${beideGleich} |`,
  "",
  `**Stabilität bei Paaren mit zwei Siegern: ${entschieden ? pr(gleich / entschieden) : "–"}** (${gleich} von ${entschieden}). Reiner Zufall wäre 50 %.`,
  `Anteil „A“ gewählt: 1. Durchgang ${pr(aposition(d1))}, 2. Durchgang ${pr(aposition(d2))} (50 % wäre ohne Positionsneigung).`,
  "",
  `## Bewerter auf den ${stabil.length} stabilen Paaren (Goldset)`,
  "",
  "| Bewerter | Paare | Treffer | ± (95 %) |", "|---|---:|---:|---:|",
  ...bewerter.map(zeile),
  "",
  "Obergrenze für jeden Bewerter ist die Stabilität des Urteils: Wer das Urteil nicht zweimal gleich fällt, kann von einem Modell nicht mehr verlangen.",
].join("\n");
await writeFile(path.join(ausgabe, "gold-stabil.json"), JSON.stringify(stabil, null, 2));
await writeFile(path.join(ausgabe, "stabilitaet.md"), text);
console.log(text);

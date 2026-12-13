#!/usr/bin/env node
// LeifUI Regression: misst den Juror (mit Rubrik) gegen das feste Goldset und vergleicht mit der Baseline.
//   leifui regression [--bilder werkzeuge/berichte/gold-apps] [--parallel 4] [--modell sonnet]
//        [--aus juror.json]            (vorhandenen Lauf statt neuer Aufrufe auswerten)
//        [--baseline-schreiben]        (aktuelles Ergebnis als neue Baseline sichern)
//        [--wiederholung vorheriger-lauf.json]   (zusätzlich Selbststabilität gegen einen früheren Lauf)
// Exitcode 1 nur bei „schlechter“ (deutlicher Rückgang). Jeder Lauf kostet 2 Juror-Aufrufe je Paar.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATEN, berichtBasis, projektWurzel } from "./orte.mjs";
import { jurorVergleich, rubrikLaden } from "./juror.mjs";
import { kennzahlen, vergleichen, selbststabilitaet, EXIT } from "./regression-regeln.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 && !process.argv[i + 1]?.startsWith("--") ? process.argv[i + 1] : std; };
const lesen = async (d) => JSON.parse(await readFile(d, "utf8"));

/** Paare mit zufälliger Position des Siegers; Seed fest → wiederholbar. */
export function paarePlanen(goldset, seed = 5) {
  let z = seed; const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
  return goldset.paare.map((s) => { const tausch = zufall() < 0.5; return { id: s.id, erste: tausch ? s.verlierer : s.sieger, zweite: tausch ? s.sieger : s.verlierer, erwartet: tausch ? "zweite" : "erste" }; });
}

const goldPfad = (angabe) => {
  if (!angabe || angabe === "markt") return path.join(DATEN, "goldset-markt.json");
  if (angabe === "experten") return path.join(DATEN, "goldset-experten.json");
  return path.resolve(projektWurzel(), angabe);
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const goldset = await lesen(goldPfad(arg("goldset", "markt")));
  const basisDatei = path.join(DATEN, "regression-baseline.json");
  const baseline = existsSync(basisDatei) ? await lesen(basisDatei) : null;
  const rubrik = await rubrikLaden(arg("rubrik", "rubrik"));
  let paare, bilderHash = null;
  if (arg("aus", null)) {
    const alt = await lesen(path.resolve(arg("aus")));
    paare = alt.paare.map((p) => ({ id: p.id, erste: p.erste, zweite: p.zweite, erwartet: p.erwartet, urteil: p.urteil }));
  } else {
    const ordner = path.resolve(projektWurzel(), arg("bilder", path.join(berichtBasis(), "gold-apps")));
    if (!existsSync(path.join(ordner, "daten.json"))) { console.error(`Keine Bilder in ${ordner}. Aufnehmen: node leifui/src/gold-apps.mjs (oder --bilder <ordner>).`); process.exit(2); }
    const daten = Object.fromEntries((await lesen(path.join(ordner, "daten.json"))).map((d) => [d.design, d]));
    const bild = (n) => { const web = path.join(ordner, "bilder-web", `${n}.jpg`); return existsSync(web) ? web : path.join(ordner, daten[n].bild); };
    paare = paarePlanen(goldset); let next = 0;
    bilderHash = {}; for (const n of new Set(paare.flatMap((p) => [p.erste, p.zweite]))) bilderHash[n] = createHash("sha256").update(await readFile(bild(n))).digest("hex").slice(0, 12);
    await Promise.all(Array.from({ length: Number(arg("parallel", 4)) }, async () => {
      while (next < paare.length) {
        const p = paare[next++];
        try { const r = await jurorVergleich(bild(p.erste), bild(p.zweite), { ziel: arg("ziel", "klar verständlich und einfach zu bedienen"), rubrik, modell: arg("modell", "sonnet"), anbieter: arg("anbieter", process.env.LEIFUI_ANBIETER || "claude") }); p.urteil = r.urteil; console.log(`${p.urteil === p.erwartet ? "✓" : p.urteil === "unsicher" ? "?" : "✗"} ${p.id}: ${p.erste} / ${p.zweite} → ${p.urteil}`); }
        catch (e) { p.urteil = "unsicher"; console.log(`FEHLER ${p.id}: ${e.message.split("\n")[0]}`); }
      }
    }));
  }
  const k = kennzahlen(paare);
  const v = vergleichen(baseline?.kennzahlen, k);
  const geaendert = bilderHash && baseline?.bilderHash ? Object.keys(bilderHash).filter((n) => baseline.bilderHash[n] && baseline.bilderHash[n] !== bilderHash[n]) : [];
  const lauf = { zeit: new Date().toISOString(), bilderHash, bilderGeaendert: geaendert, modell: arg("modell", "sonnet"), rubrik: rubrik.version, goldset: goldset.paare.length, kennzahlen: k, vergleich: v, paare };
  if (arg("wiederholung", null)) lauf.selbststabilitaet = selbststabilitaet((await lesen(path.resolve(arg("wiederholung")))).paare, paare);
  const ausgabe = path.join(berichtBasis(), "regression"); await mkdir(ausgabe, { recursive: true });
  const datei = path.join(ausgabe, `lauf-${lauf.zeit.slice(0, 19).replace(/[:T]/g, "-")}.json`);
  await writeFile(datei, JSON.stringify(lauf, null, 2));
  if (process.argv.includes("--baseline-schreiben")) await writeFile(basisDatei, JSON.stringify({ zeit: lauf.zeit, modell: lauf.modell, rubrik: lauf.rubrik, goldset: lauf.goldset, kennzahlen: k, bilderHash }, null, 2));
  const pr = (x) => (x == null ? "–" : `${(x * 100).toFixed(0)} %`);
  console.log(`\nJuror ${lauf.modell}, Rubrik v${lauf.rubrik}: ${k.treffer}/${k.entschieden} = ${pr(k.quote)} (95 %: ${pr(k.untere)}–${pr(k.obere)}), unsicher ${k.unsicher}.\n${geaendert.length ? `ACHTUNG: ${geaendert.length} Bilder haben sich seit der Baseline geändert (${geaendert.join(", ")}); Vergleich eingeschränkt.\n` : ""}Vergleich: ${v.stand} – ${v.text}${lauf.selbststabilitaet ? `\nSelbststabilität gegen früheren Lauf: ${lauf.selbststabilitaet.gleich}/${lauf.selbststabilitaet.verglichen} = ${pr(lauf.selbststabilitaet.quote)}` : ""}\nLauf: ${datei}${process.argv.includes("--baseline-schreiben") ? "\nBaseline geschrieben." : ""}`);
  process.exit(EXIT[v.stand] ?? 0);
}

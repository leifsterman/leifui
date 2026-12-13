#!/usr/bin/env node
// LeifUI Prüfstand (Phase 7): Misst Regel-Punktwert, UIClip, Merkmals-Lernschicht (LOO) und KI-Juror
// nebeneinander auf demselben Goldset und erzeugt eine datierte Vergleichstabelle.
//   leifui pruefstand [--daten ordner] [--goldset datei.json] [--laeufe a.json,b.json] [--ausgabe ordner] [--json]
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATEN, berichtBasis, projektWurzel } from "./orte.mjs";
import { merkmaleExtrahieren, leaveOneOut, leaveWebsitesOut } from "./lernschicht-regeln.mjs";
import { bewerterAuswerten, pruefstandTabelle } from "./pruefstand-regeln.mjs";

const lesen = async (d) => JSON.parse(await readFile(d, "utf8"));

const goldPfad = (angabe) => {
  if (!angabe || angabe === "experten") return path.join(DATEN, "goldset-experten.json");
  if (angabe === "markt") return path.join(DATEN, "goldset-markt.json");
  return path.resolve(projektWurzel(), angabe);
};

export async function pruefstandLaufen({ goldDatei = path.join(DATEN, "goldset-experten.json"), datenOrdner = path.join(berichtBasis(), "gold-apps"), baselineDatei = path.join(DATEN, "regression-baseline.json"), extraLaeufe = [] } = {}) {
  const gold = await lesen(goldDatei);
  const paare = gold.paare || [];
  const eintraege = [];

  if (existsSync(path.join(datenOrdner, "daten.json"))) {
    const daten = await lesen(path.join(datenOrdner, "daten.json"));
    const punkteMap = Object.fromEntries(daten.map((d) => [d.design, d.punkte]));
    eintraege.push(bewerterAuswerten("Regel-Punktwert", paare, punkteMap, { typ: "Regeln", hinweis: "Heutige Summen-Punktzahl ohne Lernen" }));

    const uiclipPfad = path.join(datenOrdner, "uiclip.json");
    const uiclip = existsSync(uiclipPfad) ? await lesen(uiclipPfad) : {};
    if (Object.keys(uiclip).length) {
      eintraege.push(bewerterAuswerten("UIClip (allein)", paare, uiclip, { typ: "Bildmodell", hinweis: "UIST 2024, Zero-Shot" }));
    }

    const merkmaleJeSeite = Object.fromEntries(daten.map((d) => [d.design, merkmaleExtrahieren(d, { uiclip: uiclip[d.design] ?? null })]));
    const lowo = leaveWebsitesOut(paare, merkmaleJeSeite);
    eintraege.push({
      name: "Lernschicht (Leave-Websites-Out)",
      typ: "Merkmale",
      paare: lowo.paare,
      entschieden: lowo.entschieden,
      treffer: lowo.treffer,
      unsicher: lowo.paare - lowo.entschieden,
      quote: lowo.quote,
      abdeckung: lowo.paare ? lowo.entschieden / lowo.paare : null,
      untere: lowo.untere,
      obere: lowo.obere,
      hinweis: "Website-disjunkt (kein Seiten-Leakage)",
    });

    const loo = leaveOneOut(paare, merkmaleJeSeite);
    eintraege.push({
      name: "Lernschicht (Paar-LOO)",
      typ: "Merkmale",
      paare: loo.paare,
      entschieden: loo.entschieden,
      treffer: loo.treffer,
      unsicher: loo.paare - loo.entschieden,
      quote: loo.quote,
      abdeckung: loo.paare ? loo.entschieden / loo.paare : null,
      untere: loo.untere,
      obere: loo.obere,
      hinweis: "Paar-LOO (Webseiten überlappen zwischen Folds)",
    });
  }

  if (existsSync(baselineDatei) && path.basename(goldDatei) === "goldset-markt.json") {
    const b = await lesen(baselineDatei);
    const k = b.kennzahlen;
    if (k) {
      eintraege.push({
        name: `KI-Juror (${b.modell || "claude"} + Rubrik v${b.rubrik || 1})`,
        typ: "LLM-Juror",
        paare: k.paare,
        entschieden: k.entschieden,
        treffer: k.treffer,
        unsicher: k.unsicher,
        quote: k.quote,
        abdeckung: k.abdeckung,
        untere: k.untere,
        obere: k.obere,
        hinweis: "Beide Reihenfolgen vertauscht",
      });
    }
  }

  for (const pfad of extraLaeufe) {
    if (!existsSync(pfad)) continue;
    const l = await lesen(pfad);
    const k = l.kennzahlen;
    if (k) {
      eintraege.push({
        name: `Lauf (${path.basename(pfad, ".json")})`,
        typ: l.modell || "Lauf",
        paare: k.paare,
        entschieden: k.entschieden,
        treffer: k.treffer,
        unsicher: k.unsicher,
        quote: k.quote,
        abdeckung: k.abdeckung,
        untere: k.untere,
        obere: k.obere,
        hinweis: l.selbststabilitaet?.quote != null ? `Selbststabilität ${Math.round(l.selbststabilitaet.quote * 100)} %` : "",
      });
    }
  }

  const datum = new Date().toISOString().slice(0, 10);
  return { datum, goldset: path.basename(goldDatei), paare: paare.length, eintraege, md: pruefstandTabelle(eintraege, { datum, goldsetName: path.basename(goldDatei), paare: paare.length }) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 && !process.argv[i + 1]?.startsWith("--") ? process.argv[i + 1] : std; };
  const extra = arg("laeufe", "") ? arg("laeufe", "").split(",").map((x) => path.resolve(projektWurzel(), x.trim())) : [];
  const res = await pruefstandLaufen({
    goldDatei: goldPfad(arg("goldset", "experten")),
    datenOrdner: path.resolve(projektWurzel(), arg("daten", path.join(berichtBasis(), "gold-apps"))),
    extraLaeufe: extra,
  });
  const ausgabe = path.resolve(arg("ausgabe", path.join(berichtBasis(), "pruefstand")));
  await mkdir(ausgabe, { recursive: true });
  await writeFile(path.join(ausgabe, "pruefstand.json"), JSON.stringify(res, null, 2));
  await writeFile(path.join(ausgabe, "pruefstand.md"), res.md);
  console.log(process.argv.includes("--json") ? JSON.stringify(res, null, 2) : res.md);
}

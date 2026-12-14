// LeifUI Selbstverbesserung – reine Logik (kein Netz, kein Dateisystem).
// Sucht über website-disjunkte LOWO-Validierung die beste Regularisierung/Schrittzahl und prüft per Sperrklinke.
import { logistikPaareTrainieren, leaveWebsitesOut, leaveOneOut } from "./lernschicht-regeln.mjs";

/**
 * Sucht unter mehreren L2- und Schritt-Kandidaten die Einstellung mit der besten
 * website-disjunkten Leave-Websites-Out-Quote (LOWO, ohne Seiten-Leakage).
 */
export function hyperparameterSuchen(paare, merkmaleJeSeite, {
  l2Werte = [0.05, 0.1, 0.25, 0.5, 1.0, 2.0],
  schritteWerte = [200, 400, 800],
} = {}) {
  const kandidaten = [];
  for (const l2 of l2Werte) {
    for (const schritte of schritteWerte) {
      const lowo = leaveWebsitesOut(paare, merkmaleJeSeite, { l2, schritte });
      const loo = leaveOneOut(paare, merkmaleJeSeite, { l2, schritte });
      const modell = logistikPaareTrainieren(paare, merkmaleJeSeite, { l2, schritte });
      kandidaten.push({ l2, schritte, lowo, loo, modell });
    }
  }
  kandidaten.sort((a, b) =>
    ((b.lowo.quote ?? -1) - (a.lowo.quote ?? -1)) ||
    ((b.loo.quote ?? -1) - (a.loo.quote ?? -1)) ||
    (b.l2 - a.l2),
  );
  return { bester: kandidaten[0] || null, kandidaten };
}

/**
 * Sperrklinke (Ratchet Gate): Übernahme neuer Gewichte nur bei bestandenem Sensibilitätstest,
 * grünen Tests und nachgewiesenem website-disjunktem LOWO-Gewinn (≥ minGewinn).
 */
export function sperrklinkePruefen({
  altLowo = null,
  neuLowo = null,
  syntheseRecall = 1,
  testsOk = true,
  minGewinn = 0.01,
} = {}) {
  if (!testsOk) {
    return { aktion: "verwerfen", grund: "Tests sind nicht grün.", delta: 0 };
  }
  if ((syntheseRecall ?? 0) < 0.8) {
    return { aktion: "verwerfen", grund: `Sensibilitätstest unter 80 % (${Math.round(syntheseRecall * 100)} %).`, delta: 0 };
  }
  if (neuLowo?.quote == null || !neuLowo.entschieden) {
    return { aktion: "verwerfen", grund: "Kein gültiges LOWO-Ergebnis.", delta: 0 };
  }
  if (altLowo?.quote == null) {
    return { aktion: "uebernehmen", grund: `Erster gemessener LOWO-Stand (${Math.round(neuLowo.quote * 100)} %).`, delta: 0 };
  }
  const delta = Math.round((neuLowo.quote - altLowo.quote) * 1000) / 1000;
  if (delta >= minGewinn) {
    return { aktion: "uebernehmen", grund: `Website-disjunktes LOWO verbessert um +${(delta * 100).toFixed(1)} Pp.`, delta };
  }
  if (delta < -0.005) {
    return { aktion: "verwerfen", grund: `Rückschritt um ${(delta * 100).toFixed(1)} Pp gegen aktuellen Stand.`, delta };
  }
  return { aktion: "behalten", grund: `Keine Verbesserung ≥ ${(minGewinn * 100).toFixed(1)} Pp (${delta >= 0 ? "+" : ""}${(delta * 100).toFixed(1)} Pp).`, delta };
}

/** Erstellt den Markdown-Nachweis der Selbstverbesserung. */
export function selbstverbesserungBericht({ zeit, goldset, altStand, bester, entscheidung, kandidaten = [], synthese }) {
  const pr = (x) => (x == null ? "–" : `${Math.round(x * 100)} %`);
  const top5 = kandidaten.slice(0, 5);
  return [
    "# LeifUI Selbstverbesserung – Prüfbericht",
    "",
    `Stand: ${zeit} · Goldset: ${goldset}`,
    `- Sensibilitätstest: **${synthese?.erkannt ?? 0}/${synthese?.gesamt ?? 8} = ${pr(synthese?.recall ?? 0)}**`,
    `- Bisheriger LOWO-Stand: **${altStand?.lowo?.quote != null ? `${altStand.lowo.treffer}/${altStand.lowo.entschieden} = ${pr(altStand.lowo.quote)}` : "noch kein Stand"}**`,
    `- Bester Kandidat (l2=${bester?.l2}, schritte=${bester?.schritte}): **${bester?.lowo ? `${bester.lowo.treffer}/${bester.lowo.entschieden} = ${pr(bester.lowo.quote)}` : "–"}** (95 %-Wilson: ${pr(bester?.lowo?.untere)}–${pr(bester?.lowo?.obere)}; Paar-LOO: ${pr(bester?.loo?.quote)})`,
    `- **Sperrklinke-Entscheidung:** \`${entscheidung.aktion}\` — ${entscheidung.grund}`,
    "",
    "## Geprüfte Top-Kandidaten (website-disjunktes LOWO)",
    "",
    "| Rang | l2 | Schritte | LOWO | Paar-LOO |",
    "|---:|---:|---:|---:|---:|",
    ...top5.map((k, i) => `| ${i + 1} | ${k.l2} | ${k.schritte} | ${k.lowo.treffer}/${k.lowo.entschieden} (${pr(k.lowo.quote)}) | ${pr(k.loo.quote)} |`),
  ].join("\n");
}

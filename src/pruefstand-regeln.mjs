// LeifUI Phase 7 – Prüfstand gegen den Markt (TRAINING-KONZEPT.md): reine Logik ohne Dateien und Netz.
// Vergleicht Regel-Punktwert, UIClip, Merkmals-Lernschicht, KI-Juror und weitere Läufe objektiv auf demselben Goldset.
import { wilson } from "./regression-regeln.mjs";

/** Bewertet einen numerischen Bewerter (scoreMap[name] = Zahl) auf den Paaren eines Goldsets. */
export function bewerterAuswerten(name, paare, scoreMap, { typ = "Messwert", hinweis = "" } = {}) {
  let entschieden = 0, treffer = 0, unsicher = 0;
  for (const p of paare || []) {
    const sa = scoreMap?.[p.sieger], sb = scoreMap?.[p.verlierer];
    if (!Number.isFinite(sa) || !Number.isFinite(sb) || Math.abs(sa - sb) < 1e-9) { unsicher++; continue; }
    entschieden++;
    if (sa > sb) treffer++;
  }
  const n = paare?.length || 0;
  const w = wilson(treffer, entschieden);
  return {
    name,
    typ,
    paare: n,
    entschieden,
    treffer,
    unsicher,
    quote: entschieden ? treffer / entschieden : null,
    abdeckung: n ? entschieden / n : null,
    untere: w.untere,
    obere: w.obere,
    hinweis,
  };
}

/** Formatiert die gemessene Vergleichstabelle nach Quote absteigend mit Datum und Geltungsbereich. */
export function pruefstandTabelle(eintraege, { datum = new Date().toISOString().slice(0, 10), goldsetName = "goldset-markt.json", paare = 42 } = {}) {
  const pr = (x) => (x == null ? "–" : `${Math.round(x * 100)} %`);
  const sortiert = [...(eintraege || [])].sort((a, b) => (b.quote ?? -1) - (a.quote ?? -1) || (b.abdeckung ?? 0) - (a.abdeckung ?? 0));
  const z = [
    `# LeifUI Prüfstand gegen den Markt (${datum})`,
    "",
    `Goldset: \`${goldsetName}\` (${paare} stabile Paare)`,
    "",
    "| Bewerter | Typ | Treffer | Quote | 95 %-Intervall | Abdeckung | Hinweis |",
    "|---|---|---:|---:|---:|---:|---|",
  ];
  for (const e of sortiert) {
    const iv = e.entschieden ? `${pr(e.untere)}–${pr(e.obere)}` : "–";
    z.push(`| ${e.name} | ${e.typ} | ${e.treffer}/${e.entschieden} | **${pr(e.quote)}** | ${iv} | ${pr(e.abdeckung)} | ${e.hinweis || "–"} |`);
  }
  z.push("", "Aussage gilt nur für diesen Prüfstand mit Datum. Kein allgemeines Urteil über alle App-Arten.");
  return z.join("\n");
}

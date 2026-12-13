// LeifUI Baustein C3 – Merkmals-Lernschicht (TRAINING-KONZEPT.md):
// Reine Logik: L2-regularisierte logistische Regression auf Paardifferenzen (Merkmals-Bradley-Terry),
// Leave-one-out-Kreuzvalidierung, Drift-Prüfung und nachvollziehbare Geschmacksgewichte je Merkmal.
// Läuft in Millisekunden auf der CPU ohne GPU und ohne externe Pakete.
import { wilson } from "./regression-regeln.mjs";

const sigmoid = (x) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x))));

/** Zählt grüne/rote Ampeln und extrahiert numerische Merkmale aus einem Gold-Apps-Eintrag + optionalem UIClip-Wert. */
export function merkmaleExtrahieren(eintrag, { uiclip = null } = {}) {
  const m = {};
  if (Number.isFinite(eintrag?.punkte)) m.punkte = eintrag.punkte;
  if (Number.isFinite(uiclip)) m.uiclip = uiclip;
  if (typeof eintrag?.ampel === "string") {
    m.ampelGruen = [...eintrag.ampel].filter((c) => c === "🟢").length;
    m.ampelRot = [...eintrag.ampel].filter((c) => c === "🔴").length;
  }
  if (Array.isArray(eintrag?.probleme)) m.probleme = eintrag.probleme.length;
  for (const k of ["weissraum", "unordnung", "bunteFarben", "elemente", "balance", "hervorhebungen"]) {
    if (Number.isFinite(eintrag?.[k])) m[k] = eintrag[k];
  }
  return m;
}

/** Z-Standardisierung aller gemeinsamen numerischen Merkmale über eine Map/Objekt { name: { merkmal: zahl } }. */
export function standardisieren(merkmaleJeSeite) {
  const eintraege = Object.entries(merkmaleJeSeite || {});
  const schluessel = [...new Set(eintraege.flatMap(([, m]) => Object.keys(m || {})))].sort();
  const mittel = {}, streuung = {};
  const nutzbar = [];
  for (const k of schluessel) {
    const werte = eintraege.map(([, m]) => m?.[k]).filter((v) => Number.isFinite(v));
    if (werte.length < 2) continue;
    const avg = werte.reduce((s, v) => s + v, 0) / werte.length;
    const varz = werte.reduce((s, v) => s + (v - avg) ** 2, 0) / werte.length;
    const sd = Math.sqrt(varz);
    if (sd < 1e-9) continue;
    mittel[k] = avg;
    streuung[k] = sd;
    nutzbar.push(k);
  }
  const z = {};
  for (const [name, m] of eintraege) {
    z[name] = {};
    for (const k of nutzbar) {
      const v = m?.[k];
      z[name][k] = Number.isFinite(v) ? (v - mittel[k]) / streuung[k] : 0;
    }
  }
  return { merkmale: nutzbar, mittel, streuung, z };
}

/**
 * Trainiert Gewichte per L2-regularisierter logistischer Regression auf Paardifferenzen (z[sieger] - z[verlierer]).
 * Kein Achsenabschnitt → garantiert frei von Positionsneigung (P(A>B) + P(B>A) = 1).
 */
export function logistikPaareTrainieren(paare, merkmaleJeSeite, { schritte = 400, lernrate = 0.15, l2 = 0.25 } = {}) {
  const norm = standardisieren(merkmaleJeSeite);
  const { merkmale, z, mittel, streuung } = norm;
  const gueltig = (paare || []).filter((p) => z[p.sieger] && z[p.verlierer]);
  const w = Object.fromEntries(merkmale.map((k) => [k, 0]));
  if (!merkmale.length || !gueltig.length) {
    return { merkmale, gewichte: w, mittel, streuung, paare: gueltig.length, trefferTrain: 0, quoteTrain: null };
  }
  const n = gueltig.length;
  for (let s = 0; s < schritte; s++) {
    const grad = Object.fromEntries(merkmale.map((k) => [k, 0]));
    for (const p of gueltig) {
      let score = 0;
      for (const k of merkmale) score += w[k] * (z[p.sieger][k] - z[p.verlierer][k]);
      const fehler = sigmoid(score) - 1; // Ziel = 1 für (sieger - verlierer)
      for (const k of merkmale) grad[k] += fehler * (z[p.sieger][k] - z[p.verlierer][k]);
    }
    for (const k of merkmale) w[k] -= lernrate * (grad[k] / n + l2 * w[k]);
  }
  let treffer = 0;
  for (const p of gueltig) {
    let score = 0;
    for (const k of merkmale) score += w[k] * (z[p.sieger][k] - z[p.verlierer][k]);
    if (score > 0) treffer++;
  }
  const gewichte = Object.fromEntries(merkmale.map((k) => [k, Math.round(w[k] * 1000) / 1000]));
  return { merkmale, gewichte, mittel, streuung, paare: n, trefferTrain: treffer, quoteTrain: treffer / n };
}

/** Sagt den Sieger eines Paars anhand eines trainierten Modells vorher. */
export function paarVorhersagen(modell, aMerkmale, bMerkmale) {
  let score = 0;
  for (const k of modell.merkmale || []) {
    const za = Number.isFinite(aMerkmale?.[k]) ? (aMerkmale[k] - modell.mittel[k]) / modell.streuung[k] : 0;
    const zb = Number.isFinite(bMerkmale?.[k]) ? (bMerkmale[k] - modell.mittel[k]) / modell.streuung[k] : 0;
    score += (modell.gewichte[k] || 0) * (za - zb);
  }
  const p = sigmoid(score);
  const sieger = Math.abs(score) < 1e-6 ? "gleich" : score > 0 ? "erste" : "zweite";
  return { sieger, wahrscheinlichkeit: Math.round(p * 1000) / 1000, differenz: Math.round(score * 1000) / 1000 };
}

/** Leave-one-out-Kreuzvalidierung über alle gültigen Paare (Paar-LOO; Webseiten können zwischen Folds überlappen). */
export function leaveOneOut(paare, merkmaleJeSeite, opt = {}) {
  const gueltig = (paare || []).filter((p) => merkmaleJeSeite?.[p.sieger] && merkmaleJeSeite?.[p.verlierer]);
  let treffer = 0, entschieden = 0;
  for (let i = 0; i < gueltig.length; i++) {
    const train = gueltig.filter((_, j) => j !== i);
    const m = logistikPaareTrainieren(train, merkmaleJeSeite, opt);
    const v = paarVorhersagen(m, merkmaleJeSeite[gueltig[i].sieger], merkmaleJeSeite[gueltig[i].verlierer]);
    if (v.sieger !== "gleich") { entschieden++; if (v.sieger === "erste") treffer++; }
  }
  const w = wilson(treffer, entschieden);
  return { paare: gueltig.length, entschieden, treffer, quote: entschieden ? treffer / entschieden : null, untere: w.untere, obere: w.obere };
}

/**
 * Website-disjunkte Leave-Websites-Out-Validierung (LOWO):
 * Für jedes Testpaar werden alle Trainingspaare und Merkmalsstatistiken entfernt,
 * die eine der beiden Seiten des Testpaars enthalten (kein Seiten-/Z-Score-Leakage).
 */
export function leaveWebsitesOut(paare, merkmaleJeSeite, opt = {}) {
  const gueltig = (paare || []).filter((p) => merkmaleJeSeite?.[p.sieger] && merkmaleJeSeite?.[p.verlierer]);
  let treffer = 0, entschieden = 0, uebersprungen = 0;
  for (const p of gueltig) {
    const train = gueltig.filter((q) => q.sieger !== p.sieger && q.sieger !== p.verlierer && q.verlierer !== p.sieger && q.verlierer !== p.verlierer);
    if (!train.length) { uebersprungen++; continue; }
    const trainMerkmale = Object.fromEntries(Object.entries(merkmaleJeSeite).filter(([k]) => k !== p.sieger && k !== p.verlierer));
    const m = logistikPaareTrainieren(train, trainMerkmale, opt);
    if (!m.merkmale.length) { uebersprungen++; continue; }
    const v = paarVorhersagen(m, merkmaleJeSeite[p.sieger], merkmaleJeSeite[p.verlierer]);
    if (v.sieger !== "gleich") { entschieden++; if (v.sieger === "erste") treffer++; }
  }
  const w = wilson(treffer, entschieden);
  return { paare: gueltig.length, entschieden, treffer, uebersprungen, quote: entschieden ? treffer / entschieden : null, untere: w.untere, obere: w.obere };
}

/** Drift-Wächter (Baustein E): meldet, wenn die Güte um mehr als 5 Pp von einem früheren Stand abweicht. */
export function driftPruefen(altQuote, neuQuote, { schwelle = 0.05 } = {}) {
  if (altQuote == null || neuQuote == null) return { drift: false, diff: 0, text: "Kein früherer Stand zum Vergleich." };
  const diff = neuQuote - altQuote;
  const drift = Math.abs(diff) > schwelle;
  const pp = `${diff >= 0 ? "+" : ""}${(diff * 100).toFixed(1)} Pp`;
  return { drift, diff, text: drift ? `Drift erkannt (${pp}, Schwelle ±${Math.round(schwelle * 100)} Pp).` : `Stabil (${pp}).` };
}

/** Markdown-Bericht der Lernschicht (ändert nichts selbst; nur Vorschlag). */
export function lernschichtBericht(modell, loo, { lowo = null, drift = null, quelle = "goldset-markt.json" } = {}) {
  const pr = (x) => (x == null ? "–" : `${Math.round(x * 100)} %`);
  const sortiert = Object.entries(modell.gewichte || {}).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const z = [
    "# LeifUI Lernschicht – Gütebericht (Vorschlag)",
    "",
    `Quelle: ${quelle} (${modell.paare} Paare, ${modell.merkmale.length} Merkmale)`,
    ...(lowo ? [`- Leave-Websites-Out (website-disjunkt): **${lowo.treffer}/${lowo.entschieden} = ${pr(lowo.quote)}** (95 %-Wilson: ${pr(lowo.untere)}–${pr(lowo.obere)}${lowo.uebersprungen ? `, ${lowo.uebersprungen} übersprungen` : ""})`] : []),
    `- Leave-one-out-Trefferquote: **${loo.treffer}/${loo.entschieden} = ${pr(loo.quote)}** (95 %-Wilson: ${pr(loo.untere)}–${pr(loo.obere)}; Paar-LOO: Webseiten können zwischen Training und Test überlappen)`,
    `- Trainings-Trefferquote: ${modell.trefferTrain}/${modell.paare} = ${pr(modell.quoteTrain)}`,
    ...(drift ? [`- Drift-Wächter: ${drift.text}`] : []),
    "",
    "## Gelernte Gewichte (standardisiert, positiv = besser)",
    "",
    "| Merkmal | Gewicht | Richtung |",
    "|---|---:|---|",
    ...sortiert.map(([k, v]) => `| ${k} | ${v >= 0 ? "+" : ""}${v.toFixed(3)} | ${v > 0.05 ? "höher bevorzugt" : v < -0.05 ? "niedriger bevorzugt" : "kaum Einfluss"} |`),
    "",
    "Hinweis: Dieser Lauf ändert keine Regeln automatisch. Paar-LOO ohne Website-Trennung kann die Generalisierung überschätzen; maßgeblich für ungesehene Apps sind website-disjunkte Splits (LOWO) sowie ein unabhängiger Testsatz mit anderen Apps und Bewertern.",
  ];
  return z.join("\n");
}

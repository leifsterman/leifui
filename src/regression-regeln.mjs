// LeifUI Regression – reine Logik: Güte eines Bewerters gegen ein festes Goldset vergleichen, bevor eine Änderung zählt.

/** Wilson-Intervall (95 %) für Trefferquote k von n. */
export function wilson(k, n, z = 1.96) {
  if (!n) return { untere: 0, obere: 1 };
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return { untere: (c - r) / d, obere: (c + r) / d };
}

/** Aus Paarergebnissen [{ urteil, erwartet }] Kennzahlen. unsicher/gleich zählen nicht als entschieden. */
export function kennzahlen(paare) {
  let entschieden = 0, treffer = 0, unsicher = 0;
  for (const p of paare) { if (p.urteil === "erste" || p.urteil === "zweite") { entschieden++; if (p.urteil === p.erwartet) treffer++; } else unsicher++; }
  const w = wilson(treffer, entschieden);
  return { paare: paare.length, entschieden, treffer, unsicher, quote: entschieden ? treffer / entschieden : null, abdeckung: paare.length ? entschieden / paare.length : null, untere: w.untere, obere: w.obere };
}

/**
 * Vergleich mit der Baseline. „schlechter“ nur, wenn die Quote um mehr als `toleranz` sinkt UND die Intervalle sich nicht überlappen
 * (kleines Goldset: Rauschen soll keinen Alarm auslösen); „warnung“ bei Rückgang über Toleranz mit überlappenden Intervallen
 * oder wenn die Abdeckung um mehr als 15 Pp fällt.
 */
export function vergleichen(baseline, aktuell, { toleranz = 0.08 } = {}) {
  if (!baseline || baseline.quote == null || aktuell.quote == null) return { stand: "ohne-baseline", text: "Keine Baseline zum Vergleich." };
  const diff = aktuell.quote - baseline.quote;
  const ueberlappt = aktuell.obere >= baseline.untere && aktuell.untere <= baseline.obere;
  const abdeckungFaellt = baseline.abdeckung != null && aktuell.abdeckung != null && baseline.abdeckung - aktuell.abdeckung > 0.15;
  let stand = "ok";
  if (diff < -toleranz && !ueberlappt) stand = "schlechter";
  else if (diff < -toleranz || abdeckungFaellt) stand = "warnung";
  else if (diff > toleranz && !ueberlappt) stand = "besser";
  const pp = (x) => `${(x * 100).toFixed(0)} %`;
  return { stand, diff, text: `Quote ${pp(aktuell.quote)} (Baseline ${pp(baseline.quote)}, ${diff >= 0 ? "+" : ""}${(diff * 100).toFixed(0)} Pp); Abdeckung ${aktuell.abdeckung == null ? "–" : pp(aktuell.abdeckung)}.` };
}

/** Wie oft derselbe Lauf bei Wiederholung dasselbe Urteil gibt (Stabilität des Bewerters selbst). */
export function selbststabilitaet(lauf1, lauf2) {
  const m = new Map(lauf2.map((p) => [p.id, p.urteil])); let gleich = 0, n = 0;
  for (const p of lauf1) { if (!m.has(p.id)) continue; if (!["erste", "zweite"].includes(p.urteil) || !["erste", "zweite"].includes(m.get(p.id))) continue; n++; if (p.urteil === m.get(p.id)) gleich++; }
  return { verglichen: n, gleich, quote: n ? gleich / n : null };
}

export const EXIT = { ok: 0, besser: 0, "ohne-baseline": 0, warnung: 0, schlechter: 1 };

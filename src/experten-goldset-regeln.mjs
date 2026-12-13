// LeifUI Designer- & Experten-Goldset (reine Logik):
// Misst Designqualität anhand anerkannter Designer/Experten (App Breakdown) und kuratierter Vorbilder
// statt Eigenurteil oder zweiter Person – deterministisch und ohne Selbstverzerrung.

/** Erzeugt aus Expertenpunkten (z. B. App Breakdown 1–10) alle geordneten Paare ab Mindestabstand. */
export function expertenPaareAusPunkten(apps = [], { minAbstand = 0.4 } = {}) {
  const gueltig = (apps || []).filter((a) => a?.name && Number.isFinite(Number(a.punkte)));
  const paare = [];
  let id = 1;
  for (let i = 0; i < gueltig.length; i++) {
    for (let j = i + 1; j < gueltig.length; j++) {
      const a = gueltig[i], b = gueltig[j];
      const diff = Number(a.punkte) - Number(b.punkte);
      if (Math.abs(diff) + 1e-9 < minAbstand) continue;
      const sieger = diff > 0 ? a : b;
      const verlierer = diff > 0 ? b : a;
      paare.push({
        id: id++,
        sieger: sieger.name,
        verlierer: verlierer.name,
        abstand: Math.round(Math.abs(diff) * 100) / 100,
        quelle: "app-breakdown",
      });
    }
  }
  return paare;
}

/** Paart kuratierte gute Vorbilder gegen bekannte schwache Seiten deterministisch und ausgewogen. */
export function vorbildPaareAusGruppen(seiten = [], { max = 40, seed = 11, quelle = "kuratiert" } = {}) {
  const gut = (seiten || []).filter((s) => s?.gruppe === "gut" && s?.name);
  const schwach = (seiten || []).filter((s) => s?.gruppe === "schwach" && s?.name);
  const alle = [];
  for (const g of gut) {
    for (const s of schwach) alle.push({ sieger: g.name, verlierer: s.name, quelle });
  }
  let z = seed;
  const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
  const gemischt = alle.map((p) => [zufall(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return gemischt.slice(0, max).map((p, i) => ({ id: i + 1, ...p }));
}

/** Verbindet Experten-, Vorbild- und Holdout-Paare zu einem einheitlichen Goldset-Format. */
export function goldsetZusammenfassen({ experten = [], markt = [], holdout = [] } = {}) {
  return {
    version: 2,
    massstab: "designer-und-experten",
    quelle: "Unabhängige Expertenurteile (App Breakdown) + kuratierte Vorbild- vs. schwache Seiten (kein Eigenurteil, keine zweite Person nötig).",
    zusammenfassung: {
      marktPaare: markt.length,
      holdoutPaare: holdout.length,
      expertenPaare: experten.length,
    },
    paare: markt,
    holdoutPaare: holdout,
    expertenPaare: experten,
  };
}

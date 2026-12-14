// LeifUI Abgleich – reine Regeln: automatische Messung (Vergleich, Entdecken) gegen einmalig beobachtete
// echte Menschen. Ziel: wissen, wie weit man den automatischen Zahlen trauen kann, ohne für jeden Lauf
// Menschen zu brauchen. Kein Browser, keine Dateien.
//
// Verfahren:
// - Zeit: Verhältnis echte Sekunden ÷ KLM-Sekunden je Beobachtung; Median mit 95-%-Perzentil-Bootstrap-
//   Intervall (Efron & Tibshirani 1993, 2000 Ziehungen, fester Seed). Schließt das Intervall 1 aus, liegt
//   das Modell systematisch daneben; der Median ist dann der Vorschlag für einen Zeitfaktor.
// - Rangfolge: Spearmans ρ zwischen KLM-Zeit und echter Median-Zeit über alle App-Aufgabe-Zellen (ab 3).
//   Für Vergleiche zwischen Apps zählt vor allem, dass die Rangfolge stimmt.
// - Erfolg: Anteil echter Menschen mit Erfolg gegen Anteil erfolgreicher KI-Testpersonen je Zelle.
// - Taps, Umgreifen, Fehltaps: echter Median bzw. Anteil gegen Modell (Idealweg) und KI-Testpersonen.
// Werte im Messkern werden erst ab MIN_PERSONEN echten Personen je Zelle angepasst (wie KONZEPT.md).

export const MIN_PERSONEN = 5;

const zahl = (n, s = 2) => (Number.isFinite(n) ? String(Math.round(n * 10 ** s) / 10 ** s).replace(".", ",") : "–");
const median = (xs) => {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return NaN;
  const m = (s.length - 1) / 2;
  return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
};

/** Prüft eine Beobachtung; gibt Fehlertexte zurück (leer = gültig). */
export function beobachtungPruefen(b) {
  const f = [];
  if (!b || typeof b !== "object") return ["kein Objekt"];
  for (const k of ["app", "aufgabe"]) if (typeof b[k] !== "string" || !b[k]) f.push(`${k} fehlt`);
  if (typeof b.erfolg !== "boolean") f.push("erfolg muss true oder false sein");
  if (b.sekunden != null && !(Number.isFinite(b.sekunden) && b.sekunden > 0)) f.push("sekunden muss eine Zahl > 0 sein");
  for (const k of ["taps", "fehltaps", "umgreifen"]) if (b[k] != null && !(Number.isInteger(b[k]) && b[k] >= 0)) f.push(`${k} muss eine ganze Zahl ≥ 0 sein`);
  if (b.hand != null && !["rechts", "links", "beide"].includes(b.hand)) f.push("hand: rechts, links oder beide");
  if (["name", "email", "telefon", "kontakt"].some((k) => k in b)) f.push("keine Namen oder Kontaktdaten eintragen");
  return f;
}

/** Reproduzierbarer Zufall (mulberry32). */
function zufall(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 95-%-Perzentil-Bootstrap-Intervall des Medians. */
export function bootstrapMedian(werte, { ziehungen = 2000, seed = 1 } = {}) {
  const x = werte.filter(Number.isFinite);
  if (x.length < 2) return { median: median(x), unten: NaN, oben: NaN, n: x.length };
  const rnd = zufall(seed);
  const m = [];
  for (let i = 0; i < ziehungen; i++) m.push(median(Array.from(x, () => x[Math.floor(rnd() * x.length)])));
  m.sort((a, b) => a - b);
  return { median: median(x), unten: m[Math.floor(0.025 * (ziehungen - 1))], oben: m[Math.ceil(0.975 * (ziehungen - 1))], n: x.length };
}

/** Spearmans Rangkorrelation (Mittelränge bei Bindungen, Pearson auf Rängen). */
export function spearman(a, b) {
  const paare = a.map((v, i) => [v, b[i]]).filter(([u, v]) => Number.isFinite(u) && Number.isFinite(v));
  const n = paare.length;
  if (n < 3) return { rho: NaN, n };
  const rang = (xs) => {
    const idx = xs.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]);
    const r = new Array(xs.length);
    for (let i = 0; i < idx.length;) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
      for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  };
  const ra = rang(paare.map((p) => p[0])), rb = rang(paare.map((p) => p[1]));
  const ma = ra.reduce((s, v) => s + v, 0) / n, mb = rb.reduce((s, v) => s + v, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (ra[i] - ma) * (rb[i] - mb); saa += (ra[i] - ma) ** 2; sbb += (rb[i] - mb) ** 2; }
  return { rho: saa && sbb ? Math.round((sab / Math.sqrt(saa * sbb)) * 1000) / 1000 : NaN, n };
}

/**
 * Modellwerte je App und Aufgabe aus den Berichten.
 * @param {object|null} vergleich  vergleich.json (zeilen mit app.id, aufgabe, kennzahlen = Mediane)
 * @param {object|null} entdecken  entdecken.json (laeufe mit app.id, aufgabe, auswertung)
 */
export function modellJeZelle(vergleich, entdecken) {
  const zellen = new Map();
  const zelle = (app, aufgabe) => {
    const k = `${app}|${aufgabe}`;
    if (!zellen.has(k)) zellen.set(k, { app, aufgabe });
    return zellen.get(k);
  };
  for (const z of vergleich?.zeilen || []) {
    if (!z.kennzahlen || (z.hand && z.hand !== "rechts") || (z.geraet && z.geraet !== "handy")) continue;
    Object.assign(zelle(z.app.id, z.aufgabe), { appName: z.app.name, klmSekunden: z.kennzahlen.klmSekunden, taps: z.kennzahlen.taps, umgreifen: z.kennzahlen.umgreifen, erwarteteFehltaps: z.kennzahlen.erwarteteFehltaps });
  }
  const ki = new Map();
  for (const l of entdecken?.laeufe || []) {
    const k = `${l.app.id}|${l.aufgabe}`;
    if (!ki.has(k)) ki.set(k, { appName: l.app.name, laeufe: [] });
    ki.get(k).laeufe.push(l.auswertung || {});
  }
  for (const [k, v] of ki) {
    const [app, aufgabe] = k.split("|");
    const erreicht = v.laeufe.filter((a) => a.erreicht);
    Object.assign(zelle(app, aufgabe), { appName: zelle(app, aufgabe).appName || v.appName, kiN: v.laeufe.length, kiErfolg: erreicht.length / v.laeufe.length, kiTaps: median(erreicht.map((a) => a.taps)), kiSchritte: median(v.laeufe.map((a) => a.schritte)) });
  }
  return zellen;
}

/**
 * Abgleich echter Beobachtungen mit dem Modell.
 * @param {object[]} beobachtungen  gültige Beobachtungen
 * @param {Map} modell  aus modellJeZelle
 */
export function abgleichen(beobachtungen, modell, { seed = 1 } = {}) {
  const gruppen = new Map();
  for (const b of beobachtungen) {
    const k = `${b.app}|${b.aufgabe}`;
    if (!gruppen.has(k)) gruppen.set(k, []);
    gruppen.get(k).push(b);
  }
  const zellen = [];
  const verhaeltnisse = [];
  for (const [k, bs] of gruppen) {
    const m = modell.get(k) || { app: bs[0].app, aufgabe: bs[0].aufgabe };
    const ok = bs.filter((b) => b.erfolg);
    const echtSek = median(ok.map((b) => b.sekunden));
    for (const b of ok) if (Number.isFinite(b.sekunden) && m.klmSekunden > 0) verhaeltnisse.push(b.sekunden / m.klmSekunden);
    const mitHand = bs.filter((b) => Number.isInteger(b.umgreifen) && (b.hand ?? "rechts") === "rechts");
    const tapsGesamt = bs.reduce((s, b) => s + (Number.isInteger(b.taps) ? b.taps : 0), 0);
    const fehlGesamt = bs.reduce((s, b) => s + (Number.isInteger(b.fehltaps) ? b.fehltaps : 0), 0);
    zellen.push({
      app: m.app, appName: m.appName || m.app, aufgabe: m.aufgabe, n: bs.length,
      echtErfolg: ok.length / bs.length, kiErfolg: m.kiErfolg ?? null, kiN: m.kiN ?? 0,
      echtSekunden: echtSek, klmSekunden: m.klmSekunden ?? null, zeitFaktor: Number.isFinite(echtSek) && m.klmSekunden > 0 ? echtSek / m.klmSekunden : null,
      echtTaps: median(ok.map((b) => b.taps)), idealTaps: m.taps ?? null, kiTaps: m.kiTaps ?? null,
      echtUmgreifen: mitHand.length ? mitHand.filter((b) => b.umgreifen > 0).length / mitHand.length : null, modellUmgreifen: m.umgreifen ?? null,
      echtFehltapsJeTap: tapsGesamt ? fehlGesamt / tapsGesamt : null, modellFehltapsJeTap: m.erwarteteFehltaps != null && m.taps ? m.erwarteteFehltaps / m.taps : null,
      zoegern: bs.flatMap((b) => b.zoegern || []),
      genug: bs.length >= MIN_PERSONEN,
    });
  }
  const faktor = bootstrapMedian(verhaeltnisse, { seed });
  const rang = spearman(zellen.map((z) => z.klmSekunden), zellen.map((z) => z.echtSekunden));
  const erfolgPaare = zellen.filter((z) => z.kiErfolg != null);
  const erfolgAbstand = erfolgPaare.length ? median(erfolgPaare.map((z) => Math.abs(z.kiErfolg - z.echtErfolg))) : NaN;
  const urteile = [];
  if (faktor.n >= 2 && Number.isFinite(faktor.unten)) {
    if (faktor.unten > 1) urteile.push(`KLM unterschätzt die Zeit: echte Menschen brauchen das ${zahl(faktor.median)}-Fache (95 % ${zahl(faktor.unten)}–${zahl(faktor.oben)}).`);
    else if (faktor.oben < 1) urteile.push(`KLM überschätzt die Zeit: Faktor ${zahl(faktor.median)} (95 % ${zahl(faktor.unten)}–${zahl(faktor.oben)}).`);
    else urteile.push(`KLM-Zeit passt im Mittel: Faktor ${zahl(faktor.median)}, das Intervall ${zahl(faktor.unten)}–${zahl(faktor.oben)} schließt 1 ein.`);
  }
  if (Number.isFinite(rang.rho)) urteile.push(rang.rho >= 0.7 ? `Rangfolge der Aufgaben stimmt (ρ = ${zahl(rang.rho)}, ${rang.n} Zellen): Vergleiche zwischen Apps sind belastbar.` : `Rangfolge der Aufgaben stimmt nur schwach (ρ = ${zahl(rang.rho)}, ${rang.n} Zellen): Vergleiche zwischen Apps mit Vorsicht lesen.`);
  if (Number.isFinite(erfolgAbstand)) urteile.push(`KI-Testpersonen treffen den Erfolg echter Menschen im Median auf ${zahl(erfolgAbstand * 100, 0)} Prozentpunkte.`);
  const zuWenig = zellen.filter((z) => !z.genug);
  if (zuWenig.length) urteile.push(`${zuWenig.length} von ${zellen.length} Zellen haben weniger als ${MIN_PERSONEN} Personen: dort nur Richtung, keine Anpassung des Messkerns.`);
  return { zellen, faktor, rang, erfolgAbstand, urteile, verhaeltnisse: verhaeltnisse.length };
}

/** Bericht. */
export function abgleichMd(a, { titel = "Abgleich: automatische Messung gegen echte Menschen" } = {}) {
  const z = [`# ${titel}`, "", "Einmalige Beobachtung echter Menschen gegen Messkern (Idealweg, KLM) und KI-Testpersonen. Prozent: Anteil der Personen bzw. Läufe.", ""];
  z.push("## Ergebnis", "", ...(a.urteile.length ? a.urteile.map((u) => `- ${u}`) : ["- Noch zu wenige Beobachtungen für ein Urteil."]), "");
  z.push("## Je App und Aufgabe", "", "| App | Aufgabe | n | Erfolg echt / KI | Zeit echt / KLM | Faktor | Taps echt / ideal / KI | Umgreifen echt / Modell | Fehltaps je Tap echt / Modell |", "|---|---|---:|---|---|---:|---|---|---|");
  const pz = (v) => (v == null || !Number.isFinite(v) ? "–" : `${Math.round(v * 100)} %`);
  for (const c of a.zellen) {
    z.push(`| ${c.appName} | ${c.aufgabe} | ${c.n}${c.genug ? "" : " ⚠"} | ${pz(c.echtErfolg)} / ${c.kiErfolg == null ? "–" : `${pz(c.kiErfolg)} (n ${c.kiN})`} | ${zahl(c.echtSekunden, 1)} s / ${zahl(c.klmSekunden, 1)} s | ${zahl(c.zeitFaktor)} | ${zahl(c.echtTaps, 1)} / ${zahl(c.idealTaps, 0)} / ${zahl(c.kiTaps, 1)} | ${pz(c.echtUmgreifen)} / ${c.modellUmgreifen == null ? "–" : c.modellUmgreifen > 0 ? "ja" : "nein"} | ${zahl(c.echtFehltapsJeTap, 3)} / ${zahl(c.modellFehltapsJeTap, 3)} |`);
  }
  z.push("", `⚠ weniger als ${MIN_PERSONEN} Personen: nur Richtung.`, "");
  const zoegern = a.zellen.filter((c) => c.zoegern.length);
  if (zoegern.length) {
    z.push("## Wo Menschen zögerten", "");
    for (const c of zoegern) for (const t of c.zoegern) z.push(`- ${c.appName} · ${c.aufgabe}: ${t}`);
    z.push("");
  }
  z.push("Verfahren: Zeitfaktor = Median von echte Sekunden ÷ KLM-Sekunden, 95-%-Bootstrap-Intervall (2000 Ziehungen); Rangfolge mit Spearmans ρ; Umgreifen nur für die rechte Hand, wie im Modell.");
  return `${z.join("\n")}\n`;
}

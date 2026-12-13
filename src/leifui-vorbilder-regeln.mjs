// LeifUI Tools – von guten Apps lernen (reine Logik, ohne Browser).
// Idee: Eine Heuristik, die bei den meisten gut gestalteten Apps (YouTube, GOV.UK, Stripe …)
// anschlägt, misst eher Geschmack als einen Fehler. Solche Befunde werden abgeschwächt und tragen
// den Hinweis „auch bei 5 von 8 guten Apps“. Messbare Verstöße (Barrierefreiheit, Kontrast,
// fehlende Namen, Überlauf) werden nie abgeschwächt: dass auch YouTube sie hat, macht sie nicht gut.

/** Befundarten, die objektiv messbar sind und durch Vorbilder nicht entschärft werden. */
export const OBJEKTIV = ["kontrast", "ohne-namen", "zielgroesse", "ueberlauf", "keine-handyansicht", "fokus-unsichtbar", "ladezeit", "ueberdeckung", "schrift"];
export const istObjektiv = (art) => OBJEKTIV.includes(art) || String(art).startsWith("barriere-") || String(art).startsWith("aufgabe-");
/** Ab diesem Anteil der Vorbilder gilt eine Befundart als üblich. */
export const SCHWELLE = 0.5;
const KLASSE = (geraet) => (/handy|iphone|android|tablet/.test(String(geraet)) ? "handy" : "desktop");

const median = (z) => { const s = z.filter((x) => Number.isFinite(x)).sort((a, b) => a - b); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const runden = (x, n = 2) => (x == null ? null : Math.round(x * 10 ** n) / 10 ** n);

/** Kennzahlen eines Laufs, die für „So machen es gute Apps“ taugen. */
export function kennwerte(lauf) {
  return {
    aktionen: lauf.kennzahlen?.aktionen, laut: lauf.kennzahlen?.laut, bunte: lauf.kennzahlen?.bunte,
    weissraum: lauf.weissraum, unordnung: lauf.design?.unordnung,
    farbigkeit: lauf.aesthetik?.farbigkeit, komplexitaet: lauf.aesthetik?.komplexitaet,
  };
}

/**
 * Aus den Läufen auf Vorbild-Seiten lernen. laeufe: Läufe aus testpersonen.json; vorbilder: [{name, url}].
 * Zählt je Befundart, auf wie vielen Seiten (nicht Läufen) sie vorkommt, und bildet Mediane der Kennwerte
 * je Geräteklasse. Seiten ohne verwertbaren Lauf (Fehler, Bot-Sperre) zählen nicht mit.
 */
export function vorbilderLernen(laeufe, vorbilder, { schwelle = SCHWELLE, zeit = new Date().toISOString() } = {}) {
  const nameVon = (url) => vorbilder.find((v) => sameSite(v.url, url))?.name || url;
  const seiten = new Map(); // name → Set(art)
  const werte = { handy: [], desktop: [] };
  for (const l of laeufe) {
    if (!l?.ergebnis?.befunde) continue;
    const n = nameVon(l.url);
    if (!seiten.has(n)) seiten.set(n, new Set());
    for (const b of l.ergebnis.befunde) seiten.get(n).add(b.art);
    werte[KLASSE(l.geraet)].push(kennwerte(l));
  }
  const anzahl = seiten.size;
  const zaehler = {};
  for (const [n, arten] of seiten) for (const a of arten) (zaehler[a] ??= []).push(n);
  const ueblich = {};
  for (const [art, namen] of Object.entries(zaehler).sort((a, b) => b[1].length - a[1].length)) {
    if (istObjektiv(art) || !anzahl || namen.length / anzahl < schwelle) continue;
    ueblich[art] = { seiten: namen.length, von: anzahl, beispiele: namen.slice(0, 3) };
  }
  const normen = {};
  for (const [klasse, liste] of Object.entries(werte)) {
    if (!liste.length) continue;
    normen[klasse] = Object.fromEntries(Object.keys(liste[0]).map((k) => [k, runden(median(liste.map((w) => w[k])))]));
  }
  const haeufigkeit = Object.fromEntries(Object.entries(zaehler).map(([a, n]) => [a, n.length]));
  return { stand: zeit, seiten: anzahl, namen: [...seiten.keys()], schwelle, ueblich, haeufigkeit, normen };
}

function sameSite(a, b) {
  try { const x = new URL(a), y = new URL(b); return x.host === y.host && (x.pathname.replace(/\/$/, "") === y.pathname.replace(/\/$/, "") || x.pathname === "/" || y.pathname === "/"); }
  catch { return a === b; }
}

const LEISER = { hoch: "mittel", mittel: "niedrig", niedrig: "niedrig" };
/**
 * Befunde mit dem Gelernten abgleichen: übliche Geschmacks-Befunde eine Stufe leiser, Sicherheit
 * „hinweis“, Text mit Beleg. Gibt neue Objekte zurück; ohne Gelerntes bleibt alles, wie es ist.
 */
export function vorbildAbgleich(befunde, gelernt) {
  const u = gelernt?.ueblich || {};
  if (!Object.keys(u).length) return befunde;
  return befunde.map((b) => {
    const v = u[b.art];
    if (!v || istObjektiv(b.art)) return b;
    return { ...b, schwere: LEISER[b.schwere] || b.schwere, sicherheit: "hinweis", vorbild: v,
      text: `${b.text} (Auch bei ${v.seiten} von ${v.von} guten Apps, z. B. ${v.beispiele.join(", ")}: eher Geschmack als Fehler.)` };
  });
}

/** Ein Lauf im Vergleich zu den Normen guter Apps: nur deutliche Abweichungen (Faktor ≥ 1,5 oder ≤ 0,5). */
export function normVergleich(lauf, gelernt) {
  const norm = gelernt?.normen?.[KLASSE(lauf.geraet)];
  if (!norm) return [];
  const w = kennwerte(lauf);
  const NAMEN = { aktionen: "Bedienelemente auf dem ersten Bildschirm", laut: "hervorgehobene Elemente", bunte: "bunte Farben", unordnung: "Unordnung", komplexitaet: "Komplexität (1–9)", farbigkeit: "Farbigkeit (1–9)", weissraum: "Weißraum-Anteil" };
  const aus = [];
  for (const [k, name] of Object.entries(NAMEN)) {
    const ist = w[k], soll = norm[k];
    if (!Number.isFinite(ist) || !Number.isFinite(soll) || soll === 0 && ist === 0) continue;
    const faktor = soll ? ist / soll : ist ? Infinity : 1;
    if (faktor >= 1.5 || faktor <= 0.5) aus.push({ kennwert: k, name, ist: runden(ist), gute: soll, richtung: faktor > 1 ? "mehr" : "weniger" });
  }
  return aus;
}

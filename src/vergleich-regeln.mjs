// LeifUI Vergleich – reine Regeln: Kennzahlen mehrerer Apps für dieselbe Aufgabe nebeneinander,
// bester Wert je Kennzahl, und für die eigene App, wo sie belastbar hinter dem Besten liegt.
// Kein Browser, keine Dateien; Eingabe sind Läufe mit Kennzahlen aus bedienung-regeln.kennzahlen().
//
// Statistik (nur robuste, verteilungsfreie Verfahren, weil Wartezeiten schief verteilt sind):
// - je Zelle Median und Spannweite über die Wiederholungen,
// - Unterschied zweier Apps: exakter zweiseitiger Mann-Whitney-U-Test (Mann & Whitney 1947; bei Bindungen
//   exakte Permutationsverteilung der Mittelränge),
// - Effektstärke: Cliffs δ (Cliff 1993), Einordnung nach Romano et al. 2006 (vernachlässigbar < 0,147,
//   klein < 0,33, mittel < 0,474, sonst groß).
// Ein Rückstand gilt nur, wenn der Median-Abstand die Toleranz übersteigt UND er belastbar ist: Modell-Kennzahlen
// (aus Tap-Positionen berechnet) ohne Streuung über mehrere Läufe genügt der Abstand; gemessene Kennzahlen
// (Warten, Springen) brauchen immer p < α, auch wenn die gerundeten Werte zufällig gleich sind.

/** Verglichene Kennzahlen; bei allen ist weniger besser. */
export const VERGLEICH_KENNZAHLEN = [
  { schluessel: "taps", titel: "Taps", einheit: "" },
  { schluessel: "eingabeZeichen", titel: "Zeichen", einheit: "" },
  { schluessel: "daumenwegMm", titel: "Daumenweg", einheit: " mm" },
  { schluessel: "umgreifen", titel: "Umgreifen", einheit: "" },
  { schluessel: "erwarteteFehltaps", titel: "Erw. Fehltaps", einheit: "" },
  { schluessel: "klmSekunden", titel: "Zeit (KLM) ◐", einheit: " s" },
  { schluessel: "wartezeitS", titel: "Warten ●", einheit: " s", gemessen: true },
  { schluessel: "layoutVerschiebung", titel: "Springt ●", einheit: "", gemessen: true },
];

/** Abstände unterhalb dieser Werte gelten als gleich (Rundung, Messauflösung). */
export const TOLERANZ = { klmSekunden: 0.2, wartezeitS: 0.3, layoutVerschiebung: 0.02, daumenwegMm: 5, erwarteteFehltaps: 0.01 };

const zahl = (n) => (Number.isFinite(n) ? String(Math.round(n * 1000) / 1000).replace(".", ",") : "–");

// ---------- Statistik ----------

/** Quantil nach Hyndman & Fan Typ 7 (Standard in R und NumPy). */
export function quantil(werte, q) {
  const x = werte.filter(Number.isFinite).sort((a, b) => a - b);
  if (!x.length) return NaN;
  const h = (x.length - 1) * q;
  const u = Math.floor(h);
  return x[u] + (h - u) * ((x[u + 1] ?? x[u]) - x[u]);
}
export const median = (werte) => quantil(werte, 0.5);

/** Lage und Streuung einer Stichprobe. */
export function streuung(werte) {
  const x = werte.filter(Number.isFinite);
  if (!x.length) return { n: 0, median: NaN, q1: NaN, q3: NaN, min: NaN, max: NaN, konstant: true };
  const min = Math.min(...x), max = Math.max(...x);
  return { n: x.length, median: median(x), q1: quantil(x, 0.25), q3: quantil(x, 0.75), min, max, konstant: min === max };
}

/** Mittelränge (Bindungen bekommen den mittleren Rang). */
function raenge(werte) {
  const idx = werte.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(werte.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}

/** Standardnormalverteilung, Restfläche (Abramowitz & Stegun 26.2.17). */
function normalOben(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? p : 1 - p;
}

/**
 * Zweiseitiger Mann-Whitney-U-Test. Exakt über alle Aufteilungen der Mittelränge, solange es höchstens
 * `exaktBis` Aufteilungen gibt; darüber Normalapproximation mit Bindungskorrektur.
 * @returns {{u:number, p:number, exakt:boolean}}
 */
export function mannWhitney(a, b, { exaktBis = 200000 } = {}) {
  const x = a.filter(Number.isFinite), y = b.filter(Number.isFinite);
  const n1 = x.length, n2 = y.length;
  if (!n1 || !n2) return { u: NaN, p: NaN, exakt: false };
  const r = raenge([...x, ...y]);
  const basis = (n1 * (n1 + 1)) / 2;
  const u = r.slice(0, n1).reduce((s, v) => s + v, 0) - basis;
  const mitte = (n1 * n2) / 2;
  const abstand = Math.abs(u - mitte);
  const N = n1 + n2;
  let kombis = 1;
  for (let i = 1; i <= n1; i++) kombis = (kombis * (n2 + i)) / i;
  if (kombis <= exaktBis) {
    // Alle Teilmengen der Größe n1 aus den Rängen: wie oft ist |U − mitte| mindestens so groß?
    let treffer = 0, gesamt = 0;
    const wahl = (start, rest, summe) => {
      if (rest === 0) {
        gesamt++;
        if (Math.abs(summe - basis - mitte) >= abstand - 1e-9) treffer++;
        return;
      }
      for (let i = start; i <= N - rest; i++) wahl(i + 1, rest - 1, summe + r[i]);
    };
    wahl(0, n1, 0);
    return { u, p: Math.min(1, treffer / gesamt), exakt: true };
  }
  const bindungen = Object.values([...x, ...y].reduce((m, v) => ((m[v] = (m[v] || 0) + 1), m), {}));
  const varianz = (n1 * n2 / 12) * ((N + 1) - bindungen.reduce((s, t) => s + (t ** 3 - t), 0) / (N * (N - 1)));
  if (varianz <= 0) return { u, p: 1, exakt: false };
  const z = (abstand - 0.5) / Math.sqrt(varianz);
  return { u, p: Math.min(1, 2 * normalOben(Math.max(0, z))), exakt: false };
}

/** Cliffs δ = P(a > b) − P(a < b), mit Größe nach Romano et al. 2006. Positiv: a hat höhere Werte. */
export function cliffsDelta(a, b) {
  const x = a.filter(Number.isFinite), y = b.filter(Number.isFinite);
  if (!x.length || !y.length) return { d: NaN, groesse: "–" };
  let s = 0;
  for (const u of x) for (const v of y) s += Math.sign(u - v);
  const d = s / (x.length * y.length);
  const betrag = Math.abs(d);
  const groesse = betrag < 0.147 ? "vernachlässigbar" : betrag < 0.33 ? "klein" : betrag < 0.474 ? "mittel" : "groß";
  return { d: Math.round(d * 1000) / 1000, groesse };
}

// ---------- Läufe zusammenfassen ----------

const zellSchluessel = (l) => `${l.geraet ?? ""}|${l.hand ?? ""}`;

/**
 * Läufe (je Wiederholung ein Eintrag) je Gerät, Hand, Aufgabe und App bündeln.
 * @param {Array<{app:{id,name,eigene?}, aufgabe:string, geraet?:string, hand?:string, kennzahlen?:object, fehler?:string, hinweis?:string}>} laeufe
 */
export function zusammenfassen(laeufe = []) {
  const gruppen = new Map();
  for (const l of laeufe) {
    if (!l?.app?.id || !l.aufgabe) throw new Error("Lauf braucht app.id und aufgabe.");
    const k = `${zellSchluessel(l)}|${l.aufgabe}|${l.app.id}`;
    if (!gruppen.has(k)) gruppen.set(k, { bedingung: zellSchluessel(l), geraet: l.geraet ?? null, hand: l.hand ?? null, aufgabe: l.aufgabe, app: l.app, laeufe: [] });
    gruppen.get(k).laeufe.push(l);
  }
  return [...gruppen.values()].map((g) => {
    const ok = g.laeufe.filter((l) => l.kennzahlen);
    const werte = Object.fromEntries(VERGLEICH_KENNZAHLEN.map(({ schluessel }) => [schluessel, ok.map((l) => l.kennzahlen[schluessel]).filter(Number.isFinite)]));
    const lage = Object.fromEntries(Object.entries(werte).map(([k, v]) => [k, streuung(v)]));
    const kennzahlen = ok.length ? Object.fromEntries(Object.entries(lage).filter(([, s]) => s.n).map(([k, s]) => [k, s.median])) : null;
    const hinweis = g.laeufe.find((l) => l.hinweis)?.hinweis;
    return { bedingung: g.bedingung, geraet: g.geraet, hand: g.hand, aufgabe: g.aufgabe, app: g.app, n: ok.length, versuche: g.laeufe.length,
      fehler: [...new Set(g.laeufe.filter((l) => l.fehler).map((l) => l.fehler))], ...(hinweis ? { hinweis } : {}), werte, lage, kennzahlen };
  });
}

const zusammengefasst = (eingabe) => (eingabe.length && eingabe[0]?.lage ? eingabe : zusammenfassen(eingabe));

/** Zeilen nach Bedingung (Gerät/Hand) und Aufgabe ordnen; je Kennzahl der beste Median. Nimmt Läufe oder Zeilen. */
export function vergleichTabelle(eingabe = []) {
  const aus = {};
  for (const z of zusammengefasst(eingabe)) {
    const b = (aus[z.bedingung] ||= { geraet: z.geraet, hand: z.hand, aufgaben: {} });
    (b.aufgaben[z.aufgabe] ||= { zeilen: [], beste: {} }).zeilen.push(z);
  }
  for (const b of Object.values(aus)) {
    for (const a of Object.values(b.aufgaben)) {
      for (const { schluessel } of VERGLEICH_KENNZAHLEN) {
        const w = a.zeilen.map((z) => z.kennzahlen?.[schluessel]).filter(Number.isFinite);
        if (w.length) a.beste[schluessel] = Math.min(...w);
      }
    }
  }
  return aus;
}

/** Wo liegt die eigene App über der Toleranz hinter der besten, und ist das belastbar? */
export function rueckstaende(eingabe = [], { toleranz = TOLERANZ, alpha = 0.05 } = {}) {
  const aus = [];
  for (const b of Object.values(vergleichTabelle(eingabe))) {
    for (const [aufgabe, a] of Object.entries(b.aufgaben)) {
      const eigen = a.zeilen.find((z) => z.app.eigene && z.kennzahlen);
      if (!eigen) continue;
      for (const { schluessel, titel, gemessen } of VERGLEICH_KENNZAHLEN) {
        const wert = eigen.kennzahlen[schluessel];
        const best = a.beste[schluessel];
        if (!Number.isFinite(wert) || !Number.isFinite(best)) continue;
        if (wert - best <= (toleranz[schluessel] ?? 0)) continue;
        const vorbild = a.zeilen.find((z) => !z.app.eigene && z.kennzahlen?.[schluessel] === best);
        if (!vorbild) continue;
        const ew = eigen.werte[schluessel], vw = vorbild.werte[schluessel];
        const deterministisch = !gemessen && eigen.lage[schluessel].konstant && vorbild.lage[schluessel].konstant && ew.length > 1 && vw.length > 1;
        const p = deterministisch ? null : mannWhitney(ew, vw).p;
        const belastbar = deterministisch || (Number.isFinite(p) && p < alpha);
        const { d, groesse } = cliffsDelta(ew, vw);
        aus.push({ geraet: b.geraet, hand: b.hand, aufgabe, kennzahl: schluessel, titel, eigen: wert, best, vorbild: vorbild.app.name,
          p, delta: d, groesse, deterministisch, belastbar, nEigen: ew.length, nVorbild: vw.length });
      }
    }
  }
  return aus;
}

const zelle = (s, einheit) => {
  if (!s?.n) return "–";
  const m = `${zahl(s.median)}${einheit}`;
  return s.konstant ? m : `${m} (${zahl(s.min)}–${zahl(s.max)})`;
};

/** Bedingungen eines Laufs als Liste (für Bericht und Nachvollziehbarkeit). */
export function bedingungenMd(b = {}) {
  const z = [];
  if (b.browser) z.push(`- Browser: ${b.browser}`);
  if (b.geraete) z.push(`- Geräte: ${b.geraete.join(", ")}; Hände: ${(b.haende || []).join(", ")}`);
  if (b.wiederholungen) z.push(`- Wiederholungen je App, Aufgabe, Gerät und Hand: ${b.wiederholungen}, jede in einem frischen Browser-Kontext (leerer Speicher)`);
  if (b.reihenfolge) z.push(`- Reihenfolge: ${b.reihenfolge}`);
  if (b.netz) z.push(`- Netz: ${b.netz}`);
  if (b.sprache) z.push(`- Sprache und Zeitzone: ${b.sprache}, ${b.zeitzone}`);
  if (b.warteMs) z.push(`- Ruhe-Kriterium: 150 ms ohne DOM-Änderung und ohne offene Anfrage, mindestens ${b.warteMs} ms`);
  if (b.datum) z.push(`- Datum: ${b.datum}; Rechner: ${b.rechner || "–"}`);
  return z;
}

/** Bericht als Markdown: je Bedingung und Aufgabe eine Tabelle, bester Median fett, danach die Rückstände. */
export function vergleichMd(eingabe = [], { titel = "Bedienbarkeit im Vergleich", geraet = "", aufgabenText = {}, bedingungen = null, alpha = 0.05 } = {}) {
  const zeilen = zusammengefasst(eingabe);
  const tabelle = vergleichTabelle(zeilen);
  const mehrere = Object.keys(tabelle).length > 1;
  const z = [`# ${titel}`, ""];
  if (geraet) z.push(`Gerät: ${geraet}, einhändig, Idealweg (kürzester Weg eines Kenners).`);
  z.push("Ebenen: ● gemessen · ◐ Modell. Zelle: Median, in Klammern die Spannweite, wenn die Wiederholungen streuen. Fett: bester Median der Aufgabe. Weniger ist bei allen Spalten besser. Keine Gesamtnote.", "");
  if (bedingungen) z.push("## Bedingungen", "", ...bedingungenMd(bedingungen), "");
  for (const b of Object.values(tabelle)) {
    if (mehrere) z.push(`## ${b.geraet || "Gerät?"}, Hand ${b.hand || "?"}`, "");
    for (const [aufgabe, a] of Object.entries(b.aufgaben)) {
      z.push(`${mehrere ? "###" : "##"} ${aufgabe}${aufgabenText[aufgabe] ? ` – ${aufgabenText[aufgabe]}` : ""}`, "");
      z.push(`| App | n | ${VERGLEICH_KENNZAHLEN.map((k) => k.titel).join(" | ")} |`);
      z.push(`|---|---:|${VERGLEICH_KENNZAHLEN.map(() => "---:").join("|")}|`);
      for (const r of a.zeilen) {
        const name = r.app.eigene ? `**${r.app.name}** (eigene)` : r.app.name;
        const n = r.versuche > r.n ? `${r.n}/${r.versuche}` : String(r.n);
        if (!r.kennzahlen) { z.push(`| ${name} | ${n} | ${VERGLEICH_KENNZAHLEN.map(() => "–").join(" | ")} |`); continue; }
        const zellen = VERGLEICH_KENNZAHLEN.map(({ schluessel, einheit }) => {
          const t = zelle(r.lage[schluessel], einheit);
          return r.kennzahlen[schluessel] === a.beste[schluessel] && a.zeilen.length > 1 ? `**${t}**` : t;
        });
        z.push(`| ${name} | ${n} | ${zellen.join(" | ")} |`);
      }
      for (const r of a.zeilen) for (const f of r.fehler) z.push("", `${r.n ? "Teilweise nicht" : "Nicht"} gemessen: ${r.app.name} – ${f}`);
      for (const r of a.zeilen.filter((x) => x.hinweis)) z.push("", `Hinweis: ${r.app.name} ${r.hinweis}.`);
      for (const r of a.zeilen.filter((x) => x.app.herkunft)) z.push("", `Hinweis: ${r.app.name} stammt aus ${r.app.herkunft}, nicht aus diesem Lauf; nur zur Orientierung.`);
      z.push("");
    }
  }
  if (zeilen.some((r) => r.app.eigene)) {
    const r = rueckstaende(zeilen, { alpha });
    const fest = r.filter((x) => x.belastbar), offen = r.filter((x) => !x.belastbar);
    const wo = (x) => (mehrere ? `${x.geraet}/${x.hand} · ` : "");
    const beleg = (x) => (x.deterministisch ? `ohne Streuung, n = ${x.nEigen}/${x.nVorbild}` : `p = ${zahl(x.p)}, δ = ${zahl(x.delta)} (${x.groesse}), n = ${x.nEigen}/${x.nVorbild}`);
    z.push("## Wo die eigene App hinter dem Besten liegt", "");
    if (!fest.length) z.push("Bei keiner Kennzahl belastbar über der Toleranz.");
    for (const x of fest) z.push(`- ${wo(x)}**${x.aufgabe}** · ${x.titel}: ${zahl(x.eigen)} statt ${zahl(x.best)} (${x.vorbild}; ${beleg(x)})`);
    if (offen.length) {
      z.push("", `Über der Toleranz, aber nicht belastbar (p ≥ ${zahl(alpha)} oder nur ein Lauf; mehr Wiederholungen nötig):`, "");
      for (const x of offen) z.push(`- ${wo(x)}${x.aufgabe} · ${x.titel}: ${zahl(x.eigen)} statt ${zahl(x.best)} (${x.vorbild}; ${beleg(x)})`);
    }
    z.push("");
  }
  z.push("Zeichen zählen mit: Braucht eine App mehr Text (z. B. „heute“), um dasselbe Ziel zu erreichen, ist das ein echter Mehraufwand.",
    "Statistik: exakter Mann-Whitney-U-Test (zweiseitig), Cliffs δ mit Einordnung nach Romano et al. 2006; Modell-Kennzahlen ohne Streuung über mehrere Läufe brauchen keinen Test, gemessene immer.");
  return `${z.join("\n")}\n`;
}

/**
 * Läufe aus einem Bedienbarkeits-Bericht (kennzahlen.json mit { ergebnisse: [{ aufgabe:{id}, ist, weg }] }).
 * Nur Idealwege. Ein Bericht ist ein anderer Aufbau als der Vergleichslauf; das steht im Bericht.
 */
export function laeufeAusBericht(bericht, app, { geraet = "handy", hand = "rechts" } = {}) {
  const ergebnisse = bericht?.ergebnisse;
  if (!Array.isArray(ergebnisse)) throw new Error("Bericht ohne „ergebnisse“ (kennzahlen.json aus dem Bedienbarkeits-Lauf erwartet).");
  return ergebnisse.filter((e) => (e.weg ?? "ideal") === "ideal" && e.aufgabe?.id && e.ist)
    .map((e) => ({ app: { herkunft: "einem eigenen Bedienbarkeits-Bericht", ...app }, aufgabe: e.aufgabe.id, geraet: e.ist.geraet || geraet, hand: e.ist.hand || hand, kennzahlen: e.ist }));
}

/** Reihenfolge der Apps je Wiederholung rotieren (Ausgleich zeitlicher Drift, wie ein lateinisches Quadrat). */
export function reihenfolge(apps, wiederholung) {
  if (!apps.length) return [];
  const k = ((wiederholung % apps.length) + apps.length) % apps.length;
  return [...apps.slice(k), ...apps.slice(0, k)];
}

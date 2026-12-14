// LeifUI Vergleich – reine Regeln: Kennzahlen mehrerer Apps für dieselbe Aufgabe nebeneinander,
// bester Wert je Kennzahl, und für die eigene App, wo sie hinter dem Besten liegt.
// Kein Browser, keine Dateien; Eingabe sind Läufe mit Kennzahlen aus bedienung-regeln.kennzahlen().

/** Verglichene Kennzahlen; bei allen ist weniger besser. */
export const VERGLEICH_KENNZAHLEN = [
  { schluessel: "taps", titel: "Taps", einheit: "" },
  { schluessel: "eingabeZeichen", titel: "Zeichen", einheit: "" },
  { schluessel: "daumenwegMm", titel: "Daumenweg", einheit: " mm" },
  { schluessel: "umgreifen", titel: "Umgreifen", einheit: "" },
  { schluessel: "erwarteteFehltaps", titel: "Erw. Fehltaps", einheit: "" },
  { schluessel: "klmSekunden", titel: "Zeit (KLM) ◐", einheit: " s" },
  { schluessel: "wartezeitS", titel: "Warten ●", einheit: " s" },
  { schluessel: "layoutVerschiebung", titel: "Springt ●", einheit: "" },
];

const zahl = (n) => (Number.isFinite(n) ? String(Math.round(n * 1000) / 1000).replace(".", ",") : "–");

/**
 * Läufe nach Aufgabe ordnen und je Kennzahl den besten Wert bestimmen.
 * @param {Array<{app:{id:string,name:string,eigene?:boolean}, aufgabe:string, kennzahlen?:object, fehler?:string}>} laeufe
 */
export function vergleichTabelle(laeufe = []) {
  const aufgaben = {};
  for (const l of laeufe) {
    if (!l?.app?.id || !l.aufgabe) throw new Error("Lauf braucht app.id und aufgabe.");
    (aufgaben[l.aufgabe] ||= { zeilen: [], beste: {} }).zeilen.push(l);
  }
  for (const a of Object.values(aufgaben)) {
    for (const { schluessel } of VERGLEICH_KENNZAHLEN) {
      const werte = a.zeilen.map((z) => z.kennzahlen?.[schluessel]).filter(Number.isFinite);
      if (werte.length) a.beste[schluessel] = Math.min(...werte);
    }
  }
  return aufgaben;
}

/**
 * Wo liegt die eigene App hinter der besten? Nur echte Abstände (Toleranz gegen Rundung und Rauschen).
 * @returns {Array<{aufgabe, kennzahl, titel, eigen, best, vorbild}>}
 */
export function rueckstaende(laeufe = [], { toleranz = { klmSekunden: 0.2, wartezeitS: 0.3, layoutVerschiebung: 0.02, daumenwegMm: 5, erwarteteFehltaps: 0.01 } } = {}) {
  const tabelle = vergleichTabelle(laeufe);
  const aus = [];
  for (const [aufgabe, a] of Object.entries(tabelle)) {
    const eigen = a.zeilen.find((z) => z.app.eigene && z.kennzahlen);
    if (!eigen) continue;
    for (const { schluessel, titel } of VERGLEICH_KENNZAHLEN) {
      const wert = eigen.kennzahlen[schluessel];
      const best = a.beste[schluessel];
      if (!Number.isFinite(wert) || !Number.isFinite(best)) continue;
      if (wert - best <= (toleranz[schluessel] ?? 0)) continue;
      const vorbild = a.zeilen.find((z) => !z.app.eigene && z.kennzahlen?.[schluessel] === best);
      if (!vorbild) continue;
      aus.push({ aufgabe, kennzahl: schluessel, titel, eigen: wert, best, vorbild: vorbild.app.name });
    }
  }
  return aus;
}

/** Bericht als Markdown: je Aufgabe eine Tabelle, bester Wert fett, danach die Rückstände der eigenen App. */
export function vergleichMd(laeufe = [], { titel = "Bedienbarkeit im Vergleich", geraet = "", aufgabenText = {} } = {}) {
  const tabelle = vergleichTabelle(laeufe);
  const z = [`# ${titel}`, ""];
  if (geraet) z.push(`Gerät: ${geraet}, einhändig, Idealweg (kürzester Weg eines Kenners).`);
  z.push("Ebenen: ● gemessen · ◐ Modell. Fett: bester Wert der Aufgabe. Weniger ist bei allen Spalten besser. Keine Gesamtnote.", "");
  for (const [aufgabe, a] of Object.entries(tabelle)) {
    z.push(`## ${aufgabe}${aufgabenText[aufgabe] ? ` – ${aufgabenText[aufgabe]}` : ""}`, "");
    z.push(`| App | ${VERGLEICH_KENNZAHLEN.map((k) => k.titel).join(" | ")} |`);
    z.push(`|---|${VERGLEICH_KENNZAHLEN.map(() => "---:").join("|")}|`);
    for (const zeile of a.zeilen) {
      const name = zeile.app.eigene ? `**${zeile.app.name}** (eigene)` : zeile.app.name;
      if (!zeile.kennzahlen) { z.push(`| ${name} | ${VERGLEICH_KENNZAHLEN.map(() => "–").join(" | ")} |`); continue; }
      const zellen = VERGLEICH_KENNZAHLEN.map(({ schluessel, einheit }) => {
        const w = zeile.kennzahlen[schluessel];
        const t = Number.isFinite(w) ? `${zahl(w)}${einheit}` : "–";
        return Number.isFinite(w) && w === a.beste[schluessel] && a.zeilen.length > 1 ? `**${t}**` : t;
      });
      z.push(`| ${name} | ${zellen.join(" | ")} |`);
    }
    const fehler = a.zeilen.filter((x) => x.fehler);
    for (const f of fehler) z.push("", `Nicht gemessen: ${f.app.name} – ${f.fehler}`);
    for (const h of a.zeilen.filter((x) => x.hinweis)) z.push("", `Hinweis: ${h.app.name} ${h.hinweis}.`);
    z.push("");
  }
  const r = rueckstaende(laeufe);
  if (laeufe.some((l) => l.app.eigene)) {
    z.push("## Wo die eigene App hinter dem Besten liegt", "");
    if (!r.length) z.push("Bei keiner Kennzahl über der Toleranz.");
    for (const x of r) z.push(`- **${x.aufgabe}** · ${x.titel}: ${zahl(x.eigen)} statt ${zahl(x.best)} (${x.vorbild})`);
    z.push("");
  }
  z.push("Zeichen zählen mit: Braucht eine App mehr Text (z. B. „heute“), um dasselbe Ziel zu erreichen, ist das ein echter Mehraufwand.");
  return `${z.join("\n")}\n`;
}

/**
 * Läufe aus einem Bedienbarkeits-Bericht (kennzahlen.json mit { ergebnisse: [{ aufgabe:{id}, ist, weg }] }).
 * Nur Idealwege, damit der Vergleich gleiche Wege vergleicht.
 */
export function laeufeAusBericht(bericht, app) {
  const ergebnisse = bericht?.ergebnisse;
  if (!Array.isArray(ergebnisse)) throw new Error("Bericht ohne „ergebnisse“ (kennzahlen.json aus dem Bedienbarkeits-Lauf erwartet).");
  return ergebnisse.filter((e) => (e.weg ?? "ideal") === "ideal" && e.aufgabe?.id && e.ist)
    .map((e) => ({ app, aufgabe: e.aufgabe.id, kennzahlen: e.ist }));
}

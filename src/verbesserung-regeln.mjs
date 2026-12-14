// LeifUI Verbesserungsprüfung – reine Regeln: Hat eine Änderung an der Oberfläche die eigene App besser oder
// schlechter gemacht? Vorher und nachher sind Vergleichsläufe (mehrere Wiederholungen) derselben App; je
// Gerät, Hand, Aufgabe und Kennzahl gilt dieselbe Statistik wie im Vergleich (vergleich-regeln.mjs):
// Abstand über der Toleranz UND belastbar (Modell-Kennzahl ohne Streuung oder Mann-Whitney p < α).
// Eine belastbare Verschlechterung sperrt die Änderung.
import { TOLERANZ, VERGLEICH_KENNZAHLEN, cliffsDelta, mannWhitney, zusammenfassen } from "./vergleich-regeln.mjs";

const zahl = (n) => (Number.isFinite(n) ? String(Math.round(n * 1000) / 1000).replace(".", ",") : "–");

/**
 * @param {object[]} vorher  Läufe (vergleich.json „laeufe“), nur die eigene App wird bewertet
 * @param {object[]} nachher Läufe
 * @returns {{zeilen: object[], schlechter: object[], besser: object[], unklar: object[], freigabe: boolean, fehlend: string[]}}
 */
export function aenderungBewerten(vorher, nachher, { toleranz = TOLERANZ, alpha = 0.05, nurEigene = true } = {}) {
  const wahl = (l) => (!nurEigene || l.app?.eigene) && l.kennzahlen;
  const schluessel = (z) => `${z.geraet ?? ""}|${z.hand ?? ""}|${z.aufgabe}|${z.app.id}`;
  const a = new Map(zusammenfassen(vorher.filter(wahl)).map((z) => [schluessel(z), z]));
  const b = new Map(zusammenfassen(nachher.filter(wahl)).map((z) => [schluessel(z), z]));
  const zeilen = [];
  const fehlend = [];
  for (const [k, za] of a) {
    const zb = b.get(k);
    if (!zb) { fehlend.push(`${za.aufgabe} (${za.app.name}) fehlt nachher`); continue; }
    for (const { schluessel: s, titel, gemessen } of VERGLEICH_KENNZAHLEN) {
      const wa = za.werte[s], wb = zb.werte[s];
      if (!wa?.length || !wb?.length) continue;
      const ma = za.lage[s].median, mb = zb.lage[s].median;
      const delta = mb - ma;
      const tol = toleranz[s] ?? 0;
      const ohneStreuung = !gemessen && za.lage[s].konstant && zb.lage[s].konstant && wa.length > 1 && wb.length > 1;
      const p = ohneStreuung ? null : mannWhitney(wa, wb).p;
      const belastbar = ohneStreuung || (Number.isFinite(p) && p < alpha);
      let status = "gleich";
      if (Math.abs(delta) > tol) status = belastbar ? (delta > 0 ? "schlechter" : "besser") : "unklar";
      zeilen.push({ geraet: za.geraet, hand: za.hand, aufgabe: za.aufgabe, app: za.app.name, kennzahl: s, titel, vorher: ma, nachher: mb, delta, p, delta_cliff: cliffsDelta(wb, wa).d, n: [wa.length, wb.length], status });
    }
  }
  for (const [k, zb] of b) if (!a.has(k)) fehlend.push(`${zb.aufgabe} (${zb.app.name}) ist neu, ohne Vorher-Messung`);
  const schlechter = zeilen.filter((z) => z.status === "schlechter");
  return { zeilen, schlechter, besser: zeilen.filter((z) => z.status === "besser"), unklar: zeilen.filter((z) => z.status === "unklar"), freigabe: schlechter.length === 0, fehlend };
}

/** Bericht der Prüfung. */
export function verbesserungMd(e, { titel = "Verbesserungsprüfung" } = {}) {
  const z = [`# ${titel}`, ""];
  z.push(e.freigabe ? "**Freigabe:** keine belastbare Verschlechterung." : `**Gesperrt:** ${e.schlechter.length} belastbare Verschlechterung(en).`, "");
  const zeile = (x) => `- ${x.geraet ? `${x.geraet}/${x.hand} · ` : ""}**${x.aufgabe}** · ${x.titel}: ${zahl(x.vorher)} → ${zahl(x.nachher)}${x.p == null ? " (ohne Streuung)" : ` (p = ${zahl(x.p)})`}, n ${x.n.join("/")}`;
  if (e.schlechter.length) z.push("## Schlechter", "", ...e.schlechter.map(zeile), "");
  if (e.besser.length) z.push("## Besser", "", ...e.besser.map(zeile), "");
  if (e.unklar.length) z.push("## Abstand über der Toleranz, aber nicht belastbar", "", ...e.unklar.map(zeile), "", "Mehr Wiederholungen klären, ob das echt ist.", "");
  if (e.fehlend.length) z.push("## Nicht vergleichbar", "", ...e.fehlend.map((f) => `- ${f}`), "");
  const gleich = e.zeilen.filter((x) => x.status === "gleich").length;
  z.push(`${gleich} Kennzahl(en) unverändert innerhalb der Toleranz.`, "", "Statistik wie im Vergleich: Modell-Kennzahlen ohne Streuung brauchen keinen Test, gemessene (Warten, Springen) immer den exakten Mann-Whitney-U-Test.");
  return `${z.join("\n")}\n`;
}

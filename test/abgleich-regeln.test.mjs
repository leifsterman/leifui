import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MIN_PERSONEN, abgleichMd, abgleichen, beobachtungPruefen, bootstrapMedian, modellJeZelle, spearman } from "../src/abgleich-regeln.mjs";

test("Beobachtung prüfen: Pflichtfelder, Typen, keine Kontaktdaten; Vorlage ist gültig", () => {
  const vorlage = JSON.parse(readFileSync(new URL("../daten/beobachtung-vorlage.json", import.meta.url), "utf8"));
  for (const b of vorlage.beobachtungen) assert.deepEqual(beobachtungPruefen(b), []);
  assert.ok(beobachtungPruefen({}).some((f) => /app fehlt/.test(f)));
  assert.ok(beobachtungPruefen({ app: "a", aufgabe: "x", erfolg: "ja" }).some((f) => /erfolg/.test(f)));
  assert.ok(beobachtungPruefen({ app: "a", aufgabe: "x", erfolg: true, taps: 1.5 }).some((f) => /taps/.test(f)));
  assert.ok(beobachtungPruefen({ app: "a", aufgabe: "x", erfolg: true, name: "Erika" }).some((f) => /Kontaktdaten/.test(f)));
  assert.deepEqual(beobachtungPruefen({ app: "a", aufgabe: "x", erfolg: false }), []);
});

test("Spearman: Referenzwerte", () => {
  assert.equal(spearman([1, 2, 3, 4], [10, 20, 30, 40]).rho, 1);
  assert.equal(spearman([1, 2, 3, 4], [4, 3, 2, 1]).rho, -1);
  // R: cor(c(1,2,3,4,5), c(2,1,4,3,5), method="spearman") = 0.8
  assert.equal(spearman([1, 2, 3, 4, 5], [2, 1, 4, 3, 5]).rho, 0.8);
  assert.ok(Number.isNaN(spearman([1, 2], [1, 2]).rho));
});

test("Bootstrap-Intervall des Medians: reproduzierbar, enthält den Median", () => {
  const x = [1.1, 1.3, 1.2, 1.6, 1.4, 1.25, 1.35];
  const a = bootstrapMedian(x, { seed: 3 }), b = bootstrapMedian(x, { seed: 3 });
  assert.deepEqual(a, b);
  assert.equal(a.median, 1.3);
  assert.ok(a.unten <= a.median && a.median <= a.oben);
  assert.ok(a.unten > 1, "alle Verhältnisse > 1: Intervall schließt 1 aus");
  assert.ok(Number.isNaN(bootstrapMedian([2]).unten));
});

test("Abgleich: Zeitfaktor, Rangfolge, Erfolg echt gegen KI, Umgreifen und Fehltaps", () => {
  const vergleich = { zeilen: [
    { app: { id: "eigen", name: "Eigen" }, aufgabe: "anlegen", geraet: "handy", hand: "rechts", kennzahlen: { klmSekunden: 9.5, taps: 1, umgreifen: 0, erwarteteFehltaps: 0.04 } },
    { app: { id: "eigen", name: "Eigen" }, aufgabe: "abhaken", geraet: "handy", hand: "rechts", kennzahlen: { klmSekunden: 1.7, taps: 1, umgreifen: 0, erwarteteFehltaps: 0.03 } },
    { app: { id: "fremd", name: "Fremd" }, aufgabe: "abhaken", geraet: "handy", hand: "rechts", kennzahlen: { klmSekunden: 2, taps: 1, umgreifen: 1, erwarteteFehltaps: 0.1 } },
    { app: { id: "fremd", name: "Fremd" }, aufgabe: "abhaken", geraet: "handy", hand: "links", kennzahlen: { klmSekunden: 99 } },
  ] };
  const entdecken = { laeufe: [
    { app: { id: "eigen", name: "Eigen" }, aufgabe: "anlegen", auswertung: { erreicht: true, taps: 2, schritte: 2 } },
    { app: { id: "eigen", name: "Eigen" }, aufgabe: "anlegen", auswertung: { erreicht: false, taps: 7, schritte: 7 } },
  ] };
  const m = modellJeZelle(vergleich, entdecken);
  assert.equal(m.get("fremd|abhaken").klmSekunden, 2, "nur rechte Hand am Referenzhandy");
  assert.equal(m.get("eigen|anlegen").kiErfolg, 0.5);
  const person = (app, aufgabe, sekunden, extra = {}) => ({ app, aufgabe, erfolg: true, sekunden, taps: 2, fehltaps: 0, umgreifen: 0, hand: "rechts", ...extra });
  const beob = [
    ...[12, 13, 11, 14, 12.5].map((s) => person("eigen", "anlegen", s)),
    ...[2.2, 2.5, 2.1].map((s) => person("eigen", "abhaken", s, { taps: 1 })),
    ...[3, 2.8].map((s) => person("fremd", "abhaken", s, { taps: 1, umgreifen: 1, fehltaps: 1 })),
    { app: "eigen", aufgabe: "anlegen", erfolg: false, zoegern: ["sucht „heute“"] },
  ];
  const a = abgleichen(beob, m, { seed: 1 });
  const anlegen = a.zellen.find((z) => z.app === "eigen" && z.aufgabe === "anlegen");
  assert.equal(anlegen.n, 6);
  assert.equal(anlegen.genug, true);
  assert.equal(Math.round(anlegen.echtErfolg * 100), 83);
  assert.equal(anlegen.kiErfolg, 0.5);
  assert.equal(anlegen.echtSekunden, 12.5);
  assert.equal(anlegen.idealTaps, 1);
  const fremd = a.zellen.find((z) => z.app === "fremd");
  assert.equal(fremd.echtUmgreifen, 1);
  assert.equal(fremd.echtFehltapsJeTap, 1);
  assert.equal(fremd.genug, false);
  assert.ok(a.faktor.median > 1 && a.faktor.unten > 1, JSON.stringify(a.faktor));
  assert.equal(a.rang.rho, 1);
  assert.match(a.urteile.join("\n"), /KLM unterschätzt die Zeit/);
  assert.match(a.urteile.join("\n"), /Rangfolge der Aufgaben stimmt \(ρ = 1/);
  assert.match(a.urteile.join("\n"), new RegExp(`weniger als ${MIN_PERSONEN} Personen`));
  const md = abgleichMd(a);
  assert.match(md, /\| Eigen \| anlegen \| 6 \| 83 % \/ 50 % \(n 2\) \| 12,5 s \/ 9,5 s \| 1,32 \|/);
  assert.match(md, /\| Fremd \| abhaken \| 2 ⚠ \|/);
  assert.match(md, /Eigen · anlegen: sucht „heute“/);
});

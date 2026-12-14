import test from "node:test";
import assert from "node:assert/strict";
import { aenderungBewerten, verbesserungMd } from "../src/verbesserung-regeln.mjs";

const eigen = { id: "eigen", name: "Eigen", eigene: true };
const k = (x) => ({ taps: 1, eingabeZeichen: 13, daumenwegMm: 40, umgreifen: 0, erwarteteFehltaps: 0.02, klmSekunden: 8, wartezeitS: 0.5, layoutVerschiebung: 0, ...x });
const laeufe = (werte, aufgabe = "anlegen") => werte.map((x) => ({ app: eigen, aufgabe, geraet: "handy", hand: "rechts", kennzahlen: k(x) }));

test("Keine Änderung: Freigabe, alles gleich", () => {
  const e = aenderungBewerten(laeufe([{}, {}, {}, {}, {}]), laeufe([{}, {}, {}, {}, {}]));
  assert.equal(e.freigabe, true);
  assert.equal(e.schlechter.length + e.besser.length + e.unklar.length, 0);
});

test("Modell-Kennzahl schlechter ohne Streuung sperrt; besser wird gemeldet", () => {
  const vorher = laeufe(Array(5).fill({ daumenwegMm: 40, klmSekunden: 8 }));
  const nachher = laeufe(Array(5).fill({ daumenwegMm: 70, klmSekunden: 7 }));
  const e = aenderungBewerten(vorher, nachher);
  assert.equal(e.freigabe, false);
  assert.deepEqual(e.schlechter.map((x) => x.kennzahl), ["daumenwegMm"]);
  assert.deepEqual(e.besser.map((x) => x.kennzahl), ["klmSekunden"]);
  const md = verbesserungMd(e);
  assert.match(md, /\*\*Gesperrt:\*\* 1 belastbare/);
  assert.match(md, /Daumenweg: 40 → 70 \(ohne Streuung\)/);
});

test("Gemessene Kennzahl: Rauschen sperrt nicht, klarer Anstieg schon", () => {
  const rauschen = aenderungBewerten(laeufe([0.4, 0.5, 0.6].map((w) => ({ wartezeitS: w }))), laeufe([0.5, 0.9, 0.4].map((w) => ({ wartezeitS: w }))));
  assert.equal(rauschen.freigabe, true);
  const klar = aenderungBewerten(laeufe([0.4, 0.5, 0.5, 0.4, 0.5].map((w) => ({ wartezeitS: w }))), laeufe([1.2, 1.3, 1.1, 1.2, 1.4].map((w) => ({ wartezeitS: w }))));
  assert.equal(klar.freigabe, false);
  assert.ok(klar.schlechter[0].p < 0.01);
  // Zu wenige Wiederholungen: unklar statt gesperrt.
  const wenig = aenderungBewerten(laeufe([{ wartezeitS: 0.4 }, { wartezeitS: 0.5 }]), laeufe([{ wartezeitS: 1.2 }, { wartezeitS: 1.3 }]));
  assert.equal(wenig.freigabe, true);
  assert.equal(wenig.unklar.length, 1);
});

test("Fremde Apps zählen nicht; fehlende und neue Aufgaben werden genannt", () => {
  const fremd = [{ app: { id: "f", name: "Fremd" }, aufgabe: "anlegen", kennzahlen: k({ daumenwegMm: 10 }) }];
  const e = aenderungBewerten([...laeufe([{}, {}]), ...fremd], [...laeufe([{}, {}], "abhaken")]);
  assert.match(e.fehlend.join("\n"), /anlegen \(Eigen\) fehlt nachher/);
  assert.match(e.fehlend.join("\n"), /abhaken \(Eigen\) ist neu/);
  assert.match(verbesserungMd(e), /## Nicht vergleichbar/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { laeufeAusBericht, rueckstaende, vergleichMd, vergleichTabelle } from "../src/vergleich-regeln.mjs";
import { VERGLEICH_APPS, VERGLEICH_AUFGABEN, vergleichHosts } from "../src/vergleich-apps.mjs";

const eigen = { id: "eigene", name: "Meine App", eigene: true };
const a = { id: "a", name: "App A" };
const b = { id: "b", name: "App B" };
const k = (x) => ({ taps: 1, eingabeZeichen: 13, daumenwegMm: 40, umgreifen: 0, erwarteteFehltaps: 0.02, klmSekunden: 8, wartezeitS: 0, layoutVerschiebung: 0, ...x });

test("vergleichTabelle: bester Wert je Kennzahl und Aufgabe", () => {
  const t = vergleichTabelle([
    { app: eigen, aufgabe: "x", kennzahlen: k({ klmSekunden: 9.5 }) },
    { app: a, aufgabe: "x", kennzahlen: k({ klmSekunden: 8.3 }) },
    { app: b, aufgabe: "x", fehler: "nicht erreichbar" },
  ]);
  assert.equal(t.x.zeilen.length, 3);
  assert.equal(t.x.beste.klmSekunden, 8.3);
  assert.throws(() => vergleichTabelle([{ aufgabe: "x" }]), /app\.id/);
});

test("rueckstaende: nur echte Abstände über der Toleranz, mit Vorbild", () => {
  const r = rueckstaende([
    { app: eigen, aufgabe: "x", kennzahlen: k({ klmSekunden: 9.5, wartezeitS: 0.2, daumenwegMm: 64 }) },
    { app: a, aufgabe: "x", kennzahlen: k({ klmSekunden: 8.3, wartezeitS: 0, daumenwegMm: 38.6 }) },
  ]);
  assert.deepEqual(r.map((x) => x.kennzahl).sort(), ["daumenwegMm", "klmSekunden"]); // 0,2 s Warten liegt in der Toleranz
  assert.equal(r.find((x) => x.kennzahl === "klmSekunden").vorbild, "App A");
  // Ist die eigene App selbst die beste, gibt es keinen Rückstand.
  assert.deepEqual(rueckstaende([{ app: eigen, aufgabe: "x", kennzahlen: k() }, { app: a, aufgabe: "x", kennzahlen: k({ taps: 3 }) }]), []);
  // Ohne eigene App kein Rückstand.
  assert.deepEqual(rueckstaende([{ app: a, aufgabe: "x", kennzahlen: k() }]), []);
});

test("vergleichMd: Tabelle je Aufgabe, bester Wert fett, Fehler und Hinweise sichtbar", () => {
  const md = vergleichMd([
    { app: eigen, aufgabe: "x", kennzahlen: k({ klmSekunden: 9.5 }) },
    { app: a, aufgabe: "x", kennzahlen: k({ klmSekunden: 8.3 }), hinweis: "kennt kein Datum" },
    { app: b, aufgabe: "x", fehler: "Erfolgskriterium nicht erreicht" },
  ], { geraet: "handy", aufgabenText: { x: "Etwas tun" } });
  assert.match(md, /## x – Etwas tun/);
  assert.match(md, /\| \*\*Meine App\*\* \(eigene\) \|/);
  assert.match(md, /\*\*8,3 s\*\*/);
  assert.doesNotMatch(md, /\*\*9,5 s\*\*/);
  assert.match(md, /Nicht gemessen: App B – Erfolgskriterium/);
  assert.match(md, /Hinweis: App A kennt kein Datum\./);
  assert.match(md, /Zeit \(KLM\) ◐: 9,5 statt 8,3 \(App A\)/);
  assert.doesNotMatch(md, /Gesamtnote:/);
});

test("laeufeAusBericht: nur Idealwege aus kennzahlen.json", () => {
  const bericht = { ergebnisse: [
    { aufgabe: { id: "aufgabe-anlegen" }, weg: "ideal", ist: k() },
    { aufgabe: { id: "aufgabe-anlegen/sichtbar" }, weg: "sichtbar", ist: k({ taps: 4 }) },
    { aufgabe: { id: "aufgabe-abhaken" }, ist: k() },
  ] };
  const l = laeufeAusBericht(bericht, eigen);
  assert.deepEqual(l.map((x) => x.aufgabe), ["aufgabe-anlegen", "aufgabe-abhaken"]);
  assert.equal(l[0].app.eigene, true);
  assert.throws(() => laeufeAusBericht({}, eigen), /ergebnisse/);
});

test("Vergleichs-Apps: ohne Anmeldung, https, jede Aufgabe mit Idealweg und Erfolg", () => {
  assert.ok(VERGLEICH_APPS.length >= 2);
  for (const app of VERGLEICH_APPS) {
    assert.match(app.url, /^https:\/\//, app.id);
    assert.ok(app.hosts.includes(new URL(app.url).hostname), `${app.id}: Host der URL fehlt in hosts`);
    assert.equal(typeof app.bereit, "function");
    for (const [id, def] of Object.entries(app.aufgaben)) {
      assert.ok(VERGLEICH_AUFGABEN[id], `${app.id}: unbekannte Aufgabe ${id}`);
      assert.equal(typeof def.wege.ideal, "function");
      assert.equal(typeof def.erfolg, "function");
    }
  }
  assert.deepEqual(vergleichHosts(), [...new Set(vergleichHosts())]);
});

// LeifUI Tools: von guten Apps lernen (reine Logik).
import { test } from "node:test";
import assert from "node:assert/strict";
import { vorbilderLernen, vorbildAbgleich, normVergleich, istObjektiv } from "../src/leifui-vorbilder-regeln.mjs";
import { bewerten } from "../src/testpersonen-regeln.mjs";

const V = [{ name: "YouTube", url: "https://www.youtube.com" }, { name: "Wiki", url: "https://de.wikipedia.org/wiki/Hauptseite" }, { name: "Gov", url: "https://www.gov.uk" }];
const lauf = (url, geraet, arten, extra = {}) => ({ url, geraet, ergebnis: { befunde: arten.map((art) => ({ art, schwere: "hoch", text: art })) }, kennzahlen: { aktionen: 10, laut: 1, bunte: 2 }, weissraum: 0.5, design: { unordnung: 2 }, aesthetik: { farbigkeit: 3, komplexitaet: 4 }, ...extra });

test("Lernen: zählt Seiten statt Läufe, nur Geschmack wird üblich, objektive Befunde nie", () => {
  const g = vorbilderLernen([
    lauf("https://www.youtube.com", "handy", ["unruhe", "kontrast", "barriere-label"]),
    lauf("https://www.youtube.com", "desktop", ["unruhe"]),
    lauf("https://de.wikipedia.org/wiki/Hauptseite", "desktop", ["unruhe", "kontrast", "farblos"]),
    lauf("https://www.gov.uk", "handy", ["farblos"]),
  ], V, { zeit: "2026-12-12T00:00:00Z" });
  assert.equal(g.seiten, 3);
  assert.deepEqual(g.ueblich.unruhe, { seiten: 2, von: 3, beispiele: ["YouTube", "Wiki"] });
  assert.ok(g.ueblich.farblos);
  assert.ok(!g.ueblich.kontrast, "Kontrast ist objektiv");
  assert.ok(istObjektiv("zielgroesse"), "Zielgröße ist messbar (WCAG 2.5.8)");
  assert.equal(g.haeufigkeit.unruhe, 2);
  assert.equal(g.normen.handy.aktionen, 10);
  assert.ok(istObjektiv("barriere-label") && istObjektiv("aufgabe-verloren") && !istObjektiv("unruhe"));
});

test("Abgleich: übliche Befunde eine Stufe leiser mit Beleg, objektive bleiben", () => {
  const gelernt = { ueblich: { unruhe: { seiten: 5, von: 8, beispiele: ["YouTube", "Wikipedia"] } } };
  const [a, b] = vorbildAbgleich([{ art: "unruhe", schwere: "hoch", text: "Unruhig." }, { art: "kontrast", schwere: "hoch", text: "Zu blass." }], gelernt);
  assert.equal(a.schwere, "mittel");
  assert.equal(a.sicherheit, "hinweis");
  assert.match(a.text, /5 von 8 guten Apps, z\. B\. YouTube/);
  assert.equal(b.schwere, "hoch");
  assert.deepEqual(vorbildAbgleich([{ art: "unruhe", schwere: "hoch" }], null)[0].schwere, "hoch");
});

test("Normvergleich: nur deutliche Abweichungen von guten Apps", () => {
  const gelernt = { normen: { handy: { aktionen: 10, laut: 1, bunte: 2, unordnung: 2, weissraum: 0.5, farbigkeit: 3, komplexitaet: 4 } } };
  const v = normVergleich(lauf("x", "handy", [], { kennzahlen: { aktionen: 30, laut: 1, bunte: 2 } }), gelernt);
  assert.deepEqual(v.map((x) => [x.kennwert, x.richtung]), [["aktionen", "mehr"]]);
});

test("bewerten nimmt das Gelernte als Option (abschaltbar)", () => {
  const messung = { ladezeitMs: 500, vw: 390, vh: 844, ueberlauf: 0, ziele: [], woerterOben: 0, text: "", aufgaben: [] };
  const persona = { id: "t", alter: 30, werte: {}, gewohnheiten: {} };
  const geraet = { id: "handy", eingabe: "daumen", breite: 390 };
  const ohne = bewerten(messung, persona, geraet, { vorbilder: null });
  assert.ok(Array.isArray(ohne.befunde));
});

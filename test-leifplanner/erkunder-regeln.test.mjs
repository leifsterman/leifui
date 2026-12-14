import test from "node:test";
import assert from "node:assert/strict";
import { bildschirmAbdruck, graphBauen, inkonsistenzen, istGefaehrlich, erkunderBericht } from "../leifui/src/erkunder-regeln.mjs";

const knopf = (text, o = {}) => ({ rolle: "knopf", text, x: 10, y: 0.9, b: 300, h: 48, radius: 8, schrift: 16, haupt: false, ...o });
const bild = (url, steuer, o = {}) => { const b = { url, titel: url, ueberschriften: [], steuerelemente: steuer, tiefe: 0, ...o }; b.abdruck = bildschirmAbdruck(b); return b; };

test("Erkunder: Abdruck ignoriert Kennungen in der Adresse, unterscheidet Gerüste", () => {
  assert.equal(bildschirmAbdruck({ url: "http://a/eintrag/12", steuerelemente: [knopf("x")] }), bildschirmAbdruck({ url: "http://a/eintrag/99", steuerelemente: [knopf("y")] }));
  assert.notEqual(bildschirmAbdruck({ url: "http://a/", steuerelemente: [knopf("x")] }), bildschirmAbdruck({ url: "http://a/", steuerelemente: [knopf("x"), knopf("y")] }));
});

test("Erkunder: Graph findet Sackgassen", () => {
  const a = bild("http://a/", [knopf("1")]), b = bild("http://a/b", [knopf("2")]);
  const g = graphBauen([a, b], [{ von: a.abdruck, aktion: "1", nach: b.abdruck }]);
  assert.deepEqual(g.sackgassen, [b.abdruck]);
});

test("Erkunder: Inkonsistenzen – Ecken, Hauptaktion, Wörter, Rückweg", () => {
  const sicht = [
    bild("http://a/1", [knopf("A"), knopf("B"), knopf("C", { radius: 30 })]),
    bild("http://a/2", [knopf("D"), knopf("Speichern", { haupt: true, y: 0.9 }), knopf("Speichern", { haupt: true, y: 0.9 })], { tiefe: 1 }),
    bild("http://a/3", [knopf("Sichern", { haupt: true, y: 0.1 }), knopf("E"), knopf("F"), knopf("G", { haupt: true, y: 0.9 })], { tiefe: 1 }),
  ];
  const arten = inkonsistenzen(sicht).map((b) => b.art);
  assert.ok(arten.includes("uneinheitlich-radius")); assert.ok(arten.includes("beschriftung")); assert.ok(arten.includes("kein-rueckweg")); assert.ok(arten.includes("hauptaktion-position"));
  assert.deepEqual(inkonsistenzen([bild("http://a/", [knopf("A"), knopf("B")])]), []);
});

test("Erkunder: gefährliche Aktionen und Bericht", () => {
  for (const t of ["Konto löschen", "Jetzt kaufen", "Abmelden", "Senden"]) assert.ok(istGefaehrlich(t), t);
  for (const t of ["Einstellungen", "Liste öffnen", "Zurück"]) assert.ok(!istGefaehrlich(t), t);
  assert.match(erkunderBericht({ start: "x", bildschirme: [], schritte: [], befunde: [], graph: { sackgassen: [] } }), /Keine Inkonsistenzen/);
});

test("Erkunder: schließt mit Escape zählt als Rückweg", () => {
  const sicht = [{ url: "http://a/", titel: "a", ueberschriften: [], steuerelemente: [], tiefe: 1, escape: true, abdruck: "x" }];
  assert.ok(!inkonsistenzen(sicht).some((b) => b.art === "kein-rueckweg"));
});

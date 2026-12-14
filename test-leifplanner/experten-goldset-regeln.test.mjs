import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expertenPaareAusPunkten, vorbildPaareAusGruppen, goldsetZusammenfassen } from "../leifui/src/experten-goldset-regeln.mjs";

test("Experten-Goldset: Paare aus Expertenpunkten mit Mindestabstand", () => {
  const exp = JSON.parse(readFileSync(new URL("../leifui/daten/gold-experten.json", import.meta.url), "utf8"));
  const paare = expertenPaareAusPunkten(exp.apps, { minAbstand: 0.4 });
  assert.equal(paare.length, 16);
  assert.ok(paare.every((p) => p.abstand >= 0.4 && p.sieger !== p.verlierer));
  assert.equal(paare[0].quelle, "app-breakdown");
});

test("Experten-Goldset: kuratierte Vorbilder deterministisch und nur gut > schwach", () => {
  const seiten = [
    { name: "a1", gruppe: "gut" },
    { name: "a2", gruppe: "gut" },
    { name: "b1", gruppe: "schwach" },
    { name: "b2", gruppe: "schwach" },
  ];
  const p1 = vorbildPaareAusGruppen(seiten, { max: 3, seed: 11 });
  const p2 = vorbildPaareAusGruppen(seiten, { max: 3, seed: 11 });
  assert.deepEqual(p1, p2);
  assert.equal(p1.length, 3);
  assert.ok(p1.every((p) => p.sieger.startsWith("a") && p.verlierer.startsWith("b")));

  const gs = goldsetZusammenfassen({ experten: [{ sieger: "X", verlierer: "Y" }], markt: p1, holdout: [] });
  assert.equal(gs.version, 2);
  assert.equal(gs.massstab, "designer-und-experten");
  assert.equal(gs.zusammenfassung.marktPaare, 3);
  assert.equal(gs.zusammenfassung.expertenPaare, 1);

  const gespeichert = JSON.parse(readFileSync(new URL("../leifui/daten/goldset-experten.json", import.meta.url), "utf8"));
  assert.equal(gespeichert.massstab, "designer-und-experten");
  assert.equal(gespeichert.paare.length, 40);
  assert.equal(gespeichert.expertenPaare.length, 16);
});

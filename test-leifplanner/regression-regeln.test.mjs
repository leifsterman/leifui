import test from "node:test";
import assert from "node:assert/strict";
import { wilson, kennzahlen, vergleichen, selbststabilitaet, EXIT } from "../leifui/src/regression-regeln.mjs";

const lauf = (treffer, falsch, unsicher = 0) => [...Array(treffer).fill({ urteil: "erste", erwartet: "erste" }), ...Array(falsch).fill({ urteil: "zweite", erwartet: "erste" }), ...Array(unsicher).fill({ urteil: "unsicher", erwartet: "erste" })];

test("Regression: Wilson und Kennzahlen", () => {
  const w = wilson(34, 38); assert.ok(w.untere > 0.75 && w.obere < 0.97);
  const k = kennzahlen(lauf(34, 4, 4)); assert.equal(k.entschieden, 38); assert.equal(k.unsicher, 4); assert.ok(Math.abs(k.quote - 34 / 38) < 1e-9);
  assert.equal(kennzahlen([]).quote, null);
});

test("Regression: Vergleich mit Toleranz und Intervall", () => {
  const b = kennzahlen(lauf(34, 4, 4));
  assert.equal(vergleichen(b, kennzahlen(lauf(33, 5, 4))).stand, "ok");
  assert.equal(vergleichen(b, kennzahlen(lauf(26, 12, 4))).stand, "warnung"); // −21 Pp, Intervalle überlappen noch
  assert.equal(vergleichen(kennzahlen(lauf(190, 10)), kennzahlen(lauf(120, 80))).stand, "schlechter");
  assert.equal(vergleichen(kennzahlen(lauf(200, 100)), kennzahlen(lauf(280, 20))).stand, "besser");
  assert.equal(vergleichen(b, kennzahlen(lauf(34, 4, 40))).stand, "warnung"); // Abdeckung bricht ein
  assert.equal(vergleichen(null, b).stand, "ohne-baseline");
  assert.equal(EXIT.schlechter, 1); assert.equal(EXIT.warnung, 0);
});

test("Regression: Selbststabilität", () => {
  const a = [{ id: 1, urteil: "erste" }, { id: 2, urteil: "zweite" }, { id: 3, urteil: "unsicher" }], b = [{ id: 1, urteil: "erste" }, { id: 2, urteil: "erste" }, { id: 3, urteil: "erste" }];
  assert.deepEqual(selbststabilitaet(a, b), { verglichen: 2, gleich: 1, quote: 0.5 });
});

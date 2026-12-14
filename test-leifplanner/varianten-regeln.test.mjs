import test from "node:test";
import assert from "node:assert/strict";
import { paarungen, bradleyTerry, rangliste, hinweiseJeVariante, rennenBericht } from "../leifui/src/varianten-regeln.mjs";

test("Varianten: Bradley-Terry gewichtet Stärke der Gegner bei unvollständigen Paarungen", () => {
  // 0 schlägt 1, 1 schlägt 2, 2 schlägt 3 – obwohl 1 und 2 je 50 % Quote haben, steht 1 klar vor 2
  const erg = [
    { a: 0, b: 1, urteil: "erste" },
    { a: 1, b: 2, urteil: "erste" },
    { a: 2, b: 3, urteil: "erste" },
  ];
  const bt = bradleyTerry(4, erg);
  assert.ok(bt[0] > bt[1] && bt[1] > bt[2] && bt[2] > bt[3], `erwartet absteigend, bekommen ${bt}`);
  const r = rangliste(["top", "gut", "mittel", "schwach"], erg);
  assert.deepEqual(r.map((x) => x.name), ["top", "gut", "mittel", "schwach"]);
});

test("Varianten: Paarungen – alle gegen alle bis 6, sonst begrenzter Grad, wiederholbar", () => {
  assert.equal(paarungen(5).length, 10);
  const p = paarungen(12, { gegner: 4 }); const grad = Array(12).fill(0); for (const [a, b] of p) { grad[a]++; grad[b]++; }
  assert.ok(grad.every((g) => g <= 4) && Math.min(...grad) >= 2); assert.deepEqual(p, paarungen(12, { gegner: 4 }));
  assert.ok(p.every(([a, b]) => a !== b));
});

test("Varianten: Rangliste", () => {
  const r = rangliste(["a", "b", "c"], [{ a: 0, b: 1, urteil: "erste" }, { a: 0, b: 2, urteil: "erste" }, { a: 1, b: 2, urteil: "zweite" }]);
  assert.deepEqual(r.map((x) => x.name), ["a", "c", "b"]); assert.equal(r[0].quote, 1);
  const g = rangliste(["a", "b"], [{ a: 0, b: 1, urteil: "unsicher" }]); assert.equal(g[0].quote, 0.5); assert.equal(g[0].unsicher, 1);
});

test("Varianten: Hinweise werden der richtigen Variante zugeordnet und entdoppelt", () => {
  const h = (bild, stelle) => ({ bild, stelle, problem: "p", vorschlag: "v" });
  const m = hinweiseJeVariante(["x", "y"], [{ a: 0, b: 1, l1: { hinweise: [h("A", "oben"), h("B", "unten")] }, l2: { hinweise: [h("A", "unten"), h("B", "oben")] } }]);
  assert.equal(m.get("x").length, 1); assert.equal(m.get("x")[0].stelle, "oben"); assert.equal(m.get("y")[0].stelle, "unten");
  assert.match(rennenBericht(rangliste(["x", "y"], []), m, { ziel: "z", paare: 1 }), /Varianten-Rennen/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { urteilEintragen, urteileStatistik, stabilePaare } from "../leifui/src/urteil-regeln.mjs";

test("Urteil: eintragen, Statistik und stabile Paare filtern", () => {
  assert.throws(() => urteilEintragen([], { sieger: "A", verlierer: "A" }), /verschiedene/);
  assert.throws(() => urteilEintragen([], { sieger: "", verlierer: "B" }), /leer/);

  let liste = [];
  liste = urteilEintragen(liste, { sieger: "A", verlierer: "B", ziel: "ultra-minimal", grund: "ruhiger" });
  liste = urteilEintragen(liste, { sieger: "A", verlierer: "B", ziel: "ultra-minimal" }); // stabile Wiederholung
  liste = urteilEintragen(liste, { sieger: "C", verlierer: "D", ziel: "ultra-minimal" });
  liste = urteilEintragen(liste, { sieger: "D", verlierer: "C", ziel: "ultra-minimal" }); // widersprüchliche Wiederholung
  liste = urteilEintragen(liste, { sieger: "E", verlierer: "F", gleich: true, ziel: "ultra-minimal" });

  const st = urteileStatistik(liste);
  assert.equal(st.gesamt, 5);
  assert.equal(st.eindeutigePaare, 3);
  assert.equal(st.wiederholt, 2);
  assert.equal(st.stabil, 1);
  assert.equal(st.stabilitaet, 0.5);

  const stabil = stabilePaare(liste, { ziel: "ultra-minimal" });
  assert.equal(stabil.length, 1);
  assert.equal(stabil[0].sieger, "A");
  assert.equal(stabil[0].verlierer, "B");
});

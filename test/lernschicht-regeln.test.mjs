import test from "node:test";
import assert from "node:assert/strict";
import { merkmaleExtrahieren, standardisieren, logistikPaareTrainieren, paarVorhersagen, leaveOneOut, driftPruefen, lernschichtBericht } from "../src/lernschicht-regeln.mjs";

test("Lernschicht: Merkmale extrahieren und Z-standardisieren", () => {
  const m = merkmaleExtrahieren({ punkte: 70, ampel: "🟢🟢🟡🔴", probleme: ["x"] }, { uiclip: 0.85 });
  assert.deepEqual(m, { punkte: 70, uiclip: 0.85, ampelGruen: 2, ampelRot: 1, probleme: 1 });
  const norm = standardisieren({ a: { x: 10, konst: 1 }, b: { x: 20, konst: 1 } });
  assert.deepEqual(norm.merkmale, ["x"]);
  assert.ok(norm.z.a.x < 0 && norm.z.b.x > 0);
});

test("Lernschicht: logistische Regression lernt klares Signal ohne Positionsneigung", () => {
  const merkmale = {
    s1: { punkte: 90, unordnung: 1.5 },
    s2: { punkte: 80, unordnung: 2.0 },
    s3: { punkte: 50, unordnung: 4.5 },
    s4: { punkte: 30, unordnung: 6.0 },
  };
  const paare = [
    { sieger: "s1", verlierer: "s3" },
    { sieger: "s1", verlierer: "s4" },
    { sieger: "s2", verlierer: "s3" },
    { sieger: "s2", verlierer: "s4" },
    { sieger: "s1", verlierer: "s2" },
    { sieger: "s3", verlierer: "s4" },
  ];
  const modell = logistikPaareTrainieren(paare, merkmale);
  assert.ok(modell.gewichte.punkte > 0, `punkte sollte positiv sein: ${modell.gewichte.punkte}`);
  assert.ok(modell.gewichte.unordnung < 0, `unordnung sollte negativ sein: ${modell.gewichte.unordnung}`);
  assert.equal(modell.quoteTrain, 1);

  // Antisymmetrie / keine Positionsneigung
  const ab = paarVorhersagen(modell, merkmale.s1, merkmale.s4);
  const ba = paarVorhersagen(modell, merkmale.s4, merkmale.s1);
  assert.equal(ab.sieger, "erste");
  assert.equal(ba.sieger, "zweite");
  assert.ok(Math.abs(ab.wahrscheinlichkeit + ba.wahrscheinlichkeit - 1) < 0.01);

  const loo = leaveOneOut(paare, merkmale);
  assert.equal(loo.quote, 1);
  const drift = driftPruefen(0.7, 0.8);
  assert.equal(drift.drift, true);
  assert.match(lernschichtBericht(modell, loo, { drift }), /Leave-one-out-Trefferquote/);
});

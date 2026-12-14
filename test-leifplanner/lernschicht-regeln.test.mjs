import test from "node:test";
import assert from "node:assert/strict";
import { merkmaleExtrahieren, standardisieren, logistikPaareTrainieren, paarVorhersagen, leaveOneOut, leaveWebsitesOut, driftPruefen, lernschichtBericht } from "../leifui/src/lernschicht-regeln.mjs";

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
  const lowo = leaveWebsitesOut(
    [
      { sieger: "a1", verlierer: "a2" },
      { sieger: "b1", verlierer: "b2" },
      { sieger: "c1", verlierer: "c2" },
    ],
    {
      a1: { punkte: 90 }, a2: { punkte: 30 },
      b1: { punkte: 85 }, b2: { punkte: 25 },
      c1: { punkte: 80 }, c2: { punkte: 20 },
    },
  );
  assert.equal(lowo.quote, 1);
  assert.equal(lowo.uebersprungen, 0);

  // Geteilte Hub-Webseite: alle Paare teilen "hub" -> muss im LOWO übersprungen werden (kein Leakage).
  const hubLowo = leaveWebsitesOut(
    [{ sieger: "hub", verlierer: "a" }, { sieger: "hub", verlierer: "b" }],
    { hub: { punkte: 90 }, a: { punkte: 30 }, b: { punkte: 20 } },
  );
  assert.equal(hubLowo.entschieden, 0);
  assert.equal(hubLowo.uebersprungen, 2);

  const drift = driftPruefen(0.7, 0.8);
  assert.equal(drift.drift, true);
  const bericht = lernschichtBericht(modell, loo, { lowo, drift });
  assert.match(bericht, /Leave-Websites-Out \(website-disjunkt\)/);
  assert.match(bericht, /Leave-one-out-Trefferquote/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { layoutDiff, layoutDiffBericht } from "../src/layout-diff-regeln.mjs";

test("Layout-Diff: erkennt verschwundene, abgeschnittene, überlappende, geschrumpfte und verschobene Elemente", () => {
  const vorher = {
    vw: 390,
    vh: 844,
    ziele: [
      { selektor: "#start", text: "Starten", x: 20, y: 100, w: 160, h: 48 },
      { selektor: "#hilfe", text: "Hilfe", x: 200, y: 100, w: 100, h: 48 },
      { selektor: "#weg", text: "Entfernt", x: 20, y: 200, w: 120, h: 44 },
    ],
  };
  const nachher = {
    vw: 390,
    vh: 844,
    ziele: [
      { selektor: "#start", text: "Starten", x: 20, y: 120, w: 320, h: 48 }, // verschoben + überlappt jetzt #hilfe!
      { selektor: "#hilfe", text: "Hilfe", x: 300, y: 120, w: 120, h: 16 }, // abgeschnitten (> 390) + geschrumpft (< 24)
    ],
  };
  const d = layoutDiff(vorher, nachher);
  assert.equal(d.bestanden, false);
  assert.equal(d.statistik.verschwunden, 1);
  assert.equal(d.statistik.abgeschnitten, 1);
  assert.equal(d.statistik.ueberlappt, 1);
  assert.equal(d.statistik.geschrumpft, 1);
  assert.ok(d.statistik.verschoben >= 2);
  assert.match(layoutDiffBericht(d), /Regression erkannt/);

  const sauber = layoutDiff(vorher, vorher);
  assert.equal(sauber.bestanden, true);
  assert.equal(sauber.regresse.length, 0);
});

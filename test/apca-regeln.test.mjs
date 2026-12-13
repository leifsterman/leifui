import test from "node:test";
import assert from "node:assert/strict";
import { farbeParsen, apcaLc, apcaMindestLc, apcaPruefen } from "../src/apca-regeln.mjs";

test("APCA: Farben parsen (#rgb, #rrggbb, rgb, Array)", () => {
  assert.deepEqual(farbeParsen("#fff"), [255, 255, 255]);
  assert.deepEqual(farbeParsen("#112233"), [17, 34, 51]);
  assert.deepEqual(farbeParsen("rgb(10, 20, 30)"), [10, 20, 30]);
  assert.deepEqual(farbeParsen([0, 128, 255]), [0, 128, 255]);
  assert.equal(farbeParsen("ungueltig"), null);
});

test("APCA: Referenzwerte und Polarität (dunkel-auf-hell vs. hell-auf-dunkel)", () => {
  const bow = apcaLc("#000000", "#ffffff");
  const wob = apcaLc("#ffffff", "#000000");
  assert.ok(bow > 105 && bow < 107, `Schwarz auf Weiß erwartet ~106, bekommen ${bow}`);
  assert.ok(wob < -107 && wob > -109, `Weiß auf Schwarz erwartet ~-108, bekommen ${wob}`);
  assert.equal(apcaLc("#777777", "#777777"), 0);
  // Mittelgrau auf Weiß vs. Weiß auf Mittelgrau hat unterschiedliche Wahrnehmung (Polarität)
  const grauAufWeiss = Math.abs(apcaLc("#888888", "#ffffff"));
  const weissAufGrau = Math.abs(apcaLc("#ffffff", "#888888"));
  assert.notEqual(grauAufWeiss, weissAufGrau);
  assert.ok(grauAufWeiss > 60 && grauAufWeiss < 66);
});

test("APCA: Mindestwerte nach Schriftgröße/Gewicht und Prüfung", () => {
  assert.equal(apcaMindestLc(14, 400), 90);
  assert.equal(apcaMindestLc(16, 400), 75);
  assert.equal(apcaMindestLc(16, 700), 60);
  assert.equal(apcaMindestLc(24, 700), 45);
  assert.equal(apcaMindestLc(16, 300), 90);

  const schwach = apcaPruefen({ text: "#999999", grund: "#ffffff", schriftPx: 14, gewicht: 400 });
  assert.equal(schwach.bestanden, false);
  assert.equal(schwach.polaritaet, "dunkel-auf-hell");
  assert.match(schwach.hinweis, /APCA-Kontrast/);

  const stark = apcaPruefen({ text: "#f5f5f5", grund: "#111111", schriftPx: 16, gewicht: 400 });
  assert.equal(stark.bestanden, true);
  assert.equal(stark.polaritaet, "hell-auf-dunkel");
});

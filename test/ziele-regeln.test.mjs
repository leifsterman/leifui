import test from "node:test";
import assert from "node:assert/strict";
import { zielAngabeParsen, zielMischen, rubrikFuerZiel, zieleFormatieren } from "../src/ziele-regeln.mjs";
import { zieleLaden, zielProfilAufloesen } from "../src/ziele.mjs";
import { jurorAuftrag } from "../src/juror-regeln.mjs";

test("Ziele: Profilangaben parsen und normalisieren", () => {
  assert.deepEqual(zielAngabeParsen("ultra-minimal"), [{ id: "ultra-minimal", anteil: 1 }]);
  const mix = zielAngabeParsen("ultra-minimal:70, verspielt:30");
  assert.equal(mix.length, 2);
  assert.ok(Math.abs(mix[0].anteil - 0.7) < 1e-9);
  assert.ok(Math.abs(mix[1].anteil - 0.3) < 1e-9);
  assert.throws(() => zielAngabeParsen("ultra-minimal:0"), /Ungültig/);
});

test("Ziele: Profile mischen und auf Rubrik anwenden", async () => {
  const alle = await zieleLaden();
  assert.ok(alle.length >= 5);
  assert.match(zieleFormatieren(alle), /ultra-minimal/);

  const p = await zielProfilAufloesen("ultra-minimal:70,verspielt:30");
  assert.equal(p.grenzen.maxElementeHandy, 8);
  assert.ok(p.grenzen.weissraumMin >= 0.35 && p.grenzen.weissraumMin <= 0.4);
  assert.ok(p.stile.includes("minimal") && p.stile.includes("verspielt"));

  const basisRubrik = {
    version: 1,
    kriterien: [
      { id: "hauptaktion", frage: "Hauptaktion?", gewicht: 1 },
      { id: "charakter", frage: "Charakter?", gewicht: 1 },
    ],
  };
  const r = rubrikFuerZiel(basisRubrik, p);
  assert.equal(r.zielprofil, p.id);
  assert.ok(r.kriterien[0].gewicht > 1.3);
  const auftrag = jurorAuftrag(p.beschreibung, r);
  assert.match(auftrag.prompt, /Schwerpunkt des Zielprofils/);
  assert.match(auftrag.prompt, /Gewicht/);
});

test("Ziele: Einzelprofil kopiert sauber ohne Daten zu teilen", () => {
  const eins = { id: "a", name: "A", beschreibung: "B", grenzen: { schriftMinPx: 14 }, rubrikGewichte: { handy: 1.2 } };
  const gemischt = zielMischen([{ profil: eins, anteil: 1 }]);
  gemischt.grenzen.schriftMinPx = 99;
  assert.equal(eins.grenzen.schriftMinPx, 14);
});

test("Ziele: adhs-fokus lädt mit einer Hauptaktion und ruhigen Grenzen", async () => {
  const alle = await zieleLaden();
  assert.ok(alle.some((p) => p.id === "adhs-fokus"));
  const adhs = await zielProfilAufloesen("adhs-fokus");
  assert.equal(adhs.grenzen.maxElementeHandy, 5);
  assert.equal(adhs.grenzen.bunteFarbenMax, 2);
  assert.equal(adhs.rubrikGewichte.hauptaktion, 1.8);

  const fv = await zielProfilAufloesen("fokus-verspielt");
  assert.equal(fv.rubrikGewichte.hauptaktion, 1.6);
  assert.equal(fv.rubrikGewichte.charakter, 1.5);
});

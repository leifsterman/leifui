import test from "node:test";
import assert from "node:assert/strict";
import { missionErstellen, testerStatusAktualisieren, variantenBewerten, auswahlAlsPaarurteile } from "../src/mission-regeln.mjs";

test("Mission: erstellt Tester-Flotte automatisch aus Zielgruppe und Aufgaben", () => {
  const m = missionErstellen({
    app: "Leifplanner",
    zweck: "Termine schnell erfassen",
    zielgruppe: "18–55 Jahre, Smartphone einhändig",
    aufgaben: "termin eintragen;suche",
    quelle: { url: "https://example.org" },
  });
  assert.equal(m.status, "laeuft");
  assert.deepEqual(m.aufgaben, ["termin eintragen", "suche"]);
  assert.ok(m.tester.some((t) => t.persona === "jonas-18"));
  assert.ok(m.tester.some((t) => t.persona === "sara-30"));
  assert.equal(m.tester[0].geraet, "handy");

  const m2 = testerStatusAktualisieren(m, m.tester[0].id, { status: "fertig", orientierungSek: 3.2 });
  assert.equal(m2.tester[0].status, "fertig");
  assert.equal(m2.tester[0].orientierungSek, 3.2);
});

test("Mission: variantenBewerten ordnet saubere Varianten vor fehlerhaften und trennt Evidenz-Ebenen", () => {
  const res = variantenBewerten({
    bereich: "Hauptaktion",
    stelle: "#save",
    varianten: [
      { id: "schlecht", titel: "Winziger Knopf", html: "<button style='height:28px;font-size:11px'>OK</button>" },
      { id: "gut", titel: "Starker Block", beschreibung: "48 px, 3 px Rand", html: "<button style='height:48px;border:3px solid #111;box-shadow:4px 4px 0 #111'>Speichern</button>" },
      { id: "icon", titel: "Nur SVG", html: "<button><svg></svg></button>" },
      { id: "leer", titel: "Leerer Knopf", html: "<button style='height:48px'></button>" },
      { id: "unsichtbar", titel: "Unsichtbar", html: "<button style='height:48px;color:transparent'>✓</button>" },
    ],
  });
  assert.equal(res.varianten[0].id, "gut");
  assert.equal(res.varianten[0].ebenen.objektiv, "● sauber");
  assert.equal(res.varianten[0].rang, 1);
  assert.ok(res.varianten[1].ebenen.objektiv.startsWith("●"));
  assert.ok(res.varianten[2].ebenen.objektiv.startsWith("●"));
  assert.ok(res.varianten.find((v) => v.id === "leer").hinweise.some((h) => /Leerer Knopf/.test(h)));
  assert.ok(res.varianten.find((v) => v.id === "unsichtbar").hinweise.some((h) => /color: transparent/.test(h)));
});

test("Mission: auswahlAlsPaarurteile wandelt 10-Varianten-Wahl in 9 lokale Paarurteile", () => {
  const res = variantenBewerten({
    bereich: "Knopf",
    varianten: Array.from({ length: 10 }, (_, i) => ({ id: `v${i + 1}`, titel: `Variante ${i + 1}`, html: "<button style='height:46px'>Los</button>" })),
  });
  const paare = auswahlAlsPaarurteile(res, "v3");
  assert.equal(paare.length, 9);
  assert.ok(paare.every((p) => p.sieger === "Knopf:v3" && p.verlierer !== "Knopf:v3"));
  assert.deepEqual(auswahlAlsPaarurteile(res, "unbekannt"), []);
});

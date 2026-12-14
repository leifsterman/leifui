import test from "node:test";
import assert from "node:assert/strict";
import { bewerterAuswerten, pruefstandTabelle } from "../leifui/src/pruefstand-regeln.mjs";

test("Prüfstand: Bewerter auswerten und nach Quote absteigend als Tabelle ausgeben", () => {
  const paare = [
    { sieger: "a", verlierer: "b" },
    { sieger: "a", verlierer: "c" },
    { sieger: "b", verlierer: "c" },
    { sieger: "b", verlierer: "d" },
  ];
  const stark = bewerterAuswerten("Stark", paare, { a: 10, b: 8, c: 4, d: 2 }, { typ: "LLM" });
  const schwach = bewerterAuswerten("Schwach", paare, { a: 1, b: 5, c: 5, d: 9 }, { typ: "Regeln" });
  assert.equal(stark.treffer, 4);
  assert.equal(stark.quote, 1);
  assert.equal(schwach.unsicher, 1); // b == c
  assert.equal(schwach.treffer, 0);

  const md = pruefstandTabelle([schwach, stark], { datum: "2026-12-13", paare: 4 });
  assert.match(md, /2026-12-13/);
  assert.ok(md.indexOf("| Stark |") < md.indexOf("| Schwach |"));
  assert.match(md, /Aussage gilt nur für diesen Prüfstand/);
});

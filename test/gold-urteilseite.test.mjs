import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { urteilSeite } from "../src/gold-urteilseite.mjs";

// Die Urteilsseite ist ein Textbaustein mit eingebettetem Skript; ein Escape-Fehler (z. B. \n im Template)
// macht sie unbrauchbar, ohne dass es auffällt. Darum: Skript muss parsen, Paare und Fragetext müssen eingebettet sein.
test("Urteilsseite: eingebettetes Skript ist gültig", () => {
  const paare = [{ id: 1, a: "x", b: "y", bildA: "bilder/x.png", bildB: "bilder/y.png" }];
  const html = urteilSeite(paare, "Welche ist besser?", { geaendert: [{ name: "x", stempel: 123 }] });
  const js = html.match(/<script>([\s\S]*)<\/script>/)[1];
  assert.doesNotThrow(() => new vm.Script(js));
  assert.match(html, /Welche ist besser\?/);
  assert.match(html, /bilder\/x\.png/);
  assert.match(html, /Problem melden/);
});

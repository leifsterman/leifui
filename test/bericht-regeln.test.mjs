import test from "node:test";
import assert from "node:assert/strict";
import { marktPosition, schwachstellen, gesamtnote, berichtMarkdown } from "../src/bericht-regeln.mjs";

const p = (gruppe, urteil) => ({ name: "x", gruppe, urteil });

test("Bericht: Marktposition und Prüfstein", () => {
  const m = marktPosition([p("gut", "erste"), p("gut", "erste"), p("gut", "zweite"), p("schwach", "erste"), p("schwach", "unsicher")]);
  assert.equal(m.gegenGut.quote, 2 / 3); assert.equal(m.gegenSchwach.entschieden, 1); assert.match(m.stufe, /Augenhöhe/); assert.equal(m.pruefsteinVerletzt, false);
  const schlecht = marktPosition([p("gut", "zweite"), p("gut", "zweite"), p("schwach", "zweite"), p("schwach", "zweite")]);
  assert.equal(schlecht.pruefsteinVerletzt, true); assert.match(schlecht.stufe, /schwacher/);
  assert.equal(marktPosition([]).stufe, "unklar");
});

test("Bericht: Schwachstellen mischen, entdoppeln, ordnen", () => {
  const h = (stelle, problem) => ({ stelle, problem, vorschlag: "v" });
  const s = schwachstellen({ juror: [h("Kopf", "zu klein"), h("Kopf", "zu klein"), h("Kopf", "zu klein"), h("Fuß", "leer")], erkunder: [{ schwere: "hoch", art: "kein-rueckweg", text: "kein Zurück", vorschlag: "Pfeil", stellen: [{ text: "Detail" }] }], personen: [{ schwere: "niedrig", art: "kontrast", text: "blass" }] });
  assert.equal(s.length, 4); assert.equal(s[0].schwere, "hoch"); assert.equal(s.find((x) => x.stelle === "Kopf").belege, 3);
  assert.equal(s.find((x) => x.stelle === "Kopf").schwere, "hoch"); assert.equal(s.at(-1).schwere, "niedrig");
});

test("Bericht: Note begrenzt, Markdown vollständig", () => {
  const m = marktPosition([p("gut", "erste"), p("schwach", "erste")]);
  const n = gesamtnote(m, Array(40).fill({ schwere: "hoch" })); assert.ok(n >= 0 && n <= 100); assert.equal(gesamtnote(m, []), 100);
  const md = berichtMarkdown({ app: "A", ziel: "z", markt: m, stellen: [{ quelle: "Juror", schwere: "hoch", stelle: "Kopf", problem: "p", vorschlag: "v", belege: 2 }], note: 80, referenzen: 2 });
  assert.match(md, /Gesamtnote 80/); assert.match(md, /Kopf/); assert.match(md, /Grenzen/);
});

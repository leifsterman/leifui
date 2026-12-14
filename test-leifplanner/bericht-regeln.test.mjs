import test from "node:test";
import assert from "node:assert/strict";
import { marktPosition, schwachstellen, ebenenProfil, berichtMarkdown } from "../leifui/src/bericht-regeln.mjs";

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

test("Bericht: getrenntes Ebenen-Profil ohne Gesamtnote, Markdown vollständig", () => {
  const m = marktPosition([p("gut", "erste"), p("schwach", "erste")]);
  const stellen = [
    { quelle: "Erkunder", schwere: "hoch", stelle: "Nav", problem: "p1", vorschlag: "v1", belege: 1 },
    { quelle: "Testpersonen", schwere: "mittel", stelle: "Text", problem: "p2", vorschlag: "v2", belege: 1 },
    { quelle: "Juror", schwere: "hoch", stelle: "Kopf", problem: "p3", vorschlag: "v3", belege: 2 },
  ];
  const profil = ebenenProfil(m, stellen);
  assert.deepEqual({ o: profil.objektiv.anzahl, v: profil.verhalten.anzahl, c: profil.vergleich.anzahl }, { o: 1, v: 1, c: 1 });
  assert.equal(profil.objektiv.hoch, 1);
  const md = berichtMarkdown({ app: "A", ziel: "z", markt: m, stellen, profil, referenzen: 2 });
  assert.match(md, /Befund-Profil nach Evidenz-Ebene/);
  assert.match(md, /● Messbare Struktur & Regeln:\*\* 1 Befunde \(1 hoch\)/);
  assert.match(md, /◐ Simuliertes Nutzungsverhalten:\*\* 1 Befunde \(0 hoch\)/);
  assert.match(md, /nicht zu einer scheinbar objektiven Gesamtnote/);
  assert.doesNotMatch(md, /Gesamtnote \d+ von 100/);
  assert.match(md, /Kopf/); assert.match(md, /Grenzen/);
});

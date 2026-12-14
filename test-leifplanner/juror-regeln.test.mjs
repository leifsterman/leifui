import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { jurorAntwortLesen, urteilVerbinden, jurorGuete, jurorAuftrag, anbieterNormalisieren } from "../leifui/src/juror-regeln.mjs";

test("Juror: Antwort lesen (structured_output, Text, Müll)", () => {
  const o = { sieger: "A", sicherheit: "hoch", kriterien: [{ id: "x", besser: "A" }], begruendung: "b", hinweise: [] };
  assert.equal(jurorAntwortLesen({ structured_output: o }).sieger, "A");
  assert.equal(jurorAntwortLesen({ result: JSON.stringify(o) }).sieger, "A");
  assert.equal(jurorAntwortLesen("Hier: " + JSON.stringify(o)).sieger, "A");
  assert.equal(jurorAntwortLesen({ result: "nichts" }), null);
  assert.equal(jurorAntwortLesen({ sieger: "C", kriterien: [] }), null);
});

test("Juror: zwei Reihenfolgen werden verbunden, Widerspruch ist unsicher", () => {
  assert.equal(urteilVerbinden({ sieger: "A" }, { sieger: "B" }), "erste"); // Lauf 2 vertauscht: B im Lauf = erste Seite
  assert.equal(urteilVerbinden({ sieger: "B" }, { sieger: "A" }), "zweite");
  assert.equal(urteilVerbinden({ sieger: "A" }, { sieger: "A" }), "unsicher"); // immer „A“ = Positionsneigung
  assert.equal(urteilVerbinden({ sieger: "gleich" }, { sieger: "gleich" }), "gleich");
  assert.equal(urteilVerbinden({ sieger: "A" }, { sieger: "gleich" }), "unsicher");
  assert.equal(urteilVerbinden(null, { sieger: "A" }), null);
});

test("Juror: Güte zählt Treffer, Unsichere und Positionsneigung", () => {
  const g = jurorGuete([
    { urteil: "erste", erwartet: "erste", l1: { sieger: "A" }, l2: { sieger: "B" } },
    { urteil: "zweite", erwartet: "erste", l1: { sieger: "B" }, l2: { sieger: "A" } },
    { urteil: "unsicher", erwartet: "erste", l1: { sieger: "A" }, l2: { sieger: "A" } },
  ]);
  assert.equal(g.entschieden, 2); assert.equal(g.treffer, 1); assert.equal(g.unsicher, 1);
  assert.equal(g.quote, 0.5);
  assert.ok(Math.abs(g.anteilA - 4 / 6) < 1e-9);
});

test("Juror: Auftrag enthält Ziel und alle Kriterien", () => {
  const { system, prompt } = jurorAuftrag("minimal", { kriterien: [{ id: "a1", frage: "F1" }, { id: "b2", frage: "F2" }] });
  assert.match(prompt, /minimal/); assert.match(prompt, /a1: F1/); assert.match(prompt, /b2: F2/);
  assert.match(system, /Bekanntheit/);
});

test("Juror: Anbieter-Normalisierung (claude, codex, gemini)", () => {
  assert.equal(anbieterNormalisieren(), "claude");
  assert.equal(anbieterNormalisieren("Codex"), "codex");
  assert.equal(anbieterNormalisieren("GEMINI"), "gemini");
  assert.throws(() => anbieterNormalisieren("unbekannt"), /Unbekannter KI-Anbieter/);
});

test("Juror: Prinzipien-Rubrik v2 (HIG, Material 3, Encore, GOV.UK) lädt sauber", () => {
  const r = JSON.parse(readFileSync(new URL("../leifui/daten/rubrik-prinzipien.json", import.meta.url), "utf8"));
  assert.equal(r.version, 2);
  assert.equal(r.kriterien.length, 8);
  const { prompt } = jurorAuftrag("klar und ruhig", r);
  assert.match(prompt, /hierarchie/i);
  assert.match(prompt, /kohaesion/i);
});

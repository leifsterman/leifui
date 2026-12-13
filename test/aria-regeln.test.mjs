import test from "node:test";
import assert from "node:assert/strict";
import { ariaBaumFormatieren, zustaendePruefen } from "../src/aria-regeln.mjs";

test("ARIA: kompakten Baum formatieren und bei Grenze kürzen", () => {
  const baum = ariaBaumFormatieren([
    { rolle: "knopf", text: "Starten", b: 120, h: 48, ort: "bildschirm" },
    { rolle: "eingabe", text: "Suche", w: 280, h: 44, ort: "kopf" },
  ]);
  assert.match(baum, /- button "Starten" \[120×48\] \(bildschirm\)/);
  assert.match(baum, /- textbox "Suche" \[280×44\] \(kopf\)/);

  const kurz = ariaBaumFormatieren([{ rolle: "knopf", text: "1" }, { rolle: "knopf", text: "2" }, { rolle: "knopf", text: "3" }], { maxZeilen: 2 });
  assert.match(kurz, /\+1 weitere/);
});

test("Zustände: erkennt rohe Technik-Fehler und hilflose Leerzustände", () => {
  const f1 = zustaendePruefen({ url: "/kaputt", text: "TypeError: Cannot read properties of undefined", steuerelemente: [{ rolle: "knopf", text: "Neu" }] });
  assert.equal(f1.length, 1);
  assert.equal(f1[0].art, "roher-fehler");
  assert.equal(f1[0].schwere, "hoch");

  const f2 = zustaendePruefen({ url: "/leer", text: "0 Ergebnisse gefunden.", steuerelemente: [] });
  assert.equal(f2.length, 1);
  assert.equal(f2[0].art, "leerzustand-ohne-hilfe");

  const ok = zustaendePruefen({ url: "/ok", text: "Noch keine Aufgaben eingetragen. Lege jetzt deine erste Aufgabe an.", steuerelemente: [{ rolle: "knopf", text: "Neu" }] });
  assert.equal(ok.length, 0);
});

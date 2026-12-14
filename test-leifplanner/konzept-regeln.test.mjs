import test from "node:test";
import assert from "node:assert/strict";
import { strukturPruefen, zusammenfuehren, rundeEntscheiden, konzeptBericht, hostAuftrag, bewerterAuftrag, ueberarbeiterAuftrag, EBENEN_IDS } from "../leifui/src/konzept-regeln.mjs";
import { dateiPruefen } from "../leifui/src/konzept.mjs";

const DUENN = "# App\nEine moderne, schöne, intuitive App.";
const GUT = `# Plan
## Design
Stil: ruhig, minimal. Zielgröße 44 px, Kontrast 4,5:1, Ladezeit 2 s, Schrift 16 px. Farben, Schrift und Ecken als Tokens. Leerer Zustand, Ladezustand und Fehlermeldung je Ansicht.
## Zielgruppe
Nutzer von 25 bis 40, am Handy, einhändig mit dem Daumen, WCAG AA, Screenreader.
## Abläufe
1. Start öffnen
2. Aufgabe anlegen
3. Erledigen
4. Rückgängig oder abbrechen
Onboarding: erster Erfolg nach 30 s.
## Charakter
Charakter: ruhig, respektvoll. Haltung: kein Druck, keine Streaks, Ruhe statt Belohnung. Anders als Wettbewerber. Ton: „Das schaffst du in Ruhe.“ und „Das hat nicht geklappt, nochmal?“
## Konsequenz
Glossar der Begriffe. Nicht-Ziele: keine Werbung. Erfolgskriterium: Aufgabe in unter 10 s angelegt. Grenzen sind benannt.`;

test("Konzept: Struktur trennt dünnes von gutem Konzept auf allen vier Ebenen", () => {
  const d = strukturPruefen(DUENN), g = strukturPruefen(GUT);
  for (const id of EBENEN_IDS) assert.ok(g.ebenen[id].note > d.ebenen[id].note, id);
  assert.ok(d.ebenen.design.befunde.some((b) => /Vage Wörter/.test(b.problem)));
  assert.ok(g.ebenen.design.note >= 4 && g.ebenen.benutzer.note >= 4);
});

test("Konzept: Begriffsdrift wird erkannt", () => {
  const s = strukturPruefen("## Plan\nDer Nutzer legt eine Aufgabe an. Der Benutzer sieht die Task. Speichern oder sichern.");
  assert.ok(s.ebenen.konsequenz.befunde.some((b) => /verschiedenen Wörtern/.test(b.problem)));
});

test("Konzept: zusammenführen mit und ohne KI", () => {
  const s = strukturPruefen(GUT);
  const ohne = zusammenfuehren(s, null); assert.equal(ohne.ebenen.design.ki, null); assert.equal(ohne.ebenen.design.note, s.ebenen.design.note);
  const ki = { ebenen: EBENEN_IDS.map((id) => ({ id, note: 2, begruendung: "b", schwaechen: [{ zitat: "x", problem: "p", vorschlag: "v" }] })), widersprueche: [{ a: "A", b: "B", aufloesung: "C" }] };
  const mit = zusammenfuehren(s, ki); assert.ok(mit.ebenen.design.note < s.ebenen.design.note); assert.equal(mit.schwaechen.filter((x) => x.quelle === "KI").length, 4); assert.equal(mit.widersprueche.length, 1);
});

test("Konzept: Runde annehmen oder verwerfen, kein Ausgleich zwischen Ebenen", () => {
  const e = (a, b, c, d) => ({ gesamt: (a + b + c + d) / 4, ebenen: { design: { note: a }, benutzer: { note: b }, charakter: { note: c }, konsequenz: { note: d } } });
  assert.equal(rundeEntscheiden(e(3, 3, 3, 3), e(3.5, 3.2, 3, 3.1)).angenommen, true);
  const ausgleich = rundeEntscheiden(e(3, 3, 3, 3), e(5, 5, 3, 2)); // Gesamt steigt, Konsequenz fällt um 1
  assert.equal(ausgleich.angenommen, false); assert.match(ausgleich.grund, /konsequenz/);
  assert.equal(rundeEntscheiden(e(3, 3, 3, 3), e(3, 3, 3, 3)).angenommen, false);
  const fertig = rundeEntscheiden(e(3, 3, 3, 3), e(4.2, 4.1, 4, 4)); assert.equal(fertig.weiter, false); assert.equal(fertig.ziel, true);
});

test("Konzept: Aufträge, Bericht, Dateischutz", () => {
  assert.match(bewerterAuftrag("T").prompt, /charakter/); assert.match(bewerterAuftrag("T").system, /Prüfer/);
  assert.match(ueberarbeiterAuftrag("T", [{ ebene: "design", zitat: "z", problem: "p", vorschlag: "v" }], []).prompt, /\[design\]/);
  const erg = zusammenfuehren(strukturPruefen(DUENN), null);
  assert.match(konzeptBericht(erg, { name: "x" }), /Konzept-Prüfung/); assert.match(hostAuftrag(erg, { datei: "k.md" }), /leifui_konzept/);
  assert.throws(() => dateiPruefen("../draussen.md", "C:/projekt"), /im Projekt/); assert.throws(() => dateiPruefen("code.js", "C:/projekt"), /im Projekt/);
  assert.ok(dateiPruefen("doku/konzept.md", "C:/projekt").endsWith("konzept.md"));
});

test("Konzept: fehlendes KI-Urteil in der neuen Runde ist nicht vergleichbar", () => {
  const e = (ki) => ({ gesamt: 3, ebenen: Object.fromEntries(EBENEN_IDS.map((id) => [id, { note: 3, ki }])) });
  const r = rundeEntscheiden(e(3), { ...e(null), gesamt: 4.7 });
  assert.equal(r.angenommen, false); assert.equal(r.nichtVergleichbar, true);
  assert.equal(rundeEntscheiden(e(null), { ...e(null), gesamt: 3.5 }).angenommen, true);
});

import { inhaltsSchutz, urteileMitteln, sollwerte, fokusFilter, zahlenMitEinheit } from "../leifui/src/konzept-regeln.mjs";

test("Konzept: Inhaltsschutz erkennt verlorene Überschriften und Zahlen", () => {
  const alt = "# A\n## Ziele\nZielgröße 44 px, Ladezeit 2 s.\n## Charakter\nLeifUI LeifUI LeifUI.\n## Grenzen\nx";
  const gut = inhaltsSchutz(alt, "# A\n## Ziele\n44 px und 2 s.\n## Charakter\nLeifUI\n## Grenzen\nx\n## Neu\ny");
  assert.equal(gut.ok, true); assert.deepEqual(gut.ueberschriften, []);
  const schlecht = inhaltsSchutz(alt, "# A\n## Ziele\nsimpel.");
  assert.equal(schlecht.ok, false); assert.ok(schlecht.ueberschriften.includes("grenzen")); assert.ok(schlecht.zahlen.includes("44 px")); assert.ok(schlecht.begriffe.includes("LeifUI"));
});

test("Konzept: Inhaltsverlust verwirft Runde trotz höherer Note", () => {
  const e = (n) => ({ gesamt: n, ebenen: Object.fromEntries(EBENEN_IDS.map((id) => [id, { note: n, ki: n }])) });
  const r = rundeEntscheiden(e(3), e(4.5), { schutz: { ok: false, anteilUeberschriften: 0.5, anteilZahlen: 0.4, ueberschriften: ["x"], zahlen: ["44 px"] } });
  assert.equal(r.angenommen, false); assert.equal(r.inhaltsverlust, true); assert.match(r.grund, /Inhaltsschutz/);
});

test("Konzept: mehrere KI-Urteile mitteln, Streuung und Duplikate", () => {
  const u = (n, p) => ({ ebenen: EBENEN_IDS.map((id) => ({ id, note: n, begruendung: "b", schwaechen: [{ zitat: "z", problem: p, vorschlag: "v" }] })), widersprueche: [{ a: "A", b: "B", aufloesung: "C" }] });
  const m = urteileMitteln([u(2, "gleich"), u(4, "gleich"), null]);
  assert.equal(m.ebenen[0].note, 3); assert.equal(m.ebenen[0].streuung, 2); assert.equal(m.ebenen[0].schwaechen.length, 1); assert.equal(m.widersprueche.length, 1);
  assert.equal(urteileMitteln([null]), null); assert.equal(urteileMitteln([u(2, "x")]).ebenen[0].note, 2);
});

test("Konzept: Sollwerte mit Art und Fokus", () => {
  assert.equal(zahlenMitEinheit("44 px, 44 px und 4,5:1").get("44 px"), 2);
  const s = sollwerte("Die Zielgröße beträgt mindestens 44 px. Der Kontrast liegt bei 4,5:1. Die Ladezeit bleibt unter 2 s.");
  assert.deepEqual(s.map((x) => x.art), ["zielgroesse", "kontrast", "dauer"]);
  const erg = { gesamt: 1, ebenen: { design: { note: 2 }, benutzer: { note: 4 }, charakter: { note: 3 }, konsequenz: { note: 5 } } };
  assert.equal(fokusFilter(erg, ["design", "charakter"]).gesamt, 2.5); assert.equal(fokusFilter(erg, null), erg);
});

import { sollRegeln, sollVergleich } from "../leifui/src/konzept-regeln.mjs";

test("Soll: Regeln je Art, Rauschen gefiltert, vorhandene Regeln gehen vor", () => {
  const l = sollwerte("Die Zielgröße ist 44 px. Der Abstand zum Knopf ist 4 px. Schriftgröße 16 px. Kontrast 4,5:1. Die Ladezeit beim Start bleibt unter 2 s. Ein Tag hat 3 s Animation.");
  const r = sollRegeln(l);
  assert.deepEqual(Object.fromEntries(r.map((x) => [x.art, x.wert])), { zielgroesse: 44, schriftgroesse: 16, kontrast: 4.5, dauer: 2 });
  assert.equal(sollRegeln(l, [{ art: "zielgroesse", wert: 48, richtung: "min" }]).find((x) => x.art === "zielgroesse").wert, 48);
});

test("Soll: Vergleich min/max und fehlende Messung", () => {
  const r = [{ art: "zielgroesse", wert: 44, richtung: "min" }, { art: "dauer", wert: 2, richtung: "max" }, { art: "kontrast", wert: 4.5, richtung: "min" }];
  const b = sollVergleich(r, { kleinstesZiel: 30, ladezeit: 1.2, kleinsterKontrast: null });
  assert.deepEqual(b.map((x) => x.ok), [false, true, null]);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  GERAETE_MM, geraetMm, kontextFuer, daumenZone, abstandMm, kennzahlen, protokollPruefen, wirkungsgrad,
  sperrePruefen, baselineAus, aufgabeNormalisieren, wichtigkeit, befundeAus, berichtMd, daumenkarteSvg, ANNAHMEN,
} from "../src/bedienung-regeln.mjs";
import { MM_PRO_PX } from "../src/testpersonen-regeln.mjs";

test("Gerät: echte mm je CSS-px statt CSS-Referenzpixel", () => {
  const g = geraetMm("handy");
  assert.ok(Math.abs(g.mmProPx - 0.1656) < 0.001, `mm/px ${g.mmProPx}`);
  assert.ok(Math.abs(g.hoehePx * g.mmProPx - g.hoeheMm) < 1, "Höhe und Breite passen zum selben Maßstab");
  for (const id of Object.keys(GERAETE_MM)) {
    const x = geraetMm(id);
    assert.ok(x.mmProPx > 0.14 && x.mmProPx < 0.18, `${id}: ${x.mmProPx}`);
    assert.ok(Math.abs(x.hoehePx * x.mmProPx - x.hoeheMm) < 2, `${id}: Seitenverhältnis stimmt`);
  }
  assert.equal(MM_PRO_PX, geraetMm("handy").mmProPx, "Live-Tester nutzt dieselbe Umrechnung");
  assert.throws(() => geraetMm("toaster"), /Möglich: handy/);
  assert.deepEqual(kontextFuer("handy").viewport, { width: 390, height: 844 });
  assert.equal(kontextFuer("handy").hasTouch, true);
});

test("Daumenzonen: Mitte und unten bequem, oben umgreifen, Spiegelung für links", () => {
  assert.equal(daumenZone(195, 420).zone, "bequem");
  assert.equal(daumenZone(195, 800).zone, "bequem");
  assert.equal(daumenZone(20, 20).zone, "umgreifen");
  assert.equal(daumenZone(195, 30).zone, "umgreifen");
  assert.equal(daumenZone(385, 700).zone, "dehnen", "direkt über der Daumenwurzel muss der Daumen stark beugen");
  // Links gehalten: oben rechts weiter weg als oben links bei rechter Hand
  assert.ok(daumenZone(370, 20, "handy", { hand: "links" }).abstandMm > daumenZone(370, 20).abstandMm);
  // Großes Handy: derselbe Punkt oben liegt weiter weg
  assert.ok(daumenZone(215, 100, "handy-gross").abstandMm > daumenZone(195, 100).abstandMm);
  assert.ok(Math.abs(abstandMm({ x: 0, y: 0 }, { x: 390, y: 0 }) - 64.6) < 0.01);
  for (const a of Object.values(ANNAHMEN)) assert.ok(a.quelle, "jede Annahme hat eine Quelle");
});

const tap = (x, y, extra = {}) => ({ typ: "tap", x, y, ziel: { w: 48, h: 48, name: extra.name || "" }, wirkung: "aenderung", ...extra });

test("Kennzahlen: Taps, Weg, Zonen, Eingabe, Scrollen, Fehltaps, KLM", () => {
  const k = kennzahlen([
    tap(330, 780, { wirkung: "ansicht", name: "Neu" }),
    { typ: "eingabe", text: "Milch" },
    { typ: "taste", taste: "Enter", wirkung: "aenderung" },
    { typ: "scroll", dy: 844 },
    tap(40, 40, { wirkung: "keine", name: "Menü" }),
    { typ: "zurueck", wirkung: "ansicht" },
  ]);
  assert.equal(k.taps, 2);
  assert.equal(k.eingabeZeichen, 6);
  assert.equal(k.eingabeFelder, 1);
  assert.equal(k.tasten, 1);
  assert.equal(k.scrollBildschirme, 1);
  assert.equal(k.fehltaps, 1);
  assert.equal(k.zurueck, 1);
  assert.equal(k.umgreifen, 1);
  assert.ok(k.daumenwegMm > 100 && k.daumenwegMm < 200, `Weg ${k.daumenwegMm}`);
  assert.ok(k.daumenaufwand > k.daumenwegMm, "Umgreifen kostet mehr als der reine Weg");
  assert.ok(k.klmSekunden > 4 && k.klmSekunden < 12, `KLM ${k.klmSekunden}`);
  assert.equal(k.tapListe[1].name, "Menü");
  assert.throws(() => protokollPruefen([{ typ: "tap" }]), /Koordinaten/);
  assert.throws(() => protokollPruefen([{ typ: "wackeln" }]), /unbekannter Typ/);
  assert.equal(kennzahlen([]).taps, 0);
});

test("Gegenprobe (synthetisch): Aktion oben statt unten verschlechtert Weg, Zonen und Zeit", () => {
  const gut = kennzahlen([tap(320, 790, { wirkung: "ansicht" }), { typ: "eingabe", text: "Milch" }, tap(300, 500, { wirkung: "ansicht" })]);
  const schlecht = kennzahlen([tap(30, 40, { wirkung: "ansicht", ziel: { w: 28, h: 28 } }), { typ: "eingabe", text: "Milch" }, tap(360, 40, { wirkung: "ansicht", ziel: { w: 28, h: 28 } })]);
  assert.ok(schlecht.daumenwegMm > gut.daumenwegMm);
  assert.ok(schlecht.umgreifen > gut.umgreifen);
  assert.ok(schlecht.klmSekunden > gut.klmSekunden);
  assert.ok(schlecht.daumenaufwand > gut.daumenaufwand * 1.5);
});

test("Wirkungsgrad und Sperre", () => {
  const ideal = { taps: 2, daumenwegMm: 40, klmSekunden: 4 };
  assert.deepEqual(wirkungsgrad(ideal, { taps: 4, daumenwegMm: 80, klmSekunden: 8 }), { taps: 0.5, daumenweg: 0.5, zeit: 0.5 });
  assert.equal(wirkungsgrad({ taps: 0, daumenwegMm: 0, klmSekunden: 0 }, { taps: 0, daumenwegMm: 0, klmSekunden: 0 }).taps, 1);

  const basis = { anlegen: { taps: 3, daumenwegMm: 60, umgreifen: 0, fehltaps: 0, zurueck: 0, scrollBildschirme: 0, eingabeZeichen: 5, klmSekunden: 6 } };
  assert.equal(sperrePruefen(basis, { anlegen: { ...basis.anlegen, daumenwegMm: 63 } }).ok, true, "Rauschen unter der Toleranz");
  const s = sperrePruefen(basis, { anlegen: { ...basis.anlegen, taps: 4, umgreifen: 1 }, neu: { taps: 1 } });
  assert.equal(s.ok, false);
  assert.deepEqual(s.schlechter.map((x) => x.kennzahl).sort(), ["taps", "umgreifen"]);
  assert.deepEqual(s.neu, ["neu"]);
  const b = sperrePruefen(basis, { anlegen: { ...basis.anlegen, taps: 2, daumenwegMm: 30 } });
  assert.ok(b.ok && b.besser.length === 2);
  const bl = baselineAus([{ aufgabe: { id: "x" }, ist: { ...basis.anlegen, tapListe: [], zonen: {} } }]);
  assert.deepEqual(Object.keys(bl.x).sort(), Object.keys(basis.anlegen).sort());
});

test("Aufgaben: Format, Wichtigkeit, Befunde mit Stelle", () => {
  const a = aufgabeNormalisieren({ id: "aufgabe-anlegen", ziel: "Eine Aufgabe für heute anlegen", erfolg: "Aufgabe steht in der Liste", haeufigkeit: "taeglich", kritisch: true });
  assert.equal(wichtigkeit(a), 6);
  assert.throws(() => aufgabeNormalisieren({ id: "x", ziel: "y" }), /erfolg/);
  assert.throws(() => aufgabeNormalisieren({ id: "X Y", ziel: "y", erfolg: "z" }), /id nur/);
  assert.throws(() => aufgabeNormalisieren({ id: "x", ziel: "y", erfolg: "z", haeufigkeit: "stündlich" }), /unbekannt/);
  const ist = kennzahlen([tap(30, 40, { name: "Plus" }), tap(195, 420, { wirkung: "keine", name: "Titel" }), { typ: "tap", x: 40, y: 420, ziel: { w: 26, h: 26, name: "Haken" }, wirkung: "aenderung" }, { typ: "zurueck" }]);
  assert.equal(ist.tapListe[2].kanteMm, 4.3);
  const b = befundeAus(ist, { ideal: { taps: 1, daumenwegMm: 10, klmSekunden: 2 } });
  const arten = b.map((x) => x.art);
  for (const art of ["umgreifen", "fehltap", "rueckschritt", "umweg", "ziel-klein"]) assert.ok(arten.includes(art), art);
  assert.equal(b.filter((x) => x.art === "ziel-klein").length, 1, "48-px-Ziele sind groß genug");
  assert.match(b.find((x) => x.art === "ziel-klein").vorschlag, /43 CSS-px/);
  assert.ok(b.every((x) => x.stelle && x.vorschlag && ["●", "◐", "○"].includes(x.ebene)));
});

test("Bericht und Daumenkarte", () => {
  const a = aufgabeNormalisieren({ id: "abhaken", ziel: "Aufgabe abhaken", erfolg: "erledigt", haeufigkeit: "taeglich" });
  const ist = kennzahlen([tap(60, 300, { name: "Milch" })]);
  const md = berichtMd([{ aufgabe: a, ist, ideal: { taps: 1, daumenwegMm: 30, klmSekunden: 2 } }], { sperre: { ok: true, schlechter: [], besser: [], neu: ["abhaken"] } });
  assert.match(md, /\| abhaken \| 1 \|/);
  assert.match(md, /Keine Gesamtnote/);
  assert.match(md, /ohne Baseline: abhaken/);
  assert.match(md, /Annahmen/);
  const svg = daumenkarteSvg(ist, { titel: "Abhaken <1>" });
  assert.match(svg, /^<svg/);
  assert.match(svg, /Abhaken &lt;1&gt;/);
  assert.ok((svg.match(/<circle/g) || []).length === 2, "Ruhepunkt und ein Tap");
});

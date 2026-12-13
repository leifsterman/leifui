import test from "node:test";
import assert from "node:assert/strict";
import {
  GERAETE_MM, geraetMm, kontextFuer, daumenZone, abstandMm, kennzahlen, protokollPruefen, wirkungsgrad,
  sperrePruefen, baselineAus, aufgabeNormalisieren, wichtigkeit, befundeAus, berichtMd, daumenkarteSvg, ANNAHMEN,
  fehlerquote, ruhepunktPx, tapPunkt,
} from "../src/bedienung-regeln.mjs";
import { MM_PRO_PX, zeigezeit, FFITTS_BI2013 } from "../src/testpersonen-regeln.mjs";
import { readFile } from "node:fs/promises";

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

test("Daumenzonen: bequem nach le2018, Reichweite nach bergstrom2014, Spiegelung für links", () => {
  assert.equal(daumenZone(195, 420).zone, "bequem", "Bildmitte");
  assert.equal(daumenZone(260, 400).zone, "bequem", "Schwerpunkt des bequemen Bereichs");
  assert.equal(daumenZone(20, 20).zone, "umgreifen", "Ecke oben auf der Gegenseite");
  assert.equal(daumenZone(195, 30).zone, "umgreifen", "oberer Rand");
  assert.equal(daumenZone(385, 820).zone, "dehnen", "Ecke unten am Halterand: erreichbar, aber nicht bequem (Daumenballen)");
  assert.equal(daumenZone(60, 800).zone, "umgreifen", "Ecke unten auf der Gegenseite");
  assert.ok(daumenZone(20, 20).ueberReichweiteMm > daumenZone(195, 100).ueberReichweiteMm, "weiter weg heißt weiter jenseits der Reichweite");
  // Links gehalten: gespiegelt
  assert.equal(daumenZone(20, 820, "handy", { hand: "links" }).zone, "dehnen");
  assert.equal(daumenZone(330, 800, "handy", { hand: "links" }).zone, "umgreifen");
  // Großes Handy: derselbe Abstand vom oberen Rand liegt weiter jenseits der Reichweite
  assert.ok(daumenZone(215, 100, "handy-gross").ueberReichweiteMm > daumenZone(195, 100).ueberReichweiteMm);
  assert.ok(Math.abs(abstandMm({ x: 0, y: 0 }, { x: 390, y: 0 }) - 64.6) < 0.01);
  const r = ruhepunktPx();
  assert.equal(daumenZone(r.x, r.y).zone, "bequem", "Ruhepunkt liegt im bequemen Bereich");
  // Gehäuse: Rand aus Datenblatt
  assert.ok(Math.abs(geraetMm("handy").randXMm - 3.45) < 0.01);
});

test("Modellwerte: jede Zahl hat eine Quelle aus der Quellenliste oder ist als Annahme begründet", async () => {
  const { quellen } = JSON.parse(await readFile(new URL("../daten/personas.json", import.meta.url), "utf8"));
  for (const [name, a] of Object.entries(ANNAHMEN)) {
    if (a.quelle === "annahme") assert.ok(a.begruendung, `${name}: Annahme ohne Begründung`);
    else assert.ok(quellen[a.quelle], `${name}: Quelle ${a.quelle} fehlt in personas.json`);
  }
  // Fläche der bequemen Kontur: größer als der Mittelwert einer Person (36,4 cm²), weil sie ein Viertel der Personen abdeckt
  const p = ANNAHMEN.bequemKontur.wert;
  const flaeche = Math.abs(p.reduce((s, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return s + x * y2 - x2 * y; }, 0) / 2) / 100;
  assert.ok(flaeche > 36.4 && flaeche < 90, `Fläche ${flaeche} cm²`);
});

test("Tap-Punkt: großer Knopf wird am bequemsten Teil getroffen, kleiner in der Mitte", () => {
  const breit = tapPunkt({ x: 0, y: 780, width: 390, height: 48 });
  assert.ok(breit.x > 200, `x ${breit.x}`);
  assert.equal(breit.y, 804, "flacher Knopf: vertikal die Mitte");
  assert.notEqual(daumenZone(breit.x, breit.y).zone, "umgreifen");
  assert.deepEqual(tapPunkt({ x: 10, y: 10, width: 40, height: 40 }), { x: 30, y: 30 }, "kleines Ziel: Mitte");
  const links = tapPunkt({ x: 0, y: 780, width: 390, height: 48 }, "handy", "links");
  assert.ok(links.x < 190, "linke Hand: linker Teil");
});

test("Fehlerquote nach Zielgröße (parhi2006)", () => {
  assert.equal(fehlerquote(3.8), 0.299);
  assert.equal(fehlerquote(11.5), 0.016);
  assert.equal(fehlerquote(2), 0.299, "unter dem kleinsten Messpunkt der Randwert");
  assert.equal(fehlerquote(20), 0.016, "über dem größten Messpunkt der Randwert");
  assert.ok(fehlerquote(7) > fehlerquote(9.2) && fehlerquote(9.2) > fehlerquote(10));
  assert.equal(fehlerquote(0), null);
});

test("Zeigezeit am Handy mit FFitts-Werten aus bi2013", () => {
  // Gleich große Ziele: doppelte Entfernung kostet höchstens b je bit mehr
  const nah = zeigezeit(100, 56, { eingabe: "daumen" }), fern = zeigezeit(200, 56, { eingabe: "daumen" });
  assert.ok(fern > nah && fern - nah <= FFITTS_BI2013.b + 1e-9);
  assert.ok(zeigezeit(0, 56, { eingabe: "daumen" }) - FFITTS_BI2013.a < 1e-9, "ohne Weg bleibt der Achsenabschnitt");
});

const tap = (x, y, extra = {}) => ({ typ: "tap", x, y, ziel: { w: 56, h: 56, name: extra.name || "" }, wirkung: "aenderung", ...extra });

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

  const basis = { anlegen: { taps: 3, daumenwegMm: 60, umgreifen: 0, fehltaps: 0, zurueck: 0, scrollBildschirme: 0, eingabeZeichen: 5, klmSekunden: 6, sackgassen: 0 } };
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
  assert.equal(b.filter((x) => x.art === "ziel-klein").length, 1, "56-px-Ziele (9,3 mm) sind groß genug");
  const klein = b.find((x) => x.art === "ziel-klein");
  assert.match(klein.vorschlag, /56 CSS-px/);
  assert.match(klein.text, /Fehlerquote etwa 25,7 %/);
  assert.ok(ist.erwarteteFehltaps > 0.25 && ist.erwarteteFehltaps < 0.5, `erwartet ${ist.erwarteteFehltaps}`);
  assert.ok(b.every((x) => x.stelle && x.vorschlag && ["●", "◐", "○"].includes(x.ebene)));
});

test("Warten, Springen, Sackgasse: Kennzahlen und Befunde", () => {
  const k = kennzahlen([
    tap(260, 400, { wirkung: "ansicht", name: "Öffnen", wartezeitMs: 1800, verschiebung: 0.15, sackgasse: true }),
    tap(260, 450, { wirkung: "aenderung", name: "Haken", wartezeitMs: 200, verschiebung: 0 }),
  ]);
  assert.equal(k.wartezeitS, 2);
  assert.equal(k.wartezeitMaxS, 1.8);
  assert.equal(k.layoutVerschiebung, 0.15);
  assert.equal(k.sackgassen, 1);
  assert.equal(k.tapListe[0].sackgasse, true);
  const arten = befundeAus(k).map((b) => b.art);
  assert.deepEqual(["warten", "sackgasse", "springt"].filter((a) => arten.includes(a)), ["warten", "sackgasse", "springt"]);
  assert.equal(befundeAus(k).filter((b) => b.art === "warten").length, 1, "nur der Tap über 1 s");
  // Ohne Messwerte (alte Protokolle) bleiben die Kennzahlen bei 0 und es gibt keine Befunde dazu
  const alt = kennzahlen([tap(260, 400)]);
  assert.equal(alt.wartezeitS, 0);
  assert.ok(!befundeAus(alt).some((b) => ["warten", "sackgasse", "springt"].includes(b.art)));
  // Sperre: neue Sackgasse oder deutliches Springen ist schlechter
  const s = sperrePruefen({ x: { sackgassen: 0, layoutVerschiebung: 0 } }, { x: { sackgassen: 1, layoutVerschiebung: 0.2 } });
  assert.deepEqual(s.schlechter.map((x) => x.kennzahl), ["sackgassen"], "Layout-Verschiebung schwankt mit dem Timing und sperrt nicht");
});

test("Bericht und Daumenkarte", () => {
  const a = aufgabeNormalisieren({ id: "abhaken", ziel: "Aufgabe abhaken", erfolg: "erledigt", haeufigkeit: "taeglich" });
  const ist = kennzahlen([tap(60, 300, { name: "Milch" })]);
  const md = berichtMd([{ aufgabe: a, ist, ideal: { taps: 1, daumenwegMm: 30, klmSekunden: 2 } }], { sperre: { ok: true, schlechter: [], besser: [], neu: ["abhaken"] } });
  assert.match(md, /\| abhaken \| 1 \|/);
  assert.match(md, /Warten ● \| Springt ● \| Sackgassen ○/);
  assert.match(md, /Keine Gesamtnote/);
  assert.match(md, /ohne Baseline: abhaken/);
  assert.match(md, /Modellwerte/);
  assert.match(md, /bequemKontur: Kontur mit \d+ Punkten \(le2018\)/);
  const svg = daumenkarteSvg(ist, { titel: "Abhaken <1>" });
  assert.match(svg, /^<svg/);
  assert.match(svg, /Abhaken &lt;1&gt;/);
  assert.ok((svg.match(/<circle/g) || []).length === 2, "Ruhepunkt und ein Tap");
});

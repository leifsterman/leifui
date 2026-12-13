// LeifUI Bedienbarkeit – reine Logik (kein Netz, keine Dateien): Gerätemaße in mm, Daumenzonen,
// Kennzahlen aus einem Tap-Protokoll, Wirkungsgrad gegen den Idealweg, Sperre gegen Verschlechterung,
// Bericht und Daumenkarte (SVG). Konzept: BEDIENBARKEIT-KONZEPT.md.
//
// Ebenen wie überall in LeifUI: ● gemessen (Taps, Wege, Zeichen), ◐ Modell (Daumenzonen, KLM-Zeit),
// ○ Hinweis. Alle Modellwerte stehen mit Quelle in ANNAHMEN und werden mit echten Menschen kalibriert.
import { zeigezeit } from "./testpersonen-regeln.mjs";

const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Math.round(x * 100) / 100;

/**
 * Handys mit Viewport (CSS-px) und sichtbarer Bildfläche (mm). Werte aus Datenblättern
 * (Auflösung ÷ ppi), bis sie am eigenen Gerät nachgemessen sind.
 */
export const GERAETE_MM = {
  handy: { name: "Referenzhandy 6,1 Zoll (z. B. iPhone 14/15)", breitePx: 390, hoehePx: 844, breiteMm: 64.6, hoeheMm: 139.8, quelle: "datenblatt" },
  "handy-klein": { name: "Kleines Handy 5,4 Zoll (z. B. iPhone 13 mini)", breitePx: 375, hoehePx: 812, breiteMm: 57.6, hoeheMm: 124.7, quelle: "datenblatt" },
  "handy-gross": { name: "Großes Handy 6,7 Zoll (z. B. iPhone 15 Pro Max)", breitePx: 430, hoehePx: 932, breiteMm: 71.2, hoeheMm: 154.4, quelle: "datenblatt" },
  "pixel-8": { name: "Android 6,2 Zoll (Pixel 8)", breitePx: 412, hoehePx: 915, breiteMm: 64.1, hoeheMm: 142.4, quelle: "datenblatt" },
};

/** Modellannahmen mit Quelle. Werden nur über Kalibrierung mit echten Menschen geändert. */
export const ANNAHMEN = {
  // Daumen: Drehpunkt (Daumensattelgelenk) beim einhändigen Halten rechts außerhalb der Bildkante, etwas über dem unteren Rand.
  drehpunktAussenMm: { wert: 10, quelle: "annahme", begruendung: "Daumenwurzel liegt seitlich neben dem Gerät (hoober2013, Haltebilder)." },
  drehpunktUntenMm: { wert: 25, quelle: "annahme", begruendung: "Handy liegt auf dem kleinen Finger, Daumenwurzel etwa 2–3 cm über der Unterkante." },
  bequemVonMm: { wert: 20, quelle: "annahme", begruendung: "Näher am Gelenk muss der Daumen stark beugen (äußerste Ecke unten an der Halteseite)." },
  bequemBisMm: { wert: 75, quelle: "annahme", begruendung: "Bequemer Bogen des Daumens; ergibt die bekannte Zone in der Mitte und unten (hoober2013)." },
  reichweiteMm: { wert: 105, quelle: "annahme", begruendung: "Darüber reicht der Daumen nicht, die Hand muss umgreifen oder die zweite Hand hilft." },
  zielMinMm: { wert: 7, quelle: "hoober2013", begruendung: "Untergrenze für Daumenziele (etwa 44 CSS-px am Handy, wie WCAG 2.5.5)." },
  zonenGewicht: { wert: { bequem: 1, dehnen: 1.5, umgreifen: 3 }, quelle: "annahme", begruendung: "Aufwand je mm Daumenweg nach Ziel-Zone; nur für die Rangfolge, nicht als Zeit." },
  // KLM (Card, Moran, Newell 1983), für Touch angepasst.
  denkenS: { wert: 1.35, quelle: "card1983", begruendung: "Operator M: sich orientieren und entscheiden." },
  tasteS: { wert: 0.35, quelle: "annahme", begruendung: "Bildschirmtastatur langsamer als K = 0,28 s am PC (card1983); zu kalibrieren." },
  scrollS: { wert: 1, quelle: "annahme", begruendung: "Wischen und neu orientieren je Bildschirmhöhe (wie scrollzeit im Suchmodell)." },
  zurueckS: { wert: 0.5, quelle: "annahme", begruendung: "Zurück-Geste oder Systemtaste." },
};
const A = (name) => ANNAHMEN[name].wert;

/** Gerät mit mm-je-px; akzeptiert Namen aus GERAETE_MM oder ein eigenes Objekt mit breitePx/breiteMm. */
export function geraetMm(geraet = "handy") {
  const g = typeof geraet === "string" ? GERAETE_MM[geraet] : geraet;
  if (!g) throw new Error(`Unbekanntes Gerät „${geraet}“. Möglich: ${Object.keys(GERAETE_MM).join(", ")}`);
  if (!(g.breitePx > 0 && g.breiteMm > 0 && g.hoehePx > 0)) throw new Error("Gerät braucht breitePx, hoehePx und breiteMm.");
  const mmProPx = g.breiteMm / g.breitePx;
  return { ...g, id: typeof geraet === "string" ? geraet : g.id || "eigenes", mmProPx, hoeheMm: g.hoeheMm ?? g.hoehePx * mmProPx };
}

/** Playwright-Kontext für ein Handy aus GERAETE_MM (Touch, Handy-Ansicht). */
export function kontextFuer(geraet = "handy") {
  const g = geraetMm(geraet);
  return { viewport: { width: g.breitePx, height: g.hoehePx }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };
}

/** Drehpunkt des Daumens in mm (Ursprung oben links der Bildfläche). */
export function drehpunkt(g, hand = "rechts") {
  const x = hand === "links" ? -A("drehpunktAussenMm") : g.breiteMm + A("drehpunktAussenMm");
  return { x, y: g.hoeheMm - A("drehpunktUntenMm") };
}

/** Ruhestellung des Daumens vor dem ersten Tap (mitten im bequemen Bogen). */
export function ruhepunktPx(geraet = "handy", hand = "rechts") {
  const g = geraetMm(geraet);
  const xAnteil = hand === "links" ? 0.4 : 0.6;
  return { x: g.breitePx * xAnteil, y: g.hoehePx * 0.72 };
}

/** Zone eines Punkts (CSS-px im Bildausschnitt): bequem, dehnen oder umgreifen. */
export function daumenZone(xPx, yPx, geraet = "handy", { hand = "rechts" } = {}) {
  const g = geraetMm(geraet);
  const p = drehpunkt(g, hand);
  const d = Math.hypot(xPx * g.mmProPx - p.x, yPx * g.mmProPx - p.y);
  const zone = d > A("reichweiteMm") ? "umgreifen" : d >= A("bequemVonMm") && d <= A("bequemBisMm") ? "bequem" : "dehnen";
  return { zone, abstandMm: r1(d) };
}

/** Abstand zweier Punkte (CSS-px) in mm auf dem Gerät. */
export const abstandMm = (a, b, geraet = "handy") => Math.hypot(a.x - b.x, a.y - b.y) * geraetMm(geraet).mmProPx;

// ── Protokoll ───────────────────────────────────────────────────────────
// Eine Aktion: { typ: "tap"|"eingabe"|"taste"|"scroll"|"zurueck", x, y, ziel: { name, rolle, w, h },
//                wirkung: "keine"|"aenderung"|"ansicht", zeichen, dy, zeit }
export const TYPEN = ["tap", "eingabe", "taste", "scroll", "zurueck"];

/** Prüft ein Protokoll und gibt verständliche Fehler (statt falscher Zahlen). */
export function protokollPruefen(protokoll) {
  if (!Array.isArray(protokoll)) throw new Error("Protokoll muss eine Liste von Aktionen sein.");
  protokoll.forEach((a, i) => {
    if (!TYPEN.includes(a?.typ)) throw new Error(`Aktion ${i + 1}: unbekannter Typ „${a?.typ}“.`);
    if (a.typ === "tap" && !(Number.isFinite(a.x) && Number.isFinite(a.y))) throw new Error(`Aktion ${i + 1}: Tap ohne Koordinaten.`);
  });
  return protokoll;
}

/**
 * Kennzahlen eines Laufs.
 * @param {object[]} protokoll  Aktionen (siehe oben)
 * @param {object} o
 * @param {string|object} [o.geraet]  Gerät aus GERAETE_MM
 * @param {"rechts"|"links"} [o.hand]
 * @param {number} [o.sigmaMm]  Fingerungenauigkeit für FFitts (bi2013)
 */
export function kennzahlen(protokoll, { geraet = "handy", hand = "rechts", sigmaMm = 1.5 } = {}) {
  protokollPruefen(protokoll);
  const g = geraetMm(geraet);
  let vorher = ruhepunktPx(g, hand);
  let wegMm = 0, aufwand = 0, scrollPx = 0, zeichen = 0, felder = 0, tasten = 0, fehltaps = 0, zurueck = 0, ansichten = 0;
  const zonen = { bequem: 0, dehnen: 0, umgreifen: 0 };
  const taps = [];
  let klm = A("denkenS"); // Orientierung am Anfang
  let neuOrientieren = false;
  for (const a of protokoll) {
    if (neuOrientieren && a.typ !== "taste") klm += A("denkenS");
    neuOrientieren = false;
    if (a.typ === "tap") {
      const d = abstandMm(vorher, a, g);
      const { zone, abstandMm: zum } = daumenZone(a.x, a.y, g, { hand });
      zonen[zone]++;
      wegMm += d;
      aufwand += d * A("zonenGewicht")[zone];
      const kantePx = Math.max(1, Math.min(a.ziel?.w || 44, a.ziel?.h || 44));
      klm += zeigezeit(d / g.mmProPx, kantePx, { eingabe: "daumen", sigmaMm });
      const kanteMm = a.ziel?.w && a.ziel?.h ? r1(Math.min(a.ziel.w, a.ziel.h) * g.mmProPx) : null;
      taps.push({ nr: taps.length + 1, x: Math.round(a.x), y: Math.round(a.y), zone, zumGelenkMm: zum, wegMm: r1(d), kanteMm, name: a.ziel?.name || "", wirkung: a.wirkung || null });
      if (a.wirkung === "keine") fehltaps++;
      vorher = { x: a.x, y: a.y };
    } else if (a.typ === "eingabe") {
      const n = String(a.text ?? "").length || Number(a.zeichen) || 0;
      zeichen += n; felder++;
      klm += n * A("tasteS");
    } else if (a.typ === "taste") {
      tasten++; zeichen += 1;
      klm += A("tasteS");
    } else if (a.typ === "scroll") {
      scrollPx += Math.abs(Number(a.dy) || 0);
      klm += (Math.abs(Number(a.dy) || 0) / g.hoehePx) * A("scrollS");
    } else if (a.typ === "zurueck") {
      zurueck++;
      klm += A("zurueckS");
    }
    if (a.wirkung === "ansicht") ansichten++;
    if (a.wirkung === "ansicht" || a.wirkung === "keine" || a.typ === "zurueck") neuOrientieren = true;
  }
  return {
    geraet: g.id, hand, mmProPx: g.mmProPx,
    taps: taps.length,
    daumenwegMm: r1(wegMm),
    daumenaufwand: r1(aufwand),
    zonen,
    umgreifen: zonen.umgreifen,
    scrollBildschirme: r2(scrollPx / g.hoehePx),
    eingabeZeichen: zeichen,
    eingabeFelder: felder,
    tasten,
    fehltaps,
    zurueck,
    ansichten,
    klmSekunden: r1(klm),
    tapListe: taps,
  };
}

/** Kennzahlen, die die Sperre vergleicht, mit absoluter Toleranz (Rauschen der Messung). */
export const SPERR_KENNZAHLEN = {
  taps: 0, daumenwegMm: 5, umgreifen: 0, fehltaps: 0, zurueck: 0, scrollBildschirme: 0.2, eingabeZeichen: 0, klmSekunden: 0.3,
};

/** Wirkungsgrad: ideal ÷ tatsächlich (1 = so gut wie der Idealweg; über 1 heißt: Idealweg veraltet). */
export function wirkungsgrad(ideal, ist) {
  const q = (i, t) => (t > 0 ? r2(i / t) : i > 0 ? null : 1);
  return { taps: q(ideal.taps, ist.taps), daumenweg: q(ideal.daumenwegMm, ist.daumenwegMm), zeit: q(ideal.klmSekunden, ist.klmSekunden) };
}

/**
 * Sperre: Welche Kennzahlen sind gegenüber der Baseline schlechter geworden?
 * baseline/aktuell: { [aufgabeId]: kennzahlen }. Neue Aufgaben ohne Baseline werden nur gemeldet.
 */
export function sperrePruefen(baseline = {}, aktuell = {}, { relativ = 0.05 } = {}) {
  const schlechter = [], besser = [], neu = [];
  for (const [id, k] of Object.entries(aktuell)) {
    const b = baseline[id];
    if (!b) { neu.push(id); continue; }
    for (const [name, abs] of Object.entries(SPERR_KENNZAHLEN)) {
      if (!Number.isFinite(b[name]) || !Number.isFinite(k[name])) continue;
      const grenze = b[name] * (1 + relativ) + abs;
      if (k[name] > grenze) schlechter.push({ aufgabe: id, kennzahl: name, vorher: b[name], nachher: k[name] });
      else if (k[name] < b[name] - abs && k[name] < b[name] * (1 - relativ)) besser.push({ aufgabe: id, kennzahl: name, vorher: b[name], nachher: k[name] });
    }
  }
  return { ok: schlechter.length === 0, schlechter, besser, neu };
}

/** Baseline aus Ergebnissen: nur die gesperrten Kennzahlen, damit die Datei klein und lesbar bleibt. */
export function baselineAus(ergebnisse) {
  return Object.fromEntries(ergebnisse.map((e) => [e.aufgabe.id, Object.fromEntries(Object.keys(SPERR_KENNZAHLEN).map((k) => [k, e.ist[k]]))]));
}

// ── Aufgaben ────────────────────────────────────────────────────────────
export const HAEUFIGKEIT = { taeglich: 3, woechentlich: 2, selten: 1 };

/** Aufgabe aus dem Katalog prüfen: Nutzerziel ohne Weg, Erfolgskriterium, Wichtigkeit. */
export function aufgabeNormalisieren(a) {
  const fehlt = ["id", "ziel", "erfolg"].filter((k) => !String(a?.[k] ?? "").trim());
  if (fehlt.length) throw new Error(`Aufgabe ${a?.id || "?"}: es fehlt ${fehlt.join(", ")}.`);
  if (!/^[a-z0-9-]+$/.test(a.id)) throw new Error(`Aufgabe „${a.id}“: id nur aus a–z, 0–9 und Bindestrich.`);
  const haeufigkeit = a.haeufigkeit || "woechentlich";
  if (!HAEUFIGKEIT[haeufigkeit]) throw new Error(`Aufgabe ${a.id}: Häufigkeit „${haeufigkeit}“ unbekannt (${Object.keys(HAEUFIGKEIT).join(", ")}).`);
  return { id: a.id, ziel: String(a.ziel).trim(), erfolg: String(a.erfolg).trim(), haeufigkeit, kritisch: Boolean(a.kritisch), bereich: a.bereich || null };
}

/** Wichtigkeit einer Aufgabe (für die Rangfolge der Befunde): Häufigkeit × (kritisch ? 2 : 1). */
export const wichtigkeit = (a) => HAEUFIGKEIT[a.haeufigkeit || "woechentlich"] * (a.kritisch ? 2 : 1);

/**
 * Befunde aus den Kennzahlen eines Laufs (● gemessen oder ◐ Modell), je mit konkreter Stelle.
 */
export function befundeAus(ist, { ideal = null } = {}) {
  const b = [];
  for (const t of ist.tapListe || []) {
    if (t.zone === "umgreifen") b.push({ art: "umgreifen", ebene: "◐", stelle: t.name || `Tap ${t.nr}`, text: `Tap ${t.nr}${t.name ? ` („${t.name}“)` : ""} liegt außerhalb der Daumenreichweite (${t.zumGelenkMm} mm vom Daumengelenk): einhändig muss man umgreifen.`, vorschlag: "Aktion nach unten in den Daumenbogen legen oder per Geste erreichbar machen." });
    if (t.kanteMm != null && t.kanteMm < A("zielMinMm")) b.push({ art: "ziel-klein", ebene: "●", stelle: t.name || `Tap ${t.nr}`, text: `Tap ${t.nr}${t.name ? ` („${t.name}“)` : ""} trifft ein Ziel mit ${String(t.kanteMm).replace(".", ",")} mm Kantenlänge (Untergrenze ${A("zielMinMm")} mm).`, vorschlag: `Trefffläche auf mindestens ${Math.ceil(A("zielMinMm") / (ist.mmProPx || geraetMm("handy").mmProPx))} CSS-px vergrößern (Abstand oder unsichtbare Fläche reichen).` });
    if (t.wirkung === "keine") b.push({ art: "fehltap", ebene: "●", stelle: t.name || `Tap ${t.nr}`, text: `Tap ${t.nr}${t.name ? ` auf „${t.name}“` : ""} hatte keine sichtbare Wirkung.`, vorschlag: "Sofortige Rückmeldung zeigen oder das Element nicht wie ein Bedienelement aussehen lassen." });
  }
  if (ist.scrollBildschirme >= 1) b.push({ art: "scrollen", ebene: "●", stelle: "Ansicht", text: `Für die Aufgabe muss man ${String(ist.scrollBildschirme).replace(".", ",")} Bildschirmhöhen wischen.`, vorschlag: "Das Ziel weiter nach oben holen oder eine Abkürzung anbieten." });
  if (ist.zurueck > 0) b.push({ art: "rueckschritt", ebene: "●", stelle: "Ablauf", text: `${ist.zurueck}× zurück nötig.`, vorschlag: "Den Weg so bauen, dass man nicht zurückmuss (Abschluss führt zum Ausgangspunkt)." });
  if (ideal) {
    const w = wirkungsgrad(ideal, ist);
    if (w.taps != null && w.taps < 0.75) b.push({ art: "umweg", ebene: "●", stelle: "Ablauf", text: `${ist.taps} Taps statt ${ideal.taps} auf dem Idealweg.`, vorschlag: "Die Schritte prüfen, die über den Idealweg hinausgehen." });
    if (w.taps != null && w.taps > 1) b.push({ art: "idealweg-veraltet", ebene: "●", stelle: "Katalog", text: `Lauf braucht weniger Taps (${ist.taps}) als der Idealweg (${ideal.taps}).`, vorschlag: "Idealweg im Aufgabenkatalog aktualisieren." });
  }
  return b;
}

// ── Bericht ─────────────────────────────────────────────────────────────
const zahl = (x) => (x == null ? "–" : String(x).replace(".", ","));

/** Markdown-Bericht: eine Zeile je Aufgabe, danach Befunde und Annahmen. ergebnisse: [{ aufgabe, ist, ideal?, sperre? }] */
export function berichtMd(ergebnisse, { titel = "Bedienbarkeit", geraet = "handy", sperre = null } = {}) {
  const g = geraetMm(geraet);
  const z = [`# ${titel}`, "", `Gerät: ${g.name} (${g.breitePx} × ${g.hoehePx} px, ${zahl(g.breiteMm)} × ${zahl(r1(g.hoeheMm))} mm), einhändig.`,
    "Ebenen: ● gemessen · ◐ Modell (Daumenzonen, KLM-Zeit) · ○ Hinweis. Keine Gesamtnote.", "",
    "| Aufgabe | Taps | Daumenweg | Umgreifen | Scrollen | Zeichen | Fehltaps | Zurück | Zeit (KLM) ◐ | Wirkungsgrad Taps |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|"];
  for (const e of ergebnisse) {
    const k = e.ist; const w = e.ideal ? wirkungsgrad(e.ideal, k) : null;
    z.push(`| ${e.aufgabe.id} | ${k.taps} | ${zahl(k.daumenwegMm)} mm | ${k.umgreifen} | ${zahl(k.scrollBildschirme)} | ${k.eingabeZeichen} | ${k.fehltaps} | ${k.zurueck} | ${zahl(k.klmSekunden)} s | ${w?.taps == null ? "–" : zahl(w.taps)} |`);
  }
  const befunde = ergebnisse.flatMap((e) => befundeAus(e.ist, { ideal: e.ideal }).map((b) => ({ ...b, aufgabe: e.aufgabe.id, gewicht: wichtigkeit(e.aufgabe) })))
    .sort((a, b) => b.gewicht - a.gewicht);
  z.push("", "## Befunde", "");
  if (!befunde.length) z.push("Keine.");
  for (const b of befunde) z.push(`- ${b.ebene} **${b.aufgabe}** · ${b.art} · ${b.stelle}: ${b.text} → ${b.vorschlag}`);
  if (sperre) {
    z.push("", "## Sperre", "", sperre.ok ? "Keine Kennzahl schlechter als die Baseline." : "Schlechter als die Baseline:");
    for (const s of sperre.schlechter) z.push(`- ${s.aufgabe}: ${s.kennzahl} ${zahl(s.vorher)} → ${zahl(s.nachher)}`);
    for (const s of sperre.besser) z.push(`- besser: ${s.aufgabe}: ${s.kennzahl} ${zahl(s.vorher)} → ${zahl(s.nachher)}`);
    if (sperre.neu.length) z.push(`- ohne Baseline: ${sperre.neu.join(", ")}`);
  }
  z.push("", "## Annahmen (◐, zu kalibrieren)", "");
  for (const [k, v] of Object.entries(ANNAHMEN)) z.push(`- ${k}: ${typeof v.wert === "object" ? JSON.stringify(v.wert) : zahl(v.wert)} (${v.quelle}) – ${v.begruendung}`);
  return z.join("\n");
}

/** Daumenkarte als SVG: Zonen des Geräts, Tap-Punkte nummeriert, Weg als Linie. Maßstab 3 px je mm. */
export function daumenkarteSvg(ist, { geraet = "handy", hand = "rechts", titel = "" } = {}) {
  const g = geraetMm(geraet);
  const s = 3, b = Math.round(g.breiteMm * s), h = Math.round(g.hoeheMm * s), zelle = 3; // mm
  const farbe = { bequem: "#cfe8cf", dehnen: "#f4e3b5", umgreifen: "#f2c4c0" };
  const teile = [];
  for (let ymm = 0; ymm < g.hoeheMm; ymm += zelle) {
    for (let xmm = 0; xmm < g.breiteMm; xmm += zelle) {
      const { zone } = daumenZone((xmm + zelle / 2) / g.mmProPx, (ymm + zelle / 2) / g.mmProPx, g, { hand });
      teile.push(`<rect x="${xmm * s}" y="${ymm * s}" width="${zelle * s}" height="${zelle * s}" fill="${farbe[zone]}"/>`);
    }
  }
  const pkt = (t) => ({ x: r1(t.x * g.mmProPx * s), y: r1(t.y * g.mmProPx * s) });
  const ruhe = pkt(ruhepunktPx(g, hand));
  const taps = (ist.tapListe || []).map((t) => ({ ...t, ...pkt(t) }));
  const linie = [ruhe, ...taps].map((p) => `${p.x},${p.y}`).join(" ");
  const esc = (t) => String(t).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
  return [`<svg xmlns="http://www.w3.org/2000/svg" width="${b}" height="${h + 38}" viewBox="0 0 ${b} ${h + 38}" font-family="sans-serif" font-size="11">`,
    `<title>${esc(titel || "Daumenkarte")}</title>`, `<g>${teile.join("")}</g>`,
    `<rect x="0.5" y="0.5" width="${b - 1}" height="${h - 1}" fill="none" stroke="#555"/>`,
    `<polyline points="${linie}" fill="none" stroke="#333" stroke-width="1.5" stroke-dasharray="4 3"/>`,
    `<circle cx="${ruhe.x}" cy="${ruhe.y}" r="4" fill="#fff" stroke="#333"/>`,
    ...taps.map((t) => `<g><circle cx="${t.x}" cy="${t.y}" r="9" fill="${t.wirkung === "keine" ? "#b3261e" : "#1d3557"}"/><text x="${t.x}" y="${t.y + 4}" fill="#fff" text-anchor="middle">${t.nr}</text><title>${esc(`${t.nr}: ${t.name} (${t.zone}, ${t.wegMm} mm)`)}</title></g>`),
    ...(titel ? [`<text x="4" y="${h + 15}" fill="#333">${esc(titel)}</text>`] : []),
    `<text x="4" y="${h + (titel ? 31 : 15)}" fill="#333">${esc(`${ist.taps} Taps · ${zahl(ist.daumenwegMm)} mm · ${ist.umgreifen}× umgreifen`)}</text>`,
    "</svg>"].join("");
}

// LeifUI Baustein B – Synthetische Verschlechterung & Sensibilitätstest (TRAINING-KONZEPT.md):
// Reine Logik: 8 bekannte Design-/Bedienfehler (als DOM/CSS-Eingriff für Playwright UND als
// Messungs-Eingriff für schnelle Offline-Prüfungen) + Sensibilitäts-Auswertung (Recall ≥ 80 %).

/** Die 8 definierten synthetischen Eingriffe aus TRAINING-KONZEPT.md (Baustein B). */
export const EINGRIFFE = [
  {
    id: "kontrast-senken",
    titel: "Kontrast absenken (hellgrauer Text auf hellem Grund)",
    erwarteteBefunde: ["kontrast", "apca-kontrast"],
    css: "p, li, span, label, h1, h2, h3 { color: #b5b5b5 !important; }",
    messungEingriff: (m) => ({
      ...m,
      kontraste: [...(m.kontraste || []), { text: "Haupttext", verhaeltnis: 2.0, gross: false, textFarbe: "#b5b5b5", grundFarbe: "#ffffff", schriftPx: 15, gewicht: 400 }],
    }),
  },
  {
    id: "schrift-winzig",
    titel: "Fließtext zu klein (9 px)",
    erwarteteBefunde: ["schrift"],
    css: "body, p, li, span { font-size: 9px !important; }",
    messungEingriff: (m) => ({
      ...m,
      schriften: [{ px: 9, zeichen: 400 }, ...(m.schriften || [])],
    }),
  },
  {
    id: "ziel-winzig",
    titel: "Bedienelemente zu klein (16×16 px)",
    erwarteteBefunde: ["zielgroesse"],
    css: "button, a, [role=button] { min-width: 0 !important; min-height: 0 !important; width: 16px !important; height: 16px !important; padding: 0 !important; overflow: hidden !important; }",
    messungEingriff: (m) => ({
      ...m,
      ziele: [...(m.ziele || []), { selektor: "button.klein", text: "OK", name: "OK", x: 40, y: 300, w: 16, h: 16, sichtbar: true }],
    }),
  },
  {
    id: "kante-versetzt",
    titel: "Linke Kanten 2–3 px versetzt statt bündig",
    erwarteteBefunde: ["ausrichtung"],
    css: "h2:nth-of-type(odd), p:nth-of-type(odd), li:nth-of-type(odd), label:nth-of-type(odd), button:nth-of-type(odd), input:nth-of-type(odd) { transform: translateX(3px) !important; }",
    messungEingriff: (m) => ({
      ...m,
      gestaltung: {
        ...(m.gestaltung || { knoepfe: [], schatten: [], kanten: [], farben: [], schriften: [], abstaende: [], eng: 0, dekoAnimationen: 0 }),
        kanten: [16, 18, 16, 19, 16, 18, 16, 19],
      },
    }),
  },
  {
    id: "ecken-mischen",
    titel: "Uneinheitliche Knopfstile (Ecken, Höhen, Farben gemischt)",
    erwarteteBefunde: ["knoepfe-uneinheitlich"],
    css: "button:nth-of-type(5n+1){border-radius:0!important;height:34px!important}button:nth-of-type(5n+2){border-radius:6px!important;height:42px!important}button:nth-of-type(5n+3){border-radius:16px!important;height:50px!important}button:nth-of-type(5n+4){border-radius:999px!important;height:38px!important}button:nth-of-type(5n+5){border-radius:2px!important;height:46px!important;border:3px dashed #111!important}",
    messungEingriff: (m) => ({
      ...m,
      gestaltung: {
        ...(m.gestaltung || { knoepfe: [], schatten: [], kanten: [], farben: [], schriften: [], abstaende: [], eng: 0, dekoAnimationen: 0 }),
        knoepfe: [
          { stil: "0|34|14|#111|#fff", text: "A" },
          { stil: "6|42|15|#222|#eee", text: "B" },
          { stil: "16|50|16|#00f|#fff", text: "C" },
          { stil: "99|38|13|#090|#fff", text: "D" },
          { stil: "2|46|18|#900|#ff0", text: "E" },
        ],
      },
    }),
  },
  {
    id: "hauptknopf-angleichen",
    titel: "Keine hervorgehobene Hauptaktion (alle Knöpfe gleich unauffällig)",
    erwarteteBefunde: ["keine-hauptaktion"],
    css: "button, [role=button], a.btn, input[type=submit] { background: transparent !important; color: inherit !important; box-shadow: none !important; border: 1px solid #ccc !important; }",
    messungEingriff: (m) => ({
      ...m,
      hervorhebung: { laut: [], bewegt: 0 },
      ziele: (m.ziele?.length || 0) > 3 ? m.ziele : [
        { selektor: "a.1", text: "Eins", name: "Eins", x: 20, y: 200, w: 80, h: 44, sichtbar: true },
        { selektor: "a.2", text: "Zwei", name: "Zwei", x: 110, y: 200, w: 80, h: 44, sichtbar: true },
        { selektor: "a.3", text: "Drei", name: "Drei", x: 200, y: 200, w: 80, h: 44, sichtbar: true },
        { selektor: "a.4", text: "Vier", name: "Vier", x: 290, y: 200, w: 80, h: 44, sichtbar: true },
      ],
    }),
  },
  {
    id: "schatten-umdrehen",
    titel: "Schatten fallen in entgegengesetzte Richtungen",
    erwarteteBefunde: ["schatten-richtung"],
    css: "button:nth-of-type(odd), .card:nth-of-type(odd) { box-shadow: 6px 6px 0 #111 !important; } button:nth-of-type(even), .card:nth-of-type(even) { box-shadow: -6px -6px 0 #111 !important; }",
    messungEingriff: (m) => ({
      ...m,
      gestaltung: {
        ...(m.gestaltung || { knoepfe: [], schatten: [], kanten: [], farben: [], schriften: [], abstaende: [], eng: 0, dekoAnimationen: 0 }),
        schatten: [{ x: 6, y: 6, unschaerfe: 0 }, { x: -6, y: -6, unschaerfe: 0 }],
      },
    }),
  },
  {
    id: "zu-eng",
    titel: "Bedienelemente zu dicht zusammengeschoben (< 8 px Lücke)",
    erwarteteBefunde: ["zu-eng"],
    css: "* { gap: 2px !important; row-gap: 2px !important; column-gap: 2px !important; } button, a, input, select { min-height: 0 !important; min-width: 0 !important; height: 20px !important; padding: 2px 6px !important; margin: 1px !important; }",
    messungEingriff: (m) => ({
      ...m,
      gestaltung: {
        ...(m.gestaltung || { knoepfe: [], schatten: [], kanten: [], farben: [], schriften: [], abstaende: [], eng: 0, dekoAnimationen: 0 }),
        eng: 5,
      },
    }),
  },
];

/**
 * Bewertet die Sensibilität (Recall) über durchgeführte Eingriffs-Läufe:
 * @param {{ id:string, titel?:string, erwartet:string[], gefunden:string[], vorher?:string[] }[]} laeufe
 * Ein Eingriff gilt als erkannt, wenn mindestens einer seiner erwarteten Befunde im mutierten Lauf vorkommt.
 */
export function sensibilitaetAuswerten(laeufe, { schwelle = 0.8 } = {}) {
  const jeArt = new Map();
  let erkanntGesamt = 0;
  for (const l of laeufe) {
    const gefundenSet = new Set(l.gefunden || []);
    const vorherSet = new Set(l.vorher || []);
    const trefferArten = (l.erwartet || []).filter((a) => gefundenSet.has(a));
    const neuErkannt = trefferArten.some((a) => !vorherSet.has(a));
    const erkannt = trefferArten.length > 0;
    if (erkannt) erkanntGesamt++;
    const e = jeArt.get(l.id) || { id: l.id, titel: l.titel || l.id, gesamt: 0, erkannt: 0, neuErkannt: 0, erwartet: l.erwartet || [] };
    e.gesamt++;
    if (erkannt) e.erkannt++;
    if (neuErkannt) e.neuErkannt++;
    jeArt.set(l.id, e);
  }
  const arten = [...jeArt.values()].map((a) => ({
    ...a,
    recall: a.gesamt ? a.erkannt / a.gesamt : 0,
    bestanden: a.gesamt ? a.erkannt / a.gesamt >= schwelle : false,
  }));
  const recall = laeufe.length ? erkanntGesamt / laeufe.length : 0;
  return {
    laeufe: laeufe.length,
    erkannt: erkanntGesamt,
    recall,
    schwelle,
    bestanden: laeufe.length > 0 && recall >= schwelle,
    arten,
    verpasst: arten.filter((a) => !a.bestanden).map((a) => a.id),
  };
}

/** Markdown-Bericht für den Sensibilitätstest. */
export function syntheseBericht(auswertung, { quelle = "Selbsttest" } = {}) {
  const pr = (x) => `${Math.round(x * 100)} %`;
  const z = [
    "# LeifUI Sensibilitätstest (Synthetische Verschlechterung)",
    "",
    `Quelle: ${quelle}`,
    `Gesamt-Recall: **${auswertung.erkannt}/${auswertung.laeufe} = ${pr(auswertung.recall)}** (Schwelle ≥ ${pr(auswertung.schwelle)} → ${auswertung.bestanden ? "bestanden" : "unter Schwelle"})`,
    "",
    "| Eingriff | Erwartete Befunde | Erkannt | Recall | Stand |",
    "|---|---|---:|---:|---|",
  ];
  for (const a of auswertung.arten) {
    z.push(`| ${a.id} | ${a.erwartet.join(", ")} | ${a.erkannt}/${a.gesamt} | ${pr(a.recall)} | ${a.bestanden ? "🟢" : "🔴"} |`);
  }
  if (auswertung.verpasst.length) z.push("", `Unter Schwelle: ${auswertung.verpasst.join(", ")}.`);
  return z.join("\n");
}

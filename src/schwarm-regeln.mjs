// LeifUI Schwarm – reine Logik für parallele Testpersonen-Matrizen (kein Browser, keine Dateien).
// Plant Stufen (Smoke/Standard/Tief) mit Budgetvorschau, prüft Belege gegen gesehene Elemente,
// fasst Befunde über unabhängige Tester zusammen („n von N“) und schreibt den Bericht.

export const SCHWARM_STUFEN = {
  smoke: { name: "smoke", zielTester: 6, alter: [18, 30, 65], vorwissen: ["neu"], wiederholungen: 1, maxAufgaben: 2, bestaetigungNoetig: false },
  standard: { name: "standard", zielTester: 24, alter: [12, 18, 30, 45, 65, 80], vorwissen: ["neu", "geuebt"], wiederholungen: 1, maxAufgaben: 2, bestaetigungNoetig: true },
  tief: { name: "tief", zielTester: 60, alter: [12, 18, 30, 45, 60, 75, 90], vorwissen: ["neu", "geuebt"], wiederholungen: 2, maxAufgaben: 5, bestaetigungNoetig: true },
};

// Größenordnung aus LIESMICH.md („rund 0,05 USD je Schritt mit sonnet“).
export const KOSTEN_PRO_SCHRITT_USD = 0.05;

const SCHWERE_GEWICHT = { hoch: 3, mittel: 2, niedrig: 1 };
const SCHWERE_RANG = { hoch: 3, mittel: 2, niedrig: 1 };
const r2 = (x) => Math.round(x * 100) / 100;
const r4 = (x) => Math.round(x * 10000) / 10000;
const zahl = (x) => (Number.isFinite(x) ? String(r2(x)).replace(".", ",") : "–");

/** Schrittlimit aus Geduld der Persona und Vorwissen, begrenzt auf [6, 18]. */
export function schrittLimitFuerPersona(persona, { vorwissen = "neu", basis = 12 } = {}) {
  const geduld = Number(persona?.werte?.geduldSekunden?.wert);
  let limit = basis;
  if (Number.isFinite(geduld)) {
    if (geduld <= 8) limit = Math.round(basis * 0.75);
    else if (geduld >= 15) limit = Math.round(basis * 1.15);
  }
  if (vorwissen === "geuebt") limit -= 1;
  return Math.min(18, Math.max(6, limit));
}

/**
 * Plant die Testmatrix (Apps × Aufgaben × Personas × Vorwissen × Wiederholungen)
 * samt reproduzierbaren Seeds und Budgetvorschau.
 */
export function schwarmPlan({ stufe = "smoke", apps = [], aufgaben = [], personas = [], vorwissen = null, wiederholungen = null, maxSchritte = null, seed = 1 } = {}) {
  const cfg = SCHWARM_STUFEN[stufe];
  if (!cfg) throw new Error(`Unbekannte Schwarm-Stufe „${stufe}“. Möglich: ${Object.keys(SCHWARM_STUFEN).join(", ")}`);
  if (!apps.length) throw new Error("Mindestens eine App nötig.");
  if (!personas.length) throw new Error("Mindestens eine Persona nötig.");

  const vwListe = Array.isArray(vorwissen) ? vorwissen : vorwissen ? [vorwissen] : cfg.vorwissen;
  const wdh = Math.max(1, Number(wiederholungen ?? cfg.wiederholungen));
  const zellen = [];

  for (const app of apps) {
    const appAufgaben = aufgaben.filter((a) => Boolean(app.aufgaben?.[a]));
    for (const aufgabe of appAufgaben) {
      for (const persona of personas) {
        for (const vw of vwListe) {
          for (let w = 1; w <= wdh; w++) {
            const idx = zellen.length;
            const limit = Number.isFinite(maxSchritte) ? maxSchritte : schrittLimitFuerPersona(persona, { vorwissen: vw });
            zellen.push({
              zelleId: `${app.id}-${aufgabe}-${persona.id}-${vw}-w${w}`,
              appId: app.id,
              aufgabe,
              persona,
              vorwissen: vw,
              wiederholung: w,
              maxSchritte: limit,
              seed: seed * 10000 + idx * 17 + 1,
            });
          }
        }
      }
    }
  }
  if (!zellen.length) throw new Error("Keine passende Kombination aus App und Aufgabe im Schwarm-Plan.");

  const schritteMaxGesamt = zellen.reduce((s, z) => s + z.maxSchritte, 0);
  return {
    stufe,
    zellen,
    budget: {
      testerAnzahl: zellen.length,
      schritteMaxGesamt,
      schaetzungMinUsd: r2(schritteMaxGesamt * 0.25 * KOSTEN_PRO_SCHRITT_USD),
      schaetzungTypUsd: r2(schritteMaxGesamt * 0.45 * KOSTEN_PRO_SCHRITT_USD),
      schaetzungMaxUsd: r2(schritteMaxGesamt * KOSTEN_PRO_SCHRITT_USD),
      bestaetigungNoetig: cfg.bestaetigungNoetig,
    },
  };
}

/** Prüft, ob ein genannter Begriff (≥ 3 Zeichen) in den tatsächlich gesehenen Elementen vorkommt. */
export function belegPruefen(text, geseheneElemente = []) {
  const norm = String(text || "").trim().toLowerCase();
  if (norm.length < 3) return { belegt: false, treffer: null };
  for (const el of geseheneElemente) {
    const k = String(el || "").trim();
    if (k.length < 2) continue;
    const kl = k.toLowerCase();
    if (kl.includes(norm) || (kl.length >= 3 && norm.includes(kl))) return { belegt: true, treffer: k };
  }
  return { belegt: false, treffer: null };
}

function gedankenZitate(verlauf = []) {
  const aus = [];
  for (const v of verlauf) {
    for (const m of String(v.gedanke || "").matchAll(/[„"]([^„"]{3,60})[“"]/g)) aus.push(m[1].trim());
  }
  return aus;
}

/**
 * Extrahiert normalisierte Befunde aus einem einzelnen Tester-Lauf und trennt nicht belegte
 * Element-Nennungen aus den Gedanken der Testperson.
 */
export function laufBefundeExtrahieren(lauf) {
  const v = lauf.verlauf || [];
  const aw = lauf.auswertung || {};
  const k = lauf.kennzahlen || {};
  const gesehen = lauf.geseheneElemente || [];
  const befunde = [];
  const nichtBelegt = [];

  if (!lauf.erreicht) {
    const letzter = [...v].reverse().find((x) => x.name);
    befunde.push({
      art: "abbruch",
      stelle: letzter?.name || "Startbildschirm",
      schwere: "hoch",
      vorschlag: "Einstieg und Hauptaktion im ersten Bildschirm klar beschriften und sichtbar platzieren.",
      belegt: true,
      gedanke: [...v].reverse().find((x) => x.gedanke)?.gedanke || lauf.abbruch || "",
    });
  }

  const fehltapSchritte = v.filter((x) => x.fehltap);
  for (const s of fehltapSchritte) {
    befunde.push({
      art: "fehltap",
      stelle: s.name || "Element",
      schwere: fehltapSchritte.length >= 2 ? "hoch" : "mittel",
      vorschlag: "Trefffläche auf mindestens 9,2 mm (ca. 56 CSS-px am Handy) vergrößern und ≥ 8 px Abstand zu Nachbarn halten.",
      belegt: true,
      gedanke: s.gedanke || "",
    });
  }

  for (const s of v.filter((x) => x.wirkung === "keine" && !x.fehltap)) {
    befunde.push({
      art: "ohne-wirkung",
      stelle: s.name || s.aktion || "Element",
      schwere: "mittel",
      vorschlag: "Sichtbare Rückmeldung innerhalb von 100 ms ergänzen oder Trefffläche/Zustand prüfen.",
      belegt: true,
      gedanke: s.gedanke || "",
    });
  }

  if ((k.umgreifen || 0) >= 1) {
    const griffTap = (k.tapListe || []).find((t) => t.zone === "umgreifen");
    befunde.push({
      art: "umgreifen",
      stelle: griffTap?.name || "oberer Bereich",
      schwere: k.umgreifen >= 2 ? "mittel" : "niedrig",
      vorschlag: "Häufige Aktion in die bequeme Daumenzone (untere zwei Drittel) legen.",
      belegt: true,
      gedanke: "",
    });
  }

  if ((k.sackgassen || 0) >= 1) {
    befunde.push({
      art: "sackgasse",
      stelle: "Unteransicht ohne Ausweg",
      schwere: "hoch",
      vorschlag: "Sichtbaren Zurück- oder Schließen-Knopf ergänzen und Browserverlauf fortschreiben.",
      belegt: true,
      gedanke: "",
    });
  }

  if (lauf.erreicht && aw.wirkungsgrad != null && aw.wirkungsgrad < 0.6) {
    const ersterUmweg = v.find((x) => x.name && x.wirkung === "ansicht");
    befunde.push({
      art: "umweg",
      stelle: ersterUmweg?.name || "Ablauf",
      schwere: "mittel",
      vorschlag: "Weg kürzen (Wirkungsgrad Ziel ≥ 0,8) und Hauptaktion deutlicher hervorheben.",
      belegt: true,
      gedanke: ersterUmweg?.gedanke || "",
    });
  }

  if (gesehen.length) {
    for (const zitat of gedankenZitate(v)) {
      if (!belegPruefen(zitat, gesehen).belegt) {
        nichtBelegt.push({
          zitat,
          appId: lauf.app?.id || null,
          aufgabe: lauf.aufgabe || null,
          persona: lauf.persona?.name || lauf.persona?.id || "Testperson",
        });
      }
    }
  }

  // Je Lauf und (art, stelle) höchstens einmal zählen, damit ein Tester einen Befund nicht künstlich mehrfach bestätigt.
  const eindeutig = new Map();
  for (const b of befunde) {
    const key = `${b.art}|${b.stelle.toLowerCase()}`;
    const alt = eindeutig.get(key);
    if (!alt || SCHWERE_RANG[b.schwere] > SCHWERE_RANG[alt.schwere]) eindeutig.set(key, b);
  }
  return { befunde: [...eindeutig.values()], nichtBelegt };
}

function stats(werte) {
  const s = werte.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return { median: null, min: null, max: null };
  const m = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  return { median: r2(m), min: r2(s[0]), max: r2(s[s.length - 1]) };
}

function aufgabenWichtigkeit(meta = {}) {
  const krit = meta.kritisch ? 1.5 : 1;
  const h = meta.haeufigkeit === "taeglich" ? 1.5 : meta.haeufigkeit === "woechentlich" ? 1.2 : 1;
  return krit * h;
}

/**
 * Aggregiert alle Tester-Läufe je App & Aufgabe sowie alle Befunde nach „n von N“.
 * Bestätigt heißt ≥ 2 unabhängige Tester (bei nur 1 Tester insgesamt: Einzelhinweis).
 */
export function schwarmAuswerten(laeufe, { aufgabenMeta = {}, dauerSekunden = 0 } = {}) {
  const gruppenMap = new Map();
  for (const l of laeufe) {
    const key = `${l.app.id}|${l.aufgabe}`;
    if (!gruppenMap.has(key)) gruppenMap.set(key, { app: l.app, aufgabe: l.aufgabe, laeufe: [] });
    gruppenMap.get(key).laeufe.push(l);
  }

  const gruppen = [];
  const befundSammlung = new Map();
  const nichtBelegt = [];

  for (const g of gruppenMap.values()) {
    const N = g.laeufe.length;
    const aw = g.laeufe.map((l) => l.auswertung || {});
    const ok = g.laeufe.filter((l) => l.auswertung?.erreicht);
    const ersterVersuch = g.laeufe.filter((l) => l.auswertung?.erreicht && (l.auswertung.fehltaps || 0) === 0 && (l.auswertung.ohneWirkung || 0) === 0 && (l.kennzahlen?.zurueck || 0) === 0);
    const entdeckt = g.laeufe.filter((l) => {
      const s1 = (l.verlauf || [])[0];
      if (!s1 || s1.fehltap || ["fertig", "aufgeben"].includes(s1.aktion)) return false;
      return s1.wirkung === "ansicht" || s1.wirkung === "aenderung" || (l.auswertung?.erreicht && (l.verlauf || []).length === 1);
    });

    gruppen.push({
      app: g.app,
      aufgabe: g.aufgabe,
      tester: N,
      erreicht: ok.length,
      erfolgsquote: r2(ok.length / N),
      ersterVersuchErfolg: r2(ersterVersuch.length / N),
      entdeckbarkeit: r2(entdeckt.length / N),
      kennzahlen: {
        schritte: stats(aw.map((x) => x.schritte)),
        taps: stats(aw.map((x) => x.taps)),
        daumenwegMm: stats(aw.map((x) => x.daumenwegMm)),
        umgreifen: stats(aw.map((x) => x.umgreifen)),
        fehltaps: stats(aw.map((x) => x.fehltaps)),
        ohneWirkung: stats(aw.map((x) => x.ohneWirkung)),
        wirkungsgrad: stats(ok.map((l) => l.auswertung?.wirkungsgrad)),
        klmSekunden: stats(ok.map((l) => l.auswertung?.klmSekunden)),
      },
    });

    const wicht = aufgabenWichtigkeit(aufgabenMeta[g.aufgabe]);
    for (const l of g.laeufe) {
      const { befunde, nichtBelegt: nb } = laufBefundeExtrahieren(l);
      nichtBelegt.push(...nb);
      for (const b of befunde) {
        const bk = `${g.app.id}|${g.aufgabe}|${b.art}|${b.stelle.toLowerCase()}`;
        if (!befundSammlung.has(bk)) {
          befundSammlung.set(bk, {
            app: g.app,
            aufgabe: g.aufgabe,
            art: b.art,
            stelle: b.stelle,
            schwere: b.schwere,
            vorschlag: b.vorschlag,
            anzahlTester: 0,
            gesamtTester: N,
            wichtigkeit: wicht,
            personas: [],
          });
        }
        const eintrag = befundSammlung.get(bk);
        eintrag.anzahlTester += 1;
        if (SCHWERE_RANG[b.schwere] > SCHWERE_RANG[eintrag.schwere]) eintrag.schwere = b.schwere;
        const pName = l.persona?.name || l.persona?.id || "Testperson";
        if (!eintrag.personas.includes(pName)) eintrag.personas.push(pName);
      }
    }
  }

  const alleBefunde = [...befundSammlung.values()].map((b) => {
    const anteil = r2(b.anzahlTester / b.gesamtTester);
    const bestaetigt = b.gesamtTester >= 2 ? b.anzahlTester >= 2 : false;
    const prioritaet = r2(anteil * SCHWERE_GEWICHT[b.schwere] * b.wichtigkeit);
    return {
      ...b,
      anteil,
      bestaetigt,
      evidenz: bestaetigt ? "◐ Schwarm" : "○ Hinweis",
      prioritaet,
    };
  }).sort((a, b) => Number(b.bestaetigt) - Number(a.bestaetigt) || b.prioritaet - a.prioritaet || b.anzahlTester - a.anzahlTester);

  const kostenUsd = r4(laeufe.reduce((s, l) => s + (l.kostenUsd || 0), 0));
  const schritteGesamt = laeufe.reduce((s, l) => s + (l.auswertung?.schritte || 0), 0);

  return {
    gruppen,
    befunde: alleBefunde,
    befundeBestaetigt: alleBefunde.filter((b) => b.bestaetigt),
    befundeEinzeln: alleBefunde.filter((b) => !b.bestaetigt),
    nichtBelegt,
    kosten: {
      kostenUsd,
      tester: laeufe.length,
      schritteGesamt,
      kostenJeTesterUsd: laeufe.length ? r4(kostenUsd / laeufe.length) : 0,
      kostenJeSchrittUsd: schritteGesamt ? r4(kostenUsd / schritteGesamt) : 0,
      dauerSekunden: r2(dauerSekunden),
    },
  };
}

const bereich = (s) => (s?.median == null ? "–" : s.min === s.max ? zahl(s.median) : `${zahl(s.median)} (${zahl(s.min)}–${zahl(s.max)})`);

/** Schreibt den Schwarm-Bericht als Markdown mit Kennzahlen-Tabelle, „n von N“-Befunden und Kosten. */
export function schwarmMd(auswertung, { titel = "Schwarm-Prüfung: Bedienbarkeit", bedingungen = [] } = {}) {
  const k = auswertung.kosten || {};
  const z = [
    `# ${titel}`,
    "",
    "Parallele KI-Testpersonen (nur Bild + Elementliste, ohne Code/Idealweg) mit Fingerstreuung.",
    "Evidenz: ◐ Schwarm (≥ 2 unabhängige Tester) · ○ Hinweis (Einzelbeobachtung). Vorfilter, kein Ersatz für echte Menschen (`leifui abgleich`).",
    "",
    "## Bedingungen und Aufwand",
    "",
    ...bedingungen.map((b) => `- ${b}`),
    `- Tester-Läufe: ${k.tester ?? 0} · Schritte gesamt: ${k.schritteGesamt ?? 0} · Dauer: ${zahl(k.dauerSekunden)} s`,
    `- Gemessene KI-Kosten: ${zahl(k.kostenUsd)} USD (${zahl(k.kostenJeTesterUsd)} USD/Tester, ${zahl(k.kostenJeSchrittUsd)} USD/Schritt)`,
    "",
    "## Ergebnisse je Aufgabe",
    "",
    "| App | Aufgabe | Erreicht | 1. Versuch | Entdeckbar | Schritte | Taps | Daumenweg mm | Umgreifen | Fehltaps | Wirkungsgrad | KLM s ◐ |",
    "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
  ];

  for (const g of auswertung.gruppen || []) {
    const kz = g.kennzahlen;
    const name = g.app.eigene ? `**${g.app.name}** (eigene)` : g.app.name;
    z.push(`| ${name} | ${g.aufgabe} | ${g.erreicht}/${g.tester} | ${Math.round(g.ersterVersuchErfolg * 100)} % | ${Math.round(g.entdeckbarkeit * 100)} % | ${bereich(kz.schritte)} | ${bereich(kz.taps)} | ${bereich(kz.daumenwegMm)} | ${bereich(kz.umgreifen)} | ${bereich(kz.fehltaps)} | ${bereich(kz.wirkungsgrad)} | ${bereich(kz.klmSekunden)} |`);
  }

  z.push("", "## Bestätigte Befunde (≥ 2 Tester, ◐ Schwarm)", "");
  if (!auswertung.befundeBestaetigt?.length) {
    z.push("Keine mehrfach bestätigten Befunde.");
  } else {
    z.push("| Priorität | Befund | Aufgabe | Stelle | Schwere | Konkrete Änderung |");
    z.push("|---:|---|---|---|---|---|");
    for (const b of auswertung.befundeBestaetigt) {
      z.push(`| ${zahl(b.prioritaet)} | ${b.art} (${b.anzahlTester} von ${b.gesamtTester}) | ${b.aufgabe} | ${b.stelle} | ${b.schwere} | ${b.vorschlag} |`);
    }
  }

  z.push("", "## Einzelhinweise (○, 1 Tester)", "");
  if (!auswertung.befundeEinzeln?.length) {
    z.push("Keine Einzelhinweise.");
  } else {
    for (const b of auswertung.befundeEinzeln) {
      z.push(`- ○ **${b.aufgabe}** · ${b.art} (${b.anzahlTester} von ${b.gesamtTester}, ${b.personas.join(", ")}) · ${b.stelle}: ${b.vorschlag}`);
    }
  }

  if (auswertung.nichtBelegt?.length) {
    z.push("", "## Nicht belegte Aussagen (nicht im Bild/DOM)", "");
    for (const nb of auswertung.nichtBelegt) {
      z.push(`- ${nb.persona} (${nb.aufgabe || "?"}): „${nb.zitat}“ kam in den gesehenen Elementen nicht vor.`);
    }
  }

  return `${z.join("\n")}\n`;
}

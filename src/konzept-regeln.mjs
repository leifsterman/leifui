// LeifUI Konzept-Kreislauf – reine Logik (kein Netz, keine Dateien).
// Ein Programmkonzept (Text) wird auf vier Ebenen geprüft und in Runden verbessert: Design, Benutzer, Charakter, Konsequenz.
// Zwei Quellen je Ebene: Struktur-Regeln (deterministisch, wiederholbar) und KI-Urteil mit Rubrik (Zitat + Vorschlag).

export const EBENEN = {
  design: { name: "Design", frage: "Ist die visuelle Richtung konkret genug, um sie zu bauen und zu prüfen?",
    kriterien: ["Gestaltungsprinzip oder Stil benannt (nicht nur „modern“)", "Hierarchie: Was ist auf jedem Bildschirm das Wichtigste?", "Messbare Vorgaben (Größen, Kontrast, Abstände, Tempo)", "Farben, Schrift, Formen als wiederverwendbare Bausteine beschrieben", "Zustände bedacht: leer, Laden, Fehler, Erfolg"] },
  benutzer: { name: "Benutzer", frage: "Weiß das Konzept, wer es nutzt, was diese Menschen erreichen wollen und wie leicht das geht?",
    kriterien: ["Zielgruppe konkret (Alter, Situation, Gerät, Vorwissen)", "Kernaufgaben als Abläufe mit Schritten", "Erster Start und erster Erfolg beschrieben", "Barrierefreiheit und Einhandbedienung bedacht", "Fehlerfälle und Rückwege für Menschen beschrieben"] },
  charakter: { name: "Charakter", frage: "Hat das Produkt eine erkennbare Persönlichkeit, die sich in Sprache, Bewegung und Entscheidungen zeigt?",
    kriterien: ["Charakter in 3–5 Eigenschaften mit Gegenbeispiel („so nicht“)", "Tonalität der Texte mit Beispielsätzen", "Eigenheit, die Wettbewerber nicht haben", "Haltung zum Menschen (Respekt, Druck, Belohnung)", "Wirkt der Anspruch im ganzen Konzept, nicht nur im Titel"] },
  konsequenz: { name: "Konsequenz", frage: "Widerspricht sich das Konzept nicht, und gilt jede Regel überall?",
    kriterien: ["Gleiche Dinge heißen überall gleich", "Keine Widersprüche zwischen Zielen und Funktionen", "Jede Funktion hat einen Ablauf und ein Ziel, das sie begründet", "Grenzen und Nicht-Ziele benannt, damit nichts dazukommt, was dem Ziel widerspricht", "Regeln gelten überall oder Ausnahmen sind begründet"] },
};
export const EBENEN_IDS = Object.keys(EBENEN);

/** Antwortschema für das KI-Urteil. */
export const KONZEPT_SCHEMA = {
  type: "object",
  properties: {
    ebenen: { type: "array", items: { type: "object", properties: {
      id: { type: "string", enum: EBENEN_IDS }, note: { type: "number", minimum: 1, maximum: 5 }, begruendung: { type: "string" },
      schwaechen: { type: "array", items: { type: "object", properties: { zitat: { type: "string" }, problem: { type: "string" }, vorschlag: { type: "string" } }, required: ["zitat", "problem", "vorschlag"] } },
    }, required: ["id", "note", "begruendung", "schwaechen"] } },
    widersprueche: { type: "array", items: { type: "object", properties: { a: { type: "string" }, b: { type: "string" }, aufloesung: { type: "string" } }, required: ["a", "b", "aufloesung"] } },
  },
  required: ["ebenen", "widersprueche"],
};

export function bewerterAuftrag(text, { app = "das Programm" } = {}) {
  const ebenen = EBENEN_IDS.map((id) => `- ${id} (${EBENEN[id].name}): ${EBENEN[id].frage}\n${EBENEN[id].kriterien.map((k) => `    · ${k}`).join("\n")}`).join("\n");
  const system = ["Du bist ein strenger, unabhängiger Prüfer für Programmkonzepte (Produkt, Design, Bedienung). Du prüfst nur, was im Text steht; Annahmen, die nicht dastehen, zählen als Lücke.",
    "Vergib je Ebene eine Note von 1 bis 5 (1 = fehlt oder widersprüchlich, 3 = brauchbar aber vage, 5 = konkret, prüfbar, in sich stimmig). Sei sparsam mit 5. Nenne die Note nicht höher, nur weil der Text lang ist.",
    "Zu jeder Schwäche gehören ein wörtliches Zitat (oder „fehlt“), das Problem und ein konkreter, einsetzbarer Vorschlag, möglichst mit Zielwert oder Beispielsatz. Höchstens fünf Schwächen je Ebene, die wichtigsten zuerst.",
    "Widersprüche: Stellen, die sich gegenseitig ausschließen (nenne beide wörtlich) mit einem Vorschlag zur Auflösung. Antworte auf Deutsch, knapp."].join("\n");
  const prompt = `Prüfe das Konzept von ${app} auf diesen vier Ebenen:\n${ebenen}\n\n--- KONZEPT ---\n${text}\n--- ENDE ---`;
  return { system, prompt };
}

export function ueberarbeiterAuftrag(text, schwaechen, widersprueche, { ebenenFokus = null } = {}) {
  const liste = (schwaechen || []).filter((s) => !ebenenFokus || ebenenFokus.includes(s.ebene)).map((s, i) => `${i + 1}. [${s.ebene}] Stelle: ${s.zitat} — Problem: ${s.problem} — Vorschlag: ${s.vorschlag}`).join("\n");
  const w = (widersprueche || []).map((x, i) => `${i + 1}. „${x.a}“ ↔ „${x.b}“ — Auflösung: ${x.aufloesung}`).join("\n");
  const system = ["Du überarbeitest ein Programmkonzept. Setze die Verbesserungen um, ohne Absicht und Stimme des Autors zu verfälschen.",
    "Regeln: Behalte Gliederung, Namen und Begriffe bei, außer ein Befund verlangt Änderung. Ergänze Fehlendes konkret (Zahlen, Beispiele, Abläufe), erfinde keine Fakten über den Markt oder über Nutzer. Wo eine Entscheidung beim Autor liegt, schreibe „OFFEN: …“ statt zu raten.",
    "Gib den vollständigen überarbeiteten Konzepttext zurück und zusätzlich eine kurze Änderungsliste."].join("\n");
  const prompt = `Befunde:\n${liste || "(keine)"}\n\nWidersprüche:\n${w || "(keine)"}\n\n--- KONZEPT ---\n${text}\n--- ENDE ---`;
  return { system, prompt };
}
export const UEBERARBEITUNG_SCHEMA = { type: "object", properties: { text: { type: "string" }, aenderungen: { type: "array", items: { type: "string" } }, offen: { type: "array", items: { type: "string" } } }, required: ["text", "aenderungen", "offen"] };

const norm = (t) => String(t ?? "").toLowerCase();
const WOERTER = (t) => norm(t).match(/[a-zäöüß][a-zäöüß-]{2,}/g) || [];

/** Struktur-Regeln: deterministisch, je Ebene Befunde mit Beleg. Rückgabe { ebenen: {id: {note, befunde[]}}, kennzahlen }. */
export function strukturPruefen(text) {
  const t = String(text ?? "");
  const kl = norm(t);
  const woerter = WOERTER(t);
  const abschnitte = [...t.matchAll(/^#{1,4}\s+(.+)$/gm)].map((m) => m[1].trim());
  const hat = (re) => re.test(kl);
  const ebenen = Object.fromEntries(EBENEN_IDS.map((id) => [id, { punkte: 0, max: 0, befunde: [] }]));
  const pruefe = (id, ok, text, vorschlag, gewicht = 1) => { const e = ebenen[id]; e.max += gewicht; if (ok) e.punkte += gewicht; else e.befunde.push({ art: "struktur", problem: text, vorschlag, zitat: "fehlt" }); };

  // Design
  pruefe("design", hat(/\b(stil|gestaltung|design|neobrutal|minimal|material|layout|typografie|schrift|farb)/), "Kein Gestaltungsstil oder Designziel erkennbar.", "Abschnitt „Design“ mit Stil in einem Satz und drei Leitregeln ergänzen.", 2);
  const vage = ["modern", "schön", "intuitiv", "übersichtlich", "ansprechend", "benutzerfreundlich", "clean", "stylisch", "einfach zu bedienen"].filter((w) => kl.includes(w));
  const messbar = (t.match(/\b\d+([.,]\d+)?\s?(px|pt|dp|rem|ms|s|sek|%|:1|min)\b/gi) || []).length;
  pruefe("design", messbar >= 3, `Kaum messbare Designvorgaben (${messbar} Zahlenwerte mit Einheit).`, "Mindestens Zielgröße (≥ 44 px), Kontrast (z. B. 4,5:1 / APCA), Ladezeit und Schriftgrößen als Zahlen festlegen.", 2);
  if (vage.length >= 2) ebenen.design.befunde.push({ art: "struktur", problem: `Vage Wörter ohne Maß: ${vage.join(", ")}.`, vorschlag: "Jedes vage Wort durch eine prüfbare Regel ersetzen (z. B. „übersichtlich“ → höchstens 5 Elemente je Ansicht).", zitat: vage[0] });
  pruefe("design", hat(/(leer(er)? zustand|ladezustand|lädt|fehlerzustand|fehlermeldung|empty state|skeleton)/), "Zustände (leer, Laden, Fehler) nicht erwähnt.", "Je Ansicht Leer-, Lade- und Fehlerzustand beschreiben.");
  pruefe("design", hat(/(farbe|farbpalette|token|schriftart|schrift|ecken|radius|schatten)/), "Keine wiederverwendbaren Bausteine (Farben, Schrift, Formen) benannt.", "Design-Tokens auflisten: Farben, Schriftstufen, Ecken, Schatten.");

  // Benutzer
  pruefe("benutzer", hat(/zielgruppe|nutzer(innen)?|anwender|persona|für wen/), "Zielgruppe nicht benannt.", "Abschnitt „Zielgruppe“: Alter, Situation, Gerät, Vorwissen, was sie erreichen wollen.", 2);
  pruefe("benutzer", hat(/(ablauf|schritt|flow|nutzerreise|user journey|aufgabe)/) && (t.match(/^\s*(\d+\.|[-*])\s+/gm) || []).length >= 4, "Kernaufgaben nicht als Abläufe mit Schritten beschrieben.", "Die 3–5 wichtigsten Aufgaben als nummerierte Schritte schreiben (Start → Ziel), mit Dauer.", 2);
  pruefe("benutzer", hat(/(onboarding|erster start|erste nutzung|erstes erlebnis|erfolgserlebnis|einstieg)/), "Erster Start und erster Erfolg fehlen.", "Beschreiben, was ein neuer Mensch in den ersten 60 Sekunden sieht und schafft.");
  pruefe("benutzer", hat(/(barriere|screenreader|kontrast|einhand|daumen|schriftgröße|a11y|wcag|aria)/), "Barrierefreiheit und Einhandbedienung nicht erwähnt.", "Mindeststandard festlegen (z. B. WCAG AA, Ziele ≥ 44 px, Bedienung mit dem Daumen).");
  pruefe("benutzer", hat(/(fehler|rückgängig|abbrechen|zurück|undo|wiederherstellen)/), "Fehlerfälle und Rückwege für Menschen nicht beschrieben.", "Pro Aktion festlegen: rückgängig machen, abbrechen, was bei Fehler passiert.");

  // Charakter
  pruefe("charakter", hat(/(charakter|persönlichkeit|haltung|tonalität|tonfall|stimme|ton )/), "Kein Charakter oder keine Tonalität beschrieben.", "Abschnitt „Charakter“: 3–5 Eigenschaften, je mit „so nicht“.", 2);
  pruefe("charakter", (t.match(/„[^“]{8,}“|"[^"]{8,}"/g) || []).length >= 2, "Keine Beispielsätze im gewünschten Ton.", "Mindestens drei Beispielsätze (Willkommen, Fehler, Erfolg) in der gewünschten Stimme.", 2);
  pruefe("charakter", hat(/(anders als|unterscheid|alleinstellung|einzigartig|im gegensatz zu|wettbewerb|konkurrenz)/), "Abgrenzung zu anderen fehlt.", "Einen Satz: was macht dieses Produkt, das andere bewusst nicht machen?");
  pruefe("charakter", hat(/(nicht |statt |kein |ohne )/) && hat(/(respekt|druck|belohn|motivation|ruhe|gelassen|streak|gamif)/), "Haltung zum Menschen (Druck, Belohnung, Ruhe) nicht erklärt.", "Festlegen: Gibt es Druck oder Belohnung (Streaks, Erinnerungen)? Wie hört das Produkt auf, zu nerven?");

  // Konsequenz
  const gruppen = [["projekt", "vorhaben"], ["aufgabe", "todo", "task"], ["termin", "ereignis", "event"], ["nutzer", "benutzer", "anwender", "user"], ["einstellungen", "optionen", "präferenzen"], ["speichern", "sichern"], ["löschen", "entfernen"], ["knopf", "button", "schaltfläche"]];
  const drift = [];
  for (const g of gruppen) { const benutzt = g.filter((w) => new RegExp(`(^|[^a-zäöüß])${w}`).test(kl)); if (benutzt.length >= 2) drift.push(benutzt); }
  pruefe("konsequenz", drift.length === 0, `Gleiches mit verschiedenen Wörtern bezeichnet: ${drift.map((d) => d.join("/")).join("; ")}.`, "Ein Begriff je Sache festlegen (Glossar) und überall verwenden.", 2);
  pruefe("konsequenz", hat(/(glossar|begriffe|definition)/), "Kein Glossar der Begriffe.", "Glossar mit 5–10 zentralen Begriffen ergänzen.");
  pruefe("konsequenz", hat(/(nicht-ziel|nicht ziel|bewusst nicht|außerhalb|grenzen|nicht enthalten|kein ziel)/), "Nicht-Ziele und Grenzen fehlen.", "Abschnitt „Nicht-Ziele“: was dieses Produkt ausdrücklich nicht tut.", 2);
  pruefe("konsequenz", hat(/(erfolgs|kennzahl|messen|metrik|ziel:|erfolgskriterium|abnahme)/), "Keine Erfolgskriterien.", "Je Ziel ein messbares Kriterium (z. B. „Aufgabe in unter 10 s angelegt“).");
  const funktionen = [...t.matchAll(/^\s*[-*]\s+\*{0,2}([A-ZÄÖÜ][^:*\n]{3,40})\*{0,2}\s*[:–-]/gm)].map((m) => m[1].trim());
  const ohneAblauf = funktionen.filter((f) => kl.split(norm(f)).length - 1 < 2);
  pruefe("konsequenz", !funktionen.length || ohneAblauf.length <= Math.floor(funktionen.length * 0.5), `${ohneAblauf.length} Funktionen werden genau einmal genannt (ohne Ablauf oder Begründung): ${ohneAblauf.slice(0, 4).join(", ")}.`, "Jede Funktion mit Ziel und Ablauf an anderer Stelle verbinden, oder streichen.");
  const doppelt = abschnitte.filter((a, i) => abschnitte.indexOf(a) !== i);
  if (doppelt.length) ebenen.konsequenz.befunde.push({ art: "struktur", problem: `Doppelte Überschriften: ${[...new Set(doppelt)].join(", ")}.`, vorschlag: "Überschriften eindeutig machen oder Abschnitte zusammenführen.", zitat: doppelt[0] });

  const ergebnis = {};
  for (const id of EBENEN_IDS) { const e = ebenen[id]; ergebnis[id] = { note: e.max ? Math.round((1 + 4 * (e.punkte / e.max)) * 10) / 10 : 1, befunde: e.befunde }; }
  return { ebenen: ergebnis, kennzahlen: { woerter: woerter.length, abschnitte: abschnitte.length, zahlenwerte: messbar, funktionen: funktionen.length } };
}

/** KI-Urteil (Schema) und Struktur zusammenführen. Gesamtnote je Ebene = 0,6·KI + 0,4·Struktur; ohne KI nur Struktur. */
export function zusammenfuehren(struktur, ki) {
  const e = {}; const schwaechen = [];
  for (const id of EBENEN_IDS) {
    const k = ki?.ebenen?.find((x) => x.id === id);
    const s = struktur.ebenen[id];
    const note = k ? Math.round((0.6 * k.note + 0.4 * s.note) * 10) / 10 : s.note;
    e[id] = { note, ki: k?.note ?? null, struktur: s.note, begruendung: k?.begruendung || "" };
    for (const b of k?.schwaechen || []) schwaechen.push({ ebene: id, quelle: "KI", zitat: b.zitat, problem: b.problem, vorschlag: b.vorschlag });
    for (const b of s.befunde) schwaechen.push({ ebene: id, quelle: "Struktur", zitat: b.zitat, problem: b.problem, vorschlag: b.vorschlag });
  }
  const gesamt = Math.round((EBENEN_IDS.reduce((a, id) => a + e[id].note, 0) / EBENEN_IDS.length) * 10) / 10;
  return { ebenen: e, gesamt, schwaechen, widersprueche: ki?.widersprueche || [] };
}

/**
 * Entscheidung nach einer Runde. `neu` und `alt` sind zusammengeführte Ergebnisse.
 * Annehmen nur, wenn die Gesamtnote steigt und keine Ebene um mehr als 0,4 fällt (kein Ausgleich zwischen Ebenen).
 */
export function rundeEntscheiden(alt, neu, { ziel = 4, min = 0.2, verlauf = [], schutz = null } = {}) {
  // Gleiche Messung vorausgesetzt: Hatte die alte Runde ein KI-Urteil und die neue nicht, ist der Vergleich unzulässig (Struktur-Noten sind höher).
  const kiFehlt = EBENEN_IDS.some((id) => alt.ebenen[id].ki != null && neu.ebenen[id].ki == null);
  if (kiFehlt) return { angenommen: false, nichtVergleichbar: true, diffs: {}, gesamtDiff: 0, weiter: true, grund: "KI-Urteil der neuen Runde fehlt: nicht vergleichbar, Runde verworfen (erneut versuchen).", ziel: false };
  if (schutz && !schutz.ok) return { angenommen: false, inhaltsverlust: true, diffs: {}, gesamtDiff: 0, weiter: verlauf.filter((v) => v <= 0).length < 1, grund: `Inhaltsschutz: ${Math.round(schutz.anteilUeberschriften * 100)} % der Überschriften und ${Math.round(schutz.anteilZahlen * 100)} % der Zahlenwerte gingen verloren (${[...schutz.ueberschriften.slice(0, 3), ...schutz.zahlen.slice(0, 3)].join(", ")}). Runde verworfen.`, ziel: false };
  const diffs = Object.fromEntries(EBENEN_IDS.map((id) => [id, Math.round((neu.ebenen[id].note - alt.ebenen[id].note) * 10) / 10]));
  const gesamtDiff = Math.round((neu.gesamt - alt.gesamt) * 10) / 10;
  const verschlechtert = EBENEN_IDS.filter((id) => diffs[id] < -0.4);
  const angenommen = gesamtDiff > 0 && !verschlechtert.length;
  const ziele = EBENEN_IDS.every((id) => neu.ebenen[id].note >= ziel);
  const flau = verlauf.length >= 1 && verlauf.slice(-1)[0] < min && gesamtDiff < min;
  let weiter = true, grund = "Noch Schwächen offen.";
  if (!angenommen) { weiter = verlauf.filter((v) => v <= 0).length < 1; grund = verschlechtert.length ? `Ebene(n) ${verschlechtert.join(", ")} schlechter: Runde verworfen.` : "Keine Verbesserung: Runde verworfen."; }
  else if (ziele) { weiter = false; grund = `Alle Ebenen ≥ ${ziel}.`; }
  else if (flau) { weiter = false; grund = "Zwei Runden ohne nennenswerten Gewinn."; }
  return { angenommen, diffs, gesamtDiff, weiter, grund, ziel: ziele };
}

/** Markdown-Bericht einer Prüfung. */
export function konzeptBericht(erg, { name = "Konzept", runde = 0, entscheidung = null } = {}) {
  const z = [`# LeifUI Konzept-Prüfung: ${name}`, "", `Runde ${runde} · **Gesamt ${erg.gesamt} von 5**`, "", "| Ebene | Gesamt | KI | Struktur |", "|---|---:|---:|---:|"];
  for (const id of EBENEN_IDS) z.push(`| ${EBENEN[id].name} | ${erg.ebenen[id].note} | ${erg.ebenen[id].ki ?? "–"} | ${erg.ebenen[id].struktur} |`);
  if (entscheidung) z.push("", `Entscheidung: **${entscheidung.angenommen ? "angenommen" : "verworfen"}** (${entscheidung.gesamtDiff >= 0 ? "+" : ""}${entscheidung.gesamtDiff}) – ${entscheidung.grund}`);
  for (const id of EBENEN_IDS) {
    const s = erg.schwaechen.filter((x) => x.ebene === id); if (!s.length) continue;
    z.push("", `## ${EBENEN[id].name}`, ""); if (erg.ebenen[id].begruendung) z.push(erg.ebenen[id].begruendung, "");
    s.slice(0, 8).forEach((x, i) => z.push(`${i + 1}. *(${x.quelle})* „${String(x.zitat).slice(0, 90)}“ – ${x.problem}  \n   → ${x.vorschlag}`));
  }
  if (erg.widersprueche.length) { z.push("", "## Widersprüche", ""); erg.widersprueche.forEach((w, i) => z.push(`${i + 1}. „${w.a}“ ↔ „${w.b}“ → ${w.aufloesung}`)); }
  z.push("", "_Die KI-Note ist ein Urteil mit Rubrik, die Struktur-Note eine Textprüfung. Beide ersetzen nicht die Entscheidung des Menschen._");
  return z.join("\n");
}

/** Auftrag für die Host-KI (Claude/Codex/Gemini), wenn sie selbst überarbeitet. */
export function hostAuftrag(erg, { datei, runde = 0, ziel = 4 } = {}) {
  const offen = EBENEN_IDS.filter((id) => erg.ebenen[id].note < ziel);
  const top = erg.schwaechen.filter((s) => offen.includes(s.ebene)).slice(0, 8);
  return [`Konzept ${datei}, Runde ${runde}: Gesamt ${erg.gesamt}/5. Ebenen unter ${ziel}: ${offen.map((id) => `${EBENEN[id].name} ${erg.ebenen[id].note}`).join(", ") || "keine"}.`,
    top.length ? `Setze diese Befunde im Konzepttext um (Gliederung und Begriffe behalten; Entscheidungen des Autors als „OFFEN: …“ markieren, nichts über Nutzer oder Markt erfinden):\n${top.map((s, i) => `${i + 1}. [${EBENEN[s.ebene].name}] „${String(s.zitat).slice(0, 80)}“ – ${s.problem} → ${s.vorschlag}`).join("\n")}` : "Keine offenen Befunde.",
    `Danach: leifui_konzept mit aktion „runde“ und derselben Datei aufrufen. LeifUI vergleicht mit der Vorrunde und sagt, ob weiter oder fertig. Verschlechtert sich eine Ebene um mehr als 0,4, ist die Runde zu verwerfen.`].join("\n\n");
}

// ---------- Ausbau: Inhaltsschutz, mehrere KI-Urteile, Sollwerte ----------

const normUeberschrift = (t) => norm(t).replace(/[^a-zäöüß0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const ZAHL = /(\d+(?:[.,]\d+)?)\s?(px|pt|dp|rem|ms|sek|min|s|%|:1)(?![a-zäöüß])/gi;
const ZAHLENKLASSE = { px: "groesse", pt: "groesse", dp: "groesse", rem: "groesse", ms: "dauer", s: "dauer", sek: "dauer", min: "dauer", "%": "anteil", ":1": "kontrast" };

/** Zahlen mit Einheit aus dem Text, normalisiert („44 px“). */
export function zahlenMitEinheit(text) {
  const m = new Map();
  for (const x of String(text).matchAll(ZAHL)) { const k = `${x[1].replace(",", ".")} ${x[2].toLowerCase().replace("sek", "s")}`; m.set(k, (m.get(k) || 0) + 1); }
  return m;
}

/**
 * Inhaltsschutz: Was die Überarbeitung aus dem Konzept entfernt hat. Überschriften, Zahlenwerte mit Einheit und häufige
 * Eigennamen (großgeschrieben, ≥ 3-mal im Original) sollen nicht stillschweigend verschwinden.
 * @returns {{ ueberschriften:string[], zahlen:string[], begriffe:string[], anteilUeberschriften:number, anteilZahlen:number, ok:boolean }}
 */
export function inhaltsSchutz(alt, neu, { grenze = 0.3 } = {}) {
  const ueb = (t) => [...String(t).matchAll(/^#{1,4}\s+(.+)$/gm)].map((m) => normUeberschrift(m[1]));
  const a = ueb(alt), n = new Set(ueb(neu));
  const teilweise = (h) => [...n].some((x) => x === h || x.includes(h) || h.includes(x));
  const fehlendeUeb = [...new Set(a)].filter((h) => h && !teilweise(h));
  const za = zahlenMitEinheit(alt), zn = zahlenMitEinheit(neu);
  const fehlendeZahlen = [...za.keys()].filter((k) => !zn.has(k));
  const eigen = new Map(); for (const m of String(alt).matchAll(/\b([A-ZÄÖÜ][A-Za-zäöüß]{4,})\b/g)) eigen.set(m[1], (eigen.get(m[1]) || 0) + 1);
  const fehlendeBegriffe = [...eigen].filter(([w, c]) => c >= 3 && !new RegExp(`\\b${w}\\b`).test(neu)).map(([w]) => w);
  const anteilUeb = a.length ? fehlendeUeb.length / new Set(a).size : 0, anteilZahl = za.size ? fehlendeZahlen.length / za.size : 0;
  return { ueberschriften: fehlendeUeb.slice(0, 10), zahlen: fehlendeZahlen.slice(0, 15), begriffe: fehlendeBegriffe.slice(0, 10), anteilUeberschriften: anteilUeb, anteilZahlen: anteilZahl, ok: anteilUeb <= grenze && anteilZahl <= grenze };
}

/** Mehrere KI-Urteile zu einem verbinden: Noten gemittelt, Schwächen und Widersprüche vereint (gleiche Probleme einmal). */
export function urteileMitteln(urteile) {
  const liste = urteile.filter(Boolean); if (!liste.length) return null; if (liste.length === 1) return liste[0];
  const ebenen = EBENEN_IDS.map((id) => {
    const alle = liste.map((u) => u.ebenen.find((e) => e.id === id)).filter(Boolean);
    const gesehen = new Set(); const schwaechen = [];
    for (const e of alle) for (const s of e.schwaechen) { const k = norm(s.problem).slice(0, 60); if (!gesehen.has(k)) { gesehen.add(k); schwaechen.push(s); } }
    return { id, note: Math.round((alle.reduce((a, e) => a + e.note, 0) / alle.length) * 10) / 10, begruendung: alle[0]?.begruendung || "", schwaechen: schwaechen.slice(0, 6), streuung: Math.round((Math.max(...alle.map((e) => e.note)) - Math.min(...alle.map((e) => e.note))) * 10) / 10 };
  });
  const w = new Set(); const widersprueche = [];
  for (const u of liste) for (const x of u.widersprueche || []) { const k = `${norm(x.a).slice(0, 40)}|${norm(x.b).slice(0, 40)}`; if (!w.has(k)) { w.add(k); widersprueche.push(x); } }
  return { ebenen, widersprueche };
}

/** Prüfbare Sollwerte aus dem Konzept: Zahl, Einheit, Klasse und der Satz, in dem sie steht. */
export function sollwerte(text) {
  const saetze = String(text).replace(/\n+/g, " ").split(/(?<=[.!?])\s+/);
  const aus = []; const gesehen = new Set();
  for (const satz of saetze) for (const m of satz.matchAll(ZAHL)) {
    const einheit = m[2].toLowerCase().replace("sek", "s"), wert = Number(m[1].replace(",", "."));
    const art = /kontrast|apca|wcag/i.test(satz) && einheit === ":1" ? "kontrast" : /(schrift|font|text)/i.test(satz) && ["px", "pt", "rem"].includes(einheit) ? "schriftgroesse" : /(ziel|tipp|knopf|touch|fläche|button)/i.test(satz) && ["px", "dp"].includes(einheit) ? "zielgroesse" : /(lade|dauer|zeit|sekunde|antwort|start|schnell)/i.test(satz) && ["s", "ms", "min"].includes(einheit) ? "dauer" : ZAHLENKLASSE[einheit] || "sonstig";
    const k = `${wert}${einheit}|${art}`; if (gesehen.has(k)) continue; gesehen.add(k);
    aus.push({ wert, einheit, art, kontext: satz.trim().slice(0, 160) });
  }
  return aus;
}

/** Fokus auf einzelne Ebenen: nur diese zählen für Gesamtnote und Entscheidung (die anderen werden mitgemessen). */
export function fokusFilter(erg, ebenen) {
  if (!ebenen?.length) return erg;
  const gesamt = Math.round((ebenen.reduce((a, id) => a + erg.ebenen[id].note, 0) / ebenen.length) * 10) / 10;
  return { ...erg, gesamt, fokus: ebenen };
}

// ---------- Sollwerte gegen gebaute Oberfläche ----------

/** Plausible Grenzen je Art (Rauschen wie „4 px Abstand“ fliegt raus) und Richtung des Sollwerts. */
const SOLL_ART = {
  zielgroesse: { richtung: "min", einheiten: ["px", "dp"], von: 24, bis: 96, waehle: "max", messgroesse: "kleinstesZiel", text: "Kleinstes Bedienziel" },
  schriftgroesse: { richtung: "min", einheiten: ["px", "pt"], von: 10, bis: 32, waehle: "max", messgroesse: "kleinsteSchrift", text: "Kleinste Schrift" },
  kontrast: { richtung: "min", einheiten: [":1"], von: 2, bis: 21, waehle: "max", messgroesse: "kleinsterKontrast", text: "Kleinster Textkontrast" },
  dauer: { richtung: "max", einheiten: ["s", "ms"], von: 0.1, bis: 10, waehle: "min", messgroesse: "ladezeit", text: "Ladezeit", sekunden: true },
};

/** Aus der Sollwert-Liste je Art eine Regel { art, wert, richtung, quelle } ableiten. Bereits gesetzte Regeln (soll.json → regeln) gehen vor. */
export function sollRegeln(liste, vorhanden = []) {
  const regeln = [...vorhanden];
  for (const [art, d] of Object.entries(SOLL_ART)) {
    if (regeln.some((r) => r.art === art)) continue;
    const kandidaten = liste.filter((x) => x.art === art && d.einheiten.includes(x.einheit)).map((x) => ({ ...x, norm: d.sekunden && x.einheit === "ms" ? x.wert / 1000 : x.wert }))
      .filter((x) => x.norm >= d.von && x.norm <= d.bis && (art !== "dauer" || /(lade|start|antwort|öffn)/i.test(x.kontext)));
    if (!kandidaten.length) continue;
    const pick = kandidaten.reduce((a, b) => ((d.waehle === "max" ? b.norm > a.norm : b.norm < a.norm) ? b : a));
    regeln.push({ art, wert: pick.norm, richtung: d.richtung, quelle: pick.kontext });
  }
  return regeln;
}

/** Messung { kleinstesZiel, kleinsteSchrift, kleinsterKontrast, ladezeit, beispiele } gegen Regeln: Befunde je Regel. */
export function sollVergleich(regeln, messung) {
  return regeln.map((r) => {
    const d = SOLL_ART[r.art]; const ist = messung?.[d?.messgroesse];
    if (!d || ist == null) return { ...r, ist: null, ok: null, text: `${d?.text || r.art}: nicht gemessen` };
    const ok = d.richtung === "min" ? ist >= r.wert - 1e-9 : ist <= r.wert + 1e-9;
    const einheit = r.art === "kontrast" ? ":1" : r.art === "dauer" ? " s" : " px";
    return { ...r, ist, ok, beispiel: messung.beispiele?.[d.messgroesse] || null, text: `${d.text}: ${Math.round(ist * 100) / 100}${einheit} (Soll ${d.richtung === "min" ? "≥" : "≤"} ${r.wert}${einheit})` };
  });
}

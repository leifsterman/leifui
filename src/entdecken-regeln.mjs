// LeifUI Entdecken – reine Regeln für autonome Testpersonen: Eine KI bekommt nur das Nutzerziel, nicht den Weg.
// Sie sieht den Bildschirm (Bild mit nummerierten Bedienelementen, „Set-of-Mark“, Yang et al. 2023) und eine
// Elementliste und wählt je Schritt genau eine Handlung. Ausgeführt wird sie wie von einem Daumen: Der Tap
// landet nicht exakt in der Mitte, sondern streut mit der Fingerungenauigkeit (Bi 2013) um den Zielpunkt,
// so entstehen echte Fehltaps. Kein Browser, keine Dateien.

export const AKTIONEN = ["tippe", "eingeben", "taste", "wische", "zurueck", "fertig", "aufgeben"];

/** JSON-Schema der Antwort (für claude --json-schema). */
export const ENTDECKEN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    gedanke: { type: "string", description: "Was du siehst und erwartest, in Ich-Form, höchstens zwei Sätze." },
    aktion: { type: "string", enum: AKTIONEN },
    element: { type: ["integer", "null"], description: "Nummer des Elements für tippe und eingeben, sonst null." },
    text: { type: ["string", "null"], description: "Text für eingeben, sonst null." },
    taste: { type: ["string", "null"], enum: ["Enter", "Escape", "Tab", "Backspace", null] },
    richtung: { type: ["string", "null"], enum: ["runter", "hoch", null] },
  },
  required: ["gedanke", "aktion", "element", "text", "taste", "richtung"],
};

const prozent = (v, gesamt) => Math.round((v / gesamt) * 100);

/** Lage eines Elements in Worten, wie ein Mensch es beschreibt. */
export function lageWort(e, breite, hoehe) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  const v = cy < hoehe / 3 ? "oben" : cy > (2 * hoehe) / 3 ? "unten" : "Mitte";
  const h = cx < breite / 3 ? "links" : cx > (2 * breite) / 3 ? "rechts" : "mittig";
  return v === "Mitte" && h === "mittig" ? "Mitte" : `${v} ${h}`;
}

/** Elementliste für den Auftrag: Nummer, Rolle, Name, Lage, Größe in mm. */
export function elementZeilen(elemente, { breite, hoehe, mmProPx }) {
  return elemente.map((e) => {
    const teile = [`[${e.nr}] ${e.rolle}`];
    teile.push(e.name ? `„${e.name.slice(0, 60)}“` : "(ohne Namen)");
    if (e.wert) teile.push(`Inhalt „${String(e.wert).slice(0, 40)}“`);
    if (e.zustand) teile.push(e.zustand);
    teile.push(`${lageWort(e, breite, hoehe)} (x ${prozent(e.x + e.w / 2, breite)} %, y ${prozent(e.y + e.h / 2, hoehe)} %)`);
    teile.push(`${(e.w * mmProPx).toFixed(0)} × ${(e.h * mmProPx).toFixed(0)} mm`);
    return teile.join(" · ");
  });
}

/** Verlauf als kurze Zeilen: was getan, was ist passiert. */
export function verlaufZeilen(verlauf = []) {
  return verlauf.map((v, i) => {
    const was = v.aktion === "tippe" ? `tippe auf [${v.element}] ${v.name ? `„${v.name}“` : ""}`.trim()
      : v.aktion === "eingeben" ? `schreibe „${v.text}“ in [${v.element}]`
      : v.aktion === "taste" ? `drücke ${v.taste}`
      : v.aktion === "wische" ? `wische ${v.richtung}`
      : v.aktion;
    const folge = v.fehltap ? `daneben getroffen (${v.getroffen || "nichts"})`
      : v.wirkung === "ansicht" ? "neue Ansicht" : v.wirkung === "aenderung" ? "etwas hat sich geändert" : v.wirkung === "keine" ? "nichts passiert" : v.fehler ? `ging nicht: ${v.fehler}` : "";
    return `${i + 1}. ${was}${folge ? ` → ${folge}` : ""}`;
  });
}

/**
 * Auftrag für einen Schritt. Die KI kennt das Ziel, nicht den Weg und nicht die App.
 * @returns {{system:string, prompt:string}}
 */
export function schrittAuftrag({ persona, ziel, elemente, verlauf = [], schritt = 1, maxSchritte = 12, geraet, heute = null, vorwissen = "neu" }) {
  const kenntnis = vorwissen === "geuebt"
    ? "Du bedienst ein Handy mit einer Hand. Du kennst gängige App-Muster gut, diese App aber nicht, und hast keine Anleitung."
    : "Du bedienst ein Handy mit einer Hand. Du kennst diese App nicht und hast keine Anleitung.";
  const system = [
    persona?.denkweise || "Du bist eine Person, die diese App zum ersten Mal benutzt.",
    kenntnis,
    "Du siehst den Bildschirm als Bild; Bedienelemente tragen Nummern. Dazu bekommst du die Liste dieser Elemente.",
    "Wähle genau eine Handlung, die dich deinem Ziel näher bringt, so wie du es wirklich tun würdest.",
    "Handlungen: tippe (Element), eingeben (Element und Text; das Feld wird dabei angetippt), taste (Enter, Escape, Tab, Backspace), wische (runter oder hoch), zurueck (Zurück-Geste), fertig (Ziel erreicht), aufgeben (du würdest hier abbrechen).",
    "Verwende nur Nummern aus der Liste. Erfinde keine Elemente. Sag „fertig“ nur, wenn du auf dem Bildschirm siehst, dass das Ziel erreicht ist.",
    "Antworte nur mit dem verlangten JSON.",
  ].join("\n");
  const prompt = [
    `Dein Ziel: ${ziel}`,
    // Das Datum, das die App selbst kennt (Testaufbauten stellen die Uhr oft fest); sonst rechnet die KI mit ihrem eigenen.
    ...(heute ? [`Heute ist ${heute}.`] : []),
    `Schritt ${schritt} von höchstens ${maxSchritte}.`,
    "",
    verlauf.length ? "Bisher:" : "Du hast noch nichts getan.",
    ...verlaufZeilen(verlauf),
    "",
    `Bedienelemente auf dem Bildschirm (${geraet.breitePx} × ${geraet.hoehePx} px):`,
    ...elementZeilen(elemente, { breite: geraet.breitePx, hoehe: geraet.hoehePx, mmProPx: geraet.mmProPx }),
  ].join("\n");
  return { system, prompt };
}

/** Antwort prüfen und in eine ausführbare Handlung übersetzen. Ungültiges wird als Fehler zurückgegeben. */
export function antwortPruefen(antwort, elemente) {
  if (!antwort || typeof antwort !== "object") return { fehler: "keine lesbare Antwort" };
  const { aktion } = antwort;
  if (!AKTIONEN.includes(aktion)) return { fehler: `unbekannte Handlung „${aktion}“` };
  const gedanke = String(antwort.gedanke || "").slice(0, 400);
  if (aktion === "tippe" || aktion === "eingeben") {
    const e = elemente.find((x) => x.nr === antwort.element);
    if (!e) return { fehler: `Element ${antwort.element} gibt es nicht`, gedanke };
    if (aktion === "eingeben" && !(typeof antwort.text === "string" && antwort.text.length)) return { fehler: "eingeben ohne Text", gedanke };
    if (aktion === "eingeben" && !e.eingabe) return { fehler: `Element ${e.nr} ist kein Eingabefeld`, gedanke };
    return { aktion, element: e.nr, ziel: e, ...(aktion === "eingeben" ? { text: antwort.text.slice(0, 200) } : {}), gedanke };
  }
  if (aktion === "taste") {
    if (!["Enter", "Escape", "Tab", "Backspace"].includes(antwort.taste)) return { fehler: `Taste „${antwort.taste}“ gibt es nicht`, gedanke };
    return { aktion, taste: antwort.taste, gedanke };
  }
  if (aktion === "wische") return { aktion, richtung: antwort.richtung === "hoch" ? "hoch" : "runter", gedanke };
  return { aktion, gedanke };
}

/** Reproduzierbarer Zufall (mulberry32). */
export function zufall(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Tap-Punkt mit Fingerstreuung: zweidimensionale Normalverteilung mit σ (mm) um den Zielpunkt (Box-Muller).
 * Bleibt im Bildschirm.
 */
export function streuPunkt(punkt, { sigmaMm, mmProPx, breite, hoehe }, rnd = Math.random) {
  if (!(sigmaMm > 0)) return { ...punkt };
  const u1 = Math.max(rnd(), 1e-12), u2 = rnd();
  const r = Math.sqrt(-2 * Math.log(u1)) * (sigmaMm / mmProPx);
  const x = punkt.x + r * Math.cos(2 * Math.PI * u2), y = punkt.y + r * Math.sin(2 * Math.PI * u2);
  return { x: Math.min(breite - 1, Math.max(0, x)), y: Math.min(hoehe - 1, Math.max(0, y)) };
}

/**
 * Ergebnis eines Laufs auswerten.
 * @param {{erreicht:boolean, verlauf:object[], kennzahlen?:object, abbruch?:string}} lauf
 * @param {object} [ideal]  Kennzahlen des Idealwegs derselben Aufgabe
 */
export function laufAuswerten(lauf, ideal = null) {
  const v = lauf.verlauf || [];
  const handlungen = v.filter((x) => !["fertig", "aufgeben"].includes(x.aktion));
  const k = lauf.kennzahlen || {};
  const taps = k.taps ?? handlungen.filter((x) => x.aktion === "tippe").length;
  const fehltapsEcht = v.filter((x) => x.fehltap).length;
  const ohneWirkung = v.filter((x) => x.wirkung === "keine" && !x.fehltap).length;
  const aufwand = taps + (k.tasten || 0) + (k.scrollBildschirme || 0);
  const idealAufwand = ideal ? (ideal.taps || 0) + (ideal.tasten || 0) + (ideal.scrollBildschirme || 0) : null;
  return {
    erreicht: Boolean(lauf.erreicht),
    abbruch: lauf.erreicht ? null : lauf.abbruch || "unbekannt",
    schritte: handlungen.length,
    taps,
    fehltaps: fehltapsEcht,
    ohneWirkung,
    ungueltig: v.filter((x) => x.fehler).length,
    klmSekunden: k.klmSekunden ?? null,
    daumenwegMm: k.daumenwegMm ?? null,
    umgreifen: k.umgreifen ?? null,
    // Wirkungsgrad wie in bedienung-regeln: Aufwand des Idealwegs geteilt durch tatsächlichen Aufwand (1 = ideal).
    wirkungsgrad: lauf.erreicht && idealAufwand && aufwand ? Math.round((idealAufwand / aufwand) * 100) / 100 : null,
  };
}

const zahl = (n) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100).replace(".", ",") : "–");

/** Bericht: je App und Aufgabe Erfolgsquote, Mediane und die Stellen, an denen Testpersonen hängen blieben. */
export function entdeckenMd(laeufe, { titel = "Entdecken: Testpersonen finden den Weg selbst", bedingungen = [] } = {}) {
  const z = [`# ${titel}`, "", "Die KI-Testperson kennt nur das Ziel, nicht den Weg. Taps streuen wie ein Daumen (Fingerungenauigkeit nach Bi 2013), daher echte Fehltaps. ○ KI-Verhalten ist ein Hinweis auf Hürden, kein Ersatz für Menschen.", ""];
  if (bedingungen.length) z.push("## Bedingungen", "", ...bedingungen.map((b) => `- ${b}`), "");
  const gruppen = new Map();
  for (const l of laeufe) {
    const k = `${l.aufgabe}|${l.app.id}`;
    if (!gruppen.has(k)) gruppen.set(k, { aufgabe: l.aufgabe, app: l.app, laeufe: [] });
    gruppen.get(k).laeufe.push(l);
  }
  const med = (xs) => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
  const aufgaben = [...new Set([...gruppen.values()].map((g) => g.aufgabe))];
  for (const a of aufgaben) {
    z.push(`## ${a}`, "", "| App | erreicht | Schritte | Taps | Fehltaps | ohne Wirkung | Wirkungsgrad | Zeit (KLM) ◐ |", "|---|---:|---:|---:|---:|---:|---:|---:|");
    for (const g of [...gruppen.values()].filter((x) => x.aufgabe === a)) {
      const aw = g.laeufe.map((l) => l.auswertung);
      const ok = aw.filter((x) => x.erreicht);
      const name = g.app.eigene ? `**${g.app.name}** (eigene)` : g.app.name;
      z.push(`| ${name} | ${ok.length}/${aw.length} | ${zahl(med(aw.map((x) => x.schritte)))} | ${zahl(med(aw.map((x) => x.taps)))} | ${zahl(med(aw.map((x) => x.fehltaps)))} | ${zahl(med(aw.map((x) => x.ohneWirkung)))} | ${zahl(med(ok.map((x) => x.wirkungsgrad)))} | ${zahl(med(ok.map((x) => x.klmSekunden)))} |`);
    }
    z.push("");
    for (const g of [...gruppen.values()].filter((x) => x.aufgabe === a)) {
      for (const l of g.laeufe.filter((x) => !x.auswertung.erreicht || x.auswertung.ohneWirkung || x.auswertung.fehltaps)) {
        z.push(`### ${g.app.name} · ${l.persona?.name || "Testperson"} · Lauf ${l.wiederholung ?? 1}: ${l.auswertung.erreicht ? "erreicht mit Umwegen" : `nicht erreicht (${l.auswertung.abbruch})`}`, "");
        for (const [i, v] of (l.verlauf || []).entries()) z.push(`${i + 1}. ${v.gedanke ? `„${v.gedanke}“ → ` : ""}${verlaufZeilen([v])[0].replace(/^1\. /, "")}`);
        z.push("");
      }
    }
  }
  z.push("Wirkungsgrad: Aufwand des Idealwegs (Taps, Tasten, Wischen) geteilt durch den Aufwand der Testperson; 1 = so kurz wie ein Kenner. Nur erreichte Läufe.");
  return `${z.join("\n")}\n`;
}

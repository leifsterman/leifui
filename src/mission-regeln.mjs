// LeifUI Mission & Bereichs-Varianten – reine Logik (kein Netz, kein Dateisystem).
// Verbindet Host-KI (Claude Code, Codex, Gemini) über klare Strukturen mit Tester-Flotte und Live-Dashboard.
import { zielgruppeZuordnen } from "./testpersonen-profil.mjs";
import { ampelZeile, bereicheBewerten } from "./testpersonen-regeln.mjs";

/** Erzeugt eine neue autonome Test-Mission aus App-Zweck, Zielgruppe und Aufgaben. */
export function missionErstellen({
  app = "Eigene App",
  zweck = "",
  zielgruppe = "",
  aufgaben = [],
  quelle = {},
  personas = [],
} = {}) {
  const zu = zielgruppeZuordnen(zielgruppe);
  const gewaehltePersonas = personas.length ? [...personas] : (zu.personas.length ? zu.personas : ["sara-30"]);
  const geraete = zu.geraete?.length ? zu.geraete : ["handy"];
  const listeAufgaben = (Array.isArray(aufgaben) ? aufgaben : String(aufgaben || "").split(";"))
    .map((x) => String(x).trim())
    .filter(Boolean);
  const tester = gewaehltePersonas.map((p) => ({
    id: `${p}-${geraete[0]}`,
    persona: p,
    geraet: geraete[0],
    status: "wartet",
    ampel: "⚪⚪⚪⚪⚪⚪⚪",
    orientierungSek: null,
    aufgaben: [],
    befunde: 0,
  }));
  return {
    id: `m-${Date.now().toString(36)}`,
    zeit: new Date().toISOString(),
    status: "laeuft",
    demo: false,
    app: String(app || "Eigene App"),
    zweck: String(zweck || "").trim(),
    zielgruppe: String(zielgruppe || "").trim(),
    aufgaben: listeAufgaben,
    quelle,
    tester,
    schwachstellen: [],
    bild: null,
    erkunder: null,
    zusammenfassung: "",
  };
}

/** Aktualisiert einen Tester-Eintrag in der Missions-Flotte unveränderlich. */
export function testerStatusAktualisieren(mission, testerId, update = {}) {
  return {
    ...mission,
    tester: (mission.tester || []).map((t) => (t.id === testerId ? { ...t, ...update } : t)),
  };
}

/** Überträgt Messwerte und Befunde aus Testpersonen-Läufen in strukturierte Hotspots fürs Dashboard. */
export function schwachstellenAusLaeufen(laeufe = []) {
  const stellen = [];
  const gesehen = new Set();
  const RANG = { hoch: 0, mittel: 1, niedrig: 2 };
  for (const l of laeufe) {
    const befunde = l?.ergebnis?.befunde || [];
    for (const b of befunde) {
      const schluessel = `${b.art}|${b.text}`.toLowerCase().slice(0, 80);
      if (gesehen.has(schluessel)) continue;
      gesehen.add(schluessel);
      const ersterOrt = Array.isArray(b.stellen) && b.stellen[0] ? b.stellen[0] : null;
      const vw = l.messung?.vw || 390;
      const vh = l.messung?.vh || 844;
      const x = ersterOrt && Number.isFinite(ersterOrt.x) ? Math.max(4, Math.min(96, Math.round(((ersterOrt.x + (ersterOrt.w || 40) / 2) / vw) * 100))) : null;
      const y = ersterOrt && Number.isFinite(ersterOrt.y) ? Math.max(4, Math.min(96, Math.round(((ersterOrt.y + (ersterOrt.h || 24) / 2) / vh) * 100))) : null;
      stellen.push({
        nr: stellen.length + 1,
        art: b.art,
        schwere: b.schwere || "mittel",
        ebene: b.sicherheit === "sicher" ? "●" : b.sicherheit === "wahrscheinlich" ? "◐" : "○",
        stelle: ersterOrt?.selektor || ersterOrt?.text || b.art,
        problem: b.text,
        vorschlag: b.vorschlag || "",
        persona: l.persona,
        zeitSek: l.ergebnis?.zeiten?.orientierung ?? null,
        x,
        y,
      });
    }
  }
  return stellen.sort((a, b) => (RANG[a.schwere] ?? 2) - (RANG[b.schwere] ?? 2)).map((s, idx) => ({ ...s, nr: idx + 1 }));
}

/**
 * Bewertet 2–20 von der Host-KI gelieferte Bereichs-Varianten (z. B. 10 Knöpfe)
 * getrennt nach objektiven Regeln (●), Bedienbarkeit/Verhalten (◐) und Gestaltungshinweisen (○).
 */
export function variantenBewerten({ bereich = "Bereich", stelle = "", problem = "", hotspotNr = null, varianten = [] } = {}) {
  const geprueft = (varianten || []).map((v, i) => {
    const html = String(v.html || "");
    const text = String(v.beschreibung || v.titel || "").trim();
    const hinweise = [];
    let objektivProbleme = 0;
    let verhaltenHinweise = 0;

    // Objektive Prüfungen auf HTML/Inline-CSS
    const hatKleineHoehe = /(?:height|min-height)\s*:\s*([0-3]?\d)px/i.exec(html);
    if (hatKleineHoehe && Number(hatKleineHoehe[1]) < 44) {
      objektivProbleme++;
      hinweise.push(`● Höhe ${hatKleineHoehe[1]} px < 44 px Zielgröße`);
    }
    const hatWinzigeSchrift = /font-size\s*:\s*(\d+)px/i.exec(html);
    if (hatWinzigeSchrift && Number(hatWinzigeSchrift[1]) < 14) {
      objektivProbleme++;
      hinweise.push(`● Schrift ${hatWinzigeSchrift[1]} px < 14 px`);
    }
    const nurIcon = /<(button|a)\b[^>]*>\s*(?:<svg\b[^>]*>(?:[\s\S]*?)<\/svg>|[\W_]{1,3})\s*<\/\1>/i.test(html) && !/aria-label=/i.test(html);
    if (nurIcon) {
      objektivProbleme++;
      hinweise.push("● Symbolknopf ohne aria-label");
    }
    const leerKnopf = /<(button|a)\b[^>]*>\s*<\/\1>/i.test(html);
    if (leerKnopf) {
      objektivProbleme++;
      hinweise.push("● Leerer Knopf ohne Beschriftung oder Symbol");
    }
    if (/<(button|a)\b[^>]*style=["'][^"']*color\s*:\s*transparent/i.test(html)) {
      objektivProbleme++;
      hinweise.push("● Unsichtbare Text-/Symbolfarbe (color: transparent)");
    }
    if (/outline\s*:\s*none|outline\s*:\s*0/i.test(html) && !/focus-visible/i.test(html)) {
      verhaltenHinweise++;
      hinweise.push("◐ Fokus-Kontur entfernt ohne :focus-visible");
    }
    if (text.length > 60) {
      verhaltenHinweise++;
      hinweise.push("◐ Beschreibung recht lang (> 60 Zeichen)");
    }

    const hatFokus = /focus-visible|box-shadow/i.test(html);
    const hatStarkeKante = /border\s*:\s*[2-4]px/i.test(html);
    const hatGuteHoehe = /(?:min-height|height)\s*:\s*(?:4[4-9]|[5-9]\d)px/i.test(html);

    const scoreIntern = (objektivProbleme * 100) + (verhaltenHinweise * 15) - (hatFokus ? 5 : 0) - (hatGuteHoehe ? 4 : 0) - (hatStarkeKante ? 2 : 0);
    return {
      id: String(v.id || `var-${i + 1}`),
      titel: String(v.titel || `Variante ${i + 1}`),
      beschreibung: String(v.beschreibung || ""),
      html,
      bild: v.bild || null,
      stil: v.stil || null,
      ebenen: {
        objektiv: objektivProbleme === 0 ? "● sauber" : `● ${objektivProbleme} Problem(e)`,
        verhalten: verhaltenHinweise === 0 ? "◐ klar" : `◐ ${verhaltenHinweise} Hinweis(e)`,
        gestaltung: hatStarkeKante && hatFokus ? "○ präzise" : "○ prüfen",
      },
      hinweise,
      _sort: scoreIntern,
    };
  });

  geprueft.sort((a, b) => a._sort - b._sort);
  return {
    id: `v-${Date.now().toString(36)}`,
    zeit: new Date().toISOString(),
    bereich,
    stelle,
    problem,
    hotspotNr,
    gewaehlt: null,
    varianten: geprueft.map(({ _sort, ...rest }, idx) => ({ ...rest, rang: idx + 1 })),
  };
}

/** Wandelt eine getroffene Varianten-Wahl in lokale Paarurteile für das Goldset um (Gewählte > alle anderen). */
export function auswahlAlsPaarurteile(vorschlag, gewaehlteId) {
  if (!vorschlag || !gewaehlteId) return [];
  const alle = vorschlag.varianten || [];
  if (!alle.some((v) => v.id === gewaehlteId)) return [];
  return alle
    .filter((v) => v.id !== gewaehlteId)
    .map((v) => ({
      sieger: `${vorschlag.bereich}:${gewaehlteId}`,
      verlierer: `${vorschlag.bereich}:${v.id}`,
      ziel: vorschlag.bereich,
      grund: `Im Dashboard aus ${alle.length} Varianten gewählt`,
    }));
}

export function missionKurzAmpel(lauf) {
  if (!lauf?.ergebnis) return "⚪⚪⚪⚪⚪⚪⚪";
  const ber = lauf.ergebnis.bereiche || bereicheBewerten(lauf.ergebnis.befunde || [], Boolean(lauf.aufgaben?.length));
  return ampelZeile(ber);
}

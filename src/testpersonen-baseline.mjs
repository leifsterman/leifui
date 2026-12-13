// LeifUI Live-Tester: Baseline. Bekannte Befunde einfrieren und danach nur neue oder schlimmer
// gewordene melden – damit der Bericht im Alltag und in UI-Tests nicht in alten Funden ertrinkt.
// Reine Logik, ohne Browser und Dateizugriff.

const RANG = { niedrig: 1, mittel: 2, hoch: 3 };

/** Seite ohne Rechner und Protokoll: /einstellungen statt http://localhost:8080/einstellungen. */
export function seitenSchluessel(url) {
  try { const u = new URL(url); return u.protocol === "file:" ? u.pathname.split("/").pop() : `${u.pathname}${u.hash.startsWith("#/") ? u.hash : ""}` || "/"; }
  catch { return String(url); }
}

/** Erste Zahl im Text als Menge („12 verschiedene …“); fehlt sie, null. */
export function befundMenge(text) {
  const m = String(text).match(/(\d+(?:[.,]\d+)?)/);
  return m ? Number(m[1].replace(",", ".")) : null;
}

/** Stabiler Schlüssel eines Befunds: Seite, Gerät, Persona und Art (Zahlen im Text ändern sich, die Art nicht). */
export const befundSchluessel = (lauf, befund) => `${seitenSchluessel(lauf.url)}|${lauf.geraet}|${lauf.persona}|${befund.art}`;

/** Baseline aus den Läufen: je Schlüssel Schwere und Menge. */
export function baselineErstellen(laeufe, { erstellt = new Date().toISOString().slice(0, 10) } = {}) {
  const befunde = {};
  for (const l of laeufe) for (const b of l.ergebnis?.befunde || []) befunde[befundSchluessel(l, b)] = { schwere: b.schwere, menge: befundMenge(b.text) };
  return { version: 1, erstellt, befunde };
}

/**
 * Vergleicht Läufe mit einer Baseline. Markiert jeden Befund mit `baseline`: "neu", "schlimmer" oder "bekannt"
 * und liefert die Zählung samt behobenen Schlüsseln (in der Baseline, aber in keinem Lauf mehr, bei gleicher
 * Seite, Gerät und Persona). Schlimmer heißt: höhere Schwere oder um mehr als 10 % größere Menge.
 */
export function baselineVergleichen(laeufe, baseline) {
  const alt = baseline?.befunde || {};
  const zaehl = { neu: 0, schlimmer: 0, bekannt: 0, behoben: [] };
  const gesehen = new Set(), gepruefteLaeufe = new Set();
  for (const l of laeufe) {
    gepruefteLaeufe.add(`${seitenSchluessel(l.url)}|${l.geraet}|${l.persona}`);
    for (const b of l.ergebnis?.befunde || []) {
      const k = befundSchluessel(l, b), vorher = alt[k];
      gesehen.add(k);
      if (!vorher) b.baseline = "neu";
      else {
        const menge = befundMenge(b.text);
        const schlimmer = RANG[b.schwere] > RANG[vorher.schwere] || (menge != null && vorher.menge != null && menge > vorher.menge * 1.1 && menge - vorher.menge >= 1);
        b.baseline = schlimmer ? "schlimmer" : "bekannt";
      }
      zaehl[b.baseline]++;
    }
  }
  for (const k of Object.keys(alt)) if (!gesehen.has(k) && gepruefteLaeufe.has(k.split("|").slice(0, 3).join("|"))) zaehl.behoben.push(k);
  return zaehl;
}

/** Befunde, die einen strengen UI-Test scheitern lassen: neu oder schlimmer und mindestens „mittel“. */
export const blockierendeBefunde = (laeufe, { ab = "mittel" } = {}) =>
  laeufe.flatMap((l) => (l.ergebnis?.befunde || []).filter((b) => (b.baseline === "neu" || b.baseline === "schlimmer") && RANG[b.schwere] >= RANG[ab]).map((b) => ({ ...b, url: l.url, geraet: l.geraet, persona: l.persona })));

export const BASELINE_ZEICHEN = { neu: "🆕", schlimmer: "⬆", bekannt: "" };

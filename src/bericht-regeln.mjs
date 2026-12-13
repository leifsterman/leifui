// LeifUI Gesamtbericht – reine Logik: Marktposition aus Paarurteilen, Schwachstellen aus drei Quellen zusammenführen und ordnen, Markdown.

/**
 * Marktposition der eigenen App gegen Referenzen. Urteile aus Sicht der eigenen App: "erste" = eigene App besser.
 * @param {{ name:string, gruppe:"gut"|"schwach", urteil:"erste"|"zweite"|"gleich"|"unsicher" }[]} paare
 */
export function marktPosition(paare) {
  const z = (liste) => { const g = liste.filter((p) => ["erste", "zweite", "gleich"].includes(p.urteil)); const punkte = g.reduce((s, p) => s + (p.urteil === "erste" ? 1 : p.urteil === "gleich" ? 0.5 : 0), 0); return { paare: liste.length, entschieden: g.length, quote: g.length ? punkte / g.length : null }; };
  const gut = z(paare.filter((p) => p.gruppe === "gut")), schwach = z(paare.filter((p) => p.gruppe === "schwach"));
  const probe = schwach.quote != null && schwach.quote < 0.5; // Prüfstein: gegen schwache Seiten sollte eine App nicht ständig verlieren
  let stufe = "unklar";
  if (gut.quote != null) stufe = gut.quote >= 0.6 ? "auf Augenhöhe mit guten Apps" : gut.quote >= 0.35 ? "zwischen guten und schwachen Apps" : (schwach.quote ?? 0) >= 0.6 ? "über schwachen, unter guten Apps" : "auf dem Niveau schwacher Apps";
  return { gegenGut: gut, gegenSchwach: schwach, stufe, pruefsteinVerletzt: probe, hinweis: probe ? "Die App verliert überwiegend gegen schwache Seiten. Das deutet auf ein Problem im Bild (leer, Anmeldeschranke, Fehler) hin; Bild prüfen." : "" };
}

const RANG = { hoch: 0, mittel: 1, niedrig: 2 };

/** Schwachstellen aus Juror-Hinweisen (zur eigenen App), Erkunder-Befunden und Testpersonen-Befunden vereinheitlichen, entdoppeln, ordnen. */
export function schwachstellen({ juror = [], erkunder = [], personen = [] } = {}, { max = 12 } = {}) {
  const alle = [];
  const zaehler = new Map();
  for (const h of juror) { const k = `${h.stelle}|${h.problem}`.toLowerCase().slice(0, 80); zaehler.set(k, (zaehler.get(k) || 0) + 1); }
  for (const h of juror) {
    const k = `${h.stelle}|${h.problem}`.toLowerCase().slice(0, 80); const n = zaehler.get(k);
    if (n === 0) continue; zaehler.set(k, 0);
    alle.push({ quelle: "Juror", schwere: n >= 3 ? "hoch" : n === 2 ? "mittel" : "niedrig", stelle: h.stelle, problem: h.problem, vorschlag: h.vorschlag, belege: n });
  }
  for (const b of erkunder) alle.push({ quelle: "Erkunder", schwere: b.schwere, stelle: [...new Set((b.stellen || []).map((s) => String(s.text || "").slice(0, 28)).filter(Boolean))].slice(0, 3).join(", ") || b.art, problem: b.text, vorschlag: b.vorschlag, belege: (b.stellen || []).length || 1 });
  for (const b of personen) alle.push({ quelle: "Testpersonen", schwere: b.schwere || "mittel", stelle: b.stelle || b.art, problem: b.text, vorschlag: b.vorschlag || "", belege: 1 });
  const gesehen = new Set();
  const eindeutig = alle.filter((x) => { const k = `${x.quelle}|${x.problem}`.toLowerCase().slice(0, 90); if (gesehen.has(k)) return false; gesehen.add(k); return true; });
  return eindeutig.sort((a, b) => RANG[a.schwere] - RANG[b.schwere] || b.belege - a.belege).slice(0, max);
}

/** Gesamtnote 0–100 aus Marktposition und Schwachstellen (Orientierung, keine Messung). */
export function gesamtnote(markt, stellen) {
  const basis = markt.gegenGut.quote == null ? 50 : Math.round(markt.gegenGut.quote * 80 + (markt.gegenSchwach.quote ?? 0.5) * 20);
  const abzug = stellen.reduce((s, x) => s + (x.schwere === "hoch" ? 4 : x.schwere === "mittel" ? 2 : 0.5), 0);
  return Math.max(0, Math.min(100, Math.round(basis - Math.min(abzug, 25))));
}

export function berichtMarkdown({ app, ziel, markt, stellen, note, erkunderBildschirme = 0, referenzen = 0, grenzen = [] }) {
  const pr = (x) => (x == null ? "–" : `${Math.round(x * 100)} %`);
  const z = [`# LeifUI Gesamtbericht: ${app}`, "", `Designziel: ${ziel}`, "", `**Gesamtnote ${note} von 100** (Orientierung aus Marktposition und Schwachstellen, keine Messung).`, "", "## Marktposition", "",
    `Verglichen mit ${referenzen} Referenz-Apps (je Paar zwei Läufe, Reihenfolge vertauscht):`, "", `- gegen gute Apps: ${pr(markt.gegenGut.quote)} Siege (${markt.gegenGut.entschieden} von ${markt.gegenGut.paare} Paaren entschieden)`, `- gegen schwache Apps: ${pr(markt.gegenSchwach.quote)} Siege (${markt.gegenSchwach.entschieden} von ${markt.gegenSchwach.paare})`, `- Einordnung: **${markt.stufe}**`];
  if (markt.hinweis) z.push("", `> ${markt.hinweis}`);
  z.push("", "## Schwachstellen und Vorschläge", "");
  if (!stellen.length) z.push("Keine Schwachstellen gefunden.");
  stellen.forEach((s, i) => z.push(`${i + 1}. **[${s.schwere}] ${s.stelle}** (${s.quelle}${s.belege > 1 ? `, ${s.belege}×` : ""})  \n   Problem: ${s.problem}  \n   Vorschlag: ${s.vorschlag || "–"}`));
  if (erkunderBildschirme) z.push("", `Der Erkunder hat ${erkunderBildschirme} Bildschirm(e) durchgeklickt.`);
  z.push("", "## Grenzen", "", ...[...grenzen, "Der Juror ist ein Sprachmodell mit Rubrik; gemessen auf Marktpaaren (siehe TRAINING-KONZEPT.md), nicht auf deiner App.", "Das Urteil über Geschmack bleibt beim Menschen."].map((g) => `- ${g}`));
  return z.join("\n");
}

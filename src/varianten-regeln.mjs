// LeifUI Varianten-Rennen – reine Logik: Paarungen planen, Rangliste aus Paarurteilen bilden, Hinweise je Variante sammeln.

/** Paarungen für n Varianten: bis 6 alle gegen alle, darüber je Variante k Gegner (gleichmäßig, wiederholbar). */
export function paarungen(n, { gegner = 4, seed = 7 } = {}) {
  const alle = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) alle.push([i, j]);
  if (n <= 6 || gegner >= n - 1) return alle;
  let z = seed; const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
  const grad = Array(n).fill(0), gewaehlt = [];
  const gemischt = alle.map((p) => [zufall(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  for (const [i, j] of gemischt) if (grad[i] < gegner && grad[j] < gegner) { gewaehlt.push([i, j]); grad[i]++; grad[j]++; }
  return gewaehlt;
}

/**
 * Bradley-Terry-Stärke (MM-Algorithmus nach Hunter 2004 mit schwacher Glättung):
 * berechnet aus paarweisen Siegen eine global konsistente Stärke (0–100) – besonders wichtig bei
 * 10–20 Varianten, wo nicht jeder gegen jeden spielt (Siege gegen starke Gegner zählen mehr).
 */
export function bradleyTerry(n, ergebnisse, { schritte = 60, glaettung = 0.25 } = {}) {
  if (n <= 0) return [];
  const w = Array.from({ length: n }, () => Array(n).fill(0));
  for (const { a, b, urteil } of ergebnisse) {
    if (a === b || a < 0 || b < 0 || a >= n || b >= n) continue;
    if (urteil === "erste") w[a][b] += 1;
    else if (urteil === "zweite") w[b][a] += 1;
    else { w[a][b] += 0.5; w[b][a] += 0.5; }
  }
  const p = Array(n).fill(1);
  for (let s = 0; s < schritte; s++) {
    const neu = Array(n).fill(1);
    for (let i = 0; i < n; i++) {
      let siege = glaettung, nenner = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const spiele = w[i][j] + w[j][i];
        siege += w[i][j];
        if (spiele > 0) nenner += spiele / (p[i] + p[j]);
      }
      nenner += glaettung * (n > 1 ? 1 / (p[i] + 1) : 1);
      neu[i] = nenner > 0 ? siege / nenner : 1;
    }
    const geo = Math.exp(neu.reduce((s, x) => s + Math.log(Math.max(x, 1e-9)), 0) / n);
    for (let i = 0; i < n; i++) p[i] = neu[i] / geo;
  }
  const logs = p.map((x) => Math.log(Math.max(x, 1e-9)));
  const min = Math.min(...logs), max = Math.max(...logs);
  return logs.map((l) => (max - min < 1e-6 ? 50 : Math.round(((l - min) / (max - min)) * 100)));
}

/** Rangliste: Bradley-Terry-Stärke und Siegquote (gleich/unsicher = halber Punkt); Gleichstand nach Quote und Direktvergleich. */
export function rangliste(namen, ergebnisse) {
  const p = namen.map((name) => ({ name, punkte: 0, spiele: 0, siege: 0, niederlagen: 0, unsicher: 0 }));
  const direkt = new Map();
  for (const { a, b, urteil } of ergebnisse) {
    const A = p[a], B = p[b]; A.spiele++; B.spiele++;
    if (urteil === "erste") { A.punkte += 1; A.siege++; B.niederlagen++; direkt.set(`${a}>${b}`, 1); }
    else if (urteil === "zweite") { B.punkte += 1; B.siege++; A.niederlagen++; direkt.set(`${b}>${a}`, 1); }
    else { A.punkte += 0.5; B.punkte += 0.5; if (urteil === "unsicher") { A.unsicher++; B.unsicher++; } }
  }
  const bt = bradleyTerry(namen.length, ergebnisse);
  const quote = (x) => (x.spiele ? x.punkte / x.spiele : 0);
  return p.map((x, i) => ({ ...x, index: i, quote: quote(x), staerke: bt[i] }))
    .sort((x, y) => y.staerke - x.staerke || y.quote - x.quote || (direkt.get(`${y.index}>${x.index}`) ? 1 : direkt.get(`${x.index}>${y.index}`) ? -1 : 0))
    .map((x, i) => ({ ...x, platz: i + 1 }));
}

/** Hinweise je Variante aus den Läufen sammeln. Lauf 1: A = erste, B = zweite; Lauf 2: A = zweite, B = erste. */
export function hinweiseJeVariante(namen, ergebnisse, max = 4) {
  const m = new Map(namen.map((n) => [n, []]));
  for (const { a, b, l1, l2 } of ergebnisse) {
    for (const h of l1?.hinweise || []) m.get(namen[h.bild === "A" ? a : b])?.push(h);
    for (const h of l2?.hinweise || []) m.get(namen[h.bild === "A" ? b : a])?.push(h);
  }
  for (const [k, l] of m) { const gesehen = new Set(); m.set(k, l.filter((h) => { const s = `${h.stelle}|${h.problem}`.toLowerCase(); if (gesehen.has(s)) return false; gesehen.add(s); return true; }).slice(0, max)); }
  return m;
}

/** Markdown-Bericht der Rangliste. */
export function rennenBericht(rang, hinweise, { ziel, paare }) {
  const z = ["# LeifUI Varianten-Rennen", "", `Designziel: ${ziel}`, `Paarungen: ${paare} (je Paar zwei Läufe, Reihenfolge vertauscht, Bradley-Terry-Rangliste)`, "", "| Platz | Variante | Stärke | Quote | Siege | Niederlagen | Unsicher |", "|---:|---|---:|---:|---:|---:|---:|"];
  for (const r of rang) z.push(`| ${r.platz} | ${r.name} | ${r.staerke ?? "–"} | ${(r.quote * 100).toFixed(0)} % | ${r.siege} | ${r.niederlagen} | ${r.unsicher} |`);
  z.push("", "## Hinweise je Variante", "");
  for (const r of rang) { z.push(`### ${r.platz}. ${r.name}`); const h = hinweise.get(r.name) || []; if (!h.length) z.push("- keine"); for (const x of h) z.push(`- **${x.stelle}**: ${x.problem} → ${x.vorschlag}`); z.push(""); }
  z.push("Die Auswahl trifft der Mensch; LeifUI ordnet nur ein.");
  return z.join("\n");
}

#!/usr/bin/env node
// LeifUI – Phase 1: Wie gut stimmen Bewerter mit deinen Paarurteilen überein?
//
//   node leifui/src/gold-auswerten.mjs [urteile.json] [--ausgabe werkzeuge/berichte/gold]
//
// Liest paare.json (gold-erzeugen.mjs), urteile.json (Seite urteilen.html, „Urteile speichern“) und
// optional uiclip.json ({ "<design>": 0..1 }). Bewerter: heutiger Punktwert, UIClip (falls vorhanden),
// Zufall (50 %). Paare mit „gleich“ zählen nicht; Gleichstand des Bewerters zählt als halber Treffer.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { projektWurzel } from "./orte.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const ausgabe = path.resolve(projektWurzel(), arg("ausgabe", "werkzeuge/berichte/gold"));
const urteileDatei = process.argv.slice(2).find((a, i, l) => !a.startsWith("--") && l[i - 1] !== "--ausgabe") || path.join(ausgabe, "urteile.json");
const lesen = async (d) => JSON.parse(await readFile(d, "utf8"));
const paare = await lesen(path.join(ausgabe, "paare.json"));
const roh = await lesen(urteileDatei);
const urteile = Array.isArray(roh) ? roh : roh.urteile || [];
const meldungen = Array.isArray(roh) ? [] : roh.meldungen || [];
const daten = Object.fromEntries((await lesen(path.join(ausgabe, "daten.json"))).map((d) => [d.design, d]));
const uiclip = await lesen(path.join(ausgabe, "uiclip.json")).catch(() => null);

// Gemeldete Bilder (leer, Cookie-Hinweis …) und automatisch erkannte Probleme: Paare mit diesen Seiten zählen nicht.
const schlecht = new Set([...meldungen.map((m) => m.name), ...Object.values(daten).filter((d) => d.leer).map((d) => d.design)]);
const urteil = new Map(urteile.filter((u) => !schlecht.has(u.a) && !schlecht.has(u.b)).map((u) => [u.id, u.urteil]));
const ausgelassen = urteile.length - urteil.size;
const mensch = paare.filter((p) => ["A", "B"].includes(urteil.get(p.id)));
const gleich = paare.filter((p) => urteil.get(p.id) === "gleich").length;

function treffer(wert) {
  let ok = 0, n = 0, gleichstand = 0;
  for (const p of mensch) {
    const a = wert(p.a), b = wert(p.b);
    if (a == null || b == null) continue;
    n++;
    if (a === b) { gleichstand++; ok += 0.5; continue; }
    ok += (a > b ? "A" : "B") === urteil.get(p.id) ? 1 : 0;
  }
  return { n, quote: n ? ok / n : null, gleichstand };
}
// Standardfehler der Trefferquote (Normalnäherung): bei 50 Paaren etwa ±7 Prozentpunkte.
const unsicher = (q, n) => (n ? Math.sqrt((q * (1 - q)) / n) * 1.96 : null);

// Marktvergleich: Vorannahme „gut“/„schwach“ aus daten.json (gold-apps.mjs).
const ruf = Object.fromEntries(Object.entries(daten).filter(([, d]) => d.gruppe).map(([k, d]) => [k, d.gruppe === "gut" ? 1 : 0]));
const hatRuf = Object.keys(ruf).length > 0;
// Ohne dein Urteil: stimmen Punktwert und UIClip mit dem Ruf überein? (alle Paare gut gegen schwach)
const gutSchwach = [];
if (hatRuf) for (const g of Object.keys(ruf).filter((k) => ruf[k] === 1)) for (const s of Object.keys(ruf).filter((k) => ruf[k] === 0)) gutSchwach.push([g, s]);
const gegenRuf = (wert) => { let ok = 0, n = 0, gl = 0; for (const [g, s] of gutSchwach) { const a = wert(g), b = wert(s); if (a == null || b == null) continue; n++; if (a === b) { gl++; ok += 0.5; } else ok += a > b ? 1 : 0; } return { n, quote: n ? ok / n : null, gleichstand: gl }; };

const zeilen = [["Heutiger Punktwert (Live-Tester)", treffer((d) => daten[d]?.punkte)]];
if (uiclip) zeilen.push(["UIClip (gelerntes Modell)", treffer((d) => uiclip[d])]);
if (hatRuf) zeilen.push(["Ruf (gut/schwach) gegen dein Urteil", treffer((d) => ruf[d])]);
// Verteilung der Urteile: Gibt es überhaupt eine Rangfolge der Designs?
const siege = {};
for (const p of mensch) { const g = urteil.get(p.id) === "A" ? p.a : p.b; siege[g] = (siege[g] || 0) + 1; }
const rang = Object.entries(siege).sort((x, y) => y[1] - x[1]);

const pr = (x) => (x == null ? "–" : `${(x * 100).toFixed(0)} %`);
const text = [
  `# Phase 1: Auswertung (${new Date().toISOString().slice(0, 10)})`,
  "",
  `${urteile.length} Urteile, davon ${mensch.length} mit Sieger, ${gleich} „gleich“, ${ausgelassen} wegen gemeldeter Bildfehler ausgelassen. Paare ohne Sieger zählen nicht.`,
  ...(meldungen.length ? ["", "Gemeldete Probleme:", ...meldungen.map((m) => `- Paar ${m.paar}, ${m.name}: ${m.art}${m.notiz ? " – " + m.notiz : ""}`)] : []),
  "",
  "| Bewerter | Paare | Trefferquote | ± (95 %) | Gleichstand |",
  "|---|---:|---:|---:|---:|",
  ...zeilen.map(([name, t]) => `| ${name} | ${t.n} | ${pr(t.quote)} | ${t.quote == null ? "–" : "±" + (unsicher(t.quote, t.n) * 100).toFixed(0) + " Pp"} | ${t.gleichstand} |`),
  `| Zufall | – | 50 % | – | – |`,
  "",
  ...(hatRuf ? ["", `Ohne dein Urteil, alle ${gutSchwach.length} Paare „gut gegen schwach“ (Vorannahme als Maßstab):`, "", "| Bewerter | Paare | stimmt mit dem Ruf überein | Gleichstand |", "|---|---:|---:|---:|", ...[["Heutiger Punktwert", (d) => daten[d]?.punkte], ...(uiclip ? [["UIClip", (d) => uiclip[d]]] : [])].map(([n, w]) => { const t = gegenRuf(w); return `| ${n} | ${t.n} | ${pr(t.quote)} | ${t.gleichstand} |`; })] : []),
  "",
  "Siege je Design nach deinen Urteilen: " + (rang.map(([d, n]) => `${d} ${n}`).join(", ") || "–"),
  "",
  "Lesart: Liegt die Trefferquote nicht deutlich über 50 % (mehr als die ±-Spanne), trägt der Bewerter nichts zu deinem Geschmack bei. ≥ 80 % wäre das Ziel aus dem Konzept. Wo der Punktwert oft Gleichstand zeigt, unterscheidet er die Designs gar nicht.",
].join("\n");
await writeFile(path.join(ausgabe, "auswertung.md"), text);
console.log(text);

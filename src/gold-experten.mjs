#!/usr/bin/env node
// LeifUI – Expertenurteile als Goldset: App Breakdown bewertet Apps mit Design-Punkten (1–10). Die Datei
// app_breakdown_reviews.sql (vom Nutzer, 13.12.2026) wird zu daten/gold-experten.json (nur Name, Punkte, Episode, Adresse);
// die Texte bleiben lokal im Berichtsordner. Zu jeder App werden die ersten drei öffentlichen App-Store-Bilder (iTunes-Lookup,
// kein Konto) zu einem Bild zusammengesetzt. Achtung: App-Store-Bilder sind Werbebilder, nicht der echte Bildschirm.
//   node leifui/src/gold-experten.mjs <app_breakdown_reviews.sql> [--ausgabe werkzeuge/berichte/experten]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { projektWurzel, DATEN, PAKET } from "./orte.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const quelle = process.argv.slice(2).find((a, i, l) => !a.startsWith("--") && l[i - 1] !== "--ausgabe");
const ausgabe = path.resolve(projektWurzel(), arg("ausgabe", "werkzeuge/berichte/experten"));
// App-Store-Nummern, einmal von Hand geprüft (Name, Anbieter, Kategorie stimmen mit der Rezension überein).
const STORE = { "Touch Time": 6753721487, "Grug": 6751649802, "The Outsiders": 6751584800, "FocusFlight": 6648771147, "Stoic": 1312926037, "Cat Collector": 6783591388, "Drylendar": 6756030804 };

const sql = await readFile(quelle, "utf8");
const eintraege = [];
const re = /\(\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*(\d+),\s*'([^']*)',\s*([\d.]+),\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)'\s*\)/g;
for (const m of sql.matchAll(re)) eintraege.push({ name: m[1].replace(/''/g, "'"), kategorie: m[2], episode: Number(m[3]), url: m[4], punkte: Number(m[5]), label: m[6], zusammenfassung: m[7], staerken: m[8], schwaechen: m[9] });
if (!eintraege.length) throw new Error("Keine Rezensionen gefunden");
await mkdir(path.join(ausgabe, "bilder"), { recursive: true });
await writeFile(path.join(ausgabe, "rezensionen.json"), JSON.stringify(eintraege, null, 2)); // lokal, mit Texten
await writeFile(path.join(DATEN, "gold-experten.json"), JSON.stringify({ quelle: "App Breakdown (YouTube-Kanal), Design-Punkte 1–10, Auswahl durch den Nutzer", hinweis: "Nur Name, Punkte, Episode und Adresse; Texte der Rezensionen nicht im Repo.", apps: eintraege.map(({ name, kategorie, episode, url, punkte, label }) => ({ name, kategorie, episode, url, punkte, label, appStoreId: STORE[name] ?? null })) }, null, 2));

const py = path.join(PAKET, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const daten = [];
for (const e of eintraege) {
  const id = STORE[e.name]; if (!id) { console.log(`${e.name}: keine App-Store-Nummer`); continue; }
  const antwort = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=us`).then((r) => r.json());
  const urls = (antwort.results?.[0]?.screenshotUrls || []).slice(0, 3);
  const teile = [];
  for (const [i, u] of urls.entries()) {
    const klein = u.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/, "/392x696bb.png");
    const bild = Buffer.from(await (await fetch(klein)).arrayBuffer());
    const d = path.join(ausgabe, "bilder", `${e.name.replace(/\W+/g, "-").toLowerCase()}-${i + 1}.png`);
    await writeFile(d, bild); teile.push(d);
  }
  const ziel = path.join(ausgabe, "bilder", `${e.name.replace(/\W+/g, "-").toLowerCase()}.png`);
  const r = spawnSync(py, ["-c", "import sys;from PIL import Image;b=[Image.open(p).convert('RGB') for p in sys.argv[2:]];h=min(i.height for i in b);b=[i.resize((int(i.width*h/i.height),h)) for i in b];c=Image.new('RGB',(sum(i.width for i in b),h),'white');x=0\nfor i in b:\n c.paste(i,(x,0));x+=i.width\nc.save(sys.argv[1])", ziel, ...teile], { encoding: "utf8" });
  if (r.status !== 0) { console.log(`${e.name}: Zusammensetzen fehlgeschlagen ${r.stderr.slice(-200)}`); continue; }
  daten.push({ design: e.name, gruppe: e.punkte >= 8.5 ? "gut" : "solide", punkte: e.punkte, bild: `bilder/${path.basename(ziel)}`, store: id, bilder: teile.length });
  console.log(`${e.name.padEnd(14)} ${e.punkte}  ${teile.length} Bilder`);
}
await writeFile(path.join(ausgabe, "daten.json"), JSON.stringify(daten, null, 2));
console.log(`\n${daten.length} Apps. Bilder: ${path.join(ausgabe, "bilder")}`);

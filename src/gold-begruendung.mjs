#!/usr/bin/env node
// LeifUI – Begründungen zu Paarurteilen sammeln (Rubrik für den KI-Juror, TRAINING-KONZEPT.md).
//   node leifui/src/gold-begruendung.mjs <urteile.json> [--ausgabe werkzeuge/berichte/gold-apps] [--anzahl 10]
// Wählt Paare, bei denen dein Urteil dem Ruf (gut/schwach) oder UIClip widerspricht, plus einige eindeutige, und baut
// begruendung.html: Bilder, deine Wahl, ein Textfeld je Paar, „Begründungen speichern“ → begruendungen.json.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { projektWurzel } from "./orte.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const ausgabe = path.resolve(projektWurzel(), arg("ausgabe", "werkzeuge/berichte/gold-apps"));
const anzahl = Number(arg("anzahl", 10));
const urteileDatei = process.argv.slice(2).find((a, i, l) => !a.startsWith("--") && l[i - 1] !== "--ausgabe" && l[i - 1] !== "--anzahl");
const lesen = async (d) => JSON.parse(await readFile(d, "utf8"));
const roh = await lesen(urteileDatei);
const urteile = Array.isArray(roh) ? roh : roh.urteile;
const paare = await lesen(path.join(ausgabe, "paare.json"));
const daten = Object.fromEntries((await lesen(path.join(ausgabe, "daten.json"))).map((d) => [d.design, d]));
const uiclip = await lesen(path.join(ausgabe, "uiclip.json")).catch(() => ({}));
const urteil = new Map(urteile.map((u) => [u.id, u.urteil]));

const kand = [];
for (const p of paare) {
  const u = urteil.get(p.id); if (u !== "A" && u !== "B") continue;
  const sieger = u === "A" ? p.a : p.b, verlierer = u === "A" ? p.b : p.a;
  const gegenRuf = daten[sieger].gruppe === "schwach" && daten[verlierer].gruppe === "gut";
  const gegenUiclip = uiclip[sieger] != null && uiclip[verlierer] != null && uiclip[sieger] < uiclip[verlierer];
  const gegenPunkte = daten[sieger].punkte != null && daten[verlierer].punkte != null && daten[sieger].punkte < daten[verlierer].punkte;
  kand.push({ p, u, sieger, verlierer, wert: (gegenRuf ? 3 : 0) + (gegenUiclip ? 2 : 0) + (gegenPunkte ? 1 : 0), gegenRuf, gegenUiclip, gegenPunkte });
}
// Überraschendste zuerst, dabei jede Seite höchstens zweimal, damit die Auswahl vielfältig bleibt.
kand.sort((a, b) => b.wert - a.wert || a.p.id - b.p.id);
const benutzt = {}; const wahl = [];
for (const k of kand) { if (wahl.length >= anzahl) break; if ((benutzt[k.sieger] || 0) >= 2 || (benutzt[k.verlierer] || 0) >= 2) continue; wahl.push(k); benutzt[k.sieger] = (benutzt[k.sieger] || 0) + 1; benutzt[k.verlierer] = (benutzt[k.verlierer] || 0) + 1; }
wahl.sort((a, b) => a.p.id - b.p.id);

const eintraege = wahl.map((k) => ({ id: k.p.id, a: k.p.a, b: k.p.b, bildA: k.p.bildA, bildB: k.p.bildB, wahl: k.u }));
const html = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LeifUI – Warum?</title>
<style>
body{font:16px system-ui,sans-serif;margin:0;background:#f4f4f2;color:#111}
header{padding:12px 16px;background:#fff;border-bottom:1px solid #ddd;position:sticky;top:0;z-index:2}
.paar{margin:20px auto;max-width:900px;background:#fff;border-radius:14px;padding:16px;box-shadow:0 1px 4px #0002}
.bilder{display:flex;gap:16px;justify-content:center}
figure{margin:0;text-align:center;flex:1}
figure img{width:100%;max-height:60vh;object-fit:contain;border:4px solid transparent;border-radius:10px;background:#eee}
figure.sieger img{border-color:#0a7d3c}
figcaption{margin-top:6px;font-weight:600}
figure.sieger figcaption::after{content:" ← deine Wahl";color:#0a7d3c}
textarea{width:100%;box-sizing:border-box;margin-top:12px;font:inherit;padding:8px;border:2px solid #111;border-radius:8px;min-height:60px}
button{font:inherit;padding:10px 18px;border:2px solid #111;border-radius:10px;background:#111;color:#fff;cursor:pointer}
small{color:#555}
</style>
<header><b>Warum hast du dich so entschieden? Ein Satz pro Paar reicht.</b><br><small>Grün umrandet ist deine Wahl. Was hat den Ausschlag gegeben (Klarheit, Ruhe, Dichte, Farben, Lesbarkeit, …)? Leer lassen, wenn du es nicht weißt. <span id="stand"></span></small>
<button onclick="speichern()" style="margin-top:8px">Begründungen speichern (begruendungen.json)</button></header>
<main id="liste"></main>
<script>
const paare=${JSON.stringify(eintraege)};
const gespeichert=JSON.parse(localStorage.getItem("leifui_begruendung")||"{}");
const liste=document.getElementById("liste");
for(const p of paare){const d=document.createElement("div");d.className="paar";
d.innerHTML='<div class="bilder"><figure class="'+(p.wahl==="A"?"sieger":"")+'"><img src="'+p.bildA+'" alt="A"><figcaption>A</figcaption></figure><figure class="'+(p.wahl==="B"?"sieger":"")+'"><img src="'+p.bildB+'" alt="B"><figcaption>B</figcaption></figure></div><textarea id="t'+p.id+'" placeholder="Warum?"></textarea>';
liste.appendChild(d);const t=d.querySelector("textarea");t.value=gespeichert[p.id]||"";t.oninput=()=>{gespeichert[p.id]=t.value;localStorage.setItem("leifui_begruendung",JSON.stringify(gespeichert));zaehle();};}
function zaehle(){document.getElementById("stand").textContent=Object.values(gespeichert).filter(x=>x.trim()).length+" von "+paare.length+" begründet.";}
function speichern(){const d=paare.map(p=>({id:p.id,a:p.a,b:p.b,wahl:p.wahl,grund:(gespeichert[p.id]||"").trim()}));
const l=document.createElement("a");l.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:"application/json"}));l.download="begruendungen.json";l.click();}
zaehle();
</script></html>`;
await writeFile(path.join(ausgabe, "begruendung.html"), html);
console.log(`${wahl.length} Paare: ${wahl.map((k) => `${k.p.id} ${k.sieger}>${k.verlierer}${k.gegenRuf ? " (gegen Ruf)" : ""}${k.gegenUiclip ? " (gegen UIClip)" : ""}`).join("; ")}`);

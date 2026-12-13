#!/usr/bin/env node
// LeifUI Varianten-Rennen: 10 oder 20 Entwürfe (Bilder oder Adressen) bewerten und einordnen; der Mensch wählt dann.
//   leifui varianten <ordner-mit-png> | --urls a,b,c   [--ziel "…"] [--gegner 4] [--parallel 4] [--ausgabe ordner]
import { mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { berichtBasis, browserPfad } from "./orte.mjs";
import { jurorVergleich, rubrikLaden } from "./juror.mjs";
import { zielProfilAufloesen } from "./ziele.mjs";
import { rubrikFuerZiel } from "./ziele-regeln.mjs";
import { paarungen, rangliste, hinweiseJeVariante, rennenBericht } from "./varianten-regeln.mjs";

/** @param {{name:string, bild:string}[]} varianten */
export async function rennen(varianten, { ziel = "klar verständlich und einfach zu bedienen", zielprofil = null, rubrikName = "rubrik", gegner = 4, parallel = 4, modell = "sonnet", anbieter = process.env.LEIFUI_ANBIETER || "claude", protokoll = () => {} } = {}) {
  const profil = zielprofil ? (typeof zielprofil === "string" ? await zielProfilAufloesen(zielprofil) : zielprofil) : null;
  const rubrik = rubrikFuerZiel(await rubrikLaden(rubrikName), profil);
  const zielText = ziel || profil?.beschreibung || "klar verständlich und einfach zu bedienen";
  const namen = varianten.map((v) => v.name);
  const paare = paarungen(varianten.length, { gegner });
  const ergebnisse = []; let naechste = 0;
  await Promise.all(Array.from({ length: parallel }, async () => {
    while (naechste < paare.length) {
      const [a, b] = paare[naechste++];
      try { const r = await jurorVergleich(varianten[a].bild, varianten[b].bild, { ziel: zielText, rubrik, modell, anbieter }); ergebnisse.push({ a, b, ...r }); protokoll(`${namen[a]} / ${namen[b]} → ${r.urteil}`); }
      catch (e) { protokoll(`FEHLER ${namen[a]} / ${namen[b]}: ${e.message.split("\n")[0]}`); }
    }
  }));
  const rang = rangliste(namen, ergebnisse);
  const hinweise = hinweiseJeVariante(namen, ergebnisse);
  return { ziel: zielText, zielprofil: profil?.id || null, paare: paare.length, ergebnisse, rang, hinweise, bericht: rennenBericht(rang, hinweise, { ziel: zielText, paare: paare.length }) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 && !process.argv[i + 1]?.startsWith("--") ? process.argv[i + 1] : std; };
  const ausgabe = path.resolve(arg("ausgabe", path.join(berichtBasis(), "varianten")));
  await mkdir(path.join(ausgabe, "bilder"), { recursive: true });
  let varianten = [];
  const ordner = process.argv.slice(2).find((a, i, l) => !a.startsWith("--") && !["--ziel", "--zielprofil", "--rubrik", "--gegner", "--parallel", "--ausgabe", "--urls", "--modell", "--anbieter"].includes(l[i - 1]));
  if (ordner) varianten = (await readdir(ordner)).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort().map((f) => ({ name: f.replace(/\.[^.]+$/, ""), bild: path.join(ordner, f) }));
  else if (arg("urls", null)) {
    const { chromium } = await import("@playwright/test");
    const browser = await chromium.launch(browserPfad() ? { executablePath: browserPfad() } : { channel: "chrome" }).catch(() => chromium.launch());
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true })).newPage();
    for (const [i, u] of arg("urls").split(",").entries()) { const d = path.join(ausgabe, "bilder", `variante-${i + 1}.png`); await page.goto(u.trim(), { waitUntil: "load", timeout: 30000 }).catch(() => {}); await page.waitForTimeout(800); await page.screenshot({ path: d }); varianten.push({ name: u.trim(), bild: d }); }
    await browser.close();
  } else { console.error("Aufruf: leifui varianten <ordner> | --urls a,b,c"); process.exit(2); }
  if (varianten.length < 2) { console.error("Mindestens zwei Varianten nötig."); process.exit(2); }
  const e = await rennen(varianten, { ziel: arg("ziel", undefined), zielprofil: arg("zielprofil", undefined), rubrikName: arg("rubrik", "rubrik"), gegner: Number(arg("gegner", 4)), parallel: Number(arg("parallel", 4)), modell: arg("modell", "sonnet"), anbieter: arg("anbieter", process.env.LEIFUI_ANBIETER || "claude"), protokoll: (t) => console.log(t) });
  await writeFile(path.join(ausgabe, "rennen.md"), e.bericht);
  await writeFile(path.join(ausgabe, "rennen.json"), JSON.stringify({ ziel: e.ziel, rang: e.rang, ergebnisse: e.ergebnisse.map(({ a, b, urteil }) => ({ a: varianten[a].name, b: varianten[b].name, urteil })), hinweise: Object.fromEntries(e.hinweise) }, null, 2));
  console.log(`\n${e.rang.slice(0, 5).map((r) => `${r.platz}. ${r.name} (${(r.quote * 100).toFixed(0)} %)`).join("\n")}\nBericht: ${path.join(ausgabe, "rennen.md")}`);
}

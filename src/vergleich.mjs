#!/usr/bin/env node
// LeifUI Vergleich – dieselben Kernaufgaben in frei zugänglichen Web-Apps messen und neben die eigene App stellen.
//
//   leifui vergleich [--apps super-productivity,todomvc-react] [--aufgaben aufgabe-anlegen,…]
//                    [--eigene kennzahlen.json --name Leifplanner] [--geraet handy] [--ausgabe ordner]
//
// Gemessen wird nur der Idealweg (kürzester Weg eines Kenners) mit dem Bedien-Rekorder; je App und Aufgabe
// ein frischer Browser-Kontext (leerer Speicher, Oberfläche auf Deutsch). Die eigene App kommt aus ihrem
// Bedienbarkeits-Bericht (kennzahlen.json), damit sie mit ihrem eigenen Testaufbau gemessen bleibt.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { bedienRekorder, kontextFuer } from "./bedienung-browser.mjs";
import { kennzahlen } from "./bedienung-regeln.mjs";
import { berichtBasis, browserPfad, playwrightModul } from "./orte.mjs";
import { VERGLEICH_APPS, VERGLEICH_AUFGABEN, vergleichHosts } from "./vergleich-apps.mjs";
import { laeufeAusBericht, vergleichMd } from "./vergleich-regeln.mjs";

/** Misst eine Aufgabe in einer App. Gibt { kennzahlen, protokoll } oder wirft mit verständlichem Grund. */
export async function messeAufgabe(browser, app, aufgabeId, { geraet = "handy", hand = "rechts", warteMs = 600 } = {}) {
  const def = app.aufgaben[aufgabeId];
  if (!def) throw new Error(`${app.name} kennt die Aufgabe „${aufgabeId}“ nicht.`);
  const kontext = await browser.newContext({ ...kontextFuer(geraet), locale: "de-DE", timezoneId: "Europe/Berlin" });
  try {
    const page = await kontext.newPage();
    await page.goto(app.url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await app.bereit(page);
    if (def.vorbereiten) await def.vorbereiten(page);
    const r = await bedienRekorder(page, { geraet, hand, warteMs });
    await def.wege.ideal(r, page);
    if (!(await def.erfolg(page))) throw new Error("Erfolgskriterium nicht erreicht (Weg passt nicht mehr zur App).");
    const protokoll = r.protokoll();
    return { kennzahlen: kennzahlen(protokoll, { geraet, hand }), protokoll };
  } finally {
    await kontext.close().catch(() => {});
  }
}

/** Alle gewählten Apps × Aufgaben; Fehler einer App halten die anderen nicht auf. */
export async function vergleiche({ apps = VERGLEICH_APPS, aufgaben = Object.keys(VERGLEICH_AUFGABEN), geraet = "handy", browser, log = () => {} } = {}) {
  const laeufe = [];
  for (const app of apps) {
    for (const aufgabe of aufgaben) {
      if (!app.aufgaben[aufgabe]) continue;
      const meta = { id: app.id, name: app.name, url: app.url };
      try {
        const { kennzahlen: k, protokoll } = await messeAufgabe(browser, app, aufgabe, { geraet });
        laeufe.push({ app: meta, aufgabe, kennzahlen: k, protokoll, ...(app.aufgaben[aufgabe].hinweis ? { hinweis: app.aufgaben[aufgabe].hinweis } : {}) });
        log(`✓ ${app.name} · ${aufgabe}: ${k.taps} Taps, ${k.klmSekunden} s`);
      } catch (e) {
        const grund = String(e?.message || e).split("\n")[0];
        laeufe.push({ app: meta, aufgabe, fehler: grund });
        log(`✗ ${app.name} · ${aufgabe}: ${grund}`);
      }
    }
  }
  return laeufe;
}

const liste = (s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : null);

async function main() {
  const { values: o } = parseArgs({
    options: {
      apps: { type: "string" }, aufgaben: { type: "string" }, eigene: { type: "string" }, name: { type: "string", default: "Eigene App" },
      geraet: { type: "string", default: "handy" }, ausgabe: { type: "string" }, hosts: { type: "boolean" }, hilfe: { type: "boolean", short: "h" },
    },
  });
  if (o.hilfe) {
    console.log(`leifui vergleich – Kernaufgaben in frei zugänglichen Web-Apps messen\n\nApps: ${VERGLEICH_APPS.map((a) => a.id).join(", ")}\nAufgaben: ${Object.keys(VERGLEICH_AUFGABEN).join(", ")}\n\n  --apps a,b        nur diese Apps\n  --aufgaben a,b    nur diese Aufgaben\n  --eigene datei    kennzahlen.json der eigenen App (aus dem Bedienbarkeits-Lauf)\n  --name text       Name der eigenen App im Bericht\n  --geraet id       Gerät aus GERAETE_MM (Standard handy)\n  --ausgabe ordner  Berichtsordner (Standard <berichte>/vergleich)\n  --hosts           nur nötige Hosts für die Netzfreigabe ausgeben`);
    return;
  }
  const wahlApps = liste(o.apps);
  const apps = wahlApps ? VERGLEICH_APPS.filter((a) => wahlApps.includes(a.id)) : VERGLEICH_APPS;
  if (wahlApps && apps.length !== wahlApps.length) throw new Error(`Unbekannte App. Bekannt: ${VERGLEICH_APPS.map((a) => a.id).join(", ")}`);
  if (o.hosts) { console.log(vergleichHosts(apps).join("\n")); return; }
  const aufgaben = liste(o.aufgaben) || Object.keys(VERGLEICH_AUFGABEN);
  const unbekannt = aufgaben.filter((a) => !VERGLEICH_AUFGABEN[a]);
  if (unbekannt.length) throw new Error(`Unbekannte Aufgabe: ${unbekannt.join(", ")}`);

  const { chromium } = await import(playwrightModul() || "@playwright/test");
  const browser = await chromium.launch(browserPfad() ? { executablePath: browserPfad() } : { channel: "chrome" }).catch(() => chromium.launch());
  let laeufe;
  try {
    laeufe = await vergleiche({ apps, aufgaben, geraet: o.geraet, browser, log: (t) => console.log(t) });
  } finally {
    await browser.close();
  }
  if (o.eigene) {
    const bericht = JSON.parse(readFileSync(path.resolve(o.eigene), "utf8"));
    const eigene = laeufeAusBericht(bericht, { id: "eigene", name: o.name, eigene: true }).filter((l) => aufgaben.includes(l.aufgabe));
    laeufe = [...eigene, ...laeufe];
  }
  const ordner = path.resolve(o.ausgabe || path.join(berichtBasis(), "vergleich"));
  mkdirSync(ordner, { recursive: true });
  const aufgabenText = Object.fromEntries(Object.entries(VERGLEICH_AUFGABEN).map(([id, a]) => [id, a.ziel]));
  writeFileSync(path.join(ordner, "bericht.md"), vergleichMd(laeufe, { geraet: o.geraet, aufgabenText }));
  writeFileSync(path.join(ordner, "vergleich.json"), `${JSON.stringify({ erstellt: new Date().toISOString(), geraet: o.geraet, laeufe }, null, 2)}\n`);
  console.log(`\nBericht: ${path.join(ordner, "bericht.md")}`);
  if (laeufe.every((l) => l.fehler)) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("vergleich.mjs")) {
  main().catch((e) => { console.error(e?.message || e); process.exit(2); });
}

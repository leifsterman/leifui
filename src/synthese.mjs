#!/usr/bin/env node
// LeifUI Synthetische Verschlechterung & Sensibilitätstest (TRAINING-KONZEPT.md, Baustein B).
//   leifui synthese                  (schneller Offline-Selbsttest aller 8 Eingriffe gegen die Regelschicht)
//   leifui synthese --url https://…  (injiziert alle 8 Eingriffe per CSS im echten Browser und misst Recall)
//   leifui synthese --sitzung        (nutzt leifui.json → sitzung für lokale Apps ohne Anmeldung)
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { berichtBasis, browserPfad } from "./orte.mjs";
import { EINGRIFFE, sensibilitaetAuswerten, syntheseBericht } from "./synthese-regeln.mjs";
import { bewerten, personasLaden } from "./testpersonen-regeln.mjs";
import { seiteMessen, gestaltungMessen } from "./testpersonen-browser.mjs";
import { browserSitzung, sitzungsProfil } from "./browser-sitzung.mjs";

const SAUBERE_BASIS = {
  url: "https://beispiel.local/",
  vw: 390,
  vh: 844,
  ladezeitMs: 600,
  ueberlaufX: false,
  text: "Hallo Welt. Starte deine Aufgabe einfach und schnell. Alles ist klar aufgebaut.",
  schriften: [{ px: 16, zeichen: 300 }],
  kontraste: [{ text: "Hallo", verhaeltnis: 12, gross: false, textFarbe: "#111111", grundFarbe: "#ffffff", schriftPx: 16, gewicht: 400 }],
  hervorhebung: { laut: ["Starten"], bewegt: 0 },
  ziele: [
    { selektor: "button.start", text: "Starten", name: "Starten", x: 20, y: 500, w: 180, h: 48, sichtbar: true },
    { selektor: "a.hilfe", text: "Hilfe", name: "Hilfe", x: 220, y: 500, w: 90, h: 48, sichtbar: true },
  ],
  weissraum: 0.55,
  gestaltung: { knoepfe: [{ stil: "8|48|16|#111|#fff", text: "Starten" }], schatten: [{ x: 4, y: 4, unschaerfe: 0 }], kanten: [20, 20, 20, 20], farben: [{ farbe: "#111111", flaeche: 4000 }, { farbe: "#2563eb", flaeche: 2000 }], schriften: [16, 22], abstaende: [8, 16, 24], eng: 0, dekoAnimationen: 0 },
};

/** Offline-Selbsttest: prüft alle 8 synthetischen Eingriffe direkt gegen bewerten(). */
export async function selbsttest() {
  const { personas } = await personasLaden();
  const persona = personas.find((p) => p.id === "jonas-18") || personas[0];
  const geraet = { id: "handy", breite: 390, hoehe: 844, eingabe: "daumen", einhaendig: true };
  const vorher = bewerten(SAUBERE_BASIS, persona, geraet, { vorbilder: null }).befunde.map((b) => b.art);
  const laeufe = EINGRIFFE.map((e) => {
    const mutiert = e.messungEingriff(SAUBERE_BASIS);
    const gefunden = bewerten(mutiert, persona, geraet, { vorbilder: null }).befunde.map((b) => b.art);
    return { id: e.id, titel: e.titel, erwartet: e.erwarteteBefunde, gefunden, vorher };
  });
  return sensibilitaetAuswerten(laeufe);
}

/** Live-Browser-Sensibilitätstest: injiziert jeden der 8 CSS-Eingriffe auf einer echten Playwright-Seite. */
export async function browserSynthese(page, { schwelle = 0.8 } = {}) {
  const { personas } = await personasLaden();
  const persona = personas.find((p) => p.id === "jonas-18") || personas[0];
  const geraet = { id: "handy", breite: 390, hoehe: 844, eingabe: "daumen", einhaendig: true };
  const messen = async () => {
    const basis = await page.evaluate(seiteMessen);
    const gestaltung = await page.evaluate(gestaltungMessen);
    return bewerten({ ...basis, gestaltung }, persona, geraet, { vorbilder: null }).befunde.map((b) => b.art);
  };
  const vorher = await messen();
  const laeufe = [];
  for (const e of EINGRIFFE) {
    await page.evaluate((css) => {
      const s = document.createElement("style");
      s.setAttribute("data-leifui-synthese", "1");
      s.textContent = css;
      document.head.append(s);
    }, e.css);
    await page.waitForTimeout(80);
    const gefunden = await messen();
    await page.evaluate(() => document.querySelectorAll("style[data-leifui-synthese]").forEach((s) => s.remove()));
    laeufe.push({ id: e.id, titel: e.titel, erwartet: e.erwarteteBefunde, gefunden, vorher });
  }
  return sensibilitaetAuswerten(laeufe, { schwelle });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 && !process.argv[i + 1]?.startsWith("--") ? process.argv[i + 1] : std; };
  const json = process.argv.includes("--json");
  const url = arg("url", null);
  const sitzung = process.argv.includes("--sitzung");
  let aus, quelle = "Offline-Regelprüfung (8 Eingriffe)";
  if (url || sitzung) {
    let page, schliessen = async () => {};
    if (sitzung) {
      const prof = await sitzungsProfil();
      if (!prof) { console.error("Kein „sitzung“ in leifui.json."); process.exit(2); }
      const v = await browserSitzung(prof); page = v.page; schliessen = v.schliessen;
      quelle = `Live-Browser Sitzung (${prof.url})`;
    } else {
      const { chromium } = await import("@playwright/test");
      const browser = await chromium.launch(browserPfad() ? { executablePath: browserPfad() } : { channel: "chrome" }).catch(() => chromium.launch());
      page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
      schliessen = () => browser.close();
      await page.goto(url, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(500);
      quelle = `Live-Browser (${url})`;
    }
    try { aus = await browserSynthese(page); }
    finally { await Promise.race([schliessen(), new Promise((r) => setTimeout(r, 4000))]); }
  } else {
    aus = await selbsttest();
  }
  const ausgabe = path.resolve(arg("ausgabe", path.join(berichtBasis(), "synthese")));
  await mkdir(ausgabe, { recursive: true });
  await writeFile(path.join(ausgabe, "sensibilitaet.json"), JSON.stringify(aus, null, 2));
  await writeFile(path.join(ausgabe, "sensibilitaet.md"), syntheseBericht(aus, { quelle }));
  console.log(json ? JSON.stringify(aus, null, 2) : syntheseBericht(aus, { quelle }));
  process.exit(aus.bestanden ? 0 : 1);
}

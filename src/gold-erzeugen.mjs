#!/usr/bin/env node
// LeifUI – Phase 1 des Trainingskonzepts (TRAINING-KONZEPT.md): Paare für das Goldset erzeugen.
// Öffnet die lokale Leifplanner-App am Handy (390×844) in jedem Design, speichert ein Bildschirmfoto und den
// heutigen Punktwert des Live-Testers, und bildet daraus Paare (gleiche Ansicht, zwei Designs).
//
//   node leifui/src/gold-erzeugen.mjs [--anzahl 60] [--ausgabe werkzeuge/berichte/gold] [--seite /app]
//
// Ergebnis im Ausgabeordner: bilder/<design>.png, paare.json, urteilen.html (A/B-Urteile), daten.json.
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium, devices } from "@playwright/test";
import { pruefeSeite } from "./testpersonen-api.mjs";
import { projektWurzel, browserPfad } from "./orte.mjs";
import { urteilSeite } from "./gold-urteilseite.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const wurzel = projektWurzel();
const ausgabe = path.resolve(wurzel, arg("ausgabe", "werkzeuge/berichte/gold"));
const anzahl = Number(arg("anzahl", 60));
const seite = arg("seite", "/app");
const port = Number(arg("port", 4199));
const DESIGNS = ["salbei", "papier", "beere", "wetter", "kupfer", "waldnacht", "mitternacht", "brombeere", "glut", "werkstatt", "goldnacht", "reise", "reisenacht"];

// Fester Zufall, damit dieselben Paare entstehen.
function zufall(start) { let s = start >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

await mkdir(path.join(ausgabe, "bilder"), { recursive: true });
const server = spawn(process.execPath, [path.join(wurzel, "werkzeuge/technik-server.mjs")], { cwd: wurzel, env: { ...process.env, LEIFPLANNER_TEST_PORT: String(port) }, stdio: "ignore" });
const beenden = () => { try { server.kill(); } catch {} };
process.on("exit", beenden);
const basis = `http://127.0.0.1:${port}`;
for (let i = 0; i < 60; i++) { if (await fetch(`${basis}/__test__`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 250)); if (i === 59) { beenden(); throw new Error("Testserver startet nicht"); } }

const browser = await chromium.launch(browserPfad() ? { executablePath: browserPfad() } : { channel: "chrome" });
const attrappe = await readFile(path.join(wurzel, "test/helfer/browser-attrappe.js"), "utf8");
const daten = [];
try {
  for (const id of DESIGNS) {
    const context = await browser.newContext({ ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, timezoneId: "Europe/Berlin", locale: "de-DE" });
    await context.routeWebSocket("**", (s) => s.close());
    await context.route(/https?:\/\//, (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2026-10-29T08:00:00+01:00"));
    await page.addInitScript({ content: attrappe });
    await page.addInitScript((t) => { try { localStorage.setItem("theme", t); localStorage.setItem("design_bewegung", "0"); } catch {} }, id);
    try {
      await page.goto(basis + seite, { waitUntil: "load" });
      await page.locator("#app-shell").waitFor({ state: "visible", timeout: 15000 });
      await page.locator(".jetzt-karte:visible, .sprint-info:visible").first().waitFor({ timeout: 15000 }).catch(() => {});
      for (let i = 0; i < 2; i++) {
        const nein = page.locator("#statistik-nein");
        if (await nein.waitFor({ state: "visible", timeout: i ? 800 : 2500 }).then(() => true, () => false)) await page.keyboard.press("Escape");
      }
      await page.waitForTimeout(600);
      await page.evaluate(() => { document.activeElement?.blur(); return document.fonts?.ready; });
      const gesetzt = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
      const datei = `bilder/${id}.png`;
      await page.screenshot({ path: path.join(ausgabe, datei) });
      const bericht = await pruefeSeite(page, { persona: "jonas-18", geraet: "handy", momente: false, eindruck: true });
      daten.push({ design: id, gesetzt, bild: datei, punkte: bericht.ergebnis?.punkte ?? null, ampel: bericht.ampel, befunde: bericht.ergebnis?.befunde?.length ?? null });
      console.log(`${id.padEnd(11)} ${bericht.ampel}  Punkte ${bericht.ergebnis?.punkte}  (${gesetzt})`);
    } catch (e) {
      console.log(`${id}: ${e.message.split("\n")[0]}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  beenden();
}

// Jedes Design nur einmal als Bild, Paare aus allen Kombinationen, davon eine feste Auswahl.
const echt = daten.filter((d) => d.gesetzt === d.design);
const alle = [];
for (let i = 0; i < echt.length; i++) for (let j = i + 1; j < echt.length; j++) alle.push([echt[i], echt[j]]);
const z = zufall(20261213);
for (let i = alle.length - 1; i > 0; i--) { const k = Math.floor(z() * (i + 1)); [alle[i], alle[k]] = [alle[k], alle[i]]; }
const paare = alle.slice(0, anzahl).map(([x, y], n) => {
  const tausch = z() < 0.5;
  const [a, b] = tausch ? [y, x] : [x, y];
  return { id: n + 1, a: a.design, b: b.design, bildA: a.bild, bildB: b.bild, punkteA: a.punkte, punkteB: b.punkte };
});
await writeFile(path.join(ausgabe, "daten.json"), JSON.stringify(daten, null, 2));
await writeFile(path.join(ausgabe, "paare.json"), JSON.stringify(paare, null, 2));
const ziel = JSON.parse(await readFile(path.join(wurzel, "leifui.json"), "utf8").catch(() => "{}")).designziel || "klar verständlich und einfach zu bedienen";
await writeFile(path.join(ausgabe, "urteilen.html"), urteilSeite(paare, `Welches Design ist besser für: „${ziel}“?`));
console.log(`\n${echt.length} Designs, ${paare.length} Paare. Urteilen: ${path.join(ausgabe, "urteilen.html")}`);

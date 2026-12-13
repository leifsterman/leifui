#!/usr/bin/env node
// LeifUI – Marktvergleich (Phase 1b): gute und schwache öffentliche Seiten am Handy fotografieren, den Punktwert
// des Live-Testers messen und Paare für dein blindes Urteil bilden.
//
//   node leifui/src/gold-apps.mjs [--anzahl 60] [--ausgabe werkzeuge/berichte/gold-apps]
//
// Seiten: daten/gold-apps.json. Fremde Seiten werden nur gelesen (Cookie-Hinweise abgelehnt, keine Eingaben).
// Ergebnis: bilder/<name>.png, daten.json, paare.json (mit Gruppen, nicht in der Urteilsseite sichtbar), urteilen.html.
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { chromium, devices } from "@playwright/test";
import { pruefeSeite } from "./testpersonen-api.mjs";
import { bannerSchliessen, ruhigWarten } from "./testpersonen-browser.mjs";
import { projektWurzel, browserPfad, DATEN } from "./orte.mjs";
import { urteilSeite } from "./gold-urteilseite.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const ausgabe = path.resolve(projektWurzel(), arg("ausgabe", "werkzeuge/berichte/gold-apps"));
const anzahl = Number(arg("anzahl", 60));
// Alte Urteile verwerfen nur für Seiten, deren Bild vorher leer war oder die du mit --verwerfen name,name nennst (kleine Schwankungen wie Karussells zählen nicht).
const verwerfen = arg("verwerfen", "").split(",").filter(Boolean);
// Cookie- und Regionshinweise ablehnen bzw. schließen (datensparsamste Wahl), damit das Foto die Seite zeigt.
const ABLEHNEN = /^(alle ablehnen|alles ablehnen|ablehnen|optionale cookies ablehnen|nur notwendige.*|reject all|reject additional cookies|reject|decline|decline all|deny|necessary only|no,? thanks|nicht akzeptieren|schlie(ß|ss)en|close|weiter|continue|got it|ok)$/i;
async function zustimmungAblehnen(page) {
  let klicks = 0;
  for (let runde = 0; runde < 3; runde++) {
    let geklickt = false;
    for (const rahmen of page.frames()) {
      const knoepfe = rahmen.getByRole("button", { name: ABLEHNEN });
      const links = rahmen.getByRole("link", { name: /^(alle ablehnen|reject all)$/i });
      const texte = rahmen.getByText(/^(alle ablehnen|alles ablehnen|reject all|reject additional cookies|optionale cookies ablehnen|ablehnen|nur notwendige.*|necessary only)$/i);
      for (const k of [knoepfe, links, texte]) {
        const n = Math.min(await k.count().catch(() => 0), 3);
        for (let i = 0; i < n; i++) { const e = k.nth(i); if (await e.isVisible().catch(() => false)) { await e.scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {}); await e.click({ timeout: 2000 }).then(() => { geklickt = true; klicks++; }, () => {}); break; } }
        if (geklickt) break;
      }
      if (geklickt) break;
    }
    if (!geklickt) break;
    await page.waitForTimeout(900);
  }
  return klicks;
}
// Was nach dem Ablehnen noch als Hinweis über der Seite liegt (fest oder als Dialog, mit Cookie-/Datenschutztext), für das Foto ausblenden.
async function hinweiseAusblenden(page, tief = false) {
  await page.evaluate((tief) => {
    const wort = /cookie|consent|einwillig|datenschutz|privatsph|privacy|partner|tracking/i;
    for (const e of document.querySelectorAll("body *")) {
      const st = getComputedStyle(e);
      const fest = st.position === "fixed" || st.position === "sticky" || e.matches("dialog,[aria-modal=true],[role=dialog]");
      if (!fest || st.display === "none") continue;
      const r = e.getBoundingClientRect();
      if (r.width < 120 || r.height < 40) continue;
      if (wort.test((e.innerText || "").slice(0, 1500)) && (e.innerText || "").length > 40) e.style.setProperty("display", "none", "important");
    }
    if (tief) {
      for (const e of document.querySelectorAll("div,section,aside,dialog,form")) {
        const t = (e.innerText || "").trim(); const r = e.getBoundingClientRect();
        if (t.length < 40 || t.length > 900 || !wort.test(t) || !e.querySelector("button,a") || r.width < 80 || r.height < 30 || r.bottom < 0 || r.top > innerHeight) continue;
        if ([...e.children].some((k) => { const kt = (k.innerText || "").trim(); return kt.length >= 40 && wort.test(kt) && k.querySelector("button,a"); })) continue;
        e.style.setProperty("display", "none", "important");
      }
    }
    document.documentElement.style.setProperty("overflow", "auto", "important");
    document.body.style.setProperty("overflow", "auto", "important");
    for (const e of document.querySelectorAll("div,aside")) { const st = getComputedStyle(e); if (st.position === "fixed" && /rgba\(0, 0, 0, 0\.[2-9]/.test(st.backgroundColor)) e.style.setProperty("display", "none", "important"); }
  }, tief).catch(() => {});
  await page.waitForTimeout(400);
}
const HINWEIS_WORT = /cookie|consent|einwillig|tracking/i;
// Steht noch ein Cookie-/Einwilligungshinweis sichtbar im Bild? (kleinstes sichtbares Element mit Hinweiswort, Text und Knopf)
const hinweisDa = (page) => page.evaluate((quelle) => {
  const wort = new RegExp(quelle, "i");
  const sichtbar = (e) => { const r = e.getBoundingClientRect(); const st = getComputedStyle(e); return r.width > 80 && r.height > 30 && r.bottom > 0 && r.top < innerHeight && st.visibility !== "hidden" && st.display !== "none" && Number(st.opacity) > 0.05; };
  for (const e of document.querySelectorAll("div,section,aside,dialog,form,[role=dialog],[role=alertdialog]")) {
    const t = (e.innerText || "").trim();
    if (t.length < 40 || t.length > 900 || !wort.test(t) || !e.querySelector("button,a[role=button],a") || !sichtbar(e)) continue;
    if ([...e.children].some((k) => { const kt = (k.innerText || "").trim(); return kt.length >= 40 && wort.test(kt) && k.querySelector("button,a"); })) continue;
    return true;
  }
  return false;
}, HINWEIS_WORT.source).catch(() => false);
// Hinweis ablehnen (datensparsam), bis zu ~6 s warten, weil viele erst verzögert erscheinen; Rest ausblenden. Meldet, was geschah.
async function banner(page) {
  const bericht = { abgelehnt: 0, ausgeblendet: false, uebrig: false };
  for (let runde = 0; runde < 6; runde++) {
    const vorher = bericht.abgelehnt;
    await zustimmungAblehnen(page).then((n) => { bericht.abgelehnt += n || 0; });
    if (bericht.abgelehnt > vorher) { await page.waitForTimeout(700); continue; }
    if (runde >= 2 && !(await hinweisDa(page))) break;
    await page.waitForTimeout(1000);
  }
  if (await hinweisDa(page)) { await hinweiseAusblenden(page, true); bericht.ausgeblendet = true; }
  bericht.uebrig = await hinweisDa(page);
  return bericht;
}
const liste = JSON.parse(await readFile(path.resolve(arg("liste", path.join(DATEN, "gold-apps.json"))), "utf8")).seiten;
function zufall(start) { let s = start >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
await mkdir(path.join(ausgabe, "bilder"), { recursive: true });

const vorher = {};
for (const x of liste) vorher[x.name] = (await stat(path.join(ausgabe, `bilder/${x.name}.png`)).catch(() => null))?.size ?? null;
const browser = await chromium.launch(browserPfad() ? { executablePath: browserPfad() } : { channel: "chrome" });
const daten = [];
try {
  for (const s of liste) {
    const context = await browser.newContext({ ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, locale: "de-DE", timezoneId: "Europe/Berlin" });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    try {
      await Promise.race([
        (async () => {
          const probleme = [];
          let datei = `bilder/${s.name}.png`, bannerBericht = null, leer = true;
          for (let versuch = 1; versuch <= 3 && leer; versuch++) {
            if (versuch === 1) await page.goto(s.url, { waitUntil: "domcontentloaded", timeout: 30000 });
            else { probleme.push(`Versuch ${versuch - 1}: Seite leer, lade neu`); await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {}); await page.waitForTimeout(2500 * versuch); }
            await page.waitForLoadState("load", { timeout: 15000 }).catch(() => {});
            await bannerSchliessen(page).catch(() => {});
            await ruhigWarten(page).catch(() => {});
            bannerBericht = await banner(page);
            await page.waitForTimeout(800);
            await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
            const png = await page.screenshot({ path: path.join(ausgabe, datei) });
            const text = await page.evaluate(() => (document.body?.innerText || "").trim().length).catch(() => 0);
            leer = png.length < 20000 && text < 40;
          }
          if (leer) probleme.push("Bild leer (nach 3 Versuchen)");
          if (bannerBericht?.uebrig) probleme.push("Cookie-Hinweis noch sichtbar");
          if (bannerBericht?.ausgeblendet && !bannerBericht.uebrig) probleme.push("Cookie-Hinweis nicht ablehnbar, ausgeblendet");
          let punkte = null, ampel = null;
          try { const b = await pruefeSeite(page, { persona: "jonas-18", geraet: "handy", momente: false, axe: false, typ: "seite" }).catch(() => pruefeSeite(page, { persona: "jonas-18", geraet: "handy", momente: false, axe: false, eindruck: false, typ: "seite" })); punkte = b.ergebnis?.punkte ?? null; ampel = b.ampel; } catch (e) { ampel = "Messung fehlgeschlagen: " + e.message.split("\n")[0]; probleme.push("Punktwert nicht messbar"); }
          daten.push({ design: s.name, gruppe: s.gruppe, url: s.url, bild: datei, punkte, ampel, banner: bannerBericht, leer, probleme });
          console.log(`${s.name.padEnd(11)} ${s.gruppe.padEnd(8)} ${String(ampel).slice(0, 12)}  Punkte ${punkte}${probleme.length ? "  ⚠ " + probleme.join("; ") : ""}`);
        })(),
        new Promise((_, no) => setTimeout(() => no(new Error("Zeitlimit 90 s")), 90000)),
      ]);
    } catch (e) { console.log(`${s.name}: ${e.message.split("\n")[0]}`); }
    await context.close().catch(() => {});
  }
} finally { await browser.close(); }

const z = zufall(20261214);
const brauchbar = daten.filter((d) => !d.leer);
const alle = [];
for (let i = 0; i < brauchbar.length; i++) for (let j = i + 1; j < brauchbar.length; j++) alle.push([brauchbar[i], brauchbar[j]]);
for (let i = alle.length - 1; i > 0; i--) { const k = Math.floor(z() * (i + 1)); [alle[i], alle[k]] = [alle[k], alle[i]]; }
const paare = alle.slice(0, anzahl).map(([x, y], n) => { const [a, b] = z() < 0.5 ? [y, x] : [x, y]; return { id: n + 1, a: a.design, b: b.design, gruppeA: a.gruppe, gruppeB: b.gruppe, bildA: a.bild, bildB: b.bild, punkteA: a.punkte, punkteB: b.punkte }; });
await writeFile(path.join(ausgabe, "daten.json"), JSON.stringify(daten, null, 2));
const auffaellig = daten.filter((d) => d.probleme?.length);
await writeFile(path.join(ausgabe, "probleme.json"), JSON.stringify(auffaellig.map((d) => ({ seite: d.design, url: d.url, probleme: d.probleme })), null, 2));
if (auffaellig.length) console.log(`\n⚠ ${auffaellig.length} Seiten mit Auffälligkeiten (probleme.json): ${auffaellig.map((d) => d.design).join(", ")}`);
await writeFile(path.join(ausgabe, "paare.json"), JSON.stringify(paare, null, 2));
const geaendert = [];
for (const d of daten) { const g = (await stat(path.join(ausgabe, d.bild)).catch(() => null))?.size ?? null; if (g != null && ((vorher[d.design] != null && vorher[d.design] < 20000) || verwerfen.includes(d.design))) geaendert.push({ name: d.design, stempel: g }); }
if (geaendert.length) console.log(`Bild geändert gegenüber dem letzten Lauf: ${geaendert.map((x) => x.name).join(", ")} (alte Urteile dazu werden auf der Urteilsseite verworfen)`);
await writeFile(path.join(ausgabe, "urteilen.html"), urteilSeite(paare, "Welche App-Startseite ist besser gestaltet und leichter zu bedienen (am Handy)?", { geaendert }));
console.log(`\n${daten.length} Seiten, ${paare.length} Paare. Urteilen: ${path.join(ausgabe, "urteilen.html")}`);

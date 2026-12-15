#!/usr/bin/env node
// LeifUI Entdecken – autonome Testpersonen: Eine KI in der Rolle einer Persona bekommt nur das Ziel einer
// Aufgabe und muss den Weg anhand der sichtbaren Oberfläche selbst finden. Jeder Schritt wird mit dem
// Bedien-Rekorder ausgeführt und gemessen; Taps streuen wie ein Daumen, daher echte Fehltaps.
//
//   leifui entdecken [--app eigene-app.mjs] [--apps super-productivity,todomvc-react] [--aufgaben …]
//                    [--personen jonas-18,sara-30] [--wiederholungen 1] [--max-schritte 12]
//                    [--modell sonnet] [--geraet handy] [--hand rechts] [--streuung an|aus] [--seed 1]
//
// Die KI ist Claude Code (`claude -p`, lokale Anmeldung, ohne Werkzeuge): Sie sieht ein Bild mit nummerierten
// Elementen und deren Liste, nicht den Code und nicht den Idealweg. Kosten je Schritt meldet Claude Code;
// sie stehen im Bericht.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { bedienRekorder, kontextFuer } from "./bedienung-browser.mjs";
import { ANNAHMEN, GERAETE_MM, geraetMm, tapPunkt } from "./bedienung-regeln.mjs";
import { claudeFragen } from "./claude.mjs";
import { ENTDECKEN_SCHEMA, antwortPruefen, entdeckenMd, laufAuswerten, schrittAuftrag, streuPunkt, zufall } from "./entdecken-regeln.mjs";
import { berichtBasis, browserPfad, playwrightModul } from "./orte.mjs";
import { bildZeichnen } from "./testpersonen-browser.mjs";
import { personasLaden, personaVollstaendig } from "./testpersonen-regeln.mjs";
import { VERGLEICH_APPS, VERGLEICH_AUFGABEN } from "./vergleich-apps.mjs";
import { SPRACHE, WARTE_MS, ZEITZONE, eigeneAppLaden, messeAufgabe } from "./vergleich.mjs";

/** Sichtbare, nicht verdeckte Bedienelemente nummerieren (data-leifui-nr) und beschreiben. */
async function elementeSammeln(page, max = 40) {
  return page.evaluate((max) => {
    const SEL = 'a[href],button,input:not([type="hidden"]),select,textarea,label,[contenteditable="true"],[role="button"],[role="tab"],[role="menuitem"],[role="checkbox"],[role="switch"],[role="link"],[role="option"],[tabindex]:not([tabindex="-1"])';
    for (const alt of document.querySelectorAll("[data-leifui-nr]")) alt.removeAttribute("data-leifui-nr");
    const rolle = (e) => {
      const r = e.getAttribute("role");
      if (r) return { button: "Knopf", tab: "Reiter", menuitem: "Menüpunkt", checkbox: "Kästchen", switch: "Schalter", link: "Link", option: "Auswahl" }[r] || r;
      const t = e.tagName;
      if (t === "A") return "Link";
      if (t === "BUTTON") return "Knopf";
      if (t === "SELECT") return "Auswahlliste";
      if (t === "TEXTAREA" || e.isContentEditable) return "Textfeld";
      if (t === "INPUT") return { checkbox: "Kästchen", radio: "Option", button: "Knopf", submit: "Knopf" }[e.type] || "Textfeld";
      if (t === "LABEL") return "Beschriftung";
      return "Element";
    };
    const name = (e) => (e.getAttribute("aria-label") || (e.labels && e.labels[0]?.innerText) || e.innerText || e.getAttribute("title") || e.getAttribute("placeholder") || e.getAttribute("alt") || "").replace(/\s+/g, " ").trim();
    const aus = [];
    const gesehen = new Set();
    for (const e of document.querySelectorAll(SEL)) {
      const kern = e.tagName === "LABEL" && e.control ? e.control : e;
      if (gesehen.has(kern)) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) continue;
      const st = getComputedStyle(e);
      if (st.visibility === "hidden" || Number(st.opacity) < 0.05 || st.pointerEvents === "none") continue;
      if (e.disabled) continue;
      const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
      const oben = document.elementFromPoint(cx, cy);
      if (!oben || !(oben === e || e.contains(oben) || oben.contains(e) || (e.tagName === "LABEL" && oben === e.control))) continue;
      gesehen.add(kern);
      const eingabe = e.tagName === "TEXTAREA" || e.isContentEditable || (e.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "range", "color", "file"].includes(e.type));
      const zustand = [kern.checked || kern.getAttribute?.("aria-checked") === "true" ? "angehakt" : "", e.getAttribute("aria-pressed") === "true" ? "gedrückt" : "", e.getAttribute("aria-expanded") === "true" ? "offen" : ""].filter(Boolean).join(", ");
      const nr = aus.length + 1;
      e.setAttribute("data-leifui-nr", String(nr));
      aus.push({ nr, rolle: rolle(e), name: name(e).slice(0, 80), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), eingabe, ...(eingabe && "value" in e && e.value ? { wert: e.value } : {}), ...(zustand ? { zustand } : {}) });
      if (aus.length >= max) break;
    }
    return aus;
  }, max);
}

/** Wer liegt unter dem Punkt (Nummer des Elements oder Name des Fremden)? */
const unterPunkt = (page, p) => page.evaluate(({ x, y }) => {
  const e = document.elementFromPoint(x, y);
  const m = e?.closest?.("[data-leifui-nr]");
  return { nr: m ? Number(m.dataset.leifuiNr) : null, name: (m?.getAttribute("aria-label") || m?.innerText || e?.getAttribute?.("aria-label") || e?.tagName || "").replace(/\s+/g, " ").trim().slice(0, 40) };
}, p).catch(() => ({ nr: null, name: "" }));

/** Claude als Entscheider. */
export const claudeEntscheider = ({ modell = "sonnet" } = {}) => async ({ system, prompt, bild }) => {
  const { antwort, kostenUsd } = await claudeFragen({ system, text: prompt, bilder: bild ? [{ media_type: "image/png", data: bild.toString("base64") }] : [], schema: ENTDECKEN_SCHEMA, modell });
  return { antwort, kostenUsd };
};

/**
 * Ein Lauf: Testperson versucht eine Aufgabe in einer App.
 * @param {object} o
 * @param {(auftrag:{system,prompt,bild}) => Promise<{antwort:object,kostenUsd?:number}>} o.entscheider
 */
export async function entdeckeLauf({ browser, app, aufgabe, persona, entscheider, geraet = "handy", hand = "rechts", maxSchritte = 12, streuung = true, seed = 1,
  vorwissen = "neu", netz = "app", malSeite = null, bilderOrdner = null, name = "lauf", log = () => {} }) {
  const def = app.aufgaben[aufgabe];
  const ziel = VERGLEICH_AUFGABEN[aufgabe]?.ziel || def.ziel || aufgabe;
  const g = geraetMm(geraet);
  const rnd = zufall(seed);
  const sigmaMm = streuung ? persona?.werte?.fingerUngenauigkeitMm?.wert ?? ANNAHMEN.fingerSigmaMm.wert : 0;
  const kontext = await browser.newContext({ ...kontextFuer(geraet), locale: SPRACHE, timezoneId: ZEITZONE, ...(app.kontextOptionen || {}) });
  const verlauf = [];
  const gesehen = new Set();
  let erreicht = false, abbruch = null, kosten = 0, ungueltigInFolge = 0;
  try {
    if (netz === "app") {
      const erlaubt = new Set(app.hosts || []);
      const host = (u) => { try { return new URL(u).hostname; } catch { return ""; } };
      await kontext.route(/^https?:\/\//, (r) => (erlaubt.has(host(r.request().url())) ? r.continue() : r.abort()));
      await kontext.routeWebSocket(/.*/, (ws) => (erlaubt.has(host(ws.url())) ? ws.connectToServer() : ws.close()));
    }
    if (app.kontext) await app.kontext(kontext);
    const page = await kontext.newPage();
    if (app.oeffnen) await app.oeffnen(page);
    else { await page.goto(app.url, { waitUntil: "domcontentloaded", timeout: 45000 }); await app.bereit(page); }
    if (def.vorbereiten) await def.vorbereiten(page);
    const r = await bedienRekorder(page, { geraet, hand, warteMs: WARTE_MS });
    for (let schritt = 1; schritt <= maxSchritte; schritt++) {
      const elemente = await elementeSammeln(page);
      for (const e of elemente) {
        const bez = String(e.name || "").trim();
        if (bez && gesehen.size < 120) gesehen.add(bez);
      }
      let bild = await page.screenshot({ type: "png" });
      if (malSeite) bild = await bildZeichnen(malSeite, bild, { cssBreite: g.breitePx, marken: elemente.map((e) => ({ nr: e.nr, x: e.x, y: e.y, w: e.w, h: e.h, schwere: "niedrig" })) });
      if (bilderOrdner) writeFileSync(path.join(bilderOrdner, `${name}-${String(schritt).padStart(2, "0")}.png`), bild);
      const heute = await page.evaluate(() => new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })).catch(() => null);
      const { system, prompt } = schrittAuftrag({ persona, ziel, elemente, verlauf, schritt, maxSchritte, geraet: g, heute, vorwissen });
      let antwort;
      try {
        const e = await entscheider({ system, prompt, bild, elemente });
        antwort = e.antwort; kosten += e.kostenUsd || 0;
      } catch (e) { antwort = null; log(`  KI-Fehler: ${String(e.message || e).split("\n")[0]}`); }
      const h = antwortPruefen(antwort, elemente);
      if (h.fehler) {
        verlauf.push({ aktion: antwort?.aktion || "?", fehler: h.fehler, gedanke: h.gedanke });
        if (++ungueltigInFolge >= 3) { abbruch = "KI-Antworten ungültig"; break; }
        continue;
      }
      ungueltigInFolge = 0;
      if (h.aktion === "fertig" || h.aktion === "aufgeben") {
        verlauf.push({ aktion: h.aktion, gedanke: h.gedanke });
        erreicht = await def.erfolg(page);
        if (!erreicht) abbruch = h.aktion === "aufgeben" ? "aufgegeben" : "hielt sich für fertig, Ziel nicht erreicht";
        break;
      }
      const eintrag = { aktion: h.aktion, gedanke: h.gedanke };
      try {
        if (h.aktion === "tippe" || h.aktion === "eingeben") {
          const box = { x: h.ziel.x, y: h.ziel.y, width: h.ziel.w, height: h.ziel.h };
          const punkt = streuPunkt(tapPunkt(box, g, hand), { sigmaMm, mmProPx: g.mmProPx, breite: g.breitePx, hoehe: g.hoehePx }, rnd);
          const unter = await unterPunkt(page, punkt);
          Object.assign(eintrag, { element: h.element, name: h.ziel.name, fehltap: unter.nr !== h.element, ...(unter.nr !== h.element ? { getroffen: unter.name || "leere Fläche" } : {}) });
          const t = await r.tippe(punkt, { name: h.ziel.name });
          eintrag.wirkung = t.wirkung;
          if (h.aktion === "eingeben") {
            eintrag.text = h.text;
            const imFeld = await page.locator(`[data-leifui-nr="${h.element}"]`).evaluate((e) => e === document.activeElement || e.contains(document.activeElement)).catch(() => false);
            if (imFeld) await r.eingeben(page.locator(`[data-leifui-nr="${h.element}"]`), h.text);
            else eintrag.fehler = "Feld hat keinen Fokus, Text nicht geschrieben";
          }
        } else if (h.aktion === "taste") { eintrag.taste = h.taste; eintrag.wirkung = (await r.taste(h.taste)).wirkung; }
        else if (h.aktion === "wische") { eintrag.richtung = h.richtung; eintrag.wirkung = (await r.wische((h.richtung === "hoch" ? -0.6 : 0.6) * g.hoehePx)).wirkung; }
        else if (h.aktion === "zurueck") eintrag.wirkung = (await r.zurueck()).wirkung;
      } catch (e) { eintrag.fehler = String(e.message || e).split("\n")[0].slice(0, 160); }
      verlauf.push(eintrag);
      log(`  ${schritt}. ${eintrag.aktion}${eintrag.name ? ` „${eintrag.name}“` : ""}${eintrag.fehltap ? ` (daneben: ${eintrag.getroffen})` : ""} → ${eintrag.wirkung || eintrag.fehler || ""}`);
      if (await def.erfolg(page)) { erreicht = true; break; }
      if (schritt === maxSchritte) abbruch = "zu viele Schritte";
    }
    return { erreicht, abbruch, verlauf, geseheneElemente: [...gesehen], kennzahlen: r.kennzahlen(), protokoll: r.protokoll(), kostenUsd: Math.round(kosten * 10000) / 10000 };
  } finally {
    await kontext.close().catch(() => {});
  }
}

/** Alle Apps × Aufgaben × Personen × Wiederholungen; dazu je App und Aufgabe einmal der Idealweg als Maßstab. */
export async function entdecke({ browser, apps, aufgaben, personen, wiederholungen = 1, entscheider, geraet = "handy", hand = "rechts", maxSchritte = 12,
  streuung = true, seed = 1, netz = "app", bilderOrdner = null, log = () => {} }) {
  const malSeite = await browser.newPage();
  const laeufe = [];
  try {
    for (const app of apps) {
      for (const aufgabe of aufgaben) {
        if (!app.aufgaben[aufgabe]) continue;
        let ideal = null;
        try { ideal = (await messeAufgabe(browser, app, aufgabe, { geraet, hand, netz })).kennzahlen; } catch (e) { log(`Idealweg ${app.name} · ${aufgabe}: ${e.message}`); }
        for (const persona of personen) {
          for (let w = 1; w <= wiederholungen; w++) {
            const name = `${app.id}-${aufgabe}-${persona.id}-${w}`;
            log(`${app.name} · ${aufgabe} · ${persona.name} (${persona.alter}) · Lauf ${w}`);
            const meta = { id: app.id, name: app.name, ...(app.eigene ? { eigene: true } : {}) };
            try {
              const lauf = await entdeckeLauf({ browser, app, aufgabe, persona, entscheider, geraet, hand, maxSchritte, streuung, seed: seed * 1000 + laeufe.length, netz, malSeite, bilderOrdner, name, log });
              const auswertung = laufAuswerten(lauf, ideal);
              laeufe.push({ app: meta, aufgabe, persona: { id: persona.id, name: persona.name, alter: persona.alter }, wiederholung: w, ...lauf, ideal, auswertung });
              log(`  → ${auswertung.erreicht ? "erreicht" : `nicht erreicht (${auswertung.abbruch})`}, ${auswertung.schritte} Schritte, Wirkungsgrad ${auswertung.wirkungsgrad ?? "–"}`);
            } catch (e) {
              laeufe.push({ app: meta, aufgabe, persona: { id: persona.id, name: persona.name, alter: persona.alter }, wiederholung: w, erreicht: false, abbruch: `Lauf abgebrochen: ${String(e.message).split("\n")[0]}`, verlauf: [], auswertung: laufAuswerten({ erreicht: false, abbruch: "Lauf abgebrochen", verlauf: [] }) });
              log(`  ✗ ${String(e.message).split("\n")[0]}`);
            }
          }
        }
      }
    }
  } finally { await malSeite.close().catch(() => {}); }
  return laeufe;
}

const liste = (s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : null);

async function main() {
  const { values: o } = parseArgs({
    options: {
      app: { type: "string" }, apps: { type: "string" }, aufgaben: { type: "string" }, personen: { type: "string" }, wiederholungen: { type: "string", default: "1" },
      "max-schritte": { type: "string", default: "12" }, modell: { type: "string", default: "sonnet" }, geraet: { type: "string", default: "handy" }, hand: { type: "string", default: "rechts" },
      streuung: { type: "string", default: "an" }, seed: { type: "string", default: "1" }, netz: { type: "string", default: "app" }, ausgabe: { type: "string" }, hilfe: { type: "boolean", short: "h" },
    },
  });
  const alle = (await personasLaden()).personas.map(personaVollstaendig);
  if (o.hilfe) {
    console.log(`leifui entdecken – KI-Testpersonen finden den Weg selbst\n\nApps: ${VERGLEICH_APPS.map((a) => a.id).join(", ")} (eigene mit --app datei.mjs)\nAufgaben: ${Object.keys(VERGLEICH_AUFGABEN).join(", ")}\nPersonen: ${alle.map((p) => p.id).join(", ")}\n\n  --wiederholungen n   Läufe je App, Aufgabe und Person (Standard 1)\n  --max-schritte n     Abbruch nach n Schritten (Standard 12)\n  --modell name        Claude-Modell (Standard sonnet)\n  --streuung an|aus    Fingerstreuung (Standard an)\n  --seed n             Zufall reproduzierbar machen\n  --ausgabe ordner     Standard <berichte>/entdecken`);
    return;
  }
  const wahl = liste(o.apps);
  const fremde = wahl ? VERGLEICH_APPS.filter((a) => wahl.includes(a.id)) : (o.app ? [] : VERGLEICH_APPS);
  const eigene = [];
  for (const d of liste(o.app) || []) eigene.push(await eigeneAppLaden(d));
  const apps = [...eigene, ...fremde];
  if (!apps.length) throw new Error("Keine App gewählt.");
  const aufgaben = liste(o.aufgaben) || Object.keys(VERGLEICH_AUFGABEN);
  const pw = liste(o.personen);
  const personen = pw ? alle.filter((p) => pw.includes(p.id)) : alle.slice(0, 1);
  if (pw && personen.length !== pw.length) throw new Error(`Unbekannte Person. Bekannt: ${alle.map((p) => p.id).join(", ")}`);
  if (!GERAETE_MM[o.geraet]) throw new Error(`Unbekanntes Gerät „${o.geraet}“.`);
  const ordner = path.resolve(o.ausgabe || path.join(berichtBasis(), "entdecken"));
  const bilderOrdner = path.join(ordner, "schritte");
  mkdirSync(bilderOrdner, { recursive: true });

  const stopps = [];
  const { chromium } = await import(playwrightModul() || "@playwright/test");
  const browser = await chromium.launch(browserPfad() ? { executablePath: browserPfad() } : { channel: "chrome" }).catch(() => chromium.launch());
  let laeufe;
  try {
    for (const app of apps) if (app.starten) stopps.push(await app.starten());
    laeufe = await entdecke({ browser, apps, aufgaben, personen, wiederholungen: Number(o.wiederholungen), entscheider: claudeEntscheider({ modell: o.modell }),
      geraet: o.geraet, hand: o.hand, maxSchritte: Number(o["max-schritte"]), streuung: o.streuung !== "aus", seed: Number(o.seed), netz: o.netz, bilderOrdner, log: (t) => console.log(t) });
  } finally {
    await browser.close();
    for (const s of stopps) await s?.();
  }
  const kosten = laeufe.reduce((s, l) => s + (l.kostenUsd || 0), 0);
  const bedingungen = [`Modell: ${o.modell} über Claude Code, ohne Werkzeuge; sieht Bild mit nummerierten Elementen und Elementliste`, `Gerät: ${o.geraet}, Hand ${o.hand}; Fingerstreuung ${o.streuung === "aus" ? "aus" : "an (σ je Persona, sonst Bi 2013)"}; Seed ${o.seed}`,
    `Höchstens ${o["max-schritte"]} Schritte; Netz: ${o.netz}`, `Kosten laut Claude Code: ${kosten.toFixed(4)} USD`];
  writeFileSync(path.join(ordner, "bericht.md"), entdeckenMd(laeufe, { bedingungen }));
  writeFileSync(path.join(ordner, "entdecken.json"), `${JSON.stringify({ erstellt: new Date().toISOString(), bedingungen, laeufe }, null, 2)}\n`);
  console.log(`\nBericht: ${path.join(ordner, "bericht.md")} (Kosten ${kosten.toFixed(4)} USD)`);
}

if (process.argv[1]?.endsWith("entdecken.mjs")) {
  main().catch((e) => { console.error(e?.message || e); process.exit(2); });
}

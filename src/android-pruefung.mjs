#!/usr/bin/env node
// LeifUI Tools – native Android-App prüfen (auch ohne WebView: Jetpack Compose, Views, Flutter mit Semantik).
// Braucht nur `adb` (Android Platform Tools) und ein Gerät mit USB-Debugging oder einen Emulator.
//
//   leifui android --paket com.beispiel.app [--persona sara-30|alle] [--seriell <id>] [--warten 3]
//   leifui android --dump bildschirm.xml [--bild bildschirm.png] [--dichte 420]   (ohne Gerät, aus Dateien)
//
// Ablauf: App starten, warten, Bedienbaum (`uiautomator dump`) und Bildschirmfoto (`screencap -p`) holen,
// Messung in dp bilden (android-regeln.mjs) und mit denselben Regeln wie im Browser bewerten.
// Die App wird nur geöffnet, nicht bedient: keine Eingaben, keine Klicks.
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { androidMessung, pngLesen } from "./android-regeln.mjs";
import { personasLaden, personaVollstaendig, bewerten, berichtMd, ampelZeile, kennzahlenAus } from "./testpersonen-regeln.mjs";
import { berichtOrdner } from "./orte.mjs";

/** adb-Aufruf; liefert stdout als Buffer. ADB oder ANDROID_HOME bestimmen das Programm. */
export function adbAusfuehren(argumente, { seriell = null, adb = process.env.ADB || (process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, "platform-tools", "adb") : "adb") } = {}) {
  return new Promise((ok, nein) => {
    execFile(adb, [...(seriell ? ["-s", seriell] : []), ...argumente], { encoding: "buffer", maxBuffer: 64 * 1024 * 1024, timeout: 60000 }, (fehler, aus, err) => {
      if (fehler) {
        if (fehler.code === "ENOENT") return nein(new Error("adb nicht gefunden. Android Platform Tools installieren und in den PATH legen (oder ADB=/pfad/zu/adb setzen)."));
        return nein(new Error(`adb ${argumente.join(" ")}: ${String(err || fehler.message).trim().split("\n")[0]}`));
      }
      ok(aus);
    });
  });
}

/** Geräte aus `adb devices -l` (nur bereite, nicht „unauthorized“/„offline“). */
export const geraeteLesen = (text) => String(text).split("\n").slice(1).map((z) => z.trim().split(/\s+/)).filter((t) => t[0] && t[1] === "device").map((t) => ({ seriell: t[0], modell: (t.find((x) => x.startsWith("model:")) || "").slice(6) || t[0] }));
/** Dichte aus `wm density` (Override vor Physical). */
export const dichteLesen = (text) => Number((String(text).match(/Override density:\s*(\d+)/) || String(text).match(/Physical density:\s*(\d+)/) || [])[1]) || 160;

/** Holt Bedienbaum, Foto und Dichte vom Gerät. `adb` ist austauschbar (Tests). */
export async function bildschirmHolen({ paket = null, seriell = null, wartenMs = 3000, adb = adbAusfuehren } = {}) {
  const geraete = geraeteLesen(await adb(["devices", "-l"]));
  if (!geraete.length) throw new Error("Kein Android-Gerät bereit. USB-Debugging einschalten und am Handy erlauben, oder Emulator starten; dann `adb devices`.");
  const geraet = seriell ? geraete.find((g) => g.seriell === seriell) : geraete[0];
  if (!geraet) throw new Error(`Gerät ${seriell} nicht gefunden. Vorhanden: ${geraete.map((g) => g.seriell).join(", ")}`);
  const ein = { seriell: geraet.seriell };
  if (paket) {
    await adb(["shell", "monkey", "-p", paket, "-c", "android.intent.category.LAUNCHER", "1"], ein);
    await new Promise((ok) => setTimeout(ok, wartenMs));
  }
  const dichte = dichteLesen(await adb(["shell", "wm", "density"], ein));
  await adb(["shell", "uiautomator", "dump", "/sdcard/leifui-dump.xml"], ein);
  const xml = (await adb(["exec-out", "cat", "/sdcard/leifui-dump.xml"], ein)).toString("utf8");
  await adb(["shell", "rm", "-f", "/sdcard/leifui-dump.xml"], ein).catch(() => {});
  const png = await adb(["exec-out", "screencap", "-p"], ein);
  return { xml, png, dichte, modell: geraet.modell, seriell: geraet.seriell };
}

/** Bewertet einen Bildschirm für Personas; liefert Läufe im Format des Live-Testers. */
export function androidBewerten({ xml, png = null, dichte = 160, paket = null, personas, modell = "" }) {
  const bild = png ? pngLesen(png) : null;
  const messung = androidMessung({ xml, dichte, paket, bild });
  messung.typ = "app";
  const geraet = { id: "android", breite: messung.vw, hoehe: messung.vh, eingabe: "daumen", einhaendig: messung.vw < 700 };
  const url = `Android ${paket || messung.titel}${modell ? ` (${modell})` : ""}`;
  return personas.map((persona) => {
    const ergebnis = bewerten(messung, persona, geraet);
    return { url, titel: messung.titel, persona: persona.id, geraet: "android", kennzahlen: kennzahlenAus(messung), aufgaben: [], textAuszug: messung.text.slice(0, 2500), android: messung.android, ergebnis };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, std = null) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
  const paket = arg("paket"), dump = arg("dump");
  if (!paket && !dump) { console.error("Aufruf: leifui android --paket com.beispiel.app  (oder --dump datei.xml [--bild datei.png] [--dichte 420])"); process.exit(2); }
  const daten = await personasLaden();
  const wahl = arg("persona", "benannt");
  const personas = daten.personas.map(personaVollstaendig).filter((p) => wahl === "alle" || wahl === "benannt" || wahl.split(",").includes(p.id));
  if (!personas.length) { console.error(`Keine Persona „${wahl}“.`); process.exit(2); }
  try {
    const quelle = dump
      ? { xml: await readFile(dump, "utf8"), png: arg("bild") ? await readFile(arg("bild")) : null, dichte: Number(arg("dichte", 160)), modell: "" }
      : await bildschirmHolen({ paket, seriell: arg("seriell"), wartenMs: Number(arg("warten", 3)) * 1000 });
    const laeufe = androidBewerten({ ...quelle, paket, personas });
    const ausgabe = berichtOrdner();
    await mkdir(ausgabe, { recursive: true });
    if (quelle.png) await writeFile(path.join(ausgabe, "android.png"), quelle.png);
    await writeFile(path.join(ausgabe, "android-dump.xml"), quelle.xml);
    await writeFile(path.join(ausgabe, "testpersonen.json"), JSON.stringify({ zeit: new Date().toISOString(), personas: personas.map(({ id, name, alter }) => ({ id, name, alter })), laeufe }, null, 2));
    await writeFile(path.join(ausgabe, "testpersonen.md"), berichtMd(laeufe, { personas }));
    for (const l of laeufe) console.log(`${ampelZeile(l.ergebnis.bereiche)}  ${l.persona.padEnd(9)} android  ${l.url}  (${l.ergebnis.befunde.length} Befunde, ${l.android.bedienbar} Bedienelemente)`);
    console.log(`\nBericht: ${path.join(ausgabe, "testpersonen.md")}`);
  } catch (e) { console.error(`FEHLER ${e.message}`); process.exit(1); }
}

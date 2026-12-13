#!/usr/bin/env node
// LeifUI Live-Tester: Projektprofil und Empfehlungen auf der Kommandozeile (auch vom MCP-Server genutzt).
//   node leifui/src/leifui-profil.mjs zeigen
//   node leifui/src/leifui-profil.mjs setzen '{"designziel":"…","zielgruppe":"16–24, Handy"}'
//   node leifui/src/leifui-profil.mjs empfehlungen          (aus dem letzten Lauf)
//   node leifui/src/leifui-profil.mjs annehmen|ablehnen|zuruecksetzen <id> [Grund]
//   node leifui/src/leifui-profil.mjs empfehlungen-aus|empfehlungen-an
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PROFIL_DATEI, profilNormalisieren, profilSetzen, offeneFragen, projektErkennen } from "./testpersonen-profil.mjs";
import { empfehlen, entscheiden } from "./testpersonen-empfehlungen.mjs";

import { DATEN, berichtOrdner, projektWurzel } from "./orte.mjs";
export { projektWurzel };

export async function profilLaden(wurzel = projektWurzel()) {
  const text = await readFile(path.join(wurzel, PROFIL_DATEI), "utf8").catch(() => null);
  return { profil: profilNormalisieren(text ? JSON.parse(text) : null), vorhanden: Boolean(text) };
}
export async function profilSpeichern(profil, wurzel = projektWurzel()) {
  await writeFile(path.join(wurzel, PROFIL_DATEI), JSON.stringify(profil, null, 2) + "\n");
}

/** Projekt erkennen: package.json und Dateiliste (git ls-files, sonst leer). */
export async function projektLaden(wurzel = projektWurzel()) {
  const paket = JSON.parse(await readFile(path.join(wurzel, "package.json"), "utf8").catch(() => "null"));
  let dateien = [];
  try { dateien = execFileSync("git", ["ls-files"], { cwd: wurzel, encoding: "utf8", maxBuffer: 32 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean); } catch {}
  return projektErkennen(paket, dateien);
}

export async function katalogLaden() {
  return JSON.parse(await readFile(path.join(DATEN, "empfehlungen.json"), "utf8"));
}

/** Letzter Lauf aus dem Berichtsordner (oder null). */
export async function letzterLauf() {
  return JSON.parse(await readFile(path.join(berichtOrdner(), "testpersonen.json"), "utf8").catch(() => "null"));
}

const tokenArtenAus = (laeufe) => Math.max(0, ...laeufe.map((l) => Object.keys(l.design?.tokens?.treue || {}).length));

export async function empfehlungenBerechnen({ profil = null, laeufe = null } = {}) {
  const p = profil || (await profilLaden()).profil;
  const l = laeufe || (await letzterLauf())?.laeufe || [];
  return empfehlen(await katalogLaden(), { profil: p, laeufe: l, projekt: await projektLaden(), tokenArten: tokenArtenAus(l) });
}

// ── Kommandozeile ─────────────────────────────────────────────────────────
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [befehl = "zeigen", a1, ...rest] = process.argv.slice(2);
  const { profil, vorhanden } = await profilLaden();
  const ausgabe = (x) => console.log(JSON.stringify(x, null, 2));
  if (befehl === "zeigen") {
    const lauf = await letzterLauf();
    ausgabe({ datei: path.join(projektWurzel(), PROFIL_DATEI), vorhanden, profil, offeneFragen: offeneFragen(profil, { projekt: await projektLaden(), letzterStil: lauf?.laeufe?.[0]?.design?.stil?.stil }) });
  } else if (befehl === "setzen") {
    const neu = profilSetzen(profil, JSON.parse(a1 || "{}"));
    await profilSpeichern(neu); ausgabe(neu);
  } else if (befehl === "empfehlungen") {
    ausgabe(await empfehlungenBerechnen({ profil }));
  } else if (["annehmen", "ablehnen", "zuruecksetzen", "empfehlungen-aus", "empfehlungen-an"].includes(befehl)) {
    const art = { "empfehlungen-aus": "alle-aus", "empfehlungen-an": "alle-an" }[befehl] || befehl;
    if (!a1 && !befehl.startsWith("empfehlungen-")) { console.error("Bitte die id der Empfehlung angeben."); process.exit(1); }
    const neu = entscheiden(profil, a1, art, { grund: rest.join(" ") });
    await profilSpeichern(neu); ausgabe(neu.empfehlungen);
  } else { console.error(`Unbekannter Befehl „${befehl}“.`); process.exit(1); }
}

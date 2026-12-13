#!/usr/bin/env node
// LeifUI – KI-Juror mit Rubrik gegen das Goldset messen (TRAINING-KONZEPT.md, Phase 3).
//   node leifui/src/gold-juror.mjs [werkzeuge/berichte/gold-apps] [--anzahl 42] [--parallel 4] [--modell sonnet] [--neu]
// Liest gold-stabil.json (stabile Paare aus gold-wiederholung-auswerten.mjs), fragt Claude Code (claude -p, lokale Anmeldung,
// kein API-Schlüssel) je Paar zweimal mit vertauschter Reihenfolge und schreibt juror.json (fortsetzbar). Die Bilder gehen an
// Anthropic; sie sind hier öffentliche Startseiten. Bildgröße 420 px Breite, um Kosten zu sparen.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { projektWurzel, DATEN, PAKET } from "./orte.mjs";
import { claudeUmgebung, kiNachricht } from "./claude.mjs";
import { JUROR_SCHEMA, jurorAuftrag, jurorAntwortLesen, urteilVerbinden, jurorGuete } from "./juror-regeln.mjs";

const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : std; };
const ordner = path.resolve(projektWurzel(), process.argv.slice(2).find((a, i, l) => !a.startsWith("--") && !["--anzahl", "--parallel", "--modell", "--quelle", "--ziel", "--datei"].includes(l[i - 1])) || "werkzeuge/berichte/gold-apps");
const MODELL = arg("modell", "sonnet");
const PARALLEL = Number(arg("parallel", 4));
const lesen = async (d) => JSON.parse(await readFile(d, "utf8"));
const ohneRubrik = process.argv.includes("--ohne-rubrik");
const rubrik = ohneRubrik ? { kriterien: [], version: 0 } : await lesen(path.join(DATEN, "rubrik.json"));
const profil = await lesen(path.join(projektWurzel(), "leifui.json")).catch(() => ({}));
const ziel = arg("ziel", profil.designziel || "klar verständlich und einfach zu bedienen");
const daten = Object.fromEntries((await lesen(path.join(ordner, "daten.json"))).map((d) => [d.design, d]));
// Quelle „stabil“: stabile Paare deines Urteils (gold-stabil.json). Quelle „ruf“: zufällige Paare „gut gegen schwach“ aus daten.json
// (Vorannahme als Maßstab, ohne dein Urteil), z. B. für einen frischen Prüfstand mit bekannten Apps.
let stabil;
if (arg("quelle", "stabil") === "ruf") {
  const gut = Object.values(daten).filter((d) => d.gruppe === "gut" && !d.leer).map((d) => d.design), schwach = Object.values(daten).filter((d) => d.gruppe === "schwach" && !d.leer).map((d) => d.design);
  const alle = gut.flatMap((g) => schwach.map((s) => ({ sieger: g, verlierer: s })));
  let q = 11; const r = () => (q = (q * 48271) % 2147483647) / 2147483647;
  for (let i = alle.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [alle[i], alle[k]] = [alle[k], alle[i]]; }
  stabil = alle.slice(0, Number(arg("anzahl", 50))).map((p, n) => ({ id: n + 1, ...p }));
} else {
  stabil = await lesen(path.join(ordner, "gold-stabil.json"));
  stabil = stabil.slice(0, Number(arg("anzahl", stabil.length)));
}

// Verkleinerte Bilder (Breite 420) mit der Python-Umgebung von UIClip; ohne sie die Originale.
const klein = path.join(ordner, "bilder-klein");
await mkdir(klein, { recursive: true });
const py = path.join(PAKET, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
function kleinBild(name) {
  const ziel = path.join(klein, `${name}.png`), quelle = path.join(ordner, daten[name].bild);
  if (!existsSync(ziel) && existsSync(py)) spawnSync(py, ["-c", "import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert('RGB');w=420;i.resize((w,int(i.height*w/i.width))).save(sys.argv[2])", quelle, ziel]);
  return existsSync(ziel) ? ziel : quelle;
}

function claudeFragen(system, text, bilder) {
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--input-format", "stream-json", "--model", MODELL, "--effort", "low",
    "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
    "--system-prompt", system, "--json-schema", JSON.stringify(JUROR_SCHEMA)];
  const versuch = (mitShell) => new Promise((ok, fehlschlag) => {
    const teile = mitShell ? args.map((a) => (a === "" || /[\s()&|<>^"{}]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)) : args;
    const p = spawn("claude", teile, { cwd: ordner, shell: mitShell, windowsHide: true, env: claudeUmgebung(process.env) });
    let aus = "", fehler = "";
    p.on("spawn", () => p.stdin.end(kiNachricht(text, bilder)));
    p.stdout.on("data", (d) => { aus += d; });
    p.stderr.on("data", (d) => { fehler += d; });
    p.on("error", fehlschlag);
    p.on("close", (code) => {
      const ende = aus.split("\n").map((z) => { try { return JSON.parse(z); } catch { return null; } }).filter((e) => e?.type === "result").at(-1);
      if (ende) ok(ende); else fehlschlag(new Error(`claude endete mit ${code}: ${fehler.slice(0, 300)}`));
    });
  });
  return versuch(false).catch((e) => (e.code === "ENOENT" || e.code === "EINVAL" ? versuch(true) : Promise.reject(e)));
}

const { system, prompt } = jurorAuftrag(ziel, rubrik);
const datei = path.join(ordner, arg("datei", ohneRubrik ? "juror-ohne-rubrik.json" : "juror.json"));
const stand = process.argv.includes("--neu") ? null : await lesen(datei).catch(() => null);
const ergebnis = stand?.modell === MODELL ? stand : { modell: MODELL, rubrik: rubrik.version, ziel, paare: [] };
let z = 5; const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
const aufgaben = [];
for (const s of stabil) {
  const schon = ergebnis.paare.find((p) => p.id === s.id);
  const tausch = zufall() < 0.5; // Position des Siegers im Paar
  const erste = tausch ? s.verlierer : s.sieger, zweite = tausch ? s.sieger : s.verlierer;
  if (schon?.l1 && schon?.l2) continue;
  aufgaben.push({ id: s.id, erste, zweite, erwartet: erste === s.sieger ? "erste" : "zweite" });
}
console.log(`${aufgaben.length} Paare offen (${ergebnis.paare.length} schon fertig), Modell ${MODELL}, ${PARALLEL} parallel.`);

async function lauf(a, vertauscht) {
  const [x, y] = vertauscht ? [a.zweite, a.erste] : [a.erste, a.zweite];
  const bilder = [x, y].map((n) => ({ media_type: "image/png", data: null, pfad: kleinBild(n) }));
  for (const b of bilder) b.data = (await readFile(b.pfad)).toString("base64");
  const ende = await claudeFragen(system, prompt, bilder.map(({ media_type, data }) => ({ media_type, data })));
  const antwort = jurorAntwortLesen(ende);
  if (!antwort) throw new Error(`keine lesbare Antwort: ${String(ende.result || "").slice(0, 150)}`);
  return antwort;
}
async function bearbeite(a) {
  try {
    const [l1, l2] = await Promise.all([lauf(a, false), lauf(a, true)]);
    const urteil = urteilVerbinden(l1, l2);
    ergebnis.paare = ergebnis.paare.filter((p) => p.id !== a.id).concat({ ...a, l1, l2, urteil });
    const treffer = urteil === a.erwartet ? "✓" : urteil === "unsicher" || urteil === "gleich" ? "?" : "✗";
    console.log(`${treffer} Paar ${a.id}: ${a.erste} / ${a.zweite} → ${urteil} (erwartet ${a.erwartet})`);
  } catch (e) { console.log(`FEHLER Paar ${a.id}: ${e.message.split("\n")[0]}`); }
  await writeFile(datei, JSON.stringify({ ...ergebnis, guete: jurorGuete(ergebnis.paare) }, null, 2));
}
let nächste = 0;
await Promise.all(Array.from({ length: PARALLEL }, async () => { while (nächste < aufgaben.length) await bearbeite(aufgaben[nächste++]); }));
const g = jurorGuete(ergebnis.paare);
await writeFile(datei, JSON.stringify({ ...ergebnis, guete: g }, null, 2));
const pr = (x) => (x == null ? "–" : `${(x * 100).toFixed(0)} %`);
console.log(`\nJuror (${MODELL}): ${g.paare} Paare, entschieden ${g.entschieden} (${pr(g.abdeckung)}), Treffer ${g.treffer} = ${pr(g.quote)}, unsicher ${g.unsicher}, gleich ${g.gleich}, Anteil „A“ ${pr(g.anteilA)}.`);

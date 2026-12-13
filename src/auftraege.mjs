// LeifUI Auftrags-Postfach (Dateisystem): .leifui/auftraege/*.md + status.json für MCP und UI lesen/abhaken.
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { projektWurzel } from "./orte.mjs";
import { auftragZusammenfassen, auftraegeOrdnen, statusAktualisieren } from "./auftraege-regeln.mjs";

const ordnerVon = (wurzel = projektWurzel()) => path.join(wurzel, ".leifui", "auftraege");
const statusPfad = (wurzel) => path.join(ordnerVon(wurzel), "status.json");

async function statusLaden(wurzel) {
  return JSON.parse(await readFile(statusPfad(wurzel), "utf8").catch(() => "{}"));
}

/** Listet alle Aufträge aus .leifui/auftraege/ (neueste & offene zuerst). */
export async function auftraegeLaden(wurzel = projektWurzel(), { nurOffen = false } = {}) {
  const dir = ordnerVon(wurzel);
  if (!existsSync(dir)) return [];
  const status = await statusLaden(wurzel);
  const dateien = (await readdir(dir)).filter((f) => f.endsWith(".md"));
  const liste = [];
  for (const f of dateien) {
    const id = f.replace(/\.md$/i, "");
    const md = await readFile(path.join(dir, f), "utf8");
    liste.push(auftragZusammenfassen(id, md, status[id]));
  }
  return auftraegeOrdnen(liste, { nurOffen });
}

/** Liest einen einzelnen Auftrag vollständig samt Markdown und aktuellem Status. */
export async function auftragLesen(id, wurzel = projektWurzel()) {
  const cleanId = path.basename(String(id || "").replace(/\.md$/i, "").trim());
  if (!cleanId) throw new Error("Auftrags-ID fehlt.");
  const pfad = path.join(ordnerVon(wurzel), `${cleanId}.md`);
  if (!existsSync(pfad)) throw new Error(`Auftrag „${cleanId}“ nicht gefunden.`);
  const md = await readFile(pfad, "utf8");
  const status = await statusLaden(wurzel);
  return { ...auftragZusammenfassen(cleanId, md, status[cleanId]), markdown: md, datei: pfad };
}

/** Markiert einen Auftrag als erledigt (oder wieder offen) in .leifui/auftraege/status.json. */
export async function auftragMarkieren(id, { erledigt = true, notiz = "" } = {}, wurzel = projektWurzel()) {
  const cleanId = path.basename(String(id || "").replace(/\.md$/i, "").trim());
  if (!cleanId) throw new Error("Auftrags-ID fehlt.");
  const dir = ordnerVon(wurzel);
  if (!existsSync(path.join(dir, `${cleanId}.md`))) throw new Error(`Auftrag „${cleanId}“ nicht gefunden.`);
  await mkdir(dir, { recursive: true });
  const alt = await statusLaden(wurzel);
  const neu = statusAktualisieren(alt, cleanId, { erledigt, notiz });
  await writeFile(statusPfad(wurzel), JSON.stringify(neu, null, 2));
  return { id: cleanId, ...neu[cleanId] };
}

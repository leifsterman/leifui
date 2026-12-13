#!/usr/bin/env node
// LeifUI Init (Baustein I1): legt leifui.json und optional .mcp.json im aktuellen Projekt an.
//   leifui init [--ziel "…"] [--stil minimal] [--zielgruppe "…"] [--url "http://…"] [--mcp] [--force] [--json]
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAKET, projektWurzel } from "./orte.mjs";
import { initProfil, mcpKonfig } from "./init-regeln.mjs";

export async function projektInitialisieren({ wurzel = projektWurzel(), designziel, stil, zielgruppe, seiten = [], mcp = false, force = false } = {}) {
  const profilPfad = path.join(wurzel, "leifui.json");
  let profilGeschrieben = false;
  let profil;
  if (!existsSync(profilPfad) || force) {
    profil = initProfil({ designziel, stil, zielgruppe, seiten });
    await writeFile(profilPfad, JSON.stringify(profil, null, 2) + "\n");
    profilGeschrieben = true;
  } else {
    profil = JSON.parse(await readFile(profilPfad, "utf8"));
  }

  const konfig = mcpKonfig({ paketPfad: PAKET });
  let mcpGeschrieben = false;
  const mcpPfad = path.join(wurzel, ".mcp.json");
  if (mcp) {
    const alt = existsSync(mcpPfad) ? JSON.parse(await readFile(mcpPfad, "utf8").catch(() => "{}")) : {};
    const neu = { ...alt, mcpServers: { ...(alt.mcpServers || {}), ...konfig.mcpJson.mcpServers } };
    await writeFile(mcpPfad, JSON.stringify(neu, null, 2) + "\n");
    mcpGeschrieben = true;
  }

  return { profilPfad, profilGeschrieben, profil, mcpPfad, mcpGeschrieben, konfig };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, std) => { const i = process.argv.indexOf(`--${n}`); return i > 0 && !process.argv[i + 1]?.startsWith("--") ? process.argv[i + 1] : std; };
  const res = await projektInitialisieren({
    designziel: arg("ziel", undefined),
    stil: arg("stil", undefined),
    zielgruppe: arg("zielgruppe", undefined),
    seiten: arg("url", "") ? arg("url", "").split(",").map((s) => s.trim()).filter(Boolean) : [],
    mcp: process.argv.includes("--mcp"),
    force: process.argv.includes("--force"),
  });
  if (process.argv.includes("--json")) console.log(JSON.stringify(res, null, 2));
  else {
    console.log([
      res.profilGeschrieben ? `Angelegt: ${res.profilPfad}` : `Bereits vorhanden: ${res.profilPfad} (mit --force überschreiben)`,
      ...(res.mcpGeschrieben ? [`Aktualisiert: ${res.mcpPfad}`] : []),
      "",
      "MCP einbinden:",
      `  Claude Code: ${res.konfig.befehle.claude}`,
      `  Codex:       ${res.konfig.befehle.codex}`,
      `  Gemini CLI:  ${res.konfig.befehle.gemini}`,
      "",
      "Nächste Schritte:",
      "  leifui doctor",
      "  leifui pruefen --url https://example.org",
    ].join("\n"));
  }
}

// LeifUI Init – reine Logik: Projektprofil leifui.json und MCP-Einrichtung für Claude Code, Codex & Gemini CLI erzeugen.
import { leeresProfil, profilSetzen } from "./testpersonen-profil.mjs";

/** Erstellt ein sauberes leifui.json Profil aus optionalen Startwerten. */
export function initProfil({ designziel = "ultra-minimal, klar verständlich, trotzdem viele Funktionen", stil = null, zielgruppe = "Erwachsene am Handy und Desktop", seiten = [], aufgaben = [], berichte = ".leifui/berichte" } = {}) {
  const p = profilSetzen(leeresProfil(), {
    ...(designziel ? { designziel } : {}),
    ...(stil ? { stil } : {}),
    ...(zielgruppe ? { zielgruppe } : {}),
    ...(seiten?.length ? { seiten } : {}),
    ...(aufgaben?.length ? { aufgaben } : {}),
  }, { bestaetigen: Boolean(designziel) });
  return { ...p, berichte };
}

/** Erzeugt fertige MCP-Befehle und .mcp.json-Eintrag für das Paketverzeichnis. */
export function mcpKonfig({ paketPfad = "." } = {}) {
  const mcpSkript = `${String(paketPfad).replace(/\\/g, "/")}/src/leifui-mcp.mjs`;
  const geminiPfad = String(paketPfad).replace(/\\/g, "/");
  return {
    mcpJson: {
      mcpServers: {
        leifui: {
          command: "node",
          args: [mcpSkript],
        },
      },
    },
    befehle: {
      claude: `claude mcp add leifui -- node "${mcpSkript}"`,
      codex: `codex mcp add leifui -- node "${mcpSkript}"`,
      gemini: `gemini extensions link "${geminiPfad}"`,
    },
  };
}

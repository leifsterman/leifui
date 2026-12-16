// LeifUI Init – reine Logik: Projektprofil leifui.json und MCP-Einrichtung für Claude Code, Codex & Gemini CLI erzeugen.
import { leeresProfil, profilSetzen } from "./testpersonen-profil.mjs";

/** Erstellt ein sauberes leifui.json Profil aus optionalen Startwerten. */
export function initProfil({ designziel = "ultra-minimal, klar verständlich, trotzdem viele Funktionen", stil = null, zielgruppe = "Erwachsene am Handy und Desktop", seiten = [], aufgaben = [], tokens = null, berichte = ".leifui/berichte" } = {}) {
  const p = profilSetzen(leeresProfil(), {
    ...(designziel ? { designziel } : {}),
    ...(stil ? { stil } : {}),
    ...(zielgruppe ? { zielgruppe } : {}),
    ...(seiten?.length ? { seiten } : {}),
    ...(aufgaben?.length ? { aufgaben } : {}),
    ...(typeof tokens === "string" && tokens.trim() ? { tokens: tokens.trim() } : {}),
  }, { bestaetigen: Boolean(designziel) });
  return { ...p, berichte };
}

const TOKEN_KANDIDATEN = [
  "src/tokens.css",
  "src/styles/tokens.css",
  "src/styles/variables.css",
  "styles/tokens.css",
  "app/globals.css",
  "styles/globals.css",
  "css/tokens.css",
  "tokens.css",
  "anwendung/css/tokens.css",
];

/** Erkennt automatisch Token-CSS, Dev-Server-URL und .gitignore-Status (reine Logik). */
export function projektErkennen({ packageJson = null, vorhandeneDateien = [], gitignore = "" } = {}) {
  const norm = new Set((vorhandeneDateien || []).map((p) => String(p).replace(/\\/g, "/")));
  const tokenDatei = TOKEN_KANDIDATEN.find((k) => norm.has(k)) || null;

  const pkg = packageJson && typeof packageJson === "object" ? packageJson : {};
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const scripts = pkg.scripts && typeof pkg.scripts === "object" ? pkg.scripts : {};
  const devSkript = ["dev", "start", "preview"].find((s) => typeof scripts[s] === "string" && scripts[s].trim()) || null;

  let devUrl = null;
  if ("vite" in deps || "svelte" in deps || "@sveltejs/kit" in deps) devUrl = "http://localhost:5173";
  else if ("astro" in deps) devUrl = "http://localhost:4321";
  else if ("@angular/core" in deps) devUrl = "http://localhost:4200";
  else if ("next" in deps || "react-scripts" in deps) devUrl = "http://localhost:3000";

  const devHinweis = devUrl
    ? `${devUrl}${devSkript ? ` (über npm run ${devSkript})` : ""}`
    : (devSkript ? `npm run ${devSkript}` : null);

  const leifuiIgnoriert = /(^|\r?\n)\s*\.leifui\/?\s*(\r?\n|$)/.test(String(gitignore || ""));
  return { tokenDatei, devSkript, devUrl, devHinweis, leifuiIgnoriert };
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

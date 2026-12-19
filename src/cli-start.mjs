// LeifUI – gemeinsamer, Windows-fester CLI-Starter und isolierte Codex-Konfiguration.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { copyFile, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export function shellArg(a) {
  const s = String(a ?? "");
  return s === "" || /[\s()&|<>^"{}]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
}

/**
 * Sucht unter Windows nach `<cmd>.cmd` im PATH und löst daraus direkt das JS-Einstiegsskript
 * (z. B. `node_modules/@openai/codex/bin/codex.js`), damit Node ohne `cmd.exe` startet
 * (kein Zeilenumbruch-Abschnitt, kein DEP0190, kein verlorenes Quoting).
 */
export function npmCmdEinstieg(cmd, { pathEnv = process.env.PATH, platform = process.platform } = {}) {
  if (platform !== "win32") return null;
  const dirs = String(pathEnv || "").split(path.delimiter).filter(Boolean);
  for (const d of dirs) {
    const cmdPfad = path.join(d, `${cmd}.cmd`);
    if (!existsSync(cmdPfad)) continue;
    try {
      const inhalt = readFileSync(cmdPfad, "utf8");
      const m = inhalt.match(/"%dp0%\\([^"\r\n]+\.(?:m?js))"/i)
        || inhalt.match(/node_modules[\\/][^"\s\r\n]+\.(?:m?js)/i);
      if (!m) continue;
      const rel = (m[1] || m[0]).replace(/\\/g, path.sep);
      const voll = path.resolve(d, rel);
      if (existsSync(voll)) return voll;
    } catch {}
  }
  return null;
}

/** Startet ein CLI-Werkzeug robust (Windows-`.cmd` über direktes `node`, sonst `spawn` mit Timeout). */
export function cliStarten(cmd, args, { stdinText = "", cwd = process.cwd(), env = process.env, zeitMs = 180000, beiStart = null } = {}) {
  const jsEinstieg = npmCmdEinstieg(cmd, { pathEnv: env.PATH || process.env.PATH });
  const versuch = (mitShell) => new Promise((ok, fehlschlag) => {
    const p = !mitShell && jsEinstieg
      ? spawn(process.execPath, [jsEinstieg, ...args], { cwd, shell: false, windowsHide: true, env })
      : mitShell
        ? spawn(`${cmd} ${args.map(shellArg).join(" ")}`, { cwd, shell: true, windowsHide: true, env })
        : spawn(cmd, args, { cwd, shell: false, windowsHide: true, env });
    beiStart?.(p);
    let aus = "", fehler = "", abgelaufen = false;
    const uhr = zeitMs > 0 ? setTimeout(() => {
      abgelaufen = true;
      try { p.kill(); } catch {}
      fehlschlag(new Error(`${cmd} Zeitlimit (${Math.round(zeitMs / 1000)} s) überschritten`));
    }, zeitMs) : null;
    p.on("spawn", () => { if (stdinText) p.stdin.end(stdinText); else p.stdin.end(); });
    p.stdout.on("data", (d) => { aus += d; });
    p.stderr.on("data", (d) => { fehler += d; });
    p.on("error", (err) => { if (uhr) clearTimeout(uhr); if (!abgelaufen) fehlschlag(err); });
    p.on("close", (code) => { if (uhr) clearTimeout(uhr); if (!abgelaufen) ok({ code, aus, fehler }); });
  });
  if (jsEinstieg) return versuch(false);
  return versuch(false).catch((e) => (e.code === "ENOENT" || e.code === "EINVAL" ? versuch(true) : Promise.reject(e)));
}

/**
 * Bereitet ein temporäres CODEX_HOME ohne `[mcp_servers.*]` und Hooks vor
 * (verhindert 60-s-MCP-OAuth-Hänger auf Windows bei headless `codex exec`).
 */
export async function codexIsoliertVorbereiten({ modell = "" } = {}) {
  const homeDir = await mkdtemp(path.join(os.tmpdir(), "leifui-codex-home-"));
  const origDir = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
  const authPfad = path.join(origDir, "auth.json");
  if (existsSync(authPfad)) await copyFile(authPfad, path.join(homeDir, "auth.json")).catch(() => {});

  const zeilen = ['model_reasoning_effort = "low"'];
  if (!modell || modell === "sonnet") {
    const cfg = await readFile(path.join(origDir, "config.toml"), "utf8").catch(() => "");
    const m = cfg.match(/^\s*model\s*=\s*["']([^"'\r\n]+)["']/m);
    if (m) zeilen.unshift(`model = "${m[1]}"`);
  }
  await writeFile(path.join(homeDir, "config.toml"), zeilen.join("\n") + "\n");
  return { homeDir, env: { ...process.env, CODEX_HOME: homeDir } };
}

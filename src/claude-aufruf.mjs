// LeifUI – ein strukturierter Aufruf von Claude Code (claude -p, lokale Anmeldung, keine Werkzeuge) mit JSON-Schema.
import { spawn } from "node:child_process";
import { claudeUmgebung, kiNachricht } from "./claude.mjs";

export function claudeStruktur(system, text, schema, { bilder = [], modell = "sonnet", cwd = process.cwd(), aufwand = "low" } = {}) {
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--input-format", "stream-json", "--model", modell, "--effort", aufwand,
    "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "--system-prompt", system, "--json-schema", JSON.stringify(schema)];
  const versuch = (mitShell) => new Promise((ok, fehlschlag) => {
    const teile = mitShell ? args.map((a) => (a === "" || /[\s()&|<>^"{}]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)) : args;
    const p = spawn("claude", teile, { cwd, shell: mitShell, windowsHide: true, env: claudeUmgebung(process.env) });
    let aus = "", fehler = "";
    p.on("spawn", () => p.stdin.end(kiNachricht(text, bilder)));
    p.stdout.on("data", (d) => { aus += d; }); p.stderr.on("data", (d) => { fehler += d; });
    p.on("error", fehlschlag);
    p.on("close", (code) => {
      const ende = aus.split("\n").map((z) => { try { return JSON.parse(z); } catch { return null; } }).filter((e) => e?.type === "result").at(-1);
      if (!ende) return fehlschlag(new Error(`claude endete mit ${code}: ${fehler.slice(0, 300)}`));
      const so = ende.structured_output ?? (() => { try { return JSON.parse(ende.result); } catch { const m = String(ende.result || "").match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch { return null; } } })();
      so ? ok(so) : fehlschlag(new Error(`Keine lesbare Antwort: ${String(ende.result || "").slice(0, 150)}`));
    });
  });
  return versuch(false).catch((e) => (e.code === "ENOENT" || e.code === "EINVAL" ? versuch(true) : Promise.reject(e)));
}

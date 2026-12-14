// LeifUI Tools – Claude Code als Kommandozeile ansprechen (KI-Stufe des Live-Testers, KI-Werkstatt).

/**
 * Umgebung für Claude als Helfer: ohne die Variablen einer umgebenden Claude-Sitzung.
 * Startet man das Studio aus Claude Code heraus, erbt es deren kurzlebige Anmeldung
 * (Proxy-Adresse, Sitzungskennungen). Endet jene Sitzung, scheitert jeder Aufruf mit
 * „nicht angemeldet“, obwohl Claude Code selbst angemeldet ist. Ohne diese Variablen
 * nimmt `claude` die eigene, dauerhafte Anmeldung. Eigene Einstellungen wie
 * CLAUDE_CONFIG_DIR oder ANTHROPIC_API_KEY bleiben.
 */
export function claudeUmgebung(env = {}) {
  const geerbt = Boolean(env.CLAUDECODE || env.CLAUDE_CODE_ENTRYPOINT || env.CLAUDE_CODE_SDK_HAS_HOST_AUTH_REFRESH);
  const aus = {};
  for (const [k, v] of Object.entries(env)) {
    if (/^(CLAUDECODE|CLAUDE_PID|CLAUDE_EFFORT|CLAUDE_CODE_.+|CLAUDE_AGENT_SDK_.+|CLAUDE_PREVIEW_.+)$/.test(k)) continue;
    if (geerbt && k === "ANTHROPIC_BASE_URL") continue;
    aus[k] = v;
  }
  return aus;
}

/** Erste Nachricht an Claude als stream-json: Text plus Bilder. */
export const kiNachricht = (text, bilder = []) => JSON.stringify({
  type: "user",
  message: { role: "user", content: [{ type: "text", text: String(text) }, ...bilder.map((b) => ({ type: "image", source: { type: "base64", media_type: b.media_type, data: b.data } }))] },
}) + "\n";

/**
 * Eine Frage an Claude Code (`claude -p`) ohne Werkzeuge, mit strukturierter Antwort nach JSON-Schema.
 * Nutzt die lokale Claude-Code-Anmeldung, keinen API-Schlüssel. Gibt das Ergebnis-Objekt zurück
 * (`structured_output`, sonst aus `result` gelesen) und die Kosten, soweit Claude Code sie meldet.
 */
export async function claudeFragen({ system, text, bilder = [], schema, modell = "sonnet", aufwand = "low", cwd = process.cwd() }) {
  const { spawn } = await import("node:child_process");
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--input-format", "stream-json", "--model", modell, "--effort", aufwand,
    "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
    "--system-prompt", system, ...(schema ? ["--json-schema", JSON.stringify(schema)] : [])];
  const versuch = (mitShell) => new Promise((ok, fehlschlag) => {
    const teile = mitShell ? args.map((a) => (a === "" || /[\s()&|<>^"{}]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)) : args;
    const p = spawn("claude", teile, { cwd, shell: mitShell, windowsHide: true, env: claudeUmgebung(process.env) });
    let aus = "", fehler = "";
    p.on("spawn", () => p.stdin.end(kiNachricht(text, bilder)));
    p.stdout.on("data", (d) => { aus += d; });
    p.stderr.on("data", (d) => { fehler += d; });
    p.on("error", fehlschlag);
    p.on("close", (code) => {
      const ende = aus.split("\n").map((z) => { try { return JSON.parse(z); } catch { return null; } }).filter((e) => e?.type === "result").at(-1);
      if (!ende) return fehlschlag(new Error(`claude endete mit ${code}: ${fehler.slice(0, 300)}`));
      let antwort = ende.structured_output ?? null;
      if (!antwort && typeof ende.result === "string") {
        const m = ende.result.match(/\{[\s\S]*\}/);
        try { antwort = m ? JSON.parse(m[0]) : null; } catch { antwort = null; }
      }
      ok({ antwort, kostenUsd: ende.total_cost_usd ?? null, roh: ende });
    });
  });
  // Unter Windows ist „claude“ oft ein .cmd-Skript, das nur über die Shell startet.
  return versuch(false).catch((e) => (e.code === "ENOENT" || e.code === "EINVAL" ? versuch(true) : Promise.reject(e)));
}

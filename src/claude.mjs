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

// LeifUI – Juror als Bibliothek: zwei Bilder in beiden Reihenfolgen von Claude (claude -p, lokale Anmeldung) vergleichen lassen.
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { DATEN } from "./orte.mjs";
import { claudeUmgebung, kiNachricht } from "./claude.mjs";
import { JUROR_SCHEMA, jurorAuftrag, jurorAntwortLesen, urteilVerbinden } from "./juror-regeln.mjs";

export async function rubrikLaden() { return JSON.parse(await readFile(path.join(DATEN, "rubrik.json"), "utf8")); }

function claudeFragen(system, text, bilder, { modell = "sonnet", cwd = process.cwd() } = {}) {
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--input-format", "stream-json", "--model", modell, "--effort", "low",
    "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "--system-prompt", system, "--json-schema", JSON.stringify(JUROR_SCHEMA)];
  const versuch = (mitShell) => new Promise((ok, fehlschlag) => {
    const teile = mitShell ? args.map((a) => (a === "" || /[\s()&|<>^"{}]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)) : args;
    const p = spawn("claude", teile, { cwd, shell: mitShell, windowsHide: true, env: claudeUmgebung(process.env) });
    let aus = "", fehler = "";
    p.on("spawn", () => p.stdin.end(kiNachricht(text, bilder)));
    p.stdout.on("data", (d) => { aus += d; }); p.stderr.on("data", (d) => { fehler += d; });
    p.on("error", fehlschlag);
    p.on("close", (code) => {
      const ende = aus.split("\n").map((z) => { try { return JSON.parse(z); } catch { return null; } }).filter((e) => e?.type === "result").at(-1);
      if (ende) ok(ende); else fehlschlag(new Error(`claude endete mit ${code}: ${fehler.slice(0, 300)}`));
    });
  });
  return versuch(false).catch((e) => (e.code === "ENOENT" || e.code === "EINVAL" ? versuch(true) : Promise.reject(e)));
}

/**
 * Vergleicht zwei Bilder (Dateipfade oder { data (base64), media_type }). Fragt zweimal, zweites Mal vertauscht.
 * @returns {{ urteil: "erste"|"zweite"|"gleich"|"unsicher", l1, l2 }}
 */
export async function jurorVergleich(erstes, zweites, { ziel = "klar verständlich und einfach zu bedienen", rubrik = null, modell = "sonnet", cwd } = {}) {
  const r = rubrik || await rubrikLaden();
  const bild = async (b) => (typeof b === "string" ? { media_type: /\.jpe?g$/i.test(b) ? "image/jpeg" : "image/png", data: (await readFile(b)).toString("base64") } : b);
  const [x, y] = [await bild(erstes), await bild(zweites)];
  const { system, prompt } = jurorAuftrag(ziel, r);
  const frage = async (a, b) => { const ende = await claudeFragen(system, prompt, [a, b], { modell, cwd }); const antwort = jurorAntwortLesen(ende); if (!antwort) throw new Error(`Juror: keine lesbare Antwort (${String(ende.result || "").slice(0, 120)})`); return antwort; };
  const [l1, l2] = await Promise.all([frage(x, y), frage(y, x)]);
  return { urteil: urteilVerbinden(l1, l2), l1, l2 };
}

// LeifUI – Juror als Bibliothek: zwei Bilder in beiden Reihenfolgen per lokalem KI-CLI vergleichen lassen.
// Unterstützt Claude Code (`claude -p`, Standard), Codex CLI (`codex exec -i ... --output-schema`) und Gemini CLI (`gemini -p ... -o json`).
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DATEN } from "./orte.mjs";
import { claudeUmgebung, kiNachricht } from "./claude.mjs";
import { JUROR_SCHEMA, anbieterNormalisieren, jurorAuftrag, jurorAntwortLesen, urteilVerbinden } from "./juror-regeln.mjs";

export async function rubrikLaden(name = "rubrik") {
  const clean = String(name || "rubrik").trim();
  if (clean === "rubrik" || clean === "standard") return JSON.parse(await readFile(path.join(DATEN, "rubrik.json"), "utf8"));
  if (clean === "prinzipien") return JSON.parse(await readFile(path.join(DATEN, "rubrik-prinzipien.json"), "utf8"));
  const pfad = existsSync(path.join(DATEN, clean)) ? path.join(DATEN, clean) : path.resolve(clean);
  return JSON.parse(await readFile(pfad, "utf8"));
}

function prozess(cmd, args, { stdinText = "", cwd = process.cwd(), env = process.env } = {}) {
  const versuch = (mitShell) => new Promise((ok, fehlschlag) => {
    const teile = mitShell ? args.map((a) => (a === "" || /[\s()&|<>^"{}]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)) : args;
    const p = spawn(cmd, teile, { cwd, shell: mitShell, windowsHide: true, env });
    let aus = "", fehler = "";
    p.on("spawn", () => { if (stdinText) p.stdin.end(stdinText); else p.stdin.end(); });
    p.stdout.on("data", (d) => { aus += d; }); p.stderr.on("data", (d) => { fehler += d; });
    p.on("error", fehlschlag);
    p.on("close", (code) => ok({ code, aus, fehler }));
  });
  return versuch(false).catch((e) => (e.code === "ENOENT" || e.code === "EINVAL" ? versuch(true) : Promise.reject(e)));
}

async function claudeFragen(system, text, bilder, { modell = "sonnet", cwd = process.cwd() } = {}) {
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--input-format", "stream-json", "--model", modell, "--effort", "low",
    "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "--system-prompt", system, "--json-schema", JSON.stringify(JUROR_SCHEMA)];
  const r = await prozess("claude", args, { stdinText: kiNachricht(text, bilder), cwd, env: claudeUmgebung(process.env) });
  const ende = r.aus.split("\n").map((z) => { try { return JSON.parse(z); } catch { return null; } }).filter((e) => e?.type === "result").at(-1);
  if (ende) return ende;
  throw new Error(`claude endete mit ${r.code}: ${r.fehler.slice(0, 300)}`);
}

async function codexFragen(system, text, bildPfade, { modell = "", cwd = process.cwd() } = {}) {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-codex-"));
  const schemaDatei = path.join(tmp, "schema.json");
  const ausDatei = path.join(tmp, "antwort.json");
  try {
    await writeFile(schemaDatei, JSON.stringify({ ...JUROR_SCHEMA, additionalProperties: false }));
    const args = ["exec", "--output-schema", schemaDatei, "-o", ausDatei];
    if (modell && modell !== "sonnet") args.push("-m", modell);
    for (const p of bildPfade) args.push("-i", p);
    args.push("-");
    const r = await prozess("codex", args, { stdinText: `${system}\n\n${text}`, cwd });
    const inhalt = await readFile(ausDatei, "utf8").catch(() => r.aus);
    if (r.code !== 0 && !inhalt.trim()) throw new Error(`codex endete mit ${r.code}: ${r.fehler.slice(0, 300)}`);
    return inhalt;
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}

async function geminiFragen(system, text, bildPfade, { modell = "", cwd = process.cwd() } = {}) {
  const schemaText = JSON.stringify(JUROR_SCHEMA);
  const prompt = `${system}\n\n${text}\n\nBild 1 (A): @${bildPfade[0]}\nBild 2 (B): @${bildPfade[1]}\n\nAntworte ausschließlich als gültiges JSON gemäß diesem Schema (kein Markdown drumherum):\n${schemaText}`;
  const args = ["--skip-trust", "-o", "json"];
  if (modell && modell !== "sonnet") args.push("-m", modell);
  args.push("-p", prompt);
  const r = await prozess("gemini", args, { cwd });
  if (r.code !== 0 && !r.aus.trim()) throw new Error(`gemini endete mit ${r.code}: ${r.fehler.slice(0, 300)}`);
  try {
    const j = JSON.parse(r.aus);
    return j.response ?? j.result ?? r.aus;
  } catch {
    return r.aus;
  }
}

async function alsTempBild(b, tmp, name) {
  if (typeof b === "string") return path.resolve(b);
  const ext = /jpe?g/i.test(b.media_type || "") ? ".jpg" : ".png";
  const pfad = path.join(tmp, `${name}${ext}`);
  await writeFile(pfad, Buffer.from(b.data, "base64"));
  return pfad;
}

/**
 * Vergleicht zwei Bilder (Dateipfade oder { data (base64), media_type }). Fragt zweimal, zweites Mal vertauscht.
 * @returns {{ urteil: "erste"|"zweite"|"gleich"|"unsicher", l1, l2 }}
 */
export async function jurorVergleich(erstes, zweites, { ziel = "klar verständlich und einfach zu bedienen", rubrik = null, rubrikName = "rubrik", modell = "sonnet", anbieter = process.env.LEIFUI_ANBIETER || "claude", cwd } = {}) {
  const provider = anbieterNormalisieren(anbieter);
  const r = rubrik || await rubrikLaden(rubrikName);
  const { system, prompt } = jurorAuftrag(ziel, r);
  if (provider === "claude") {
    const bild = async (b) => (typeof b === "string" ? { media_type: /\.jpe?g$/i.test(b) ? "image/jpeg" : "image/png", data: (await readFile(b)).toString("base64") } : b);
    const [x, y] = [await bild(erstes), await bild(zweites)];
    const frage = async (a, b) => { const ende = await claudeFragen(system, prompt, [a, b], { modell, cwd }); const antwort = jurorAntwortLesen(ende); if (!antwort) throw new Error(`Juror: keine lesbare Antwort (${String(ende.result || "").slice(0, 120)})`); return antwort; };
    const [l1, l2] = await Promise.all([frage(x, y), frage(y, x)]);
    return { urteil: urteilVerbinden(l1, l2), l1, l2 };
  }
  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-juror-"));
  try {
    const [p1, p2] = [await alsTempBild(erstes, tmp, "a"), await alsTempBild(zweites, tmp, "b")];
    const fn = provider === "codex" ? codexFragen : geminiFragen;
    const frage = async (a, b) => { const roh = await fn(system, prompt, [a, b], { modell, cwd }); const antwort = jurorAntwortLesen(roh); if (!antwort) throw new Error(`Juror (${provider}): keine lesbare Antwort (${String(roh || "").slice(0, 120)})`); return antwort; };
    const [l1, l2] = await Promise.all([frage(p1, p2), frage(p2, p1)]);
    return { urteil: urteilVerbinden(l1, l2), l1, l2 };
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}

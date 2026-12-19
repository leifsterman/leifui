// LeifUI Atelier – Verbindung zum lokalen Server für PowerShell-Befehle und MCP. Startet ihn bei Bedarf im Hintergrund.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { SRC, projektWurzel } from "./orte.mjs";
import { serverDatei } from "./atelier-server.mjs";

const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function laufend() {
  const j = await readFile(serverDatei(), "utf8").then(JSON.parse).catch(() => null);
  if (!j?.port || !j.token) return null;
  const r = await fetch(`http://127.0.0.1:${j.port}/api/atelier/puls`, { headers: { "x-leifui-token": j.token }, signal: AbortSignal.timeout(3000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  return r?.leifui === "atelier" ? j : null;
}

/** @returns {{ adresse: string, holen(pfad): Promise<any>, tun(aktion, daten): Promise<any>, warten(job, beiSchritt): Promise<any> }} */
export async function atelierVerbinden() {
  let s = await laufend();
  if (!s) {
    // Ohne Nutzung beendet sich der Hintergrundserver nach zwei Stunden selbst.
    spawn(process.execPath, [path.join(SRC, "ui.mjs"), "--port", "auto", "--ende-nach", "120"], { cwd: projektWurzel(), env: process.env, detached: true, stdio: "ignore", windowsHide: true }).unref();
    for (let i = 0; i < 60 && !s; i++) { await pause(250); s = await laufend(); }
    if (!s) throw new Error("Der lokale LeifUI-Server startet nicht. Zum Nachsehen: leifui ui");
  }
  const basis = `http://127.0.0.1:${s.port}`;
  const ruf = async (pfad, init = {}) => {
    const r = await fetch(`${basis}${pfad}`, { ...init, headers: { "x-leifui-token": s.token, "content-type": "application/json" } });
    if (String(r.headers.get("content-type")).startsWith("image/")) return Buffer.from(await r.arrayBuffer());
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.fehler || `Server meldet ${r.status}.`);
    return j;
  };
  const c = {
    adresse: `${basis}/atelier?t=${s.token}`,
    holen: (pfad, frage = {}) => ruf(`/api/atelier/${pfad}?${new URLSearchParams(Object.entries(frage).filter(([, v]) => v != null && v !== ""))}`),
    tun: (aktion, daten = {}) => ruf(`/api/atelier/${aktion}`, { method: "POST", body: JSON.stringify(daten) }),
    async warten(id, beiSchritt = () => {}, hoechstensMs = Infinity) {
      const bis = Date.now() + hoechstensMs;
      for (let letzter = "";;) {
        const j = await c.holen("job", { id }), text = `${j.schritt}${j.gesamt > 1 ? ` (${j.fertig} von ${j.gesamt} fertig)` : ""}`;
        if (text !== letzter && !j.ende) beiSchritt((letzter = text));
        if (j.ende || Date.now() > bis) return j;
        await pause(1000);
      }
    },
  };
  return c;
}

/** Öffnet das Atelier als eigenes Fenster (Edge oder Chrome im App-Modus), sonst im Standardbrowser. */
export function fensterOeffnen(adresse) {
  const los = (cmd, args) => spawn(cmd, args, { detached: true, stdio: "ignore", windowsHide: true }).on("error", () => {}).unref();
  if (process.platform === "win32") {
    const orte = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
    const exe = orte.flatMap((o) => [path.join(o, "Microsoft", "Edge", "Application", "msedge.exe"), path.join(o, "Google", "Chrome", "Application", "chrome.exe")]).find((p) => existsSync(p));
    if (exe) return los(exe, [`--app=${adresse}`, "--window-size=1440,920"]);
    return los("rundll32", ["url.dll,FileProtocolHandler", adresse]);
  }
  return los(process.platform === "darwin" ? "open" : "xdg-open", [adresse]);
}

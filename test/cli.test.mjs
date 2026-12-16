import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { BEFEHLE, hilfe, paketVersion } from "../src/cli.mjs";

const execFileP = promisify(execFile);

test("CLI: hilfe gruppiert alle Befehle in vier Bereiche und paketVersion stimmt", () => {
  const txt = hilfe();
  for (const abschnitt of [
    "Start & Oberfläche:",
    "Bedienbarkeit messen:",
    "Design, Varianten & Konzept:",
    "Werkzeuge & Plattformen:",
  ]) {
    assert.match(txt, new RegExp(abschnitt));
  }
  for (const k of Object.keys(BEFEHLE)) {
    assert.match(txt, new RegExp(`\\b${k}\\b`), `Befehl ${k} fehlt in hilfe()`);
  }
  assert.match(paketVersion(), /^\d+\.\d+\.\d+/);
});

test("CLI: --version gibt Paketversion aus", async () => {
  const cliPfad = path.resolve("src", "cli.mjs");
  const { stdout } = await execFileP(process.execPath, [cliPfad, "--version"], { timeout: 10000 });
  assert.match(stdout.trim(), new RegExp(`^leifui-tools v${paketVersion().replace(/\./g, "\\.")}$`));
});

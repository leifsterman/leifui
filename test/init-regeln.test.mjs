import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { initProfil, mcpKonfig, projektErkennen } from "../src/init-regeln.mjs";
import { projektInitialisieren } from "../src/init.mjs";

test("Init: erzeugt Profil und MCP-Konfiguration", () => {
  const p = initProfil({ designziel: "klar und ruhig", stil: "minimal", seiten: ["http://127.0.0.1:3000"] });
  assert.equal(p.designziel, "klar und ruhig");
  assert.equal(p.stil, "minimal");
  assert.deepEqual(p.seiten, ["http://127.0.0.1:3000"]);
  assert.ok(p.bestaetigt.includes("designziel"));

  const k = mcpKonfig({ paketPfad: "C:\\opt\\leifui" });
  assert.equal(k.mcpJson.mcpServers.leifui.args[0], "C:/opt/leifui/src/leifui-mcp.mjs");
  assert.match(k.befehle.claude, /claude mcp add leifui/);
  assert.match(k.befehle.codex, /codex mcp add leifui/);
  assert.match(k.befehle.gemini, /gemini extensions link/);
});

test("Init: schreibt leifui.json und .mcp.json sauber in Temp-Projekt", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-init-"));
  try {
    const res = await projektInitialisieren({ wurzel: tmp, designziel: "schnell", mcp: true });
    assert.equal(res.profilGeschrieben, true);
    assert.equal(res.mcpGeschrieben, true);
    const p = JSON.parse(await readFile(path.join(tmp, "leifui.json"), "utf8"));
    assert.equal(p.designziel, "schnell");
    const m = JSON.parse(await readFile(path.join(tmp, ".mcp.json"), "utf8"));
    assert.ok(m.mcpServers.leifui);
    // Zweiter Lauf ohne --force überschreibt nichts
    const res2 = await projektInitialisieren({ wurzel: tmp, designziel: "anders" });
    assert.equal(res2.profilGeschrieben, false);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("Init: projektErkennen erkennt Token-CSS, Vite/Next-URL und .gitignore", async () => {
  const e1 = projektErkennen({
    packageJson: { scripts: { dev: "vite" }, devDependencies: { vite: "^5.0.0" } },
    vorhandeneDateien: ["src/styles/tokens.css"],
    gitignore: "node_modules/\n.leifui/\n",
  });
  assert.equal(e1.tokenDatei, "src/styles/tokens.css");
  assert.equal(e1.devUrl, "http://localhost:5173");
  assert.equal(e1.leifuiIgnoriert, true);

  const e2 = projektErkennen({
    packageJson: { dependencies: { next: "15.0.0" }, scripts: { start: "next start" } },
    vorhandeneDateien: [],
    gitignore: "node_modules/\n",
  });
  assert.equal(e2.devUrl, "http://localhost:3000");
  assert.equal(e2.leifuiIgnoriert, false);

  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-init-auto-"));
  try {
    await mkdir(path.join(tmp, "src"), { recursive: true });
    await writeFile(path.join(tmp, "src", "tokens.css"), ":root { --accent: #ffd93d; }\n");
    await writeFile(path.join(tmp, "package.json"), JSON.stringify({ devDependencies: { vite: "^6.0.0" }, scripts: { dev: "vite" } }));
    const res = await projektInitialisieren({ wurzel: tmp, zielprofil: "adhs-fokus", gitignore: true });
    assert.equal(res.profil.tokens, "src/tokens.css");
    assert.deepEqual(res.profil.seiten, ["http://localhost:5173"]);
    assert.match(res.profil.designziel, /ADHS/i);
    assert.equal(res.gitignoreAktualisiert, true);
    assert.match(await readFile(path.join(tmp, ".gitignore"), "utf8"), /\.leifui\//);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

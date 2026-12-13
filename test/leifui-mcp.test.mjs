import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { WERKZEUGE, werkzeugAufrufen, nachrichtBeantworten } from "../src/leifui-mcp.mjs";

test("MCP: Schema enthält sitzung bei erkunden, bericht und stelle sowie leifui_ziele", () => {
  const byName = new Map(WERKZEUGE.map((w) => [w.name, w]));
  for (const name of ["leifui_erkunden", "leifui_bericht", "leifui_stelle"]) {
    assert.equal(byName.get(name)?.inputSchema?.properties?.sitzung?.type, "boolean", `${name} braucht sitzung`);
  }
  assert.ok(byName.has("leifui_ziele"));
});

test("MCP: leifui_ziele listet Profile und mischt gewichtete Profile", async () => {
  const liste = await werkzeugAufrufen("leifui_ziele", {});
  assert.ok(!liste.isError);
  const daten = JSON.parse(liste.content[0].text);
  assert.ok(daten.profile.some((p) => p.id === "ultra-minimal"));
  assert.ok(daten.profile.some((p) => p.id === "neobrutalismus"));

  const mix = await werkzeugAufrufen("leifui_ziele", { profil: "ultra-minimal:70,verspielt:30" });
  assert.ok(!mix.isError);
  const m = JSON.parse(mix.content[0].text);
  assert.equal(m.id, "ultra-minimal:70+verspielt:30");
  assert.ok(m.rubrikGewichte.charakter > 0.8 && m.rubrikGewichte.charakter < 1.6);

  const err = await werkzeugAufrufen("leifui_ziele", { profil: "gibts-nicht" });
  assert.equal(err.isError, true);
});

test("MCP: leifui_befund liefert gültigen Bildpfad (Regression gegen BERICHT-Funktionsbug)", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-mcp-"));
  const vorher = process.env.LEIFUI_AUSGABE;
  try {
    process.env.LEIFUI_AUSGABE = tmp;
    await mkdir(tmp, { recursive: true });
    await writeFile(path.join(tmp, "testpersonen.json"), JSON.stringify({
      laeufe: [{
        persona: "sara-30",
        geraet: "handy",
        url: "http://127.0.0.1:4199/app",
        bilder: { markiert: "markiert-sara.png" },
        ergebnis: { befunde: [{ art: "kontrast", schwere: "hoch", text: "Kontrast zu schwach", vorschlag: "Dunkler machen" }] },
        korrekturen: [{ art: "kontrast", aenderungen: [{ wo: "button", von: "#999", nach: "#333" }] }],
      }],
    }));
    const r = await werkzeugAufrufen("leifui_befund", { art: "kontrast", lauf: 0 });
    assert.ok(!r.isError, r.content?.[0]?.text);
    const j = JSON.parse(r.content[0].text);
    assert.equal(j.bild, path.join(tmp, "markiert-sara.png"));
    assert.equal(j.aenderungen.length, 1);
  } finally {
    if (vorher === undefined) delete process.env.LEIFUI_AUSGABE;
    else process.env.LEIFUI_AUSGABE = vorher;
    await rm(tmp, { recursive: true, force: true });
  }
});

test("MCP: leifui_synthese und leifui_guete liefern strukturierte Nachweise", async () => {
  const syn = await werkzeugAufrufen("leifui_synthese", {});
  assert.ok(!syn.isError);
  const s = JSON.parse(syn.content[0].text);
  assert.equal(s.bestanden, true);
  assert.equal(s.erkannt, 8);

  const guete = await werkzeugAufrufen("leifui_guete", {});
  assert.ok(!guete.isError);
  const g = JSON.parse(guete.content[0].text);
  assert.equal(g.jurorBaseline.goldset, 42);
});

test("MCP: leifui_vertiefen und leifui_urteil arbeiten lokal sauber", async () => {
  const v = await werkzeugAufrufen("leifui_vertiefen", { variante: "entwurf-2", ziel: "ultra-minimal", url: "http://127.0.0.1:4199/" });
  assert.ok(!v.isError);
  const vd = JSON.parse(v.content[0].text);
  assert.equal(vd.variante, "entwurf-2");
  assert.match(vd.auftrag, /Vertiefungs-Auftrag/);
  assert.match(vd.testCode, /erwarteTestperson/);

  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-urteil-"));
  const vorher = process.env.LEIFUI_PROJEKT;
  try {
    process.env.LEIFUI_PROJEKT = tmp;
    const u = await werkzeugAufrufen("leifui_urteil", { sieger: "A", verlierer: "B", ziel: "ultra-minimal", grund: "klarer" });
    assert.ok(!u.isError);
    const ud = JSON.parse(u.content[0].text);
    assert.equal(ud.statistik.gesamt, 1);
    assert.equal(ud.stabilePaare, 1);
  } finally {
    if (vorher === undefined) delete process.env.LEIFUI_PROJEKT;
    else process.env.LEIFUI_PROJEKT = vorher;
    await rm(tmp, { recursive: true, force: true });
  }
});

test("MCP: leifui_auftraege und leifui_windows registriert und nutzbar", async () => {
  const byName = new Map(WERKZEUGE.map((w) => [w.name, w]));
  assert.ok(byName.has("leifui_windows"));
  assert.ok(byName.has("leifui_auftraege"));

  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-inbox-"));
  const vorher = process.env.LEIFUI_PROJEKT;
  try {
    process.env.LEIFUI_PROJEKT = tmp;
    await mkdir(path.join(tmp, ".leifui", "auftraege"), { recursive: true });
    await writeFile(path.join(tmp, ".leifui", "auftraege", "req1.md"), "Wunsch: Größer machen\n- Selektor: `#go`");

    const l = await werkzeugAufrufen("leifui_auftraege", { aktion: "liste", nur_offen: true });
    assert.ok(!l.isError);
    assert.equal(JSON.parse(l.content[0].text).length, 1);

    const r = await werkzeugAufrufen("leifui_auftraege", { aktion: "lesen", id: "req1" });
    assert.ok(!r.isError);
    assert.equal(JSON.parse(r.content[0].text).selektor, "#go");

    const e = await werkzeugAufrufen("leifui_auftraege", { aktion: "erledigen", id: "req1", notiz: "erledigt" });
    assert.ok(!e.isError);
    assert.equal(JSON.parse(e.content[0].text).erledigt, true);

    const l2 = await werkzeugAufrufen("leifui_auftraege", { aktion: "liste", nur_offen: true });
    assert.equal(JSON.parse(l2.content[0].text).length, 0);
  } finally {
    if (vorher === undefined) delete process.env.LEIFUI_PROJEKT;
    else process.env.LEIFUI_PROJEKT = vorher;
    await rm(tmp, { recursive: true, force: true });
  }
});

test("MCP: JSON-RPC initialize und tools/list", async () => {
  const init = await nachrichtBeantworten({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(init.result.serverInfo.name, "leifui-live");
  const tools = await nachrichtBeantworten({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.ok(tools.result.tools.length >= 17);
});

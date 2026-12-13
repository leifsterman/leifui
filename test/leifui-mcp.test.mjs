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
  assert.equal(g.gpuModell.lowo_treffer, 25);
  assert.equal(g.gpuModell.dimensionen, 512);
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

test("MCP: leifui_aria und leifui_diff funktionieren direkt über Projektordner", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-v14-"));
  const vorherProj = process.env.LEIFUI_PROJEKT;
  try {
    process.env.LEIFUI_PROJEKT = tmp;
    await mkdir(path.join(tmp, ".leifui", "berichte", "erkunder"), { recursive: true });
    await writeFile(path.join(tmp, ".leifui", "berichte", "erkunder", "erkunder.json"), JSON.stringify({
      bildschirme: [{ url: "https://example.org/", titel: "Start", steuerelemente: [{ rolle: "knopf", text: "Los", b: 120, h: 48 }], text: "Willkommen!" }],
    }));

    const ariaRes = await werkzeugAufrufen("leifui_aria", { bildschirm: 0 });
    assert.ok(!ariaRes.isError);
    const ariaData = JSON.parse(ariaRes.content[0].text);
    assert.match(ariaData.aria, /button "Los"/);

    await writeFile(path.join(tmp, "a.json"), JSON.stringify({ vw: 390, vh: 844, ziele: [{ selektor: "#ok", text: "OK", x: 10, y: 10, w: 100, h: 44 }] }));
    await writeFile(path.join(tmp, "b.json"), JSON.stringify({ vw: 390, vh: 844, ziele: [{ selektor: "#ok", text: "OK", x: 350, y: 10, w: 100, h: 44 }] }));
    const diffRes = await werkzeugAufrufen("leifui_diff", { vorher: "a.json", nachher: "b.json" });
    assert.ok(!diffRes.isError);
    const diffData = JSON.parse(diffRes.content[0].text);
    assert.equal(diffData.bestanden, false);
    assert.equal(diffData.statistik.abgeschnitten, 1);
  } finally {
    if (vorherProj === undefined) delete process.env.LEIFUI_PROJEKT;
    else process.env.LEIFUI_PROJEKT = vorherProj;
    await rm(tmp, { recursive: true, force: true });
  }
});

test("MCP: leifui_varianten_vorschlagen und leifui_auswahl registriert und nutzbar", async () => {
  const byName = new Map(WERKZEUGE.map((w) => [w.name, w]));
  for (const n of ["leifui_mission", "leifui_varianten_vorschlagen", "leifui_auswahl"]) {
    assert.ok(byName.has(n), `${n} fehlt im MCP-Schema`);
  }
  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-v20-"));
  const vorher = process.env.LEIFUI_PROJEKT;
  try {
    process.env.LEIFUI_PROJEKT = tmp;
    const v = await werkzeugAufrufen("leifui_varianten_vorschlagen", {
      bereich: "Speichern",
      stelle: "#save",
      varianten: [
        { id: "a", titel: "Klein", html: "<button style='height:30px'>x</button>" },
        { id: "b", titel: "Stark", html: "<button style='height:48px;border:3px solid #111;box-shadow:4px 4px 0 #111'>Speichern</button>" },
      ],
    });
    assert.ok(!v.isError);
    const vd = JSON.parse(v.content[0].text);
    assert.equal(vd.rangliste[0].id, "b");
    const a = await werkzeugAufrufen("leifui_auswahl", {});
    assert.equal(JSON.parse(a.content[0].text).status, "keine_auswahl");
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
  assert.ok(tools.result.tools.length >= 22);
});

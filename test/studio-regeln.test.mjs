import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  STUDIO_FORMEN,
  STUDIO_SCHRIFT_PAARE,
  entwurfName,
  regelnLesen,
  regelSetzen,
  regelnAnwenden,
  tokensAnwenden,
  proxyZielPruefen,
  htmlMitStudioBridge,
  androidAktionPruefen,
  kiBilderPruefen,
  studioKiAuftrag,
} from "../src/studio-regeln.mjs";
import { server as uiServer, TOKEN } from "../src/ui.mjs";

test("Studio-Regeln: Entwurfsnamen, CSS-Regeln und Tokens anwenden", () => {
  assert.equal(entwurfName("Fokus & Öl-Äther 2026!"), "fokus-oel-aether-2026");

  const css1 = regelSetzen("", { selektor: ":root", eigenschaft: "--accent", wert: "#ff5500" });
  const css2 = regelSetzen(css1, { selektor: ":root", eigenschaft: "--bg", wert: "#fff" });
  assert.equal(regelnLesen(css2).length, 2);
  const css3 = regelSetzen(css2, { selektor: ":root", eigenschaft: "--accent", wert: "" });
  assert.equal(regelnLesen(css3).length, 1);

  const zielCss = ":root {\n  --bg: #fafafa;\n  --accent: #0055ff;\n}\n";
  const plan = tokensAnwenden(zielCss, [
    { eigenschaft: "--accent", wert: "#e11d48" },
    { eigenschaft: "--neu-fehlt", wert: "12px" },
  ]);
  assert.equal(plan.geaendert.length, 1);
  assert.equal(plan.geaendert[0].alt, "#0055ff");
  assert.equal(plan.offen.length, 1);
  assert.match(plan.css, /--accent: #e11d48;/);
});

test("Studio-Regeln: Proxy erlaubt nur localhost/127.0.0.1 und HTML-Bridge escaped sauber", () => {
  const ok = proxyZielPruefen("http://127.0.0.1:4199/app?tasks=12");
  assert.equal(ok.origin, "http://127.0.0.1:4199");
  assert.equal(ok.pfad, "/app?tasks=12");
  assert.throws(() => proxyZielPruefen("https://example.com"), /lokale Adressen/);
  assert.throws(() => proxyZielPruefen("http://169.254.169.254/latest"), /lokale Adressen/);

  const html = htmlMitStudioBridge("<html><head><title>Test</title></head><body></body></html>", {
    bridgeUrl: "/studio-bridge.js",
    initSkriptUrl: "/api/studio/init-skript",
    speicher: { bad: "</script><script>x" },
  });
  assert.match(html, /\/studio-bridge\.js/);
  assert.match(html, /\/api\/studio\/init-skript/);
  assert.doesNotMatch(html, /<\/script><script>x/);
});

test("Studio-Regeln: Android-Aktionen whitelisten Tasten und blocken Shell-Injection", () => {
  assert.deepEqual(androidAktionPruefen({ art: "tap", x: 50, y: 80 }), { art: "tap", x: 50, y: 80 });
  assert.deepEqual(androidAktionPruefen({ art: "key", taste: "back" }), { art: "key", taste: "BACK", keycode: 4 });
  assert.equal(androidAktionPruefen({ art: "text", text: "Hallo Welt" }).text, "Hallo%sWelt");
  assert.throws(() => androidAktionPruefen({ art: "key", taste: "RM" }), /nicht erlaubt/);
  assert.throws(() => androidAktionPruefen({ art: "text", text: "abc; rm -rf /" }), /nicht erlaubte Zeichen/);
  assert.throws(() => androidAktionPruefen({ art: "tap", x: 150, y: 10 }), /Koordinate/);
});

test("UI-Server: Entwurf-CRUD, Übernahme/Rollback und Reverse-Proxy mit Bridge", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "leifui-studio-"));
  const vorherProj = process.env.LEIFUI_PROJEKT;
  let appSrv = null;
  let srv = null;
  try {
    process.env.LEIFUI_PROJEKT = tmp;
    await mkdir(path.join(tmp, "anwendung", "css"), { recursive: true });
    await writeFile(path.join(tmp, "anwendung", "css", "tokens.css"), ":root {\n  --accent: #112233;\n}\n");

    appSrv = http.createServer((req, res) => {
      if (req.url === "/app") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<!doctype html><html><head><title>MockApp</title></head><body><h1>Hallo</h1></body></html>");
        return;
      }
      res.writeHead(404).end();
    });
    await new Promise((r) => appSrv.listen(0, "127.0.0.1", r));
    const appPort = appSrv.address().port;

    srv = uiServer();
    await new Promise((r) => srv.listen(0, "127.0.0.1", r));
    const port = srv.address().port;
    const base = `http://127.0.0.1:${port}`;
    const hdr = { host: `127.0.0.1:${port}`, "x-leifui-token": TOKEN, "content-type": "application/json" };

    // Cookie bei Startseite setzen + Bridge laden + Demo-App + bereinigte Oberfläche
    const rootRes = await fetch(`${base}/?t=${TOKEN}`);
    assert.equal(rootRes.status, 200);
    const rootHtml = await rootRes.text();
    assert.match(rootHtml, /id="stKiAnbieter"/);
    assert.match(rootHtml, /id="manuellLog"/);
    assert.match(rootHtml, /id="datenschutzBtn"/);
    assert.doesNotMatch(rootHtml, /id="trainieren"/);
    const cookie = rootRes.headers.get("set-cookie");
    assert.match(cookie, /leifui_t=/);
    const brRes = await fetch(`${base}/studio-bridge.js?t=${TOKEN}`);
    assert.equal(brRes.status, 200);
    assert.match(await brRes.text(), /__leifuiStudioBridge/);
    const demoRes = await fetch(`${base}/api/studio/demo-app?t=${TOKEN}`);
    assert.equal(demoRes.status, 200);
    const demoHtml = await demoRes.text();
    assert.match(demoHtml, /LeifUI Demo-App/);
    assert.match(demoHtml, /\/studio-bridge\.js/);

    // Nicht-Localhost im Proxy ablehnen
    const badZiel = await fetch(`${base}/api/studio/ziel`, { method: "POST", headers: hdr, body: JSON.stringify({ url: "https://example.org" }) });
    assert.equal(badZiel.status, 400);

    // Entwurf anlegen, ändern, dryRun, übernehmen, zurücknehmen
    const postE = await fetch(`${base}/api/studio/entwurf`, { method: "POST", headers: hdr, body: JSON.stringify({ titel: "Mein Test" }) });
    const { name } = await postE.json();
    assert.equal(name, "mein-test");
    await fetch(`${base}/api/studio/entwurf?name=${name}`, { method: "PUT", headers: hdr, body: JSON.stringify({ css: ":root { --accent: #ff0044; }" }) });

    const dry = await (await fetch(`${base}/api/studio/uebernehmen`, {
      method: "POST", headers: hdr, body: JSON.stringify({ name, zieldatei: "anwendung/css/tokens.css", dryRun: true }),
    })).json();
    assert.equal(dry.geaendert[0].neu, "#ff0044");
    assert.match(await readFile(path.join(tmp, "anwendung", "css", "tokens.css"), "utf8"), /#112233/);

    await fetch(`${base}/api/studio/uebernehmen`, {
      method: "POST", headers: hdr, body: JSON.stringify({ name, zieldatei: "anwendung/css/tokens.css" }),
    });
    assert.match(await readFile(path.join(tmp, "anwendung", "css", "tokens.css"), "utf8"), /#ff0044/);

    await fetch(`${base}/api/studio/zuruecknehmen`, { method: "POST", headers: hdr, body: "{}" });
    assert.match(await readFile(path.join(tmp, "anwendung", "css", "tokens.css"), "utf8"), /#112233/);

    // Proxy leitet MockApp weiter und injiziert Bridge via Session-Cookie
    await fetch(`${base}/api/studio/ziel`, { method: "POST", headers: hdr, body: JSON.stringify({ url: `http://127.0.0.1:${appPort}/app` }) });
    const appHtml = await (await fetch(`${base}/app`, { headers: { cookie: `leifui_t=${TOKEN}` } })).text();
    assert.match(appHtml, /<title>MockApp<\/title>/);
    assert.match(appHtml, /\/studio-bridge\.js/);

    // Zustand enthält Formen, Schriftpaare und Studio-KI validiert leere Frage / Stopp
    const zustand = await (await fetch(`${base}/api/studio/zustand`, { headers: hdr })).json();
    assert.equal(zustand.formen.length, 12);
    assert.equal(zustand.schriftPaare.length, 8);
    const badKi = await fetch(`${base}/api/studio/ki`, { method: "POST", headers: hdr, body: JSON.stringify({ name, frage: "" }) });
    assert.equal(badKi.status, 400);
    const stopRes = await fetch(`${base}/api/studio/ki-stopp`, { method: "POST", headers: hdr, body: "{}" });
    assert.equal(stopRes.status, 200);

    await fetch(`${base}/api/studio/entwurf?name=${name}`, { method: "DELETE", headers: hdr });
  } finally {
    if (vorherProj === undefined) delete process.env.LEIFUI_PROJEKT;
    else process.env.LEIFUI_PROJEKT = vorherProj;
    await new Promise((r) => (srv ? srv.close(r) : r()));
    await new Promise((r) => (appSrv ? appSrv.close(r) : r()));
    await rm(tmp, { recursive: true, force: true });
  }
});

test("Studio-Regeln: Formen, Schriftpaare, kiBilderPruefen und studioKiAuftrag", () => {
  assert.equal(STUDIO_FORMEN.length, 12);
  assert.equal(STUDIO_SCHRIFT_PAARE.length, 8);
  const res = regelnAnwenden("", [
    { selektor: "#go", eigenschaft: "border-radius", wert: "999px" },
    { selektor: "{bad}", eigenschaft: "color", wert: "red" },
  ]);
  assert.equal(res.gesetzt, 1);
  assert.match(res.css, /border-radius: 999px/);

  const okBilder = kiBilderPruefen(["data:image/png;base64,AAAA", "data:image/jpeg;base64,BBBB", "data:image/webp;base64,CCCC", "data:image/png;base64,DDDD", "data:image/png;base64,EEEE"]);
  assert.equal(okBilder.length, 4);
  assert.throws(() => kiBilderPruefen(["https://evil.test/x.png"]), /Data-URI/);

  const a1 = studioKiAuftrag({ frage: "Button hervorheben", ziel: { art: "element", selektor: "#start", text: "Starten" }, bilderAnzahl: 1 });
  assert.match(a1.prompt, /Gewähltes Element: #start/);
  assert.match(a1.prompt, /1 Referenzbild/);

  const a2 = studioKiAuftrag({ frage: "Ruhiger machen", art: "varianten", anzahl: 10, ziel: { art: "bereich", b: 200, h: 120, selektoren: [".card", ".btn"] } });
  assert.match(a2.system, /10 deutlich verschiedene CSS-Varianten/);
  assert.match(a2.prompt, /\.card, \.btn/);
});

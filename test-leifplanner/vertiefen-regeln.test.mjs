import test from "node:test";
import assert from "node:assert/strict";
import { vertiefenAuftrag, sperrklinkenTest } from "../leifui/src/vertiefen-regeln.mjs";

test("Vertiefen: Auftrag enthält Variante, Stelle, Hinweise und Ablauf", () => {
  const md = vertiefenAuftrag({
    variante: "entwurf-3",
    ziel: "ultra-minimal",
    zielprofil: "ultra-minimal",
    url: "http://127.0.0.1:4199/",
    bild: "entwurf-3.png",
    stelle: { selektor: "button.start", text: "Start", flaeche: { b: 120, h: 48 } },
    hinweise: [{ stelle: "Kopfzeile", problem: "zu klein", vorschlag: "auf 44 px erhöhen" }],
  });
  assert.match(md, /entwurf-3/);
  assert.match(md, /button\.start/);
  assert.match(md, /auf 44 px erhöhen/);
  assert.match(md, /vertiefen\.spec\.mjs/);
});

test("Vertiefen: Sperrklinken-Test erzeugt gültiges Playwright-Skript", () => {
  const code = sperrklinkenTest({ name: "Startseite", url: "/app", geraet: "handy", persona: "jonas-18", aufgaben: ["suche"] });
  assert.match(code, /from "leifui-tools"/);
  assert.match(code, /geraetProfil\("handy"\)/);
  assert.match(code, /erwarteTestperson/);
  assert.match(code, /"suche"/);
});

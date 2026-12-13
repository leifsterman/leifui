import test from "node:test";
import assert from "node:assert/strict";
import { fixPromptFuerBefund, replayHtml } from "../src/replay-regeln.mjs";

test("Replay: Fix-Prompt und XSS-sicheres replayHtml erzeugen", () => {
  const befund = {
    art: "zielgroesse",
    schwere: "hoch",
    text: "Knopf zu klein <script>alert(1)</script>",
    vorschlag: "Mindestens 44×44 px setzen",
    stellen: [{ text: "Speichern", ort: "fuss" }],
  };
  const fp = fixPromptFuerBefund(befund, { url: "https://example.org" });
  assert.match(fp, /zielgroesse/);
  assert.match(fp, /Speichern/);
  assert.match(fp, /leifui pruefen/);

  const html = replayHtml({
    start: "https://example.org",
    bildschirme: [
      { url: "https://example.org/", titel: "Start <img onerror=x>", weg: [], steuerelemente: [{ rolle: "knopf", text: "Los" }], bild: "pfad/bild-1.png", aria: '- button "Los"' },
    ],
    schritte: [{ von: "a", aktion: "Los", nach: "b" }],
    graph: { sackgassen: [] },
    befunde: [befund],
  });
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /Fix-Prompt kopieren/);
  assert.match(html, /bild-1\.png/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.doesNotMatch(html, /<img onerror=x>/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { pfadPruefen, textPruefen, datenschutzBericht } from "../src/datenschutz-regeln.mjs";

test("Datenschutz: erkennt verbotene Binär- und Schlüsseldateien", () => {
  assert.equal(pfadPruefen("src/cli.mjs").length, 0);
  assert.equal(pfadPruefen("screenshots/home.png").length, 1);
  assert.equal(pfadPruefen(".leifui/auth.json").length, 1);
  assert.equal(pfadPruefen(".env.local").length, 1);
});

test("Datenschutz: erkennt Secrets und persönliche Pfade, erlaubt Platzhalter", () => {
  assert.equal(textPruefen("README.md", "node /path/to/leifui/src/leifui-mcp.mjs").length, 0);
  const fakeSk = "sk-" + "proj1234567890abcdef";
  const f1 = textPruefen("config.js", `const k = "${fakeSk}";`);
  assert.equal(f1[0].art, "secret-sk");
  const f2 = textPruefen("doc.md", "Siehe C:\\Users\\AliceSmith\\Desktop\\geheim");
  assert.equal(f2[0].art, "pfad-win");
  const f3 = textPruefen("src/datenschutz-regeln.mjs", "sk-" + "1234567890abcdef12345");
  assert.equal(f3.length, 0);

  const b = datenschutzBericht([...f1, ...f2]);
  assert.equal(b.bestanden, false);
  assert.equal(b.anzahl, 2);
  assert.match(b.md, /Fehlgeschlagen: 2 Fund/);
});

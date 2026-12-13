import test from "node:test";
import assert from "node:assert/strict";
import { semverParsen, semverVergleich, updateStatus } from "../src/update-regeln.mjs";

test("Update: Semver parsen, vergleichen und Status formatieren", () => {
  assert.deepEqual(semverParsen("v1.2.3"), [1, 2, 3]);
  assert.equal(semverParsen("ungueltig"), null);
  assert.equal(semverVergleich("0.3.0", "1.0.0"), -1);
  assert.equal(semverVergleich("1.0.0", "1.0.0"), 0);
  assert.equal(semverVergleich("1.2.0", "1.1.9"), 1);

  const alt = updateStatus({ aktuell: "0.3.0", neueste: "1.0.0", url: "https://github.com/leifsterman/leifui/releases/tag/v1.0.0" });
  assert.equal(alt.verfuegbar, true);
  assert.equal(alt.befehl, "git pull && npm install");

  const neu = updateStatus({ aktuell: "1.0.0", neueste: "1.0.0" });
  assert.equal(neu.verfuegbar, false);
  assert.equal(neu.befehl, "");
});

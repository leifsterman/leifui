import test from "node:test";
import assert from "node:assert/strict";
import { gesamt, exitCode, anzeigen, anonymisieren, bericht, versionAb, adbGeraete } from "../leifui/src/doctor-regeln.mjs";

const e = (id, bereich, status, loesung = "") => ({ id, titel: id, bereich, status, detail: "", loesung });

test("doctor: Gesamtstand und Exitcode", () => {
  assert.equal(gesamt([e("a", "kern", "ok"), e("b", "optional", "ok")]).stand, "bereit");
  assert.equal(gesamt([e("a", "kern", "ok"), e("b", "optional", "fehlt")]).stand, "eingeschraenkt");
  assert.deepEqual(gesamt([e("a", "kern", "fehler")]).kernKaputt, ["a"]);
  assert.equal(exitCode([e("a", "kern", "fehler")]), 1);
  assert.equal(exitCode([e("a", "kern", "ok"), e("b", "optional", "fehlt")]), 0);
});

test("doctor: Anzeige nennt die Lösung nur bei Problemen", () => {
  const t = anzeigen([e("ok1", "kern", "ok", "NICHT ZEIGEN"), e("kaputt", "kern", "fehler", "npm install x")]);
  assert.match(t, /npm install x/); assert.doesNotMatch(t, /NICHT ZEIGEN/); assert.match(t, /Kern ist nicht lauffähig/);
});

test("doctor: Bericht entfernt Heimordner und Benutzername", () => {
  assert.equal(anonymisieren("C:\\Users\\Max\\app", { heim: "C:\\Users\\Max", benutzer: "Max" }), "~\\app");
  assert.equal(anonymisieren("/home/lena/x", { heim: "/home/lena", benutzer: "lena" }), "~/x");
  const b = bericht([{ ...e("a", "kern", "fehler"), detail: "C:/Users/Max/x" }], { os: "win" }, { heim: "C:\\Users\\Max", benutzer: "Max" });
  assert.equal(b.stand, "defekt"); assert.match(b.ergebnisse[0].detail, /^~/); assert.match(b.anweisung_fuer_ki, /leifui doctor/);
  assert.equal(bericht([e("a", "kern", "ok")], {}).anweisung_fuer_ki, "Nichts zu tun.");
});

test("doctor: Versionen und adb-Ausgabe", () => {
  assert.ok(versionAb("22.1.0", "22")); assert.ok(versionAb("v24.20.0", "22.5")); assert.ok(!versionAb("20.19.0", "22"));
  const g = adbGeraete("List of devices attached\nABC123\tdevice\nemulator-5554\tdevice\nXYZ\tunauthorized\n\n");
  assert.deepEqual(g.map((x) => [x.serie, x.art, x.zustand]), [["ABC123", "geraet", "device"], ["emulator-5554", "emulator", "device"], ["XYZ", "geraet", "unauthorized"]]);
});

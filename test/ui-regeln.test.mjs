import test from "node:test";
import assert from "node:assert/strict";
import { auftragBauen, zugriffErlaubt, feedbackAuftrag, inProzent } from "../src/ui-regeln.mjs";

test("UI: nur erlaubte Aufträge, Eingaben werden geprüft", () => {
  assert.equal(auftragBauen("doctor").skript, "doctor.mjs");
  assert.deepEqual(auftragBauen("erkunden", { paket: "de.x.app", seriell: "emulator-5554", max: 99 }).argumente.slice(0, 4), ["--android", "de.x.app", "--seriell", "emulator-5554"]);
  assert.throws(() => auftragBauen("erkunden", { paket: "x; rm -rf /" }), /Ungültig/);
  assert.throws(() => auftragBauen("erkunden", { url: "javascript:alert(1)" }), /http/);
  assert.throws(() => auftragBauen("shell", {}), /Unbekannt/);
  assert.throws(() => auftragBauen("stelle", { url: "https://a", x: 120, y: 3 }), /Prozent/);
  assert.equal(auftragBauen("varianten", { urls: "https://a, https://b" }).argumente[1], "https://a,https://b");
  assert.throws(() => auftragBauen("varianten", { urls: "ftp://a" }), /http/);
  assert.ok(Number(auftragBauen("erkunden", { url: "https://a", max: 999 }).argumente[3]) <= 40);
});

test("UI: Zugriff nur von localhost mit Token", () => {
  const ok = { host: "127.0.0.1:4177", token: "abc", erwartet: "abc" };
  assert.ok(zugriffErlaubt(ok));
  assert.ok(!zugriffErlaubt({ ...ok, token: "x" }));
  assert.ok(!zugriffErlaubt({ ...ok, host: "boese.example" }));
  assert.ok(!zugriffErlaubt({ ...ok, herkunft: "https://boese.example" }));
  assert.ok(!zugriffErlaubt({ ...ok, erwartet: "", token: "" }));
});

test("UI: Feedback-Auftrag und Prozent", () => {
  const t = feedbackAuftrag({ stelle: { selektor: "a > button", text: "Speichern", flaeche: { b: 10, h: 20 }, stil: {}, eltern: ["main"] }, text: "größer", quelle: "app" });
  assert.match(t, /a > button/); assert.match(t, /größer/); assert.match(t, /leifui_pruefen/);
  assert.deepEqual(inProzent(50, 100, 100, 200), { x: 50, y: 50 });
});

test("UI: Bericht-Auftrag", () => {
  const a = auftragBauen("bericht", { paket: "de.x.app", erkunden: true });
  assert.equal(a.skript, "bericht.mjs"); assert.ok(a.argumente.includes("--erkunden"));
  assert.throws(() => auftragBauen("bericht", { paket: "a b" }), /Ungültig/);
});

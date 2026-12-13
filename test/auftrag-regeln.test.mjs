import test from "node:test";
import assert from "node:assert/strict";
import { auftragBauen } from "../src/auftrag-regeln.mjs";

test("Aufträge: nur erlaubte Aufträge, Eingaben werden geprüft", () => {
  assert.equal(auftragBauen("doctor").skript, "doctor.mjs");
  assert.deepEqual(auftragBauen("erkunden", { paket: "de.x.app", seriell: "emulator-5554", max: 99 }).argumente.slice(0, 4), ["--android", "de.x.app", "--seriell", "emulator-5554"]);
  assert.throws(() => auftragBauen("erkunden", { paket: "x; rm -rf /" }), /Ungültig/);
  assert.throws(() => auftragBauen("erkunden", { url: "javascript:alert(1)" }), /http/);
  assert.throws(() => auftragBauen("shell", {}), /Unbekannt/);
  assert.throws(() => auftragBauen("stelle", { url: "https://a", x: 120, y: 3 }), /Prozent/);
  assert.throws(() => auftragBauen("varianten", { urls: "https://a" }), /Unbekannt/);
  assert.throws(() => auftragBauen("trainieren", {}), /Unbekannt/);
  assert.ok(Number(auftragBauen("erkunden", { url: "https://a", max: 999 }).argumente[3]) <= 40);
});

test("Aufträge: Synthese", () => {
  assert.deepEqual(auftragBauen("synthese", {}), { skript: "synthese.mjs", argumente: [] });
  assert.deepEqual(auftragBauen("synthese", { url: "https://example.org" }), { skript: "synthese.mjs", argumente: ["--url", "https://example.org"] });
  assert.deepEqual(auftragBauen("synthese", { sitzung: true }), { skript: "synthese.mjs", argumente: ["--sitzung"] });
  assert.throws(() => auftragBauen("synthese", { url: "ftp://x" }), /http/);
});

test("Aufträge: --auth Pfadprüfung lässt relative JSON zu und blockt Traversal", () => {
  const e = auftragBauen("erkunden", { url: "https://example.org", auth: ".leifui/auth.json" });
  assert.ok(e.argumente.includes("--auth") && e.argumente.includes(".leifui/auth.json"));
  assert.throws(() => auftragBauen("erkunden", { url: "https://example.org", auth: "../geheim.json" }), /Auth/);
  assert.throws(() => auftragBauen("stelle", { url: "https://example.org", x: 10, y: 10, auth: "nicht-json.txt" }), /Auth/);
});

test("Aufträge: Prüfen mit Gerät/Aufgabe/Auth, Stelle mit Gerät, Windows und Anmelden", () => {
  const p = auftragBauen("pruefen", { url: "https://example.org", persona: "jonas-18", geraet: "desktop", aufgabe: "suche;kontakt", auth: ".leifui/auth.json" });
  assert.equal(p.skript, "testpersonen-browser-pruefung.mjs");
  assert.ok(p.argumente.includes("--geraet") && p.argumente.includes("desktop"));
  assert.ok(p.argumente.includes("--aufgabe") && p.argumente.includes("suche;kontakt"));
  assert.ok(p.argumente.includes("--auth") && p.argumente.includes(".leifui/auth.json"));
  assert.throws(() => auftragBauen("pruefen", { url: "https://example.org", geraet: "uhr" }), /Ungültiges Gerät/);

  const st = auftragBauen("stelle", { url: "https://example.org", x: 40, y: 60, geraet: "desktop" });
  assert.ok(st.argumente.includes("--geraet") && st.argumente.includes("desktop"));

  const wl = auftragBauen("windows", { liste: true });
  assert.deepEqual(wl, { skript: "windows-pruefung.mjs", argumente: ["--liste", "--json"] });
  const wt = auftragBauen("windows", { titel: "Editor" });
  assert.deepEqual(wt, { skript: "windows-pruefung.mjs", argumente: ["--titel", "Editor", "--json"] });
  assert.throws(() => auftragBauen("windows", {}), /Fenstertitel/);

  const an = auftragBauen("anmelden", { url: "https://example.org/login", auth: ".leifui/auth.json" });
  assert.deepEqual(an, { skript: "anmelden.mjs", argumente: ["--url", "https://example.org/login", "--auth", ".leifui/auth.json"] });
  assert.throws(() => auftragBauen("anmelden", { url: "ftp://example.org" }), /http/);
});

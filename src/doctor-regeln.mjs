// LeifUI doctor – reine Logik: Prüfergebnisse bewerten, anzeigen, als Fehlerbericht für eine KI aufbereiten. Kein Zugriff auf System oder Netz.

/** Ein Ergebnis: { id, titel, bereich: "kern"|"optional", status: "ok"|"fehlt"|"fehler", detail, loesung }. */
export const STATUS_ZEICHEN = { ok: "✓", fehlt: "○", fehler: "✗" };

/** Gesamtstand: „bereit“ (Kern ok), „eingeschraenkt“ (Kern ok, Optionales fehlt), „defekt“ (Kern kaputt). */
export function gesamt(ergebnisse) {
  const kernKaputt = ergebnisse.filter((e) => e.bereich === "kern" && e.status !== "ok");
  if (kernKaputt.length) return { stand: "defekt", kernKaputt: kernKaputt.map((e) => e.id) };
  const optionalFehlt = ergebnisse.filter((e) => e.bereich === "optional" && e.status !== "ok");
  return { stand: optionalFehlt.length ? "eingeschraenkt" : "bereit", optionalFehlt: optionalFehlt.map((e) => e.id) };
}

/** Prozess-Exitcode: 0 bereit/eingeschränkt, 1 defekt. */
export const exitCode = (ergebnisse) => (gesamt(ergebnisse).stand === "defekt" ? 1 : 0);

/** Lesbare Ausgabe für den Menschen. */
export function anzeigen(ergebnisse) {
  const zeilen = ["LeifUI doctor", ""];
  for (const bereich of ["kern", "optional"]) {
    zeilen.push(bereich === "kern" ? "Kern (ohne geht nichts):" : "Optional (schaltet Funktionen frei):");
    for (const e of ergebnisse.filter((x) => x.bereich === bereich)) {
      zeilen.push(`  ${STATUS_ZEICHEN[e.status] || "?"} ${e.titel}${e.detail ? ` – ${e.detail}` : ""}`);
      if (e.status !== "ok" && e.loesung) zeilen.push(`      → ${e.loesung}`);
    }
    zeilen.push("");
  }
  const g = gesamt(ergebnisse);
  zeilen.push(g.stand === "bereit" ? "Alles bereit." : g.stand === "eingeschraenkt" ? "Kern läuft. Optionales fehlt (siehe ○), das ist in Ordnung." : "Der Kern ist nicht lauffähig. Bitte die ✗ oben beheben und `leifui doctor` wiederholen.");
  return zeilen.join("\n");
}

/** Pfade und Namen entfernen, die persönlich sind (Benutzername, Heimordner), bevor ein Bericht weitergegeben wird. */
export function anonymisieren(text, { heim = "", benutzer = "" } = {}) {
  let t = String(text ?? "");
  if (heim) t = t.split(heim).join("~").split(heim.replace(/\\/g, "/")).join("~");
  if (benutzer && benutzer.length > 2) t = t.split(benutzer).join("<benutzer>");
  return t;
}

/** Maschinenlesbarer Bericht für die KI des Nutzers. */
export function bericht(ergebnisse, umgebung, optionen = {}) {
  const roh = ergebnisse.map(({ id, titel, bereich, status, detail, loesung }) => ({ id, titel, bereich, status, detail: anonymisieren(detail, optionen), loesung }));
  const g = gesamt(ergebnisse);
  return {
    version: 1,
    stand: g.stand,
    umgebung: { ...umgebung },
    ergebnisse: roh,
    anweisung_fuer_ki: g.stand === "bereit" ? "Nichts zu tun."
      : "Behebe zuerst die Ergebnisse mit status „fehler“ oder „fehlt“ im Bereich „kern“, dann auf Wunsch des Nutzers die optionalen. Nutze das Feld „loesung“. Führe `leifui doctor` danach erneut aus. Ändere nichts außerhalb des LeifUI-Ordners ohne Nachfrage und installiere nichts ohne Zustimmung des Nutzers.",
  };
}

/** Versionsvergleich „22.1.0“ >= „22“. */
export function versionAb(ist, soll) {
  const z = (v) => String(v).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
  const a = z(ist), b = z(soll);
  for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] ?? 0, y = b[i] ?? 0; if (x !== y) return x > y; }
  return true;
}

/** `adb devices` auswerten → { geraete: [{serie, art:"emulator"|"geraet", zustand}] }. */
export function adbGeraete(text) {
  const geraete = [];
  for (const z of String(text).split(/\r?\n/).slice(1)) {
    const m = z.trim().match(/^(\S+)\s+(device|offline|unauthorized|no permissions)\b/);
    if (m) geraete.push({ serie: m[1], art: m[1].startsWith("emulator-") ? "emulator" : "geraet", zustand: m[2] });
  }
  return geraete;
}

#!/usr/bin/env node
// LeifUI Tools – ein Befehl für alles:  leifui <befehl> [optionen]
// Jeder Befehl startet das zugehörige Skript als eigenen Node-Prozess (gleiche Optionen wie dort).
import { spawn } from "node:child_process";
import path from "node:path";
import { SRC } from "./orte.mjs";

export const BEFEHLE = {
  pruefen: ["testpersonen-browser-pruefung.mjs", "Seiten wie Testpersonen prüfen (--url …, --ordner …, --persona …, --geraet …)"],
  android: ["android-pruefung.mjs", "native Android-App per adb prüfen (--paket …; ohne Gerät: --dump datei.xml)"],
  windows: ["windows-pruefung.mjs", "native Windows-App per UI Automation prüfen (--liste | --titel … | --prozess … | --dump datei.json)"],
  vorbilder: ["leifui-vorbilder.mjs", "an guten Apps lernen, was üblich ist (schreibt daten/vorbilder-gelernt.json)"],
  ki: ["testpersonen-ki.mjs", "Claude spielt die Personas anhand des letzten Laufs"],
  kalibrieren: ["testpersonen-kalibrieren.mjs", "Simulation mit echten Testpersonen abgleichen"],
  modell: ["testpersonen-modell.mjs", "UIClip-Modell bewertet die Bildschirmfotos (optional, Python)"],
  profil: ["leifui-profil.mjs", "Projektprofil leifui.json zeigen, setzen, Empfehlungen entscheiden"],
  ziele: ["ziele.mjs", "Designziel-Profile anzeigen oder mischen (z. B. ultra-minimal:70,verspielt:30)"],
  synthese: ["synthese.mjs", "Sensibilitätstest: 8 synthetische Designfehler injizieren und Recall messen"],
  trainieren: ["trainieren.mjs", "Merkmals-Lernschicht (Bradley-Terry/Logistik) trainieren und LOWO-Güte berichten"],
  selbstverbessern: ["selbstverbesserung.mjs", "Autonome Selbstverbesserung mit LOWO-Suche & Sperrklinke (--goldset, --anwenden)"],
  vertiefen: ["vertiefen.mjs", "Gewählte Variante gezielt verfeinern (Auftrag + Sperrklinken-UI-Test)"],
  urteil: ["urteil.mjs", "Menschliches Paarurteil lokal speichern und Selbststabilität messen"],
  pruefstand: ["pruefstand.mjs", "Phase-7-Marktvergleich (Regeln, UIClip, Lernschicht, KI-Juror) auf Goldset"],
  goldset: ["experten-goldset.mjs", "Designer- & Experten-Goldset aus Vorbildern und Expertenpunkten erzeugen (--schreiben, --json)"],
  diff: ["layout-diff.mjs", "Semantischer Layout-Diff zwischen zwei Snapshots (verschwunden, abgeschnitten, überlappt, verschoben)"],
  update: ["update.mjs", "Auf neue GitHub-Release-Version prüfen und sicheren Update-Befehl zeigen"],
  erkunden: ["erkunder.mjs", "App durchklicken: Bildschirme, Wege, Inkonsistenzen (--url … | --android <paket>)"],
  varianten: ["varianten.mjs", "10–20 Entwürfe bewerten und einordnen (<ordner> | --urls a,b,c; --ziel …)"],
  stelle: ["stelle.mjs", "Punkt im Bild (--x --y in %) → Element, Selektor, Stil (--url … | --android <paket>)"],
  ui: ["ui.mjs", "Oberfläche starten: passives KI-Live-Dashboard, Varianten-Picker, App-Vorschau (--port, --offen)"],
  mission: ["mission.mjs", "Autonome KI-Mission starten (Zweck, Zielgruppe, Aufgaben -> Tester-Flotte + Dashboard)"],
  bericht: ["bericht.mjs", "Gesamtbericht der eigenen App: Marktposition, Schwachstellen, Vorschläge (--url … | --android <paket> | --bild …)"],
  regression: ["regression.mjs", "Juror gegen das feste Goldset messen und mit der Baseline vergleichen (--aus, --baseline-schreiben)"],
  konzept: ["konzept.mjs", "Programmkonzept auf Design, Benutzer, Charakter, Konsequenz prüfen und in Runden verbessern (<datei.md> [--autonom])"],
  soll: ["soll.mjs", "Gebaute Oberfläche gegen die Sollwerte eines Konzepts messen (<konzept.md> --url <adresse> | --sitzung)"],
  doctor: ["doctor.mjs", "Installation prüfen und Lösungen nennen (--json, --report, --ohne-optional)"],
  init: ["init.mjs", "Projektprofil leifui.json und MCP-Einrichtung anlegen (--ziel …, --mcp)"],
  anmelden: ["anmelden.mjs", "Browser für einmalige Anmeldung öffnen und Sitzung speichern (--url … --ausgabe .leifui/auth.json)"],
  datenschutz: ["datenschutz.mjs", "Repo/PR auf Secrets, private Pfade und Bilder prüfen (--ordner ., --json)"],
  mcp: ["leifui-mcp.mjs", "MCP-Server für Claude Code, Codex und Gemini CLI (stdio)"],
};

export function hilfe() {
  return ["LeifUI Tools – Apps prüfen wie echte Testpersonen", "", "Aufruf: leifui <befehl> [optionen]", "",
    ...Object.entries(BEFEHLE).map(([n, [, t]]) => `  ${n.padEnd(12)} ${t}`), "",
    "Beispiel: leifui pruefen --url https://example.org --persona alle", "Anleitung: LIESMICH.md"].join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(SRC, "cli.mjs") || process.argv[1]?.endsWith("leifui")) {
  const [befehl, ...rest] = process.argv.slice(2);
  if (!befehl || befehl === "hilfe" || befehl === "--help" || befehl === "-h") { console.log(hilfe()); process.exit(befehl ? 0 : 1); }
  const eintrag = BEFEHLE[befehl];
  if (!eintrag) { console.error(`Unbekannter Befehl „${befehl}“.\n\n${hilfe()}`); process.exit(2); }
  const kind = spawn(process.execPath, [path.join(SRC, eintrag[0]), ...rest], { stdio: "inherit" });
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => kind.kill(s));
  kind.on("close", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
}

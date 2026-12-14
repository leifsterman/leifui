# LeifUI Tools – Apps prüfen wie echte Testpersonen

**LeifUI Tools** ist der gemeinsame Name für drei Teile: den **Live-Tester** (simulierte
Testpersonen, dieses Paket), die **KI-Werkstatt** (früher Design-Studio; liegt noch im Leifplanner,
`npm run design-studio`) und die **Vorbilder** (lernen an guten Apps, `leifui vorbilder`). Ziel: jede
Web-, Hybrid- und native App prüfen (zuerst Android, dann Windows; iOS und macOS später) und als
eigenes Open-Source-Projekt auf GitHub.

Simulierte Menschen verschiedenen Alters prüfen Webseiten, Web-Apps und hybride Handy-Apps:
Wahrnehmen, Verstehen, Bedienen, Finden, Gewohnheit. Ergebnis: Ampel je Bereich, Befunde
mit Ich-Sicht der Person und konkrete Verbesserungsvorschläge.
Ausgerichtet auf die sechs Design-Regeln von App Breakdown: nützlich vor hübsch, nur eine
Sache einzigartig, eine Sache hervorheben, Zahlen statt Meinungen, echten Menschen zusehen,
viele Entwürfe machen. Der Bericht zeigt für jede Regel, wo die App steht.
Hintergrund: [KONZEPT.md](KONZEPT.md) · Quellen und Formeln: [QUELLEN.md](QUELLEN.md).

## 0. Einrichten und in der KI nutzen

Voraussetzung: Node 22 oder neuer. Im Ordner dieses Pakets:

```bash
npm install
npx playwright install chromium
npm link            # stellt den Befehl `leifui` bereit
```

Im eigenen Projekt optional `leifui.json` anlegen (sonst fragt die KI nach Designziel und Zielgruppe).
Wichtige Felder: `designziel`, `stil` (z. B. `neo-brutalismus`), `zielgruppe`, `seiten` (Adressen),
`lokal` (`{"ordner": "dist", "seiten": {"/": "index.html"}, "start": ["/"]}` für Dateien ohne Server)
und `berichte` (Ordner der Berichte, Standard `.leifui/berichte`).

Als MCP-Server in der KI (Pfad anpassen):

```bash
claude mcp add leifui -- node /pfad/zu/leifui/src/leifui-mcp.mjs
```

```bash
codex mcp add leifui -- node /pfad/zu/leifui/src/leifui-mcp.mjs
```

```bash
gemini extensions link /pfad/zu/leifui
```

Gemini liest dabei `gemini-extension.json` und `GEMINI.md`. Danach genügt in jeder KI ein Satz wie
„Prüf meine App mit LeifUI“. Eigener Browser: `LEIFUI_BROWSER=/pfad/zu/chrome`.

## Oberfläche und Werkzeuge für Claude

```
leifui ui --offen                 # vereinte Neo-Brutalismus-Workbench (Web/Android/Windows Live-Bild, Tester, Feedback-Postfach)
leifui erkunden --url https://…   # App durchklicken, Inkonsistenzen + replay.html + ARIA-Snapshot erzeugen
leifui bericht --android <paket>  # Gesamtbericht: getrennte Ebenen (●/◐/○), Marktposition & Schwachstellen (ohne Gesamtnote)
leifui regression                 # Juror gegen das feste Goldset messen, mit Baseline vergleichen (Exit 1 nur bei deutlichem Rückgang)
leifui varianten <ordner>         # 2–20 Entwürfe bewerten und per Bradley-Terry einordnen (--anbieter claude|codex|gemini)
leifui vertiefen --rennen …       # Gewählte Variante verfeinern + Playwright-Sperrklinken-Test erzeugen
leifui urteil --sieger A --verlierer B  # Eigenes Paarurteil lokal speichern & Selbststabilität messen
leifui ziele [profil]             # Designziel-Profile anzeigen oder mischen (z. B. ultra-minimal:70,verspielt:30)
leifui synthese [--url …|--sitzung] # Sensibilitätstest: 8 synthetische Designfehler prüfen (offline oder live im Browser)
leifui trainieren                 # Merkmals-Lernschicht trainieren: Leave-Websites-Out (website-disjunkt) & Paar-LOO
leifui pruefstand [--goldset experten|markt] # Phase-7-Marktvergleich (Standard: Designer/Experten-Goldset)
leifui goldset [--schreiben]      # Designer- & Experten-Goldset (goldset-experten.json) aktualisieren
leifui diff vorher.json nachher.json # Semantischer Layout-Diff (verschwunden, abgeschnitten, überlappt)
leifui update                     # Auf neue GitHub-Release-Version prüfen
leifui init [--mcp]              # Projektprofil leifui.json und MCP-Einrichtung anlegen
leifui anmelden --url https://…   # Browser einmalig zur Anmeldung öffnen & Sitzung lokal speichern (--auth)
leifui datenschutz                # Repo/PR auf Secrets, private Pfade und Bilder prüfen
leifui windows --liste            # offene Windows-Programme auflisten (UI Automation)
leifui windows --titel "…"        # natives Windows-Programm prüfen (Narrator-Namen, Zielgröße, Kontrast)
leifui stelle --url … --x 50 --y 80   # Punkt im Bild → Element, Selektor, Stil
```

In der Oberfläche (`leifui ui`): Emulator starten, Gerät wählen, Live-Bild holen, ins Bild klicken (Stelle), Wunsch schreiben →
Auftrag für Claude in `.leifui/auftraege/`. Außerdem wählst du dort Zielprofil (`--zielprofil`), KI-Anbieter (`claude`/`codex`/`gemini`), startest den Sensibilitätstest oder trainierst die Lernschicht mit direktem Güte-Nachweis (`/api/guete`). Dieselben Funktionen gibt es als MCP-Werkzeuge (`leifui_erkunden`,
`leifui_bericht`, `leifui_stelle`, `leifui_varianten`, `leifui_vertiefen`, `leifui_urteil`, `leifui_ziele`, `leifui_synthese`, `leifui_guete`, `leifui_windows`, `leifui_auftraege`, `leifui_aria`, `leifui_diff`, `leifui_doctor`). Der Juror unterstützt `--anbieter claude|codex|gemini` (Standard `claude -p`, lokale Anmeldung, kein API-Schlüssel). Offene Klick-Aufträge aus `leifui ui` ruft die Host-KI direkt über `leifui_auftraege` ab und hakt sie dort ab.
Grenze: Das Live-Bild eines Geräts zeigt auch Statusleiste und Navigation; die Stelle wird aus dem Anteil im Bild berechnet und kann bei Hybrid-Apps leicht abweichen.

## Konzept verbessern (Kreislauf)

```
leifui konzept doku/konzept.md             # Runde bewerten (Design, Benutzer, Charakter, Konsequenz), Auftrag für deine KI
leifui konzept doku/konzept.md             # nach der Überarbeitung erneut: Vergleich mit der letzten Runde, weiter oder fertig
leifui konzept doku/konzept.md --autonom   # LeifUI überarbeitet selbst (--runden 3 --ziel 4 --ohne-ki --schreiben)
```

Je Ebene zwei Quellen: Struktur-Regeln (Text, wiederholbar) und ein KI-Urteil mit Rubrik (Zitat, Problem, Vorschlag). Eine Runde wird
verworfen, wenn eine Ebene um mehr als 0,4 fällt (kein Ausgleich zwischen Ebenen). Entscheidungen, die dem Autor gehören, bleiben als
„OFFEN: …“ im Text, statt geraten zu werden. Im MCP: `leifui_konzept`. Zustand: `.leifui/konzept/<name>/`. Die Datei bleibt unverändert, außer mit `--schreiben`.
Schutz und Rauschen: **Inhaltsschutz** verwirft eine Runde, wenn über 30 % der Überschriften oder Zahlenwerte (mit Einheit) verloren gehen; fehlende Eigennamen
werden gemeldet. `--urteile 2` holt mehrere unabhängige KI-Urteile und mittelt sie (autonom Standard 2; `Streuung` je Ebene im Ergebnis). `--ebenen design,charakter`
lässt nur diese Ebenen zählen. `--soll` zieht die prüfbaren Sollwerte (Zielgröße, Kontrast, Dauer …) als `soll.json`; die beste Fassung schreibt sie automatisch mit.
Kreis schließen: `leifui soll doku/konzept.md --url http://localhost:5173` (oder `--sitzung`) misst die gebaute Oberfläche gegen diese Sollwerte
(kleinstes Bedienziel, kleinste Schrift, kleinster Textkontrast nach WCAG, Ladezeit) und nennt je Verstoß ein Beispielelement. MCP: `leifui_soll`.
Grenze: Dieselbe KI bewertet und schreibt; die Noten sind Orientierung, kein Beweis. Ob höhere Noten zu besseren Produkten führen, ist nicht gemessen.

## Läuft etwas nicht? `leifui doctor`

```
leifui doctor              # prüft Node, Browser, Pakete, Profil und Optionales (Claude, UIClip, Android, Emulator)
leifui doctor --report     # schreibt .leifui/doctor-bericht.json (ohne persönliche Pfade) für deine KI
```

Jede Zeile mit ✗ oder ○ nennt die Lösung. **Für die KI (Claude, Codex, Gemini):** Bericht lesen, die Felder `loesung` der
Kern-Fehler abarbeiten, `leifui doctor` wiederholen. Installationen nur mit Zustimmung des Nutzers.

## Native Android-App prüfen

Voraussetzung: Android Platform Tools (`adb`), Handy mit USB-Debugging oder Emulator, App installiert.

```bash
adb devices
leifui android --paket com.beispiel.app --persona alle
```

Die App wird nur geöffnet, nicht bedient. Ohne Gerät aus gespeicherten Dateien:
`leifui android --dump bildschirm.xml --bild bildschirm.png --dichte 420`.

## 1. Eine Seite in 30 Sekunden prüfen

```powershell
leifui pruefen --url https://example.org --persona alle --aufgabe "suche;kontakt"
```

Bericht: `<berichte>/testpersonen/testpersonen.md`. Die Konsole zeigt je Lauf
die Ampel, z. B. `🟡🟢🟡🔴🟢` = Wahrnehmen · Verstehen · Bedienen · Finden · Gewohnheit · Gestaltung.

| Schalter | Wirkung |
|---|---|
| `--persona jonas-18\|sara-30\|alle` | feste Personen; `--alter 12,45,70` erzeugt weitere |
| `--geraet handy\|handy-klein\|handy-320\|iphone\|tablet\|desktop` | nur dieses Gerät |
| `--aufgabe "a;b"` | Aufgaben, z. B. `suche`, `kontakt`, `hilfe`, `anmelden`, `termin eintragen` |
| `--aufgabe "kern;weitere"` | die **erste** Aufgabe ist die Kernaufgabe (Regel 1) |
| `--name vorher` / `--vergleich vorher` | Fassungen messen statt nach Geschmack entscheiden (Regel 4): Ampeln, Aufgabenzeiten, behobene und neue Befunde |
| `--varianten` | die Adressen sind Entwürfe derselben Ansicht: Rangliste (Regel 6), z. B. Entwürfe aus dem Design-Studio |
| `--oeffentlich` | Bericht ohne Bilder und lokale Adressen zum Weitergeben |
| `--android <paket>` | hybride Handy-App auf echtem Android-Gerät (siehe 3.) |
| `--parallel n` | so viele Läufe gleichzeitig (Standard 4) |
| `--ohne-cache` | alles neu messen, auch wenn die Seite unverändert ist |
| `--schnell` | ohne Vorher-nachher-Bilder der Momente (Claude nutzt das mit `--ohne-momente`) |
| `--ohne-profil` | `leifui.json` nicht lesen |

## Mit Claude zusammen

Der MCP-Server `leifui-live` (`.mcp.json`, beim ersten Start in Claude Code freigeben) gibt
Claude fünf Werkzeuge: Profil lesen, Profil setzen, prüfen, Befund-Details, Empfehlung entscheiden.
Claude liest zuerst `leifui.json` (Designziel, Zielgruppe, Stil, Seiten, Aufgaben, Schalter),
fragt nur, was fehlt, prüft und bekommt eine Kurzfassung (Neues zuerst, höchstens 4 000 Zeichen).
Ohne Claude: `leifui profil zeigen` bzw. `setzen '{"designziel":"…"}'`.

**Empfehlungen** kommen aus einem kleinen Katalog kostenloser Bibliotheken und Werkzeuge
(`testpersonen/empfehlungen.json`) und nur, wenn sie mehrere Befunde lösen, zu Rahmenwerk und
Designziel passen (bei „minimal“ keine großen Pakete) und nichts Vergleichbares im Projekt ist.
Es wird nie etwas installiert. Abwählen: `leifui profil ablehnen <id> "Grund"`
(bleibt weg), `empfehlungen-aus` (alle aus), `zuruecksetzen <id>`; im Profil auch jeder Schalter.

## Tempo

Was nicht von der Persona abhängt (Seite, Gestaltung, axe, Momente), wird je Gerät und Adresse
nur einmal gemessen; Läufe, Momente und Aufgaben laufen gleichzeitig auf eigenen Seiten; feste
Wartezeiten sind durch „bis Netz und Animationen ruhig sind“ ersetzt. Unveränderte Seiten
(gleicher Fingerabdruck aller Antworten, gleicher Werkzeugstand, gleiche Optionen) kommen aus
dem Cache `berichte/testpersonen/cache/`. Gemessen an Leifplanner (2 Seiten × 3 Läufe):
vorher 131 s, erster Lauf 33–44 s je nach Rechnerlast, unveränderte Seiten 4–5 s.
Die Ladezeit wird vorab allein je Gerät und Seite gemessen; sie schwankt mit der Rechnerlast.
`LEIFUI_ZEITLEISTE=1` zeigt, welche Phase wann lief.

## Von guten Apps lernen

`leifui vorbilder` prüft YouTube, GOV.UK, Stripe, Apple & Co. (Liste: `vorbilder.json`) und
schreibt `vorbilder-gelernt.json`. Befunde, die auch die meisten guten Apps haben, sind danach in
jedem Lauf leiser und als „eher Geschmack“ belegt; der Bericht vergleicht Kennwerte mit guten Apps.
`LEIFUI_OHNE_VORBILDER=1` schaltet das ab. Eigene Vorbilder: Einträge in `vorbilder.json` ergänzen.

## Im Design-Studio (KI-Werkstatt)

`npm run design-studio` öffnet die Werkstatt: Stelle anklicken oder Bereich aufziehen, Wunsch
eintippen, „10 Varianten“. Die Testpersonen prüfen jede Variante, die beste steht vorn. „Prüfen“
zeigt die Befunde als Markierungen in der Vorschau; Klick darauf macht den Befund zum Wunsch an
Claude. Mehr in `dokumentation/entwicklung/design-studio.md`.

## Gestaltung prüfen

Jeder Lauf prüft die ganze Seite: gleiche Knöpfe, eine Schattenrichtung, bündige Kanten,
Zahl der Farben, Schriftgrößen, Abstandsraster, Weißraum, zu enge Knöpfe, Deko-Animation.
Mehrere Seiten derselben App in einem Lauf (`--url /,/einstellungen,/hilfe`) werden zusätzlich
untereinander verglichen (Hauptknopf, Schrift, Akzentfarbe). Grenzen: [KONZEPT.md](KONZEPT.md).

## Was im Bericht steht

- **Messwerte:** Unordnung, Balance, Symmetrie, Fluchtlinien, Weißraum.
- **Blickverlauf:** wohin der Blick vermutlich zuerst fällt (🖱 = Bedienelement).
- **Bilder** im Berichtsordner: `markiert-…png` (Befunde nummeriert auf der Seite),
  `blick-…png` (Wärmebild mit Blickpunkten), nach der KI-Stufe `ki-…png` (Designkritik).
- **Sicherheit** je Befund: ● sicher · ◐ wahrscheinlich · ○ Hinweis.
- **Barrierefreiheit:** axe-core-Befunde („barriere-…“, abschaltbar mit `--ohne-axe`) und Fokus-Sprünge.
- **Baseline:** `--baseline-schreiben baseline.json` friert den Stand ein; danach
  `--baseline baseline.json --nur-neu --blockieren` zeigt nur 🆕/⬆ und scheitert nur an neuen Befunden.
- **Token-Treue:** wie viel die Seite aus ihren eigenen CSS-Variablen nimmt; Werte daneben mit
  der nächsten Variable als Korrektur. Eigene Datei als Maßstab: `--tokens tokens.css` (oder JSON;
  API: `tokens: { "--radius-m": "8px" }`).
- **Momente:** Menü, Tastatur, Fokus, Drücken, mit Vorher-nachher-Bild `moment-…png`.
  Abschalten mit `--ohne-momente` (API: `momente: false`).
- **Stil:** z. B. Neo-Brutalismus, mit Schattenlogik (Richtung, Stufen, Höhe, Drücken).
- **Minimal und mächtig:** sechs Punkte von „wenige Elemente“ bis „klar verständlich“.
- **Gelernte Designqualität (UIClip):** nach `leifui modell`.
- **Konkrete Änderungen:** z. B. „Speichern“ (button): Ecken 4, Höhe 40 → **Ecken 8, Höhe 44**.

Im UI-Test hängen `befunde-markiert.png` und `blickverlauf.png` am Testergebnis.

## Typischer Ablauf beim Entwickeln

1. Kernaufgabe festlegen, Lauf speichern: `leifui pruefen --url <seite> --aufgabe "termin eintragen;hilfe" --name vorher`
2. Mehrere Entwürfe bauen und gegeneinander laufen lassen: `--url a,b,c --varianten`
3. Den besten Entwurf umsetzen und messen: `--vergleich vorher`
4. Fünf echten Menschen still zusehen ([TESTPROTOKOLL.md](TESTPROTOKOLL.md)), Ergebnisse eintragen.
5. Was dann gilt, als Erwartung in einen UI-Test schreiben (Abschnitt 2).

## 2. In UI-Tests (Playwright)

```js
import { test } from "@playwright/test";
import { pruefeSeite, erwarteTestperson, geraetProfil } from "leifui-tools";

test.use(geraetProfil("handy").kontext);            // oder ein eigenes Projekt in der Playwright-Konfiguration

test("Jonas (18) findet Suche und Kontakt", async ({ page }) => {
  await page.goto("/");
  const bericht = await pruefeSeite(page, { persona: "jonas-18", aufgaben: ["suche", "kontakt"] });
  erwarteTestperson(bericht, {
    aufgabenGeloest: true,                            // oder ["suche"]
    nichtRot: ["bedienen", "finden"],                 // Ampel darf hier nicht rot sein
    keine: ["ohne-namen", "kontrast"],                // diese Befunde dürfen nicht vorkommen
    maxSekunden: 20,                                  // geschätzte Zeit je Aufgabe
  });
});
```

- `pruefeSeite` misst die **schon geöffnete** Seite. Für Apps mit Testdaten den Startzustand
  per `zuruecksetzen: () => meinOeffnen(page)` herstellen (Beispiel: `tests/ui/testpersonen.spec.mjs`).
- Schlägt eine Erwartung fehl, nennt die Meldung Person, Gerät, Ampel, Befunde und Vorschläge.
- `bericht.bericht()` liefert den Markdown-Bericht, z. B. als Anhang: `info.attach("testpersonen.md", …)`.
- Bewährt: Erwartungen auf den heutigen Stand setzen und nur verschärfen (Sperrklinke).

## 3. Handy-Apps

| App-Art | Weg |
|---|---|
| Mobile Webseite, PWA | Handy-Profile (`--geraet handy`, `geraetProfil("iphone")`): echte Breite, Touch, Handy-Kennung |
| Hybride App (Capacitor, Cordova, Ionic, WebView) | `--android <paket>` auf Gerät oder Emulator; App als Debug-Build installiert, `adb devices` zeigt das Gerät |
| Rein native App (Jetpack Compose, SwiftUI) | noch nicht: braucht Appium statt Playwright (KONZEPT.md) |

```powershell
leifui pruefen --android com.beispiel.app --persona jonas-18 --aufgabe "aufgabe;einstellungen"
```

## 4. Danach

```powershell
leifui ki --max 4
```

Claude spielt die Person an den gefundenen Stellen und sagt, was sie nicht versteht
(nutzt die lokale Claude-Code-Anmeldung).

```powershell
leifui kalibrieren
```

Gleicht echte Testergebnisse ([TESTPROTOKOLL.md](TESTPROTOKOLL.md)) mit der Simulation ab.

## Eigene Personas und Aufgaben

- Personas: `personas.json` (jede Zahl mit Quelle oder als `annahme` mit Begründung).
- Aufgabenwörter und Synonyme: `SYNONYME` in `src/testpersonen-regeln.mjs`;
  wo Menschen ein Ziel erwarten: `ERWARTETER_ORT`.

## Sicherheit

Die Simulation klickt nur innerhalb derselben Seite, lehnt Cookie-Hinweise ab, tippt nichts
ein und klickt nie Kaufen, Senden, Löschen oder Abmelden.

## Grenzen und Einordnung (Methodik)

- **Goldset & Leakage:** `goldset-markt.json` umfasst 42 stabile Paare aus 18 Webseiten eines einzelnen Bewerters. Das ist ein erster Entwicklungs-Datensatz, keine repräsentative menschliche Qualitätsmessung. Da Paar-LOO dieselben Webseiten in Training und Test überlappen lässt, weist `leifui trainieren` und `leifui pruefstand` zusätzlich strikt website-disjunktes **Leave-Websites-Out (LOWO)** aus (z. B. `goldset-experten.json`: **65 % LOWO** vs. 83 % Paar-LOO; `goldset-markt.json`: **69 % LOWO** vs. 71 % Paar-LOO). Für allgemeine Aussagen sind unabhängige Apps und mehrere menschliche Bewerter nötig.
- **Genauigkeit & Selbststabilität:** Die gemessenen **84–87 %** zeigen Übereinstimmung des KI-Jurors mit dem einen Bewerter auf diesen 42 Marktpaaren – nicht 84–87 % Übereinstimmung mit allgemeiner menschlicher Wahrnehmung. **94 % Selbststabilität** (32/34) misst nur die Wiederholungskonsistenz desselben Sprachmodells über zwei Läufe, nicht menschliche Zuverlässigkeit.
- **Simulierte Testpersonen:** Alters-Profile (12–90 Jahre) sind parametrisierte Heuristiken. Menschen gleichen Alters unterscheiden sich erheblich in Lesetempo, Geduld, Motorik und Suchverhalten; deshalb ersetzen Simulationen niemals echte Testpersonen (`TESTPROTOKOLL.md`, `leifui kalibrieren`).
- **Keine künstliche Gesamtnote:** Kontrast, Zielgrößen und Abstände sind gut messbar (`●`); Verständlichkeit, Hierarchie, Passung und Ästhetik bleiben heuristisch oder geschmacksabhängig (`◐`/`○`). `leifui bericht` trennt deshalb diese Ebenen und verzichtet bewusst auf eine scheinobjektive 0–100-Gesamtnote.

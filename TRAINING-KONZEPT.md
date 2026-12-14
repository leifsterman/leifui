# LeifUI – Konzept: Bewerter trainieren und objektiv prüfen

Fassung 2 vom 13.12.2026 (Stand v1.5.1). Ergänzt [KONZEPT.md](KONZEPT.md).

## Ziel

Der Live-Tester soll Designs nicht nur messen, sondern **hilfreich bewerten**: Er sagt, welche
Stelle schlecht ist, warum und was man ändert. Und er soll **belegen können, wie verlässlich** sein
Urteil ist. „Objektiv“ heißt hier nicht „ohne Geschmack“, sondern: jedes Urteil trägt einen Nachweis,
wie gut es mit Messung oder mit echten Menschen übereinstimmt.

## Deine Ursprungsziele und was das Training dafür tut

**LeifUI wird ein freies Werkzeug für alle.** Es öffnet jede App, bedient sie wie ein echter Mensch,
prüft jeden Bereich auf gutes Design und lässt dich Stellen mit Claude in vielen Varianten umgestalten,
ohne dass du selbst gestalten musst. Dazu das Leitbild aus dem Video von App Breakdown
(sechs Regeln, schon in `KONZEPT.md`).

| Ursprungsziel (deine Fassung) | Folge für Bewerter und Training |
|---|---|
| **1. Jede App öffnen und emulieren:** Web, Web-App, hybrid (Leifplanner), nativ (Android per Emulator, iOS nur am Mac); Handy, Tablet, PC mit echter Breite und Touch | Goldset und Gütemaße je Gerät und App-Art getrennt. Eine Güte gilt nur für die Art, an der sie gemessen wurde. Android-Fotos laufen durch dieselbe Bildschicht |
| **2. Testen wie echte Menschen:** Personen verschiedenen Alters, Suchen, Umwege; **findet selbst alle Bereiche** (Menü, Tabs, Dialoge, Einstellungen) | Baustein G (Erkunder): geht die ganze App durch und lernt, was gute Bedienung ausmacht |
| **3. Design überall prüfen:** gleicher Stil, sinnvolle Farben, Kontrast hell und dunkel, Schrift, Abstände, Ecken, Schatten, Barrierefreiheit, **passt zu Designziel und Zielgruppe** | Regelschicht bleibt. Das Urteil „passt zum Ziel“ kommt aus Baustein F (mehrere Designziele). Paare über Ansichten und Hell/Dunkel |
| **4. Direkt an der Stelle zeigen:** markierter Screenshot, Rückmeldung mit konkretem Änderungsvorschlag | Jeder Befund des Bewerters hat Stelle (Box oder Selektor), Schwere, **konkreten Zielwert** und Beleg. Ohne Stelle und Vorschlag zählt er nicht als hilfreich (Gütemaß „hilfreich“) |
| **5. Schnell mit Claude ändern:** Bereich wählen, Referenzbild oder Wunsch, 10 Varianten, vergleichen, „mehr davon“, jede Variante nachgeprüft | Der Bewerter sortiert die Varianten und begründet jede. Wahl und Verwerfen im Studio füttern das Goldset (E). Kein Selbst-Gestalten nötig |
| **6. Mit Claude zusammenarbeiten:** kennt Designziel und Zielgruppe, fragt nur Fehlendes, empfiehlt Bibliotheken nur bei großem Nutzen, alles abschaltbar | Profil `leifui.json` hält Ziele und Zielgruppe; Training und Rubrik lesen es. `leifui trainieren` und `leifui_guete` sind abschaltbar und ändern nie selbst |
| **7. Offen für alle:** GitHub, freie Lizenz, baut auf Playwright, Appium, axe-core, Onlook-Ideen auf | Nur offene Bausteine; Goldset und Gewichte als Daten ohne Leifplanner-Pfade. Leifplanner-Bilder erst nach gesonderter Freigabe veröffentlichen. Kein AGPL-Code |

**Zusätzlich von dir (neu):**

| Anforderung | Folge |
|---|---|
| **Mehrere Designziele unterstützen** (nicht nur „ultra-minimal“) | Baustein F: Designziele als austauschbare Profile mit eigener Rubrik, eigenen Gewichten und eigenem Goldset-Teil |
| **Auf bestehenden Tools aufbauen** | Regeln: axe-core, Playwright, Appium/Maestro, UIClip, Lighthouse. Training nutzt deren Ausgaben als Merkmale, baut sie nicht nach |
| **Ganze App durchklicken, wissen, was gute Bedienung ausmacht** | Baustein G |
| **Inkonsistenz melden** | Paare und Merkmale über Ansichten („Seiten gleich“, Stil, Farbrollen); Befundart „Inkonsistenz“ mit beiden Fundstellen |
| **Direkt mit Claude über die App sprechen; in Claude, Codex und Gemini bedienbar** | Ein MCP-Server für alle (steht schon). Neue Werkzeuge: `leifui_guete` (Beleg zu einem Urteil), `leifui_urteil` (Paarurteil geben). Alle Ausgaben kurz und konkret |
| **Konkret sein** | Kein Befund ohne Stelle, Ist-Wert, Soll-Wert, Beleg |
| **An echten Apps trainiert** | Training und Prüfstand nutzen echte Apps (Leifplanner, Vorbilder, weitere gute und schlechte öffentliche Apps), nicht nur synthetische Fehler |
| **Das beste Tool auf dem Markt sein** | Messbar machen statt behaupten: Vergleich gegen andere Werkzeuge auf demselben Prüfstand (siehe „Prüfstand gegen den Markt“) |

## Ausgangslage: was es schon gibt

| Baustein | Stand | Grenze |
|---|---|---|
| Regeln und Messung (Kontrast, Zielgröße, Namen, axe-core, Token-Treue, Raster) | umgesetzt | prüft nur, was sich als Regel schreiben lässt |
| Testpersonen und Suchmodell (Alter, Gerät, Aufgaben) | umgesetzt | Zahlen aus der Literatur, 1 echte Person |
| Momente (Menü, Tastatur, Fokus, Drücken) | umgesetzt | nur erstes Menü, erstes Feld |
| KI-Stufe (Claude als Persona, UICrit-artige Kritik) | umgesetzt | Meinung, kein Messwert; keine Gütezahl |
| UIClip (gelerntes Qualitätsmodell, 0–1) | umgesetzt, `leifui modell` | englisch, ungeprüft für Leifplanner, nur Hinweis ○ |
| Vorbilder (gute Apps, Normwerte, leiser stellen) | umgesetzt, 6 Seiten | zeigt „üblich“, nicht „gut“ |
| Kalibrierung mit echten Menschen (`TESTPROTOKOLL.md`) | Werkzeug da | 1 Person, noch keine Zahl geändert |
| Android nativ (`leifui android`) | Stufe 1, nicht am Gerät erprobt | Foto und Bedienbaum, kein Gestaltungsurteil |
| Design-Studio mit 10 Varianten und Rangliste | umgesetzt | Rangliste nach Befundpunkten, nicht nach Menschenurteil |

**Lücke:** Es gibt keine Stelle, an der das Werkzeug **gegen menschliche Urteile geprüft** wird.
Wir wissen nicht, ob „Punkte 72“ oder „UIClip 0,6“ etwas über Leifplanner aussagt. Außerdem lernt
nichts aus den Entscheidungen, die der Nutzer im Design-Studio ohnehin trifft.

## Grundsatz: drei Ebenen, drei Methoden

Ein einzelner Gesamtwert täuscht Objektivität vor. Darum bleibt die Ampel je Bereich, und jede
Meldung sagt, auf welcher Ebene sie steht:

| Ebene | Beispiele | Methode | Sicherheit |
|---|---|---|---|
| **Regel** (objektiv) | Kontrast, Zielgröße, fehlender Name, Überlauf, Raster | Messung, kein Training | ● sicher |
| **Verhalten** (messbar) | Aufgabe gefunden, Schritte, Zeit, Fehlklicks | Simulation, Browser-Agent, echte Tests | ◐ wahrscheinlich, nach Kalibrierung ● |
| **Urteil** (Geschmack) | Hierarchie, Stimmigkeit, „wirkt hochwertig“ | gelerntes Modell und KI-Juror, **nur kalibriert gegen Menschen** | ○ Hinweis, bis die Übereinstimmung gemessen ist |

Neu ist die dritte Ebene mit **Nachweis**: Ein Urteil bekommt ◐ erst, wenn seine gemessene
Übereinstimmung mit Menschen über einer festen Schwelle liegt (siehe Gütemaße).

## Bausteine

### A. Goldset: Paarvergleiche statt Noten

- Datei `daten/gold/paare.json`: je Eintrag zwei Bildschirmfotos (A, B), gleiche Aufgabe, Gerät,
  Urteil „A besser / B besser / gleich“ von einem Menschen, optional ein Satz Grund und die Stelle.
- Paare statt Noten, weil Menschen Vergleiche stabiler abgeben als absolute Zahlen.
- Menge: 100 Paare zum Start, 300 als Ziel. Zwei Urteilende, damit man die Obergrenze kennt
  (Menschen-Menschen-Übereinstimmung; Krippendorff α).
- **Quellen für Paare ohne Mehraufwand:**
  1. **Design-Studio:** Wählt der Nutzer aus 10 Varianten eine aus oder verwirft eine, ist das ein
     Paarurteil (Gewählte schlägt Verworfene, gleiche Stelle, gleiche Aufgabe). Das kostet keine Zeit.
  2. **Vorher/Nachher-Änderungen** im Repo: Commits, die ein Design ändern, mit Bild vorher und nachher.
  3. **Eigene Durchsicht:** 10 Minuten Paare ansehen, Tastendruck A/B (kleines Werkzeug im Studio).
- Das Goldset ist auch **Prüfstand**: ein Teil (30 %) wird nie zum Trainieren benutzt.

### B. Synthetische Verschlechterung: sichere Paare ohne Menschen

Methode von UIClip: Ein gutes Design gezielt verschlechtern. Dann ist sicher, dass das Original besser ist.

- Eingriffe per DOM/CSS im Browser (Playwright), jeder mit bekanntem Fehlerbild:
  Kontrast senken, Schrift verkleinern, Abstände verwürfeln, Kante 3 px versetzen, Ecken mischen,
  Hauptknopf angleichen an Nebenknöpfe, Schatten umdrehen, Element zu eng schieben.
- Ausgangsbilder: Leifplanner-Ansichten (4 Größen), Vorbilder-Seiten, Studio-Varianten.
- Der Eingriff ist zugleich die **Fehlerbeschriftung**: Aus Paar und Eingriff entsteht ein
  Trainingsbeispiel „Bild, Fehlerart, Stelle“. Damit lernt der Bewerter **hilfreiche** Hinweise, nicht nur „schlechter“.
- Grenze: Synthetische Fehler sind grob. Echte Designs unterscheiden sich fein. Darum nur zum Vortraining
  und für Tests der Fehlererkennung, nicht als Beleg für Geschmack.

### C. Der Bewerter: Schichten statt ein großes Modell

Kein Fine-Tuning eines großen Modells am Anfang. Erst Schichten, dann nur bei Bedarf lernen:

1. **Regelschicht:** bleibt wie heute (objektiv, ●).
2. **Merkmalsschicht:** vorhandene Messwerte (Unordnung, Balance, Weißraum, Farben, Token-Treue,
   Hervorhebungen) plus UIClip-Wert und Bildvektor als Merkmale je Bild.
3. **Lernschicht (klein):** Bradley-Terry bzw. logistische Regression auf Paardifferenzen der Merkmale.
   Ergebnis ist ein **Leifplanner-Geschmacksgewicht** je Merkmal. Es ist nachvollziehbar („Weißraum zählt
   0,4, Unordnung −0,6“), läuft in Sekunden, braucht keine GPU. Daraus folgen Empfehlungen, welche
   Heuristik-Grenzen zu verschieben sind (heute reine Annahmen).
4. **KI-Juror (Claude mit Bild):** feste Rubrik mit 6 bis 10 Kriterien (Hierarchie, Einheitlichkeit,
   Lesbarkeit, Ruhe, Hauptaktion …), je Kriterium Ankerbeispiele für gut und schlecht aus dem Goldset.
   Urteilt per **Paarvergleich** mit vertauschter Reihenfolge und drei Wiederholungen; nur stabile
   Urteile zählen. Ausgabe je Befund: Kriterium, Stelle im Bild, Schwere, konkreter Vorschlag.
5. **Erst wenn nötig:** UIClip mit LoRA auf dem Goldset nachtrainieren (Paarverlust), falls die
   Merkmalsschicht an die Grenze kommt. Vorher messen, nicht annehmen.

Reihenfolge der Zuständigkeit bei Widerspruch: Regel > Verhalten > Lernschicht > KI-Juror.

### D. Gütemaße: woran man „objektiv genug“ erkennt

| Maß | Frage | Schwelle (Annahme, nach erstem Lauf festlegen) |
|---|---|---|
| Menschen-Übereinstimmung (α, Anteil gleicher Paarurteile) | Wie weit kann ein Bewerter überhaupt kommen? | Obergrenze für alle anderen |
| Trefferquote auf Prüfpaaren | Wählt der Bewerter wie der Mensch? | ≥ 80 % der Menschen-Obergrenze für ◐ |
| Stabilität | Gleiches Paar, A/B getauscht, 3 Läufe: gleiches Urteil? | ≥ 90 % |
| Sensibilität | Findet er den bekannten synthetischen Fehler an der richtigen Stelle? | ≥ 80 % je Fehlerart |
| Verzerrungen | Bevorzugt er dunkle Themes, mehr Text, mehr Deko, längere Begründung, Position A? | Abweichung ≤ 5 Prozentpunkte |
| Hilfreich | Würde der Nutzer den Vorschlag annehmen? | Annahmequote aus dem Studio, getrennt je Fehlerart |

Jede Meldung zeigt künftig ihren Beleg: „Urteil ◐ · stimmte bei 86 von 100 Prüfpaaren mit Menschen
überein“. Fehlt der Beleg, bleibt es ○.

### E. Rückkopplung im Alltag

- Studio: „Angenommen / verworfen“ je Vorschlag wird protokolliert (lokal, `daten/gold/` oder
  Berichtsordner, nicht im Repo, keine Personendaten).
- Wöchentlich oder auf Wunsch: `leifui trainieren` rechnet Gewichte neu, schreibt Güte-Bericht,
  **ändert nichts selbst** (wie bei der Kalibrierung); Übernahme per Bestätigung.
- Drift-Wächter: Ändert sich die Güte um mehr als 5 Punkte, wird das gemeldet.

### F. Mehrere Designziele

Heute steht ein Designziel in `leifui.json` („ultra-minimal, klar verständlich, trotzdem viele
Funktionen“). Künftig gibt es **Zielprofile** (`daten/ziele/<name>.json`) und je Projekt eine Auswahl,
auch mehrere zugleich mit Gewichten (z. B. 70 % minimal, 30 % verspielt).

- **Ein Profil** enthält: Rubrik-Kriterien mit Gewicht, Grenzwerte der Regeln (Elementezahl, Weißraum,
  Farben), erlaubte Stile (Neo-Brutalismus, weich, flach …), Ankerbeispiele.
- **Mitgelieferte Profile zum Start:** ultra-minimal und mächtig (heute), dicht und profihaft
  (Werkzeug-Apps), verspielt und einladend (Lern-/Freizeit-Apps), barrierearm und groß (Zielgruppe 65+).
- **Paarurteile tragen das Ziel:** „A besser als B *für Ziel X*“. Dasselbe Paar kann je Ziel anders
  ausgehen; das Goldset speichert das, und die Lernschicht (C) rechnet Gewichte **je Ziel**.
- **Unabhängig vom Ziel bleiben** Regelschicht (Kontrast, Zielgröße, Namen) und Inkonsistenz.
- Ein eigenes Ziel entsteht aus Beschreibung plus 10 Beispielpaaren; bis dahin gilt es als ○.

### G. Erkunder: ganze App durchklicken, Bedienung verstehen

- **Erkunden:** Der Browser- oder Android-Agent geht alle erreichbaren Bildschirme durch (Menü, Tabs,
  Dialoge, Einstellungen), erkennt jeden Zustand an einem **Bildschirm-Fingerabdruck** (sichtbare
  Bedienelemente, Rollen, Struktur) und baut einen **Graphen**: Bildschirm, Aktion, Folge-Bildschirm.
  Nie absenden, bezahlen, löschen (wie heute: Formulare werden nicht abgeschickt).
- **Gute Bedienung als Merkmale des Graphen** (messbar, nicht Geschmack): Tiefe bis zu jeder Funktion,
  Schritte je Aufgabe, Sackgassen (kein Zurück), tote Knöpfe, doppelte Wege, Rückmeldung nach jeder
  Aktion, gleiche Aktion gleich benannt und gleich platziert, Zurück/Schließen immer am selben Ort.
- **Inkonsistenz melden:** gleiche Rolle, andere Gestalt (Knöpfe, Dialoge, Leerzustände, Rot/Akzent)
  über Bildschirme hinweg, mit beiden Fundstellen und dem häufigsten Muster als Sollwert.
- **Lernen, was gute Bedienung ausmacht:** Graph-Merkmale **guter Apps** (Vorbilder, weitere echte
  Apps) ergeben Normbereiche, wie bei den Normwerten der Vorbilder. Abweichungen sind ○, bis Menschen
  sie bestätigen (Paare „Aufgabe in A leichter als in B“, aus Beobachtungen nach `TESTPROTOKOLL.md`).
- Aufbau auf Bestehendem: Playwright (Web), Appium oder Maestro (Android), axe-core-Rollen; kein
  eigener Treiber.

## Prüfstand gegen den Markt

„Das beste Tool“ ist erst eine Aussage, wenn sie gemessen ist:

1. **Gemeinsamer Prüfstand:** 30 echte Ansichten (Leifplanner, Vorbilder, schlechte Beispiele) mit
   bekannten Fehlern (synthetisch und von Menschen markiert).
2. **Gegner:** Lighthouse und axe (Regeln), UIClip allein, ein Aufmerksamkeits-Werkzeug, ein KI-Juror
   ohne Rubrik (Claude pur). Soweit offen und lizenzverträglich.
3. **Maße:** gefundene bekannte Fehler (Recall), Fehlalarme je Ansicht, Trefferquote auf Prüfpaaren,
   Anteil Befunde mit Stelle und Vorschlag, Laufzeit.
4. **Aussage nur nach Messung:** „besser als X bei Maß Y auf diesem Prüfstand“, mit Datum. Kein
   „bestes der Welt“ ohne diese Tabelle.

## Anbindung an Vorhandenes

| Neu | Hängt an |
|---|---|
| Merkmale je Bild | `testpersonen-regeln.mjs`, `testpersonen-modell.mjs` (UIClip) |
| Paarlabels | Design-Studio-Werkstatt (`design-studio-pruefung.mjs`, Raster der 10 Varianten) |
| Synthetische Eingriffe | `testpersonen-browser.mjs` (Playwright-Seite), Schalter wie `schalter.uiclip` |
| KI-Juror | `testpersonen-ki.mjs` (bestehende KI-Stufe, Rubrik und Paarform ergänzen) |
| Güte-Bericht | `testpersonen-kalibrieren.mjs` (gleicher Ablauf: vorschlagen, nie selbst ändern) |
| Android | `android-regeln.mjs`: Foto aus `screencap` geht durch dieselbe Bildschicht (Gestaltungsurteil) |
| Aufruf | neuer Befehl `leifui trainieren`, MCP-Werkzeug `leifui_guete` |

## Phasen

1. **Messen, ob es etwas zu verbessern gibt (klein, 1 bis 2 Tage):** 60 Paare selbst urteilen
   (Studio-Taste oder Tabelle), UIClip und heutigen Punktwert gegen diese Paare laufen lassen. Ergebnis:
   Trefferquote heute. Liegt sie schon bei ≥ 80 %, ist mehr Training unnötig.
2. **Synthetische Fehler:** 8 Eingriffe, 20 Ausgangsbilder, Sensibilitätstest für Regeln, UIClip, KI-Juror.
3. **KI-Juror mit Rubrik und Paarform;** Stabilität und Verzerrungen messen. *(Erledigt für den Marktvergleich, siehe Ergebnis 9.)*
4. **Lernschicht** auf Merkmalen, Gewichte und Güte-Bericht, Studio-Rückkopplung.
5. **Erkunder (G):** Bildschirm-Graph für Web (Playwright), Inkonsistenz-Befunde, Normbereiche aus den
   Vorbildern. Hier entsteht der Prüfstand für alle weiteren Schritte.
6. **Mehrere Designziele (F):** Profilformat, drei Profile, Paarurteile mit Ziel, Gewichte je Ziel.
7. **Prüfstand gegen den Markt:** Vergleich mit Lighthouse, axe, UIClip allein, Claude pur; Tabelle mit Datum.
8. **Nur bei Bedarf:** LoRA auf UIClip, Android-Erkunder (Appium/Maestro, am echten Gerät), zweite
   urteilende Person, weitere echte Apps ins Training.

Jede Phase hat ein Abbruchkriterium: bringt sie die Trefferquote nicht um mindestens 5 Punkte, wird
die nächste teurere Stufe nicht gebaut.

## Ergebnis Phase 1 (13.12.2026)

Gemessen mit `src/gold-erzeugen.mjs`, `gold-apps.mjs`, `gold-uiclip.mjs`, `gold-auswerten.mjs`. Urteile: eine Person (Nutzer),
blind, Paare am Handy-Format. Zwei Sätze: **A)** 13 Leifplanner-Designs, 60 Paare (50 mit Sieger); **B)** 18 öffentliche
Startseiten (8 als Vorbild bekannt, 10 als schwach bekannt), 60 Paare (56 mit Sieger).

| Bewerter | A) Leifplanner-Designs | B) Marktvergleich |
|---|---:|---:|
| Heutiger Punktwert | 61 % ±14 | 65 % ±13 |
| UIClip | 50 % ±14 | 68 % ±12 |
| Ruf „gut/schwach“ gegen Nutzerurteil | – | 57 % ±13 (bei 28 Paaren gut gegen schwach folgt das Urteil dem Ruf in 18 = 64 %) |
| Punktwert und UIClip kombiniert (Leave-one-out, 101 Paare) | 61 % | |

Lehren:

1. **Keiner erreicht 80 %.** Die Abbruchregel sagt: nächste Stufe bauen (KI-Juror mit Rubrik, mehr Merkmale), noch kein LoRA.
2. **UIClip trennt Apps, aber nicht Varianten einer App:** 71 % am Markt, 50 % bei den Designs derselben App. Für den
   Alltag („welche Variante ist besser?“) taugt es allein nicht.
3. **Der Punktwert unterscheidet kaum** (nur Werte 38/41/27 bei den Designs) und hat bei Hacker News einen Messfehler.
4. **Der Ruf ist kein Maßstab für den Nutzer.** Siege nach Nutzerurteil: YouTube 8, dann eBay, Linear, Lings Cars je 5, W3Schools,
   Rakuten, Vercel je 4; unten Berkshire, Apple, Craigslist, Hacker News. Dichte, funktionsreiche Seiten schlagen oft ruhige
   „gute“ (Stripe 3, Apple 2, GitHub 3). Das passt zum Designziel „ultra-minimal, trotzdem viele Funktionen“ nur zum Teil und
   ist eine **offene Frage an den Nutzer**: Was zählt bei diesen Paaren, Klarheit der Hauptaktion, Dichte an Funktionen, Wärme der Farben?
5. **Das Tool hat Mängel selbst sichtbar gemacht:** leere Fotos, Cookie-Hinweise, ein JS-Fehler der Urteilsseite. Daraus entstanden
   Erkennung, `probleme.json`, Melden-Knopf und `test/gold-urteilseite.test.mjs`.
6. Grenzen: eine urteilende Person, nur Startseiten, 31 Bilder. Die Konfidenzintervalle (±12 bis ±14 Pp) überlappen; ob UIClip
   besser als der Punktwert ist, ist nicht belegt.
7. **Stabilität des Nutzerurteils (Wiederholung, 10 Paare, Seiten vertauscht):** 2 gleich entschieden, 5 umgekehrt, 3 jetzt „gleich“.
   Die 10 Paare waren allerdings gerade die, in denen das Urteil dem Ruf oder UIClip widersprach (Auswahl begünstigt Ausreißer),
   und die Begründungstexte stützen bei 5 Paaren die neue Wahl. Die Umkehrungen liegen in den frühen Paaren (1–23); in
   Paaren 41–60 folgt das Urteil dem Ruf in 8 von 9 Fällen, in 1–40 nur etwa in jedem zweiten. Mit den Wiederholungsurteilen
   statt der alten: UIClip 74 %, Punktwert 65 %, Ruf 67 %. **Folge:** Einzelurteile sind als Maßstab noch zu wacklig;
   ein Goldset braucht zwei Durchgänge mit vertauschten Seiten und nur stabile Paare. Die Obergrenze für jeden Bewerter ist die
   Stabilität des Urteils, bisher nicht sauber gemessen (kleine, verzerrte Stichprobe).
8. **Zwei vollständige Durchgänge am Markt (60 Paare, Seiten vertauscht):** Bei 51 Paaren mit zwei Siegern fällt das Urteil in
   42 gleich aus, **Stabilität 82 %**; 9 Paare sind einmal „gleich“. Positionsneigung gering (A gewählt 43 % bzw. 55 %).
   Auf den 42 stabilen Paaren (Goldset, `gold-stabil.json`): **UIClip 76 % ±13**, Punktwert 65 % ±15, Ruf „gut/schwach“ 65 % ±14.
   Gemessen an der Obergrenze von etwa 82 % ist UIClip am Markt nahe an dem, was ein Modell erreichen kann (Zielwert aus dem Konzept:
   80 % der Menschen-Obergrenze ≈ 66 %); der Punktwert liegt knapp darunter. Diese Zahlen gelten für **Vergleiche zwischen verschiedenen Apps**,
   nicht für Varianten derselben App (dort UIClip 50 %, Stabilität noch nicht gemessen).
9. **KI-Juror mit Rubrik (Phase 3, 13.12.2026):** `daten/rubrik.json` (8 Kriterien aus den Begründungen des Nutzers), `src/juror-regeln.mjs`,
   `src/gold-juror.mjs`. Claude (Sonnet, über `claude -p`, ohne API-Schlüssel) vergleicht je Paar zwei verkleinerte Fotos in beiden
   Reihenfolgen; nur ein in beiden gleicher Sieger zählt. Auf den 42 stabilen Marktpaaren: **89 % Treffer bei 38 entschiedenen Paaren
   (±10 Pp), 2 unsicher**, Positionsneigung gering (A in 54 % der Läufe). Gleiche Paare: UIClip 75 %, Punktwert 66 %. Nur 2 der 10
   begründeten Paare liegen im stabilen Goldset, ein echtes Hold-out ist es also praktisch. Das Kriterium mit der besten Übereinstimmung zum
   Gesamturteil ist „einheitlich“ (95 %), dann „aufgeräumt“ (88 %), „Hauptaktion“ (86 %); „inhalt“ stimmt nur zu 40 % (Gewicht senken).
   Der Juror liefert je Paar konkrete Hinweise mit Stelle, Problem und Vorschlag (Ziel 4 der Ursprungsziele).
   Grenzen: stabile Paare sind die klareren; Marken können am Logo erkannt werden; eine urteilende Person; **noch nicht gemessen** für
   Varianten derselben App (Leifplanner-Designs) und für Paare, bei denen das Urteil schwankte.
10. **Gegenproben ohne dein Urteil (13.12.2026):** (a) *Expertenurteile:* `app_breakdown_reviews.sql` (7 Apps, 7,6–9,5 Punkte) mit
   `src/gold-experten.mjs` eingelesen; Bilder sind App-Store-Werbebilder, nicht echte Bildschirme. Juror auf den 16 Paaren mit
   ≥ 0,4 Punkten Abstand: **11 von 15 entschiedenen = 73 %**, 1 unsicher. Daneben lagen Paare mit kleinem Abstand (z. B. Stoic/Touch Time,
   Grug/Stoic). Schwach: nur 7 gute Apps, keine schlechte, kleine Zahl, Stichprobe ±22 Pp. (b) *Frischer Prüfstand* `daten/gold-apps-2.json`
   (10 gut, 10 schwach, nicht für die Rubrik benutzt; canva, nhs, aliexpress mit Auffälligkeiten): Juror gegen den Ruf, 38 Paare:
   **74 % von 34 entschiedenen**, 4 unsicher. Der Ruf ist nur ein grober Maßstab (dein Urteil folgte ihm zu 64 %); die Zahl zeigt, dass
   der Juror auf neuen Apps nicht zusammenbricht, nicht seine Genauigkeit. Echte Genauigkeit braucht dein Urteil auf diesen Paaren
   (`werkzeuge/berichte/pruefstand-2/urteilen.html`, 10 Paare bereit).

Nächste Schritte: (a) zweiter Durchgang auch für die 60 Leifplanner-Design-Paare (Stabilität und Güte für Varianten derselben App; Begründungen zu 10 Paaren liegen vor: Hauptaktion, Handy-Lesbarkeit, aufgeräumt statt Werbung, Einheitlichkeit, Seriosität, Gewohntes, sichtbarer Inhalt); (b) KI-Juror mit dieser Rubrik gegen
dieselben 116 Paare messen; (c) mehr Merkmale je Bild speichern (Elementezahl, Weißraum, Unordnung, Hervorhebungen) für die Lernschicht.

## Baustein H: LeifUI als Helfer in Claude, mit eigener Oberfläche (Zielbild des Nutzers, 13.12.2026)

**Ziel:** In Claude (und Codex/Gemini) hat man einen Helfer, mit dem man eine App programmiert, **simuliert** (Emulator, Handy-Spiegelung,
Browser), **an einer Stelle Feedback gibt**, überarbeiten lässt, **10 oder 20 Varianten** erzeugen lässt, die LeifUI **bewertet und
einordnet**; danach wählt der Mensch selbst. Dazu Screenshots und Testcode, am Ende **Bewertung der eigenen App mit konkreten Schwachstellen
und Verbesserungsvorschlägen**. Die Oberfläche ist **Neobrutalismus** und wird zuletzt **mit LeifUI selbst gebaut** (Probe auf das Werkzeug).

| Teil | Inhalt | Voraussetzung |
|---|---|---|
| H1 Simulator | Emulator (`leifplanner_perf_api36` läuft), Handy per adb/Spiegelung, Browser; Hybrid-Apps per WebView-Anbindung | WebView-Anbindung (`--android`) |
| H2 Stelle wählen | Klick im Live-Bild → Element/Bereich (Koordinaten + Selektor) → Feedback-Text → Auftrag an Claude | Live-Bild, Elementzuordnung |
| H3 Varianten-Rennen | Claude erzeugt N Varianten (Git-Worktrees/Branches), je Variante Foto, Punktwert, UIClip, Juror; Rangliste mit Begründung; Mensch wählt, Auswahl wird als neues Urteil ins Goldset gespeichert (Training läuft nebenbei) | Juror, Fotos je Variante |
| H4 Vertiefen | Gewählte Variante(n) gezielt verfeinern, Screenshots und Testcode mitgeben | H3 |
| H5 Bericht | Bewertung der eigenen App: Gesamturteil, Schwachstellen mit Stelle, Problem, Vorschlag mit Zielwert | Juror, Erkunder |
| H6 Oberfläche | `leifui ui`: lokaler Server (127.0.0.1), Bereiche Gerät, App, Varianten, Bewertung, Training; dieselbe Kernbibliothek wie CLI und MCP | H1–H5 |
| H7 Eigene Oberfläche mit LeifUI bauen | Neobrutalismus-Profil als Designziel (Block F), Varianten-Rennen auf die eigene Oberfläche angewendet | H3, F |

**Lernen von Vorbildern (Vorschlag zur Quelle):** Erfahrene Designer (z. B. aus Teams großer Produkte) als Maßstab über **öffentlich
zugängliche** Quellen: veröffentlichte Design-Prinzipien und Design-Systeme (Spotify Encore, Material, Apple HIG, GOV.UK), Fallstudien,
Konferenzvorträge, Fachbücher. **Keine privaten Profile oder Facebook-Seiten einzelner Personen** (Datenschutz, Nutzungsbedingungen, wenig
Nutzen). Ergebnis ist je Quelle eine kleine Zusammenfassung von Regeln, die als Kriterien in die Rubrik einfließen und gegen dein Goldset
geprüft werden (Regel gilt nur, wenn sie die Trefferquote nicht senkt).

**Lokale KI zum dauerhaften Trainieren (Vorschlag):** Erst messen, dann entscheiden. (1) Heute: UIClip lokal (CPU) plus Juror über Claude.
(2) Weiter: Merkmale und Urteile sammeln, kleine Lernschicht (Bradley-Terry/Logistik) lokal trainieren, kostet fast nichts und läuft am PC.
(3) Erst bei klarem Bedarf Feintuning (LoRA) eines kleinen Bildmodells am PC (GPU nötig, sonst Cloud-Miete). Auf dem Handy trainieren lohnt nicht;
es kann höchstens die Urteile sammeln (Paarvergleich als Seite) und Fotos liefern. Nach Konzept-Abbruchregel (< 5 Pp Gewinn: nächste Stufe nicht bauen).

**Reihenfolge:** WebView-Anbindung → Erkunder → H2/H3 als MCP-Werkzeuge (Claude nutzt sie) → H6 Oberfläche → H7.

## Baustein I: Installation, Selbstreparatur und Verbesserung durch Nutzer (Wunsch des Nutzers, 13.12.2026)

**Machbar, mit klaren Grenzen.**

- **I1 Einfache Installation:** Ein Befehl (`npx leifui init` oder `git clone` + `npm i`), danach `leifui doctor`: prüft Node, Browser, Python/UIClip,
  Android-SDK/Emulator, `claude`-Anmeldung und gibt je Fehler eine genaue Meldung. Alles Optionale (UIClip, Emulator) ist abschaltbar; ohne sie
  läuft der Kern. Lauf auf Windows, macOS, Linux in GitHub Actions als Dauerprobe.
- **I2 Selbstreparatur:** `leifui doctor --report` schreibt einen maschinenlesbaren Fehlerbericht (Schritt, Meldung, Umgebung ohne persönliche Daten).
  `GEMINI.md`/`CLAUDE.md`-Hinweise sagen der KI des Nutzers: Bericht lesen, lokal beheben, `doctor` wiederholen. Das ist zuverlässig bei bekannten
  Fehlerklassen (Pfade, fehlende Pakete, Browser), nicht bei jedem Fehler.
- **I3 Verbesserung zurück zu GitHub:** **Nie automatisch und nie direkt in `main` des Autors.** Ablauf: Nutzer stimmt zu → KI legt in *seinem
  Fork* einen Zweig an → Tests laufen → **Pull Request** an das Hauptprojekt → CI prüft (Tests, Datenschutz-Prüfung auf Schlüssel/Pfade/Bilder) →
  der Autor (oder Maintainer) prüft und mergt. Grund: Jeder, der PRs automatisch übernimmt, lässt fremden Code in die Software aller Nutzer;
  das wäre ein Einfallstor (Lieferkettenangriff). Schlüssel und Zugangsdaten des Nutzers werden nie hochgeladen; Fotos und Urteile nur auf ausdrücklichen Wunsch.
- **I4 Beste Version:** Releases mit Versionsnummer aus `main`; `leifui update` holt sie. Messwerte (Güte auf Goldset) stehen im Changelog, eine
  Änderung am Bewerter wird nur gemergt, wenn sie die Trefferquote auf dem festen Goldset nicht senkt (Regressionsprüfung in CI).

## Baustein K: Training ohne eigenen PC (Entscheidung des Nutzers: keine lokale KI am PC)

- Heute ist das Training klein: Merkmale + Paarurteile + Rubrik. Das läuft in **GitHub Actions** (kostenlos, CPU, geplant z. B. wöchentlich) oder
  in einer Cloud-Notebook-Sitzung (Colab/Kaggle, GPU kostenlos begrenzt; mit Google-AI-Abo auch direkt aus Claude Code, Antigravity oder Gemini CLI per offiziellem **Google Colab MCP-Server** `googlecolab/colab-mcp`). Der PC muss nicht laufen.
- **Maintainer-GPU-Notebooks (`daten/designer-vorbilder.json`, kein Endkunden-Feature):**
  - `training/leifui_colab_gpu_training.ipynb` (5-Min.-Basis-Lauf auf T4 GPU): gemessen **25/36 = 69,4 %** website-disjunktes LOWO über 9 Top-Designer-Seiten (`ViT-B-32`, exportiert in `daten/gpu-gewichte.json`).
  - `training/leifui_colab_lora_deep.ipynb` (Colab Pro L4/A100, 1–4 Stunden): trainiert einen **SigLIP Vision-LoRA-Adapter** + Bradley-Terry-Kopf auf tausenden offenen UI-Screens + Multi-Viewport-Designer-Referenzen mit striktem App-/Domain-Split und Google-Drive-Checkpoints (`/content/drive/MyDrive/leifui_training/`).
- Der Juror braucht kein eigenes Training: er ist Claude plus Rubrik; verbessert wird die Rubrik anhand des Goldsets (Skript, in Actions lauffähig).
- Ein Bildmodell zu feintunen (LoRA) lohnt erst bei klarem Bedarf; dann stundenweise gemietete Cloud-GPU, kein Dauerbetrieb.
- **Daten:** Goldset (Urteile, Rubrik, Zahlen) darf öffentlich ins Repo; **Fotos fremder Seiten und Apps nicht** (Urheberrecht), nur Adressen und Skripte zum
  Neuaufnehmen. Eigene App-Fotos nur mit Zustimmung. Dein Handy liefert Urteile und Fotos, trainiert aber nicht.

## Stand der Umsetzung (13.12.2026, Baustein H, I)

| Baustein | Stand |
|---|---|
| I1/I2 `leifui doctor` | gebaut, `--json`/`--report` für die KI; Windows, macOS und Linux grün in GitHub Actions |
| H1 Simulator | Emulator `leifplanner_perf_api36` startet aus der Oberfläche; WebView-Anbindung getestet (Leifplanner im Emulator, 10 Befunde); `--seriell` wählt Gerät |
| H2 Stelle wählen | `leifui stelle` und Klick im Live-Bild: Test im Emulator: Klick → `#login-btn` „Mit Google anmelden“ |
| Erkunder (G) | `leifui erkunden`: Bildschirm-Abdruck, Wegegraph, Inkonsistenzen, **ARIA-Snapshot (`aria-regeln.mjs`)**, **Zustandsprüfung** (rohe Fehler & hilflose Leerzustände) sowie **Visual Replay (`replay.html`)** mit 1-Klick-Fix-Prompts; ungefährliche Klicks. Mit `--auth` auch hinter Logins nutzbar |
| Semantischer Layout-Diff (`leifui diff`) | **Umgesetzt (13.12.2026):** `layout-diff-regeln.mjs` + `layout-diff.mjs` + MCP `leifui_diff` erkennen verschwundene, abgeschnittene, überlappende, geschrumpfte und verschobene Elemente ohne Pixelrauschen |
| H3 Varianten-Rennen | `leifui varianten` mit **Bradley-Terry-Stärke** (MM-Algorithmus für dünne 10–20-Varianten-Turniere) und `--zielprofil`; Probe mit 7 Expertenbildern: Platz 1 stoic (Expertenplatz 5 von 7), Rang stimmt mit App Breakdown nur grob; Bilder sind Werbebilder. Nicht als Güte gewertet |
| Regression (`leifui regression`) | gebaut & gemessen (13.12.2026): Baseline **34/39 = 87 %** (95 %-Wilson: 73–94 %, 3 unsicher) auf 42 stabilen Marktpaaren eines Bewerters aus 18 Webseiten (`goldset-markt.json`). **Wiederholungslauf** (`lauf-2026-12-13-15-50-20.json`): **31/37 = 84 %** (69–92 %, 5 unsicher, −3 Pp → `ok`), **Wiederholungskonsistenz des Jurors 32/34 = 94 %** (Wiederholungsstabilität desselben Modells, **keine** menschliche Zuverlässigkeit; 84–87 % ist Einzelbewerter-Übereinstimmung auf diesen 42 Paaren, kein Maß allgemeiner menschlicher Wahrnehmung) |
| Baustein F (Designziele) | umgesetzt (Stufe 1): 5 Profile in `daten/ziele/` (`ultra-minimal`, `dicht-profi`, `verspielt`, `barrierearm`, `neobrutalismus`), gewichtete Mischung (`ultra-minimal:70,verspielt:30`), `leifui ziele`, MCP `leifui_ziele`, `--zielprofil` in `varianten`/`bericht` und `minimalCheck` |
| Wahrnehmungskontrast (APCA) | umgesetzt (`apca-regeln.mjs`, APCA-W3 0.0.98G-4g): gerichteter $L^c$-Kontrast nach Polarität, Schriftgröße und Gewicht, direkt in `bewerten()` und Live-Browser-Messung (`seiteMessen()`) integriert (`apca-kontrast`) |
| Baustein B (Synthetische Fehler) | umgesetzt (`leifui synthese [--url \| --sitzung]`, `synthese-regeln.mjs`, MCP `leifui_synthese`): 8 definierte CSS- & Messungs-Eingriffe (Kontrast, Schrift, Zielgröße, Ausrichtung, Knopfstile, Hauptaktion, Schattenrichtung, zu eng); Offline-Sensibilitätstest: **8/8 = 100 % Recall**; Live-Browser-Modus injiziert CSS direkt in Playwright |
| Baustein C3 (Lernschicht) | umgesetzt (`leifui trainieren`, `lernschicht-regeln.mjs`, MCP `leifui_guete`): L2-regularisierte paarweise logistische Regression (Merkmals-Bradley-Terry) mit **website-disjunkter Leave-Websites-Out-Validierung (LOWO)**, Paar-LOO & Drift-Wächter. Messung auf `goldset-markt.json` (42 Paare, 5 Merkmale): **LOWO 29/42 = 69 %** (95 %-Wilson: 54–81 %), Paar-LOO **30/42 = 71 %** (56–83 %); Gewichte: `uiclip +0.497`, `ampelRot -0.223`, `probleme -0.099`, `ampelGruen +0.028`, `punkte -0.011` |
| Multi-Anbieter-Juror | umgesetzt (`juror.mjs`): `--anbieter claude|codex|gemini` (oder `LEIFUI_ANBIETER`), sodass der Juror auch bei Limit eines einzelnen Anbieters weiterläuft |
| H6 Oberfläche | **Erweitert:** `leifui ui` (nur 127.0.0.1 + Token); Bereiche Gerät, Erkunden (mit KI-Anbieter-Wahl), Varianten (mit Designziel-Profil aus `/api/ziele`), Berichte, System & Güte (`leifui doctor`, `leifui synthese`, `leifui trainieren`, Live-Güte-Nachweis über `/api/guete`), Stelle → Auftrag für Claude, `/api/urteil` |
| H7 Selbstprobe Oberfläche | **Umgesetzt & mit 20-Varianten-Evolution verfeinert (13.12.2026):** 20 ruhige Varianten real mit `pruefeSeite()` gemessen (`v20` creme-monochrom K=6,1 / WR=74 % und `v12` zen K=5,9 / WR=76 % vorne vs. warm-gelb WR=57–61 %). Gefundene Schwäche in LeifUI selbst behoben: schnelles Laden (≤ 2,5 s) mit moderater Orientierungsüberschreitung (≤ 1,5×) wertet `geduld` in `testpersonen-regeln.mjs` als `mittel` statt sofort `hoch`; Oberfläche auf 1-Akzent-Palette, APCA-starke Sekundärschrift (`#262420`) und Top-3-Varianten mit „Alle 10 zeigen“-Toggle umgebaut |
| H4 Vertiefen | **Umgesetzt:** `leifui vertiefen` (`vertiefen-regeln.mjs`, MCP `leifui_vertiefen`) erzeugt konkreten Verfeinerungsauftrag + fertigen Playwright-Sperrklinken-Test (`vertiefen.spec.mjs`) |
| Baustein E (Urteile) | **Umgesetzt:** `leifui urteil` (`urteil-regeln.mjs`, MCP `leifui_urteil`, `POST /api/urteil`) speichert menschliche Paarurteile lokal (`.leifui/gold/urteile.json`), berechnet Selbststabilität und liefert stabile Paare fürs Training |
| Phase 7 (Prüfstand) | **Umgesetzt & gemessen (13.12.2026):** `leifui pruefstand` auf `goldset-markt.json` (42 Paare aus 18 Webseiten, ein Bewerter): **KI-Juror (Sonnet + Rubrik v1) 87 %** (34/39, 95 %-CI 73–94 %), **Wiederholungslauf 84 %** (31/37; Juror-Wiederholungskonsistenz 94 %), **UIClip allein 76 %** (32/42), **Lernschicht LOWO (website-disjunkt) 69 %** (29/42; Paar-LOO 71 %), **Regel-Punktwert 66 %** (23/35). *Vorläufige interne Messwerte; noch kein unabhängiger Testsatz mit anderen Apps/Bewertern* |
| Baustein I4 (Update) | **Umgesetzt:** `leifui update` (`update-regeln.mjs`) prüft gegen GitHub Releases API und zeigt den manuellen Update-Befehl ohne fremden Code auszuführen |
| Baustein I1 (`leifui init`) | **Umgesetzt (13.12.2026):** `init-regeln.mjs` + `init.mjs` legen `leifui.json` + optional `.mcp.json` an und geben fertige MCP-Befehle aus |
| Baustein I3 (`leifui datenschutz` & PR-Check) | **Umgesetzt (13.12.2026):** `datenschutz-regeln.mjs` + `datenschutz.mjs` + GitHub-Workflow `privacy-guard.yml` prüfen PRs und Pushes auf Secrets, private Pfade und versehentliche Screenshots |
| Anmeldung fremder Apps (`leifui anmelden` / `--auth`) | **Umgesetzt (13.12.2026):** `anmelden.mjs` speichert Playwright `storageState` lokal unter `.leifui/auth.json`; `--auth` wird in `erkunden`, `bericht`, `stelle` und `browser-sitzung` genutzt |
| Designer-Prinzipien (`daten/rubrik-prinzipien.json`) | **Umgesetzt (13.12.2026):** Rubrik v2 nach Apple HIG, Material 3, Spotify Encore und GOV.UK (`--rubrik prinzipien` in `varianten`, `bericht`, `regression`) |
| Windows nativ (`leifui windows`) | **Umgesetzt (Stufe 1, 13.12.2026):** `windows-regeln.mjs` + `windows-pruefung.mjs` lesen per Windows UI Automation (PowerShell/.NET ohne Zusatzpakete) offene Fenster (`--liste`), Bedienbaum (`--titel`/`--prozess`/`--dump`) und Screenshot ein; prüfen Narrator-Namen, Zielgröße und Kontrast mit `bewerten()` |
| Auftrags-Postfach (`leifui_auftraege`) | **Umgesetzt (13.12.2026):** `auftraege-regeln.mjs` + `auftraege.mjs` + `GET /api/auftraege` + MCP `leifui_auftraege` schließen die Schleife zwischen `leifui ui` und der Host-KI (Auflisten, Lesen, Abhaken) |
| MCP | `leifui_doctor`, `leifui_erkunden`, `leifui_bericht`, `leifui_stelle`, `leifui_varianten`, `leifui_ziele`, `leifui_synthese`, `leifui_guete`, `leifui_vertiefen`, `leifui_urteil`, `leifui_windows`, `leifui_auftraege`, `leifui_aria`, `leifui_diff`, `leifui_profil`, `leifui_profil_setzen`, `leifui_pruefen`, `leifui_befund`, `leifui_empfehlung` |
| H5 Gesamtbericht | `leifui bericht`: Juror gegen 3 gute + 3 schwache Referenzen, Marktposition, **getrenntes Ebenen-Profil** (`●` messbare Struktur/Regeln, `◐` Verhalten, `○` KI-Paarvergleich) ohne Gesamtnote, Schwachstellen aus Juror/Erkunder/Testpersonen |
| Sitzung | `leifui.json → sitzung` (Server, Attrappen, Netzsperre, Wartebedingung) lässt Erkunder, Bericht und Stelle die **lokale Leifplanner-App ohne Anmeldung** erreichen. Erkunder: 9 Bildschirme, 30 Schritte, echte Befunde (Hauptaktion oben/unten, kleine Ziele, uneinheitliche Eingabefelder). Bericht (Rauchtest): getrennte Ebenen ohne Gesamtnote, verliert gegen 4 von 6 Referenzen; Aussagekraft offen, da die Referenzbilder Webseiten sind und der Juror nur 6 Paare sah |
| Designer- & Experten-Goldset (`leifui goldset`) | **Umgesetzt (Entscheidung des Nutzers, 13.12.2026):** `goldset-experten.json` misst Design gegen anerkannte Vorbilder & App-Breakdown-Experten (40 kuratierte Vorbild-Paare + 40 Holdout-Paare + 16 App-Breakdown-Paare). Messung darauf zeigt den Leakage-Unterschied deutlich: **Lernschicht LOWO (website-disjunkt) 26/40 = 65 %** (95 %-CI 50–78 %) vs. Paar-LOO **33/40 = 83 %** (68–91 %), Regel-Punktwert 66 % (23/35), UIClip allein 55 % (22/40) |
| Konzept-Kreislauf | **Umgesetzt (14.12.2026):** `leifui konzept` / MCP `leifui_konzept` (`konzept-regeln.mjs`, `konzept.mjs`): Programmkonzept in Runden auf vier Ebenen (Design, Benutzer, Charakter, Konsequenz); Note je Ebene = 0,6·KI-Urteil (Rubrik, Zitat, Vorschlag) + 0,4·Struktur-Regeln; Runde nur angenommen, wenn Gesamtnote steigt und keine Ebene um mehr als 0,4 fällt; „OFFEN“-Markierung für Entscheidungen des Autors; Host-KI-Modus (Auftrag je Runde) und `--autonom`. Probe an einem absichtlich dünnen Konzept: 1,7 → 3,7 → 4,0 in 2 Runden. **Echter Lauf an `leifui/KONZEPT.md` (14.12.2026, `--runden 2`, Datei unverändert):** 3,4 → 3,9 (Charakter war am schwächsten mit 2,7). Der erste Lauf zeigte einen Fehler, der behoben ist: Eine Runde ohne KI-Urteil (Struktur-Note allein ist höher) erschien als „+1,3“ und wurde angenommen. Jetzt gilt: fehlt das KI-Urteil in der neuen Runde, ist der Vergleich unzulässig und die Runde wird verworfen; ein unvollständiges KI-Urteil (nicht alle vier Ebenen) wird einmal wiederholt. Die Noten schwanken zwischen Läufen (KI-Urteil ±1 je Ebene), kleine Gewinne unter etwa 0,5 sind kein Beleg. **Ausbau (14.12.2026):** Inhaltsschutz (Runde verworfen bei > 30 % verlorenen Überschriften/Zahlen), mehrere gemittelte KI-Urteile (`--urteile`), Ebenen-Fokus, Sollwerte (`soll.json`). Lauf mit 2 Urteilen: 3,4 → 3,8 → 3,9 (Streuung zwischen den Urteilen meist 0, einmal 0,5). **Sollwert-Prüfung** (`leifui soll`, MCP `leifui_soll`): misst die gebaute Oberfläche gegen die Konzept-Sollwerte; Probeseite mit vier eingebauten Fehlern: alle vier erkannt (30 px Ziel, 12 px Schrift, 2,3:1 Kontrast; Ladezeit eingehalten). **Nicht gemessen:** ob Noten mit echter Qualität zusammenhängen (dieselbe KI schreibt und bewertet; Struktur-Note lässt sich durch Schlagwörter hochtreiben, KI-Note blieb bei 3–4) |
| Offen | npm-Account/Trusted-Publisher für `npm publish` (`publish.yml` bereit), unabhängiger Multi-Rater-Holdout, Android-Erkunder am echten Gerät *(H7 10-Varianten-Rennen bewusst zurückgestellt, da `leifui ui` im Selbsttest 0 objektive Befunde hat)* |

## Grenzen und Schutz

- Geschmack bleibt Geschmack: Das Werkzeug lernt **Leifplanners** Geschmack (und den der Urteilenden),
  keinen allgemeinen. Ein zweiter Urteilender oder echte Tests (Regel 5) halten es ehrlich.
- Kleine Mengen: 100 Paare tragen eine Merkmalsschicht, kein tiefes Netz.
- Fremde Seiten (Vorbilder) nur als Ausgangsbilder für Eingriffe lokal; Bilder bleiben im
  Berichtsordner, nichts wird veröffentlicht oder trainiert, das Dritte betrifft.
- Der KI-Juror schickt Bilder an Anthropic; nur mit `--bilder` wie bisher.
- Das Modell prüft nichts, was echte Menschen widerlegen können: Bei Widerspruch gewinnt der echte Test.
- Gütewerte nur aus gemessenen Läufen angeben, nie aus Annahmen.

## Entscheidungen (geklärt & offen)

- **Geklärt (13.12.2026):** Phasen-Reihenfolge (Phase 1–7 umgesetzt), Einzelbewerter-Maßstab ergänzt durch Designer-/Experten-Goldset (`goldset-experten.json`), website-disjunkte LOWO-Validierung (`leaveWebsitesOut`), Verzicht auf eine künstliche Gesamtnote im Gesamtbericht (`ebenenProfil`), lokale Paar-Speicherung ohne Personendaten (`.leifui/gold/urteile.json`).
- **Offen:**
  1. `NPM_TOKEN` / Trusted-Publisher auf GitHub hinterlegen, damit `.github/workflows/publish.yml` Releases nach npm (`npx leifui-tools`) ausrollt.
  2. Unabhängigen Testsatz mit ungesehenen Apps und mehreren menschlichen Bewertern aufbauen.
  3. Android-Erkunder auf echtem Endgerät gegen Appium/Maestro erproben.

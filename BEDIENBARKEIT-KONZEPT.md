# LeifUI – Konzept Bedienbarkeit: messen, Schwarm testen, verbessern

Fassung 4 vom 15.12.2026 (Phase 0–4 und 6 umgesetzt, v3.6.0: paralleler Tester-Schwarm und voller 10-Aufgaben-Katalog mit Testzentrale; Phase 5 Werkzeug fertig, Beobachtungen mit Menschen offen). Ersetzt die Schwerpunkte des früheren
TRAINING-KONZEPT.md (Geschmacksurteile trainieren, eingefroren, im Verlauf bis `d116b9e`). [KONZEPT.md](KONZEPT.md) bleibt für Regelschicht, Personas und Erkunder gültig.

## 1. Ziel

LeifUI beantwortet für eine App eine Frage: **Wie gut lässt sie sich bedienen?**
Das heißt für jede wichtige Aufgabe: Wie viele Schritte, wie weit bewegt sich der Daumen,
wie oft verirrt man sich, wird die Beschriftung verstanden, und macht es Spaß oder nervt es?

Der Nutzen ist ein Kreislauf: **messen → Schwachstelle finden → ändern → dieselbe Aufgabe neu messen.**
Ob ein Design „hübsch“ ist, gehört nicht zum Kern.

Erste Zielplattform: **Handy, einhändig** (390 × 844 px), erste Zielapp: Leifplanner.
Entscheidungen vom 13.12.2026: das öffentliche Repo `leifui` bleibt Hauptort, die Schwarm-Tester sind
Claude-Subagenten, die Personas sind die vorhandenen Standard-Personas (12–90 Jahre).

## 2. Was bisher schiefläuft

| Befund | Beleg | Folge |
|---|---|---|
| Fokus lag auf Designgeschmack | Bradley-Terry, Goldset, UIClip, LOWO, 10/20-Varianten, Neo-Brutalismus-Werkbank | Die Frage „Bedienbarkeit“ blieb unbeantwortet |
| Goldset ist zu schwach | 42 Paarurteile einer Person, 18 Websites; „84 %“ heißt Übereinstimmung mit dieser einen Person | Taugt nicht als Maß für Nutzerwahrnehmung |
| Aufgaben werden nicht echt gelöst | Die Simulation klickt den passendsten Knopf; Zeiten sind Formeln, keine Messung | Ein Weg, den ein Mensch nie fände, gilt als „gefunden“ |
| Der „Schwarm“ ist keiner | `mission.mjs` legt Tester-Einträge an und startet dieselben Heuristik-Läufe | Keine unabhängigen, denkenden Tester |
| Variantenwertung liest nur Text | `variantenBewerten` wertet Regex-Treffer in HTML-Zeichenketten | Sagt nichts über Bedienung |
| Pixel-Millimeter-Annahme | `MM_PRO_PX = 25.4/96` (CSS-Referenzpixel). Ein reales Handy zeigt 390 px auf rund 64–70 mm, also etwa 0,16–0,18 mm je px | Mindestgröße „9,2 mm“ entspricht im Modell 35 px, real aber rund 55 px. Zielgrößen und Daumenwege sind damit zu optimistisch |
| Echte Menschen fast nicht beobachtet | 1 Person, 18 Jahre, PC | Jede Zahl bleibt Annahme |
| Zwei Kopien | `leifplanner/leifui/` und `leifui`-Repo laufen auseinander; Leifplanners UI-Tests importieren die vendorte Kopie | Fehler und Fortschritt gehen verloren |
| Zu viel Nebenwerk | Colab-GPU-Training, SEO-Landingpage, npm-Workflow, Community-Dateien | Bindet Pflege, bringt der App nichts |

## 3. Messmodell: Aufgabe mit Idealweg

Eine **Aufgabe** ist ein Nutzerziel ohne Wegangabe („Termin morgen 15 Uhr eintragen“),
mit prüfbarem **Erfolgskriterium** (z. B. Eintrag existiert im Zustand der App) und einem **Idealweg**:
der kürzeste Weg, den ein Kenner geht. Der Idealweg wird einmal von Hand oder aus dem Erkunder-Graph bestimmt
und im Aufgabenkatalog der App festgehalten.

### Kennzahlen je Lauf

| Kennzahl | Definition | Stufe |
|---|---|---|
| Taps | Zahl der Berührungen bis zum Ziel | ● gemessen |
| Daumenweg (mm) | Summe der Abstände zwischen aufeinanderfolgenden Tap-Punkten, mit kalibrierter px→mm-Umrechnung | ● gemessen, ◐ in mm |
| Daumenkosten | Daumenweg je Tap gewichtet nach Erreichbarkeit (bequem, Streckung, Griff anpassen); Griffwechsel zählt als eigene Kennzahl „umgreifen“, das Gewicht ist eine Annahme | ◐ Modell (Le 2018, Bergstrom-Lehtovirta 2014) |
| Scrolldistanz | Summe der Scrollwege in Bildschirmhöhen | ● gemessen |
| Eingabeaufwand | Zeichen, Feldwechsel, Auswahllisten | ● gemessen |
| Verlauf | Rückschritte, Sackgassen, Wiederholungen, Fehltaps (Tap ohne Wirkung), Rückgängig | ● gemessen |
| KLM-Zeit | Tastenschlag K, Zeigen P (Fitts), Hand-Wechsel H, Denken M nach Card/Moran/Newell | ◐ Modell |
| Warten, Springen, Sackgassen | Wartezeit je Tap (offene Netzanfragen und DOM-Ruhe), Layout-Verschiebung ohne eigene Eingabe, neue Ansicht ohne sichtbaren Ausweg | ● gemessen (Sackgasse ○ Hinweis) |
| Wirkungsgrad | Idealweg ÷ tatsächlicher Weg, getrennt für Taps und Daumenweg (1,0 = ideal) | ● aus Messwerten |
| Erster-Versuch-Erfolg | Anteil der Tester, die die Aufgabe ohne Sackgasse lösen | ◐ Schwarm |
| Entdeckbarkeit | Anteil, der die Hauptaktion beim ersten Blick findet, ohne Hinweis | ◐ Schwarm |
| Verständlichkeit | Weicht das erwartete Ergebnis eines Knopfs („Was passiert, wenn ich das tippe?“) vom tatsächlichen ab? | ◐ Schwarm |
| Reibung und Freude | Vom Tester gemeldete Frust- und Freude-Momente, Rückmeldung nach Aktionen, Leerzustände, Gesten | ○ Hinweis |

**Ein Gesamtwert wird nicht berechnet.** Es gibt je Aufgabe eine Zeile mit diesen Kennzahlen
und eine Rangliste der Aufgaben nach Aufwand und Verwirrung.

### Daumenmodell, ehrlich kalibriert

- **px→mm:** Gerätprofil mit echter Bildschirmbreite in mm (Pixel 8 ≈ 64 mm, iPhone 15 ≈ 65 mm). Die CSS-px-Annahme entfällt.
- **Zonen:** bequem nach der gemessenen Kontur von Le u. a. 2018, erreichbar nach der Reichweiten-Parabel von Bergstrom-Lehtovirta & Oulasvirta 2014, dahinter Griff anpassen; rechts und links gespiegelt (Standard rechts). Gerechnet in Gehäusekoordinaten mit Rand aus dem Datenblatt.
- **Tap-Punkt:** Bei großen Zielen tippt der Rekorder den daumennächsten sicheren Punkt (halbe Mindestgröße Abstand zum Rand), nicht die Mitte.
- **Umgreifen:** Tap im schwer erreichbaren Bereich, auf den ein Tap im bequemen Bereich folgt, zählt als ein Griffwechsel.
- **Fehltap-Wahrscheinlichkeit:** nach FFitts aus Zielbreite und Fingerungenauigkeit. Der Tester darf daneben tippen, wie ein Mensch.

## 4. Der Schwarm

### Prinzip

Jeder Tester ist ein eigener Claude-Subagent mit einer Persona, einer Aufgabe und einem Gerät.
Er bekommt **nur, was ein Mensch sieht**: Bildschirmfoto und die Liste der sichtbaren Bedienelemente mit Position.
Keinen Code, kein DOM, keinen Idealweg. Er handelt über Koordinaten (tippen, wischen, eingeben, zurück),
denkt laut und meldet am Ende „geschafft“ oder „gebe auf“.

Weil Tester Koordinaten tippen, ist der Daumenweg echt messbar, und Fehltaps sind möglich.

### Besetzung

| Achse | Werte |
|---|---|
| Persona | 12, 18, 30, 45, 60, 75, 90 Jahre (vorhandene Standard-Personas), je mit Lesetempo, Geduld, Motorik |
| Aufgabe | aus dem Katalog der App (siehe Abschnitt 6) |
| Vorwissen | neu (kennt die App nicht), geübt (kennt Muster, nicht diese App) |
| Wiederholung | je Kombination 2–3 Läufe, um Streuung zu sehen |

Stufen: **Smoke** (6 Tester, 2 Aufgaben), **Standard** (24), **Tief** (60 und mehr).
Ein Lauf wird nur mit der Stufe gestartet, die der Mensch wählt; das Budget steht vorher im Bericht.

### Ablauf

1. Haupt-Claude liest Katalog und Profil, plant die Matrix und startet die Subagenten parallel.
2. Ein **Sitzungsdienst** (kleiner lokaler Prozess, Playwright) hält je Tester einen frischen Browser im Handy-Profil
   mit Testdaten. Er bietet Befehle `sehen`, `tippen x y`, `wischen`, `eingeben`, `zurueck`, `fertig`, `aufgeben`.
   Jede Aktion landet mit Zeit, Koordinate und Elementname in einem Protokoll.
3. Der Tester schreibt pro Schritt in Ich-Form: Was sehe ich, was erwarte ich, was tippe ich, warum.
4. Am Ende liefert er ein festes JSON-Format: Ergebnis, Reibungsstellen, unklare Wörter, Verbesserungsideen mit Stelle.
5. Der **Auswerter** (reine Logik, Node) rechnet die Kennzahlen aus dem Protokoll und fasst gleiche Befunde über Tester zusammen
   (gleiche Stelle, gleiche Art). Priorität = Häufigkeit × Schwere × Wichtigkeit der Aufgabe.
6. Der Bericht zeigt je Aufgabe Kennzahlen, ein Bild mit Daumenweg und Tap-Punkten, die Top-Befunde mit „n von N Testern“
   und je Befund eine konkrete Änderung mit Soll-Wert.

### Gegen die typischen Schwächen von KI-Testern

| Risiko | Gegenmaßnahme |
|---|---|
| KI kennt gängige Apps und ist „zu schlau“ | Persona-Vorgaben (Lesetempo, Geduld, Wortschatz), nur Sicht, keine Kenntnis der Quelle, Schrittlimit nach Geduld |
| Erfundene Gründe | Jede Begründung muss auf ein sichtbares Element oder Wort verweisen; sonst als „nicht belegt“ getrennt |
| Zufall im Lauf | Wiederholungen und Anzeige der Streuung; Befund zählt erst ab mindestens 2 unabhängigen Testern |
| Gefälligkeit („sieht gut aus“) | Der Tester soll beschreiben, nicht werten; Wertung nur als Reibung mit Stelle |
| Misst nur, was sich messen lässt | Ebenen ●/◐/○ bleiben getrennt; Schwarm gilt als Vorfilter, echte Menschen als Prüfung |

## 5. Verbesserungsschleife

1. Schwarm-Lauf erzeugt Rangliste der Befunde.
2. Der Mensch (oder Claude auf Auftrag) ändert an der Stelle: Weg kürzen, Aktion in die Daumenzone, Beschriftung klären, Rückmeldung ergänzen.
3. Dieselbe Matrix läuft erneut. Der Bericht zeigt **vorher/nachher**: Taps, Daumenweg, Erfolg, Befunde.
4. **Sperre:** Kennzahlen der Kernaufgaben dürfen sich nicht verschlechtern; verschärfen ist erlaubt (wie die vorhandene Baseline).
5. Prüfung der Messung selbst: Eine **absichtlich schlechtere** Fassung (Knopf nach oben, Beschriftung unklar) muss die Kennzahlen sichtbar verschlechtern. Sonst misst das Werkzeug nichts.

## 6. Aufgabenkatalog Leifplanner (Entwurf, nach Prüfung in der App zu bestätigen)

Bereiche laut `dokumentation/NAVIGATION.md`: Startseite, Kalender, Aufgaben, Ziele, Gewohnheiten, Notizen, Tagebuch, Rückblick, Post, Plugins, Einstellungen.

| Nr | Aufgabe (Nutzerziel) | Grund |
|---|---|---|
| 1 | Eine Aufgabe für heute anlegen | Kernfunktion |
| 2 | Eine Aufgabe abhaken | häufigste Handlung |
| 3 | Einen Termin morgen 15 Uhr eintragen | Kalender |
| 4 | Einen Termin auf einen anderen Tag verschieben | Umplanen |
| 5 | Eine Gewohnheit für heute abhaken | Alltag |
| 6 | Eine Notiz schnell festhalten | Erfassung |
| 7 | Sehen, was heute ansteht | Orientierung |
| 8 | Die Stoppuhr für eine Aufgabe starten und beenden | Zeiterfassung |
| 9 | Zu den Einstellungen und Benachrichtigungen ausschalten | Verwaltung |
| 10 | Hilfe oder Support finden | bekannte Lücke (Test 12.12.: kein Weg) |

Zu jeder Aufgabe gehören: Ausgangszustand (Testdaten), Erfolgskriterium, Idealweg, Wichtigkeit (häufig/selten, kritisch/unkritisch).

## 7. Was bleibt, was eingefroren wird

| Bleibt (Kern oder Stützen) | Eingefroren oder entfernt |
|---|---|
| Regelschicht: WCAG 2.2, Zielgröße, APCA, Namen, Überlauf (● sicher) | GPU-/Colab-Training, SigLIP/LoRA, `gpu-gewichte.json` |
| Personas als Parameter (Motorik, Geduld, Lesetempo) | Goldset-Lernen, Bradley-Terry, UIClip als Wertung |
| Erkunder und Bildschirmgraph (Basis für Idealwege) | 10/20-Varianten-Auswahl und `variantenBewerten` |
| Browser-Sitzung, Playwright-Anbindung, Android-Weg | Neo-Brutalismus-Werkbank, Studio-UI, SEO-Seiten, Sitemap |
| Ebenen ●/◐/○, keine Gesamtnote | `leifui_guete`/Urteils-Werkzeuge |
| Datenschutzprüfung für öffentliche Veröffentlichung | npm-Veröffentlichung, bis der Kern steht |

Eingefroren heißt: Code bleibt im Verlauf, wird aus Standardbefehlen, Doku und Paketlisten genommen.

## 8. Repo-Aufteilung

- **`leifui` (öffentlich)** ist die Quelle des Werkzeugs: Sitzungsdienst, Metriken, Auswerter, Schwarm-Protokoll, Bericht, MCP.
- **Leifplanner** hält nur Eigenes: Aufgabenkatalog, Testdaten, Idealwege, Baseline, `leifui.json`, UI-Tests.
- **Die vendorte Kopie `leifplanner/leifui/` wird ersetzt** durch einen Abruf aus dem öffentlichen Repo (Ziel: festes Release oder Commit, kein Handkopieren). Bis dahin gilt: **eine** Quelle, die andere wird nur überschrieben, nie von Hand geändert.
- **Datenschutz:** Keine Leifplanner-Bildschirmfotos, Nutzerdaten oder Kataloge mit Privatem im öffentlichen Repo. Beispielkatalog nur mit Demo-Daten. Der vorhandene `leifui datenschutz`-Wächter bleibt Pflicht vor jedem Push.

## 9. Phasen

| Phase | Ergebnis | Nachweis |
|---|---|---|
| 0 Aufräumen ✅ | Eine Quelle entschieden und eingerichtet; eingefrorene Teile aus Befehlen und Doku genommen | Tests grün in beiden Repos |
| 1 Messkern ✅ | Gerätprofile mit echten mm, Tap-Protokoll, Kennzahlen (Taps, Daumenweg, Umgreifen, KLM), Aufgabenformat mit Idealweg | Node-Tests der Regeln, Sensitivitätsprüfung mit schlechterer Fassung |
| 1b Evidenz ✅ | Acht Studien im Volltext gelesen, Evidenzstufen A–D ([EVIDENZ.md](EVIDENZ.md)); Messkern umgestellt: Zonen nach Le 2018 und Bergstrom-Lehtovirta 2014, Fehlerquote nach Parhi 2006, Zeigen nach Bi 2013, Taste nach Palin 2019, Tap-Punkt am bequemsten Teil großer Ziele | Node-Tests, Gegenprobe im Browser, Quellenprüfung für jeden Modellwert |
| 1c Vergleich ✅ | `leifui vergleich`: dieselben Kernaufgaben (anlegen, abhaken) in frei zugänglichen Web-Apps ohne Anmeldung (Super Productivity, TodoMVC) mit dem Rekorder gemessen und neben die eigene App gestellt; je Kennzahl der beste Wert und, wo die eigene App über einer Toleranz dahinter liegt, das Vorbild | Lauf gegen die echten Apps, Erfolgskriterium je Aufgabe, Node-Tests der Regeln |
| 1d Vergleich abgesichert ✅ | Eigene App im selben Lauf (App-Modul), Wiederholungen in frischen Kontexten, rotierte Reihenfolge, Geräte- und Händematrix, Netzregel für HTTP und WebSocket; Median und Spannweite, exakter Mann-Whitney-U-Test, Cliffs δ; Rückstand nur, wenn belastbar | Regeltests gegen Referenzwerte aus R und SciPy, Lauf mit 5 Wiederholungen und Matrix über 2 Geräte × 2 Hände |
| 2 Sitzungsdienst ✅ | `leifui entdecken`: KI-Testperson (Persona, Claude Code ohne Werkzeuge) bekommt nur das Ziel, sieht Bild mit nummerierten Elementen (Set-of-Mark) und Elementliste, wählt je Schritt eine Handlung; Ausführung über den Rekorder, Taps streuen mit der Fingerungenauigkeit (echte Fehltaps); Erfolg aus dem App-Zustand, Wirkungsgrad gegen den Idealweg; läuft auch in fremden Apps | Browser-Gegenprobe mit festem Entscheider (Fehltap, Erfolg, Aufgeben, ungültige Antworten); echter Lauf an Leifplanner, Super Productivity, TodoMVC |
| 3 Schwarm klein ✅ | `leifui schwarm` / `leifui_schwarm`: Matrix (`smoke` 6, `standard` 24, `tief` 60+), parallele Worker mit eigenem Browser-Kontext, Budget-Vorschau (`--trocken` / `--bestaetigen`), `schwarm-regeln.mjs` („n von N“, Priorität, Erster-Versuch-Erfolg, Entdeckbarkeit, Nicht-Belegt-Trennung), aggregierte Daumenkarten und Kostenmessung | Regeltests; Browser-Gegenprobe mit 6 parallelen Testern über 3 Worker und 2 Aufgaben |
| 4 Schleife (Werkzeug ✅) | `leifui verbesserung`: vorher messen, ändern (Mensch oder KI), nachher messen; je Kennzahl besser/gleich/schlechter/unklar mit derselben Statistik wie im Vergleich; belastbare Verschlechterung → Exit 1 | Regeltests; Gegenprobe an Leifplanner: ohne Änderung Freigabe, mit absichtlich verschlechtertem Entwurf (Leiste oben) gesperrt |
| 5 Kalibrierung (Werkzeug ✅, Beobachtung offen) | `leifui abgleich`: Beobachtungen nach `TESTPROTOKOLL.md` gegen Messkern und KI-Testpersonen; Zeitfaktor mit Bootstrap-Intervall, Spearmans ρ der Rangfolge, Erfolg echt gegen KI | Regeltests mit Referenzwerten; echte Beobachtung von 5 Menschen je Zelle steht aus |
| 6 Katalog und Sperre ✅ | Alle 10 Aufgaben (15 Wege) in `tests/ui/bedienbarkeit.spec.mjs` + Baseline-Sperre + `werkzeuge/leifui-vergleich-app.mjs` + Kern-/Pflichtprüfung `ui:bedienbarkeit` in der Testzentrale | Playwright-Lauf am Handy gegen Baseline grün, Testzentrale- & Sync-Tests grün |

## Stand nach Phase 0 und 1

- Eingefroren und entfernt: siehe Abschnitt 7; wiederherstellbar mit `git checkout d116b9e -- <pfad>`.
- `src/bedienung-regeln.mjs`: Gerätemaße mit Gehäuse (`GERAETE_MM`), Daumenzonen nach Studien, `fehlerquote`, `tapPunkt`, `kennzahlen`, `wirkungsgrad`,
  `sperrePruefen`, `baselineAus`, `aufgabeNormalisieren`, `befundeAus` (umgreifen, ziel-klein, fehltap, scrollen,
  rueckschritt, umweg), `berichtMd`, `daumenkarteSvg`. Alle Modellwerte in `ANNAHMEN` mit Quelle.
- `src/bedienung-browser.mjs`: Rekorder (`tippe`, `eingeben`, `taste`, `wische`, `zurueck`, `kennzahlen`).
  Tippt in ein Feld nur, wenn es noch keinen Fokus hat; Blätter und Schritte zählen als neue Ansicht.
- Gegenprobe im Browser (`test/bedienung-browser.test.mjs`): dieselbe Aufgabe in schlechterer Fassung
  (Plus oben links, 28 px) ergibt mehr Daumenweg, mehr Umgreifen, mehr Zeit.
- Korrektur der Umrechnung: `MM_PRO_PX` von 25,4/96 auf 64,6/390 mm je px; Mindestgröße für Daumenziele 7 mm
  (unter 65 Jahren), 9,2 mm ab 65.
- Leifplanner: `tests/ui/bedienbarkeit.spec.mjs` misst drei Kernaufgaben (Idealweg und sichtbarer Weg) mit Baseline
  und Sperre; `leifui/` wird nur noch per `werkzeuge/leifui-sync.mjs` übernommen.

## 10. Grenzen, offen

- Schwarm-Tester sind KI. Sie finden Hürden zuverlässiger als sie Wirkung auf echte Menschen vorhersagen; Phase 5 misst den Abstand.
- „Spaß“ wird nur über Reibung, Freude-Momente und prüfbare Rückmeldung abgebildet, nicht als Zahl.
- Tippen von Koordinaten verlangt gute Bilder und Elementlisten; sehr dichte Ansichten können den Tester überfordern, dann erscheint das als Befund „zu dicht“.
- Kosten pro Lauf (Kontingent) sind noch unbekannt; Phase 3 misst sie, bevor Standard- und Tiefstufe freigegeben werden.
- Echte Gerätemaße je Profil sind Annahmen aus Datenblättern, bis sie am eigenen Gerät nachgemessen werden.

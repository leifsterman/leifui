# LeifUI Live-Tester – echten Menschen zusehen

Regel 5 der sechs Design-Regeln: Wer eine App gebaut hat, kennt sie zu gut („Fluch des
Wissens“) und übersieht die eigenen Hürden. Fünf Menschen, die die App nicht kennen,
finden die meisten Bedienprobleme (Nielsen 2000). Gleichzeitig stellen ihre Ergebnisse
die Annahmen der Simulation nach (Kalibrierung).

## Grundregel: zusehen, nicht fragen

- **Nicht helfen, nicht erklären, nicht nachfragen**, während die Person arbeitet.
  Gefragt sagen Menschen meist, es sei gut, um niemanden zu kränken.
- **Beobachten, wo sie zögern:** Blick sucht, Finger schwebt, falscher Bereich, zurück.
  Jedes Zögern ist ein Befund.
- Wer die App gebaut hat, ist selbst keine Testperson für sie (sondern für fremde Seiten).

## Vorbereitung

1. Simulation laufen lassen, damit es einen Vergleichslauf gibt:
   `leifui pruefen --persona alle --alter 45,70`
2. Gruppen wählen, z. B. 16–24, 25–34, 45–54, 65+ (passend zu PIAAC und Personas).
3. Einwilligung einholen (mündlich reicht für anonyme Notizen). Keine Namen, keine
   Bildschirmaufnahmen mit Gesicht oder Stimme speichern.

## Ablauf je Person (etwa 15 Minuten)

1. **Erster Eindruck (wie Reinecke u. a. 2013):** Seite eine halbe Sekunde zeigen, dann
   ausblenden. „Wie farbig wirkte das (1 = gar nicht, 9 = sehr)?“ und „Wie voll wirkte das
   (1–9)?“ → `farbigkeit`, `komplexitaet`.
2. **Kernaufgabe zuerst, dann weitere Aufgaben** wie in der Simulation (z. B. „Termin
   eintragen“, „Suche finden“). Nur die Aufgabe nennen, dann still zusehen.
   Zeit bis zum Ziel → `sekunden`, geschafft → `erfolg`.
3. **Zögern notieren**, ohne Kommentar: wo, wie lange, was die Person stattdessen
   angetippt hat → `zoegern` (z. B. „sucht Kontakt oben, findet ihn unten nach 40 s“).
4. **Erst danach** kurz fragen, welche Wörter oder Symbole unklar waren → `unverstanden`.

## Auswerten

Ergebnisse als JSON nach `daten/kalibrierung/` (eine Datei je Person,
Vorlage `vorlage.json`), dann:

```powershell
leifui kalibrieren
```

Der Bericht `<berichte>/testpersonen/kalibrierung.md` nennt, wo Modell und
Wirklichkeit auseinanderliegen, listet die Zögerstellen und schlägt konkrete Werte vor.
Zahlen werden erst ab fünf Personen je Gruppe geändert (KONZEPT.md); übernommene Werte
bekommen in `personas.json` die Quelle `eigene-tests-<datum>` statt `annahme`.

## Bedienbarkeit abgleichen (einmalig, etwa 10 Minuten je Person)

Ziel: einmal prüfen, ob die automatischen Zahlen (`leifui vergleich`, `leifui entdecken`) zu echtem
Verhalten passen. Danach braucht nicht jeder Lauf Menschen.

1. Vorher automatisch messen: `leifui vergleich --app <modul>` und `leifui entdecken --app <modul>`.
2. Am Handy der Person (Android: Entwickleroptionen → „Fingertipps anzeigen“; dazu die
   Bildschirmaufnahme des Handys, ohne Ton) dieselben Aufgaben stellen, nur das Ziel nennen,
   z. B. „Lege die Aufgabe ‚Milch kaufen‘ für heute an.“ Danach still zusehen.
3. Aus der Aufnahme zählen: Sekunden vom ersten Blick bis zum Ziel, Taps, Taps daneben (`fehltaps`),
   ob die Person umgreifen musste, wo sie zögerte. Erfolg nur, wenn das Ziel wirklich erreicht ist.
4. Je Person eine Datei nach Vorlage `daten/beobachtung-vorlage.json` im eigenen Projekt
   (`.leifui/beobachtungen/`), ohne Namen. Aufnahmen danach löschen.
5. `leifui abgleich` → `<berichte>/abgleich/abgleich.md`: Zeitfaktor echte Zeit ÷ KLM mit
   95-%-Intervall, Rangfolge der Aufgaben (Spearman), Erfolg echt gegen KI-Testpersonen,
   Taps, Umgreifen und Fehltaps gegen das Modell.

Mindestens fünf Personen je App und Aufgabe, bevor ein Wert im Messkern angepasst wird; darunter
zeigt der Bericht nur die Richtung. Am besten dieselben Aufgaben auch in den Vergleichs-Apps
beobachten: Dann zeigt der Abgleich, ob die Rangfolge zwischen den Apps stimmt.

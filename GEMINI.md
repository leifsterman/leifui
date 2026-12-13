# LeifUI Tools in der Gemini CLI

Der MCP-Server `leifui` prüft Oberflächen wie echte Testpersonen und schlägt konkrete Änderungen vor.

Ablauf:
1. `leifui_profil` lesen.
2. Fehlen Designziel oder Zielgruppe, den Menschen kurz fragen und mit `leifui_profil_setzen` speichern (nur seine Antworten).
3. `leifui_pruefen` starten (Adresse oder lokales Projekt aus `leifui.json`).
4. Befunde nach Designziel gewichten; Details mit `leifui_befund`.
5. Empfehlungen nur nennen, nie installieren; Entscheidung mit `leifui_empfehlung` festhalten.

Befunde mit „auch bei X von Y guten Apps“ sind eher Geschmack. Barrierefreiheit, Kontrast,
Zielgröße, Namen, Überlauf und Ladezeit sind messbar und werden nie abgeschwächt.

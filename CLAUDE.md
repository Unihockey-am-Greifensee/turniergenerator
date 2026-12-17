# Turniergenerator

Grizzlys-Web-Programm: Spielplan, Rangliste und Resultate live; optional Spieler einstufen und in Teams einteilen. Allgemeine Regeln: `~/Projects/CLAUDE.md`.

- Live: GitHub Pages, Repo Unihockey-am-Greifensee/turniergenerator, jeder Push auf `main`.
- `index.html`: die App (Vanilla JS, eine Datei). `admin.html`: Turnierübersicht, nur für Raphaels Admin-Login.
- `src/domain/`: Logik im UMD-Stil (Browser-Global und `require`), getestet mit `npm test`: `Spieler`, `DuellRangliste`, `TeamEinteilung`, `RudelCheckImport`.
- Firebase-Projekt `turniergenerator-87b1f` (Realtime DB, anonyme Anmeldung). Sicherheitsregeln ändert nur Raphael selbst.
- Spieler: Stärke 1–5, Duell-Einstufung (zwei Spieler, Turnierleiter wählt den stärkeren), Torhüter, automatische Teams, manuell verschiebbar.
- Datenschutz: Mit dem Turnier gespeichert und per Link sichtbar sind nur Kurzname («Anna M.», bei Verwechslung mit mehr Buchstaben), Torhüter und Team. Voller Name, Stärke und Duell-Wertung bleiben auf dem Gerät des Turnierleiters.
- Nach dem Laden eines Turniers per Link sind Stärken daher leer; Teams bleiben erhalten.
- RudelCheck-Anbindung (RC-26, 17.12.2026): Karte «Spieler», Knopf «Mit RudelCheck verbinden» öffnet ein RudelCheck-Fenster (`#/turniergenerator-verbinden`). Nach «Erlauben» kommt per `postMessage` ein 6 h gültiger Zugang (nur von RudelCheck angenommen, gehalten in `sessionStorage`). Damit lädt die Seite die Termine und Events der nächsten 14 Tage, der Coach kreuzt an, «Zugesagte übernehmen» hängt sie an die Spielerliste (gleiche Namen nicht doppelt) und setzt den Turniernamen, falls leer. Bei 401 wird der Zugang verworfen. Logik: `src/domain/RudelCheckImport.js`. Auf `localhost` nimmt die Seite `http://localhost:5199` (lokales RudelCheck), lokal starten mit der Konfiguration `turniergenerator` (Port 5188). Spec: `rudelcheck/docs/turniergenerator-schnittstelle-spec.md`.

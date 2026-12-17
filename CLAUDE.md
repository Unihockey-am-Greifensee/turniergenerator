# Turniergenerator

Grizzlys-Web-Programm: Spielplan, Rangliste und Resultate live; optional Spieler einstufen und in Teams einteilen. Allgemeine Regeln: `~/Projects/CLAUDE.md`.

- Live: GitHub Pages, Repo Unihockey-am-Greifensee/turniergenerator, jeder Push auf `main`.
- `index.html`: die App (Vanilla JS, eine Datei). `admin.html`: Turnierübersicht, nur für Raphaels Admin-Login.
- `src/domain/`: Logik im UMD-Stil (Browser-Global und `require`), getestet mit `npm test`: `Spieler`, `DuellRangliste`, `TeamEinteilung`.
- Firebase-Projekt `turniergenerator-87b1f` (Realtime DB, anonyme Anmeldung). Sicherheitsregeln ändert nur Raphael selbst.
- Spieler: Stärke 1–5, Duell-Einstufung (zwei Spieler, Turnierleiter wählt den stärkeren), Torhüter, automatische Teams, manuell verschiebbar.
- Datenschutz: Mit dem Turnier gespeichert und per Link sichtbar sind nur Name, Torhüter und Team. Stärke und Duell-Wertung bleiben auf dem Gerät des Turnierleiters (`Spieler.zumTeilen`).
- Nach dem Laden eines Turniers per Link sind Stärken daher leer; Teams bleiben erhalten.

# Backlog Turniergenerator

## Offen
1. **RudelCheck-Anbindung (RC-26):** «Mit RudelCheck verbinden» live seit 17.12.2026, Fotos und «Jetzt einteilen» seit 18.12.2026. Prüfen: verbinden, mehrere Termine und ein Event wählen, übernehmen, im Vergleich erscheinen die Fotos, «Jetzt einteilen» nach einer Gruppe.
2. **Foto-/Screenshot-Eingabe:** Kein sicherer KI-Aufruf von einer statischen Seite aus möglich. Vorerst iPhone «Text aus Foto» im Textfeld. Alternative: Fotos im Chat an Claude.
3. **UI aus `index.html` herauslösen** (Refactoring, Priorität setzt Raphael).
4. Spieler nach Teameinteilung auch ohne Spielplan als Teamlisten drucken/teilen.
5. **Auf anderes Gerät übertragen (18.12.2026):** wartet auf die Datenbankregel für `uebergaben` (setzt Raphael in der Firebase-Konsole). Danach prüfen: am Laptop «Auf anderes Gerät übertragen», QR mit dem Handy scannen, Liste ist da, anpassen. Vorschlag, zusätzlich zu `tournaments` unter `rules` einfügen (kein Lesen der ganzen Liste, nur Neues anlegen, Abgelaufenes löschen):
   ```json
   "uebergaben": {
     "$kennung": {
       ".read": "auth != null",
       ".write": "auth != null && (!data.exists() || (!newData.exists() && data.child('gueltigBis').val() < now))",
       ".validate": "$kennung.matches(/^[2-9a-hjkmnp-z]{8}$/) && newData.hasChildren(['iv', 'inhalt', 'gueltigBis']) && newData.child('gueltigBis').isNumber() && newData.child('gueltigBis').val() <= now + 86460000 && newData.child('inhalt').isString() && newData.child('inhalt').val().length < 300000"
     }
   }
   ```
6. **Abgelaufene Übergaben aufräumen:** Einträge unter `uebergaben/` älter als 24 h löschen, etwa per Knopf in `admin.html`. Der Inhalt ist verschlüsselt, belegt aber Platz.

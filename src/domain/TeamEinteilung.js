/* Teilt Spieler nach Gewicht (und Torhüter) auf gleich starke Teams auf.
   bilde() liefert pro Spieler die Teamnummer (gleiche Reihenfolge wie die Eingabeliste). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.Spieler || require('./Spieler.js'));
  else root.TeamEinteilung = factory(root.Spieler);
})(typeof self !== 'undefined' ? self : this, function (Spieler) {
  var MAX_VERBESSERUNGSRUNDEN = 60;

  function TeamEinteilung() {}

  function mischen(anzahl, zufall) {
    var reihenfolge = [];
    for (var i = 0; i < anzahl; i++) reihenfolge.push(i);
    for (var j = anzahl - 1; j > 0; j--) {
      var k = Math.floor(zufall() * (j + 1)), tmp = reihenfolge[j];
      reihenfolge[j] = reihenfolge[k]; reihenfolge[k] = tmp;
    }
    return reihenfolge;
  }

  function leereTeams(anzahlTeams) {
    var teams = [];
    for (var t = 0; t < anzahlTeams; t++) teams.push({ mitglieder: [], summe: 0, torhueter: 0 });
    return teams;
  }

  function hinzufuegen(team, index, gewichte, liste) {
    team.mitglieder.push(index);
    team.summe += gewichte[index];
    if (liste[index].torhueter) team.torhueter++;
  }

  function waehleTeamFuerTorhueter(teams) {
    var beste = 0;
    for (var t = 1; t < teams.length; t++) {
      var a = teams[t], b = teams[beste];
      if (a.torhueter < b.torhueter || (a.torhueter === b.torhueter && a.summe < b.summe)) beste = t;
    }
    return beste;
  }

  function waehleTeamFuerFeldspieler(teams) {
    var kleinste = Infinity;
    teams.forEach(function (team) { kleinste = Math.min(kleinste, team.mitglieder.length); });
    var beste = -1;
    for (var t = 0; t < teams.length; t++) {
      if (teams[t].mitglieder.length !== kleinste) continue;
      if (beste === -1 || teams[t].summe < teams[beste].summe) beste = t;
    }
    return beste;
  }

  function streuung(teams) {
    var mittel = 0;
    teams.forEach(function (t) { mittel += t.summe; });
    mittel /= teams.length;
    var abweichung = 0;
    teams.forEach(function (t) { abweichung += (t.summe - mittel) * (t.summe - mittel); });
    return abweichung;
  }

  /* Tauscht gleichartige Spieler (beide Torhüter oder beide Feldspieler) zwischen Teams, solange das die Streuung senkt. */
  function verbessereDurchTausch(teams, gewichte, liste) {
    for (var runde = 0; runde < MAX_VERBESSERUNGSRUNDEN; runde++) {
      var verbessert = false;
      for (var a = 0; a < teams.length; a++) {
        for (var b = a + 1; b < teams.length; b++) {
          for (var i = 0; i < teams[a].mitglieder.length; i++) {
            for (var j = 0; j < teams[b].mitglieder.length; j++) {
              var x = teams[a].mitglieder[i], y = teams[b].mitglieder[j];
              if (liste[x].torhueter !== liste[y].torhueter || gewichte[x] === gewichte[y]) continue;
              var vorher = streuung(teams);
              teams[a].summe += gewichte[y] - gewichte[x];
              teams[b].summe += gewichte[x] - gewichte[y];
              if (streuung(teams) < vorher - 1e-9) {
                teams[a].mitglieder[i] = y; teams[b].mitglieder[j] = x;
                verbessert = true;
              } else {
                teams[a].summe -= gewichte[y] - gewichte[x];
                teams[b].summe -= gewichte[x] - gewichte[y];
              }
            }
          }
        }
      }
      if (!verbessert) return;
    }
  }

  TeamEinteilung.bilde = function (liste, anzahlTeams, zufall) {
    var zufallsquelle = zufall || Math.random;
    var gewichte = liste.map(Spieler.gewicht);
    var reihenfolge = mischen(liste.length, zufallsquelle).sort(function (a, b) { return gewichte[b] - gewichte[a]; });
    var teams = leereTeams(anzahlTeams);
    reihenfolge.filter(function (i) { return liste[i].torhueter; }).forEach(function (i) {
      hinzufuegen(teams[waehleTeamFuerTorhueter(teams)], i, gewichte, liste);
    });
    reihenfolge.filter(function (i) { return !liste[i].torhueter; }).forEach(function (i) {
      hinzufuegen(teams[waehleTeamFuerFeldspieler(teams)], i, gewichte, liste);
    });
    verbessereDurchTausch(teams, gewichte, liste);
    var teamVonSpieler = new Array(liste.length);
    teams.forEach(function (team, t) { team.mitglieder.forEach(function (i) { teamVonSpieler[i] = t; }); });
    return teamVonSpieler;
  };

  /* Wie bilde(), schreibt das Ergebnis aber in das Feld team jedes Spielers. */
  TeamEinteilung.einteilen = function (liste, anzahlTeams, zufall) {
    var teams = TeamEinteilung.bilde(liste, anzahlTeams, zufall);
    liste.forEach(function (spieler, i) { spieler.team = teams[i]; });
  };

  /* Pro Team: Anzahl, Gewichtssumme, Anzahl Torhüter. teamVonSpieler[i] = Teamnummer oder null. */
  TeamEinteilung.summen = function (liste, teamVonSpieler, anzahlTeams) {
    var summen = [];
    for (var t = 0; t < anzahlTeams; t++) summen.push({ anzahl: 0, gewicht: 0, torhueter: 0 });
    liste.forEach(function (spieler, i) {
      var t = teamVonSpieler[i];
      if (t == null || !summen[t]) return;
      summen[t].anzahl++;
      summen[t].gewicht += Spieler.gewicht(spieler);
      if (spieler.torhueter) summen[t].torhueter++;
    });
    summen.forEach(function (s) { s.gewicht = Math.round(s.gewicht * 10) / 10; });
    return summen;
  };

  return TeamEinteilung;
});

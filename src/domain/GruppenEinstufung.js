/* Einstufung in Vierer-Gruppen: Der Turnierleiter sieht höchstens vier Spieler und tippt sie vom stärksten
   zum schwächsten an. Ablauf in Runden (ähnlich dem Schweizer System):
   - Runde 1 verteilt die Spielerliste reihum auf die Gruppen.
   - Ab Runde 2 kommen Spieler mit ähnlicher Wertung in dieselbe Gruppe.
   - Die Wertung ist das Mittel der Gruppe plus ein Zuschlag oder Abzug für den Platz darin. Der Zuschlag wird
     mit jeder Runde kleiner. So zählt ein Sieg in einer starken Gruppe mehr als in einer schwachen.
   Bei n Spielern sind es ceil(n/4) Bildschirme pro Runde (24 Spieler: 24 Bildschirme statt bis zu 88 Duelle).
   Unveränderlich: antworte() und rueckgaengig() liefern eine neue Einstufung. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GruppenEinstufung = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  /* antworten: pro Bildschirm die Spieler-Ids der Gruppe, stärkster zuerst. */
  function GruppenEinstufung(spielerIds, antworten) {
    this._ids = spielerIds.slice();
    this._antworten = antworten.map(function (reihenfolge) { return reihenfolge.slice(); });
    this._berechne();
  }

  GruppenEinstufung.GROESSTE_GRUPPE = 4;
  GruppenEinstufung.STARTWERTUNG = 0.5;

  /* Gruppen von höchstens 4 Spielern, möglichst gleich gross, die grösseren zuerst. */
  GruppenEinstufung.gruppenGroessen = function (anzahlSpieler) {
    var anzahlGruppen = Math.ceil(anzahlSpieler / GruppenEinstufung.GROESSTE_GRUPPE);
    var grundgroesse = Math.floor(anzahlSpieler / anzahlGruppen), rest = anzahlSpieler % anzahlGruppen;
    var groessen = [];
    for (var g = 0; g < anzahlGruppen; g++) groessen.push(grundgroesse + (g < rest ? 1 : 0));
    return groessen;
  };

  /* Bis 4 Spieler ergibt ein Bildschirm die ganze Reihenfolge. Mehr Runden bringen bei bis zu 12 Spielern kaum etwas. */
  GruppenEinstufung.anzahlRunden = function (anzahlSpieler) {
    if (anzahlSpieler <= 1) return 0;
    if (anzahlSpieler <= GruppenEinstufung.GROESSTE_GRUPPE) return 1;
    return anzahlSpieler <= 12 ? 3 : 4;
  };

  /* Antippen auf einem Bildschirm: hängt den Spieler an (doppelt zählt nicht). Fehlt danach nur noch einer, kommt er von selbst dazu. */
  GruppenEinstufung.antippen = function (getippt, spielerId, gruppe) {
    if (getippt.indexOf(spielerId) >= 0 || gruppe.indexOf(spielerId) < 0) return getippt.slice();
    var neu = getippt.concat([spielerId]);
    var uebrig = gruppe.filter(function (id) { return neu.indexOf(id) < 0; });
    return uebrig.length === 1 ? neu.concat(uebrig) : neu;
  };

  GruppenEinstufung.reihenfolgeKomplett = function (getippt, gruppe) {
    return getippt.length === gruppe.length;
  };

  GruppenEinstufung.letztenTippZuruecknehmen = function (getippt) {
    return getippt.slice(0, -1);
  };

  GruppenEinstufung.prototype._berechne = function () {
    var ids = this._ids, groessen = GruppenEinstufung.gruppenGroessen(ids.length);
    var wertung = {}, letzterPlatz = {};
    /* Noch nicht Verglichene stehen in der Mitte (zählt für die Zwischenwertung, Runde 1 überschreibt den Wert). */
    ids.forEach(function (id, i) { wertung[id] = GruppenEinstufung.STARTWERTUNG; letzterPlatz[id] = { gruppe: 0, platz: 0, index: i }; });
    this._wertung = wertung;
    var reihenfolgeNachWertung = function () {
      return ids.slice().sort(function (a, b) {
        return wertung[b] - wertung[a] || letzterPlatz[a].gruppe - letzterPlatz[b].gruppe ||
          letzterPlatz[a].platz - letzterPlatz[b].platz || letzterPlatz[a].index - letzterPlatz[b].index;
      });
    };
    this._runden = GruppenEinstufung.anzahlRunden(ids.length);
    this._gruppenProRunde = this._runden ? groessen.length : 0;
    this._naechsteGruppe = null;
    var verbraucht = 0;
    for (var runde = 0; runde < this._runden; runde++) {
      var gruppen = groessen.map(function () { return []; });
      if (runde === 0) {
        ids.forEach(function (id, i) { gruppen[i % groessen.length].push(id); });
      } else {
        var sortiert = reihenfolgeNachWertung(), naechster = 0;
        groessen.forEach(function (groesse, g) { gruppen[g] = sortiert.slice(naechster, naechster + groesse); naechster += groesse; });
      }
      for (var g = 0; g < gruppen.length; g++) {
        if (verbraucht >= this._antworten.length) {
          this._naechsteGruppe = gruppen[g];
          this._rang = reihenfolgeNachWertung();
          return;
        }
        var reihenfolge = this._antworten[verbraucht++];
        var mittel = gruppen[g].reduce(function (summe, id) { return summe + wertung[id]; }, 0) / gruppen[g].length;
        var spanne = 1 / (runde + 1);
        reihenfolge.forEach(function (id, platz) {
          var anteil = (reihenfolge.length - 1 - platz) / (reihenfolge.length - 1);
          wertung[id] = runde === 0 ? anteil : mittel + (anteil - 0.5) * spanne;
          letzterPlatz[id].gruppe = g;
          letzterPlatz[id].platz = platz;
        });
      }
    }
    this._rang = reihenfolgeNachWertung();
  };

  GruppenEinstufung.prototype.istFertig = function () { return this._naechsteGruppe === null; };
  GruppenEinstufung.prototype.naechsteGruppe = function () { return this._naechsteGruppe ? this._naechsteGruppe.slice() : null; };
  GruppenEinstufung.prototype.antworten = function () { return this._antworten.map(function (r) { return r.slice(); }); };
  GruppenEinstufung.prototype.anzahlAntworten = function () { return this._antworten.length; };
  /* Ab dem ersten geordneten Bildschirm lässt sich mit dem Zwischenstand einteilen («Jetzt einteilen»). */
  GruppenEinstufung.prototype.hatZwischenwertung = function () { return this._antworten.length > 0; };
  GruppenEinstufung.prototype.anzahlBildschirme = function () { return this._runden * this._gruppenProRunde; };

  GruppenEinstufung.prototype.fortschritt = function () {
    var erledigt = this._antworten.length;
    return {
      bildschirm: erledigt + 1,
      bildschirme: this.anzahlBildschirme(),
      runde: Math.floor(erledigt / this._gruppenProRunde) + 1,
      runden: this._runden
    };
  };

  /* reihenfolge: die Ids der aktuellen Gruppe, stärkster zuerst. */
  GruppenEinstufung.prototype.antworte = function (reihenfolge) {
    return new GruppenEinstufung(this._ids, this._antworten.concat([reihenfolge]));
  };

  GruppenEinstufung.prototype.rueckgaengig = function () {
    return new GruppenEinstufung(this._ids, this._antworten.slice(0, -1));
  };

  /* Stärkster zuerst. */
  GruppenEinstufung.prototype.rangfolge = function () { return this._rang.slice(); };

  /* Rang → Punkte von 5 (bester) bis 1 (schwächster), gleichmässig verteilt, eine Nachkommastelle.
     Gleiche Wertung (etwa noch nicht Verglichene im Zwischenstand) gibt gleiche Punkte: das Mittel ihrer Ränge. */
  GruppenEinstufung.prototype.punkte = function () {
    var ergebnis = {}, n = this._rang.length, rang = this._rang, wertung = this._wertung;
    var von = 0;
    while (von < n) {
      var bis = von;
      while (bis + 1 < n && wertung[rang[bis + 1]] === wertung[rang[von]]) bis++;
      var mittlererRang = (von + bis) / 2;
      for (var i = von; i <= bis; i++) {
        ergebnis[rang[i]] = n === 1 ? 3 : Math.round((5 - (4 * mittlererRang) / (n - 1)) * 10) / 10;
      }
      von = bis + 1;
    }
    return ergebnis;
  };

  return GruppenEinstufung;
});

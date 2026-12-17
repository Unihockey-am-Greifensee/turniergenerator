/* Duell-Einstufung («Knockout»): Der Turnierleiter entscheidet immer zwischen zwei Spielern, wer stärker ist.
   Daraus entsteht per binärer Einfügung eine Rangfolge (bei n Spielern höchstens etwa n·log2(n) Duelle).
   Unveränderlich: antworte() und rueckgaengig() liefern eine neue Rangliste. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DuellRangliste = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  /* antworten: true = der neu Einzuordnende (a) ist stärker als der Vergleichsspieler (b). */
  function DuellRangliste(spielerIds, antworten) {
    this._ids = spielerIds.slice();
    this._antworten = antworten.slice();
    this._berechne();
  }

  DuellRangliste.prototype._berechne = function () {
    var rang = this._ids.length ? [this._ids[0]] : [];
    var verbraucht = 0;
    this._offenesDuell = null;
    for (var i = 1; i < this._ids.length; i++) {
      var neu = this._ids[i], unten = 0, oben = rang.length;
      while (unten < oben) {
        var mitte = Math.floor((unten + oben) / 2);
        if (verbraucht >= this._antworten.length) {
          this._offenesDuell = { a: neu, b: rang[mitte] };
          this._rang = rang;
          return;
        }
        if (this._antworten[verbraucht++]) oben = mitte; else unten = mitte + 1;
      }
      rang.splice(unten, 0, neu);
    }
    this._rang = rang;
  };

  DuellRangliste.prototype.istFertig = function () { return this._offenesDuell === null; };
  DuellRangliste.prototype.naechstesDuell = function () { return this._offenesDuell; };
  DuellRangliste.prototype.antworten = function () { return this._antworten.slice(); };
  DuellRangliste.prototype.anzahlAntworten = function () { return this._antworten.length; };
  DuellRangliste.prototype.spielerIds = function () { return this._ids.slice(); };

  DuellRangliste.prototype.antworte = function (neuerIstStaerker) {
    return new DuellRangliste(this._ids, this._antworten.concat([!!neuerIstStaerker]));
  };

  DuellRangliste.prototype.rueckgaengig = function () {
    return new DuellRangliste(this._ids, this._antworten.slice(0, -1));
  };

  /* Stärkster zuerst (bei unfertiger Rangliste nur die bisher eingeordneten). */
  DuellRangliste.prototype.rangfolge = function () { return this._rang.slice(); };

  /* Obergrenze der Duelle: Summe über jeden Einzufügenden von ceil(log2(bisherige Anzahl + 1)). */
  DuellRangliste.prototype.hoechstzahlDuelle = function () {
    var summe = 0;
    for (var bisher = 1; bisher < this._ids.length; bisher++) summe += Math.ceil(Math.log(bisher + 1) / Math.LN2);
    return summe;
  };

  /* Rang → Punkte von 5 (bester) bis 1 (schwächster), gleichmässig verteilt, eine Nachkommastelle. */
  DuellRangliste.prototype.punkte = function () {
    var ergebnis = {}, n = this._rang.length;
    this._rang.forEach(function (id, r) {
      ergebnis[id] = n === 1 ? 3 : Math.round((5 - (4 * r) / (n - 1)) * 10) / 10;
    });
    return ergebnis;
  };

  return DuellRangliste;
});

/* Entity Spieler: einfaches Objekt {id, name, staerke 1–5 oder null, duell 1–5 oder null,
   torhueter, team (Teamnummer oder null), fotoId (Foto aus RudelCheck oder null, bleibt auf dem Gerät)}. Funktioniert im Browser (window.Spieler) und in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Spieler = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var STANDARD_GEWICHT = 3;
  var TORHUETER_WOERTER = ['tw', 'tor', 'torhüter', 'torhueter', 'torwart', 'goalie', 'goali', 'gk'];

  function Spieler() {}

  Spieler.neu = function (id, name, staerke, torhueter) {
    return { id: id, name: name, staerke: staerke == null ? null : staerke, duell: null, torhueter: !!torhueter, team: null, fotoId: null };
  };

  /* «Anna Meier» → «AM», statt Foto. Vorname und letzter Namensteil. */
  Spieler.initialen = function (name) {
    var woerter = String(name || '').trim().split(/\s+/).filter(function (wort) { return wort; });
    if (!woerter.length) return '?';
    var erstes = woerter[0].charAt(0), letztes = woerter.length > 1 ? woerter[woerter.length - 1].charAt(0) : '';
    return (erstes + letztes).toUpperCase();
  };

  function istStaerke(wort) { return /^[1-5](\/5)?$/.test(wort); }
  function istTorhueterWort(wort) { return TORHUETER_WOERTER.indexOf(wort.toLowerCase()) !== -1; }

  /* «Anna Meier, 4, TW» → Spieler; leere Zeile → null. Stärke und Torhüter-Kürzel stehen am Zeilenende. */
  Spieler.ausZeile = function (zeile, id) {
    var text = String(zeile).replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').replace(/[,;\t|]+/g, ' ').trim();
    if (!text) return null;
    var woerter = text.split(/\s+/);
    var staerke = null, torhueter = false;
    while (woerter.length > 1) {
      var letztes = woerter[woerter.length - 1];
      if (istTorhueterWort(letztes)) { torhueter = true; woerter.pop(); }
      else if (staerke === null && istStaerke(letztes)) { staerke = parseInt(letztes.charAt(0), 10); woerter.pop(); }
      else break;
    }
    return Spieler.neu(id, woerter.join(' '), staerke, torhueter);
  };

  /* Mehrere Zeilen; Ids s<n>, s<n+1> … ab ersteNummer. */
  Spieler.ausText = function (text, ersteNummer) {
    var liste = [], nummer = ersteNummer;
    String(text).split(/\r?\n/).forEach(function (zeile) {
      var spieler = Spieler.ausZeile(zeile, 's' + nummer);
      if (spieler) { liste.push(spieler); nummer++; }
    });
    return liste;
  };

  /* Gewicht für die Teambildung: Mittel aus Stärke und Duell-Punkten, sonst der vorhandene Wert, sonst 3. */
  Spieler.gewicht = function (spieler) {
    var hatStaerke = spieler.staerke != null, hatDuell = spieler.duell != null;
    if (hatStaerke && hatDuell) return (spieler.staerke + spieler.duell) / 2;
    if (hatStaerke) return spieler.staerke;
    if (hatDuell) return spieler.duell;
    return STANDARD_GEWICHT;
  };

  /* Kopie, in der nur die Wertung des gewählten Modus ('kategorie' = Stärke, 'duell') zählt. */
  Spieler.fuerModus = function (spieler, modus) {
    var kopie = {};
    Object.keys(spieler).forEach(function (schluessel) { kopie[schluessel] = spieler[schluessel]; });
    if (modus === 'kategorie') kopie.duell = null;
    if (modus === 'duell') kopie.staerke = null;
    return kopie;
  };

  /* Nächste freie Id-Nummer (grösste vorhandene s<n> plus 1). */
  Spieler.naechsteNummer = function (liste) {
    var hoechste = 0;
    liste.forEach(function (spieler) {
      var nummer = parseInt(String(spieler.id).replace(/^s/, ''), 10);
      if (nummer > hoechste) hoechste = nummer;
    });
    return hoechste + 1;
  };

  /* Was mit dem Turnier-Link geteilt wird: nie Stärke oder Duell-Wertung (Kinder werden nicht öffentlich bewertet). */
  Spieler.zumTeilen = function (spieler, kurzname) {
    return { id: spieler.id, name: kurzname || spieler.name, torhueter: !!spieler.torhueter, team: spieler.team == null ? null : spieler.team };
  };

  /* Anzeigenamen: Vorname plus erster Buchstabe des Nachnamens ("Anna M.").
     Wer mit gleichem Vornamen und gleichem Anfang verwechselt werden könnte, bekommt so viele
     Buchstaben mehr, bis es reicht. Gibt {id: kurzname} zurück. */
  Spieler.kurznamen = function (liste) {
    var teile = liste.map(function (spieler) {
      var woerter = String(spieler.name).trim().split(/\s+/);
      return { id: spieler.id, vorname: woerter[0], nachname: woerter.slice(1).join(' ') };
    });
    function anfang(nachname, anzahl) { return nachname.substring(0, anzahl).toLowerCase(); }
    var ergebnis = {};
    teile.forEach(function (teil) {
      if (!teil.nachname) { ergebnis[teil.id] = teil.vorname; return; }
      var anzahl = 1;
      while (anzahl < teil.nachname.length && teile.some(function (anderer) {
        return anderer !== teil && anderer.nachname &&
          anderer.vorname.toLowerCase() === teil.vorname.toLowerCase() &&
          anfang(anderer.nachname, anzahl) === anfang(teil.nachname, anzahl);
      })) anzahl++;
      ergebnis[teil.id] = teil.vorname + ' ' + teil.nachname.substring(0, anzahl) + (anzahl < teil.nachname.length ? '.' : '');
    });
    return ergebnis;
  };

  /* Gegenstück zu zumTeilen: fehlende Felder (Firebase lässt null weg) werden ergänzt. */
  Spieler.ausGespeichert = function (gespeichert) {
    return {
      id: gespeichert.id, name: gespeichert.name,
      staerke: gespeichert.staerke == null ? null : gespeichert.staerke,
      duell: gespeichert.duell == null ? null : gespeichert.duell,
      torhueter: !!gespeichert.torhueter,
      team: gespeichert.team == null ? null : gespeichert.team,
      fotoId: null
    };
  };

  return Spieler;
});

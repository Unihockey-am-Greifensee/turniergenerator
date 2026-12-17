/* Entity RudelCheckImport: Übernahme der zugesagten Spieler aus RudelCheck.
   RudelCheck öffnet den Turniergenerator mit «#rc=<Einmal-Link>»; der Link ist die Berechtigung,
   gilt nur für einen Termin oder ein Event und verfällt nach einigen Stunden.
   Antwort der Schnittstelle: {titel, spieler: [{vorname, nachname, torhueter}]}.
   Funktioniert im Browser (window.RudelCheckImport) und in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./Spieler.js'));
  else root.RudelCheckImport = factory(root.Spieler);
})(typeof self !== 'undefined' ? self : this, function (Spieler) {
  var SCHNITTSTELLE = 'https://rudelcheck.grizzlys.club/api/turniergenerator/';
  var HASH_PRAEFIX = '#rc=';

  function RudelCheckImport() {}

  /* «#rc=<token>» → token; alles andere (auch der Turnier-Hash «#s=») → null. */
  RudelCheckImport.tokenAusHash = function (hash) {
    var text = String(hash || '');
    if (text.indexOf(HASH_PRAEFIX) !== 0) return null;
    var token = decodeURIComponent(text.slice(HASH_PRAEFIX.length));
    return token ? token : null;
  };

  RudelCheckImport.abrufAdresse = function (token) {
    return SCHNITTSTELLE + encodeURIComponent(token);
  };

  function vollerName(eintrag) {
    return [eintrag.vorname, eintrag.nachname].map(function (teil) { return String(teil || '').trim(); })
      .filter(function (teil) { return teil; }).join(' ');
  }

  /* Hängt die Spieler der Antwort an die vorhandene Liste an. Wer mit gleichem Namen schon
     erfasst ist, bleibt unverändert (samt Stärke und Team) und zählt als doppelt.
     Gibt {liste, neu, doppelt} zurück. */
  RudelCheckImport.spielerUebernehmen = function (vorhandene, antwort) {
    var liste = vorhandene.slice();
    var bekannteNamen = vorhandene.map(function (spieler) { return String(spieler.name).trim().toLowerCase(); });
    var eintraege = antwort && Array.isArray(antwort.spieler) ? antwort.spieler : [];
    var nummer = Spieler.naechsteNummer(vorhandene);
    var neu = 0, doppelt = 0;
    eintraege.forEach(function (eintrag) {
      var name = vollerName(eintrag || {});
      if (!name) return;
      if (bekannteNamen.indexOf(name.toLowerCase()) !== -1) { doppelt++; return; }
      liste.push(Spieler.neu('s' + nummer, name, null, eintrag.torhueter));
      bekannteNamen.push(name.toLowerCase());
      nummer++;
      neu++;
    });
    return { liste: liste, neu: neu, doppelt: doppelt };
  };

  /* Rückmeldung auf der Spieler-Seite nach einer Übernahme (ergebnis aus spielerUebernehmen). */
  RudelCheckImport.meldungNachUebernahme = function (titel, ergebnis) {
    if (!ergebnis.neu && !ergebnis.doppelt) return 'In RudelCheck hat noch niemand zugesagt.';
    var text = ergebnis.neu + ' Spieler aus RudelCheck übernommen' + (titel ? ' (' + titel + ')' : '') + '.';
    if (ergebnis.doppelt) text += ' ' + ergebnis.doppelt + ' waren schon erfasst.';
    return text;
  };

  /* status: HTTP-Status der Schnittstelle, null = keine Verbindung. */
  RudelCheckImport.fehlerText = function (status) {
    if (status === null) return 'Keine Verbindung zu RudelCheck. Bitte später nochmals versuchen.';
    if (status === 410) return 'Der Link aus RudelCheck ist abgelaufen. Bitte in RudelCheck nochmals «An Turniergenerator senden» tippen.';
    if (status === 404) return 'Der Link aus RudelCheck stimmt nicht oder der Termin ist gelöscht.';
    return 'Die Spieler konnten nicht aus RudelCheck geladen werden. Bitte später nochmals versuchen.';
  };

  return RudelCheckImport;
});

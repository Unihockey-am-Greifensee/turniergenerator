/* Entity RudelCheckImport: Übernahme der zugesagten Spieler aus RudelCheck.
   «Mit RudelCheck verbinden» öffnet RudelCheck in einem Fenster; nach «Erlauben» schickt RudelCheck
   per postMessage einen Zugang (6 h gültig). Damit liest der Turniergenerator die Termine und Events
   der nächsten 14 Tage und von den ausgewählten die Zugesagten: {titel, spieler: [{vorname, nachname, torhueter, fotoId}]}.
   Das Foto holt die Seite mit dem Zugang (fotoAdresse) und hält es nur im Speicher.
   Funktioniert im Browser (window.RudelCheckImport) und in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./Spieler.js'));
  else root.RudelCheckImport = factory(root.Spieler);
})(typeof self !== 'undefined' ? self : this, function (Spieler) {
  var RUDELCHECK = 'https://rudelcheck.grizzlys.club';
  var RUDELCHECK_LOKAL = 'http://localhost:5199';
  var NACHRICHT_TYP = 'rudelcheck-zugang';
  var ABLAUF_PUFFER_MS = 60 * 1000;
  var WOCHENTAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  function RudelCheckImport() {}

  /* Lokal (localhost) gehört der Turniergenerator zum lokalen RudelCheck, sonst zur echten App. */
  RudelCheckImport.rudelCheckAdresse = function (hostname) {
    return hostname === 'localhost' || hostname === '127.0.0.1' ? RUDELCHECK_LOKAL : RUDELCHECK;
  };

  RudelCheckImport.verbindenAdresse = function (rudelCheck) { return rudelCheck + '/#/turniergenerator-verbinden'; };
  RudelCheckImport.termineAdresse = function (rudelCheck) { return rudelCheck + '/api/turniergenerator/termine'; };
  RudelCheckImport.spielerAdresse = function (rudelCheck) { return rudelCheck + '/api/turniergenerator/spieler'; };
  RudelCheckImport.fotoAdresse = function (rudelCheck, fotoId) { return rudelCheck + '/api/turniergenerator/foto/' + encodeURIComponent(fotoId); };

  /* Nachricht aus dem RudelCheck-Fenster → {zugang, gueltigBis}; fremde Absender und andere Inhalte → null. */
  RudelCheckImport.zugangAusNachricht = function (absender, daten, rudelCheck) {
    if (absender !== rudelCheck || !daten || daten.typ !== NACHRICHT_TYP) return null;
    if (typeof daten.zugang !== 'string' || !daten.zugang || typeof daten.gueltigBis !== 'string') return null;
    return { zugang: daten.zugang, gueltigBis: daten.gueltigBis };
  };

  /* Eine Minute vor dem Ablauf gilt der Zugang schon nicht mehr, damit kein Abruf knapp scheitert. */
  RudelCheckImport.zugangGueltig = function (zugang, jetztMs) {
    if (!zugang || !zugang.zugang) return false;
    var ablauf = Date.parse(zugang.gueltigBis);
    return !isNaN(ablauf) && jetztMs < ablauf - ABLAUF_PUFFER_MS;
  };

  /* «Sa 19.12. 10:00 · U11 Training · 12 zugesagt» */
  RudelCheckImport.eintragBeschriftung = function (eintrag) {
    var teile = String(eintrag.datum).split('-');
    var tag = new Date(Date.UTC(+teile[0], +teile[1] - 1, +teile[2]));
    var wann = WOCHENTAGE[tag.getUTCDay()] + ' ' + teile[2] + '.' + teile[1] + '.' + (eintrag.zeit ? ' ' + eintrag.zeit : '');
    return [wann, eintrag.titel, eintrag.zugesagt + ' zugesagt'].join(' · ');
  };

  RudelCheckImport.schluessel = function (eintrag) { return eintrag.art + ':' + eintrag.id; };

  /* Angekreuzte Schlüssel → [{art, id}] in der Reihenfolge der Liste; Unbekanntes fällt weg. */
  RudelCheckImport.auswahl = function (eintraege, gewaehlteSchluessel) {
    return eintraege.filter(function (eintrag) { return gewaehlteSchluessel.indexOf(RudelCheckImport.schluessel(eintrag)) !== -1; })
      .map(function (eintrag) { return { art: eintrag.art, id: eintrag.id }; });
  };

  /* Eine Checkbox der Liste an- oder abgewählt: neue Liste der gewählten Schlüssel. */
  RudelCheckImport.auswahlUmschalten = function (gewaehlteSchluessel, schluessel, angekreuzt) {
    var ohne = gewaehlteSchluessel.filter(function (s) { return s !== schluessel; });
    return angekreuzt ? ohne.concat([schluessel]) : ohne;
  };

  RudelCheckImport.FENSTER_BLOCKIERT = 'Das Fenster von RudelCheck wurde blockiert. Bitte Pop-ups für diese Seite erlauben.';

  function vollerName(eintrag) {
    return [eintrag.vorname, eintrag.nachname].map(function (teil) { return String(teil || '').trim(); })
      .filter(function (teil) { return teil; }).join(' ');
  }

  /* Hängt die Spieler der Antwort an die vorhandene Liste an. Wer mit gleichem Namen schon
     erfasst ist, behält Stärke und Team, bekommt höchstens ein fehlendes Foto und zählt als doppelt.
     Gibt {liste, neu, doppelt} zurück. */
  RudelCheckImport.spielerUebernehmen = function (vorhandene, antwort) {
    var liste = vorhandene.slice();
    var bekannteNamen = liste.map(function (spieler) { return String(spieler.name).trim().toLowerCase(); });
    var eintraege = antwort && Array.isArray(antwort.spieler) ? antwort.spieler : [];
    var nummer = Spieler.naechsteNummer(vorhandene);
    var neu = 0, doppelt = 0;
    eintraege.forEach(function (eintrag) {
      var name = vollerName(eintrag || {});
      if (!name) return;
      var bekannt = bekannteNamen.indexOf(name.toLowerCase());
      if (bekannt !== -1) {
        doppelt++;
        if (eintrag.fotoId && !liste[bekannt].fotoId) liste[bekannt] = Object.assign({}, liste[bekannt], { fotoId: eintrag.fotoId });
        return;
      }
      var spieler = Spieler.neu('s' + nummer, name, null, eintrag.torhueter);
      spieler.fotoId = eintrag.fotoId || null;
      liste.push(spieler);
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
    if (status === 401) return 'Die Verbindung zu RudelCheck ist abgelaufen. Bitte nochmals «Mit RudelCheck verbinden» tippen.';
    if (status === 403) return 'Du hast kein Trainer-Konto in RudelCheck.';
    if (status === 404) return 'Ein Termin oder Event gibt es nicht mehr oder ist für dich nicht freigegeben.';
    return 'Die Daten konnten nicht aus RudelCheck geladen werden. Bitte später nochmals versuchen.';
  };

  return RudelCheckImport;
});

/* Entity GeraeteUebergabe (Wunsch Raphael, 18.12.2026): Der Turnierleiter nimmt seine Arbeit (volle Namen,
   Einstufung, Vergleichsstand, Einstellungen) vom Laptop aufs Handy. Der Inhalt wird auf dem Gerät mit AES-GCM
   verschlüsselt und 24 Stunden unter einer kurzen Kennung in Firebase abgelegt (`uebergaben/<kennung>`).
   Der Schlüssel steht nur im Fragment des Links (#k=…), geht also nie an einen Server und liegt nie in Firebase.
   Funktioniert im Browser (window.GeraeteUebergabe) und in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GeraeteUebergabe = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var KENNUNG_ZEICHEN = '23456789abcdefghjkmnpqrstuvwxyz';
  var KENNUNG_LAENGE = 8;
  var EINSTELLUNGEN = ['name', 'spielerModus', 'numTeams', 'teamNames', 'teamGroups', 'numGroups', 'numFields', 'namingScheme',
    'scheduleMode', 'start', 'end', 'matchDuration', 'breakDuration', 'breakBeforeKO', 'midBreakEnabled', 'breakMidway',
    'playSemis', 'playFinal', 'playThird', 'generated'];
  var RESULTATFELDER = ['homeScore', 'awayScore', 'penaltyWinner'];

  function GeraeteUebergabe() {}

  GeraeteUebergabe.GUELTIGKEIT_MS = 24 * 60 * 60 * 1000;
  GeraeteUebergabe.ABGELAUFEN = 'Diese Übergabe ist abgelaufen (24 Stunden). Bitte auf dem anderen Gerät neu übertragen.';
  GeraeteUebergabe.UNGUELTIG = 'Diese Übergabe gibt es nicht (mehr) oder der Link ist unvollständig.';
  GeraeteUebergabe.SPEICHERN_FEHLGESCHLAGEN = 'Übertragen hat nicht geklappt (keine Verbindung zur Datenbank). Bitte später nochmals versuchen.';

  GeraeteUebergabe.kennung = function (zufallsBytes) {
    var text = '';
    for (var i = 0; i < KENNUNG_LAENGE; i++) text += KENNUNG_ZEICHEN.charAt(zufallsBytes[i] % KENNUNG_ZEICHEN.length);
    return text;
  };

  function alsBase64Url(bytes) {
    var binaer = '';
    for (var i = 0; i < bytes.length; i++) binaer += String.fromCharCode(bytes[i]);
    return btoa(binaer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function ausBase64Url(text) {
    var b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var binaer = atob(b64), bytes = new Uint8Array(binaer.length);
    for (var i = 0; i < binaer.length; i++) bytes[i] = binaer.charCodeAt(i);
    return bytes;
  }

  /* 16 Zufallsbytes (128 Bit) als URL-sicherer Text. */
  GeraeteUebergabe.schluessel = function (zufallsBytes) { return alsBase64Url(zufallsBytes); };

  function kopie(wert) { return wert == null ? null : JSON.parse(JSON.stringify(wert)); }

  function spielerVollstaendig(sp) {
    return {
      id: sp.id, name: sp.name,
      staerke: sp.staerke == null ? null : sp.staerke, duell: sp.duell == null ? null : sp.duell,
      torhueter: !!sp.torhueter, team: sp.team == null ? null : sp.team, fotoId: sp.fotoId == null ? null : sp.fotoId
    };
  }

  /* Was übertragen wird: Einstellungen, Spieler komplett, laufender Vergleich, Spielplan ohne Resultate
     (die kommen beim Turnier live aus Firebase). Nichts Flüchtiges wie Ansicht oder RudelCheck-Auswahl. */
  GeraeteUebergabe.ausZustand = function (zustand) {
    var daten = {};
    EINSTELLUNGEN.forEach(function (feld) { daten[feld] = kopie(zustand[feld]); });
    daten.spieler = (zustand.spieler || []).map(spielerVollstaendig);
    daten.duell = kopie(zustand.duell);
    daten.tournamentId = zustand.tournamentId || null;
    daten.matches = (zustand.matches || []).map(function (spiel) {
      var ohneResultat = kopie(spiel);
      RESULTATFELDER.forEach(function (feld) { delete ohneResultat[feld]; });
      return ohneResultat;
    });
    return daten;
  };

  /* Gegenstück zu ausZustand. Danach ist man auf der Spielerseite in der Bearbeitung. */
  GeraeteUebergabe.inZustand = function (zustand, daten) {
    EINSTELLUNGEN.forEach(function (feld) { if (daten[feld] !== undefined) zustand[feld] = daten[feld]; });
    zustand.spieler = (daten.spieler || []).map(spielerVollstaendig);
    zustand.duell = daten.duell ? { ids: daten.duell.ids || [], antworten: daten.duell.antworten || [], getippt: daten.duell.getippt || [] } : null;
    zustand.tournamentId = daten.tournamentId || null;
    zustand.matches = (daten.matches || []).map(function (spiel) {
      RESULTATFELDER.forEach(function (feld) { spiel[feld] = null; });
      return spiel;
    });
    zustand.editing = true;
    zustand.ansicht = 'spieler';
    return zustand;
  };

  function aesSchluessel(schluesselText, verwendung) {
    return crypto.subtle.importKey('raw', ausBase64Url(schluesselText), { name: 'AES-GCM' }, false, [verwendung]);
  }

  /* → Promise<{iv, inhalt, gueltigBis}>: so wird es in Firebase abgelegt. */
  GeraeteUebergabe.verschluesseln = function (daten, schluesselText, jetzt) {
    var gueltigBis = jetzt + GeraeteUebergabe.GUELTIGKEIT_MS;
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var klartext = new TextEncoder().encode(JSON.stringify({ gueltigBis: gueltigBis, daten: daten }));
    return aesSchluessel(schluesselText, 'encrypt').then(function (schluessel) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, schluessel, klartext);
    }).then(function (verschluesselt) {
      return { iv: alsBase64Url(iv), inhalt: alsBase64Url(new Uint8Array(verschluesselt)), gueltigBis: gueltigBis };
    });
  };

  /* → Promise<daten>; Fehler mit ABGELAUFEN oder UNGUELTIG. Die Gültigkeit kommt aus dem verschlüsselten Teil. */
  GeraeteUebergabe.entschluesseln = function (eintrag, schluesselText, jetzt) {
    if (!eintrag || !eintrag.iv || !eintrag.inhalt) return Promise.reject(new Error(GeraeteUebergabe.UNGUELTIG));
    return aesSchluessel(schluesselText, 'decrypt').then(function (schluessel) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: ausBase64Url(eintrag.iv) }, schluessel, ausBase64Url(eintrag.inhalt));
    }).then(function (klartext) {
      return JSON.parse(new TextDecoder().decode(klartext));
    }, function () {
      throw new Error(GeraeteUebergabe.UNGUELTIG);
    }).then(function (paket) {
      if (jetzt > paket.gueltigBis) throw new Error(GeraeteUebergabe.ABGELAUFEN);
      return paket.daten;
    });
  };

  GeraeteUebergabe.adresse = function (seitenAdresse, kennung, schluesselText) {
    return seitenAdresse.split(/[?#]/)[0] + '?u=' + kennung + '#k=' + schluesselText;
  };

  GeraeteUebergabe.ausAdresse = function (abfrage, fragment) {
    var kennung = /[?&]u=([^&]+)/.exec(abfrage || ''), schluesselText = /^#k=([A-Za-z0-9_-]+)$/.exec(fragment || '');
    if (!kennung || !schluesselText) return null;
    if (!new RegExp('^[' + KENNUNG_ZEICHEN + ']{' + KENNUNG_LAENGE + '}$').test(kennung[1])) return null;
    return { kennung: kennung[1], schluessel: schluesselText[1] };
  };

  GeraeteUebergabe.gueltigBisText = function (gueltigBis, jetzt) {
    var bis = new Date(gueltigBis), heute = new Date(jetzt);
    function zweistellig(zahl) { return (zahl < 10 ? '0' : '') + zahl; }
    var gleicherTag = bis.toDateString() === heute.toDateString();
    return 'gültig bis ' + (gleicherTag ? '' : 'morgen ') + zweistellig(bis.getHours()) + ':' + zweistellig(bis.getMinutes());
  };

  return GeraeteUebergabe;
});

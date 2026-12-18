const test = require('node:test');
const assert = require('node:assert');
const RudelCheckImport = require('../src/domain/RudelCheckImport.js');

test('Adresse von RudelCheck: lokal der Entwicklungsserver, sonst die echte App', () => {
  assert.strictEqual(RudelCheckImport.rudelCheckAdresse('unihockey-am-greifensee.github.io'), 'https://rudelcheck.grizzlys.club');
  assert.strictEqual(RudelCheckImport.rudelCheckAdresse('localhost'), 'http://localhost:5199');
  assert.strictEqual(RudelCheckImport.rudelCheckAdresse('127.0.0.1'), 'http://localhost:5199');
});

test('Adressen für Verbinden, Termine und Spieler', () => {
  const rc = 'https://rudelcheck.grizzlys.club';
  assert.strictEqual(RudelCheckImport.verbindenAdresse(rc), 'https://rudelcheck.grizzlys.club/#/turniergenerator-verbinden');
  assert.strictEqual(RudelCheckImport.termineAdresse(rc), 'https://rudelcheck.grizzlys.club/api/turniergenerator/termine');
  assert.strictEqual(RudelCheckImport.spielerAdresse(rc), 'https://rudelcheck.grizzlys.club/api/turniergenerator/spieler');
});

test('Zugang nur aus einer Nachricht von RudelCheck mit passendem Inhalt', () => {
  const rc = 'https://rudelcheck.grizzlys.club';
  const daten = { typ: 'rudelcheck-zugang', zugang: 'abc.def.ghi', gueltigBis: '2026-12-17T18:00:00.000Z' };
  assert.deepStrictEqual(RudelCheckImport.zugangAusNachricht(rc, daten, rc), { zugang: 'abc.def.ghi', gueltigBis: '2026-12-17T18:00:00.000Z' });
  assert.strictEqual(RudelCheckImport.zugangAusNachricht('https://boese.example', daten, rc), null);
  assert.strictEqual(RudelCheckImport.zugangAusNachricht(rc, { ...daten, typ: 'anderes' }, rc), null);
  assert.strictEqual(RudelCheckImport.zugangAusNachricht(rc, { ...daten, zugang: '' }, rc), null);
  assert.strictEqual(RudelCheckImport.zugangAusNachricht(rc, null, rc), null);
});

test('Zugang gilt bis kurz vor dem Ablauf', () => {
  const zugang = { zugang: 'a.b.c', gueltigBis: '2026-12-17T18:00:00.000Z' };
  assert.strictEqual(RudelCheckImport.zugangGueltig(zugang, Date.parse('2026-12-17T17:00:00.000Z')), true);
  assert.strictEqual(RudelCheckImport.zugangGueltig(zugang, Date.parse('2026-12-17T17:59:30.000Z')), false);
  assert.strictEqual(RudelCheckImport.zugangGueltig(null, 0), false);
  assert.strictEqual(RudelCheckImport.zugangGueltig({ zugang: 'a', gueltigBis: 'kaputt' }, 0), false);
});

test('Beschriftung eines Eintrags mit Wochentag, Datum, Zeit, Titel und Zusagen', () => {
  assert.strictEqual(
    RudelCheckImport.eintragBeschriftung({ art: 'termin', id: '1', titel: 'U11 Training', datum: '2026-12-19', zeit: '10:00', zugesagt: 12 }),
    'Sa 19.12. 10:00 · U11 Training · 12 zugesagt'
  );
  assert.strictEqual(
    RudelCheckImport.eintragBeschriftung({ art: 'event', id: '2', titel: 'Camp', datum: '2026-12-21', zeit: null, zugesagt: 1 }),
    'Mo 21.12. · Camp · 1 zugesagt'
  );
});

test('Auswahl für den Abruf aus den angekreuzten Schlüsseln, in der Reihenfolge der Liste', () => {
  const eintraege = [
    { art: 'termin', id: '7', titel: 'A', datum: '2026-12-19', zeit: null, zugesagt: 3 },
    { art: 'event', id: '7', titel: 'B', datum: '2026-12-20', zeit: null, zugesagt: 4 },
    { art: 'termin', id: '9', titel: 'C', datum: '2026-12-21', zeit: null, zugesagt: 5 }
  ];
  assert.strictEqual(RudelCheckImport.schluessel(eintraege[1]), 'event:7');
  assert.deepStrictEqual(RudelCheckImport.auswahl(eintraege, ['termin:9', 'event:7', 'termin:99']),
    [{ art: 'event', id: '7' }, { art: 'termin', id: '9' }]);
});

test('Spieler aus der Antwort werden mit Vor- und Nachname und Torhüter übernommen', () => {
  const ergebnis = RudelCheckImport.spielerUebernehmen([], {
    titel: 'Training U11',
    spieler: [
      { vorname: 'Anna', nachname: 'Meier', torhueter: false },
      { vorname: 'Ben', nachname: 'Huber', torhueter: true }
    ]
  });
  assert.strictEqual(ergebnis.neu, 2);
  assert.strictEqual(ergebnis.doppelt, 0);
  assert.deepStrictEqual(ergebnis.liste, [
    { id: 's1', name: 'Anna Meier', staerke: null, duell: null, torhueter: false, team: null, fotoId: null },
    { id: 's2', name: 'Ben Huber', staerke: null, duell: null, torhueter: true, team: null, fotoId: null }
  ]);
});

test('Bereits erfasste Spieler bleiben unverändert, gleiche Namen kommen nicht doppelt', () => {
  const vorhanden = [{ id: 's4', name: 'anna meier', staerke: 5, duell: null, torhueter: false, team: 1 }];
  const ergebnis = RudelCheckImport.spielerUebernehmen(vorhanden, {
    spieler: [
      { vorname: 'Anna', nachname: 'Meier' },
      { vorname: 'Mia', nachname: '' }
    ]
  });
  assert.strictEqual(ergebnis.neu, 1);
  assert.strictEqual(ergebnis.doppelt, 1);
  assert.strictEqual(ergebnis.liste.length, 2);
  assert.strictEqual(ergebnis.liste[0], vorhanden[0]);
  assert.deepStrictEqual(ergebnis.liste[1], { id: 's5', name: 'Mia', staerke: null, duell: null, torhueter: false, team: null, fotoId: null });
});

test('Leere oder kaputte Antwort ergibt keine neuen Spieler', () => {
  assert.strictEqual(RudelCheckImport.spielerUebernehmen([], null).neu, 0);
  assert.strictEqual(RudelCheckImport.spielerUebernehmen([], { spieler: 'x' }).neu, 0);
  assert.strictEqual(RudelCheckImport.spielerUebernehmen([], { spieler: [{ vorname: ' ', nachname: '' }] }).neu, 0);
});

test('Meldung nach der Übernahme nennt Titel, neue und doppelte Spieler', () => {
  assert.strictEqual(RudelCheckImport.meldungNachUebernahme('U11 Training 19.12.2026', { neu: 12, doppelt: 0 }),
    '12 Spieler aus RudelCheck übernommen (U11 Training 19.12.2026).');
  assert.strictEqual(RudelCheckImport.meldungNachUebernahme('Turnier', { neu: 1, doppelt: 2 }),
    '1 Spieler aus RudelCheck übernommen (Turnier). 2 waren schon erfasst.');
  assert.strictEqual(RudelCheckImport.meldungNachUebernahme('', { neu: 0, doppelt: 0 }),
    'In RudelCheck hat noch niemand zugesagt.');
});

test('Fehlermeldung nach Antwort der Schnittstelle', () => {
  assert.strictEqual(RudelCheckImport.fehlerText(401), 'Die Verbindung zu RudelCheck ist abgelaufen. Bitte nochmals «Mit RudelCheck verbinden» tippen.');
  assert.strictEqual(RudelCheckImport.fehlerText(403), 'Du hast kein Trainer-Konto in RudelCheck.');
  assert.strictEqual(RudelCheckImport.fehlerText(404), 'Ein Termin oder Event gibt es nicht mehr oder ist für dich nicht freigegeben.');
  assert.strictEqual(RudelCheckImport.fehlerText(500), 'Die Daten konnten nicht aus RudelCheck geladen werden. Bitte später nochmals versuchen.');
  assert.strictEqual(RudelCheckImport.fehlerText(null), 'Keine Verbindung zu RudelCheck. Bitte später nochmals versuchen.');
});

test('auswahlUmschalten: ankreuzen hängt an, abwählen entfernt, nichts doppelt', () => {
  assert.deepStrictEqual(RudelCheckImport.auswahlUmschalten(['termin:1'], 'event:2', true), ['termin:1', 'event:2']);
  assert.deepStrictEqual(RudelCheckImport.auswahlUmschalten(['termin:1', 'event:2'], 'termin:1', false), ['event:2']);
  assert.deepStrictEqual(RudelCheckImport.auswahlUmschalten(['termin:1'], 'termin:1', true), ['termin:1']);
});

test('FENSTER_BLOCKIERT nennt die Abhilfe', () => {
  assert.strictEqual(RudelCheckImport.FENSTER_BLOCKIERT, 'Das Fenster von RudelCheck wurde blockiert. Bitte Pop-ups für diese Seite erlauben.');
});

test('Foto-Id aus RudelCheck kommt mit, auch zu schon erfassten Spielern ohne Foto', () => {
  const vorhanden = [{ id: 's1', name: 'Anna Meier', staerke: 4, duell: null, torhueter: false, team: 2, fotoId: null }];
  const ergebnis = RudelCheckImport.spielerUebernehmen(vorhanden, {
    spieler: [
      { vorname: 'Anna', nachname: 'Meier', torhueter: false, fotoId: 'f1' },
      { vorname: 'Ben', nachname: 'Huber', torhueter: false, fotoId: 'f2' }
    ]
  });
  assert.deepStrictEqual(ergebnis.liste[0], { id: 's1', name: 'Anna Meier', staerke: 4, duell: null, torhueter: false, team: 2, fotoId: 'f1' });
  assert.strictEqual(vorhanden[0].fotoId, null, 'Original bleibt unverändert');
  assert.strictEqual(ergebnis.liste[1].fotoId, 'f2');
  assert.strictEqual(ergebnis.doppelt, 1);
});

test('Foto-Adresse', () => {
  assert.strictEqual(RudelCheckImport.fotoAdresse('https://rudelcheck.grizzlys.club', 'ab_1'),
    'https://rudelcheck.grizzlys.club/api/turniergenerator/foto/ab_1');
});

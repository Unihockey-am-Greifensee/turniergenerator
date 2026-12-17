const test = require('node:test');
const assert = require('node:assert');
const RudelCheckImport = require('../src/domain/RudelCheckImport.js');

test('Token aus dem Hash #rc=… lesen', () => {
  assert.strictEqual(RudelCheckImport.tokenAusHash('#rc=abc.123.XyZ_-'), 'abc.123.XyZ_-');
  assert.strictEqual(RudelCheckImport.tokenAusHash('#rc=a%2Eb'), 'a.b');
});

test('Ohne #rc= gibt es kein Token, auch nicht beim geteilten Turnier-Hash #s=', () => {
  assert.strictEqual(RudelCheckImport.tokenAusHash(''), null);
  assert.strictEqual(RudelCheckImport.tokenAusHash('#s=eyJ2IjoxfQ'), null);
  assert.strictEqual(RudelCheckImport.tokenAusHash('#rc='), null);
  assert.strictEqual(RudelCheckImport.tokenAusHash(null), null);
});

test('Abrufadresse zeigt auf die RudelCheck-Schnittstelle', () => {
  assert.strictEqual(
    RudelCheckImport.abrufAdresse('a.b/c'),
    'https://rudelcheck.grizzlys.club/api/turniergenerator/a.b%2Fc'
  );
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
    { id: 's1', name: 'Anna Meier', staerke: null, duell: null, torhueter: false, team: null },
    { id: 's2', name: 'Ben Huber', staerke: null, duell: null, torhueter: true, team: null }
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
  assert.deepStrictEqual(ergebnis.liste[1], { id: 's5', name: 'Mia', staerke: null, duell: null, torhueter: false, team: null });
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
  assert.strictEqual(RudelCheckImport.fehlerText(410), 'Der Link aus RudelCheck ist abgelaufen. Bitte in RudelCheck nochmals «An Turniergenerator senden» tippen.');
  assert.strictEqual(RudelCheckImport.fehlerText(404), 'Der Link aus RudelCheck stimmt nicht oder der Termin ist gelöscht.');
  assert.strictEqual(RudelCheckImport.fehlerText(500), 'Die Spieler konnten nicht aus RudelCheck geladen werden. Bitte später nochmals versuchen.');
  assert.strictEqual(RudelCheckImport.fehlerText(null), 'Keine Verbindung zu RudelCheck. Bitte später nochmals versuchen.');
});

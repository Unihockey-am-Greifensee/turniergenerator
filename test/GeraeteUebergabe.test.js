const test = require('node:test');
const assert = require('node:assert');
const GeraeteUebergabe = require('../src/domain/GeraeteUebergabe.js');

const STUNDE = 60 * 60 * 1000;

function beispielZustand() {
  return {
    name: 'Grizzlys-Cup', spielerModus: 'duell',
    spieler: [
      { id: 's1', name: 'Anna Meier', staerke: null, duell: 4.2, torhueter: false, team: 0, fotoId: 'p-17' },
      { id: 's2', name: 'Ben Keller', staerke: null, duell: null, torhueter: true, team: null, fotoId: null }
    ],
    duell: { ids: ['s1', 's2'], antworten: [['s1', 's2']], getippt: [] },
    numTeams: 4, teamNames: ['Gelb', 'Blau', 'Grün', 'Durchsichtig'], teamGroups: ['A', 'B', 'A', 'B'],
    numGroups: 1, numFields: 2, namingScheme: 'colors', scheduleMode: 'time', start: '17:15', end: '18:25',
    matchDuration: 10, breakDuration: 3, breakBeforeKO: 5, midBreakEnabled: false, breakMidway: 10,
    playSemis: true, playFinal: true, playThird: true,
    generated: true, tournamentId: 'abc123',
    matches: [{ id: 'm1', type: 'group', home: 0, away: 1, time: 1035, field: 1, homeScore: 3, awayScore: 1, penaltyWinner: null }],
    editing: false, ansicht: 'spieler', rudelCheckTermine: [{ id: 'x' }], rudelCheckLaedt: true
  };
}

test('Kennung: 8 gut lesbare Zeichen aus den Zufallsbytes', () => {
  const kennung = GeraeteUebergabe.kennung(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]));
  assert.strictEqual(kennung.length, 8);
  assert.match(kennung, /^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/);
  assert.notStrictEqual(kennung, GeraeteUebergabe.kennung(new Uint8Array([9, 1, 2, 3, 4, 5, 6, 7])));
});

test('Schlüssel: 16 Zufallsbytes als URL-sicherer Text', () => {
  const schluessel = GeraeteUebergabe.schluessel(new Uint8Array(16).fill(255));
  assert.match(schluessel, /^[A-Za-z0-9_-]{22}$/);
});

test('ausZustand nimmt volle Namen, Einstufung und Vergleichsstand mit, aber keine Resultate und nichts Flüchtiges', () => {
  const daten = GeraeteUebergabe.ausZustand(beispielZustand());
  assert.strictEqual(daten.spieler[0].name, 'Anna Meier');
  assert.strictEqual(daten.spieler[0].duell, 4.2);
  assert.strictEqual(daten.spieler[0].fotoId, 'p-17');
  assert.deepStrictEqual(daten.duell, { ids: ['s1', 's2'], antworten: [['s1', 's2']], getippt: [] });
  assert.strictEqual(daten.tournamentId, 'abc123');
  assert.strictEqual(daten.matches[0].homeScore, undefined);
  assert.strictEqual(daten.matches[0].home, 0);
  assert.strictEqual(daten.editing, undefined);
  assert.strictEqual(daten.rudelCheckTermine, undefined);
});

test('inZustand übernimmt alles und öffnet die Bearbeitung', () => {
  const ziel = { name: '', spieler: [], duell: null, editing: false, ansicht: null, matches: [], generated: false };
  GeraeteUebergabe.inZustand(ziel, GeraeteUebergabe.ausZustand(beispielZustand()));
  assert.strictEqual(ziel.name, 'Grizzlys-Cup');
  assert.strictEqual(ziel.spieler.length, 2);
  assert.strictEqual(ziel.spieler[1].torhueter, true);
  assert.strictEqual(ziel.spieler[1].fotoId, null);
  assert.strictEqual(ziel.tournamentId, 'abc123');
  assert.strictEqual(ziel.matches[0].homeScore, null);
  assert.strictEqual(ziel.editing, true);
  assert.strictEqual(ziel.ansicht, 'spieler');
});

test('inZustand ergänzt Felder, die Firebase weglässt', () => {
  const ziel = {};
  const daten = GeraeteUebergabe.ausZustand(beispielZustand());
  delete daten.duell; delete daten.tournamentId; delete daten.matches;
  daten.spieler = [{ id: 's1', name: 'Anna' }];
  GeraeteUebergabe.inZustand(ziel, daten);
  assert.strictEqual(ziel.duell, null);
  assert.strictEqual(ziel.tournamentId, null);
  assert.deepStrictEqual(ziel.matches, []);
  assert.deepStrictEqual(ziel.spieler[0], { id: 's1', name: 'Anna', staerke: null, duell: null, torhueter: false, team: null, fotoId: null });
});

test('verschlüsseln und entschlüsseln ergibt dieselben Daten, ohne Klartext im Eintrag', async () => {
  const schluessel = GeraeteUebergabe.schluessel(new Uint8Array(16).fill(7));
  const daten = GeraeteUebergabe.ausZustand(beispielZustand());
  const eintrag = await GeraeteUebergabe.verschluesseln(daten, schluessel, 1000);
  assert.strictEqual(eintrag.gueltigBis, 1000 + 24 * STUNDE);
  assert.ok(!JSON.stringify(eintrag).includes('Anna'));
  assert.deepStrictEqual(await GeraeteUebergabe.entschluesseln(eintrag, schluessel, 2000), daten);
});

test('nach 24 Stunden ist die Übergabe abgelaufen', async () => {
  const schluessel = GeraeteUebergabe.schluessel(new Uint8Array(16).fill(7));
  const eintrag = await GeraeteUebergabe.verschluesseln({ name: 'x' }, schluessel, 0);
  await assert.rejects(GeraeteUebergabe.entschluesseln(eintrag, schluessel, 24 * STUNDE + 1), { message: GeraeteUebergabe.ABGELAUFEN });
});

test('falscher Schlüssel oder fehlender Eintrag gilt als ungültig', async () => {
  const eintrag = await GeraeteUebergabe.verschluesseln({ name: 'x' }, GeraeteUebergabe.schluessel(new Uint8Array(16).fill(7)), 0);
  await assert.rejects(GeraeteUebergabe.entschluesseln(eintrag, GeraeteUebergabe.schluessel(new Uint8Array(16).fill(8)), 1), { message: GeraeteUebergabe.UNGUELTIG });
  await assert.rejects(GeraeteUebergabe.entschluesseln(null, 'abc', 1), { message: GeraeteUebergabe.UNGUELTIG });
});

test('Adresse: Kennung in der Abfrage, Schlüssel nur im Fragment (geht nie an einen Server)', () => {
  const adresse = GeraeteUebergabe.adresse('https://x.github.io/turniergenerator/?t=alt#s=alt', 'k2m3n4p5', 'SCHLUESSEL_abc-123456789');
  assert.strictEqual(adresse, 'https://x.github.io/turniergenerator/?u=k2m3n4p5#k=SCHLUESSEL_abc-123456789');
});

test('ausAdresse liest Kennung und Schlüssel, sonst null', () => {
  assert.deepStrictEqual(GeraeteUebergabe.ausAdresse('?u=k2m3n4p5', '#k=abc_-1'), { kennung: 'k2m3n4p5', schluessel: 'abc_-1' });
  assert.strictEqual(GeraeteUebergabe.ausAdresse('?u=k2m3n4p5', ''), null);
  assert.strictEqual(GeraeteUebergabe.ausAdresse('?t=abc', '#k=abc'), null);
  assert.strictEqual(GeraeteUebergabe.ausAdresse('?u=../x', '#k=abc'), null);
});

test('gueltigBisText zeigt die Uhrzeit, am Folgetag mit «morgen»', () => {
  const jetzt = new Date(2026, 11, 18, 9, 30).getTime();
  assert.strictEqual(GeraeteUebergabe.gueltigBisText(new Date(2026, 11, 18, 23, 5).getTime(), jetzt), 'gültig bis 23:05');
  assert.strictEqual(GeraeteUebergabe.gueltigBisText(new Date(2026, 11, 19, 9, 30).getTime(), jetzt), 'gültig bis morgen 09:30');
});

test('Meldungen für die Oberfläche sind vorhanden und verschieden', () => {
  const meldungen = [GeraeteUebergabe.ABGELAUFEN, GeraeteUebergabe.UNGUELTIG, GeraeteUebergabe.SPEICHERN_FEHLGESCHLAGEN];
  meldungen.forEach((text) => assert.ok(typeof text === 'string' && text.length > 10));
  assert.strictEqual(new Set(meldungen).size, 3);
});

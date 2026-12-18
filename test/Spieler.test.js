const test = require('node:test');
const assert = require('node:assert');
const Spieler = require('../src/domain/Spieler.js');

test('Zeile mit Name und Stärke', () => {
  const s = Spieler.ausZeile('Anna, 4', 's1');
  assert.deepStrictEqual(s, { id: 's1', name: 'Anna', staerke: 4, duell: null, torhueter: false, team: null, fotoId: null });
});

test('Zeile mit Nachname, Stärke und Torhüter', () => {
  const s = Spieler.ausZeile('Anna Meier 3 TW', 's2');
  assert.strictEqual(s.name, 'Anna Meier');
  assert.strictEqual(s.staerke, 3);
  assert.strictEqual(s.torhueter, true);
});

test('Trennzeichen Semikolon und Tab, Stärke als 4/5', () => {
  assert.strictEqual(Spieler.ausZeile('Ben;2', 'a').staerke, 2);
  assert.strictEqual(Spieler.ausZeile('Ben\t5', 'a').staerke, 5);
  assert.strictEqual(Spieler.ausZeile('Ben 4/5', 'a').staerke, 4);
});

test('Ohne Stärke bleibt sie leer, Name mit Zahl im Namen bleibt', () => {
  const s = Spieler.ausZeile('Luca', 'a');
  assert.strictEqual(s.staerke, null);
  assert.strictEqual(Spieler.ausZeile('Luca 2. Mannschaft', 'a').name, 'Luca 2. Mannschaft');
});

test('Aufzählungszeichen und Nummerierung werden entfernt', () => {
  assert.strictEqual(Spieler.ausZeile('- Mia 3', 'a').name, 'Mia');
  assert.strictEqual(Spieler.ausZeile('12. Noah', 'a').name, 'Noah');
  assert.strictEqual(Spieler.ausZeile('• Noah 2 Torhüter', 'a').torhueter, true);
});

test('Leere Zeilen und Stärke ausserhalb 1–5 werden nicht zur Stärke', () => {
  assert.strictEqual(Spieler.ausZeile('   ', 'a'), null);
  assert.strictEqual(Spieler.ausZeile('Tim 7', 'a').staerke, null);
  assert.strictEqual(Spieler.ausZeile('Tim 7', 'a').name, 'Tim 7');
});

test('ausText liest mehrere Zeilen und vergibt fortlaufende Ids', () => {
  const liste = Spieler.ausText('Anna 4\n\nBen 2 TW\r\nCleo', 3);
  assert.deepStrictEqual(liste.map(s => s.id), ['s3', 's4', 's5']);
  assert.deepStrictEqual(liste.map(s => s.name), ['Anna', 'Ben', 'Cleo']);
});

test('Gewicht: nur Stärke, nur Duell, beides gemittelt, nichts = 3', () => {
  assert.strictEqual(Spieler.gewicht({ staerke: 4, duell: null }), 4);
  assert.strictEqual(Spieler.gewicht({ staerke: null, duell: 2 }), 2);
  assert.strictEqual(Spieler.gewicht({ staerke: 5, duell: 3 }), 4);
  assert.strictEqual(Spieler.gewicht({ staerke: null, duell: null }), 3);
});

test('Nächste Nummer: größte vorhandene Id + 1, bei leerer Liste 1', () => {
  assert.strictEqual(Spieler.naechsteNummer([]), 1);
  assert.strictEqual(Spieler.naechsteNummer([{ id: 's2' }, { id: 's7' }, { id: 's3' }]), 8);
});

test('Zum Teilen gespeichert werden nur Name, Torhüter und Team, nie Stärke oder Duell', () => {
  const s = { id: 's1', name: 'Anna', staerke: 5, duell: 4.5, torhueter: true, team: 2 };
  assert.deepStrictEqual(Spieler.zumTeilen(s), { id: 's1', name: 'Anna', torhueter: true, team: 2 });
});

test('Aus dem Gespeicherten: fehlende Felder werden zu null/false', () => {
  assert.deepStrictEqual(Spieler.ausGespeichert({ id: 's1', name: 'Anna' }),
    { id: 's1', name: 'Anna', staerke: null, duell: null, torhueter: false, team: null, fotoId: null });
  assert.strictEqual(Spieler.ausGespeichert({ id: 's1', name: 'A', team: 0 }).team, 0);
});

function mitNamen(...namen) {
  return namen.map((name, i) => Spieler.neu('s' + (i + 1), name, null, false));
}

test('Kurzname: Vorname plus erster Buchstabe des Nachnamens', () => {
  const kurz = Spieler.kurznamen(mitNamen('Anna Meier', 'Ben Keller'));
  assert.deepStrictEqual(kurz, { s1: 'Anna M.', s2: 'Ben K.' });
});

test('Kurzname: gleicher Vorname und gleicher Anfangsbuchstabe verlängert, bis es reicht', () => {
  const kurz = Spieler.kurznamen(mitNamen('Anna Meier', 'Anna Müller', 'Anna Muster', 'Ben Keller'));
  assert.deepStrictEqual(kurz, { s1: 'Anna Me.', s2: 'Anna Mü.', s3: 'Anna Mu.', s4: 'Ben K.' });
});

test('Kurzname: nur wer verwechselt werden kann, bekommt mehr Buchstaben', () => {
  const kurz = Spieler.kurznamen(mitNamen('Anna Meier', 'Anna Müller', 'Anna Berger'));
  assert.strictEqual(kurz.s3, 'Anna B.');
  assert.strictEqual(kurz.s1, 'Anna Me.');
});

test('Kurzname: Gross-/Kleinschreibung zählt nicht, Vorname allein bleibt', () => {
  const kurz = Spieler.kurznamen(mitNamen('anna meier', 'Anna Maurer', 'Cleo'));
  assert.strictEqual(kurz.s1, 'anna me.');
  assert.strictEqual(kurz.s2, 'Anna Ma.');
  assert.strictEqual(kurz.s3, 'Cleo');
});

test('Kurzname: ist ein Nachname Anfang des anderen, wird voll ausgeschrieben', () => {
  const kurz = Spieler.kurznamen(mitNamen('Ben Huber', 'Ben Hubert'));
  assert.deepStrictEqual(kurz, { s1: 'Ben Huber', s2: 'Ben Hubert' });
});

test('Kurzname: Nachname aus mehreren Wörtern', () => {
  assert.strictEqual(Spieler.kurznamen(mitNamen('Anna von Arx')).s1, 'Anna v.');
});

test('Zum Teilen wird der Kurzname verwendet, nicht der volle Name', () => {
  const s = Spieler.neu('s1', 'Anna Meier', 4, false);
  assert.strictEqual(Spieler.zumTeilen(s, 'Anna M.').name, 'Anna M.');
});

test('Für den Modus Kategorie zählt nur die Stärke, für Duell nur die Duell-Wertung', () => {
  const s = { id: 's1', name: 'A', staerke: 5, duell: 1, torhueter: false, team: null };
  assert.strictEqual(Spieler.gewicht(Spieler.fuerModus(s, 'kategorie')), 5);
  assert.strictEqual(Spieler.gewicht(Spieler.fuerModus(s, 'duell')), 1);
  assert.strictEqual(s.duell, 1, 'Original bleibt unverändert');
});

test('Initialen für Spieler ohne Foto', () => {
  assert.strictEqual(Spieler.initialen('Anna Meier'), 'AM');
  assert.strictEqual(Spieler.initialen('  mia  '), 'M');
  assert.strictEqual(Spieler.initialen('Anna Maria von Meier'), 'AM');
  assert.strictEqual(Spieler.initialen(''), '?');
});

test('Foto-Id bleibt auf dem Gerät: nicht im geteilten Turnier', () => {
  const s = { id: 's1', name: 'Anna', staerke: null, duell: null, torhueter: false, team: 1, fotoId: 'f1' };
  assert.strictEqual('fotoId' in Spieler.zumTeilen(s), false);
});

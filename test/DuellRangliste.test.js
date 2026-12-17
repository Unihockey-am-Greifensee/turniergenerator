const test = require('node:test');
const assert = require('node:assert');
const DuellRangliste = require('../src/domain/DuellRangliste.js');

// Simuliert einen Turnierleiter, der nach einer festen Stärke entscheidet.
function spieleDurch(ids, staerkeVon) {
  let rangliste = new DuellRangliste(ids, []);
  let duelle = 0;
  while (!rangliste.istFertig()) {
    const d = rangliste.naechstesDuell();
    rangliste = rangliste.antworte(staerkeVon[d.a] > staerkeVon[d.b]);
    duelle++;
  }
  return { rangliste, duelle };
}

test('Ein Spieler oder keiner ist sofort fertig', () => {
  assert.strictEqual(new DuellRangliste([], []).istFertig(), true);
  const r = new DuellRangliste(['a'], []);
  assert.strictEqual(r.istFertig(), true);
  assert.deepStrictEqual(r.rangfolge(), ['a']);
});

test('Zwei Spieler: ein Duell genügt', () => {
  const r = new DuellRangliste(['a', 'b'], []);
  assert.deepStrictEqual(r.naechstesDuell(), { a: 'b', b: 'a' });
  const fertig = r.antworte(true);
  assert.strictEqual(fertig.istFertig(), true);
  assert.deepStrictEqual(fertig.rangfolge(), ['b', 'a']);
});

test('Rangfolge stimmt mit der Stärke überein, weniger Duelle als alle Paare', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p'];
  const staerke = {};
  ids.forEach((id, i) => { staerke[id] = (i * 7) % 16; });
  const { rangliste, duelle } = spieleDurch(ids, staerke);
  const erwartet = ids.slice().sort((x, y) => staerke[y] - staerke[x]);
  assert.deepStrictEqual(rangliste.rangfolge(), erwartet);
  assert.ok(duelle <= rangliste.hoechstzahlDuelle());
  assert.ok(duelle < (16 * 15) / 2);
});

test('Rückgängig nimmt die letzte Antwort zurück', () => {
  let r = new DuellRangliste(['a', 'b', 'c'], []);
  const erstes = r.naechstesDuell();
  r = r.antworte(true);
  assert.strictEqual(r.anzahlAntworten(), 1);
  r = r.rueckgaengig();
  assert.strictEqual(r.anzahlAntworten(), 0);
  assert.deepStrictEqual(r.naechstesDuell(), erstes);
});

test('Rückgängig ohne Antworten ändert nichts', () => {
  const r = new DuellRangliste(['a', 'b'], []);
  assert.strictEqual(r.rueckgaengig().anzahlAntworten(), 0);
});

test('Punkte: bester 5, schlechtester 1, gleichmässig dazwischen', () => {
  const { rangliste } = spieleDurch(['a', 'b', 'c'], { a: 3, b: 2, c: 1 });
  assert.deepStrictEqual(rangliste.punkte(), { a: 5, b: 3, c: 1 });
});

test('Punkte bei einem einzigen Spieler: 3', () => {
  assert.deepStrictEqual(new DuellRangliste(['a'], []).punkte(), { a: 3 });
});

test('Antworten lassen sich speichern und wieder einspielen', () => {
  let r = new DuellRangliste(['a', 'b', 'c', 'd'], []);
  r = r.antworte(true).antworte(false);
  const wieder = new DuellRangliste(['a', 'b', 'c', 'd'], r.antworten());
  assert.deepStrictEqual(wieder.naechstesDuell(), r.naechstesDuell());
});

test('Höchstzahl der Duelle: n=1 → 0, n=2 → 1, n=4 → 1+2+2', () => {
  assert.strictEqual(new DuellRangliste(['a'], []).hoechstzahlDuelle(), 0);
  assert.strictEqual(new DuellRangliste(['a', 'b'], []).hoechstzahlDuelle(), 1);
  assert.strictEqual(new DuellRangliste(['a', 'b', 'c', 'd'], []).hoechstzahlDuelle(), 5);
});

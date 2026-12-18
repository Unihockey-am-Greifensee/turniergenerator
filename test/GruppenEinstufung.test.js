const test = require('node:test');
const assert = require('node:assert');
const GruppenEinstufung = require('../src/domain/GruppenEinstufung.js');

function ids(anzahl) {
  return Array.from({ length: anzahl }, (_, i) => 's' + i);
}

// Simuliert einen Turnierleiter, der jede Gruppe nach einer festen Stärke ordnet.
function spieleDurch(spielerIds, staerkeVon) {
  let einstufung = new GruppenEinstufung(spielerIds, []);
  let bildschirme = 0;
  while (!einstufung.istFertig()) {
    const gruppe = einstufung.naechsteGruppe();
    einstufung = einstufung.antworte(gruppe.slice().sort((a, b) => staerkeVon[b] - staerkeVon[a]));
    bildschirme++;
  }
  return { einstufung, bildschirme };
}

test('Gruppengrössen: höchstens 4, möglichst gleich gross', () => {
  assert.deepStrictEqual(GruppenEinstufung.gruppenGroessen(4), [4]);
  assert.deepStrictEqual(GruppenEinstufung.gruppenGroessen(5), [3, 2]);
  assert.deepStrictEqual(GruppenEinstufung.gruppenGroessen(9), [3, 3, 3]);
  assert.deepStrictEqual(GruppenEinstufung.gruppenGroessen(21), [4, 4, 4, 3, 3, 3]);
  assert.deepStrictEqual(GruppenEinstufung.gruppenGroessen(24), [4, 4, 4, 4, 4, 4]);
});

test('Runden: eine bis 4 Spieler, drei bis 12, sonst vier', () => {
  assert.strictEqual(GruppenEinstufung.anzahlRunden(4), 1);
  assert.strictEqual(GruppenEinstufung.anzahlRunden(5), 3);
  assert.strictEqual(GruppenEinstufung.anzahlRunden(12), 3);
  assert.strictEqual(GruppenEinstufung.anzahlRunden(13), 4);
});

test('Ein Spieler oder keiner ist sofort fertig', () => {
  assert.strictEqual(new GruppenEinstufung([], []).istFertig(), true);
  const einer = new GruppenEinstufung(['a'], []);
  assert.strictEqual(einer.istFertig(), true);
  assert.deepStrictEqual(einer.punkte(), { a: 3 });
});

test('Bis 4 Spieler genügt ein Bildschirm', () => {
  const { einstufung, bildschirme } = spieleDurch(['a', 'b', 'c'], { a: 1, b: 3, c: 2 });
  assert.strictEqual(bildschirme, 1);
  assert.deepStrictEqual(einstufung.rangfolge(), ['b', 'c', 'a']);
  assert.deepStrictEqual(einstufung.punkte(), { b: 5, c: 3, a: 1 });
});

test('Erste Runde verteilt die Liste reihum, damit Nachbarn nicht zusammen sind', () => {
  const einstufung = new GruppenEinstufung(ids(8), []);
  assert.deepStrictEqual(einstufung.naechsteGruppe(), ['s0', 's2', 's4', 's6']);
});

test('24 Spieler: 24 Bildschirme, jeder höchstens eine Stufe daneben', () => {
  const spieler = ids(24);
  const staerke = {};
  spieler.forEach((id, i) => { staerke[id] = (i * 7) % 24; });
  const { einstufung, bildschirme } = spieleDurch(spieler, staerke);
  assert.strictEqual(bildschirme, 24);
  assert.strictEqual(einstufung.anzahlBildschirme(), 24);
  const wahr = spieler.slice().sort((a, b) => staerke[b] - staerke[a]);
  const punkte = einstufung.punkte();
  wahr.forEach((id, rang) => {
    const richtig = 5 - (4 * rang) / 23;
    assert.ok(Math.abs(punkte[id] - richtig) <= 1, id + ': ' + punkte[id] + ' statt ' + richtig);
  });
});

test('Spätere Runden setzen Spieler mit ähnlicher Wertung zusammen', () => {
  const spieler = ids(8);
  const staerke = {};
  spieler.forEach((id, i) => { staerke[id] = i; });
  let einstufung = new GruppenEinstufung(spieler, []);
  for (let i = 0; i < 2; i++) {
    einstufung = einstufung.antworte(einstufung.naechsteGruppe().slice().sort((a, b) => staerke[b] - staerke[a]));
  }
  assert.deepStrictEqual(einstufung.naechsteGruppe().slice().sort(), ['s5', 's6', 's7', 's4'].sort());
});

test('Antworten lassen sich speichern, einspielen und zurücknehmen', () => {
  let einstufung = new GruppenEinstufung(ids(8), []);
  const erste = einstufung.naechsteGruppe();
  einstufung = einstufung.antworte(erste);
  const wieder = new GruppenEinstufung(ids(8), einstufung.antworten());
  assert.deepStrictEqual(wieder.naechsteGruppe(), einstufung.naechsteGruppe());
  assert.strictEqual(einstufung.anzahlAntworten(), 1);
  assert.deepStrictEqual(einstufung.rueckgaengig().naechsteGruppe(), erste);
  assert.strictEqual(new GruppenEinstufung(ids(2), []).rueckgaengig().anzahlAntworten(), 0);
});

test('Fortschritt: Runde und Bildschirm', () => {
  let einstufung = new GruppenEinstufung(ids(8), []);
  assert.deepStrictEqual(einstufung.fortschritt(), { bildschirm: 1, bildschirme: 6, runde: 1, runden: 3 });
  einstufung = einstufung.antworte(einstufung.naechsteGruppe());
  einstufung = einstufung.antworte(einstufung.naechsteGruppe());
  assert.deepStrictEqual(einstufung.fortschritt(), { bildschirm: 3, bildschirme: 6, runde: 2, runden: 3 });
});

test('Antippen: Reihenfolge wächst, der Letzte kommt von selbst dazu', () => {
  const gruppe = ['a', 'b', 'c', 'd'];
  let getippt = GruppenEinstufung.antippen([], 'c', gruppe);
  assert.deepStrictEqual(getippt, ['c']);
  assert.deepStrictEqual(GruppenEinstufung.antippen(getippt, 'c', gruppe), ['c']);
  getippt = GruppenEinstufung.antippen(getippt, 'a', gruppe);
  assert.strictEqual(GruppenEinstufung.reihenfolgeKomplett(getippt, gruppe), false);
  getippt = GruppenEinstufung.antippen(getippt, 'd', gruppe);
  assert.deepStrictEqual(getippt, ['c', 'a', 'd', 'b']);
  assert.strictEqual(GruppenEinstufung.reihenfolgeKomplett(getippt, gruppe), true);
});

test('Letzten Tipp zurücknehmen', () => {
  assert.deepStrictEqual(GruppenEinstufung.letztenTippZuruecknehmen(['a', 'b']), ['a']);
  assert.deepStrictEqual(GruppenEinstufung.letztenTippZuruecknehmen([]), []);
});

test('Zwischenwertung: noch nicht Verglichene stehen in der Mitte und teilen sich die Punkte', () => {
  // 8 Spieler, Runde 1: Gruppe 1 = s0, s2, s4, s6. Nur sie ist geordnet.
  const einstufung = new GruppenEinstufung(ids(8), [['s0', 's2', 's4', 's6']]);
  const punkte = einstufung.punkte();
  assert.strictEqual(punkte.s0, 5);
  assert.strictEqual(punkte.s6, 1);
  ['s1', 's3', 's5', 's7'].forEach(id => {
    assert.ok(punkte[id] < punkte.s2 && punkte[id] > punkte.s4, id + ': ' + punkte[id]);
    assert.strictEqual(punkte[id], punkte.s1, 'gleiche Wertung, gleiche Punkte');
  });
});

test('Zwischenwertung gibt es ab dem ersten geordneten Bildschirm', () => {
  const leer = new GruppenEinstufung(ids(8), []);
  assert.strictEqual(leer.hatZwischenwertung(), false);
  assert.strictEqual(leer.antworte(leer.naechsteGruppe()).hatZwischenwertung(), true);
});

const test = require('node:test');
const assert = require('node:assert');
const TeamEinteilung = require('../src/domain/TeamEinteilung.js');

function spieler(n, gewichtVon, torhueterAb) {
  return Array.from({ length: n }, (_, i) => ({
    id: 's' + i, name: 'S' + i, staerke: gewichtVon(i), duell: null,
    torhueter: torhueterAb !== undefined && i >= n - torhueterAb, team: null
  }));
}
const ohneZufall = () => 0.5;

test('Jeder Spieler bekommt genau ein Team, Teamgrössen unterscheiden sich um höchstens 1', () => {
  const liste = spieler(14, i => (i % 5) + 1);
  const teams = TeamEinteilung.bilde(liste, 4, ohneZufall);
  assert.strictEqual(teams.length, 14);
  const anzahl = [0, 0, 0, 0];
  teams.forEach(t => { assert.ok(t >= 0 && t < 4); anzahl[t]++; });
  assert.ok(Math.max(...anzahl) - Math.min(...anzahl) <= 1);
});

test('Teams sind ausgewogen: Gewichtsunterschied klein', () => {
  const liste = spieler(16, i => (i % 5) + 1);
  const teams = TeamEinteilung.bilde(liste, 4, ohneZufall);
  const summen = TeamEinteilung.summen(liste, teams, 4).map(s => s.gewicht);
  assert.ok(Math.max(...summen) - Math.min(...summen) <= 1, summen.join(','));
});

test('Starke Spieler landen nicht alle im selben Team', () => {
  const liste = spieler(8, i => (i < 4 ? 5 : 1));
  const teams = TeamEinteilung.bilde(liste, 4, ohneZufall);
  const starkeProTeam = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) starkeProTeam[teams[i]]++;
  assert.deepStrictEqual(starkeProTeam, [1, 1, 1, 1]);
});

test('Torhüter werden auf die Teams verteilt (einer pro Team, wenn genug)', () => {
  const liste = spieler(12, i => (i % 5) + 1, 3);
  const teams = TeamEinteilung.bilde(liste, 3, ohneZufall);
  const summen = TeamEinteilung.summen(liste, teams, 3);
  assert.deepStrictEqual(summen.map(s => s.torhueter), [1, 1, 1]);
});

test('Mehr Torhüter als Teams: höchstens ein Unterschied von 1', () => {
  const liste = spieler(12, i => 3, 5);
  const teams = TeamEinteilung.bilde(liste, 3, ohneZufall);
  const t = TeamEinteilung.summen(liste, teams, 3).map(s => s.torhueter);
  assert.ok(Math.max(...t) - Math.min(...t) <= 1);
});

test('Weniger Spieler als Teams: kein Absturz', () => {
  const liste = spieler(2, () => 3);
  const teams = TeamEinteilung.bilde(liste, 4, ohneZufall);
  assert.strictEqual(teams.length, 2);
  assert.notStrictEqual(teams[0], teams[1]);
});

test('Leere Liste ergibt leere Einteilung', () => {
  assert.deepStrictEqual(TeamEinteilung.bilde([], 4, ohneZufall), []);
});

test('Gleicher Zufall ergibt gleiche Einteilung, anderer Zufall darf abweichen', () => {
  const liste = spieler(12, () => 3);
  const a = TeamEinteilung.bilde(liste, 3, () => 0.1);
  const b = TeamEinteilung.bilde(liste, 3, () => 0.1);
  assert.deepStrictEqual(a, b);
});

test('Summen zählen auch Spieler ohne Team nicht mit', () => {
  const liste = spieler(3, () => 2);
  const summen = TeamEinteilung.summen(liste, [0, 1, null], 2);
  assert.deepStrictEqual(summen.map(s => s.anzahl), [1, 1]);
});

test('einteilen schreibt die Teamnummer in jeden Spieler', () => {
  const liste = spieler(6, i => (i % 5) + 1);
  TeamEinteilung.einteilen(liste, 3, ohneZufall);
  liste.forEach(s => assert.ok(s.team >= 0 && s.team < 3));
});

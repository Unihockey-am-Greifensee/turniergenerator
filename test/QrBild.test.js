const test = require('node:test');
const assert = require('node:assert');
const QrBild = require('../src/domain/QrBild.js');

const ADRESSE = 'https://unihockey-am-greifensee.github.io/turniergenerator/?u=k2m3n4p5#k=AAAAAAAAAAAAAAAAAAAAAA';

test('matrix: quadratisch, mit den drei Suchmustern in den Ecken', () => {
  const matrix = QrBild.matrix(ADRESSE);
  const groesse = matrix.length;
  assert.ok(groesse >= 21 && groesse % 4 === 1);
  matrix.forEach((zeile) => assert.strictEqual(zeile.length, groesse));
  [[0, 0], [0, groesse - 7], [groesse - 7, 0]].forEach(([y, x]) => {
    assert.strictEqual(matrix[y][x], true);
    assert.strictEqual(matrix[y + 1][x + 1], false);
    assert.strictEqual(matrix[y + 3][x + 3], true);
  });
});

test('svg: ein Pfad mit Ruhezone von 4 Modulen, ohne Eingabetext im Bild', () => {
  const groesse = QrBild.matrix(ADRESSE).length;
  const svg = QrBild.svg(ADRESSE);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('viewBox="0 0 ' + (groesse + 8) + ' ' + (groesse + 8) + '"'));
  assert.strictEqual((svg.match(/<path/g) || []).length, 1);
  assert.ok(svg.includes('M4 4h7'));
  assert.ok(!svg.includes('k2m3n4p5'));
});

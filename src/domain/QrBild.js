/* Entity QrBild: Text (eine Adresse) → QR-Code als Matrix und als SVG. Die Kodierung macht die gebündelte
   MIT-Bibliothek `vendor/qrcode.min.js` (Fehlerkorrektur M), hier nur die Umrechnung fürs Bild.
   Funktioniert im Browser (window.QrBild, braucht window.QrCodeBibliothek) und in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../vendor/qrcode.min.js'));
  else root.QrBild = factory(root.QrCodeBibliothek);
})(typeof self !== 'undefined' ? self : this, function (QrCodeBibliothek) {
  var RUHEZONE = 4;

  function QrBild() {}

  /* → Zeilen mit true (dunkel) / false (hell). */
  QrBild.matrix = function (text) {
    var module = QrCodeBibliothek.create(text, { errorCorrectionLevel: 'M' }).modules;
    var zeilen = [];
    for (var y = 0; y < module.size; y++) {
      var zeile = [];
      for (var x = 0; x < module.size; x++) zeile.push(!!module.get(y, x));
      zeilen.push(zeile);
    }
    return zeilen;
  };

  /* Ein einziger Pfad, je Zeile zusammenhängende dunkle Module als ein Rechteck. */
  QrBild.svg = function (text) {
    var matrix = QrBild.matrix(text), seite = matrix.length + 2 * RUHEZONE, pfad = '';
    matrix.forEach(function (zeile, y) {
      for (var x = 0; x < zeile.length; x++) {
        if (!zeile[x]) continue;
        var start = x;
        while (x + 1 < zeile.length && zeile[x + 1]) x++;
        pfad += 'M' + (start + RUHEZONE) + ' ' + (y + RUHEZONE) + 'h' + (x - start + 1) + 'v1h-' + (x - start + 1) + 'z';
      }
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + seite + ' ' + seite + '" shape-rendering="crispEdges">' +
      '<rect width="' + seite + '" height="' + seite + '" fill="#fff"/><path fill="#000" d="' + pfad + '"/></svg>';
  };

  return QrBild;
});

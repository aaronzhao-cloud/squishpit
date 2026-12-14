// 五种典型画法 → 属性映射必须说得通：胖的肉、尖的狠、细的快、乱的废
window.__runTest = function () {
  function canvas(fn) {
    var c = document.createElement('canvas');
    c.width = 340;
    c.height = 340;
    var g = c.getContext('2d');
    g.fillStyle = g.strokeStyle = '#3f7bd6';
    g.lineJoin = 'round';
    g.lineCap = 'round';
    fn(g, 340);
    return c;
  }
  var A = window.__beast.analyze;

  var blob = A(canvas(function (g, S) {
    g.beginPath();
    g.ellipse(S / 2, S / 2, 104, 88, 0, 0, 6.283);
    g.fill();
  }));

  var spiky = A(canvas(function (g, S) {
    var c = S / 2;
    g.beginPath();
    for (var i = 0; i <= 26; i++) {
      var a = (i / 26) * Math.PI * 2 - Math.PI / 2;
      var r = i % 2 ? 62 : 112;
      i ? g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) : g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  }));

  var thin = A(canvas(function (g, S) {
    g.lineWidth = 8;
    g.beginPath();
    g.arc(S / 2, S / 2, 96, 0, 6.283);
    g.stroke();
  }));

  var scribble = A(canvas(function (g, S) {
    g.lineWidth = 6;
    for (var i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(60 + (i * 37) % 220, 60 + (i * 53) % 220);
      g.lineTo(90 + (i * 23) % 200, 100 + (i * 31) % 180);
      g.stroke();
    }
  }));

  var blank = A(canvas(function () {}));

  function pick(r) {
    return {
      grade: r.grade,
      hp: r.stats.hp,
      atk: r.stats.atk,
      armor: r.stats.armor,
      pierce: r.stats.pierce,
      spd: r.stats.spd,
      evade: r.stats.evade,
      pieces: r.pieces,
      spiky: Math.round(r.spiky * 100) / 100,
      thick: Math.round(r.thick * 100) / 100,
    };
  }

  return {
    blob: pick(blob),
    spiky: pick(spiky),
    thin: pick(thin),
    scribble: pick(scribble),
    blank: { empty: blank.empty, grade: blank.grade, px: blank.px },
  };
};
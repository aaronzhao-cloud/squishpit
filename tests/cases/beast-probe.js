// 探针：四种典型画法 → 属性，用来核对映射是否合理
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

  var blob = canvas(function (g, S) {
    g.beginPath();
    g.ellipse(S / 2, S / 2, 104, 88, 0, 0, 6.283);
    g.fill();
  });

  var spiky = canvas(function (g, S) {
    var c = S / 2;
    g.beginPath();
    for (var i = 0; i <= 26; i++) {
      var a = (i / 26) * Math.PI * 2 - Math.PI / 2;
      var r = i % 2 ? 62 : 112;
      var x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
    g.fill();
  });

  var thin = canvas(function (g, S) {
    g.lineWidth = 8;
    g.beginPath();
    g.arc(S / 2, S / 2, 96, 0, 6.283);
    g.stroke();
  });

  var small = canvas(function (g, S) {
    g.beginPath();
    g.ellipse(S / 2, S / 2, 34, 30, 0, 0, 6.283);
    g.fill();
  });

  var scribble = canvas(function (g, S) {
    g.lineWidth = 6;
    for (var i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(60 + (i * 37) % 220, 60 + (i * 53) % 220);
      g.lineTo(90 + (i * 23) % 200, 100 + (i * 31) % 180);
      g.stroke();
    }
  });

  var out = {};
  [['blob', blob], ['spiky', spiky], ['thin', thin], ['small', small], ['scribble', scribble]].forEach(function (p) {
    var r = A(p[1]);
    out[p[0]] = {
      grade: r.grade,
      hp: r.stats.hp,
      atk: r.stats.atk,
      armor: r.stats.armor,
      pierce: r.stats.pierce,
      spd: r.stats.spd,
      reach: r.stats.reach,
      evade: r.stats.evade,
      spiky: Math.round(r.spiky * 100) / 100,
      thick: Math.round(r.thick * 100) / 100,
      fill: Math.round(r.fill * 100) / 100,
      pieces: r.pieces,
    };
  });
  out.foes = window.__beast.FOES.map(function (f) { return { id: f.id, hp: f.hp, atk: f.atk }; });
  return out;
};
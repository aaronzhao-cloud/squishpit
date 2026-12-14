// 形状 → 属性：实心圆 / 尖刺星 / 细线 / 乱涂
window.__runTest = function () {
  function box(fn) {
    var c = document.createElement('canvas');
    c.width = 320;
    c.height = 320;
    var g = c.getContext('2d');
    g.fillStyle = '#a97cf0';
    g.strokeStyle = '#2b2724';
    g.lineJoin = 'round';
    g.lineCap = 'round';
    fn(g, 320);
    var b = window.__dbAnalyze(c);
    if (!b) return null;
    return {
      hp: b.stats.maxHp,
      atk: b.stats.atk,
      armor: b.stats.armor,
      pierce: b.stats.pierce,
      quality: b.quality,
      grade: b.grade,
      w: b.w,
      h: b.h,
      sprite: !!b.sprite,
    };
  }

  var blob = box(function (g, S) {
    g.beginPath();
    g.arc(S / 2, S / 2, S * 0.38, 0, Math.PI * 2);
    g.fill();
  });

  var star = box(function (g, S) {
    var cx = S / 2, cy = S / 2, R = S * 0.46, r = S * 0.17;
    g.beginPath();
    for (var i = 0; i < 24; i++) {
      var a = (i / 24) * Math.PI * 2 - Math.PI / 2;
      var rr = i % 2 ? r : R;
      var x = cx + Math.cos(a) * rr;
      var y = cy + Math.sin(a) * rr;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.fill();
  });

  var line = box(function (g, S) {
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(S * 0.5, S * 0.08);
    g.lineTo(S * 0.5, S * 0.92);
    g.stroke();
  });

  var scribble = box(function (g, S) {
    g.lineWidth = 5;
    g.beginPath();
    for (var i = 0; i < 26; i++) {
      g.moveTo(60 + (i % 6) * 36, 70 + (i % 5) * 40);
      g.lineTo(94 + (i % 6) * 36, 104 + (i % 5) * 40);
    }
    g.stroke();
  });

  return { blob: blob, star: star, line: line, scribble: scribble };
};
// 平衡：乱涂打不过 Chonk；认真设计的怪（大身体 + 一圈尖刺）三关都能过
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
    return window.__dbAnalyze(c);
  }

  var scribble = box(function (g, S) {
    g.lineWidth = 5;
    g.beginPath();
    for (var i = 0; i < 30; i++) {
      g.moveTo(50 + (i % 7) * 30, 60 + (i % 6) * 34);
      g.lineTo(78 + (i % 7) * 30, 92 + (i % 6) * 34);
    }
    g.stroke();
  });

  // 大身体 + 一圈长刺：认真设计的怪
  var design = box(function (g, S) {
    var cx = S / 2, cy = S / 2, R = S * 0.34, r = S * 0.46;
    g.beginPath();
    for (var i = 0; i < 28; i++) {
      var a = (i / 28) * Math.PI * 2 - Math.PI / 2;
      var rr = i % 2 ? R : r;
      var x = cx + Math.cos(a) * rr;
      var y = cy + Math.sin(a) * rr;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
    g.fill();
  });

  var out = {
    scribbleVsChonk: window.__dbSim(scribble, 1, 200).win,
    designVs: [0, 1, 2].map(function (i) { return window.__dbSim(design, i, 200).win; }),
  };
  return out;
};
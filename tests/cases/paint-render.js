// 渲染健壮性 + 敌我配色：有栅栏有地雷也不能报错；敌方立绘必须明显偏红
window.__runTest = function () {
  var A = window.__pp;
  window.__ppStartRun();
  A.units.length = 0;
  A.shots.length = 0;
  A.fences.length = 0;
  A.mines.length = 0;
  var f = window.__ppField;

  for (var i = 0; i < 6; i++) window.__ppSpawn(1, 200 + i * 24, f.top + 120, { side: 0 });
  for (var j = 0; j < 6; j++) window.__ppSpawn(1, 800 + j * 24, f.top + 160, { side: 1 });
  for (var k = 0; k < 3; k++) window.__ppSpawn(4, 500 + k * 30, f.top + 260, { side: 1 });

  // 放栅栏 + 地雷（历史上"地雷渲染"里藏过一段引用未定义变量的代码，一放雷整局卡死）
  var ev = new PointerEvent('pointerdown', { clientX: 0, clientY: 0, pointerId: 1, bubbles: true });
  A.fences.push({ x1: 400, y1: f.top + 300, x2: 600, y2: f.top + 300, hp: 24, maxHp: 24, hit: 0 });
  A.mines.push({ x: 650, y: f.top + 330, arm: 0.5, t: 0 });

  var renderErr = '';
  try {
    for (var t = 0; t < 30; t++) {
      window.__ppUpdate(1 / 60);
      window.__ppRender();
    }
  } catch (e) {
    renderErr = String(e && e.message ? e.message : e);
  }

  function mean(spr) {
    var c = document.createElement('canvas');
    c.width = spr.width;
    c.height = spr.height;
    var g = c.getContext('2d');
    g.drawImage(spr, 0, 0);
    var d = g.getImageData(0, 0, c.width, c.height).data;
    var r = 0, gg = 0, b = 0, n = 0;
    for (var p = 0; p < d.length; p += 4) {
      if (d[p + 3] < 200) continue;
      r += d[p];
      gg += d[p + 1];
      b += d[p + 2];
      n++;
    }
    return n ? { r: r / n, g: gg / n, b: b / n } : { r: 0, g: 0, b: 0 };
  }

  var ally = mean(window.__ppSprite('archer', false));
  var foe = mean(window.__ppSprite('archer', true));

  return {
    renderError: renderErr,
    errCount: A.errCount || 0,
    units: A.units.length,
    allyMean: { r: Math.round(ally.r), g: Math.round(ally.g), b: Math.round(ally.b) },
    foeMean: { r: Math.round(foe.r), g: Math.round(foe.g), b: Math.round(foe.b) },
  };
};

// 兵种表 + 立绘：数值要有限、红蓝两队颜色必须分得开、调色板图标真的渲染出来
window.__runTest = function () {
  var s = window.__db;

  function mean(canvas) {
    var g = canvas.getContext('2d');
    var d = g.getImageData(0, 0, canvas.width, canvas.height).data;
    var r = 0, gr = 0, b = 0, n = 0;
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      r += d[i]; gr += d[i + 1]; b += d[i + 2]; n++;
    }
    return n ? { r: Math.round(r / n), g: Math.round(gr / n), b: Math.round(b / n), px: n } : null;
  }

  var kinds = ['sword', 'archer', 'mage', 'axe', 'knight'];
  var sprites = {};
  kinds.forEach(function (k) {
    var blue = window.__dbSprite(k, 0);
    var red = window.__dbSprite(k, 1);
    sprites[k] = {
      w: blue.width,
      h: blue.height,
      blue: mean(blue),
      red: mean(red),
      identical: blue.toDataURL() === red.toDataURL(),
    };
  });

  var palette = document.querySelectorAll('[data-tool]').length;
  var icons = document.querySelectorAll('.palette img').length;

  // 兵种数值必须都是有限正数，否则会打出 NaN 不掉血
  var bad = [];
  s.units = [];
  kinds.forEach(function (k) {
    window.__dbSpawn(k, 0, 100, 100);
  });
  s.units.forEach(function (u) {
    if (!(u.hp > 0) || !isFinite(u.atk) || u.atk <= 0 || !isFinite(u.reach) || u.reach <= 0 || !isFinite(u.spd) || u.spd <= 0) {
      bad.push(u.kind);
    }
  });
  var count = s.units.length;
  window.__dbClear();

  return { sprites: sprites, palette: palette, icons: icons, spawned: count, bad: bad };
};
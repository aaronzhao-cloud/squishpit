// 沙盒对战：两边各画一排兵 → 真的互相打、真的掉血、真的死
window.__runTest = function () {
  var s = window.__db;
  s.paused = true;
  window.__dbClear();

  var cv = document.getElementById('arena');
  var W = cv.clientWidth;
  var H = cv.clientHeight;
  var mid = H / 2;

  var kinds = ['sword', 'archer', 'mage', 'axe', 'knight'];
  for (var i = 0; i < 10; i++) {
    var kind = kinds[i % kinds.length];
    window.__dbSpawn(kind, 0, W * 0.3 + (i % 3) * 24, mid - 40 + (i % 4) * 26);
    window.__dbSpawn(kind, 1, W * 0.7 - (i % 3) * 24, mid - 40 + (i % 4) * 26);
  }

  var start = window.__dbInfo();
  var hpTrace = [];
  var shotsSeen = 0;

  for (var step = 0; step < 60 * 12; step++) {
    window.__dbStep(1 / 60, 1);
    if (step % 30 === 0) {
      var info = window.__dbInfo();
      hpTrace.push(Math.round(info.hp[0] + info.hp[1]));
      shotsSeen = Math.max(shotsSeen, info.shots);
    }
  }
  var end = window.__dbInfo();

  var nan = 0;
  for (var u = 0; u < s.units.length; u++) {
    if (!isFinite(s.units[u].hp) || !isFinite(s.units[u].x) || !isFinite(s.units[u].y)) nan++;
  }

  var renderErr = null;
  try { window.__dbRender(); } catch (e) { renderErr = String(e); }

  return {
    size: [W, H],
    start: { cnt: start.cnt, hp: start.hp.map(Math.round) },
    end: { cnt: end.cnt, hp: end.hp.map(Math.round) },
    kills: end.kills,
    shotsSeen: shotsSeen,
    hpTrace: hpTrace,
    nan: nan,
    err: end.err,
    renderErr: renderErr,
  };
};
// 20fps（dt=0.05）时箭也不能穿过身体：命中数要 > 0，敌人总血量要明显下降
window.__runTest = function () {
  var A = window.__pp;
  window.__ppStartRun();
  A.units.length = 0;
  A.shots.length = 0;
  var f = window.__ppField;

  for (var i = 0; i < 12; i++) {
    window.__ppSpawn(1, 160 + (i % 4) * 28, f.top + 80 + Math.floor(i / 4) * 30, { side: 0 });
  }
  for (var j = 0; j < 3; j++) {
    window.__ppSpawn(0, 860 + j * 26, f.top + 150 + j * 10, { side: 1 });
  }
  var enemies = A.units.filter(function (u) { return u.side === 1; });
  var start = enemies.reduce(function (s, u) { return s + u.hp; }, 0);

  for (var t = 0; t < 600; t++) window.__ppUpdate(0.05);

  var alive = A.units.filter(function (u) { return u.side === 1; });
  var end = alive.reduce(function (s, u) { return s + u.hp; }, 0);
  return {
    arrowHits: A.hits || 0,
    enemyHpStart: Math.round(start),
    enemyHpEnd: Math.round(end),
    enemyAlive: alive.length,
    shots: A.shots.length,
    nanUnits: A.units.filter(function (u) { return !isFinite(u.hp); }).length,
  };
};

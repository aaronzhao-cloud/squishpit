// 8 个同兵种凑 8 秒合体：合体体必须有攻击力、在自己这边、全场没有 NaN 血量
window.__runTest = function () {
  var A = window.__pp;
  window.__ppStartRun();
  A.units.length = 0;
  A.shots.length = 0;
  var f = window.__ppField;

  for (var i = 0; i < 8; i++) {
    window.__ppSpawn(1, 400 + (i % 4) * 12, f.top + 120 + Math.floor(i / 4) * 12, { side: 0 });
  }

  // 清掉刷出来的波次怪，保证这 8 个兵不被打散，专注测合体判定
  for (var t = 0; t < 60 * 11; t++) {
    window.__ppUpdate(1 / 60);
    if (A.units.some(function (u) { return u.side === 1; })) {
      A.units = A.units.filter(function (u) { return u.side !== 1; });
    }
  }

  var champs = A.units.filter(function (u) { return u.big; });
  return {
    champions: champs.length,
    champAtk: champs.map(function (u) { return u.atk; }),
    champSide: champs.map(function (u) { return u.side; }),
    nanUnits: A.units.filter(function (u) { return !isFinite(u.hp) || !isFinite(u.atk); }).length,
  };
};

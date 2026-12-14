// 一局能打完 + 墙能挡能拆 + 地雷真的会炸
window.__runTest = function () {
  var s = window.__db;
  s.paused = true;

  var cv = document.getElementById('arena');
  var W = cv.clientWidth;
  var H = cv.clientHeight;
  var mid = H / 2;

  // ---- 1. 8v8 同兵种：必须打到一边清空 ----
  window.__dbClear();
  for (var i = 0; i < 8; i++) {
    window.__dbSpawn('sword', 0, W * 0.32, mid - 60 + i * 16);
    window.__dbSpawn('sword', 1, W * 0.68, mid - 60 + i * 16);
  }
  var startInfo = window.__dbInfo();
  var secs = 0;
  for (var f = 0; f < 60 * 45; f++) {
    window.__dbStep(1 / 60, 1);
    secs = f / 60;
    var info = window.__dbInfo();
    if (info.cnt[0] === 0 || info.cnt[1] === 0) break;
  }
  var endInfo = window.__dbInfo();

  // ---- 2. 墙：挡在中间会被啃掉 ----
  window.__dbClear();
  for (var wi = 0; wi < 5; wi++) window.__dbSpawnWall(W / 2, mid - 60 + wi * 26);
  var wallCountStart = s.walls.length;
  var wallHpStart = s.walls.reduce(function (a, x) { return a + x.hp; }, 0);
  for (var k = 0; k < 6; k++) window.__dbSpawn('sword', 0, W * 0.42, mid - 40 + k * 16);
  for (var m = 0; m < 6; m++) window.__dbSpawn('sword', 1, W * 0.58, mid - 40 + m * 16);
  for (var f2 = 0; f2 < 60 * 8; f2++) window.__dbStep(1 / 60, 1);
  var wallHpEnd = s.walls.reduce(function (a, x) { return a + x.hp; }, 0);

  // ---- 3. 地雷：炸了要伤人 ----
  window.__dbClear();
  window.__dbSpawnMine(W * 0.5, mid);
  var mineCount = s.mines.length;
  for (var r = 0; r < 6; r++) window.__dbSpawn('axe', 1, W * 0.5 + 26 + r * 5, mid + (r % 2) * 6);
  var hpBeforeMine = window.__dbInfo().hp[1];
  for (var f3 = 0; f3 < 60 * 2; f3++) window.__dbStep(1 / 60, 1);
  var hpAfterMine = window.__dbInfo().hp[1];
  var minesLeft = s.mines.length;

  var nan = 0;
  for (var ui = 0; ui < s.units.length; ui++) {
    var u = s.units[ui];
    if (!isFinite(u.hp) || !isFinite(u.x) || !isFinite(u.y)) nan++;
  }

  return {
    size: [W, H],
    battle: {
      startCnt: startInfo.cnt,
      endCnt: endInfo.cnt,
      secs: Math.round(secs),
      kills: endInfo.kills,
      winner: endInfo.cnt[0] === 0 && endInfo.cnt[1] > 0 ? 'red' : endInfo.cnt[1] === 0 && endInfo.cnt[0] > 0 ? 'blue' : 'none',
    },
    wall: { countStart: wallCountStart, hpStart: Math.round(wallHpStart), hpEnd: Math.round(wallHpEnd) },
    mine: { placed: mineCount, hpBefore: Math.round(hpBeforeMine), hpAfter: Math.round(hpAfterMine), left: minesLeft },
    nan: nan,
    err: endInfo.err,
  };
};
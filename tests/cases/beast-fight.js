// 真打：尖刺能过 Chonk、胖球过不了 Chonk、乱涂连 Pip 都打不过、画面不炸
window.__runTest = function () {
  var B = window.__beast;

  function run(kind, foeId, maxSecs) {
    B.drawDemo(kind);
    B.refresh();
    B.start(foeId);
    var secs = 0;
    for (var f = 0; f < 60 * (maxSecs || 90); f++) {
      B.step(1 / 60, 1);
      secs = f / 60;
      var fight = B.fight();
      if (fight.over) break;
    }
    var fight = B.fight();
    var nan = 0;
    [fight.a, fight.b].forEach(function (u) {
      if (u && (!isFinite(u.hp) || !isFinite(u.x) || !isFinite(u.y))) nan++;
    });
    var out = {
      over: fight.over,
      win: fight.over && fight.a.hp > 0,
      secs: Math.round(secs),
      hpYou: fight.a ? Math.round(fight.a.hp) : null,
      hpFoe: fight.b ? Math.round(fight.b.hp) : null,
      dealt: Math.round(fight.dealt),
      hits: fight.hits,
      taken: Math.round(fight.taken),
      nan: nan,
    };
    try { B.render(); out.rendered = true; } catch (e) { out.rendered = false; out.renderErr = String(e); }
    return out;
  }

  return {
    spikyVsChonk: run('spiky', 'chonk', 90),
    blobVsChonk: run('blob', 'chonk', 120),
    scribbleVsPip: run('scribble', 'pip', 120),
    spikyVsPip: run('spiky', 'pip', 60),
    err: window.__beast.state.err || 0,
  };
};
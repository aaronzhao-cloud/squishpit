window.__runTest = function () {
  var out = {};
  var foes = window.__dbFOES;
  out.foeStats = foes.map(function (f) {
    var s = f.box.stats;
    return { id: f.id, hp: s.maxHp, atk: s.atk, arm: s.armor, blk: s.block, ev: s.evade, w: f.box.w, h: f.box.h };
  });
  var c = document.createElement('canvas'); c.width = 320; c.height = 320;
  var g = c.getContext('2d'); g.fillStyle = '#a97cf0';
  g.beginPath(); g.arc(160, 160, 118, 0, Math.PI * 2); g.fill();
  var box = window.__dbAnalyze(c);
  window.__dbStart(box, 0);
  var st = window.__dbState;
  out.p = { x: st.p.x, w: st.p.w, h: st.p.h, mass: st.p.mass, hp: st.p.hp };
  out.e = { x: st.e.x, w: st.e.w, h: st.e.h, mass: st.e.mass, hp: st.e.hp };
  window.__dbStep(1 / 60, 30);
  out.after = { px: st.p.x, ex: st.e.x, pk: st.p.kick, ek: st.e.kick, pm: st.p.mass, em: st.e.mass };
  return out;
};

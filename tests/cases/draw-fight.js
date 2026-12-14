// 真打一局：开场要掉血、双方要在画布里、90 秒内必须分出胜负、血量全程有限
window.__runTest = function () {
  function makeBox() {
    var c = document.createElement('canvas');
    c.width = 320;
    c.height = 320;
    var g = c.getContext('2d');
    g.fillStyle = '#a97cf0';
    g.strokeStyle = '#2b2724';
    g.lineJoin = 'round';
    var cx = 160, cy = 160, R = 118, r = 46;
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
    return window.__dbAnalyze(c);
  }

  var box = makeBox();
  var out = { foes: window.__dbFOES.length, rendered: true };
  if (!box) throw new Error('analyze 返回空');

  window.__dbStart(box, 0);
  var st = window.__dbState;

  try {
    window.__dbStep(1 / 60, 40);
  } catch (e) {
    out.rendered = false;
    out.renderError = String(e);
  }

  out.start = {
    p: st.p && st.p.hp,
    pmax: st.p && st.p.maxHp,
    e: st.e && st.e.hp,
    emax: st.e && st.e.maxHp,
    px: st.p && st.p.x,
    ex: st.e && st.e.x,
    pw: st.p && st.p.w,
    ew: st.e && st.e.w,
  };

  try {
    window.__dbStep(1 / 60, 60 * 90);
  } catch (e) {
    out.rendered = false;
    out.renderError = String(e);
  }

  out.end = {
    p: st.p.hp,
    e: st.e.hp,
    over: st.over,
    t: st.t,
    finite:
      isFinite(st.p.hp) && isFinite(st.p.maxHp) &&
      isFinite(st.e.hp) && isFinite(st.e.maxHp) &&
      isFinite(st.p.atk) && isFinite(st.e.atk) &&
      isFinite(st.p.x) && isFinite(st.e.x),
  };
  out.errCount = st.errCount || 0;
  return out;
};
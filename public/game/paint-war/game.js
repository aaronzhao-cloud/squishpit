/* War Pit — 拖动鼠标在场上"刷"出小兵，五种兵各成一派，自动混战 */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ARENA = $('arena');
  const ctx = ARENA.getContext('2d');
  const DARK = '#2b2724';
  const CAP = 420;

  let W = 0, H = 0, GROUND = 0, SCALE = 1;

  // ---------- 声音 ----------
  let ac = null, muted = false;
  function beep(freq, dur = 0.05, type = 'sine', vol = 0.016) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = vol;
      o.connect(g).connect(ac.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.stop(ac.currentTime + dur);
    } catch (e) { /* ignore */ }
  }

  // ---------- 五个兵种 ----------
  const KINDS = [
    { id: 'mage', name: 'Mage', color: '#a97cf0', hp: 100, atk: 9, cd: 1.25, reach: 175, keep: 125, spd: 44, r: 11, shot: 'fire', splash: 66 },
    { id: 'archer', name: 'Archer', color: '#4fd1a5', hp: 120, atk: 10, cd: 0.58, reach: 340, keep: 270, spd: 62, r: 11, shot: 'arrow' },
    { id: 'sword', name: 'Swordsman', color: '#6aa8ff', hp: 205, atk: 12, cd: 0.46, reach: 26, spd: 92, r: 12, block: 0.45 },
    { id: 'axe', name: 'Axeman', color: '#ff5c8a', hp: 275, atk: 22, cd: 1.02, reach: 30, spd: 50, r: 13 },
    { id: 'knight', name: 'Knight', color: '#ffc23c', hp: 300, atk: 13, cd: 0.78, reach: 34, spd: 92, r: 15, charge: true, armor: 0.08 },
  ];

  // ---------- 画小人（2 倍分辨率，细线条、带明暗） ----------
  const SPR = {};
  const INK = '#463b34';

  function buildSprite(kind) {
    const S = 144;
    const F = 132;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d');
    g.translate(S / 2, F);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = INK;
    g.lineWidth = 4;

    // 小工具
    const path = (pts, close) => {
      g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      if (close !== false) g.closePath();
    };
    const paint = (col, lw) => {
      if (col) { g.fillStyle = col; g.fill(); }
      if (lw !== 0) { g.lineWidth = lw || 4; g.stroke(); }
    };
    const dot = (x, y, r, col) => {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fillStyle = col;
      g.fill();
    };
    const limb = (x1, y1, x2, y2, col, w) => {
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokeStyle = col || INK;
      g.lineWidth = w || 9;
      g.lineCap = 'round';
      g.stroke();
      g.lineWidth = 4;
      g.strokeStyle = INK;
    };
    const eyes = (y, gap) => {
      dot(-gap, y, 2.2, INK);
      dot(gap, y, 2.2, INK);
      g.globalAlpha = 0.75;
      dot(-gap + 0.7, y - 0.7, 0.8, '#ffffff');
      dot(gap + 0.7, y - 0.7, 0.8, '#ffffff');
      g.globalAlpha = 1;
      g.strokeStyle = INK;
      g.lineWidth = 1.9;
      g.beginPath();
      g.arc(0, y + 4.2, 2.8, 0.5, Math.PI - 0.5);
      g.stroke();
      g.lineWidth = 4;
    };
    const boots = (col, spread, size) => {
      const s = size || 1;
      [-spread, spread].forEach((bx) => {
        path([
          [bx - 5 * s, -9 * s],
          [bx - 6 * s, -2 * s],
          [bx + 7 * s, -2 * s],
          [bx + 6 * s, -9 * s],
        ]);
        paint(col || '#7d5230', 3.6);
      });
    };
    const legs = (col, spread, top) => {
      limb(-4.5, top, -spread + 2, -8, null, 9);
      limb(4.5, top, spread - 2, -8, null, 9);
      g.strokeStyle = col;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(-4.5, top);
      g.lineTo(-spread + 2, -8);
      g.moveTo(4.5, top);
      g.lineTo(spread - 2, -8);
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = 4;
    };

    if (kind === 'mage') {
      // 长袍
      path([[-16, -72], [-24, -8], [-14, -4], [0, -7], [14, -4], [24, -8], [16, -72]]);
      paint('#8a68d6', 4);
      // 右侧阴影
      path([[8, -72], [16, -72], [24, -8], [14, -4], [8, -6]]);
      g.fillStyle = 'rgba(60,40,110,0.22)';
      g.fill();
      // 腰带
      path([[-17, -50], [17, -50], [17, -43], [-17, -43]]);
      paint('#5f42a8', 3.4);
      dot(0, -46.5, 3.4, '#ffd76b');
      // 袖子
      limb(-15, -68, -19, -46, '#7452c4', 10);
      limb(15, -68, 19, -46, '#7452c4', 10);
      dot(-19, -42, 4.2, '#f6d7b8');
      dot(19, -42, 4.2, '#f6d7b8');
      // 领口
      path([[-9, -74], [0, -68], [9, -74]]);
      paint('#b98df0', 3);
      // 头
      dot(0, -86, 13, '#f8dcc0');
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, -86, 13, 0, Math.PI * 2);
      g.stroke();
      eyes(-88, 4.6);
      // 帽子
      path([[-21, -97], [-12, -100], [0, -141], [12, -100], [21, -97], [0, -92]], true);
      paint('#7c5ad0', 4);
      path([[-13, -101], [13, -101], [11, -96], [-11, -96]]);
      paint('#5f42a8', 3);
      // 帽尖小星
      path([[0, -126], [2.4, -131], [7, -133], [2.4, -135], [0, -140], [-2.4, -135], [-7, -133], [-2.4, -131]]);
      paint('#ffe08a', 2);
      // 法杖（火）
      limb(23, -14, 27, -92, '#a9743f', 5.4);
      const gl = g.createRadialGradient(28, -99, 1, 28, -99, 13);
      gl.addColorStop(0, 'rgba(255,236,180,0.95)');
      gl.addColorStop(0.5, 'rgba(255,150,60,0.55)');
      gl.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(28, -99, 13, 0, Math.PI * 2);
      g.fill();
      dot(28, -99, 5.4, '#ffcf7a');
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(28, -99, 5.4, 0, Math.PI * 2);
      g.stroke();
    }

    if (kind === 'archer') {
      // 背后的箭袋
      path([[-17, -74], [-9, -76], [-7, -48], [-15, -46]]);
      paint('#8a5f3a', 3.4);
      [-15.5, -12.5, -9.5].forEach((x) => {
        limb(x, -74, x - 2, -86, '#e8dcc8', 2.4);
        path([[x - 2, -86], [x - 5.5, -89], [x - 0.5, -89]]);
        paint('#eef4fb', 2);
      });
      // 腿
      legs('#2f7a5c', 9, -34);
      // 上衣
      path([[-14, -70], [-16, -34], [16, -34], [14, -70]]);
      paint('#45b98d', 4);
      path([[7, -70], [14, -70], [16, -34], [7, -34]]);
      g.fillStyle = 'rgba(20,90,65,0.22)';
      g.fill();
      // 腰带
      path([[-15, -44], [15, -44], [15, -38], [-15, -38]]);
      paint('#2c6b52', 3);
      // 背带（连到背后的箭袋）
      path([[-13, -68], [-9, -69], [6, -42], [2, -41]]);
      paint('#8a5f3a', 2.6);
      // 兜帽
      path([[-16, -70], [-16, -88], [-8, -99], [8, -99], [16, -88], [16, -70], [0, -66]]);
      paint('#3fa87f', 4);
      dot(0, -86, 11, '#f8dcc0');
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, -86, 11, 0, Math.PI * 2);
      g.stroke();
      eyes(-87, 4);
      // 弓
      g.strokeStyle = '#b07a44';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(21, -54, 27, -1.15, 1.15);
      g.stroke();
      g.strokeStyle = 'rgba(90,70,50,0.65)';
      g.lineWidth = 1.8;
      const bx = 21 + Math.cos(1.15) * 27;
      g.beginPath();
      g.moveTo(bx, -54 + Math.sin(-1.15) * 27);
      g.lineTo(bx, -54 + Math.sin(1.15) * 27);
      g.stroke();
      // 手
      dot(20, -54, 4, '#f8dcc0');
      limb(14, -64, 20, -56, '#3fa87f', 8);
      // 靴子
      boots('#7d5230', 9);
    }

    if (kind === 'sword') {
      // 披风
      path([[-13, -70], [-19, -28], [-8, -32]]);
      paint('#3f6fbd', 3.4);
      // 腿
      legs('#35619f', 9, -32);
      boots('#6b4526', 9);
      // 身体
      path([[-14, -70], [-15, -32], [15, -32], [14, -70]]);
      paint('#5c95e8', 4);
      path([[8, -70], [14, -70], [15, -32], [8, -32]]);
      g.fillStyle = 'rgba(20,50,110,0.2)';
      g.fill();
      // 胸甲扣
      path([[-10, -62], [10, -62], [10, -50], [-10, -50]]);
      paint('#8fb2ea', 3);
      dot(0, -56, 2.6, '#eef4fb');
      // 盾
      g.beginPath();
      g.arc(-19, -52, 13, 0, Math.PI * 2);
      paint('#e6edf7', 4);
      g.beginPath();
      g.arc(-19, -52, 9, 0, Math.PI * 2);
      g.strokeStyle = '#8ea6c8';
      g.lineWidth = 2.6;
      g.stroke();
      limb(-19, -61, -19, -43, '#8ea6c8', 3);
      limb(-27, -52, -11, -52, '#8ea6c8', 3);
      dot(-19, -52, 3, '#c7d6e8');
      // 头盔
      path([[-13, -84], [-13, -90], [0, -99], [13, -90], [13, -84], [0, -88]]);
      paint('#cfd9e6', 4);
      dot(0, -86, 10, '#f8dcc0');
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, -86, 10, 0, Math.PI);
      g.stroke();
      eyes(-87, 3.8);
      limb(0, -84, 0, -78, '#8ea6c8', 3.4);
      // 头盔羽饰
      path([[-1, -99], [-6, -108], [2, -104], [1, -112], [7, -102], [3, -99]]);
      paint('#e05a6b', 2.6);
      // 剑
      limb(17, -60, 27, -96, '#dfe9f4', 6);
      path([[27, -96], [30, -108], [24, -99]]);
      paint('#eef4fb', 3);
      path([[13, -56], [24, -60], [25, -54], [14, -51]]);
      paint('#d9a94e', 3);
      limb(16, -53, 14, -44, '#7a5230', 5.4);
      dot(19, -51, 3.6, '#f8dcc0');
    }

    if (kind === 'axe') {
      legs('#b3375c', 10, -32);
      boots('#5f3d22', 10, 1.05);
      // 壮一点的身体
      path([[-18, -70], [-20, -30], [20, -30], [18, -70]]);
      paint('#ef5f8b', 4);
      path([[10, -70], [18, -70], [20, -30], [10, -30]]);
      g.fillStyle = 'rgba(120,20,60,0.22)';
      g.fill();
      // 毛领
      path([[-18, -72], [-10, -78], [0, -74], [10, -78], [18, -72], [0, -66]]);
      paint('#f7dde4', 3);
      // 腰带
      path([[-19, -44], [19, -44], [19, -37], [-19, -37]]);
      paint('#8c2c4c', 3.2);
      // 头
      dot(0, -86, 13, '#f8dcc0');
      g.strokeStyle = INK;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, -86, 13, 0, Math.PI * 2);
      g.stroke();
      eyes(-88, 4.6);
      // 头巾
      path([[-13, -92], [-13, -98], [13, -98], [13, -92], [0, -95]]);
      paint('#f2c14e', 3.4);
      path([[13, -96], [22, -90], [14, -88]]);
      paint('#f2c14e', 3);
      // 斧头
      limb(14, -12, 24, -86, '#a9743f', 6);
      // 双刃
      path([[24, -96], [34, -100], [38, -88], [32, -78], [24, -82]]);
      paint('#dbe6f0', 3.6);
      path([[24, -96], [14, -100], [10, -88], [16, -78], [24, -82]]);
      paint('#dbe6f0', 3.6);
      g.strokeStyle = '#9fb2c6';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(32, -96);
      g.lineTo(26, -82);
      g.moveTo(16, -96);
      g.lineTo(22, -82);
      g.stroke();
      g.strokeStyle = INK;
      dot(14, -60, 4.2, '#f8dcc0');
      dot(16, -34, 4.2, '#f8dcc0');
    }

    if (kind === 'knight') {
      // 马尾巴
      g.strokeStyle = '#6b4a2f';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(-33, -48);
      g.quadraticCurveTo(-46, -40, -41, -22);
      g.stroke();
      // 四条腿
      [[-26, '#a5713f'], [-15, '#96633c'], [17, '#a5713f'], [28, '#96633c']].forEach(([hx, col]) => {
        limb(hx, -34, hx + (hx < 0 ? -3 : 3), -6, col, 7.5);
        path([[hx + (hx < 0 ? -3 : 3) - 4.5, -8], [hx + (hx < 0 ? -3 : 3) - 4.5, -2], [hx + (hx < 0 ? -3 : 3) + 4.5, -2], [hx + (hx < 0 ? -3 : 3) + 4.5, -8]]);
        paint('#5b3f28', 2.4);
      });
      // 马身
      g.beginPath();
      g.ellipse(-1, -44, 33, 17, 0, 0, Math.PI * 2);
      paint('#b07a4d', 4);
      // 脖子
      path([[17, -56], [27, -74], [43, -72], [36, -58], [26, -48]]);
      paint('#b07a4d', 4);
      // 马头
      path([[28, -76], [44, -86], [57, -80], [54, -72], [42, -70]]);
      paint('#b07a4d', 4);
      dot(50, -80, 2, INK);
      path([[36, -84], [38, -91], [42, -85]]);
      paint('#a5713f', 2.4);
      // 鬃毛
      path([[19, -56], [30, -74], [41, -78], [32, -62]]);
      paint('#6b4a2f', 2.6);
      // 马鞍
      path([[-12, -58], [10, -58], [7, -48], [-9, -48]]);
      paint('#8a5a3a', 3.2);
      // 骑手的腿
      limb(2, -50, 10, -34, '#e05a6b', 8);
      limb(-6, -50, -12, -34, '#c94a70', 8);
      // 骑手身体
      path([[-11, -92], [-13, -56], [10, -56], [8, -92]]);
      paint('#ffc23c', 4);
      path([[2, -92], [8, -92], [10, -56], [2, -56]]);
      g.fillStyle = 'rgba(150,90,10,0.2)';
      g.fill();
      // 肩甲
      dot(-10, -88, 5.6, '#ffd76b');
      dot(7, -88, 5.6, '#ffd76b');
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(-10, -88, 5.6, Math.PI * 0.15, Math.PI * 1.1);
      g.stroke();
      g.beginPath();
      g.arc(7, -88, 5.6, Math.PI * 0.15, Math.PI * 1.1);
      g.stroke();
      // 胸甲纹
      path([[-8, -82], [6, -82], [5, -70], [-7, -70]]);
      paint('#ffd76b', 2.6);
      // 头盔
      path([[-10, -94], [-8, -103], [0, -107], [7, -103], [9, -94], [0, -97]]);
      paint('#ffd76b', 4);
      path([[-6, -98], [6, -98], [5, -91], [-4, -91]]);
      paint('#f0b32e', 2.8);
      dot(0, -94, 1.8, INK);
      // 盔羽
      path([[-1, -107], [-8, -119], [2, -113], [0, -123], [8, -111], [3, -105]]);
      paint('#e05a6b', 2.4);
      // 长枪
      limb(6, -80, 46, -104, '#a9743f', 4.6);
      path([[46, -104], [58, -110], [50, -97]]);
      paint('#e6edf7', 2.8);
      path([[30, -97], [33, -91], [25, -93], [23, -99]]);
      paint('#e05a6b', 2.2);
      dot(8, -78, 3.6, '#f8dcc0');
      // 缰绳
      g.strokeStyle = '#6b4a2f';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(4, -74);
      g.quadraticCurveTo(26, -70, 42, -78);
      g.stroke();
    }

    return c;
  }

  KINDS.forEach((k) => { SPR[k.id] = buildSprite(k.id); });

  // 敌方专用配色：同一张立绘染成红色系，敌我一眼分得清（形状还是那个兵种）
  const SPR_FOE = {};
  Object.keys(SPR).forEach((id) => {
    const src = SPR[id];
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d');
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.62;
    g.fillStyle = '#e5382f';
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    SPR_FOE[id] = c;
  });

// ---------- 状态 ----------
  const FIELD = { top: 96, bottom: 0 };

  const state = {
    units: [],
    shots: [],
    hits: 0,
    parts: [],
    t: 0,
    shake: 0,
    picked: 0,
    scorch: [],
    motes: [],
    fences: [],
    mines: [],
    fuse: KINDS.map(() => ({ t: 0, cx: 0, cy: 0 })),
    fuseTick: 0,
    counts: KINDS.map(() => 0),
  };

  const COST = [5, 5, 6, 8, 10];

  // ---------- 生存模式状态 ----------
  const run = {
    on: false, wave: 0, total: 8,
    base: 100, baseMax: 100,
    ink: 26, score: 0, combo: 0, comboT: 0, kills: 0,
    phase: 'idle',
    queue: [], waveT: 0, trickle: 0,
    buff: { dmg: 1, hp: 1, ink: 1, fuse: 1 },
    cards: [], best: 0, hudT: 0,
  };
  try { run.best = Number(localStorage.getItem('pp_best') || 0) || 0; } catch (e) { /* ignore */ }

  function enemyOf(a, b) {
    if (!b || b.dead) return false;
    if (!run.on) return b.k !== a.k;
    return (b.side || 0) !== (a.side || 0);
  }

  const clampX = (x) => Math.min(Math.max(x, 16), W - 16);
  const clampY = (y) => Math.min(Math.max(y, FIELD.top), FIELD.bottom);

  function spawn(kindIdx, x, y, opts) {
    if (state.units.length >= CAP) return false;
    const k = KINDS[kindIdx];
    const o = opts || {};
    const hpm = o.mul || 1;
    const atkm = o.atkMul || 1;
    state.units.push({
      k: kindIdx,
      side: o.side || 0,
      foe: o.side === 1,
      atk: k.atk * atkm,
      dmgMul: atkm,
      spdM: o.spdMul || 1,
      x: clampX(x + (Math.random() - 0.5) * 10),
      y: clampY(y + (Math.random() - 0.5) * 10),
      vx: 0,
      vy: 0,
      kx: 0,
      ky: 0,
      hp: Math.round(k.hp * hpm),
      maxHp: Math.round(k.hp * hpm),
      cd: Math.random() * k.cd,
      dir: 1,
      flash: 0,
      lunge: 0,
      charge: 0,
      seed: Math.random() * 9,
      dead: false,
    });
    return true;
  }

  // ---------- 栅栏 ----------
  const FENCE_HP = 24;

  function addFence(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 6) return;
    const n = Math.max(1, Math.min(6, Math.round(len / 26)));
    for (let i = 0; i < n; i++) {
      if (state.fences.length >= 260) break;
      const t1 = i / n;
      const t2 = (i + 1) / n;
      state.fences.push({
        x1: x1 + (x2 - x1) * t1,
        y1: y1 + (y2 - y1) * t1,
        x2: x1 + (x2 - x1) * t2,
        y2: y1 + (y2 - y1) * t2,
        hp: FENCE_HP,
        maxHp: FENCE_HP,
        hit: 0,
      });
    }
  }

  function fenceClosest(s, px, py) {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const L2 = dx * dx + dy * dy || 1;
    let t = ((px - s.x1) * dx + (py - s.y1) * dy) / L2;
    t = Math.max(0, Math.min(1, t));
    return { x: s.x1 + dx * t, y: s.y1 + dy * t };
  }

  // 两段线是否相交（判断攻击有没有被墙挡着）
  function segCross(ax, ay, bx, by, cx, cy, ex, ey) {
    const d = (bx - ax) * (ey - cy) - (by - ay) * (ex - cx);
    if (Math.abs(d) < 1e-6) return false;
    const t = ((cx - ax) * (ey - cy) - (cy - ay) * (ex - cx)) / d;
    const u2 = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
    return t > 0.02 && t < 0.98 && u2 >= 0 && u2 <= 1;
  }

  // 返回挡在 u 和目标之间的那段栅栏下标，没有就 -1
  function fenceBetween(u, target) {
    const fs = state.fences;
    if (!fs.length) return -1;
    const ay = u.y - 10 * SCALE;
    const by = target.y - 10 * SCALE;
    const minx = Math.min(u.x, target.x) - 6;
    const maxx = Math.max(u.x, target.x) + 6;
    const miny = Math.min(ay, by) - 40;
    const maxy = Math.max(ay, by) + 40;
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i];
      if (f.x1 < minx && f.x2 < minx) continue;
      if (f.x1 > maxx && f.x2 > maxx) continue;
      if (f.y1 < miny && f.y2 < miny) continue;
      if (f.y1 > maxy && f.y2 > maxy) continue;
      if (segCross(u.x, ay, target.x, by, f.x1, f.y1, f.x2, f.y2)) return i;
    }
    return -1;
  }

  function chopFence(fi, u, k) {
    const f = state.fences[fi];
    f.hp -= k.atk * (u.big ? 2.4 : 1.8);
    f.hit = 0.12;
    const cp = fenceClosest(f, u.x, u.y);
    for (let q = 0; q < 3; q++) {
      state.parts.push({
        x: cp.x + (Math.random() - 0.5) * 8,
        y: cp.y - Math.random() * 14,
        vx: (Math.random() - 0.5) * 90,
        vy: -40 - Math.random() * 70,
        size: 1.4 + Math.random() * 1.8,
        color: q % 2 ? '#c98f52' : '#e6b884',
        life: 0.25 + Math.random() * 0.2,
      });
    }
    beep(150 + Math.random() * 40, 0.04, 'sine', 0.009);
    if (f.hp <= 0) breakFence(fi);
  }

  // 贴着墙就挡，同时顺手砍；不用管敌人站在墙哪边
  function fencePush(u, k) {
    const fs = state.fences;
    if (!fs.length) return;
    for (let fi = fs.length - 1; fi >= 0; fi--) {
      const f = fs[fi];
      if (Math.min(Math.abs(f.x1 - u.x), Math.abs(f.x2 - u.x)) > 70) continue;
      if (Math.min(Math.abs(f.y1 - u.y), Math.abs(f.y2 - u.y)) > 70) continue;
      const cp = fenceClosest(f, u.x, u.y);
      const ox = u.x - cp.x;
      const oy = u.y - cp.y;
      const dd = Math.hypot(ox, oy);
      const rr = k.r * SCALE * (u.big ? 1.8 : 1) + 9;
      if (dd > rr + 14 * SCALE) continue;
      if (dd <= rr) {
        const nx = dd > 0.01 ? ox / dd : 0;
        const ny = dd > 0.01 ? oy / dd : 1;
        u.x = cp.x + nx * rr;
        u.y = cp.y + ny * rr;
      }
      if (u.cd <= 0) {
        u.cd = k.cd * 1.2;
        u.lunge = 4;
        chopFence(fi, u, k);
      }
    }
  }

  function breakFence(i) {
    const s = state.fences[i];
    for (let q = 0; q < 5; q++) {
      state.parts.push({
        x: (s.x1 + s.x2) / 2 + (Math.random() - 0.5) * 14,
        y: (s.y1 + s.y2) / 2 - Math.random() * 10,
        vx: (Math.random() - 0.5) * 160,
        vy: -Math.random() * 140 - 20,
        size: 1.8 + Math.random() * 2.2,
        color: q % 2 ? '#c98f52' : '#e6b884',
        life: 0.35 + Math.random() * 0.3,
      });
    }
    state.fences.splice(i, 1);
    beep(90, 0.08, 'sine', 0.012);
  }

  // ---------- 地雷 ----------
  const TOOL_FENCE = 5;
  const TOOL_MINE = 6;
  const MINE_MAX = 40;
  const MINE_TRIG = 16;   // 脚一踩就炸
  const MINE_BLAST = 82;  // 炸开范围
  const MINE_DMG = 52;

  function addMine(x, y) {
    if (state.mines.length >= MINE_MAX) return;
    state.mines.push({ x, y, arm: 0.55, t: 0 });
  }

  function boom(mi) {
    const m = state.mines[mi];
    const R = MINE_BLAST * SCALE;
    const units = state.units;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.dead) continue;
      const dd = Math.hypot(u.x - m.x, u.y - 10 * SCALE - m.y);
      if (dd < R) {
        const dmg = Math.max(6, Math.round(MINE_DMG * (dd < R * 0.45 ? 1 : 0.6)));
        hit(u, dmg, { x: m.x, y: m.y, chargePush: 44 });
        u.flash = 0.18;
      }
    }
    for (let q = 0; q < 16; q++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 90 + Math.random() * 190;
      state.parts.push({
        x: m.x,
        y: m.y - 4 * SCALE,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.5 - 70,
        size: 2 + Math.random() * 3,
        color: q % 3 === 0 ? '#ffd27a' : (q % 3 === 1 ? '#8a7a68' : '#4a4038'),
        life: 0.3 + Math.random() * 0.3,
      });
    }
    state.scorch.push({ x: m.x, y: m.y, r: R * 0.62, life: 0.9, max: 0.9 });
    state.shake = Math.max(state.shake, 3.4);
    beep(74, 0.22, 'sine', 0.02);
    state.mines.splice(mi, 1);
  }

  function updateMines(dt) {
    const units = state.units;
    for (let i = state.mines.length - 1; i >= 0; i--) {
      const m = state.mines[i];
      m.t += dt;
      if (m.arm > 0) { m.arm = Math.max(0, m.arm - dt); continue; }
      let boomIt = false;
      for (let j = 0; j < units.length; j++) {
        const u = units[j];
        if (u.dead) continue;
        const rr = (MINE_TRIG + KINDS[u.k].r * 0.5) * SCALE * (u.big ? 1.6 : 1);
        if (Math.hypot(u.x - m.x, u.y - 8 * SCALE - m.y) < rr) { boomIt = true; break; }
      }
      if (boomIt) boom(i);
    }
  }

  // ---------- 拖动刷兵 ----------
  let painting = false;
  let lastX = -999;
  let lastY = -999;
  let lastBeep = 0;

  function point(ev) {
    const r = ARENA.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  }

  let fenceLast = null;
  let mineLast = null;

  function paint(x, y) {
    if (run.on && run.phase !== 'wave') return;
    if (run.on && state.picked === TOOL_MINE && run.ink < 6) { needInk(); return; }
    if (run.on && state.picked === KINDS.length && run.ink < 1) { needInk(); return; }
    if (run.on && state.picked < KINDS.length && run.ink < COST[state.picked]) { needInk(); return; }
    if (run.on) {
      if (state.picked === TOOL_MINE) run.ink -= 6;
      else if (state.picked === KINDS.length) run.ink -= 1;
      else run.ink -= COST[state.picked];
      hudTick(true);
    }
    if (state.picked === TOOL_MINE) {
      if (!mineLast || Math.hypot(x - mineLast.x, y - mineLast.y) > 26) {
        addMine(x, y);
        mineLast = { x, y };
        const now = performance.now();
        if (now - lastBeep > 110) {
          lastBeep = now;
          beep(520, 0.04, 'sine', 0.008);
        }
      }
      return;
    }
    if (state.picked === KINDS.length) {
      if (fenceLast) addFence(fenceLast.x, fenceLast.y, x, y);
      else addFence(x, y, x + 12, y);
      fenceLast = { x, y };
      const now = performance.now();
      if (now - lastBeep > 110) {
        lastBeep = now;
        beep(200, 0.04, 'sine', 0.008);
      }
      return;
    }
    if (spawn(state.picked, x, y, run.on ? { mul: run.buff.hp, atkMul: run.buff.dmg, spdMul: run.spdBuff || 1 } : null)) {
      const now = performance.now();
      if (now - lastBeep > 120) {
        lastBeep = now;
        beep(300 + Math.random() * 70, 0.05, 'sine', 0.013);
      }
    }
  }

  function inField(p) {
    return p.y > FIELD.top - 30 && p.y < FIELD.bottom + 60;
  }

  ARENA.addEventListener('pointerdown', (ev) => {
    if (window.__ppPaused) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    const p = point(ev);
    painting = true;
    lastX = p.x;
    lastY = p.y;
    const hint = $('hint');
    if (hint) hint.classList.add('gone');
    if (inField(p)) paint(p.x, p.y);
    try { ARENA.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
  });

  ARENA.addEventListener('pointermove', (ev) => {
    if (!painting) return;
    const p = point(ev);
    const dx = p.x - lastX;
    const dy = p.y - lastY;
    const d = Math.hypot(dx, dy);
    const gap = Math.max(11, 15 * SCALE);
    if (d < gap) return;
    const steps = Math.min(16, Math.floor(d / gap));
    for (let i = 1; i <= steps; i++) {
      paint(lastX + (dx * i) / steps, lastY + (dy * i) / steps);
    }
    lastX = p.x;
    lastY = p.y;
  });

  const stop = () => { painting = false; fenceLast = null; mineLast = null; };
  ARENA.addEventListener('pointerup', stop);
  ARENA.addEventListener('pointercancel', stop);
  window.addEventListener('blur', stop);

  // ---------- 战斗 ----------
  function nearestEnemy(u) {
    let best = null;
    let bestD = Infinity;
    const us = state.units;
    for (let i = 0; i < us.length; i++) {
      const o = us[i];
      if (!enemyOf(u, o)) continue;
      const d = (o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  function hit(target, dmg, from, ranged) {
    if (target.dead) return;
    if (ranged) state.hits++;
    if (!isFinite(dmg)) dmg = 1;
    if (!isFinite(target.hp)) target.hp = target.maxHp || 1;
    const blk = ranged ? (KINDS[target.k].block || 0) : (KINDS[target.k].armor || 0);
    if (blk > 0) {
      // 剑士举盾：远程伤害被挡掉一大半
      dmg = dmg * (1 - blk);
      for (let q = 0; q < 2; q++) puff(target.x + (Math.random() - 0.5) * 10, target.y - 20 * SCALE, 1, '#d7e6ff');
      if (Math.random() < 0.5) beep(760, 0.03, 'sine', 0.008);
    }
    target.hp -= dmg;
    target.flash = 0.1;
    if (from) {
      const dx = target.x - from.x;
      const dy = target.y - from.y;
      const d = Math.hypot(dx, dy) || 1;
      const kb = (from.chargePush || 26) * SCALE;
      target.kx += (dx / d) * kb * 3;
      target.ky += (dy / d) * kb * 3;
    }
    if (target.hp <= 0) {
      target.dead = true;
      popUnit(target);
      if (target.side === 1) onFoeKill(target);
      if (Math.random() < 0.3) beep(96 + Math.random() * 26, 0.11, 'sine', 0.014);
      if (state.units.length < 120) state.shake = Math.max(state.shake, 1.4);
    }
  }

  function popUnit(u) {
    const k = KINDS[u.k];
    const cols = [k.color, '#ffffff', DARK];
    const n = state.units.length > 140 ? 4 : 8;
    for (let i = 0; i < n; i++) {
      state.parts.push({
        x: u.x + (Math.random() - 0.5) * 14,
        y: u.y - 18 - Math.random() * 20,
        vx: (Math.random() - 0.5) * 190,
        vy: -Math.random() * 190 - 30,
        size: 1.6 + Math.random() * 2.6,
        color: cols[Math.floor(Math.random() * cols.length)],
        life: 0.5 + Math.random() * 0.35,
      });
    }
  }

  function puff(x, y, n, col) {
    for (let i = 0; i < n; i++) {
      state.parts.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y - Math.random() * 10,
        vx: (Math.random() - 0.5) * 120,
        vy: -Math.random() * 90,
        size: 2 + Math.random() * 3,
        color: col,
        life: 0.3 + Math.random() * 0.25,
      });
    }
  }

  function fireBurst(x, y, r) {
    const cols = ['#ffd166', '#ff9a3c', '#ff6b3d', '#ffe9c9'];
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const sp = r * (1.4 + Math.random() * 1.8);
      state.parts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.55 - 40,
        size: 2.4 + Math.random() * 3.4,
        color: cols[Math.floor(Math.random() * cols.length)],
        life: 0.28 + Math.random() * 0.28,
      });
    }
    for (let i = 0; i < 6; i++) {
      state.parts.push({
        x: x + (Math.random() - 0.5) * r,
        y,
        vx: (Math.random() - 0.5) * 30,
        vy: -50 - Math.random() * 60,
        size: 4 + Math.random() * 4,
        color: 'rgba(120,110,105,0.35)',
        life: 0.5 + Math.random() * 0.4,
      });
    }
  }

  // ---------- 合体：8 个同兵种凑在一起 8 秒，合成一个大的 ----------
  const FUSE_NEED = 8;
  const FUSE_TIME = 8;

  function championOf(k) {
    return {
      hp: Math.round(k.hp * FUSE_NEED * 0.6),
      atk: Math.round(k.atk * 2.2),
      spd: k.spd * 0.95,
      r: k.r * 1.9,
    };
  }

  function doFuse(kindIdx, members, cx, cy) {
    const k = KINDS[kindIdx];
    for (let i = 0; i < members.length; i++) {
      const u = members[i];
      u.dead = true;
      for (let q = 0; q < 3; q++) puff(u.x, u.y, 1, 'rgba(255,240,205,0.95)');
    }
    const cs = championOf(k);
    const proto = members[0] || {};
    state.units.push({
      k: kindIdx,
      side: proto.side || 0,
      foe: proto.side === 1,
      atk: Math.round((proto.atk || k.atk) * 2.2),
      dmgMul: proto.dmgMul || 1,
      spdM: proto.spdM || 1,
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      kx: 0,
      ky: 0,
      hp: cs.hp,
      maxHp: cs.hp,
      cd: 0.35,
      dir: 1,
      flash: 0,
      lunge: 0,
      charge: 0,
      seed: Math.random() * 9,
      dead: false,
      big: true,
      sp: 2.6,
    });
    // 合成时的光环
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      state.parts.push({
        x: cx + Math.cos(a) * 10,
        y: cy - 20 + Math.sin(a) * 6,
        vx: Math.cos(a) * 210,
        vy: Math.sin(a) * 120 - 60,
        size: 2.6 + Math.random() * 2.4,
        color: i % 3 === 0 ? '#fff6d8' : k.color,
        life: 0.45 + Math.random() * 0.3,
      });
    }
    state.shake = Math.max(state.shake, 3);
    beep(160, 0.16, 'sine', 0.02);
    beep(320, 0.12, 'sine', 0.012);
  }

  function tryFuse(dt) {
    state.fuseTick += dt;
    if (state.fuseTick < 0.2) return;
    const step = state.fuseTick;
    state.fuseTick = 0;
    const R = 150 * SCALE;

    for (let k = 0; k < KINDS.length; k++) {
      const f = state.fuse[k];
      const list = [];
      const us = state.units;
      for (let i = 0; i < us.length; i++) {
        const u = us[i];
        if (!u.dead && u.k === k && !u.big && !u.side) list.push(u);
      }
      if (list.length < FUSE_NEED) {
        f.t = Math.max(0, f.t - step * 2.5);
        continue;
      }

      // 用这一派的重心当集合点：队伍边走边合，不用站住不动
      let sx = 0;
      let sy = 0;
      for (let i = 0; i < list.length; i++) { sx += list[i].x; sy += list[i].y; }
      const cx = sx / list.length;
      const cy = sy / list.length;

      const near = [];
      for (let i = 0; i < list.length; i++) {
        const dx = list[i].x - cx;
        const dy = list[i].y - cy;
        if (dx * dx + dy * dy < R * R) near.push(list[i]);
      }

      if (near.length >= FUSE_NEED) {
        f.t += step;
        f.cx = cx;
        f.cy = cy;
        f.ready = near.length;
        if (f.t >= FUSE_TIME / (run.buff.fuse || 1)) {
          f.t = 0;
          doFuse(k, near.slice(0, FUSE_NEED), cx, cy);
        }
      } else {
        f.t = Math.max(0, f.t - step * 1.6);
        f.ready = near.length;
      }
    }
  }

  // 合体后的大块头，每几秒放一次大范围绝招
  const SPECIAL_CD = 3.4;
  function championSpecial(u) {
    const units = state.units;
    const k = KINDS[u.k];
    const spec = [
      { r: 175, dmg: 22 }, // 法师：大火环
      { r: 0, dmg: 26 },   // 弓箭手：巨箭穿透
      { r: 108, dmg: 24 }, // 剑士：大剑横扫
      { r: 128, dmg: 30 }, // 斧头：大斧横扫
      { r: 130, dmg: 20 }, // 骑士：冲撞
    ][u.k];

    if (u.k === 1) {
      const tgt = nearestEnemy(u);
      let ax = u.dir;
      let ay = 0;
      const oy = u.y - 32 * SCALE;
      if (tgt) {
        const ddx = tgt.x - u.x;
        const ddy = (tgt.y - 26 * SCALE) - oy;
        const dl = Math.hypot(ddx, ddy) || 1;
        ax = ddx / dl;
        ay = ddy / dl;
      }
      state.shots.push({
        x: u.x,
        y: oy,
        vx: ax * 880 * SCALE,
        vy: ay * 880 * SCALE,
        ang: Math.atan2(ay, ax),
        dmg: Math.round(spec.dmg * (u.dmgMul || 1)),
        k: 1,
        side: u.side || 0,
        type: 'bigarrow',
        splash: 0,
        life: 2.4,
        big: true,
        hitSet: [],
      });
      beep(460, 0.1, 'sine', 0.012);
      return;
    }

    if (u.k === 4) {
      u.kx += u.dir * 780 * SCALE;
      state.shake = Math.max(state.shake, 3);
      for (let i = 0; i < units.length; i++) {
        const o = units[i];
        if (!enemyOf(u, o)) continue;
        if (Math.hypot(o.x - u.x, o.y - u.y) < spec.r * SCALE) {
          hit(o, Math.round(spec.dmg * (u.dmgMul || 1)), { x: u.x, y: u.y, chargePush: 50 });
        }
      }
      for (let q = 0; q < 10; q++) puff(u.x - u.dir * q * 6, u.y, 1, 'rgba(200,180,160,0.8)');
      beep(110, 0.14, 'sine', 0.018);
      return;
    }

    const R = spec.r * SCALE;
    for (let i = 0; i < units.length; i++) {
      const o = units[i];
      if (!enemyOf(u, o)) continue;
      const d = Math.hypot(o.x - u.x, o.y - u.y);
      const sd = Math.round(spec.dmg * (u.dmgMul || 1));
      if (d < R) hit(o, d < R * 0.55 ? sd : Math.round(sd * 0.65), null);
    }
    if (u.k === 0) {
      fireBurst(u.x, u.y - 20 * SCALE, R * 0.9);
      state.scorch.push({ x: u.x, y: u.y + 4, r: R * 0.55, life: 0.8, max: 0.8 });
    } else {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        state.parts.push({
          x: u.x + Math.cos(a) * 12,
          y: u.y - 22 * SCALE + Math.sin(a) * 8,
          vx: Math.cos(a) * R * 3.2,
          vy: Math.sin(a) * R * 1.4,
          size: 2.2 + Math.random() * 2.6,
          color: i % 3 === 0 ? '#fff3d0' : k.color,
          life: 0.3 + Math.random() * 0.25,
        });
      }
    }
    state.shake = Math.max(state.shake, 2);
    beep(u.k === 0 ? 300 : 200, 0.12, 'sine', 0.014);
  }

  function update(dt) {
    state.t += dt;
    state.shake = Math.max(0, state.shake - dt * 26);
    updateRun(dt);

    const units = state.units;

    // 走动 + 攻击
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.dead) continue;
      const k = KINDS[u.k];
      u.flash = Math.max(0, u.flash - dt);
      u.lunge = Math.max(0, u.lunge - dt * 70);
      u.cd -= dt;

      // 被撞飞的冲量衰减
      u.kx *= Math.max(0, 1 - dt * 6);
      u.ky *= Math.max(0, 1 - dt * 6);
      u.x += u.kx * dt;
      u.y += u.ky * dt;

      const target = nearestEnemy(u);
      if (!target) {
        // 生存模式：没对手可打时，敌人继续朝左边压上（不让你白等）
        if (u.foe && run.on) {
          u.vx = -k.spd * SCALE * 0.85 * (u.spdM || 1);
          u.vy = 0;
          u.dir = -1;
          u.x += u.vx * dt;
          u.y += Math.sin(state.t * 1.6 + u.seed) * 8 * dt;
          fencePush(u, k);
          u.x = clampX(u.x);
          u.y = clampY(u.y);
          continue;
        }
        u.vx *= 0.9;
        u.vy *= 0.9;
        u.x += Math.sin(state.t * 0.9 + u.seed) * k.spd * 0.15 * dt;
        fencePush(u, k);
        u.x = clampX(u.x);
        u.y = clampY(u.y);
        continue;
      }

      const dx = target.x - u.x;
      const dy = target.y - u.y;
      const d = Math.hypot(dx, dy) || 1;
      u.dir = dx > 0 ? 1 : -1;

      const reach = k.reach * SCALE * (u.big ? 1.7 : 1);
      const keep = (k.keep || 0) * SCALE;

      let mvx = 0;
      let mvy = 0;
      if (k.shot) {
        // 远程：离太远就靠近，离太近就后退，舒服区间站着射
        if (d > keep * 1.15) { mvx = dx / d; mvy = dy / d; }
        else if (d < keep * 0.72) { mvx = -dx / d; mvy = -dy / d; }
      } else if (d > reach * 0.9) {
        mvx = dx / d;
        mvy = dy / d;
      }

      // 骑士蓄力：拉得越远越猛
      if (k.charge) {
        u.charge = Math.min(1, Math.max(0, u.charge + (d > 110 * SCALE ? dt * 0.9 : -dt * 2.4)));
      }

      const boost = k.charge ? 1 + u.charge * 1.0 : 1;
      const spd = k.spd * SCALE * boost * (u.spdM || 1);
      u.vx = mvx * spd;
      u.vy = mvy * spd;

      // 冲锋扬尘
      if (k.charge && u.charge > 0.5 && Math.random() < dt * 26) {
        puff(u.x - u.dir * 10, u.y, 1, 'rgba(190,170,150,0.7)');
      }

      u.x += u.vx * dt;
      u.y += u.vy * dt;

      // 攻击
      if (d <= reach) {
        if (u.cd <= 0) {
          u.cd = k.cd;
          u.lunge = 5;
          if (k.shot) {
            const sp = (k.shot === 'arrow' ? 560 : 420) * SCALE;
            const lead = Math.min(0.5, d / sp);
            const oy = u.y - 30 * SCALE;
            const tbf = target.big ? 2.05 : 1;
            const tx = target.x + target.vx * lead;
            const ty = target.y - 26 * SCALE * tbf + target.vy * lead;
            const ang = Math.atan2(ty - oy, tx - u.x);
            state.shots.push({
              x: u.x + Math.cos(ang) * 8 * SCALE,
              y: oy + Math.sin(ang) * 6 * SCALE,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              ang,
              dmg: u.atk,
              k: u.k,
              side: u.side || 0,
              type: k.shot,
              splash: (k.splash || 0) * SCALE,
              life: 2.4,
            });
            beep(k.shot === 'arrow' ? 620 : 380, 0.05, 'sine', 0.011);
          } else {
            // 近战：中间隔着一道墙就先砍墙，砍穿了才够得着人
            const wall = fenceBetween(u, target);
            if (wall >= 0) {
              chopFence(wall, u, k);
              if (k.charge && u.charge > 0.45) u.charge = 0;
              continue;
            }
            const charging = k.charge && u.charge > 0.45;
            const dmg = charging ? Math.round(u.atk * (1 + 1.2 * u.charge)) : u.atk;
            hit(target, dmg, charging ? { x: u.x, y: u.y, chargePush: 14 + 22 * u.charge } : null);
            if (charging) {
              state.shake = Math.max(state.shake, 4 * u.charge);
              puff(target.x, target.y, 5, 'rgba(200,180,160,0.85)');
              beep(120, 0.12, 'sine', 0.016);
              u.charge = 0;
            } else {
              beep(210 + Math.random() * 60, 0.05, 'sine', 0.011);
            }
          }
        }
      }

      fencePush(u, k);

      if (u.big) {
        u.sp -= dt;
        if (u.sp <= 0) {
          u.sp = SPECIAL_CD;
          championSpecial(u);
        }
      }

      u.x = clampX(u.x);
      u.y = clampY(u.y);
    }

    // 二维挤开，别叠成一坨
    const minGap = 0.85;
    const passes = units.length > 240 ? 1 : 2;
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < units.length; i++) {
        const a = units[i];
        if (a.dead) continue;
        for (let j = i + 1; j < units.length; j++) {
          const b = units[j];
          if (b.dead) continue;
          const dx = b.x - a.x;
          const dy = (b.y - a.y) * 1.6; // 纵向更挤，视觉上按地面前后关系
          const min = (KINDS[a.k].r + KINDS[b.k].r) * minGap * SCALE;
          const d2 = dx * dx + dy * dy;
          if (d2 > min * min || d2 < 0.0001) continue;
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * 0.5;
          a.x -= dx * push * 0.5;
          a.y -= (dy / 1.6) * push * 0.5;
          b.x += dx * push * 0.5;
          b.y += (dy / 1.6) * push * 0.5;
        }
      }
    }

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      u.x = clampX(u.x);
      u.y = clampY(u.y);
    }

    // 远程弹药：子步推进 + 空间网格。
    // 旧版一帧直接跨半屏，人多掉帧时（dt 0.05、箭速约 1000px/秒 = 每帧 50px）箭会整支穿过身体，
    // 看起来就是"射不死"；现在每 10px 查一次碰撞，而且只查身边 3x3 格，上百支箭也不拖慢。
    if (state.shots.length) {
      const CELL = 96 * SCALE;
      const grid = new Map();
      for (let gi = 0; gi < units.length; gi++) {
        const u = units[gi];
        if (u.dead) continue;
        const key = Math.floor(u.x / CELL) + ',' + Math.floor(u.y / CELL);
        const arr = grid.get(key);
        if (arr) arr.push(u);
        else grid.set(key, [u]);
      }
      const near = [];
      const SUB = 10;

      for (let i = state.shots.length - 1; i >= 0; i--) {
        const s = state.shots[i];
        s.life -= dt;
        const mx = s.vx * dt;
        const my = s.vy * dt;
        const dist = Math.hypot(mx, my) || 0.001;
        const steps = Math.max(1, Math.min(16, Math.ceil(dist / SUB)));
        const sx = mx / steps;
        const sy = my / steps;
        let gone = false;

        for (let st = 0; st < steps && !gone; st++) {
          s.x += sx;
          s.y += sy;

          // 打在栅栏上
          for (let fi = state.fences.length - 1; fi >= 0; fi--) {
            const f = state.fences[fi];
            if (Math.min(Math.abs(f.x1 - s.x), Math.abs(f.x2 - s.x)) > 60) continue;
            if (Math.min(Math.abs(f.y1 - s.y), Math.abs(f.y2 - s.y)) > 60) continue;
            const cp = fenceClosest(f, s.x, s.y);
            if (Math.hypot(cp.x - s.x, cp.y - s.y) > 10 * SCALE) continue;
            f.hp -= s.dmg * 0.7;
            f.hit = 0.12;
            if (f.hp <= 0) breakFence(fi);
            else puff(s.x, s.y, 2, '#d8a76a');
            if (!s.big) gone = true;
            break;
          }
          if (gone) break;

          // 命中单位：只看身边 3x3 格
          near.length = 0;
          const gx0 = Math.floor(s.x / CELL);
          const gy0 = Math.floor(s.y / CELL);
          for (let ax = gx0 - 1; ax <= gx0 + 1; ax++) {
            for (let ay = gy0 - 1; ay <= gy0 + 1; ay++) {
              const arr = grid.get(ax + ',' + ay);
              if (arr) for (let q = 0; q < arr.length; q++) near.push(arr[q]);
            }
          }

          for (let j = 0; j < near.length; j++) {
            const u = near[j];
            if (u.dead || (run.on ? (u.side || 0) === (s.side || 0) : u.k === s.k)) continue;
            const bf = u.big ? 2.05 : 1;
            const cy = u.y - 26 * SCALE * bf;
            const rr = (KINDS[u.k].r * 1.15 + 6) * SCALE * bf;
            if ((u.x - s.x) * (u.x - s.x) + (cy - s.y) * (cy - s.y) > rr * rr) continue;

            if (s.big) {
              if (s.hitSet.indexOf(u) < 0) {
                s.hitSet.push(u);
                hit(u, s.dmg, null, true);
                for (let q = 0; q < 3; q++) puff(u.x, u.y - 18 * SCALE, 1, '#ffe0b0');
              }
              continue;
            }
            if (s.splash > 0) {
              // 火魔法：距离短，但一炸一大片，边上一圈也被燎到
              for (let m = 0; m < units.length; m++) {
                const o = units[m];
                if (o.dead || (run.on ? (o.side || 0) === (s.side || 0) : o.k === s.k)) continue;
                const oy = o.y - 26 * SCALE;
                const dd = Math.hypot(o.x - s.x, oy - s.y);
                if (dd < s.splash) {
                  const falloff = dd < s.splash * 0.45 ? 1 : 0.62;
                  hit(o, Math.max(3, Math.round(s.dmg * falloff)), null, true);
                }
              }
              fireBurst(s.x, s.y, s.splash);
              state.scorch.push({ x: s.x, y: s.y + 26 * SCALE, r: s.splash * 0.62, life: 0.7, max: 0.7 });
              state.shake = Math.max(state.shake, 1.8);
            } else {
              hit(u, s.dmg, null, true);
            }
            gone = true;
            break;
          }
        }

        if (gone || s.life <= 0 || s.x < -60 || s.x > W + 60 || s.y < -60 || s.y > H + 60) {
          state.shots.splice(i, 1);
        }
      }
    }

    updateMines(dt);

    // 碎片
    for (let i = state.parts.length - 1; i >= 0; i--) {
      const p = state.parts[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 640 * dt;
      p.life -= dt;
      if (p.life <= 0 || p.y > H + 10) state.parts.splice(i, 1);
    }

    tryFuse(dt);

    for (let i = state.scorch.length - 1; i >= 0; i--) {
      state.scorch[i].life -= dt;
      if (state.scorch[i].life <= 0) state.scorch.splice(i, 1);
    }

    for (let i = 0; i < state.motes.length; i++) {
      const m = state.motes[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < -20) m.x = W + 20;
      if (m.x > W + 20) m.x = -20;
      if (m.y < -20) m.y = H + 20;
      if (m.y > H + 20) m.y = -20;
    }

    state.units = units.filter((u) => !u.dead);

    const c = KINDS.map(() => 0);
    for (let i = 0; i < state.units.length; i++) { const u = state.units[i]; if (!u.foe) c[u.k]++; }
    state.counts = c;
  }

  // ---------- 画 ----------
  function render() {
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#fffdf8');
    g.addColorStop(1, '#fdf1e2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 空中慢慢飘的小灰点，看着安静
    for (let i = 0; i < state.motes.length; i++) {
      const m = state.motes[i];
      ctx.globalAlpha = m.a * (0.55 + 0.45 * Math.sin(state.t * 0.6 + m.ph));
      ctx.fillStyle = '#9c9088';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 火魔法留在地上的焦痕
    for (let i = 0; i < state.scorch.length; i++) {
      const sc = state.scorch[i];
      const q = sc.life / sc.max;
      ctx.globalAlpha = 0.09 * q;
      ctx.fillStyle = '#6b5a4e';
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, sc.r * (1.1 - q * 0.1), sc.r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.26 * q;
      ctx.fillStyle = '#ff8a3c';
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, sc.r * 0.5 * q, sc.r * 0.2 * q, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 正在合体的队伍：脚下一圈进度环
    for (let k = 0; k < state.fuse.length; k++) {
      const f = state.fuse[k];
      if (f.t <= 0.15) continue;
      const q = Math.min(1, f.t / FUSE_TIME);
      const rr = (34 + 5 * Math.sin(state.t * 4)) * SCALE;
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = KINDS[k].color;
      ctx.lineWidth = 4 * SCALE;
      ctx.beginPath();
      ctx.ellipse(f.cx, f.cy + 2, rr, rr * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 4 * SCALE;
      ctx.beginPath();
      ctx.ellipse(f.cx, f.cy + 2, rr, rr * 0.34, 0, -Math.PI / 2, -Math.PI / 2 + q * Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 栅栏
    for (let i = 0; i < state.fences.length; i++) {
      const f = state.fences[i];
      const L = Math.hypot(f.x2 - f.x1, f.y2 - f.y1);
      const ang = Math.atan2(f.y2 - f.y1, f.x2 - f.x1);
      const q = Math.max(0, f.hp / f.maxHp);
      ctx.save();
      ctx.translate(f.x1, f.y1);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      // 影子
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(43,39,36,0.07)';
      ctx.beginPath();
      ctx.ellipse(L / 2, 2, L * 0.56, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 横梁（顺着线的方向）
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = q > 0.5 ? '#cf9a5c' : '#ac7a44';
      [-12, 0].forEach((yy) => {
        ctx.beginPath();
        ctx.roundRect(0, yy, L, 4.6, 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();

      // 木条（始终朝屏幕上方，不管线往哪画）
      const dxs = f.x2 - f.x1;
      const dys = f.y2 - f.y1;
      const n = Math.max(2, Math.round(L / 13));
      // 线越竖，木条越矮，免得叠成一坨
      const hgt = 8 + 12 * Math.abs(Math.cos(ang));
      for (let p2 = 0; p2 <= n; p2++) {
        const t = p2 / n;
        const px = dxs * t;
        const py = dys * t;
        const lean = (1 - q) * 4 * Math.sin(p2 * 2.1 + i * 1.7);
        ctx.fillStyle = q > 0.35 ? '#f2d0a4' : '#d0a878';
        ctx.beginPath();
        ctx.moveTo(px - 3.4 + lean, py - hgt);
        ctx.lineTo(px - 3.4 + lean, py + 1);
        ctx.lineTo(px + 3.4, py + 1);
        ctx.lineTo(px + 3.4, py - hgt);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px - 3.4 + lean, py - hgt);
        ctx.lineTo(px + lean, py - hgt - 6);
        ctx.lineTo(px + 3.4, py - hgt);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // 两端立柱
      [0, 1].forEach((tt) => {
        const px = dxs * tt;
        const py = dys * tt;
        ctx.fillStyle = '#b9824a';
        ctx.beginPath();
        ctx.roundRect(px - 3.4, py - 26, 6.8, 28, 2.4);
        ctx.fill();
        ctx.stroke();
      });
      // 受损血条
      if (q < 0.98) {
        ctx.fillStyle = 'rgba(43,39,36,0.18)';
        ctx.fillRect(0, -30, L, 3.4);
        ctx.fillStyle = q > 0.5 ? '#8ec98a' : q > 0.25 ? '#e8b45a' : '#e0685a';
        ctx.fillRect(0, -30, L * q, 3.4);
      }
      ctx.restore();
    }

    // 地雷
    for (let i = 0; i < state.mines.length; i++) {
      const m = state.mines[i];
      const armed = m.arm <= 0;
      const bl = armed ? 0.65 + 0.35 * Math.sin(m.t * 5) : 0.35 + 0.65 * Math.abs(Math.sin(m.t * 24));
      // 影子
      ctx.fillStyle = 'rgba(43,39,36,0.10)';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + 2, 11 * SCALE, 3.6 * SCALE, 0, 0, Math.PI * 2);
      ctx.fill();
      // 铁壳
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillStyle = '#514b43';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y - 5 * SCALE, 11.6 * SCALE, 7.6 * SCALE, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 高光
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(m.x - 3 * SCALE, m.y - 8 * SCALE, 3.8 * SCALE, 2 * SCALE, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // 三颗小钉
      ctx.fillStyle = '#8d867b';
      [-6.4, 0, 6.4].forEach((ox) => {
        ctx.beginPath();
        ctx.arc(m.x + ox * SCALE, m.y - 5 * SCALE, 1.7 * SCALE, 0, Math.PI * 2);
        ctx.fill();
      });
      // 闪的引信灯
      ctx.globalAlpha = 0.3 * bl;
      ctx.fillStyle = armed ? '#ff5a45' : '#ffcf5a';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 12.5 * SCALE, 6.4 * SCALE, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.max(0.4, bl);
      ctx.fillStyle = armed ? '#ff4d3d' : '#ffd05a';
      ctx.beginPath();
      ctx.arc(m.x, m.y - 12.5 * SCALE, 2.7 * SCALE, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(m.x - 0.8 * SCALE, m.y - 13.2 * SCALE, 0.9 * SCALE, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    const units = state.units;
    const size = 54 * SCALE;
    const top = size * (66 / 72);
    const span = Math.max(1, FIELD.bottom - FIELD.top);
    const depthOf = (y) => 0.8 + 0.36 * ((y - FIELD.top) / span);

    const sorted = units.slice().sort((a, b) => a.y - b.y);

    for (let i = 0; i < sorted.length; i++) {
      const u = sorted[i];
      const k = KINDS[u.k];
      const depth = depthOf(u.y);
      const bf = u.big ? 2.05 : 1;
      const s2 = size * depth * bf;
      const t2 = top * depth * bf;
      const bob = Math.sin(state.t * 7 + u.seed) * 1.2;
      const x = u.x + u.dir * u.lunge * depth;
      const y = u.y + bob;

      // 合体的大块头：脚下一圈光
      if (u.big) {
        const pr = k.r * 2.1 * depth * SCALE;
        ctx.globalAlpha = 0.16 + 0.06 * Math.sin(state.t * 3);
        ctx.fillStyle = u.foe ? '#e5382f' : k.color;
        ctx.beginPath();
        ctx.ellipse(u.x, u.y + 1, pr, pr * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = u.foe ? '#e5382f' : k.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(u.x, u.y + 1, pr * 0.8, pr * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // 敌方：脚下一圈警告红
      if (u.foe) {
        ctx.globalAlpha = 0.32 + 0.12 * Math.sin(state.t * 6 + u.seed);
        ctx.strokeStyle = '#e5382f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(u.x, u.y + 1, k.r * 1.55 * depth * SCALE * bf, k.r * 0.5 * depth * SCALE * bf, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // 影子
      ctx.fillStyle = 'rgba(43,39,36,0.10)';
      ctx.beginPath();
      ctx.ellipse(u.x, u.y + 1, k.r * 1.15 * depth * SCALE * bf, 3.4 * depth * SCALE * bf, 0, 0, Math.PI * 2);
      ctx.fill();

      // 冲锋风线
      if (k.charge && u.charge > 0.5) {
        ctx.strokeStyle = 'rgba(255,194,60,0.5)';
        ctx.lineWidth = 2;
        for (let q = 0; q < 3; q++) {
          const oy = y - 8 - q * 9;
          ctx.beginPath();
          ctx.moveTo(x - u.dir * (10 + q * 5), oy);
          ctx.lineTo(x - u.dir * (26 + q * 8), oy);
          ctx.stroke();
        }
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(u.dir, 1);
      if (u.flash > 0) ctx.globalAlpha = 0.45;
      ctx.drawImage((u.foe ? SPR_FOE : SPR)[k.id], -s2 / 2, -t2, s2, s2);
      ctx.restore();
    }

    for (let i = 0; i < state.shots.length; i++) {
      const s = state.shots[i];
      const k = KINDS[s.k];
      if (s.type === 'bigarrow') {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.ang);
        const L = 46 * SCALE;
        ctx.strokeStyle = '#7a5a3a';
        ctx.lineWidth = 5 * SCALE;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-L, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.fillStyle = s.side === 1 ? '#ffd7d2' : '#e8f4ff';
        ctx.strokeStyle = DARK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-12 * SCALE, -7 * SCALE);
        ctx.lineTo(-12 * SCALE, 7 * SCALE);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = s.side === 1 ? '#e5382f' : KINDS[1].color;
        ctx.beginPath();
        ctx.moveTo(-L, 0);
        ctx.lineTo(-L + 12 * SCALE, -8 * SCALE);
        ctx.lineTo(-L + 16 * SCALE, 0);
        ctx.lineTo(-L + 12 * SCALE, 8 * SCALE);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (s.type === 'arrow') {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.ang);
        ctx.strokeStyle = DARK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10 * SCALE, 0);
        ctx.lineTo(4 * SCALE, 0);
        ctx.stroke();
        ctx.fillStyle = s.side === 1 ? '#e5382f' : k.color;
        ctx.beginPath();
        ctx.arc(5 * SCALE, 0, 2.2 * SCALE, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // 火球：橙黄芯 + 一圈光 + 往后拖的火星
        const R = 5.4 * SCALE;
        for (let q = 3; q >= 1; q--) {
          ctx.globalAlpha = 0.16 * (4 - q);
          ctx.fillStyle = '#ff9a3c';
          ctx.beginPath();
          ctx.arc(s.x - Math.cos(s.ang) * q * 7 * SCALE, s.y - Math.sin(s.ang) * q * 7 * SCALE, R * (1 - q * 0.16), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        const fg = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, R * 2.4);
        fg.addColorStop(0, 'rgba(255,240,190,0.95)');
        fg.addColorStop(0.45, 'rgba(255,154,60,0.55)');
        fg.addColorStop(1, 'rgba(255,90,40,0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(s.x, s.y, R * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe9c9';
        ctx.beginPath();
        ctx.arc(s.x, s.y, R * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = 0; i < state.parts.length; i++) {
      const p = state.parts[i];
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 边缘轻轻压暗一点，画面更暖、更放松
    const vg = ctx.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.34, W / 2, H * 0.48, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(150,110,70,0)');
    vg.addColorStop(1, 'rgba(150,110,70,0.07)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    ctx.restore();
  }

  // ---------- 界面 ----------
  function drawIcon(canvas, kind) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    const s = canvas.width;
    g.drawImage(SPR[kind.id], s * 0.04, s * 0.02, s * 0.92, s * 0.92);
  }

  function drawFenceIcon(canvas) {
    const g = canvas.getContext('2d');
    const s = canvas.width;
    g.clearRect(0, 0, s, s);
    g.save();
    g.translate(s * 0.16, s * 0.22);
    const w = s * 0.68;
    const h = s * 0.52;
    g.strokeStyle = INK;
    g.lineWidth = s * 0.035;
    g.lineJoin = 'round';
    // 两根横梁
    [0.42, 0.72].forEach((q) => {
      g.fillStyle = '#c98f52';
      g.beginPath();
      g.roundRect(0, h * q, w, h * 0.11, h * 0.05);
      g.fill();
      g.stroke();
    });
    // 木条
    for (let i = 0; i <= 3; i++) {
      const px = (i / 3) * (w - s * 0.1);
      g.fillStyle = '#e8bd8c';
      g.beginPath();
      g.moveTo(px, 0);
      g.lineTo(px + s * 0.1, 0);
      g.lineTo(px + s * 0.1, h);
      g.lineTo(px, h);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(px, 0);
      g.lineTo(px + s * 0.05, -s * 0.07);
      g.lineTo(px + s * 0.1, 0);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.restore();
  }

  function drawMineIcon(canvas) {
    const g = canvas.getContext('2d');
    const s = canvas.width;
    g.clearRect(0, 0, s, s);
    g.save();
    g.translate(s * 0.5, s * 0.62);
    g.lineJoin = 'round';
    g.strokeStyle = INK;
    g.lineWidth = s * 0.035;
    // 壳
    g.fillStyle = '#5f5a52';
    g.beginPath();
    g.ellipse(0, 0, s * 0.28, s * 0.19, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // 高光
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.beginPath();
    g.ellipse(-s * 0.08, -s * 0.06, s * 0.09, s * 0.045, -0.4, 0, Math.PI * 2);
    g.fill();
    // 钉子
    g.fillStyle = '#8d867b';
    [-0.15, 0, 0.15].forEach((ox) => {
      g.beginPath();
      g.arc(s * ox, 0, s * 0.04, 0, Math.PI * 2);
      g.fill();
    });
    // 引信灯
    g.fillStyle = '#ff4d3d';
    g.beginPath();
    g.arc(0, -s * 0.19, s * 0.055, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.3;
    g.beginPath();
    g.arc(0, -s * 0.19, s * 0.12, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function buildUI() {
    const tray = $('tray');
    tray.innerHTML = '';

    KINDS.forEach((k, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'unit' + (idx === state.picked ? ' on' : '');
      btn.dataset.idx = String(idx);
      btn.title = k.name;
      btn.setAttribute('aria-label', k.name);

      const c = document.createElement('canvas');
      c.width = 72;
      c.height = 72;
      drawIcon(c, k);
      btn.appendChild(c);

      const label = document.createElement('span');
      label.textContent = k.name;
      btn.appendChild(label);

      btn.addEventListener('click', () => {
        state.picked = idx;
        [...tray.children].forEach((el) => el.classList.toggle('on', Number(el.dataset.idx) === idx));
        beep(440 + idx * 30, 0.05, 'sine', 0.013);
      });

      tray.appendChild(btn);
    });

    // 栅栏工具
    const fb = document.createElement('button');
    fb.type = 'button';
    fb.className = 'unit fence-tool';
    fb.dataset.idx = String(TOOL_FENCE);
    fb.title = 'Fence — draw walls, they have hit points';
    fb.setAttribute('aria-label', 'fence tool');
    const fc = document.createElement('canvas');
    fc.width = 72;
    fc.height = 72;
    drawFenceIcon(fc);
    fb.appendChild(fc);
    const fl = document.createElement('span');
    fl.textContent = 'Fence';
    fb.appendChild(fl);
    fb.addEventListener('click', () => {
      state.picked = TOOL_FENCE;
      [...tray.children].forEach((el) => el.classList.toggle('on', Number(el.dataset.idx) === TOOL_FENCE));
      beep(300, 0.05, 'sine', 0.013);
    });
    tray.appendChild(fb);

    // 地雷
    const mb = document.createElement('button');
    mb.type = 'button';
    mb.className = 'unit mine-tool';
    mb.dataset.idx = String(TOOL_MINE);
    mb.title = 'Mine — drag to drop mines, they blow up anyone who steps on them';
    mb.setAttribute('aria-label', 'mine tool');
    const mc = document.createElement('canvas');
    mc.width = 72;
    mc.height = 72;
    drawMineIcon(mc);
    mb.appendChild(mc);
    const ml = document.createElement('span');
    ml.textContent = 'Mine';
    mb.appendChild(ml);
    mb.addEventListener('click', () => {
      state.picked = TOOL_MINE;
      [...tray.children].forEach((el) => el.classList.toggle('on', Number(el.dataset.idx) === TOOL_MINE));
      beep(620, 0.05, 'sine', 0.013);
    });
    tray.appendChild(mb);

    const box = $('counts');
    box.innerHTML = '';
    KINDS.forEach((k) => {
      const row = document.createElement('div');
      row.className = 'crow';
      const c = document.createElement('canvas');
      c.width = 40;
      c.height = 40;
      c.className = 'cico';
      drawIcon(c, k);
      const n = document.createElement('b');
      n.textContent = '0';
      row.appendChild(c);
      row.appendChild(n);
      box.appendChild(row);
    });
  }

  let countTick = 0;
  function syncCounts() {
    const bs = $('counts').querySelectorAll('b');
    for (let i = 0; i < bs.length; i++) {
      const v = String(state.counts[i] || 0);
      if (bs[i].textContent !== v) bs[i].textContent = v;
    }
  }


  // ---------- 生存模式：一波一波守住画布 ----------
  const CARD_POOL = [
    { id: 'dmg', icon: '⚔', title: 'Sharper Steel', desc: '+20% damage for everything you paint', apply() { run.buff.dmg *= 1.2; } },
    { id: 'hp', icon: '🛡', title: 'Thicker Hide', desc: '+25% hp for everything you paint', apply() { run.buff.hp *= 1.25; } },
    { id: 'ink', icon: '🖌', title: 'Bottomless Well', desc: '+50% ink regeneration', apply() { run.buff.ink *= 1.5; } },
    { id: 'fuse', icon: '✨', title: 'Fast Fusion', desc: 'champions form 35% faster (8 alike)', apply() { run.buff.fuse *= 1.35; } },
    { id: 'wall', icon: '🧱', title: 'Repair Crew', desc: 'heal 30 base hp and +10 max', apply() { run.baseMax += 10; run.base = Math.min(run.baseMax, run.base + 30); } },
    { id: 'cash', icon: '💰', title: 'War Chest', desc: '+40 ink right now', apply() { run.ink = Math.min(160, run.ink + 40); } },
    { id: 'spd', icon: '🥾', title: 'Light Boots', desc: '+12% movement speed', apply() { run.spdBuff = (run.spdBuff || 1) * 1.12; } },
    { id: 'crit', icon: '💥', title: 'Bloodlust', desc: '+15% damage, but -8% hp', apply() { run.buff.dmg *= 1.15; run.buff.hp *= 0.92; } },
  ];

  let runBanner = null;
  let inkWarn = 0;

  function needInk() {
    inkWarn = 0.7;
    beep(150, 0.06, 'square', 0.01);
  }

  function banner(title, sub) {
    runBanner = { title, sub: sub || '', life: 1.7, max: 1.7 };
  }

  function runEls() {
    return {
      bar: $('runbar'),
      wave: $('runwave'),
      fill: $('runfill'),
      ink: $('runink'),
      score: $('runscore'),
      draft: $('draft'),
      cards: $('draftcards'),
      res: $('runres'),
      resTitle: $('runres-title'),
      resSub: $('runres-sub'),
    };
  }

  function hudTick(force) {
    if (!force && run.hudT > 0.12) return;
    run.hudT = 0;
    const e = runEls();
    if (!e.bar) return;
    e.bar.classList.toggle('hidden', !run.on);
    if (!run.on) return;
    e.wave.textContent = 'WAVE ' + Math.max(1, run.wave) + ' / ' + run.total;
    e.fill.style.width = Math.max(0, (run.base / run.baseMax) * 100) + '%';
    e.ink.textContent = 'INK ' + Math.floor(run.ink);
    e.score.textContent = run.score + ' pts';
  }

  function onFoeKill(u) {
    if (!run.on) return;
    run.combo = run.comboT > 0 ? run.combo + 1 : 1;
    run.comboT = 2.1;
    const mult = 1 + Math.min(9, run.combo - 1) * 0.2;
    run.score += Math.round(12 * mult);
    run.ink = Math.min(180, run.ink + 1.2 + run.wave * 0.22);
    run.kills++;
    if (run.combo >= 3 && run.combo % 3 === 0) beep(700 + run.combo * 20, 0.05, 'sine', 0.012);
    hudTick(true);
  }

  function startRun() {
    run.on = true;
    run.wave = 0;
    run.base = 100; run.baseMax = 100;
    run.ink = 34; run.score = 0; run.combo = 0; run.comboT = 0; run.kills = 0;
    run.buff = { dmg: 1, hp: 1, ink: 1, fuse: 1 };
    run.spdBuff = 1;
    run.leak = 0;
    run.queue = []; run.waveT = 0; run.phase = 'prep';
    run.cards = [];
    state.units = []; state.shots = []; state.fences = []; state.mines = [];
    state.parts = []; state.scorch = [];
    state.fuse = KINDS.map(() => ({ t: 0, cx: 0, cy: 0 }));
    document.body.classList.add('running');
    const hint = $('hint');
    if (hint) hint.classList.add('gone');
    const btn = $('challenge');
    if (btn) { btn.textContent = 'Quit run'; btn.classList.add('on'); }
    const e = runEls();
    if (e.res) e.res.classList.add('hidden');
    if (e.draft) e.draft.classList.add('hidden');
    hudTick(true);
    nextWave();
  }

  function exitRun() {
    run.on = false;
    run.phase = 'idle';
    window.__ppPaused = false;
    document.body.classList.remove('running');
    const btn = $('challenge');
    if (btn) { btn.textContent = '⚔ Challenge'; btn.classList.remove('on'); }
    const e = runEls();
    if (e.bar) e.bar.classList.add('hidden');
    if (e.draft) e.draft.classList.add('hidden');
    if (e.res) e.res.classList.add('hidden');
    state.units = state.units.filter((u) => !u.foe);
  }

  function nextWave() {
    run.wave++;
    if (run.wave > run.total) { finishRun(true); return; }
    const n = Math.min(24, 4 + run.wave * 2);
    const mul = 1 + (run.wave - 1) * 0.15;
    const atkMul = 1 + (run.wave - 1) * 0.09;
    run.queue = [];
    for (let i = 0; i < n; i++) {
      let k = Math.floor(Math.random() * 5);
      if (run.wave >= 4 && Math.random() < 0.4) k = Math.random() < 0.5 ? 3 : 4;
      run.queue.push({ k, at: i * Math.max(0.18, 0.42 - run.wave * 0.02), mul, atkMul });
    }
    run.waveT = 0;
    run.phase = 'wave';
    banner('WAVE ' + run.wave, run.wave === run.total ? 'final wave — hold the pit' : n + ' incoming');
    beep(520, 0.1, 'triangle', 0.02);
    hudTick(true);
  }

  function updateRun(dt) {
    if (!run.on) return;
    if (run.hudT !== undefined) run.hudT += dt;
    if (run.comboT > 0) {
      run.comboT -= dt;
      if (run.comboT <= 0) run.combo = 0;
    }
    if (runBanner) {
      runBanner.life -= dt;
      if (runBanner.life <= 0) runBanner = null;
    }
    if (inkWarn > 0) inkWarn -= dt;

    if (run.phase === 'wave') {
      run.ink = Math.min(180, run.ink + dt * ((1.3 + run.wave * 0.34) * (run.buff.ink || 1)));
      run.waveT += dt;
      while (run.queue.length && run.queue[0].at <= run.waveT) {
        const q = run.queue.shift();
        const x = W - 18 - Math.random() * Math.min(90, W * 0.12);
        const y = FIELD.top + Math.random() * (FIELD.bottom - FIELD.top);
        spawn(q.k, x, y, { side: 1, mul: q.mul, atkMul: q.atkMul });
      }

      // 敌人冲到最左边：砸基地
      let leaked = 0;
      for (let i = 0; i < state.units.length; i++) {
        const u = state.units[i];
        if (!u.foe || u.dead) continue;
        if (u.x < 30) { u.dead = true; leaked++; }
      }
      if (leaked) {
        run.leak = (run.leak || 0) + leaked;
        run.base -= leaked * (7 + run.wave * 1.2);
        state.shake = Math.max(state.shake, 3.2);
        beep(110, 0.16, 'square', 0.02);
        if (run.base <= 0) { run.base = 0; finishRun(false); return; }
      }

      const foes = state.units.some((u) => u.foe && !u.dead);
      if (!run.queue.length && !foes) {
        run.phase = 'cleared';
        const bonus = run.leak ? 0 : 15 + run.wave * 4;
        if (run.leak) banner('WAVE ' + run.wave + ' — BASE HIT', run.leak + ' leaked through');
        else banner('WAVE ' + run.wave + ' CLEAR', '+' + Math.round(bonus) + ' ink');
        run.ink = Math.min(180, run.ink + bonus);
        if (!run.leak) run.base = Math.min(run.baseMax, run.base + 5);
        run.leak = 0;
        beep(680, 0.12, 'triangle', 0.018);
        window.setTimeout(() => { if (run.on && run.phase === 'cleared') openDraft(); }, 900);
      }
      if (run.hudT > 0.12) { run.hudT = 0; hudTick(); }
    }
  }

  function openDraft() {
    run.phase = 'draft';
    window.__ppPaused = true;
    const e = runEls();
    if (!e.draft) { window.__ppPaused = false; nextWave(); return; }
    const pool = CARD_POOL.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    e.cards.innerHTML = '';
    pool.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      b.innerHTML = '<span class="ci">' + c.icon + '</span><b>' + c.title + '</b><span class="cd">' + c.desc + '</span>';
      b.addEventListener('click', () => {
        c.apply();
        beep(560, 0.1, 'triangle', 0.018);
        e.draft.classList.add('hidden');
        window.__ppPaused = false;
        hudTick(true);
        nextWave();
      });
      e.cards.appendChild(b);
    });
    e.draft.classList.remove('hidden');
  }

  function finishRun(won) {
    run.phase = won ? 'win' : 'over';
    window.__ppPaused = true;
    const e = runEls();
    if (!e.res) return;
    const left = Math.round((run.base / run.baseMax) * 100);
    let rank = 'D';
    if (won) rank = left > 80 ? 'S' : left > 55 ? 'A' : left > 30 ? 'B' : 'C';
    if (run.score > run.best) {
      run.best = run.score;
      try { localStorage.setItem('pp_best', String(run.best)); } catch (err) { /* ignore */ }
    }
    e.resTitle.textContent = won ? 'You held the pit — ' + rank + ' rank' : 'The pit overran you';
    e.resSub.textContent = 'wave ' + Math.min(run.wave, run.total) + '/' + run.total
      + ' · ' + run.kills + ' kills · ' + run.score + ' pts · best ' + run.best;
    e.res.classList.remove('hidden');
    beep(won ? 720 : 130, 0.24, won ? 'triangle' : 'sine', 0.05);
  }

  function drawRunOverlay() {
    if (!run.on) return;
    // 连击
    if (run.combo >= 2 && run.comboT > 0) {
      const a = Math.min(1, run.comboT / 0.6);
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5c8a';
      ctx.font = '900 ' + Math.round(30 * SCALE) + 'px -apple-system, Arial, sans-serif';
      ctx.fillText('x' + run.combo, W / 2, 92 * SCALE + 40);
      ctx.restore();
    }
    // 波次横幅
    if (runBanner) {
      const k = 1 - runBanner.life / runBanner.max;
      const a = Math.min(1, Math.min(k * 6, (1 - k) * 4));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#2b2724';
      ctx.font = '900 ' + Math.round(34 * SCALE) + 'px -apple-system, Arial, sans-serif';
      ctx.fillText(runBanner.title, W / 2, H * 0.34);
      if (runBanner.sub) {
        ctx.globalAlpha = a * 0.7;
        ctx.fillStyle = '#7d6a58';
        ctx.font = '600 ' + Math.round(14 * SCALE) + 'px -apple-system, Arial, sans-serif';
        ctx.fillText(runBanner.sub, W / 2, H * 0.34 + 26 * SCALE);
      }
      ctx.restore();
    }
    if (inkWarn > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, inkWarn * 1.6) * 0.8;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e5382f';
      ctx.font = '800 ' + Math.round(15 * SCALE) + 'px -apple-system, Arial, sans-serif';
      ctx.fillText('not enough ink', W / 2, FIELD.bottom - 18);
      ctx.restore();
    }
  }

  function buildRunUI() {
    const btn = $('challenge');
    if (btn) {
      btn.addEventListener('click', () => {
        if (run.on) {
          exitRun();
        } else {
          startRun();
        }
      });
    }
    const again = $('runagain');
    if (again) again.addEventListener('click', () => {
      const e = runEls();
      if (e.res) e.res.classList.add('hidden');
      startRun();
    });
    const quit = $('runquit');
    if (quit) quit.addEventListener('click', () => {
      const e = runEls();
      if (e.res) e.res.classList.add('hidden');
      exitRun();
    });
    hudTick(true);
  }

  // ---------- 尺寸 ----------
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    ARENA.width = Math.round(W * dpr);
    ARENA.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const tray = document.getElementById('tray');
    const trayTop = tray && tray.getBoundingClientRect().top > 0 ? tray.getBoundingClientRect().top : H - 100;
    FIELD.top = Math.round(H < 620 ? 96 : 112);
    FIELD.bottom = Math.round(Math.min(H - 30, trayTop - 16));
    SCALE = Math.max(0.85, Math.min(1.9, Math.min(W / 820, H / 660)));

    state.units.forEach((u) => {
      u.x = clampX(u.x);
      u.y = clampY(u.y);
    });
    state.mines.forEach((m) => {
      m.x = clampX(m.x);
      m.y = clampY(m.y);
    });

    if (!state.motes.length) {
      for (let i = 0; i < 34; i++) {
        state.motes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 9,
          vy: -4 - Math.random() * 8,
          r: 1 + Math.random() * 2.2,
          a: 0.06 + Math.random() * 0.12,
          ph: Math.random() * 9,
        });
      }
    }
  }

  $('reset').addEventListener('click', () => {
    if (run.on) { exitRun(); }
    state.units = [];
    state.shots = [];
    state.fences = [];
    state.mines = [];
    state.parts = [];
    state.scorch = [];
    state.fuse = KINDS.map(() => ({ t: 0, cx: 0, cy: 0 }));
    state.counts = KINDS.map(() => 0);
    syncCounts();
    beep(220, 0.1, 'sine', 0.014);
  });

  $('mute').addEventListener('click', () => {
    muted = !muted;
    $('mute').classList.toggle('off', muted);
  });

  // ---------- 主循环 ----------
  let last = 0;
  function frame(now) {
    if (!last) last = now;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!window.__ppPaused) {
      try {
        update(dt);
        render();
        drawRunOverlay();
      } catch (err) {
        state.errCount = (state.errCount || 0) + 1;
        if (state.errCount < 4 && window.console) console.error('[paint-war]', err);
      }
      countTick += dt;
      if (countTick > 0.2) {
        countTick = 0;
        syncCounts();
      }
    }
    requestAnimationFrame(frame);
  }

  window.__pp = state;
  window.__ppUpdate = update;
  window.__ppRender = render;
  window.__ppField = FIELD;
  window.__ppSpawn = spawn;
  window.__ppResize = resize;
  window.__ppRun = run;
  window.__ppStartRun = startRun;
  window.__ppRender = render;
  window.__ppSprite = (id, foe) => (foe ? SPR_FOE : SPR)[id];

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  buildUI();
  buildRunUI();
  resize();

  state.counts = KINDS.map(() => 0);
  syncCounts();
  requestAnimationFrame(frame);
})();
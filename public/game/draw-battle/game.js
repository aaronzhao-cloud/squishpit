/* Draw Battle — paint two little armies and watch them wreck each other. No start button. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ARENA = $('arena');
  const ctx = ARENA.getContext('2d');
  const INK = '#33302c';
  const BG = '#fdfbf6';
  const CAP = 420;
  const DPR = Math.min(2, window.devicePixelRatio || 1);

  let W = 0, H = 0, SCALE = 1;

  // ---------- 音效（WebAudio，无素材） ----------
  let ac = null, muted = false;
  function beep(freq, dur = 0.05, type = 'sine', vol = 0.02) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = vol;
      o.connect(g).connect(ac.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.stop(ac.currentTime + dur);
    } catch (e) { /* 静默失败：没声音也要能玩 */ }
  }  function buildSprite(kind) {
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
// ---------- 兵种 ----------
  const KIND_LIST = [
    { id: 'sword',  name: 'Soldier', hp: 120, atk: 9,  cd: 0.52, reach: 30,  spd: 64,  r: 11 },
    { id: 'archer', name: 'Archer',  hp: 80,  atk: 8,  cd: 0.95, reach: 260, spd: 52,  r: 11, shot: 'arrow' },
    { id: 'mage',   name: 'Mage',    hp: 70,  atk: 7,  cd: 1.45, reach: 170, spd: 44,  r: 11, shot: 'fire', splash: 54 },
    { id: 'axe',    name: 'Brute',   hp: 210, atk: 17, cd: 1.1,  reach: 34,  spd: 42,  r: 13 },
    { id: 'knight', name: 'Knight',  hp: 160, atk: 11, cd: 0.78, reach: 38,  spd: 82,  r: 14, charge: true },
  ];
  const KIND = {};
  KIND_LIST.forEach((k) => { KIND[k.id] = k; });

  const SPR = {};
  KIND_LIST.forEach((k) => { SPR[k.id] = buildSprite(k.id); });

  // 队伍染色：同一张立绘，蓝队/红队各染一遍，形状不变，颜色一眼分得清
  const SPR_TEAM = [{}, {}];
  const TEAM_INK = ['#2f6fe0', '#e5382f'];
  [0, 1].forEach((team) => {
    KIND_LIST.forEach((k) => {
      const src = SPR[k.id];
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      const g = c.getContext('2d');
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = 0.62;
      g.fillStyle = TEAM_INK[team];
      g.fillRect(0, 0, c.width, c.height);
      SPR_TEAM[team][k.id] = c;
    });
  });

  // 调色板上的兵种图标直接用同一张立绘，避免图片跟场上长得不一样
  KIND_LIST.forEach((k) => {
    const el = document.querySelector(`[data-tool="${k.id}"]`);
    if (!el) return;
    const img = document.createElement('img');
    img.src = SPR_TEAM[0][k.id].toDataURL();
    img.alt = '';
    el.insertBefore(img, el.firstChild);
  });

  const WALL = { hp: 70, w: 30, h: 30 };

  const state = {
    units: [], shots: [], walls: [], mines: [], fx: [],
    tool: 'sword',
    team: 0,
    brush: 2,
    paused: false,
    kills: [0, 0],
    errCount: 0,
    shake: 0,
    time: 0,
  };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------- 画布尺寸 ----------
  function resize() {
    const rect = ARENA.getBoundingClientRect();
    W = Math.max(320, Math.round(rect.width));
    H = Math.max(260, Math.round(rect.height));
    ARENA.width = Math.round(W * DPR);
    ARENA.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    SCALE = clamp(Math.min(W / 760, H / 420), 0.9, 1.5);
  }

  // ---------- 生成与擦除 ----------
  function spawn(kindId, team, x, y) {
    const k = KIND[kindId];
    if (!k || state.units.length >= CAP) return null;
    const u = {
      id: Math.floor(Math.random() * 1e9),
      kind: kindId,
      team,
      x: clamp(x, 12, W - 12),
      y: clamp(y, 16, H - 10),
      hp: k.hp,
      maxHp: k.hp,
      atk: k.atk,
      reach: k.reach * (0.9 + SCALE * 0.1),
      spd: k.spd,
      r: k.r,
      cd: Math.random() * k.cd,
      face: team === 0 ? 1 : -1,
      bob: Math.random() * 6.28,
      hurt: 0,
      vx: 0,
      vy: 0,
      dashT: 0,
    };
    state.units.push(u);
    return u;
  }

  function spawnWall(x, y) {
    if (state.walls.length > 90) return;
    state.walls.push({ x, y, hp: WALL.hp, maxHp: WALL.hp, hurt: 0 });
  }

  function spawnMine(x, y) {
    if (state.mines.length > 40) return;
    state.mines.push({ x, y, t: 0, arm: 0.55 });
  }

  function erase(x, y, r) {
    const rr = r * r;
    state.units = state.units.filter((u) => (u.x - x) ** 2 + (u.y - y) ** 2 > rr);
    state.walls = state.walls.filter((w) => (w.x - x) ** 2 + (w.y - y) ** 2 > rr);
    state.mines = state.mines.filter((m) => (m.x - x) ** 2 + (m.y - y) ** 2 > rr);
  }

  // ---------- 战斗 ----------
  function damage(u, dmg, fromX, fromY, kind) {
    if (!isFinite(dmg)) dmg = 1;
    u.hp -= dmg;
    u.hurt = 0.18;
    if (kind === 'blunt' && isFinite(fromX)) {
      const dx = u.x - fromX, dy = u.y - fromY;
      const d = Math.hypot(dx, dy) || 1;
      u.vx += (dx / d) * 62;
      u.vy += (dy / d) * 34;
    }
    if (u.hp <= 0) {
      state.fx.push({ type: 'poof', x: u.x, y: u.y, t: 0, life: 0.45, team: u.team });
      state.kills[u.team === 0 ? 1 : 0] += 1;
      if (Math.random() < 0.5) beep(rnd(180, 260), 0.06, 'triangle', 0.012);
    }
  }

  function nearestEnemy(u) {
    let best = null, bd = 1e9;
    for (const o of state.units) {
      if (o.team === u.team || o.hp <= 0) continue;
      const d = (o.x - u.x) ** 2 + (o.y - u.y) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  function fire(u, target) {
    const k = KIND[u.kind];
    const from = { x: u.x, y: u.y - 30 * SCALE };
    const to = { x: target.x, y: target.y - 26 * SCALE };
    const dx = to.x - from.x, dy = to.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const spd = k.shot === 'arrow' ? 460 : 300;
    state.shots.push({
      x: from.x, y: from.y,
      vx: (dx / d) * spd, vy: (dy / d) * spd,
      dmg: k.atk, team: u.team, type: k.shot, splash: k.splash || 0, life: 1.6,
    });
    beep(k.shot === 'arrow' ? 720 : 420, 0.04, k.shot === 'arrow' ? 'square' : 'sine', 0.008);
  }

  function step(dt) {
    state.time += dt;

    // 单位
    for (const u of state.units) {
      u.hurt = Math.max(0, u.hurt - dt);
      u.bob += dt * (6 + Math.hypot(u.vx, u.vy) * 0.06);

      // 击退衰减
      if (u.vx || u.vy) {
        u.x += u.vx * dt;
        u.y += u.vy * dt;
        u.vx *= 0.86;
        u.vy *= 0.86;
        if (Math.abs(u.vx) < 1) u.vx = 0;
        if (Math.abs(u.vy) < 1) u.vy = 0;
      }

      const t = nearestEnemy(u);
      u.cd -= dt;
      if (!t) {
        u.x = clamp(u.x, 15, W - 15);
        u.y = clamp(u.y, 20, H - 12);
        continue;
      }

      const dx = t.x - u.x, dy = t.y - u.y;
      const dist = Math.hypot(dx, dy) || 1;
      u.face = dx >= 0 ? 1 : -1;
      const k = KIND[u.kind];

      if (dist > u.reach * 0.92) {
        let sp = u.spd;
        if (k.charge) {
          u.dashT -= dt;
          if (u.dashT <= 0) u.dashT = 1.6 + Math.random();
          sp = u.dashT > 1.1 ? u.spd * 2 : u.spd;
        }
        const slot = (Math.sin(u.bob * 0.4) * 0.35);
        u.x += (dx / dist) * sp * dt;
        u.y += (dy / dist) * sp * dt * 0.8 + slot * sp * dt * 0.25;
      } else if (u.cd <= 0) {
        u.cd = k.cd * (0.9 + Math.random() * 0.2);
        if (k.shot) fire(u, t);
        else {
          damage(t, u.atk * (0.85 + Math.random() * 0.35), u.x, u.y, 'blunt');
          state.fx.push({ type: 'hit', x: (u.x + t.x) / 2, y: t.y - 26 * SCALE, t: 0, life: 0.18, team: u.team });
          beep(rnd(300, 380), 0.04, 'square', 0.01);
        }
      }

      u.x = clamp(u.x, 14, W - 14);
      u.y = clamp(u.y, 18, H - 10);
    }

    // 单位互推：让一排兵看得清是个兵，而不是一坨颜料
    const CELL = 40;
    const grid = new Map();
    for (const u of state.units) {
      const key = ((u.x / CELL) | 0) + ',' + ((u.y / CELL) | 0);
      let arr = grid.get(key);
      if (!arr) grid.set(key, (arr = []));
      arr.push(u);
    }
    for (const u of state.units) {
      const cx = (u.x / CELL) | 0, cy = (u.y / CELL) | 0;
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const arr = grid.get(gx + ',' + gy);
          if (!arr) continue;
          for (const o of arr) {
            if (o === u) continue;
            const dx = u.x - o.x, dy = u.y - o.y;
            const min = (u.r + o.r) * 0.62 * SCALE;
            const d2 = dx * dx + dy * dy;
            if (d2 > min * min || d2 < 0.0001) continue;
            const d = Math.sqrt(d2);
            const push = (min - d) * 0.35;
            u.x += (dx / d) * push;
            u.y += (dy / d) * push * 0.7;
          }
        }
      }
    }

    // 墙体阻挡：把单位从方块里推出来，同时啃墙
    for (const u of state.units) {
      for (const w of state.walls) {
        const dx = u.x - w.x, dy = u.y - w.y;
        const ox = WALL.w / 2 + u.r * 0.7;
        const oy = WALL.h / 2 + u.r * 0.35;
        if (Math.abs(dx) < ox && Math.abs(dy) < oy && w.hp > 0) {
          if (ox - Math.abs(dx) < oy - Math.abs(dy)) u.x = w.x + Math.sign(dx || 1) * ox;
          else u.y = w.y + Math.sign(dy || 1) * oy;
          if (u.cd <= 0) {
            u.cd = 0.5;
            w.hp -= u.atk * 0.7;
            w.hurt = 0.15;
            state.fx.push({ type: 'hit', x: w.x, y: w.y, t: 0, life: 0.16, team: u.team });
          }
        }
      }
    }
    state.walls = state.walls.filter((w) => w.hp > 0);
    state.walls.forEach((w) => { w.hurt = Math.max(0, w.hurt - dt); });

    // 子弹
    for (const s of state.shots) {
      s.life -= dt;
      const steps = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vy) * dt) / 9));
      for (let i = 0; i < steps && s.life > 0; i++) {
        s.x += (s.vx * dt) / steps;
        s.y += (s.vy * dt) / steps;
        let hit = false;
        for (const u of state.units) {
          if (u.team === s.team || u.hp <= 0) continue;
          if ((u.x - s.x) ** 2 + (u.y - 26 * SCALE - s.y) ** 2 < (u.r + 5) ** 2) {
            damage(u, s.dmg, s.x, s.y, 'shot');
            state.fx.push({ type: 'hit', x: s.x, y: s.y, t: 0, life: 0.18, team: s.team });
            if (s.splash) {
              for (const o of state.units) {
                if (o.team === s.team || o === u) continue;
                if ((o.x - s.x) ** 2 + (o.y - s.y) ** 2 < s.splash ** 2) damage(o, s.dmg * 0.55, s.x, s.y, 'shot');
              }
              state.fx.push({ type: 'boom', x: s.x, y: s.y, t: 0, life: 0.3, team: s.team });
            }
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const w of state.walls) {
            if (Math.abs(w.x - s.x) < WALL.w / 2 + 3 && Math.abs(w.y - s.y) < WALL.h / 2 + 3) {
              w.hp -= s.dmg;
              w.hurt = 0.15;
              hit = true;
              break;
            }
          }
        }
        if (hit) { s.life = 0; break; }
        if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) { s.life = 0; break; }
      }
    }
    state.shots = state.shots.filter((s) => s.life > 0);

    // 地雷
    for (const m of state.mines) {
      m.t += dt;
      if (m.t < m.arm) continue;
      const victim = state.units.find((u) => (u.x - m.x) ** 2 + (u.y - m.y) ** 2 < 30 ** 2);
      if (!victim) continue;
      m.dead = true;
      state.shake = Math.min(10, state.shake + 7);
      state.fx.push({ type: 'boom', x: m.x, y: m.y, t: 0, life: 0.4, team: -1 });
      beep(120, 0.18, 'sawtooth', 0.03);
      for (const u of state.units) {
        const d = Math.hypot(u.x - m.x, u.y - m.y);
        if (d < 74) damage(u, 42 * (1 - d / 90), m.x, m.y, 'blunt');
      }
    }
    state.mines = state.mines.filter((m) => !m.dead && m.t < 30);

    // 特效
    for (const f of state.fx) f.t += dt;
    state.fx = state.fx.filter((f) => f.t < f.life);

    state.units = state.units.filter((u) => u.hp > 0);
    state.shake *= 0.86;
  }

  // ---------- 绘制 ----------
  function drawUnit(u) {
    const k = KIND[u.kind];
    const img = SPR_TEAM[u.team][u.kind];
    const s = (0.30 + (k.r - 11) * 0.006) * SCALE;
    const bob = Math.sin(u.bob) * 1.6 * SCALE;
    const w = img.width * s, h = img.height * s;

    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#3b342c';
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 1, u.r * 0.9 * SCALE, u.r * 0.38 * SCALE, 0, 0, 6.283);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(u.x, u.y + bob);
    ctx.scale(u.face, 1);
    ctx.drawImage(img, -w / 2, -h + 6 * SCALE, w, h);
    ctx.restore();

    if (u.hurt > 0) {
      ctx.save();
      ctx.globalAlpha = u.hurt * 3;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(u.x, u.y - h * 0.5, u.r * 1.5 * SCALE, 0, 6.283);
      ctx.fill();
      ctx.restore();
    }

    if (u.hp < u.maxHp) {
      const bw = 24 * SCALE;
      const barY = u.y - h * 0.9;
      const p = clamp(u.hp / u.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(40,36,32,0.16)';
      ctx.fillRect(u.x - bw / 2, barY, bw, 3.5 * SCALE);
      ctx.fillStyle = TEAM_INK[u.team];
      ctx.fillRect(u.x - bw / 2, barY, bw * p, 3.5 * SCALE);
    }
  }

  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const sx = (Math.random() - 0.5) * state.shake;
    const sy = (Math.random() - 0.5) * state.shake;
    ctx.translate(sx, sy);

    ctx.fillStyle = BG;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    // 极淡点阵：给空旷的场地一点尺度感
    ctx.fillStyle = 'rgba(60,52,44,0.07)';
    const GAP = 28;
    for (let gx = GAP / 2; gx < W; gx += GAP) {
      for (let gy = GAP / 2; gy < H; gy += GAP) {
        ctx.fillRect(gx, gy, 1.6, 1.6);
      }
    }

    // 中线：只在两边都有兵时给一点视觉提示
    const hasBlue = state.units.some((u) => u.team === 0);
    const hasRed = state.units.some((u) => u.team === 1);
    if (hasBlue && hasRed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(60,52,44,0.07)';
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.moveTo(W / 2, 24);
      ctx.lineTo(W / 2, H - 24);
      ctx.stroke();
      ctx.restore();
    }

    // 墙
    for (const w of state.walls) {
      const p = clamp(w.hp / w.maxHp, 0, 1);
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.fillStyle = w.hurt > 0 ? '#b98b5e' : '#a97a4d';
      ctx.strokeStyle = '#7d552f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-WALL.w / 2, -WALL.h / 2, WALL.w, WALL.h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-WALL.w / 2 + 3, -WALL.h / 2 + 3, WALL.w - 6, 3);
      ctx.restore();
      if (p < 1) {
        ctx.fillStyle = 'rgba(40,36,32,0.2)';
        ctx.fillRect(w.x - 13, w.y - 18, 26, 2.5);
        ctx.fillStyle = '#7d552f';
        ctx.fillRect(w.x - 13, w.y - 18, 26 * p, 2.5);
      }
    }

    // 地雷
    for (const m of state.mines) {
      const armed = m.t >= m.arm;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.fillStyle = '#4a4340';
      ctx.beginPath();
      ctx.ellipse(0, 2, 11, 6.5, 0, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = '#6d645f';
      ctx.beginPath();
      ctx.arc(0, -2.5, 7.5, Math.PI, 0);
      ctx.fill();
      if (armed) {
        ctx.fillStyle = (Math.sin(state.time * 8) > 0) ? '#ff5a4d' : '#8a3b34';
        ctx.beginPath();
        ctx.arc(0, -7, 1.9, 0, 6.283);
        ctx.fill();
      }
      ctx.restore();
    }

    // 单位按脚底 y 排序，形成前后层次
    const sorted = state.units.slice().sort((a, b) => a.y - b.y);
    for (const u of sorted) drawUnit(u);

    // 子弹
    for (const s of state.shots) {
      if (s.type === 'arrow') {
        const a = Math.atan2(s.vy, s.vx);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(a);
        ctx.strokeStyle = '#5d5348';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(7, 0);
        ctx.stroke();
        ctx.fillStyle = TEAM_INK[s.team];
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(2, -2.8);
        ctx.lineTo(2, 2.8);
        ctx.fill();
        ctx.restore();
      } else {
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 9);
        g.addColorStop(0, '#ffd166');
        g.addColorStop(0.5, 'rgba(255,130,60,0.85)');
        g.addColorStop(1, 'rgba(255,90,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 9, 0, 6.283);
        ctx.fill();
      }
    }

    // 特效
    for (const f of state.fx) {
      const p = f.t / f.life;
      if (f.type === 'hit') {
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = f.team >= 0 ? TEAM_INK[f.team] : '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 5 + p * 10, 0, 6.283);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * 6.283 + p * 2;
          ctx.beginPath();
          ctx.moveTo(f.x + Math.cos(a) * 6, f.y + Math.sin(a) * 6);
          ctx.lineTo(f.x + Math.cos(a) * (9 + p * 8), f.y + Math.sin(a) * (9 + p * 8));
          ctx.stroke();
        }
        ctx.restore();
      } else if (f.type === 'boom') {
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = 'rgba(255,150,60,0.5)';
        ctx.beginPath();
        ctx.arc(f.x, f.y, 10 + p * 60, 0, 6.283);
        ctx.fill();
        ctx.strokeStyle = '#ff7a3d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 14 + p * 66, 0, 6.283);
        ctx.stroke();
        ctx.restore();
      } else if (f.type === 'poof') {
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = f.team >= 0 ? TEAM_INK[f.team] : '#8a8078';
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * 6.283 + 0.6;
          const d = 6 + p * 22;
          ctx.beginPath();
          ctx.arc(f.x + Math.cos(a) * d, f.y - 20 + Math.sin(a) * d * 0.7, 4 * (1 - p) + 1, 0, 6.283);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 笔刷提示
    if (pointer.inside && !state.paused) {
      const r = brushRadius();
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = TEAM_INK[state.team];
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, r, 0, 6.283);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---------- 输入 ----------
  const pointer = { down: false, inside: false, x: 0, y: 0, px: 0, py: 0, erase: false };
  const isTerrain = (t) => t === 'wall' || t === 'mine';
  const brushRadius = () => (isTerrain(state.tool) ? 16 : 22 + state.brush * 12);

  function toLocal(e) {
    const r = ARENA.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function paintAt(x, y) {
    if (state.tool === 'wall') { spawnWall(x, y); return; }
    if (state.tool === 'mine') { spawnMine(x, y); return; }
    spawn(state.tool, state.team, x + rnd(-6, 6), y + rnd(-5, 5));
  }

  function strokeTo(x, y) {
    const dx = x - pointer.px, dy = y - pointer.py;
    const dist = Math.hypot(dx, dy);
    const gap = (isTerrain(state.tool) ? 30 : 24 + state.brush * 8) * SCALE;
    if (dist < gap) return;
    const n = Math.min(14, Math.floor(dist / gap));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      paintAt(pointer.px + dx * t, pointer.py + dy * t);
    }
    pointer.px = x;
    pointer.py = y;
  }

  ARENA.addEventListener('pointerdown', (e) => {
    ARENA.setPointerCapture(e.pointerId);
    const p = toLocal(e);
    pointer.down = true;
    pointer.erase = e.button === 2;
    pointer.x = pointer.px = p.x;
    pointer.y = pointer.py = p.y;
    if (pointer.erase) erase(p.x, p.y, 34);
    else paintAt(p.x, p.y);
    if (state.paused) state.paused = false, syncHud();
  });
  ARENA.addEventListener('pointermove', (e) => {
    const p = toLocal(e);
    pointer.inside = true;
    pointer.x = p.x;
    pointer.y = p.y;
    if (!pointer.down) return;
    if (pointer.erase) erase(p.x, p.y, 30);
    else strokeTo(p.x, p.y);
  });
  ARENA.addEventListener('pointerup', () => { pointer.down = false; });
  ARENA.addEventListener('pointerleave', () => { pointer.inside = false; pointer.down = false; });
  ARENA.addEventListener('contextmenu', (e) => e.preventDefault());
  ARENA.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.brush = clamp(state.brush + (e.deltaY > 0 ? -1 : 1), 0, 4);
    syncHud();
  }, { passive: false });

  // ---------- 界面 ----------
  function syncHud() {
    const b = $('brush');
    if (b) b.textContent = ['small', 'normal', 'wide', 'wider', 'firehose'][state.brush];
    const pt = $('btn-pause');
    if (pt) pt.textContent = state.paused ? 'Play' : 'Pause';
    document.querySelectorAll('[data-team]').forEach((el) => {
      el.classList.toggle('on', Number(el.dataset.team) === state.team);
    });
  }

  function updateCounts() {
    const box = $('counts');
    const emptyEl = $('empty');
    const empty = state.units.length === 0;
    if (emptyEl) emptyEl.classList.toggle('gone', !empty);
    if (box) box.classList.toggle('hidden', empty);
    if (!box) return;
    const tally = [new Map(), new Map()];
    for (const u of state.units) {
      const m = tally[u.team];
      m.set(u.kind, (m.get(u.kind) || 0) + 1);
    }
    const rows = [];
    for (const team of [0, 1]) {
      const parts = KIND_LIST.filter((k) => tally[team].get(k.id)).map(
        (k) => `<span>${k.name.slice(0, 3)} <b>${tally[team].get(k.id)}</b></span>`
      );
      rows.push(
        `<div class="row"><i style="background:${TEAM_INK[team]}"></i>${parts.join('') || '<span class="none">—</span>'}</div>`
      );
    }
    box.innerHTML = rows.join('');
  }

  function clearAll() {
    state.units = [];
    state.shots = [];
    state.walls = [];
    state.mines = [];
    state.fx = [];
    state.kills = [0, 0];
    updateCounts();
    beep(260, 0.06, 'sine', 0.012);
  }

  document.querySelectorAll('[data-tool]').forEach((el) => {
    el.addEventListener('click', () => {
      state.tool = el.dataset.tool;
      document.querySelectorAll('[data-tool]').forEach((o) => o.classList.toggle('on', o === el));
      beep(520, 0.03, 'sine', 0.008);
    });
  });
  document.querySelectorAll('[data-team]').forEach((el) => {
    el.addEventListener('click', () => {
      state.team = Number(el.dataset.team);
      syncHud();
    });
  });
  $('btn-clear')?.addEventListener('click', clearAll);
  $('btn-pause')?.addEventListener('click', () => { state.paused = !state.paused; syncHud(); });
  $('btn-mute')?.addEventListener('click', () => {
    muted = !muted;
    $('btn-mute').textContent = muted ? 'Sound off' : 'Sound on';
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); state.paused = !state.paused; syncHud(); }
    else if (e.key === 'c' || e.key === 'C') clearAll();
    else if (e.key === 'm' || e.key === 'M') { muted = !muted; $('btn-mute').textContent = muted ? 'Sound off' : 'Sound on'; }
    else {
      const idx = '1234567'.indexOf(e.key);
      if (idx >= 0) {
        const tools = document.querySelectorAll('[data-tool]');
        if (tools[idx]) tools[idx].click();
      }
    }
  });

  // ---------- 主循环 ----------
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try {
      if (!state.paused) step(dt);
      render();
      acc += dt;
      if (acc > 0.2) { acc = 0; updateCounts(); }
    } catch (err) {
      state.errCount += 1;
    }
    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  syncHud();
  updateCounts();
  requestAnimationFrame(frame);

  // 空场时的“看演示”与 ?demo=1
  function demoFight(steps) {
    const kinds = ['sword', 'archer', 'mage', 'axe', 'knight'];
    for (let i = 0; i < 14; i++) {
      spawn(kinds[i % 5], 0, W * 0.28 + (i % 4) * 40, H * 0.38 + ((i / 4) | 0) * 46);
      spawn(kinds[(i + 2) % 5], 1, W * 0.72 - (i % 4) * 40, H * 0.38 + ((i / 4) | 0) * 46);
    }
    spawnWall(W / 2, H * 0.45);
    spawnWall(W / 2, H * 0.58);
    spawnMine(W * 0.52, H * 0.66);
    for (let i = 0; i < (steps || 0); i++) step(1 / 60);
    updateCounts();
    render();
  }
  // 剧本：给一个立刻能玩的局面
  function scenarioDuel() {
    for (let i = 0; i < 5; i++) {
      spawn('sword', 0, W * 0.4, H * 0.42 + i * 26);
      spawn('sword', 1, W * 0.6, H * 0.42 + i * 26);
    }
  }
  function scenarioSiege() {
    for (let i = 0; i < 3; i++) spawnWall(W * 0.62, H * 0.34 + i * 34);
    for (let i = 0; i < 6; i++) spawn('archer', 1, W * 0.72, H * 0.32 + i * 28);
    spawn('mage', 1, W * 0.8, H * 0.48);
    for (let i = 0; i < 9; i++) spawn('sword', 0, W * 0.3 + (i % 3) * 26, H * 0.36 + ((i / 3) | 0) * 30);
    spawn('knight', 0, W * 0.36, H * 0.62);
    spawn('knight', 0, W * 0.36, H * 0.28);
  }
  function scenarioLastStand() {
    const ring = [['sword', 0], ['archer', 0], ['mage', 0], ['axe', 0], ['knight', 0], ['sword', 0]];
    ring.forEach((r, i) => spawn(r[0], r[1], W * 0.5 + (i % 3) * 22 - 22, H * 0.46 + ((i / 3) | 0) * 30 - 14));
    const kinds = ['sword', 'axe', 'sword', 'archer'];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283;
      spawn(kinds[i % 4], 1, W * 0.5 + Math.cos(a) * W * 0.3, H * 0.46 + Math.sin(a) * H * 0.3);
    }
  }
  $('scenario')?.addEventListener('change', (e) => {
    const v = e.target.value;
    if (!v) return;
    clearAll();
    if (v === 'duel') scenarioDuel();
    else if (v === 'siege') scenarioSiege();
    else if (v === 'laststand') scenarioLastStand();
    e.target.value = '';
    updateCounts();
    render();
    beep(480, 0.05, 'sine', 0.01);
  });

  $('demo-btn')?.addEventListener('click', () => {
    clearAll();
    demoFight(0);
    beep(440, 0.05, 'sine', 0.01);
  });
  if (location.search.indexOf('demo') >= 0) {
    demoFight(Number((location.search.match(/steps=(\d+)/) || [])[1] || 0));
  }

  // ---------- 测试钩子 ----------
  window.__db = state;
  window.__dbStep = (dt, n) => { for (let i = 0; i < (n || 1); i++) step(dt || 1 / 60); };
  window.__dbRender = render;
  window.__dbResize = resize;
  window.__dbSpawn = spawn;
  window.__dbSpawnWall = spawnWall;
  window.__dbSpawnMine = spawnMine;
  window.__dbClear = clearAll;
  window.__dbPaint = (kind, team, x, y) => spawn(kind, team, x, y);
  window.__dbSprite = (kind, team) => SPR_TEAM[team][kind];
  window.__dbInfo = () => {
    const hp = [0, 0], cnt = [0, 0];
    for (const u of state.units) { hp[u.team] += u.hp; cnt[u.team] += 1; }
    return { hp, cnt, shots: state.shots.length, err: state.errCount, kills: state.kills.slice() };
  };
})();
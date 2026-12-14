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
    { id: 'sword', name: 'Swordsman', color: '#6aa8ff', hp: 200, atk: 12, cd: 0.50, reach: 26, spd: 88, r: 12 },
    { id: 'axe', name: 'Axeman', color: '#ff5c8a', hp: 265, atk: 21, cd: 1.02, reach: 30, spd: 46, r: 13 },
    { id: 'knight', name: 'Knight', color: '#ffc23c', hp: 300, atk: 13, cd: 0.78, reach: 34, spd: 92, r: 15, charge: true },
  ];

  // ---------- 画小人 ----------
  const SPR = {};

  function face(g, y, r = 7, skin = '#f8dcc0') {
    g.beginPath();
    g.arc(0, y, r, 0, Math.PI * 2);
    g.fillStyle = skin;
    g.fill();
    g.stroke();
  }

  function buildSprite(kind, k) {
    const S = 72, F = 66;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d');
    g.translate(S / 2, F);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = DARK;
    g.lineWidth = 2.6;

    const torso = (w, top, bottom, col) => {
      g.beginPath();
      g.rect(-w, top, w * 2, bottom - top);
      g.fillStyle = col;
      g.fill();
      g.stroke();
    };
    const legs = () => {
      g.beginPath();
      g.moveTo(-2.4, -14);
      g.lineTo(-4.5, -1);
      g.moveTo(2.4, -14);
      g.lineTo(4.5, -1);
      g.strokeStyle = DARK;
      g.lineWidth = 3.4;
      g.stroke();
      g.lineWidth = 2.6;
    };

    if (kind === 'mage') {
      g.beginPath();
      g.moveTo(-9, -38);
      g.lineTo(9, -38);
      g.lineTo(14, -2);
      g.lineTo(-14, -2);
      g.closePath();
      g.fillStyle = k.color;
      g.fill();
      g.stroke();

      legs();
      face(g, -45, 7);

      g.beginPath();
      g.moveTo(-12, -51);
      g.lineTo(12, -51);
      g.lineTo(1, -63);
      g.closePath();
      g.fillStyle = k.color;
      g.fill();
      g.stroke();

      g.strokeStyle = DARK;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(13, -6);
      g.lineTo(13, -56);
      g.stroke();
      g.beginPath();
      g.arc(13, -59, 4.4, 0, Math.PI * 2);
      g.fillStyle = '#8ee6ff';
      g.fill();
      g.stroke();
    }

    if (kind === 'archer') {
      g.beginPath();
      g.arc(0, -44, 9, 0, Math.PI * 2);
      g.fillStyle = k.color;
      g.fill();
      g.stroke();
      face(g, -43, 5.6);

      torso(7, -36, -13, k.color);
      legs();

      g.strokeStyle = '#b98756';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(11, -26, 13, -1.25, 1.25);
      g.stroke();

      g.strokeStyle = DARK;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(14.7, -38.3);
      g.lineTo(14.7, -13.7);
      g.stroke();
      g.lineWidth = 2.6;
    }

    if (kind === 'sword') {
      torso(8, -37, -14, k.color);
      legs();

      g.beginPath();
      g.arc(0, -45, 8.6, Math.PI, Math.PI * 2);
      g.fillStyle = '#dbe6f5';
      g.fill();
      g.stroke();
      face(g, -43, 6.4);

      g.strokeStyle = DARK;
      g.lineWidth = 5.6;
      g.beginPath();
      g.moveTo(9, -20);
      g.lineTo(19, -47);
      g.stroke();
      g.strokeStyle = '#eef4fb';
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(9.4, -21);
      g.lineTo(18.6, -46);
      g.stroke();

      g.strokeStyle = DARK;
      g.lineWidth = 2.6;
      g.beginPath();
      g.ellipse(-9.5, -27, 6.5, 8, 0, 0, Math.PI * 2);
      g.fillStyle = '#f4f7fb';
      g.fill();
      g.stroke();
    }

    if (kind === 'axe') {
      torso(9, -37, -13, k.color);
      legs();
      face(g, -45, 7.4);

      g.strokeStyle = '#a9743f';
      g.lineWidth = 3.4;
      g.beginPath();
      g.moveTo(9, -4);
      g.lineTo(15, -50);
      g.stroke();

      g.beginPath();
      g.moveTo(11, -52);
      g.lineTo(24, -48);
      g.lineTo(23, -37);
      g.lineTo(10, -41);
      g.closePath();
      g.fillStyle = '#cfd6e0';
      g.fill();
      g.strokeStyle = DARK;
      g.lineWidth = 2.6;
      g.stroke();
    }

    if (kind === 'knight') {
      g.beginPath();
      g.ellipse(0, -26, 19, 10.5, 0, 0, Math.PI * 2);
      g.fillStyle = '#c98d5a';
      g.fill();
      g.stroke();

      g.strokeStyle = '#a9743f';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(-13, -20); g.lineTo(-15, -1);
      g.moveTo(-6, -18); g.lineTo(-7, -1);
      g.moveTo(7, -18); g.lineTo(8, -1);
      g.moveTo(14, -20); g.lineTo(17, -1);
      g.stroke();
      g.strokeStyle = DARK;
      g.lineWidth = 2.6;

      g.beginPath();
      g.moveTo(13, -33);
      g.lineTo(20, -47);
      g.lineTo(27, -49);
      g.lineTo(26, -42);
      g.lineTo(18, -36);
      g.closePath();
      g.fillStyle = '#c98d5a';
      g.fill();
      g.stroke();

      g.beginPath();
      g.moveTo(-18, -30);
      g.quadraticCurveTo(-27, -24, -24, -12);
      g.strokeStyle = DARK;
      g.lineWidth = 3;
      g.stroke();

      g.beginPath();
      g.rect(-5, -46, 10, 18);
      g.fillStyle = k.color;
      g.fill();
      g.stroke();
      face(g, -51, 5.4);

      g.strokeStyle = '#a9743f';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(2, -40);
      g.lineTo(30, -54);
      g.stroke();
      g.beginPath();
      g.moveTo(30, -54);
      g.lineTo(24.5, -53);
      g.lineTo(27.5, -49.5);
      g.closePath();
      g.fillStyle = '#eef4fb';
      g.fill();
      g.strokeStyle = DARK;
      g.lineWidth = 2;
      g.stroke();
    }

    return c;
  }

  KINDS.forEach((k) => { SPR[k.id] = buildSprite(k.id, k); });

// ---------- 状态 ----------
  const FIELD = { top: 96, bottom: 0 };

  const state = {
    units: [],
    shots: [],
    parts: [],
    t: 0,
    shake: 0,
    picked: 0,
    scorch: [],
    motes: [],
    fuse: KINDS.map(() => ({ t: 0, cx: 0, cy: 0 })),
    fuseTick: 0,
    counts: KINDS.map(() => 0),
  };

  const clampX = (x) => Math.min(Math.max(x, 16), W - 16);
  const clampY = (y) => Math.min(Math.max(y, FIELD.top), FIELD.bottom);

  function spawn(kindIdx, x, y) {
    if (state.units.length >= CAP) return false;
    const k = KINDS[kindIdx];
    state.units.push({
      k: kindIdx,
      x: clampX(x + (Math.random() - 0.5) * 10),
      y: clampY(y + (Math.random() - 0.5) * 10),
      vx: 0,
      vy: 0,
      kx: 0,
      ky: 0,
      hp: k.hp,
      maxHp: k.hp,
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

  // ---------- 拖动刷兵 ----------
  let painting = false;
  let lastX = -999;
  let lastY = -999;
  let lastBeep = 0;

  function point(ev) {
    const r = ARENA.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
  }

  function paint(x, y) {
    if (spawn(state.picked, x, y)) {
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

  const stop = () => { painting = false; };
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
      if (o.dead || o.k === u.k) continue;
      const d = (o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  function hit(target, dmg, from) {
    if (target.dead) return;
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
    state.units.push({
      k: kindIdx,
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
        if (!u.dead && u.k === k && !u.big) list.push(u);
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
        if (f.t >= FUSE_TIME) {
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
      state.shots.push({
        x: u.x,
        y: u.y - 32 * SCALE,
        vx: u.dir * 880 * SCALE,
        vy: 0,
        ang: u.dir > 0 ? 0 : Math.PI,
        dmg: spec.dmg,
        k: 1,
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
        if (o.dead || o.k === u.k) continue;
        if (Math.hypot(o.x - u.x, o.y - u.y) < spec.r * SCALE) {
          hit(o, spec.dmg, { x: u.x, y: u.y, chargePush: 50 });
        }
      }
      for (let q = 0; q < 10; q++) puff(u.x - u.dir * q * 6, u.y, 1, 'rgba(200,180,160,0.8)');
      beep(110, 0.14, 'sine', 0.018);
      return;
    }

    const R = spec.r * SCALE;
    for (let i = 0; i < units.length; i++) {
      const o = units[i];
      if (o.dead || o.k === u.k) continue;
      const d = Math.hypot(o.x - u.x, o.y - u.y);
      if (d < R) hit(o, d < R * 0.55 ? spec.dmg : Math.round(spec.dmg * 0.65), null);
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

    const units = state.units;

    // 走动 + 攻击
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.dead) continue;
      const k = KINDS[u.k];
      u.flash = Math.max(0, u.flash - dt);
      u.lunge = Math.max(0, u.lunge - dt * 70);

      // 被撞飞的冲量衰减
      u.kx *= Math.max(0, 1 - dt * 6);
      u.ky *= Math.max(0, 1 - dt * 6);
      u.x += u.kx * dt;
      u.y += u.ky * dt;

      const target = nearestEnemy(u);
      if (!target) {
        u.vx *= 0.9;
        u.vy *= 0.9;
        u.x += Math.sin(state.t * 0.9 + u.seed) * k.spd * 0.15 * dt;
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
      const spd = k.spd * SCALE * boost;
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
        u.cd -= dt;
        if (u.cd <= 0) {
          u.cd = k.cd;
          u.lunge = 5;
          if (k.shot) {
            const sp = (k.shot === 'arrow' ? 560 : 420) * SCALE;
            const lead = Math.min(0.5, d / sp);
            const tx = target.x + target.vx * lead;
            const ty = target.y + target.vy * lead;
            const ang = Math.atan2(ty - u.y, tx - u.x);
            state.shots.push({
              x: u.x + Math.cos(ang) * 8 * SCALE,
              y: u.y - 30 * SCALE + Math.sin(ang) * 6 * SCALE,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              ang,
              dmg: k.atk,
              k: u.k,
              type: k.shot,
              splash: (k.splash || 0) * SCALE,
              life: 2.4,
            });
            beep(k.shot === 'arrow' ? 620 : 380, 0.05, 'sine', 0.011);
          } else {
            const charging = k.charge && u.charge > 0.45;
            const dmg = charging ? Math.round(k.atk * (1 + 1.2 * u.charge)) : k.atk;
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

    // 远程弹药（带预判飞行，命中判定按二维距离）
    for (let i = state.shots.length - 1; i >= 0; i--) {
      const s = state.shots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      let done = false;
      for (let j = 0; j < units.length; j++) {
        const u = units[j];
        if (u.dead || u.k === s.k) continue;
        const bf = u.big ? 2.05 : 1;
        const cy = u.y - 26 * SCALE * bf;
        const rr = (KINDS[u.k].r * 1.15 + 5) * SCALE * bf;
        if ((u.x - s.x) * (u.x - s.x) + (cy - s.y) * (cy - s.y) < rr * rr) {
          if (s.big) {
            if (s.hitSet.indexOf(u) < 0) {
              s.hitSet.push(u);
              hit(u, s.dmg, null);
              for (let q = 0; q < 3; q++) puff(u.x, u.y - 18 * SCALE, 1, '#ffe0b0');
            }
            continue;
          }
          if (s.splash > 0) {
            // 火魔法：距离短，但一炸一大片，边上一圈也被燎到
            for (let m = 0; m < units.length; m++) {
              const o = units[m];
              if (o.dead || o.k === s.k) continue;
              const oy = o.y - 26 * SCALE;
              const dd = Math.hypot(o.x - s.x, oy - s.y);
              if (dd < s.splash) {
                const falloff = dd < s.splash * 0.45 ? 1 : 0.62;
                hit(o, Math.max(3, Math.round(s.dmg * falloff)), null);
              }
            }
            fireBurst(s.x, s.y, s.splash);
            state.scorch.push({ x: s.x, y: s.y + 26 * SCALE, r: s.splash * 0.62, life: 0.7, max: 0.7 });
            state.shake = Math.max(state.shake, 1.8);
          } else {
            hit(u, s.dmg, null);
          }
          done = true;
          break;
        }
      }
      if (done || s.life <= 0 || s.x < -60 || s.x > W + 60 || s.y < -60 || s.y > H + 60) {
        state.shots.splice(i, 1);
      }
    }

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
    for (let i = 0; i < state.units.length; i++) c[state.units[i].k]++;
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
      const rr = (52 + 8 * Math.sin(state.t * 4)) * SCALE;
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = KINDS[k].color;
      ctx.lineWidth = 5 * SCALE;
      ctx.beginPath();
      ctx.ellipse(f.cx, f.cy + 2, rr, rr * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 5 * SCALE;
      ctx.beginPath();
      ctx.ellipse(f.cx, f.cy + 2, rr, rr * 0.34, 0, -Math.PI / 2, -Math.PI / 2 + q * Math.PI * 2);
      ctx.stroke();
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
        ctx.fillStyle = k.color;
        ctx.beginPath();
        ctx.ellipse(u.x, u.y + 1, pr, pr * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = k.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(u.x, u.y + 1, pr * 0.8, pr * 0.3, 0, 0, Math.PI * 2);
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
      ctx.drawImage(SPR[k.id], -s2 / 2, -t2, s2, s2);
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
        ctx.fillStyle = '#e8f4ff';
        ctx.strokeStyle = DARK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-12 * SCALE, -7 * SCALE);
        ctx.lineTo(-12 * SCALE, 7 * SCALE);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = KINDS[1].color;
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
        ctx.fillStyle = k.color;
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
    state.units = [];
    state.shots = [];
    state.parts = [];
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
      update(dt);
      render();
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

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  buildUI();
  resize();

  state.counts = KINDS.map(() => 0);
  syncCounts();
  requestAnimationFrame(frame);
})();
/* War Pit — 拖动鼠标在场上"刷"出小兵，五种兵各成一派，自动混战 */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ARENA = $('arena');
  const ctx = ARENA.getContext('2d');
  const DARK = '#2b2724';
  const CAP = 320;

  let W = 0, H = 0, GROUND = 0, SCALE = 1;

  // ---------- 声音 ----------
  let ac = null, muted = false;
  function beep(freq, dur = 0.05, type = 'square', vol = 0.028) {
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
    { id: 'mage', name: 'Mage', color: '#a97cf0', hp: 120, atk: 9, cd: 0.95, reach: 190, spd: 44, r: 11, shot: 'bolt' },
    { id: 'archer', name: 'Archer', color: '#4fd1a5', hp: 105, atk: 7, cd: 0.62, reach: 165, spd: 62, r: 11, shot: 'arrow' },
    { id: 'sword', name: 'Swordsman', color: '#6aa8ff', hp: 178, atk: 10, cd: 0.55, reach: 26, spd: 72, r: 12 },
    { id: 'axe', name: 'Axeman', color: '#ff5c8a', hp: 226, atk: 18, cd: 0.95, reach: 30, spd: 50, r: 13 },
    { id: 'knight', name: 'Knight', color: '#ffc23c', hp: 320, atk: 13, cd: 0.80, reach: 36, spd: 86, r: 15 },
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
  const state = {
    units: [],
    shots: [],
    parts: [],
    t: 0,
    shake: 0,
    picked: 0,
    counts: KINDS.map(() => 0),
  };

  function spawn(kindIdx, x) {
    if (state.units.length >= CAP) return false;
    const k = KINDS[kindIdx];
    state.units.push({
      k: kindIdx,
      x: Math.min(Math.max(x, 14), W - 14),
      lane: (Math.random() - 0.5) * 54,
      hp: k.hp,
      maxHp: k.hp,
      cd: Math.random() * k.cd,
      dir: 1,
      flash: 0,
      lunge: 0,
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

  function paint(x) {
    if (spawn(state.picked, x)) {
      const now = performance.now();
      if (now - lastBeep > 90) {
        lastBeep = now;
        beep(420 + Math.random() * 220, 0.035, 'triangle', 0.02);
      }
    }
  }

  ARENA.addEventListener('pointerdown', (ev) => {
    if (window.__ppPaused) return;
    const p = point(ev);
    painting = true;
    lastX = p.x;
    lastY = p.y;
    const hint = $('hint');
    if (hint) hint.classList.add('gone');
    paint(p.x);
    try { ARENA.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
  });

  ARENA.addEventListener('pointermove', (ev) => {
    if (!painting) return;
    const p = point(ev);
    const d = Math.hypot(p.x - lastX, p.y - lastY);
    const gap = Math.max(18, 26 * SCALE);
    if (d < gap) return;
    const steps = Math.min(4, Math.floor(d / gap));
    for (let i = 1; i <= steps; i++) {
      paint(lastX + ((p.x - lastX) * i) / steps);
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
      const d = Math.abs(o.x - u.x);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  function hit(target, dmg) {
    target.hp -= dmg;
    target.flash = 0.1;
    if (target.hp <= 0 && !target.dead) {
      target.dead = true;
      popUnit(target);
      if (Math.random() < 0.4) beep(120 + Math.random() * 60, 0.09, 'sawtooth', 0.025);
      if (state.units.length < 120) state.shake = Math.max(state.shake, 2.5);
    }
  }

  function popUnit(u) {
    const k = KINDS[u.k];
    const cols = [k.color, '#ffffff', DARK];
    const n = state.units.length > 140 ? 4 : 8;
    for (let i = 0; i < n; i++) {
      state.parts.push({
        x: u.x + (Math.random() - 0.5) * 14,
        y: GROUND - 12 - Math.random() * 22,
        vx: (Math.random() - 0.5) * 190,
        vy: -Math.random() * 190 - 30,
        size: 1.6 + Math.random() * 2.6,
        color: cols[Math.floor(Math.random() * cols.length)],
        life: 0.5 + Math.random() * 0.35,
      });
    }
  }

  function update(dt) {
    state.t += dt;
    state.shake = Math.max(0, state.shake - dt * 26);

    const units = state.units;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.dead) continue;
      const k = KINDS[u.k];
      u.flash = Math.max(0, u.flash - dt);
      u.lunge = Math.max(0, u.lunge - dt * 70);

      const target = nearestEnemy(u);
      if (!target) {
        u.x += Math.sin(state.t * 0.7 + u.seed) * k.spd * 0.12 * dt;
        continue;
      }

      const dx = target.x - u.x;
      u.dir = dx > 0 ? 1 : -1;
      const d = Math.abs(dx);
      const reach = k.reach * SCALE + 8 * SCALE;

      if (d > reach) {
        u.x += u.dir * k.spd * SCALE * dt;
      } else {
        u.cd -= dt;
        if (u.cd <= 0) {
          u.cd = k.cd;
          u.lunge = 5;
          if (k.shot) {
            state.shots.push({
              x: u.x + u.dir * 8 * SCALE,
              y: GROUND - 26 * SCALE + u.lane * 0.4,
              vx: u.dir * (k.shot === 'arrow' ? 420 : 300) * SCALE,
              dmg: k.atk,
              k: u.k,
              dir: u.dir,
              type: k.shot,
              life: 2.2,
            });
            beep(k.shot === 'arrow' ? 760 : 620, 0.04, 'sine', 0.018);
          } else {
            hit(target, k.atk);
            beep(190 + Math.random() * 70, 0.045, 'square', 0.022);
          }
        }
      }
    }

    // 别叠在一起
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < units.length; i++) {
        const a = units[i];
        if (a.dead) continue;
        for (let j = i + 1; j < units.length; j++) {
          const b = units[j];
          if (b.dead) continue;
          const gap = b.x - a.x;
          const min = (KINDS[a.k].r + KINDS[b.k].r) * 0.85 * SCALE;
          if (gap > min || gap < -min) continue;
          const push = (min - Math.abs(gap)) * 0.5 * (gap >= 0 ? 1 : -1);
          a.x -= push * 0.5;
          b.x += push * 0.5;
        }
      }
    }

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.dead) continue;
      u.x = Math.min(Math.max(u.x, 12), W - 12);
    }

    // 远程弹药
    for (let i = state.shots.length - 1; i >= 0; i--) {
      const s = state.shots[i];
      s.x += s.vx * dt;
      s.life -= dt;
      let hitOne = false;
      for (let j = 0; j < units.length; j++) {
        const u = units[j];
        if (u.dead || u.k === s.k) continue;
        if (Math.abs(u.x - s.x) < 9 * SCALE) {
          hit(u, s.dmg);
          hitOne = true;
          break;
        }
      }
      if (hitOne || s.life <= 0 || s.x < -40 || s.x > W + 40) state.shots.splice(i, 1);
    }

    // 碎片
    for (let i = state.parts.length - 1; i >= 0; i--) {
      const p = state.parts[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 640 * dt;
      p.life -= dt;
      if (p.life <= 0 || p.y > GROUND + 10) state.parts.splice(i, 1);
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

    // 一条窄地面，像演出台，不像大地砖
    ctx.fillStyle = '#f3e4d2';
    ctx.beginPath();
    ctx.roundRect(-20, GROUND - 4, W + 40, 30, 12);
    ctx.fill();

    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    const units = state.units;
    const size = 58 * SCALE;
    const top = size * (66 / 72);

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      ctx.fillStyle = 'rgba(43,39,36,0.07)';
      ctx.beginPath();
      ctx.ellipse(u.x, GROUND + 4 + u.lane * 0.3, KINDS[u.k].r * 1.5 * SCALE, 4 * SCALE, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const sorted = units.slice().sort((a, b) => a.lane - b.lane);

    for (let i = 0; i < sorted.length; i++) {
      const u = sorted[i];
      const k = KINDS[u.k];
      const bob = Math.sin(state.t * 6 + u.seed) * 1.2;
      const y = GROUND + u.lane + bob;
      const x = u.x + u.dir * u.lunge;

      ctx.strokeStyle = k.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(u.x, GROUND + 3 + u.lane * 0.3, k.r * 1.35 * SCALE, 4 * SCALE, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const depth = 1 + u.lane / 210; // 靠后的稍微小一点
      const s2 = size * depth;
      const t2 = top * depth;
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
      if (s.type === 'arrow') {
        ctx.strokeStyle = DARK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x - s.dir * 9, s.y);
        ctx.lineTo(s.x + s.dir * 5, s.y);
        ctx.stroke();
        ctx.fillStyle = k.color;
        ctx.beginPath();
        ctx.arc(s.x + s.dir * 5, s.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#8ee6ff';
        ctx.strokeStyle = k.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(s.x - s.dir * 9, s.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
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
        beep(520 + idx * 40, 0.04, 'triangle', 0.025);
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

    GROUND = Math.round(H * 0.72);
    SCALE = Math.max(0.85, Math.min(1.9, Math.min(W / 820, H / 660)));

    state.units.forEach((u) => {
      u.x = Math.min(Math.max(u.x, 12), W - 12);
    });
  }

  $('reset').addEventListener('click', () => {
    state.units = [];
    state.shots = [];
    state.parts = [];
    state.counts = KINDS.map(() => 0);
    syncCounts();
    beep(240, 0.08, 'sine', 0.03);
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

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  buildUI();
  KINDS.forEach((k, i) => {
    spawn(i, W * 0.18 + i * 16 * SCALE);
    spawn(i, W * 0.82 - i * 16 * SCALE);
  });
  update(0.016);
  syncCounts();
  requestAnimationFrame(frame);
})();
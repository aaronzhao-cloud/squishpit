/* Pop Pit — 点一下丢个单位，它们自己开打 */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ARENA = $('arena');
  const ctx = ARENA.getContext('2d');
  let W = 0;
  let H = 0;
  let GROUND = 0;
  let SCALE = 1;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    ARENA.width = Math.round(w * dpr);
    ARENA.height = Math.round(h * dpr);
    W = w;
    H = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dock = document.querySelector('.dock');
    const dockH = dock ? dock.getBoundingClientRect().height : 64;
    GROUND = H - Math.max(56, dockH + 30);

    const next = Math.max(0.78, Math.min(1.9, Math.min(W / 760, H / 640)));
    const k = next / SCALE;
    SCALE = next;
    state.units.forEach((u) => {
      u.r *= k;
      u.size *= k;
      u.reach *= k;
      u.x = Math.min(Math.max(u.x, 30), W - 30);
    });
  }
  const DARK = '#2b2724';

  // ---------- 音效 ----------
  let ac = null;
  let muted = false;
  function beep(freq, dur = 0.06, type = 'square', vol = 0.035) {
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

  // ---------- 单位类型 ----------
  const TYPES = [
    { id: 'squish', name: 'Squish', hp: 46, atk: 12, cd: 0.60, reach: 34, spd: 62, r: 24, color: '#ff5c8a', kind: 'blob' },
    { id: 'spike', name: 'Spike', hp: 34, atk: 19, cd: 0.75, reach: 38, spd: 76, r: 22, color: '#a97cf0', kind: 'spike' },
    { id: 'tank', name: 'Tank', hp: 105, atk: 13, cd: 0.95, reach: 42, spd: 38, r: 32, color: '#6aa8ff', kind: 'box' },
    { id: 'zip', name: 'Zip', hp: 20, atk: 8, cd: 0.34, reach: 30, spd: 116, r: 18, color: '#4fd1a5', kind: 'small' },
    { id: 'spit', name: 'Spit', hp: 42, atk: 12, cd: 0.90, reach: 180, spd: 54, r: 25, color: '#ffc23c', kind: 'blob', ranged: true },
  ];

  // ---------- 画单位（自己的手绘风）----------
  function makeSprite(t) {
    const pad = 14;
    const size = Math.ceil(t.r * 2 + pad * 2);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const cx = size / 2;
    const cy = size / 2 + 2;
    const r = t.r;
    const s = { x: cx, y: cy, r };

    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = DARK;
    g.lineWidth = Math.max(4, r * 0.22);

    // 腿
    const legs = t.kind === 'small' ? 2 : 2;
    for (let i = 0; i < legs; i++) {
      const dx = (i === 0 ? -1 : 1) * r * 0.42;
      g.beginPath();
      g.moveTo(cx + dx, cy + r * 0.75);
      g.lineTo(cx + dx * 1.25, cy + r * 1.28);
      g.stroke();
    }

    // 身体
    if (t.kind === 'box') {
      const w = r * 1.85;
      const h = r * 1.7;
      g.beginPath();
      g.roundRect(cx - w / 2, cy - h / 2, w, h, r * 0.35);
      g.fillStyle = t.color;
      g.fill();
      g.stroke();
    } else {
      const wob = t.kind === 'spike' ? 0.14 : 0.07;
      g.beginPath();
      for (let i = 0; i <= 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        const rr = r * (1 + wob * Math.sin(a * 3 + 0.7));
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr * 0.94;
        i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.closePath();
      g.fillStyle = t.color;
      g.fill();
      g.stroke();
    }

    // 尖刺
    if (t.kind === 'spike') {
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * 0.92 + (i / 4) * Math.PI * 0.84;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.88);
        g.lineTo(cx + Math.cos(a) * (r + r * 0.55), cy + Math.sin(a) * (r + r * 0.55));
        g.stroke();
      }
    }

    // 眼睛
    const eyeR = r * (t.kind === 'small' ? 0.3 : 0.26);
    const gap = r * 0.42;
    const eyeY = cy - r * 0.14;
    [-1, 1].forEach((sx) => {
      g.beginPath();
      g.arc(cx + sx * gap, eyeY, eyeR, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      g.lineWidth = Math.max(2.5, r * 0.11);
      g.strokeStyle = DARK;
      g.stroke();
      g.beginPath();
      g.arc(cx + sx * gap + r * 0.04, eyeY + eyeR * 0.15, eyeR * 0.44, 0, Math.PI * 2);
      g.fillStyle = DARK;
      g.fill();
    });

    // 嘴（Spit 张着嘴）
    g.strokeStyle = DARK;
    g.lineWidth = Math.max(3, r * 0.14);
    if (t.kind === 'blob' && t.ranged) {
      g.beginPath();
      g.ellipse(cx, cy + r * 0.42, r * 0.26, r * 0.2, 0, 0, Math.PI * 2);
      g.fillStyle = DARK;
      g.fill();
    } else {
      g.beginPath();
      g.arc(cx, cy + r * 0.3, r * 0.3, 0.12 * Math.PI, 0.88 * Math.PI);
      g.stroke();
    }

    return { canvas: c, size, r };
  }

  const SPRITES = {};
  TYPES.forEach((t) => { SPRITES[t.id] = makeSprite(t); });

  // ---------- 状态 ----------
  const state = {
    units: [],
    shots: [],
    parts: [],
    floats: [],
    t: 0,
    shake: 0,
    killsYou: 0,
    killsThem: 0,
    spawnTimer: 0.8,
    picked: 'squish',
    enemyOn: true,
  };

  function unit(t, team, x) {
    const s = SPRITES[t.id];
    return {
      t,
      team,
      x,
      y: GROUND,
      hp: Math.round(t.hp * (team === 0 ? 1.15 : 1)),
      maxHp: Math.round(t.hp * (team === 0 ? 1.15 : 1)),
      cd: 0.2 + Math.random() * 0.3,
      atk: t.atk * (team === 0 ? 1.1 : 1),
      dir: team === 0 ? 1 : -1,
      flash: 0,
      lunge: 0,
      seed: Math.random() * 10,
      lane: (Math.random() - 0.5) * 20,
      dead: false,
      sprite: s.canvas,
      size: s.size * SCALE,
      r: t.r * SCALE,
      reach: t.reach * SCALE,
    };
  }

  function spawn(team, t, x) {
    const cap = team === 0 ? 14 : 10;
    const count = state.units.filter((u) => u.team === team).length;
    if (count >= cap) return false;

    const type = t || TYPES[Math.floor(Math.random() * TYPES.length)];
    const pos = x != null ? x : (team === 0 ? W * 0.3 : W * 0.7);
    state.units.push(unit(type, team, pos));
    return true;
  }

  function pickAt(ev) {
    const r = ARENA.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / r.width) * W,
      y: ((ev.clientY - r.top) / r.height) * H,
    };
  }

  ARENA.addEventListener('pointerdown', (ev) => {
    if (window.__ppPaused) return;
    const p = pickAt(ev);
    if (p.y < 72) return; // 顶部留给按钮
    const t = TYPES.find((x) => x.id === state.picked) || TYPES[0];
    const x = Math.min(Math.max(p.x, 30), W * 0.55);
    $('hint').classList.add('gone');
    spawn(0, t, x);
    beep(520 + Math.random() * 120, 0.045, 'triangle', 0.03);
  });

  // ---------- 战斗 ----------
  function nearestEnemy(u) {
    let best = null;
    let bestD = Infinity;
    state.units.forEach((o) => {
      if (o.team === u.team || o.dead) return;
      const d = Math.abs(o.x - u.x);
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  function hit(target, dmg, fromTeam) {
    target.hp -= dmg;
    target.flash = 0.12;
    state.floats.push({ x: target.x, y: target.y - target.size * 0.8, val: dmg, life: 0.7 });
    state.shake = Math.max(state.shake, 3);
    if (target.hp <= 0 && !target.dead) {
      target.dead = true;
      if (fromTeam === 0) state.killsYou++;
      else state.killsThem++;
      updateScore();
      popUnit(target);
      beep(140, 0.12, 'sawtooth', 0.04);
    }
  }

  function popUnit(u) {
    const cols = [u.t.color, '#ffffff', DARK];
    for (let i = 0; i < 14; i++) {
      state.parts.push({
        x: u.x + (Math.random() - 0.5) * u.r * 1.6,
        y: GROUND - u.r * (0.4 + Math.random() * 1.2),
        vx: (Math.random() - 0.5) * 260,
        vy: -Math.random() * 240 - 40,
        size: 2 + Math.random() * 4,
        color: cols[Math.floor(Math.random() * cols.length)],
        life: 0.7 + Math.random() * 0.5,
      });
    }
    state.shake = 8;
  }

  function update(dt) {
    state.t += dt;
    state.shake = Math.max(0, state.shake - dt * 30);

    // 敌人自动补充
    if (state.enemyOn) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const alive = state.units.filter((u) => u.team === 1 && !u.dead).length;
        state.spawnTimer = alive < 4 ? 1.1 : 2.2;
        if (alive < 9) spawn(1, null, W * (0.62 + Math.random() * 0.3));
      }
    }

    state.units.forEach((u) => {
      if (u.dead) return;
      u.flash = Math.max(0, u.flash - dt);
      u.lunge = Math.max(0, u.lunge - dt * 90);

      const target = nearestEnemy(u);
      if (!target) {
        // 没敌人时慢慢挪向中间
        const home = u.team === 0 ? W * 0.42 : W * 0.58;
        if (Math.abs(u.x - home) > 6) u.x += Math.sign(home - u.x) * u.t.spd * 0.2 * dt;
        return;
      }

      const d = Math.abs(target.x - u.x);
      u.dir = target.x > u.x ? 1 : -1;

      const reach = u.reach + target.r * 0.5;
      if (d > reach) {
        u.x += Math.sign(target.x - u.x) * u.t.spd * dt;
      } else {
        u.cd -= dt;
        if (u.cd <= 0) {
          u.cd = u.t.cd;
          u.lunge = 7;
          if (u.t.ranged) {
            const dir = Math.sign(target.x - u.x) || 1;
            state.shots.push({
              x: u.x + dir * u.r * 0.7,
              y: GROUND - u.r * 1.1,
              vx: dir * 330,
              dmg: u.atk,
              team: u.team,
              color: u.t.color,
            });
            beep(700, 0.05, 'sine', 0.03);
          } else {
            hit(target, u.atk, u.team);
            beep(200 + Math.random() * 60, 0.05, 'square', 0.04);
          }
        }
      }
    });

    // 同队别叠一起
    const alive = state.units.filter((u) => !u.dead);
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < alive.length; i++) {
        for (let j = i + 1; j < alive.length; j++) {
          const a = alive[i];
          const b = alive[j];
          if (a.team !== b.team) continue;
          const min = (a.r + b.r) * 0.8;
          const gap = b.x - a.x;
          if (Math.abs(gap) < min) {
            const dir = gap === 0 ? (Math.random() - 0.5) : Math.sign(gap);
            const push = (min - Math.abs(gap)) * 0.5 * dir;
            a.x -= push;
            b.x += push;
          }
        }
      }
    }
    state.units.forEach((u) => {
      u.x = Math.min(Math.max(u.x, 26), W - 26);
    });

    // 子弹
    state.shots.forEach((s) => {
      s.x += s.vx * dt;
      const victim = state.units.find(
        (u) => !u.dead && u.team !== s.team && Math.abs(u.x - s.x) < u.r * 0.85 && Math.abs(GROUND - u.r - s.y) < u.r * 1.2
      );
      if (victim) {
        hit(victim, s.dmg, s.team);
        s.dead = true;
      }
      if (s.x < -20 || s.x > W + 20) s.dead = true;
    });
    state.shots = state.shots.filter((s) => !s.dead);

    // 粒子/数字
    state.parts.forEach((p) => {
      p.life -= dt;
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > GROUND) { p.y = GROUND; p.vy *= -0.35; p.vx *= 0.7; }
    });
    state.parts = state.parts.filter((p) => p.life > 0);

    state.floats.forEach((f) => { f.life -= dt; f.y -= dt * 44; });
    state.floats = state.floats.filter((f) => f.life > 0);

    state.units = state.units.filter((u) => !u.dead);
    updateBadge();
  }

  function render() {
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#fffdf8');
    g.addColorStop(1, '#fdf1e2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 地面
    ctx.fillStyle = '#f3e4d2';
    ctx.beginPath();
    ctx.roundRect(20, GROUND, W - 40, H - GROUND - 14, 16);
    ctx.fill();

    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    // 影子 + 队伍脚环（你=薄荷绿，他们=粉）
    state.units.forEach((u) => {
      ctx.fillStyle = 'rgba(43,39,36,0.07)';
      ctx.beginPath();
      ctx.ellipse(u.x, GROUND + 6 + u.lane * 0.25, u.r * 0.85, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = u.team === 0 ? 'rgba(79,209,165,0.75)' : 'rgba(255,92,138,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(u.x, GROUND + 7 + u.lane * 0.25, u.r * 0.95, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    // 单位（按 lane 排前后，造出人堆感）
    state.units.slice().sort((a, b) => a.lane - b.lane).forEach((u) => {
      const bob = Math.sin(state.t * 5 + u.seed) * 1.6;
      const size = u.size;
      const x = u.x + u.dir * u.lunge;
      const y = GROUND - size / 2 + 8 + bob + u.lane;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(u.dir, 1);
      if (u.flash > 0) ctx.filter = 'brightness(2.2)';
      ctx.drawImage(u.sprite, -size / 2, -size / 2, size, size);
      ctx.restore();

      // 血条
      const hpw = u.r * 1.8;
      const ratio = Math.max(0, u.hp / u.maxHp);
      if (ratio < 0.99) {
        ctx.fillStyle = 'rgba(43,39,36,0.15)';
        ctx.beginPath();
        ctx.roundRect(u.x - hpw / 2, GROUND - size * 0.92 + u.lane, hpw, 5, 3);
        ctx.fill();
        ctx.fillStyle = u.team === 0 ? '#4fd1a5' : '#ff5c8a';
        ctx.beginPath();
        ctx.roundRect(u.x - hpw / 2, GROUND - size * 0.92 + u.lane, hpw * ratio, 5, 3);
        ctx.fill();
      }
    });

    // 子弹
    state.shots.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.strokeStyle = DARK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // 粒子
    state.parts.forEach((p) => {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // 伤害数字
    state.floats.forEach((f) => {
      ctx.globalAlpha = Math.min(1, f.life * 1.8);
      ctx.fillStyle = DARK;
      ctx.font = '800 18px -apple-system, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(f.val), f.x, f.y);
    });
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function updateBadge() {
    const alive = state.units.filter((u) => u.team === 0 && u.t.id === state.picked).length;
    $('badge-count').textContent = alive;
    const t = TYPES.find((x) => x.id === state.picked) || TYPES[0];
    $('badge-name').textContent = t.name;
  }

  function updateScore() {
    $('kills-you').textContent = state.killsYou;
    $('kills-them').textContent = state.killsThem;
  }

  // ---------- 底部选择条 ----------
  function buildTray() {
    const tray = $('tray');
    tray.innerHTML = '';
    TYPES.forEach((t) => {
      const btn = document.createElement('button');
      btn.className = 'unit' + (t.id === state.picked ? ' on' : '');
      btn.type = 'button';
      btn.dataset.id = t.id;

      const c = document.createElement('canvas');
      c.width = 38;
      c.height = 38;
      const cg = c.getContext('2d');
      const src = SPRITES[t.id].canvas;
      cg.drawImage(src, 0, 0, 38, 38);

      btn.title = t.name;
      btn.setAttribute('aria-label', t.name);
      btn.appendChild(c);
      btn.addEventListener('click', () => {
        state.picked = t.id;
        [...tray.children].forEach((el) => el.classList.toggle('on', el.dataset.id === t.id));
        updateBadge();
        beep(600, 0.04, 'triangle', 0.03);
      });
      tray.appendChild(btn);
    });
  }

  $('reset').addEventListener('click', () => {
    state.units = [];
    state.shots = [];
    state.parts = [];
    state.killsYou = 0;
    state.killsThem = 0;
    updateScore();
    beep(260, 0.08, 'sine', 0.03);
  });

  $('enemy-on').addEventListener('change', (e) => {
    state.enemyOn = e.target.checked;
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
    }
    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  buildTray();
  updateScore();
  updateBadge();
  // 开局送两个自己人，让画面不空
  spawn(0, TYPES[0], W * 0.24);
  spawn(0, TYPES[0], W * 0.34);
  spawn(1, TYPES[2], W * 0.72);
  requestAnimationFrame(frame);
})();
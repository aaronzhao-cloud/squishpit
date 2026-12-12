/* Draw Battle — 一个文件搞定：画板 / 提取角色 / 自动战斗 / 画廊 */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  // ---------- 基础 ----------
  const PAD = $('pad');
  const pctx = PAD.getContext('2d');
  const ARENA = $('arena');
  const actx = ARENA.getContext('2d');
  const W = ARENA.width;
  const H = ARENA.height;
  const GROUND = H - 42;
  const BRUSH = 9;
  const STORE_KEY = 'squishpit.draw-battle.v1';

  let strokes = [];
  let drawing = false;
  let busy = false;

  // ---------- 音效 ----------
  let ac = null;
  let muted = false;
  function beep(freq, dur = 0.06, type = 'square', vol = 0.04) {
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
    } catch (e) { /* 静默失败 */ }
  }

  // ---------- 画板 ----------
  function padPoint(e) {
    const r = PAD.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (PAD.width / r.width),
      y: (e.clientY - r.top) * (PAD.height / r.height),
    };
  }

  function beginStroke(p) {
    pctx.strokeStyle = '#2b2724';
    pctx.fillStyle = '#2b2724';
    pctx.lineWidth = BRUSH;
    pctx.lineCap = 'round';
    pctx.lineJoin = 'round';
    pctx.beginPath();
    pctx.arc(p.x, p.y, BRUSH / 2, 0, Math.PI * 2);
    pctx.fill();
  }

  function lineTo(a, b) {
    pctx.beginPath();
    pctx.moveTo(a.x, a.y);
    pctx.lineTo(b.x, b.y);
    pctx.stroke();
  }

  function redrawAll() {
    pctx.clearRect(0, 0, PAD.width, PAD.height);
    strokes.forEach((s) => {
      if (!s.length) return;
      beginStroke(s[0]);
      for (let i = 1; i < s.length; i++) lineTo(s[i - 1], s[i]);
    });
    toggleTip();
  }

  PAD.addEventListener('pointerdown', (e) => {
    if (busy) return;
    try { PAD.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件或老浏览器忽略 */ }
    drawing = true;
    const p = padPoint(e);
    strokes.push([p]);
    beginStroke(p);
    toggleTip();
    beep(520 + Math.random() * 120, 0.035, 'triangle', 0.02);
  });

  PAD.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const s = strokes[strokes.length - 1];
    const p = padPoint(e);
    const last = s[s.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 1.6) return;
    s.push(p);
    lineTo(last, p);
  });

  const endStroke = () => { drawing = false; };
  PAD.addEventListener('pointerup', endStroke);
  PAD.addEventListener('pointercancel', endStroke);
  PAD.addEventListener('pointerleave', endStroke);

  function toggleTip() {
    const tip = $('empty-tip');
    if (!tip) return;
    tip.classList.toggle('gone', strokes.length > 0);
  }

  $('undo').addEventListener('click', () => {
    strokes.pop();
    redrawAll();
    beep(300, 0.05, 'sine', 0.03);
  });

  $('clear').addEventListener('click', () => {
    strokes = [];
    redrawAll();
    beep(220, 0.08, 'sine', 0.03);
  });

  // ---------- 测量：墨量 → 属性 ----------
  function measure(canvas) {
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;
    let minX = width, minY = height, maxX = -1, maxY = -1, ink = 0;
    const pixels = [];

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] > 45) {
          ink++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (ink % 61 === 0) {
            pixels.push({
              x, y,
              color: `rgba(${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3] / 255})`,
            });
          }
        }
      }
    }
    if (ink < 90) return null;

    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    const sprite = document.createElement('canvas');
    sprite.width = w;
    sprite.height = h;
    sprite.getContext('2d').drawImage(canvas, minX, minY, w, h, 0, 0, w, h);

    return { sprite, w, h, ink, pixels: pixels.map((p) => ({ x: p.x - minX, y: p.y - minY, color: p.color })) };
  }

  function statsFor(ink) {
    const cap = Math.min(ink, 9000);
    return {
      maxHp: Math.round(70 + cap * 0.008),
      atk: 6 + cap * 0.0011,
      spd: Math.max(70, 150 - cap * 0.009),
    };
  }

  // ---------- 生成对手 ----------
  const PALETTE = ['#ff5c8a', '#4fd1a5', '#6aa8ff', '#ffc23c', '#a97cf0', '#ff8a3d'];

  function makeEnemy() {
    const size = 200;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const col = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const dark = '#2b2724';

    g.lineWidth = 8;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.fillStyle = col;
    g.strokeStyle = dark;

    const cx = size / 2;
    const cy = size * 0.56;
    const r = 34 + Math.random() * 12;
    const wob = 0.1 + Math.random() * 0.08;
    const legs = 2 + Math.floor(Math.random() * 2);
    const spikes = Math.random() < 0.35 ? 5 : 0;

    // 腿
    for (let i = 0; i < legs; i++) {
      const dx = (i - (legs - 1) / 2) * 20;
      g.beginPath();
      g.moveTo(cx + dx, cy + r * 0.7);
      g.lineTo(cx + dx * 1.35, cy + r + 22 + Math.random() * 8);
      g.stroke();
    }

    // 手臂
    const arms = 2;
    for (let i = 0; i < arms; i++) {
      const s = i === 0 ? -1 : 1;
      g.beginPath();
      g.moveTo(cx + s * r * 0.85, cy);
      g.lineTo(cx + s * (r + 24), cy - 10 + Math.random() * 26);
      g.stroke();
    }

    // 身体（歪歪扭扭的圆）
    g.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rr = r * (1 + wob * Math.sin(a * 2.5 + 1));
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr * 0.94;
      i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();

    // 尖刺
    if (spikes) {
      for (let i = 0; i < spikes; i++) {
        const a = -Math.PI * 0.9 + (i / (spikes - 1)) * Math.PI * 0.8;
        const x1 = cx + Math.cos(a) * r * 0.95;
        const y1 = cy + Math.sin(a) * r * 0.9;
        const x2 = cx + Math.cos(a) * (r + 16);
        const y2 = cy + Math.sin(a) * (r + 16);
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      }
    }

    // 眼睛
    const eyeY = cy - r * 0.15;
    const eyeGap = r * 0.42;
    const eyeR = r * 0.24;
    [-1, 1].forEach((s) => {
      g.beginPath();
      g.arc(cx + s * eyeGap, eyeY, eyeR, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      g.strokeStyle = dark;
      g.lineWidth = 5;
      g.stroke();
      g.beginPath();
      g.arc(cx + s * eyeGap + (Math.random() - 0.5) * 3, eyeY + 2, eyeR * 0.42, 0, Math.PI * 2);
      g.fillStyle = dark;
      g.fill();
    });

    // 嘴
    g.beginPath();
    g.strokeStyle = dark;
    g.lineWidth = 6;
    g.arc(cx, cy + r * 0.3, r * 0.32, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();

    const m = measure(c);
    if (!m) return makeEnemy();
    return m;
  }

  // ---------- 战斗 ----------
  const state = {
    running: false,
    raf: 0,
    t: 0,
    shake: 0,
    particles: [],
    floats: [],
    p: null,
    e: null,
    over: false,
  };

  function entity(box, isPlayer, name) {
    const s = statsFor(box.ink);
    const targetH = 120;
    const scale = Math.min(targetH / box.h, 130 / box.w);
    return {
      sprite: box.sprite,
      scale,
      w: box.w * scale,
      h: box.h * scale,
      pixels: box.pixels,
      hp: s.maxHp,
      maxHp: s.maxHp,
      atk: s.atk,
      spd: s.spd,
      x: isPlayer ? W * 0.24 : W * 0.76,
      dir: isPlayer ? 1 : -1,
      timer: 0.4 + Math.random() * 0.3,
      flash: 0,
      lunge: 0,
      isPlayer,
      name,
    };
  }

  function drawSprite(ctx, ent) {
    ctx.save();
    ctx.translate(ent.x + ent.dir * ent.lunge, GROUND);
    ctx.scale(ent.dir, 1);
    if (ent.flash > 0) {
      ctx.globalAlpha = 0.85;
      ctx.filter = 'brightness(1.8)';
    }
    ctx.drawImage(ent.sprite, -ent.w / 2, -ent.h, ent.w, ent.h);
    ctx.restore();
  }

  function burst(x, y, pixels, count = 10, power = 1.6) {
    for (let i = 0; i < count; i++) {
      const p = pixels.length ? pixels[Math.floor(Math.random() * pixels.length)] : null;
      state.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 180 * power,
        vy: (-Math.random() * 150 - 40) * power,
        size: 2 + Math.random() * 3,
        color: p ? p.color : '#ff5c8a',
        life: 0.5 + Math.random() * 0.4,
      });
    }
  }

  function popEntity(ent) {
    const step = Math.max(1, Math.floor(ent.pixels.length / 60));
    const left = ent.x - ent.w / 2;
    const top = GROUND - ent.h;
    for (let i = 0; i < ent.pixels.length; i += step) {
      const p = ent.pixels[i];
      state.particles.push({
        x: left + p.x * ent.scale,
        y: top + p.y * ent.scale,
        vx: (Math.random() - 0.5) * 320,
        vy: -Math.random() * 320 - 60,
        size: 3 + Math.random() * 5,
        color: p.color,
        life: 0.9 + Math.random() * 0.7,
      });
    }
    state.shake = 14;
    beep(120, 0.22, 'sawtooth', 0.06);
  }

  function startBattle(box, enemyBox, playerName) {
    state.p = entity(box, true, playerName || 'You');
    state.e = entity(enemyBox, false, randomName());
    // 让玩家略微占优：输多赢少会劝退，解压游戏要赢得起
    state.e.hp = Math.round(state.e.hp * 0.95);
    state.e.maxHp = state.e.hp;
    state.e.atk *= 0.93;
    state.p.timer = 0.3;
    state.t = 0;
    state.shake = 0;
    state.particles = [];
    state.floats = [];
    state.over = false;
    state.running = true;

    $('pname').textContent = state.p.name;
    $('ename').textContent = state.e.name;
    updateHud();

    $('screen-draw').classList.add('hidden');
    $('screen-battle').classList.remove('hidden');
    $('result').classList.add('hidden');

    cancelAnimationFrame(state.raf);
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      update(dt);
      render();
      if (state.running) state.raf = requestAnimationFrame(loop);
    };
    state.raf = requestAnimationFrame(loop);
  }

  function randomName() {
    const a = ['Blob', 'Squish', 'Nub', 'Wobble', 'Blep', 'Chonk', 'Gloop', 'Zorp', 'Mochi', 'Gribble'];
    const b = ['ling', 'ster', 'o', 'y', 'kin', 'bert', '', '', ''];
    return a[Math.floor(Math.random() * a.length)] + b[Math.floor(Math.random() * b.length)];
  }

  function updateHud() {
    $('php').style.width = Math.max(0, (state.p.hp / state.p.maxHp) * 100) + '%';
    $('ehp').style.width = Math.max(0, (state.e.hp / state.e.maxHp) * 100) + '%';
  }

  function attack(attacker, target) {
    const dmg = Math.round(attacker.atk * (0.85 + Math.random() * 0.4));
    target.hp -= dmg;
    target.flash = 0.14;
    attacker.lunge = 10;
    state.shake = 5;
    beep(180 + Math.random() * 60, 0.05, 'square', 0.05);

    const hx = (attacker.x + target.x) / 2;
    const hy = GROUND - target.h * 0.55;
    state.floats.push({ x: hx, y: hy, val: dmg, life: 0.8 });
    burst(hx, hy, target.pixels, 9, 1.2);
    updateHud();

    if (target.hp <= 0 && !state.over) {
      state.over = true;
      target.hp = 0;
      updateHud();
      popEntity(target);
      window.setTimeout(() => finish(target === state.e), 700);
    }
  }

  function update(dt) {
    if (!state.p || !state.e) return;
    state.t += dt;
    state.shake = Math.max(0, state.shake - dt * 32);

    [state.p, state.e].forEach((ent) => {
      ent.flash = Math.max(0, ent.flash - dt);
      ent.lunge = Math.max(0, ent.lunge - dt * 90);
    });

    if (!state.over) {
      const gap = Math.abs(state.e.x - state.p.x);
      const range = (state.p.w + state.e.w) * 0.44 + 30;

      if (gap > range) {
        const push = Math.min(state.p.spd, state.e.spd) * 0.5;
        if (state.p.x < state.e.x) {
          state.p.x += (state.p.spd + push) * dt * 0.6;
          state.e.x -= (state.e.spd + push) * dt * 0.6;
        }
      } else {
        state.p.timer -= dt;
        state.e.timer -= dt;
        if (state.p.timer <= 0) { state.p.timer = 0.62; attack(state.p, state.e); }
        if (state.e.timer <= 0 && !state.over) { state.e.timer = 0.72 + Math.random() * 0.12; attack(state.e, state.p); }
      }
      // 别贴脸穿过对方
      if (Math.abs(state.e.x - state.p.x) < range * 0.75) {
        const mid = (state.p.x + state.e.x) / 2;
        state.p.x = mid - range * 0.42;
        state.e.x = mid + range * 0.42;
      }
    }

    state.particles.forEach((p) => {
      p.life -= dt;
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > GROUND) { p.y = GROUND; p.vy *= -0.35; p.vx *= 0.7; }
    });
    state.particles = state.particles.filter((p) => p.life > 0);

    state.floats.forEach((f) => { f.life -= dt; f.y -= dt * 46; });
    state.floats = state.floats.filter((f) => f.life > 0);
  }

  function render() {
    actx.save();
    actx.clearRect(0, 0, W, H);

    // 背景
    const g = actx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#fffdf8');
    g.addColorStop(1, '#fdf1e2');
    actx.fillStyle = g;
    actx.fillRect(0, 0, W, H);

    // 地面
    actx.fillStyle = '#f3e4d2';
    actx.beginPath();
    actx.roundRect(28, GROUND, W - 56, H - GROUND - 16, 18);
    actx.fill();

    if (state.shake > 0) {
      actx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    if (state.p && state.e) {
      const p = state.p;
      const e = state.e;
      // 影子
      [p, e].forEach((ent) => {
        actx.fillStyle = 'rgba(43,39,36,0.08)';
        actx.beginPath();
        actx.ellipse(ent.x, GROUND + 8, ent.w * 0.4, 7, 0, 0, Math.PI * 2);
        actx.fill();
      });

      drawSprite(actx, p);
      drawSprite(actx, e);
    }

    // 粒子
    state.particles.forEach((part) => {
      actx.globalAlpha = Math.min(1, part.life * 2);
      actx.fillStyle = part.color;
      actx.beginPath();
      actx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
      actx.fill();
    });
    actx.globalAlpha = 1;

    // 伤害数字
    state.floats.forEach((f) => {
      actx.globalAlpha = Math.min(1, f.life * 1.6);
      actx.fillStyle = '#2b2724';
      actx.font = '800 22px -apple-system, Arial, sans-serif';
      actx.textAlign = 'center';
      actx.fillText(String(f.val), f.x, f.y);
    });
    actx.globalAlpha = 1;

    actx.restore();
  }

  function finish(playerWon) {
    state.running = false;
    cancelAnimationFrame(state.raf);
    const box = $('result');
    $('result-title').textContent = playerWon ? 'You win' : 'You lose';
    $('result-sub').textContent = playerWon
      ? 'Your doodle did that. Draw another one.'
      : 'Their doodle was better. Draw a chunkier one.';
    box.classList.remove('hidden');
    beep(playerWon ? 660 : 180, 0.18, playerWon ? 'triangle' : 'sine', 0.05);
  }

  // ---------- 画廊（存档，只在本地浏览器） ----------
  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }
  function saveStore(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 9))); } catch (e) {}
  }

  function renderGallery() {
    const box = $('gallery');
    const list = loadStore();
    box.innerHTML = '';
    list.forEach((item, idx) => {
      const el = document.createElement('div');
      el.className = 'slot';
      el.title = 'Use this one';
      const img = document.createElement('img');
      img.src = item.data;
      img.alt = 'saved creature';
      el.appendChild(img);
      const x = document.createElement('div');
      x.className = 'x';
      x.textContent = '\u00d7';
      el.appendChild(x);

      el.addEventListener('click', (ev) => {
        if (ev.target === x) {
          const next = loadStore();
          next.splice(idx, 1);
          saveStore(next);
          renderGallery();
          return;
        }
        loadIntoPad(item.data);
      });
      box.appendChild(el);
    });
  }

  function loadIntoPad(dataUrl) {
    const img = new Image();
    img.onload = () => {
      pctx.clearRect(0, 0, PAD.width, PAD.height);
      const s = Math.min(PAD.width / img.width, PAD.height / img.height) * 0.92;
      const w = img.width * s;
      const h = img.height * s;
      pctx.drawImage(img, (PAD.width - w) / 2, (PAD.height - h) / 2, w, h);
      strokes = [[]]; // 占位，避免 undo 崩
      toggleTip();
      beep(420, 0.05, 'triangle', 0.03);
    };
    img.src = dataUrl;
  }

  $('save').addEventListener('click', () => {
    const m = measure(PAD);
    if (!m) { shakePad(); return; }
    const list = loadStore();
    list.unshift({ data: PAD.toDataURL('image/png'), at: Date.now() });
    saveStore(list);
    renderGallery();
    beep(700, 0.08, 'triangle', 0.04);
  });

  function shakePad() {
    const wrap = PAD.parentElement;
    wrap.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }],
      { duration: 220, easing: 'ease-in-out' }
    );
    beep(140, 0.1, 'sine', 0.04);
  }

  // ---------- 开打 ----------
  $('fight').addEventListener('click', () => {
    const mine = measure(PAD);
    if (!mine) { shakePad(); return; }
    busy = true;
    beep(520, 0.08, 'triangle', 0.04);
    window.setTimeout(() => {
      startBattle(mine, makeEnemy());
      busy = false;
    }, 60);
  });

  $('rematch').addEventListener('click', () => {
    $('result').classList.add('hidden');
    const mine = measure(PAD);
    if (!mine) { backToDraw(); return; }
    startBattle(mine, makeEnemy());
  });

  $('newdraw').addEventListener('click', backToDraw);

  function backToDraw() {
    state.running = false;
    cancelAnimationFrame(state.raf);
    $('result').classList.add('hidden');
    $('screen-battle').classList.add('hidden');
    $('screen-draw').classList.remove('hidden');
    strokes = [];
    redrawAll();
  }

  $('mute').addEventListener('click', () => {
    muted = !muted;
    $('mute').classList.toggle('off', muted);
    if (!muted) beep(600, 0.06, 'triangle', 0.04);
  });

  // ---------- 启动 ----------
  if (window.self !== window.top) document.body.classList.add('embed');
  toggleTip();
  renderGallery();
})();
/* Draw Battle — 画什么打什么：形状决定属性（胖瘦 / 尖不尖 / 大小），对手自选 */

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
  const GROUND = H - 46;
  const BRUSH = 9;
  const STORE_KEY = 'squishpit.draw-battle.v2';

  let strokes = [];
  let drawing = false;
  let busy = false;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

  const endStroke = () => {
    if (!drawing) return;
    drawing = false;
    updateMyCard();
  };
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
    updateMyCard();
    beep(300, 0.05, 'sine', 0.03);
  });

  $('clear').addEventListener('click', () => {
    strokes = [];
    redrawAll();
    updateMyCard();
    beep(220, 0.08, 'sine', 0.03);
  });

  // ---------- 形状分析：形状 → 属性 ----------
  // 体量(大不大) = 墨量；胖瘦 = 外接框里填得多满；尖不尖 = 轮廓半径的高频抖动
  function analyze(canvas) {
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;

    const mask = new Uint8Array(width * height);
    let minX = width, minY = height, maxX = -1, maxY = -1, ink = 0, sx = 0, sy = 0;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (data[i * 4 + 3] > 45) {
          mask[i] = 1;
          ink++;
          sx += x;
          sy += y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (ink < 90) return null;

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;

    // 外接框填充率：胖子高，细长条 / 空心低
    const fill = ink / (bw * bh);

    // 尖不尖：轮廓周长 / 外接框周长。圆 ≈0.8，方块 ≈1.0，一颗星能到 3 以上
    let per = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = y * width + x;
        if (!mask[i]) continue;
        if (x === 0 || !mask[i - 1]) per++;
        if (x === width - 1 || !mask[i + 1]) per++;
        if (y === 0 || !mask[i - width]) per++;
        if (y === height - 1 || !mask[i + width]) per++;
      }
    }
    const rough = per / (2 * (bw + bh));
    const hf = rough;

    // 像素颜色（用来做碎屑）
    const pixels = [];
    for (let y = minY; y <= maxY; y += 2) {
      for (let x = minX; x <= maxX; x += 2) {
        if (!mask[y * width + x]) continue;
        const i = (y * width + x) * 4;
        pixels.push({
          x: x - minX,
          y: y - minY,
          color: `rgba(${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3] / 255})`,
        });
      }
    }

    const sprite = document.createElement('canvas');
    sprite.width = bw;
    sprite.height = bh;
    sprite.getContext('2d').drawImage(canvas, minX, minY, bw, bh, 0, 0, bw, bh);

    // 大不大：占画布多少
    const inkFrac = ink / (width * height);
    const sizeK = clamp(Math.sqrt(inkFrac / 0.12), 0.3, 2.0);
    // 胖瘦：单位长度的“肉量”，细长条低，圆胖高
    const thick = ink / (Math.max(bw, bh) * Math.max(bw, bh));
    const fatK = clamp((thick - 0.22) / 0.65, 0, 1.35);
    // 尖不尖：轮廓半径的高频抖动
    const spikeK = clamp((rough - 1.12) / 0.6, 0, 1.5);

    const maxHp = Math.round(55 + 82 * sizeK + 42 * fatK - 16 * spikeK * sizeK);
    const atk = Math.round((5.5 + 1.6 * spikeK + 1.2 * sizeK - 2.4 * fatK) * 1.7 * 10) / 10;
    const spd = Math.round(clamp(150 - 50 * fatK - 26 * sizeK, 45, 150));
    const interval = clamp(1.05 - spd / 260, 0.42, 0.95);

    const traits = {
      sizeK,
      fatK,
      spikeK,
      big: sizeK > 1.4 ? 2 : sizeK > 0.85 ? 1 : 0,
      fat: fatK > 0.85 ? 2 : fatK > 0.4 ? 1 : 0,
      sharp: spikeK > 0.95 ? 2 : spikeK > 0.4 ? 1 : 0,
    };

    return {
      sprite,
      w: bw,
      h: bh,
      ink,
      pixels,
      fill,
      hf,
      sizeK,
      fatK,
      spikeK,
      traits,
      stats: { maxHp, atk, spd, interval },
      words: traitWords(traits),
    };
  }

  function traitWords(t) {
    const out = [];
    out.push(t.big === 2 ? 'huge' : t.big === 1 ? 'chunky' : 'small');
    out.push(t.fat === 2 ? 'round' : t.fat === 1 ? 'stocky' : 'slim');
    out.push(t.sharp === 2 ? 'spiky' : t.sharp === 1 ? 'edgy' : 'smooth');
    return out;
  }

  // ---------- 对手（都是形状派生的，规则和你一样） ----------
  const FOE_DEFS = [
    {
      id: 'chonk',
      name: 'Chonk',
      tag: 'tank · slowest',
      color: '#ff9f6e',
      draw(g, S) {
        const cx = S / 2, cy = S * 0.57, r = S * 0.33;
        g.beginPath();
        g.ellipse(cx, cy, r * 1.04, r * 0.96, 0, 0, Math.PI * 2);
        g.fill(); g.stroke();
        // 小短腿
        g.beginPath();
        g.moveTo(cx - r * 0.45, cy + r * 0.85);
        g.lineTo(cx - r * 0.52, cy + r * 1.12);
        g.moveTo(cx + r * 0.45, cy + r * 0.85);
        g.lineTo(cx + r * 0.52, cy + r * 1.12);
        g.stroke();
        // 小短手
        g.beginPath();
        g.moveTo(cx - r * 0.95, cy + r * 0.1);
        g.lineTo(cx - r * 1.1, cy + r * 0.28);
        g.moveTo(cx + r * 0.95, cy + r * 0.1);
        g.lineTo(cx + r * 1.1, cy + r * 0.28);
        g.stroke();
        face(g, cx, cy, r);
      },
    },
    {
      id: 'prickle',
      name: 'Prickle',
      tag: 'spiky · damage',
      color: '#a97cf0',
      draw(g, S) {
        const cx = S / 2, cy = S * 0.58, r = S * 0.14;
        // 尖刺
        const n = 14;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const x1 = cx + Math.cos(a) * r * 0.85;
          const y1 = cy + Math.sin(a) * r * 0.85;
          const x2 = cx + Math.cos(a + 0.12) * r * 2.1;
          const y2 = cy + Math.sin(a + 0.12) * r * 2.1;
          const x3 = cx + Math.cos(a + 0.26) * r * 0.85;
          const y3 = cy + Math.sin(a + 0.26) * r * 0.85;
          g.beginPath();
          g.moveTo(x1, y1);
          g.lineTo(x2, y2);
          g.lineTo(x3, y3);
          g.closePath();
          g.fill(); g.stroke();
        }
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fill(); g.stroke();
        face(g, cx, cy, r);
      },
    },
    {
      id: 'noodle',
      name: 'Noodle',
      tag: 'fast · frail',
      color: '#4fd1a5',
      draw(g, S) {
        const cx = S / 2;
        const top = S * 0.14;
        const bot = S * 0.9;
        const w = S * 0.055;
        g.beginPath();
        g.moveTo(cx - w, top);
        g.lineTo(cx + w, top);
        g.lineTo(cx + w * 0.8, bot);
        g.lineTo(cx - w * 0.8, bot);
        g.closePath();
        g.fill(); g.stroke();
        // 头
        g.beginPath();
        g.arc(cx, top + w * 0.6, w * 2.3, 0, Math.PI * 2);
        g.fill(); g.stroke();
        // 细腿
        g.beginPath();
        g.moveTo(cx - w * 0.6, bot);
        g.lineTo(cx - w * 1.6, bot + S * 0.06);
        g.moveTo(cx + w * 0.6, bot);
        g.lineTo(cx + w * 1.6, bot + S * 0.06);
        g.stroke();
        face(g, cx, top + w * 0.6, w * 1.6);
      },
    },
    {
      id: 'boulder',
      name: 'Boulder',
      tag: 'biggest · slow',
      color: '#a09283',
      draw(g, S) {
        const cx = S / 2, cy = S * 0.56, r = S * 0.36;
        g.beginPath();
        const pts = 11;
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const rr = r * (1 + 0.08 * Math.sin(i * 2.7));
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr * 0.95;
          i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.closePath();
        g.fill(); g.stroke();
        // 裂纹
        g.beginPath();
        g.moveTo(cx - r * 0.4, cy - r * 0.3);
        g.lineTo(cx - r * 0.05, cy + r * 0.05);
        g.lineTo(cx - r * 0.3, cy + r * 0.45);
        g.stroke();
        face(g, cx, cy, r);
      },
    },
    {
      id: 'fang',
      name: 'Fang',
      tag: 'all-round',
      color: '#ff5c8a',
      draw(g, S) {
        const cx = S / 2, cy = S * 0.58;
        const w = S * 0.22, h = S * 0.3;
        // 带尖角的方身
        g.beginPath();
        g.moveTo(cx - w, cy + h);
        g.lineTo(cx - w * 1.15, cy - h * 0.15);
        g.lineTo(cx - w * 0.45, cy - h * 1.05);
        g.lineTo(cx + w * 0.45, cy - h * 1.05);
        g.lineTo(cx + w * 1.15, cy - h * 0.15);
        g.lineTo(cx + w, cy + h);
        g.closePath();
        g.fill(); g.stroke();
        // 尖牙
        g.beginPath();
        for (let i = -1; i <= 1; i += 2) {
          const x = cx + i * w * 0.42;
          g.moveTo(x - w * 0.12, cy + h * 0.55);
          g.lineTo(x, cy + h * 0.95);
          g.lineTo(x + w * 0.12, cy + h * 0.55);
        }
        g.stroke();
        // 腿
        g.beginPath();
        g.moveTo(cx - w * 0.5, cy + h);
        g.lineTo(cx - w * 0.55, cy + h * 1.35);
        g.moveTo(cx + w * 0.5, cy + h);
        g.lineTo(cx + w * 0.55, cy + h * 1.35);
        g.stroke();
        face(g, cx, cy - h * 0.2, w * 0.9);
      },
    },
  ];

  function face(g, cx, cy, r) {
    const eyeGap = Math.max(6, r * 0.4);
    const eyeR = Math.max(4, r * 0.22);
    [-1, 1].forEach((s) => {
      g.beginPath();
      g.arc(cx + s * eyeGap, cy - r * 0.12, eyeR, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      g.strokeStyle = '#2b2724';
      g.lineWidth = Math.max(3, r * 0.13);
      g.stroke();
      g.beginPath();
      g.arc(cx + s * eyeGap, cy - r * 0.1, eyeR * 0.45, 0, Math.PI * 2);
      g.fillStyle = '#2b2724';
      g.fill();
    });
  }

  const FOES = [];

  function buildFoe(def) {
    const S = 300;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d');
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.fillStyle = def.color;
    g.strokeStyle = '#2b2724';
    def.draw(g, S);
    const box = analyze(c);
    if (!box) return null;
    box.color = def.color;
    return { id: def.id, name: def.name, tag: def.tag, box };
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
    const t = box.traits;
    const s = box.stats;
    const targetH = 74 + 46 * t.sizeK; // 画得大就长得大
    const scale = Math.min(targetH / box.h, 200 / box.w);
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
      interval: s.interval,
      words: box.words,
      x: isPlayer ? W * 0.26 : W * 0.74,
      dir: isPlayer ? 1 : -1,
      timer: 0.5,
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
      ctx.globalAlpha = 0.9;
      ctx.filter = 'brightness(1.7)';
    }
    ctx.drawImage(ent.sprite, -ent.w / 2, -ent.h, ent.w, ent.h);
    ctx.restore();
  }

  function burst(x, y, pixels, count = 9, power = 1) {
    for (let i = 0; i < count; i++) {
      const p = pixels.length ? pixels[Math.floor(Math.random() * pixels.length)] : null;
      state.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 200 * power,
        vy: (-Math.random() * 160 - 40) * power,
        size: 2 + Math.random() * 3,
        color: p ? p.color : '#ff5c8a',
        life: 0.45 + Math.random() * 0.4,
      });
    }
  }

  function popEntity(ent) {
    const step = Math.max(1, Math.floor(ent.pixels.length / 70));
    const left = ent.x - ent.w / 2;
    const top = GROUND - ent.h;
    for (let i = 0; i < ent.pixels.length; i += step) {
      const p = ent.pixels[i];
      state.particles.push({
        x: left + p.x * ent.scale,
        y: top + p.y * ent.scale,
        vx: (Math.random() - 0.5) * 340,
        vy: -Math.random() * 340 - 60,
        size: 3 + Math.random() * 5,
        color: p.color,
        life: 0.9 + Math.random() * 0.7,
      });
    }
    state.shake = 14;
    beep(120, 0.22, 'sawtooth', 0.06);
  }

  function startBattle(mineBox, foeBox, foeName) {
    state.p = entity(mineBox, true, 'You');
    state.e = entity(foeBox, false, foeName);
    state.t = 0;
    state.shake = 0;
    state.particles = [];
    state.floats = [];
    state.over = false;
    state.running = true;

    $('pname').textContent = 'You';
    $('ename').textContent = foeName;
    $('ptag').textContent = state.p.words.join(' · ');
    $('etag').textContent = state.e.words.join(' · ');
    $('pstat').textContent = `${state.p.maxHp} hp · ${state.p.atk} atk · ${Math.round(state.p.spd)} spd`;
    $('estat').textContent = `${state.e.maxHp} hp · ${state.e.atk} atk · ${Math.round(state.e.spd)} spd`;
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

  function updateHud() {
    $('php').style.width = Math.max(0, (state.p.hp / state.p.maxHp) * 100) + '%';
    $('ehp').style.width = Math.max(0, (state.e.hp / state.e.maxHp) * 100) + '%';
  }

  function attack(attacker, target) {
    const dmg = Math.round(attacker.atk * (0.85 + Math.random() * 0.35));
    target.hp -= dmg;
    target.flash = 0.14;
    attacker.lunge = 10;
    state.shake = 5;
    beep(180 + Math.random() * 60, 0.05, 'square', 0.05);

    const hx = (attacker.x + target.x) / 2;
    const hy = GROUND - target.h * 0.55;
    state.floats.push({ x: hx, y: hy, val: dmg, life: 0.8 });
    burst(hx, hy, target.pixels, 9, 1.1);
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
      const p = state.p;
      const e = state.e;
      const gap = Math.abs(e.x - p.x);
      const range = (p.w + e.w) * 0.44 + 26;

      if (gap > range) {
        // 快的一方先贴上去
        const drift = 62;
        p.x += p.dir * (p.spd * 0.55 + drift) * dt * 0.55;
        e.x += e.dir * (e.spd * 0.55 + drift) * dt * 0.55;
        if (p.x > e.x - range) {
          const mid = (p.x + e.x) / 2;
          p.x = mid - range / 2;
          e.x = mid + range / 2;
        }
      } else {
        p.timer -= dt;
        e.timer -= dt;
        if (p.timer <= 0) { p.timer = p.interval; attack(p, e); }
        if (e.timer <= 0 && !state.over) { e.timer = e.interval; attack(e, p); }
        if (Math.abs(e.x - p.x) < range * 0.72) {
          const mid = (p.x + e.x) / 2;
          p.x = mid - range * 0.38;
          e.x = mid + range * 0.38;
        }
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

    const g = actx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#fffdf8');
    g.addColorStop(1, '#fdf1e2');
    actx.fillStyle = g;
    actx.fillRect(0, 0, W, H);

    actx.fillStyle = '#f3e4d2';
    actx.beginPath();
    actx.roundRect(24, GROUND, W - 48, H - GROUND - 12, 16);
    actx.fill();

    if (state.shake > 0) {
      actx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    if (state.p && state.e) {
      [state.p, state.e].forEach((ent) => {
        actx.fillStyle = 'rgba(43,39,36,0.08)';
        actx.beginPath();
        actx.ellipse(ent.x, GROUND + 8, ent.w * 0.42, 7, 0, 0, Math.PI * 2);
        actx.fill();
      });
      drawSprite(actx, state.p);
      drawSprite(actx, state.e);
    }

    state.particles.forEach((part) => {
      actx.globalAlpha = Math.min(1, part.life * 2);
      actx.fillStyle = part.color;
      actx.beginPath();
      actx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
      actx.fill();
    });
    actx.globalAlpha = 1;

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
    $('result-title').textContent = playerWon ? 'You win' : 'You lose';
    const foeName = state.e.name;
    $('result-sub').textContent = playerWon
      ? `${foeName} got flattened. Try a meaner shape.`
      : `${foeName} out-shaped you. Fat shapes soak damage, spiky shapes hit harder, slim shapes are quicker.`;
    $('result').classList.remove('hidden');
    beep(playerWon ? 660 : 180, 0.18, playerWon ? 'triangle' : 'sine', 0.05);
  }

  // ---------- 我的属性卡 ----------
  let myBox = null;

  function updateMyCard() {
    const box = measurePad();
    myBox = box;
    const holder = $('mystats');
    if (!holder) return;
    if (!box) {
      holder.innerHTML = '<span class="dim">nothing yet — draw something</span>';
      return;
    }
    const s = box.stats;
    holder.innerHTML = `
      <span class="chip hp">${s.maxHp} hp</span>
      <span class="chip atk">${s.atk} atk</span>
      <span class="chip spd">${s.spd} spd</span>
      <span class="chip word">${box.words.map((w) => `<em>${w}</em>`).join('')}</span>
    `;
  }

  function measurePad() {
    return analyze(PAD);
  }

  // ---------- 对手选择器 ----------
  let pickedFoe = 0;

  function renderFoes() {
    const box = $('foes');
    if (!box) return;
    box.innerHTML = '';
    FOES.forEach((foe, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'foe' + (idx === pickedFoe ? ' on' : '');
      card.setAttribute('aria-label', foe.name);

      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const g = c.getContext('2d');
      const b = foe.box;
      const sc = Math.min(78 / b.w, 78 / b.h);
      g.drawImage(b.sprite, 48 - (b.w * sc) / 2, 48 - (b.h * sc) / 2, b.w * sc, b.h * sc);
      card.appendChild(c);

      const nm = document.createElement('b');
      nm.textContent = foe.name;
      card.appendChild(nm);

      const tg = document.createElement('i');
      tg.textContent = foe.tag;
      card.appendChild(tg);

      card.addEventListener('click', () => {
        pickedFoe = idx;
        [...box.children].forEach((el, i) => el.classList.toggle('on', i === idx));
        beep(430 + idx * 40, 0.05, 'triangle', 0.03);
      });

      box.appendChild(card);
    });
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
      updateMyCard();
      beep(420, 0.05, 'triangle', 0.03);
    };
    img.src = dataUrl;
  }

  $('save').addEventListener('click', () => {
    const m = measurePad();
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
    const mine = measurePad();
    if (!mine) { shakePad(); return; }
    const foe = FOES[pickedFoe];
    busy = true;
    beep(520, 0.08, 'triangle', 0.04);
    window.setTimeout(() => {
      startBattle(mine, foe.box, foe.name);
      busy = false;
    }, 60);
  });

  $('rematch').addEventListener('click', () => {
    $('result').classList.add('hidden');
    const mine = measurePad();
    if (!mine) { backToDraw(); return; }
    const foe = FOES[pickedFoe];
    startBattle(mine, foe.box, foe.name);
  });

  $('newdraw').addEventListener('click', backToDraw);

  function backToDraw() {
    state.running = false;
    cancelAnimationFrame(state.raf);
    $('result').classList.add('hidden');
    $('screen-battle').classList.add('hidden');
    $('screen-draw').classList.remove('hidden');
  }

  $('mute').addEventListener('click', () => {
    muted = !muted;
    $('mute').classList.toggle('off', muted);
    if (!muted) beep(600, 0.06, 'triangle', 0.04);
  });

  // ---------- 启动 ----------
  if (window.self !== window.top) document.body.classList.add('embed');
  FOE_DEFS.forEach((d) => {
    const f = buildFoe(d);
    if (f) FOES.push(f);
  });
  // 测试/调试用
  window.__dbFOES = FOES;
  window.__dbAnalyze = analyze;
  window.__dbPick = (i) => { pickedFoe = i; renderFoes(); };

  toggleTip();
  renderFoes();
  renderGallery();
  updateMyCard();
})();
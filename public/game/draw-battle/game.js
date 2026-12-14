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
    const interval = clamp(0.72 - spd / 330, 0.3, 0.6);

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

  // ---------- 对手：三档强度，形状自己长出来 ----------
  const FOE_DEFS = [
    {
      id: 'pip',
      hpMul: 0.74,
      atkMul: 0.56,
      name: 'Pip',
      tier: 1,
      tag: 'small · soft',
      color: '#ffd166',
      draw(g, S) {
        const cx = S / 2, cy = S * 0.6, r = S * 0.155;
        g.beginPath();
        g.ellipse(cx, cy, r * 1.05, r, 0, 0, Math.PI * 2);
        g.fill(); g.stroke();
        g.beginPath();
        g.moveTo(cx - r * 0.5, cy + r * 0.9);
        g.lineTo(cx - r * 0.62, cy + r * 1.5);
        g.moveTo(cx + r * 0.5, cy + r * 0.9);
        g.lineTo(cx + r * 0.62, cy + r * 1.5);
        g.moveTo(cx - r * 1.0, cy + r * 0.05);
        g.lineTo(cx - r * 1.35, cy + r * 0.35);
        g.moveTo(cx + r * 1.0, cy + r * 0.05);
        g.lineTo(cx + r * 1.35, cy + r * 0.35);
        g.stroke();
        face(g, cx, cy, r);
      },
    },
    {
      id: 'chonk',
      hpMul: 0.9,
      atkMul: 0.73,
      name: 'Chonk',
      tier: 2,
      tag: 'fat · heavy hits',
      color: '#ff9f6e',
      draw(g, S) {
        const cx = S / 2, cy = S * 0.55, r = S * 0.34;
        g.beginPath();
        g.ellipse(cx, cy, r * 1.03, r * 0.95, 0, 0, Math.PI * 2);
        g.fill(); g.stroke();
        g.beginPath();
        g.moveTo(cx - r * 0.5, cy + r * 0.86);
        g.lineTo(cx - r * 0.56, cy + r * 1.12);
        g.moveTo(cx + r * 0.5, cy + r * 0.86);
        g.lineTo(cx + r * 0.56, cy + r * 1.12);
        g.stroke();
        [[-1, 1], [1, 1]].forEach(([sx, sy]) => {
          g.beginPath();
          g.ellipse(cx + sx * r * 1.12, cy + r * 0.18 * sy, r * 0.24, r * 0.3, 0, 0, Math.PI * 2);
          g.fill(); g.stroke();
        });
        face(g, cx, cy, r * 0.92);
      },
    },
    {
      id: 'vex',
      hpMul: 0.94,
      atkMul: 0.94,
      name: 'Vex',
      tier: 3,
      tag: 'big · spiked',
      color: '#a97cf0',
      draw(g, S) {
        const cx = S / 2, cy = S * 0.55;
        const n = 9, rOut = S * 0.42, rIn = S * 0.21;
        g.beginPath();
        for (let i = 0; i <= n * 2; i++) {
          const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
          const rr = i % 2 ? rIn : rOut;
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr * 0.98;
          i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.closePath();
        g.fill(); g.stroke();
        g.beginPath();
        g.moveTo(cx - rIn * 0.6, cy + rOut * 0.72);
        g.lineTo(cx - rIn * 0.7, cy + rOut * 0.98);
        g.moveTo(cx + rIn * 0.6, cy + rOut * 0.72);
        g.lineTo(cx + rIn * 0.7, cy + rOut * 0.98);
        g.stroke();
        face(g, cx, cy, rIn * 1.05);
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
    const hm = def.hpMul || 1, am = def.atkMul || 1;
    box.stats.maxHp = Math.round(box.stats.maxHp * hm);
    box.stats.atk = Math.round(box.stats.atk * am * 10) / 10;
    return { id: def.id, name: def.name, tag: def.tag, tier: def.tier || 1, box };
  }

  // ---------- 战斗 ----------
  const state = {
    running: false,
    raf: 0,
    t: 0,
    shake: 0,
    freeze: 0,
    flash: 0,
    white: 0,
    particles: [],
    floats: [],
    rings: [],
    slashes: [],
    p: null,
    e: null,
    over: false,
    opening: false,
    rage: 0,
    dealt: 0,
    taken: 0,
    hits: 0,
  };

  function entity(box, isPlayer, name) {
    const t = box.traits;
    const s = box.stats;
    const targetH = 92 + 62 * t.sizeK;
    const scale = Math.min(targetH / box.h, 250 / box.w);
    return {
      sprite: box.sprite,
      scale,
      w: box.w * scale,
      h: box.h * scale,
      pixels: box.pixels,
      hp: s.maxHp,
      ghost: s.maxHp,
      maxHp: s.maxHp,
      atk: s.atk,
      spd: s.spd,
      interval: s.interval,
      windup: 0.26,
      mass: clamp(s.maxHp / 250, 0.18, 1.15),
      words: box.words,
      x: isPlayer ? W * 0.1 : W * 0.9,
      dir: isPlayer ? 1 : -1,
      cd: isPlayer ? 0.5 : 0.62,
      mode: 'idle',
      modeT: 0,
      flash: 0,
      squash: 0,
      lunge: 0,
      kick: 0,
      isPlayer,
      name,
    };
  }

  function drawSprite(ctx, ent) {
    const lean = ent.mode === 'windup' ? 10 : 0;
    const sq = ent.squash;
    ctx.save();
    ctx.translate(ent.x + ent.dir * (ent.lunge - lean), GROUND);
    ctx.scale(ent.dir, 1);
    ctx.scale(1 + 0.18 * sq, 1 - 0.22 * sq);
    if (ent.flash > 0) ctx.filter = 'brightness(1.9) saturate(1.25)';
    ctx.drawImage(ent.sprite, -ent.w / 2, -ent.h, ent.w, ent.h);
    ctx.restore();

    // 蓄力：头顶的感叹号，告诉玩家下一击要来了
    if (ent.mode === 'windup') {
      const k = 1 - Math.max(0, ent.modeT) / (ent.windup || 0.26);
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(k * Math.PI * 3));
      ctx.fillStyle = '#ff3d2e';
      ctx.font = '900 30px -apple-system, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', ent.x, GROUND - ent.h - 18);
      ctx.restore();
    }
  }

  function burst(x, y, pixels, count = 9, power = 1) {
    for (let i = 0; i < count; i++) {
      const p = pixels.length ? pixels[Math.floor(Math.random() * pixels.length)] : null;
      state.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 240 * power,
        vy: (-Math.random() * 220 - 40) * power,
        size: 2 + Math.random() * 4,
        color: p ? p.color : '#ff5c8a',
        life: 0.4 + Math.random() * 0.4,
      });
    }
  }

  function ring(x, y, r0, r1, color, life) {
    state.rings.push({ x, y, r0, r1, color, life, max: life });
  }

  function slash(x, y, n) {
    for (let i = 0; i < n; i++) {
      state.slashes.push({
        x, y,
        a: Math.random() * Math.PI * 2,
        len: 18 + Math.random() * 26,
        w: 2 + Math.random() * 3,
        life: 0.13 + Math.random() * 0.08,
        max: 0.2,
      });
    }
  }

  function float(x, y, txt, color, size) {
    state.floats.push({ x, y, txt: String(txt), color, size, life: 0.85, max: 0.85 });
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
        vx: (Math.random() - 0.5) * 360,
        vy: -Math.random() * 380 - 60,
        size: 3 + Math.random() * 6,
        color: p.color,
        life: 0.9 + Math.random() * 0.8,
      });
    }
    state.shake = 20;
    state.freeze = 0.12;
    beep(110, 0.26, 'sawtooth', 0.07);
  }

  function startBattle(mineBox, foeBox, foeName) {
    state.p = entity(mineBox, true, 'You');
    state.e = entity(foeBox, false, foeName);
    state.t = 0;
    state.shake = 0;
    state.freeze = 0;
    state.flash = 0;
    state.white = 0;
    state.particles = [];
    state.floats = [];
    state.rings = [];
    state.slashes = [];
    state.over = false;
    state.opening = true;
    state.rage = 0;
    state.dealt = 0;
    state.taken = 0;
    state.hits = 0;
    state.running = true;

    $('pname').textContent = 'You';
    $('ename').textContent = foeName;
    $('ptag').textContent = state.p.words.join(' · ');
    $('etag').textContent = state.e.words.join(' · ');
    $('pstat').textContent = `${state.p.maxHp} hp · ${state.p.atk} atk · ${Math.round(state.p.spd)} spd`;
    $('estat').textContent = `${state.e.maxHp} hp · ${state.e.atk} atk · ${Math.round(state.e.spd)} spd`;
    updateHud();
    updateRage();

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
    const p = state.p, e = state.e;
    if (!p || !e) return;
    $('php').style.width = Math.max(0, (p.hp / p.maxHp) * 100) + '%';
    $('ehp').style.width = Math.max(0, (e.hp / e.maxHp) * 100) + '%';
    $('pghost').style.width = Math.max(0, (p.ghost / p.maxHp) * 100) + '%';
    $('eghost').style.width = Math.max(0, (e.ghost / e.maxHp) * 100) + '%';
  }

  function updateRage() {
    const btn = $('smash');
    const bar = $('ragefill');
    if (bar) bar.style.width = state.rage + '%';
    if (btn) {
      btn.disabled = state.rage < 100;
      btn.classList.toggle('ready', state.rage >= 100);
    }
  }

  function checkDead() {
    if (state.over) return;
    const p = state.p, e = state.e;
    if (e.hp <= 0 || p.hp <= 0) {
      state.over = true;
      state.endT = state.t;
      const dead = e.hp <= 0 ? e : p;
      dead.hp = 0;
      updateHud();
      popEntity(dead);
      window.setTimeout(() => finish(dead === e), 900);
    }
  }

  // 开场对冲：两头撞在一起，双方都吃一下
  function clash() {
    const p = state.p, e = state.e;
    p.hp -= Math.round(e.atk * 0.72);
    e.hp -= Math.round(p.atk * 0.72);
    state.taken += Math.round(e.atk * 0.72);
    state.dealt += Math.round(p.atk * 0.72);
    p.squash = 1; e.squash = 1;
    p.kick = -260; e.kick = 260;
    p.mode = 'idle'; e.mode = 'idle';
    p.cd = 0.5; e.cd = 0.6;
    state.opening = false;
    state.shake = 24;
    state.freeze = 0.1;
    state.flash = 0.8;
    const hx = (p.x + e.x) / 2;
    const hy = GROUND - Math.max(p.h, e.h) * 0.5;
    ring(hx, hy, 10, 170, '#ffbf47', 0.5);
    ring(hx, hy, 6, 96, '#ffffff', 0.3);
    slash(hx, hy, 12);
    burst(hx, hy, e.pixels, 18, 1.5);
    float(hx, hy - 40, 'CLASH', '#ff7a33', 30);
    updateHud();
    beep(85, 0.24, 'sawtooth', 0.09);
    checkDead();
  }

  function hit(att, tgt) {
    const crit = Math.random() < 0.18;
    let dmg = att.atk * (0.88 + Math.random() * 0.3);
    if (crit) dmg *= 2.05;
    dmg = Math.round(dmg);

    tgt.hp -= dmg;
    tgt.squash = 1;
    tgt.flash = 0.16;
    tgt.kick = att.dir * (130 + 260 * (1 - tgt.mass));
    att.lunge = 24 * att.dir;

    state.shake = Math.min(26, 9 + dmg * 0.4);
    state.freeze = crit ? 0.09 : 0.055;
    state.flash = Math.max(state.flash, crit ? 0.55 : 0.28);
    if (att === state.p) { state.dealt += dmg; state.hits++; } else { state.taken += dmg; }

    const hx = (att.x + tgt.x) / 2;
    const hy = GROUND - tgt.h * 0.55;
    ring(hx, hy, 8, crit ? 110 : 70, crit ? '#ff4b2e' : '#ffd166', 0.34);
    slash(hx, hy, crit ? 9 : 5);
    burst(hx, hy, tgt.pixels, crit ? 18 : 10, crit ? 1.6 : 1.05);
    float(hx, hy - 28, crit ? 'CRIT ' + dmg : dmg, crit ? '#ff2f1c' : '#2b2724', crit ? 36 : 26);

    state.rage = Math.min(100, state.rage + (att === state.p ? 15 + dmg * 0.5 : 6));
    updateRage();
    updateHud();
    beep(crit ? 250 : 175, 0.05, 'square', 0.05);
    checkDead();
  }

  // 怒气满：来一记大的
  function smash() {
    if (!state.running || state.over || state.rage < 100) return;
    const p = state.p, e = state.e;
    state.rage = 0;
    updateRage();
    p.lunge = 46;
    p.x += 80;
    const dmg = Math.round(p.atk * 2.4);
    e.hp -= dmg;
    state.dealt += dmg;
    e.squash = 1.5;
    e.flash = 0.32;
    e.kick = 460;
    state.shake = 30;
    state.freeze = 0.13;
    state.white = 0.85;
    const hx = e.x, hy = GROUND - e.h * 0.5;
    ring(hx, hy, 12, 240, '#ff3d2e', 0.5);
    ring(hx, hy, 8, 160, '#ffe066', 0.4);
    slash(hx, hy, 14);
    burst(hx, hy, e.pixels, 26, 1.9);
    float(hx, hy - 40, 'SMASH ' + dmg, '#ff2d1a', 42);
    updateHud();
    beep(70, 0.3, 'sawtooth', 0.1);
    checkDead();
  }

  function updateFx(dt) {
    state.particles.forEach((p) => {
      p.life -= dt;
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > GROUND) { p.y = GROUND; p.vy *= -0.35; p.vx *= 0.7; }
    });
    state.particles = state.particles.filter((p) => p.life > 0);

    state.floats.forEach((f) => { f.life -= dt; f.y -= dt * 52; });
    state.floats = state.floats.filter((f) => f.life > 0);

    state.rings.forEach((r) => { r.life -= dt; });
    state.rings = state.rings.filter((r) => r.life > 0);

    state.slashes.forEach((k) => { k.life -= dt; });
    state.slashes = state.slashes.filter((k) => k.life > 0);
  }

  function update(dt) {
    if (!state.p || !state.e) return;
    const p = state.p, e = state.e;
    state.t += dt;
    state.shake = Math.max(0, state.shake - dt * 55);
    state.flash = Math.max(0, state.flash - dt * 4.5);
    state.white = Math.max(0, state.white - dt * 4);

    updateFx(dt * (state.freeze > 0 ? 0.3 : 1));

    if (state.freeze > 0) {
      state.freeze -= dt;
      return;
    }

    [p, e].forEach((ent) => {
      ent.flash = Math.max(0, ent.flash - dt);
      ent.squash = Math.max(0, ent.squash - dt * 4.2);
      ent.lunge *= Math.pow(0.0009, dt);
      ent.kick *= Math.pow(0.0006, dt);
      ent.x = clamp(ent.x + ent.kick * dt, ent.w * 0.35, W - ent.w * 0.35);
      ent.modeT -= dt;
      if (ent.ghost > ent.hp) ent.ghost = Math.max(ent.hp, ent.ghost - dt * ent.maxHp * 0.9);
      else ent.ghost = ent.hp;
    });
    updateHud();

    if (state.over) return;

    const range = (p.w + e.w) * 0.44 + 30;

    if (state.opening) {
      p.x = Math.min(p.x + 640 * dt, W * 0.5 - range * 0.42);
      e.x = Math.max(e.x - 640 * dt, W * 0.5 + range * 0.42);
      if (e.x - p.x <= range * 0.9) clash();
      return;
    }

    const gap = e.x - p.x;
    if (gap > range) {
      p.x += Math.min(190, 70 + p.spd) * dt * 0.6;
      e.x -= Math.min(190, 70 + e.spd) * dt * 0.6;
    } else if (gap < range * 0.72) {
      const mid = (p.x + e.x) / 2;
      p.x = mid - range * 0.36;
      e.x = mid + range * 0.36;
    }

    [p, e].forEach((ent) => {
      const tgt = ent === p ? e : p;
      if (ent.mode === 'idle') {
        ent.cd -= dt;
        if (ent.cd <= 0) { ent.mode = 'windup'; ent.modeT = 0.18; }
      } else if (ent.mode === 'windup') {
        if (ent.modeT <= 0) { ent.mode = 'strike'; ent.modeT = 0.09; ent.lunge = 26 * ent.dir; hit(ent, tgt); }
      } else if (ent.mode === 'strike') {
        if (ent.modeT <= 0) { ent.mode = 'recover'; ent.modeT = 0.07; }
      } else if (ent.mode === 'recover') {
        if (ent.modeT <= 0) { ent.mode = 'idle'; ent.cd = ent.interval; }
      }
    });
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
        actx.fillStyle = 'rgba(43,39,36,0.09)';
        actx.beginPath();
        actx.ellipse(ent.x, GROUND + 8, ent.w * 0.42 * (1 + 0.2 * ent.squash), 7, 0, 0, Math.PI * 2);
        actx.fill();
      });
      // 后面那个先画，避免遮挡
      const first = state.p.x < state.e.x ? state.p : state.e;
      const second = first === state.p ? state.e : state.p;
      drawSprite(actx, first);
      drawSprite(actx, second);
    }

    // 冲击环
    state.rings.forEach((r) => {
      const k = 1 - r.life / r.max;
      actx.globalAlpha = Math.max(0, 1 - k) * 0.9;
      actx.strokeStyle = r.color;
      actx.lineWidth = 7 * (1 - k) + 1.5;
      actx.beginPath();
      actx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * k, 0, Math.PI * 2);
      actx.stroke();
    });
    actx.globalAlpha = 1;

    // 打击放射线
    state.slashes.forEach((k) => {
      const a = Math.max(0, k.life / k.max);
      actx.globalAlpha = a;
      actx.strokeStyle = '#2b2724';
      actx.lineWidth = k.w;
      actx.lineCap = 'round';
      actx.beginPath();
      actx.moveTo(k.x + Math.cos(k.a) * 8, k.y + Math.sin(k.a) * 8);
      actx.lineTo(k.x + Math.cos(k.a) * k.len, k.y + Math.sin(k.a) * k.len);
      actx.stroke();
    });
    actx.globalAlpha = 1;

    state.particles.forEach((part) => {
      actx.globalAlpha = Math.min(1, part.life * 2);
      actx.fillStyle = part.color;
      actx.beginPath();
      actx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
      actx.fill();
    });
    actx.globalAlpha = 1;

    state.floats.forEach((f) => {
      const a = Math.min(1, f.life * 2.2);
      actx.globalAlpha = a;
      actx.font = `900 ${f.size}px -apple-system, Arial, sans-serif`;
      actx.textAlign = 'center';
      actx.lineWidth = Math.max(4, f.size * 0.2);
      actx.strokeStyle = '#fff8ec';
      actx.strokeText(f.txt, f.x, f.y);
      actx.fillStyle = f.color;
      actx.fillText(f.txt, f.x, f.y);
    });
    actx.globalAlpha = 1;

    actx.restore();

    // 命中白闪
    if (state.flash > 0) {
      actx.save();
      actx.globalAlpha = Math.min(0.55, state.flash);
      actx.fillStyle = '#fff3d6';
      actx.fillRect(0, 0, W, H);
      actx.restore();
    }
    if (state.white > 0) {
      actx.save();
      actx.globalAlpha = Math.min(0.9, state.white);
      actx.fillStyle = '#ffffff';
      actx.fillRect(0, 0, W, H);
      actx.restore();
    }
  }

  function finish(playerWon) {
    state.running = false;
    cancelAnimationFrame(state.raf);
    const foeName = state.e.name;
    const left = Math.max(0, Math.round((state.p.hp / state.p.maxHp) * 100));
    const grade = !playerWon ? 'F' : left > 70 ? 'S' : left > 45 ? 'A' : left > 20 ? 'B' : 'C';
    $('result-title').textContent = playerWon ? `You win — ${grade} rank` : 'You lose';
    $('result-sub').textContent = playerWon
      ? `${foeName} flattened in ${Math.round(state.endT || state.t)}s · you dealt ${state.dealt}, took ${state.taken} · ${left}% hp left`
      : `${foeName} beat you by ${state.taken - state.dealt} hp. Draw fatter for hp, spikier for damage, bigger for both.`;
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

      const st = document.createElement('span');
      st.className = 'stars';
      st.textContent = '\u2605'.repeat(foe.tier || 1);
      card.appendChild(st);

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

  $('smash').addEventListener('click', () => { smash(); });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && state.running && !state.over) {
      e.preventDefault();
      smash();
    }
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
  window.__dbState = state;
  window.__dbAnalyze = analyze;
  window.__dbPick = (i) => { pickedFoe = i; renderFoes(); };

  toggleTip();
  renderFoes();
  renderGallery();
  updateMyCard();
})();
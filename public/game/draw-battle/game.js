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
  // 体量(大不大)=占盒子多少 / 胖瘦(实不实)=体内填充 / 尖不尖=轮廓复杂度 / 完整度=是不是一个整体
  function analyze(canvas) {
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;

    const mask = new Uint8Array(width * height);
    let minX = width, minY = height, maxX = -1, maxY = -1, ink = 0;

    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const i = row + x;
        if (data[i * 4 + 3] > 45) {
          mask[i] = 1;
          ink++;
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

    // 连通块：一整块身体 vs 一堆碎渣
    const seen = new Uint8Array(width * height);
    const stack = new Int32Array(width * height);
    let largest = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i0 = y * width + x;
        if (!mask[i0] || seen[i0]) continue;
        let sp = 0, n = 0;
        stack[sp++] = i0;
        seen[i0] = 1;
        while (sp) {
          const c = stack[--sp];
          n++;
          const cx = c % width;
          if (cx > 0 && mask[c - 1] && !seen[c - 1]) { seen[c - 1] = 1; stack[sp++] = c - 1; }
          if (cx < width - 1 && mask[c + 1] && !seen[c + 1]) { seen[c + 1] = 1; stack[sp++] = c + 1; }
          if (c - width >= 0 && mask[c - width] && !seen[c - width]) { seen[c - width] = 1; stack[sp++] = c - width; }
          if (c + width < mask.length && mask[c + width] && !seen[c + width]) { seen[c + width] = 1; stack[sp++] = c + width; }
        }
        if (n > largest) largest = n;
      }
    }

    // 轮廓复杂度：周长 / 外接框周长。圆 ≈0.9，方块 ≈1.1，一颗星能到 3 以上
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

    const cover = (bw * bh) / (width * height);   // 外形占盒子多少
    const inkFrac = ink / (width * height);       // 实际画了多少肉
    const fill = ink / (bw * bh);                 // 体内实不实
    const sol = largest / ink;                    // 完整度：最大那一块占比
    // 平均厚度 = 2 * 墨量 / 周长。细长条填满自己的外接框，fill 会是 1，
    // 但它其实一点肉都没有，所以胖瘦必须看厚度，不能只看 fill。
    const thick = (2 * ink / Math.max(1, per)) / (Math.min(width, height) * 0.20);

    // 尖不尖：从重心向外打 48 条射线，量轮廓半径的起伏（空心描边不算尖）
    let cx = 0, cy = 0, cn = 0;
    for (let y = minY; y <= maxY; y += 2) {
      for (let x = minX; x <= maxX; x += 2) {
        if (mask[y * width + x]) { cx += x; cy += y; cn++; }
      }
    }
    cx /= cn; cy /= cn;
    let rSum = 0, rSum2 = 0, rCnt = 0;
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
      let r = 0;
      for (let st = 3; st < 430; st += 3) {
        const x = Math.round(cx + dx * st), y = Math.round(cy + dy * st);
        if (x < 0 || y < 0 || x >= width || y >= height) break;
        if (mask[y * width + x]) r = st;
      }
      if (r > 0) { rSum += r; rSum2 += r * r; rCnt++; }
    }
    const rMean = rCnt ? rSum / rCnt : 0;
    const cv = rCnt > 1 && rMean > 1 ? Math.sqrt(Math.max(0, rSum2 / rCnt - rMean * rMean)) / rMean : 0;

    // 体量：真正画了多少肉（占盒子面积），不是外接框多大
    const sizeK = clamp(Math.sqrt(inkFrac / 0.11), 0.32, 1.55);
    const bodyK = clamp(thick, 0, 1.2) * clamp((fill - 0.14) / 0.26, 0, 1);
    // 尖：轮廓复杂 * 有实体（细线/空心不算尖，不然乱划都能骗到伤害）
    const spikeK = clamp((rough - 1.10) / 0.80, 0, 1.30) * clamp(fill / 0.45, 0, 1);
    const coh = 0.55 + 0.45 * sol;                                  // 碎渣整体变弱
    const solid = 0.6 + 0.4 * clamp(fill / 0.40, 0, 1);             // 空心/细线没有分量

    const agi = clamp(1 - 0.55 * bodyK - 0.35 * sizeK, 0, 1);
    const maxHp = Math.round((30 + 70 * sizeK + 90 * bodyK) * coh * solid);
    const atk = Math.round((4.4 + 13 * spikeK + 4.2 * sizeK + 2.2 * bodyK) * coh * 10) / 10;
    const interval = Math.round((0.58 - 0.26 * agi) * 100) / 100;
    const armor = Math.min(0.45, 0.30 * bodyK + 0.06 * sizeK);
    const dodge = clamp((agi - 0.5) * 0.24, 0, 0.13);
    const pierce = Math.min(0.6, spikeK * 0.55);
    const spd = Math.round(clamp(70 + 82 * agi, 45, 150));

    // 形象评分：占框 / 完整 / 有轮廓细节
    const detail = clamp(0.45 + 0.35 * Math.min(1, fill / 0.45) + 0.2 * Math.min(1, spikeK), 0, 1);
    const qCover = clamp(inkFrac / 0.10, 0, 1);
    const qSol = clamp((sol - 0.15) / 0.85, 0, 1);
    const quality = Math.round(100 * (0.42 * qCover + 0.28 * qSol + 0.30 * detail));
    const grade = quality >= 90 ? 'S' : quality >= 75 ? 'A' : quality >= 60 ? 'B' : quality >= 42 ? 'C' : 'D';

    let coach;
    if (qSol < 0.8) coach = 'scattered bits fall apart — draw one connected body';
    else if (qCover < 0.55) coach = 'too small — use more of the box, small bodies fold fast';
    else if (fill < 0.30) coach = 'a hollow outline has no weight — fill the body in';
    else if (spikeK < 0.22) coach = 'armoured tank: Vex cannot dodge you, but Chonk shrugs off small hits';
    else if (bodyK < 0.45) coach = 'glass cannon: spikes shred Chonk, but Vex will out-dance you';
    else coach = 'spiky and solid — this build can crack Chonk and hold up against Vex';

    const traits = {
      sizeK,
      bodyK,
      spikeK,
      big: sizeK > 1.15 ? 2 : sizeK > 0.8 ? 1 : 0,
      fat: bodyK > 0.72 ? 2 : bodyK > 0.32 ? 1 : 0,
      sharp: spikeK > 0.85 ? 2 : spikeK > 0.3 ? 1 : 0,
    };

    return {
      sprite,
      w: bw,
      h: bh,
      ink,
      pixels,
      fill,
      hf: rough,
      cover,
      sol,
      sizeK,
      bodyK,
      spikeK,
      traits,
      quality,
      grade,
      coach,
      stats: { maxHp, atk, spd, interval, armor, dodge, pierce, agi },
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
      name: 'Pip',
      tier: 1,
      tag: 'soft · quick',
      tip: 'Pip is soft — a solid body beats it. If you lose to Pip, your shape is too small.',
      stats: { maxHp: 85, atk: 8, interval: 0.55, armor: 0.02, dodge: 0.02, pierce: 0 },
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
      name: 'Chonk',
      tier: 2,
      tag: 'huge · armour',
      tip: 'Chonk is a slab of armour: it shrugs off 8 damage from every hit, so fast little taps do nothing. You need big spiky hits that punch through.',
      stats: { maxHp: 280, atk: 14, interval: 0.60, armor: 0.15, dodge: 0, pierce: 0, block: 8, evade: 0 },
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
      name: 'Vex',
      tier: 3,
      tag: 'fast · evasive',
      tip: 'Vex is a blur — it dodges light attackers but a heavy body is too big to dodge. Draw fat and heavy, or your hits keep missing.',
      stats: { maxHp: 175, atk: 15.5, interval: 0.30, armor: 0.05, dodge: 0, pierce: 0.05, block: 0, evade: 0.60 },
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
    box.stats = { ...def.stats, agi: 0.5 };
    box.words = def.tag.split(' \u00b7 ');
    return { id: def.id, name: def.name, tag: def.tag, tip: def.tip, tier: def.tier || 1, box };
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
    openingT: 0,
    rage: 0,
    dealt: 0,
    taken: 0,
    hits: 0,
  };

  function entity(box, isPlayer, name) {
    const t = box.traits;
    const s = box.stats;
    const fnum = (v, d) => (Number.isFinite(v) ? v : d);
    const sMaxHp = fnum(s.maxHp, 60);
    const sAtk = fnum(s.atk, 6);
    const sSpd = fnum(s.spd, 95);
    const sInterval = fnum(s.interval, 0.5);
    const targetH = 92 + 62 * t.sizeK;
    const scale = Math.min(targetH / Math.max(1, box.h), 250 / Math.max(1, box.w));
    return {
      sprite: box.sprite,
      scale,
      w: box.w * scale,
      h: box.h * scale,
      pixels: box.pixels,
      hp: sMaxHp,
      ghost: sMaxHp,
      maxHp: sMaxHp,
      atk: sAtk,
      spd: sSpd,
      interval: sInterval,
      armor: s.armor || 0,
      dodge: s.dodge || 0,
      pierce: s.pierce || 0,
      block: s.block || 0,
      evade: s.evade || 0,
      windup: 0.26,
      mass: clamp(s.maxHp / 300 + (s.armor || 0) * 0.9, 0.18, 1.3),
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
    state.pBox = mineBox;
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
    state.openingT = 0;
    state.rage = 0;
    state.dealt = 0;
    state.taken = 0;
    state.hits = 0;
    state.running = true;

    $('pname').textContent = 'You';
    $('ename').textContent = foeName;
    $('ptag').textContent = state.p.words.join(' · ');
    $('etag').textContent = state.e.words.join(' · ');
    state.e.tip = (FOES[pickedFoe] && FOES[pickedFoe].tip) || '';
    $('pstat').textContent = statLine(state.p);
    $('estat').textContent = statLine(state.e);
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
      try {
        update(dt);
        render();
      } catch (err) {
        // 某一帧出错不能让整局卡死在原地
        state.errCount = (state.errCount || 0) + 1;
        if (state.errCount < 4 && window.console) console.error('[draw-battle]', err);
      }
      if (state.running) state.raf = requestAnimationFrame(loop);
    };
    state.raf = requestAnimationFrame(loop);
  }

  function statLine(ent) {
    return `${ent.maxHp} hp · ${ent.atk} atk · ${ent.interval.toFixed(2)}s · ${Math.round((ent.armor || 0) * 100)}% ar`;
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

  // 伤害结算：护甲减伤、尖刺破甲、身法闪避
  function armorEff(tgt, att) {
    return clamp((tgt.armor || 0) * (1 - (att.pierce || 0)), 0, 0.35);
  }

  // 对撞伤害：重的推得动轻的
  function clashDamage(att, tgt, mul) {
    const mf = 0.7 + 0.6 * (att.mass / (att.mass + tgt.mass));
    const raw = att.atk * mul * mf * (1 - armorEff(tgt, att)) - (tgt.block || 0) * 0.5;
    return Math.max(1, Math.round(raw));
  }

  function dodgeChance(tgt, att) {
    const evade = (tgt.evade || 0) * clamp(1.35 - (att.mass || 1), 0, 1);
    return clamp((tgt.dodge || 0) + evade, 0, 0.65);
  }

  function rollDamage(att, tgt, mul = 1) {
    if (Math.random() < dodgeChance(tgt, att)) return { dmg: 0, crit: false, dodged: true };
    const crit = Math.random() < 0.15;
    let d = att.atk * mul * (0.92 + Math.random() * 0.16) * (crit ? 1.9 : 1);
    d = d * (1 - armorEff(tgt, att)) - (tgt.block || 0) * (1 - (att.pierce || 0));
    return { dmg: Math.max(1, Math.round(d)), crit, dodged: false };
  }

  // 开场对冲：两头撞在一起，双方都吃一下
  function clash() {
    const p = state.p, e = state.e;
    const pOut = clashDamage(p, e, 0.85);
    const eOut = clashDamage(e, p, 0.85);
    p.hp -= eOut;
    e.hp -= pOut;
    state.taken += eOut;
    state.dealt += pOut;
    state.rage = Math.min(100, state.rage + 10);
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
    updateRage();
    updateHud();
    beep(85, 0.24, 'sawtooth', 0.09);
    checkDead();
  }

  function hit(att, tgt) {
    const roll = rollDamage(att, tgt, 1);
    att.lunge = 24 * att.dir;

    if (roll.dodged) {
      att.mode = 'recover';
      att.modeT = 0.07;
      float(tgt.x, GROUND - tgt.h - 24, 'MISS', '#9c8f80', 24);
      beep(280, 0.03, 'sine', 0.03);
      return;
    }

    const crit = roll.crit;
    const dmg = roll.dmg;

    tgt.hp -= dmg;
    tgt.squash = 1;
    tgt.flash = 0.16;
    tgt.kick = att.dir * (130 + 260 * (1 - tgt.mass));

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

    state.rage = Math.min(100, state.rage + (att === state.p ? 11 + dmg * 0.35 : 6));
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
    const dmg = Math.max(1, Math.round(p.atk * 1.9 * (1 - armorEff(e, p)) - (e.block || 0)));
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
      state.openingT += dt;
      if (state.openingT > 1.2) { clash(); return; }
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
    const build = state.pBox ? `${state.pBox.grade} (${state.pBox.quality})` : '?';
    const tip = (state.e && state.e.tip) || '';
    $('result-title').textContent = playerWon ? `You win — ${grade} rank` : 'You lose';
    $('result-sub').textContent = playerWon
      ? `${foeName} flattened in ${Math.round(state.endT || state.t)}s · you dealt ${state.dealt}, took ${state.taken} · ${left}% hp left · your build ${build}`
      : `${foeName} out-hit you by ${state.taken - state.dealt} hp. ${tip} Your build was ${build}.`;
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
    const st = box.stats;
    holder.innerHTML = `
      <span class="chip grade g${box.grade}">${box.grade} build · ${box.quality}</span>
      <span class="chip hp">${st.maxHp} hp</span>
      <span class="chip atk">${st.atk} atk</span>
      <span class="chip spd">${st.interval.toFixed(2)}s swing</span>
      <span class="chip arm">${Math.round(st.armor * 100)}% armor</span>
      <span class="chip word">${box.words.map((w) => `<em>${w}</em>`).join('')}</span>
      <span class="coach">${box.coach}</span>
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

      const fs = document.createElement('i');
      fs.className = 'fs';
      const fst = foe.box.stats;
      fs.textContent = fst.block ? `${fst.maxHp} hp · blocks ${fst.block}` : fst.evade ? `${fst.maxHp} hp · evasive` : `${fst.maxHp} hp · ${fst.atk} atk`;
      card.appendChild(fs);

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
  window.__dbStart = (box, idx = 0) => startBattle(box, FOES[idx].box, FOES[idx].name);
  window.__dbStep = (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) update(dt); render(); };
  window.__dbSim = (mine, foeIdx, n = 300) => {
    const foe = FOES[foeIdx];
    const mk = (st) => ({
      hp: st.maxHp, atk: st.atk, interval: st.interval,
      armor: st.armor || 0, dodge: st.dodge || 0, pierce: st.pierce || 0,
      block: st.block || 0, evade: st.evade || 0,
      mass: clamp(st.maxHp / 300 + (st.armor || 0) * 0.9, 0.18, 1.3),
    });
    let wins = 0, tSum = 0;
    for (let k = 0; k < n; k++) {
      const A = mk(mine.stats), B = mk(foe.box.stats);
      A.hp -= clashDamage(B, A, 0.85);
      B.hp -= clashDamage(A, B, 0.85);
      let ta = 0.5, tb = 0.6, t = 0, rage = 12;
      while (A.hp > 0 && B.hp > 0 && t < 120) {
        const dt = 0.02;
        t += dt; ta -= dt; tb -= dt;
        if (ta <= 0) {
          ta = A.interval;
          const r = rollDamage(A, B, 1);
          if (!r.dodged) { B.hp -= r.dmg; rage = Math.min(100, rage + 11 + r.dmg * 0.35); }
          if (rage >= 100 && B.hp > 0) { rage = 0; B.hp -= Math.max(1, Math.round(A.atk * 1.9 * (1 - armorEff(B, A)) - (B.block || 0))); }
        }
        if (tb <= 0) {
          tb = B.interval;
          const r = rollDamage(B, A, 1);
          if (!r.dodged) A.hp -= r.dmg;
        }
      }
      if (B.hp <= 0 && A.hp > 0) { wins++; tSum += t; }
    }
    return { win: wins / n, ttk: wins ? tSum / wins : 0 };
  };

  toggleTip();
  renderFoes();
  renderGallery();
  updateMyCard();
})();
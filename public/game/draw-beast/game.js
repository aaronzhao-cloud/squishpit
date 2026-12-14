/* Draw Beast — draw one creature, the drawing becomes the fighter, then climb a ladder of five. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const PAD = 340;
  const pad = $('pad');
  const pctx = pad.getContext('2d');
  const arena = $('arena');
  const actx = arena.getContext('2d');

  const INK = '#33302c';
  const COLORS = ['#3f7bd6', '#e5533d', '#4aa06a', '#8a63c9', '#c98a2e'];
  let color = COLORS[0];

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------- 音效 ----------
  let ac = null, muted = false;
  function beep(freq, dur = 0.05, type = 'sine', vol = 0.02) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq; g.gain.value = vol;
      o.connect(g).connect(ac.destination);
      o.start();
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.stop(ac.currentTime + dur);
    } catch (e) { /* 没声音也要能玩 */ }
  }

  // ---------- 画板 ----------
  let drawing = false, snapshot = null;
  const undoStack = [];

  function clearPad(silent) {
    pctx.clearRect(0, 0, PAD, PAD);
    if (!silent) { undoStack.length = 0; refresh(); }
  }
  clearPad(true);

  function pushUndo() {
    if (undoStack.length > 12) undoStack.shift();
    undoStack.push(pctx.getImageData(0, 0, PAD, PAD));
  }

  function padPos(e) {
    const r = pad.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * PAD, y: ((e.clientY - r.top) / r.height) * PAD };
  }

  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    pushUndo();
    const p = padPos(e);
    drawing = true;
    snapshot = p;
    pctx.lineCap = 'round';
    pctx.lineJoin = 'round';
    pctx.strokeStyle = color;
    pctx.fillStyle = color;
    pctx.lineWidth = 16;
    pctx.beginPath();
    pctx.arc(p.x, p.y, 8, 0, 6.283);
    pctx.fill();
  });
  pad.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = padPos(e);
    pctx.beginPath();
    pctx.moveTo(snapshot.x, snapshot.y);
    pctx.lineTo(p.x, p.y);
    pctx.stroke();
    snapshot = p;
  });
  pad.addEventListener('pointerup', () => {
    if (!drawing) return;
    drawing = false;
    refresh();
  });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  $('undo')?.addEventListener('click', () => {
    const prev = undoStack.pop();
    if (prev) { pctx.putImageData(prev, 0, 0); refresh(); }
  });
  $('wipe')?.addEventListener('click', () => clearPad(false));

  // 颜色
  COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'swatch' + (i === 0 ? ' on' : '');
    b.style.background = c;
    b.setAttribute('aria-label', 'colour ' + (i + 1));
    b.addEventListener('click', () => {
      color = c;
      document.querySelectorAll('.swatch').forEach((o) => o.classList.toggle('on', o === b));
    });
    $('colors')?.appendChild(b);
  });

  // ---------- 分析：把画变成属性 ----------
  function erode(mask, w, h) {
    const out = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (mask[i] && mask[i - 1] && mask[i + 1] && mask[i - w] && mask[i + w]) out[i] = 1;
      }
    }
    return out;
  }

  function analyze(src) {
    const w = src.width, h = src.height;
    const g = src.getContext('2d');
    const data = g.getImageData(0, 0, w, h).data;
    const A = new Uint8Array(w * h);
    let px = 0, minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 40) {
          A[y * w + x] = 1;
          px++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const empty = {
      px: 0, w: 0, h: 0, fill: 0, thick: 0, spiky: 0, pieces: 0, quality: 0,
      stats: { hp: 0, atk: 0, armor: 0, pierce: 0, spd: 0, reach: 0, evade: 0 },
      grade: '—', empty: true,
    };
    if (px < 40) return empty;

    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const fill = px / (bw * bh);

    // 厚度：一直腐蚀到空为止，换算出“大约几像素粗”
    let m = A, k = 0;
    while (k < 14) {
      m = erode(m, w, h);
      let c = 0;
      for (let i = 0; i < m.length; i++) c += m[i];
      if (!c) break;
      k++;
    }
    const widthPx = k * 2;
    const thick = clamp((widthPx - 3) / 18, 0, 1);

    // 连通块：一块还是几块散笔
    const seen = new Uint8Array(w * h);
    let pieces = 0;
    for (let i = 0; i < w * h; i++) {
      if (!A[i] || seen[i]) continue;
      let size = 0;
      const stack = [i];
      seen[i] = 1;
      while (stack.length) {
        const j = stack.pop();
        size++;
        const x = j % w, y = (j / w) | 0;
        const nb = [j - 1, j + 1, j - w, j + w];
        for (let n = 0; n < 4; n++) {
          const q = nb[n];
          if (q < 0 || q >= w * h) continue;
          if (n < 2 && Math.abs(((q % w) | 0) - x) > 1) continue;
          if (!A[q] || seen[q]) continue;
          seen[q] = 1;
          stack.push(q);
        }
      }
      if (size > 40) pieces++;
    }

    // 尖刺：从重心打 72 条射线，量边缘起伏
    let cx = 0, cy = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (A[y * w + x]) { cx += x; cy += y; }
    cx /= px; cy /= px;
    const radii = [];
    for (let a = 0; a < 72; a++) {
      const ang = (a / 72) * Math.PI * 2;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let far = 0;
      for (let r = 2; r < w; r += 2) {
        const x = Math.round(cx + dx * r), y = Math.round(cy + dy * r);
        if (x < 0 || y < 0 || x >= w || y >= h) break;
        if (A[y * w + x]) far = r;
      }
      radii.push(far);
    }
    // 先把每条射线按“同尺寸椭圆的半径”归一化，椭圆算光滑，锯齿才算尖
    const ea = bw / 2, eb = bh / 2;
    const ratios = radii.map((r, idx) => {
      const ang = (idx / 72) * Math.PI * 2;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const ell = 1 / Math.sqrt((dx / ea) ** 2 + (dy / eb) ** 2);
      return r / (ell || 1);
    });
    const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length || 1;
    const varc = ratios.reduce((a, b) => a + (b - mean) ** 2, 0) / ratios.length;
    const spiky = clamp((Math.sqrt(varc) / mean) * 3.2, 0, 1);

    // 散成几块就只算一部分战力：乱涂不能靠“毛刺”蒙高分
    const cohesion = pieces === 1 ? 1 : clamp(1 - 0.4 * (pieces - 1), 0.2, 1);
    const quality = clamp((0.42 * thick + 0.33 * fill + 0.25 * (1 / pieces)) * (0.6 + 0.4 * cohesion), 0, 1);
    const sizeK = clamp(Math.sqrt(px / (w * h)) / 0.5, 0, 1);
    const small = px < w * h * 0.02 ? 0.55 : 1;

    const stats = {
      hp: Math.round((80 + 230 * sizeK + 50 * quality) * small * (0.55 + 0.45 * cohesion)),
      atk: Math.round((5 + 30 * spiky * cohesion + 4 * quality) * (0.6 + 0.4 * clamp(fill * 2.2, 0, 1)) * 10) / 10,
      armor: Math.round(clamp(0.04 + 0.32 * thick, 0, 0.4) * 100) / 100,
      pierce: Math.round(spiky * cohesion * 62) / 100,
      spd: Math.round(102 - 40 * sizeK - 16 * thick),
      reach: Math.round(24 + 32 * spiky * cohesion),
      evade: Math.round(22 * (1 - sizeK) * quality) / 100,
    };

    const grade = quality >= 0.78 ? 'S' : quality >= 0.63 ? 'A' : quality >= 0.47 ? 'B' : quality >= 0.3 ? 'C' : 'D';
    return { px, w: bw, h: bh, fill, thick, spiky, pieces, quality, stats, grade, empty: false, sizeK };
  }

  // ---------- 把自己的画裁成一个立绘 ----------
  function beastSprite(src, info) {
    const c = document.createElement('canvas');
    const H = 200, W = 240;
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (info.empty) return c;
    // 找 bbox
    const d = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
    let minX = src.width, minY = src.height, maxX = -1, maxY = -1;
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        if (d[(y * src.width + x) * 4 + 3] > 40) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const scale = Math.min((W - 24) / bw, (H - 16) / bh);
    const dw = bw * scale, dh = bh * scale;
    g.drawImage(src, minX, minY, bw, bh, (W - dw) / 2, H - 8 - dh, dw, dh);
    return c;
  }

  // ---------- 对手 ----------
  const FOES = [
    {
      id: 'pip', name: 'Pip', stars: 1, color: '#6fae7c', size: 0.55,
      hp: 78, atk: 7, armor: 0, pierce: 0, spd: 46, reach: 26, evade: 0, block: 0,
      blurb: 'Small, soft, slow. The tutorial.',
    },
    {
      id: 'thistle', name: 'Thistle', stars: 2, color: '#d98a2b', size: 0.7, spikes: true,
      hp: 128, atk: 11, armor: 0.04, pierce: 0.3, spd: 62, reach: 40, evade: 0.05, block: 0,
      blurb: 'Spiked. Your armour barely works on it.',
    },
    {
      id: 'chonk', name: 'Chonk', stars: 3, color: '#8a63c9', size: 0.95,
      hp: 330, atk: 13, armor: 0.18, pierce: 0, spd: 34, reach: 30, evade: 0, block: 7,
      blurb: 'Blocks 7 damage off every hit. Small taps do nothing.',
    },
    {
      id: 'vex', name: 'Vex', stars: 4, color: '#3f7bd6', size: 0.5, thin: true,
      hp: 155, atk: 15, armor: 0.05, pierce: 0.15, spd: 88, reach: 28, evade: 0.35, block: 0,
      blurb: 'Fast and dodgy. Slower beasts get shredded.',
    },
    {
      id: 'warden', name: 'Warden', stars: 5, color: '#8b7d6b', size: 0.8, healer: true,
      hp: 265, atk: 11, armor: 0.22, pierce: 0.1, spd: 40, reach: 34, evade: 0.08, block: 3,
      blurb: 'Heals while it is under half health. You need real damage.',
    },
  ];
  const foeById = Object.fromEntries(FOES.map((f) => [f.id, f]));

  function beaten() {
    try { return JSON.parse(localStorage.getItem('beast.beaten') || '[]'); } catch (e) { return []; }
  }
  function markBeaten(id) {
    const b = beaten();
    if (!b.includes(id)) b.push(id);
    try { localStorage.setItem('beast.beaten', JSON.stringify(b)); } catch (e) { /* 隐私模式就算了 */ }
  }

  // ---------- 对手立绘（程序化画，不依赖素材） ----------
  function foeSprite(foe) {
    const S = 200;
    const c = document.createElement('canvas');
    c.width = 240; c.height = S;
    const g = c.getContext('2d');
    const cx = 120, foot = S - 10;
    const r = 34 + foe.size * 40;
    const bodyY = foot - r * 1.02;

    g.fillStyle = 'rgba(60,52,44,0.14)';
    g.beginPath();
    g.ellipse(cx, foot - 2, r * 0.95, r * 0.26, 0, 0, 6.283);
    g.fill();

    // 身体
    g.fillStyle = foe.color;
    g.strokeStyle = '#3a332c';
    g.lineWidth = 4;
    g.beginPath();
    const spikes = foe.spikes ? 12 : 0;
    if (spikes) {
      for (let i = 0; i <= spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? r : r * 1.42;
        const x = cx + Math.cos(a) * rr, y = bodyY + Math.sin(a) * rr;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath();
    } else if (foe.thin) {
      g.ellipse(cx, bodyY, r * 0.62, r * 1.18, 0, 0, 6.283);
    } else {
      g.ellipse(cx, bodyY, r, r * 0.94, 0, 0, 6.283);
    }
    g.fill();
    g.stroke();

    // 高光
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.beginPath();
    g.ellipse(cx - r * 0.3, bodyY - r * 0.34, r * 0.28, r * 0.2, -0.5, 0, 6.283);
    g.fill();

    // 眼睛（朝左，因为它在右边看着你）
    const eyeY = bodyY - r * 0.12;
    [[-0.42, 1], [-0.05, 1]].forEach(([dx]) => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(cx + r * dx * 0.8, eyeY, r * 0.2, 0, 6.283);
      g.fill();
      g.fillStyle = '#2f2a26';
      g.beginPath();
      g.arc(cx + r * dx * 0.8 - r * 0.04, eyeY + r * 0.02, r * 0.09, 0, 6.283);
      g.fill();
    });

    // 短手
    if (!foe.thin) {
      g.fillStyle = foe.color;
      g.strokeStyle = '#3a332c';
      g.lineWidth = 4;
      [-1, 1].forEach((dir) => {
        g.beginPath();
        g.ellipse(cx + dir * r * 1.02, bodyY + r * 0.28, r * 0.2, r * 0.14, dir * 0.5, 0, 6.283);
        g.fill();
        g.stroke();
      });
    }

    // 眉毛（凶一点）
    g.strokeStyle = '#2f2a26';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - r * 0.56, eyeY - r * 0.3);
    g.lineTo(cx - r * 0.24, eyeY - r * 0.18);
    g.moveTo(cx - r * 0.02, eyeY - r * 0.2);
    g.lineTo(cx + r * 0.18, eyeY - r * 0.32);
    g.stroke();

    // 嘴
    g.strokeStyle = '#2f2a26';
    g.lineWidth = 3;
    g.beginPath();
    if (foe.healer) {
      g.arc(cx - r * 0.22, bodyY + r * 0.34, r * 0.18, 0, Math.PI);
    } else if (foe.block) {
      g.moveTo(cx - r * 0.34, bodyY + r * 0.36);
      g.lineTo(cx - r * 0.02, bodyY + r * 0.36);
    } else {
      g.arc(cx - r * 0.2, bodyY + r * 0.24, r * 0.2, 0.2, Math.PI - 0.2);
    }
    g.stroke();

    // 特征
    if (foe.healer) {
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, bodyY, r * 1.2, 0, 6.283);
      g.stroke();
    }
    return c;
  }

  // ---------- 界面刷新 ----------
  let info = { empty: true };
  let sprite = null;

  function refresh() {
    info = analyze(pad);
    sprite = info.empty ? null : beastSprite(pad, info);
    const box = $('stats');
    const grade = $('grade');
    const hint = $('hint');
    const next = $('next');
    if (!box) return;

    $('pad-hint')?.classList.toggle('gone', !info.empty);
    if (info.empty) {
      box.innerHTML = '<div class="stat empty">nothing drawn yet</div>';
      if (grade) grade.textContent = '—';
      if (hint) hint.textContent = 'One connected shape. A fat body gives armour and health, spiky edges give damage, thin lines are fast but fragile.';
      if (next) next.disabled = true;
      return;
    }

    const s = info.stats;
    box.innerHTML = [
      ['HP', Math.round(s.hp)],
      ['Damage', s.atk.toFixed(1)],
      ['Armour', Math.round(s.armor * 100) + '%'],
      ['Pierce', Math.round(s.pierce * 100) + '%'],
      ['Speed', s.spd],
      ['Dodge', Math.round(s.evade * 100) + '%'],
    ].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');

    if (grade) {
      grade.innerHTML = `<b>${info.grade}</b><span>build</span>`;
      grade.className = 'grade g-' + info.grade;
    }
    if (hint) hint.textContent = gradeHint(info);
    if (next) next.disabled = false;
  }

  function gradeHint(i) {
    const bits = [];
    if (i.pieces > 1) bits.push(`it is ${i.pieces} separate pieces — connect them, disconnected parts count as nothing`);
    if (i.thick < 0.25) bits.push('the body is hollow or thin — thicken your lines or colour inside the outline for armour');
    if (i.fill < 0.3) bits.push('most of the space inside your shape is empty — colour it in for health');
    if (i.spiky < 0.15) bits.push('edges are smooth — zig-zag them if you want more damage');
    if (!bits.length) bits.push('solid, connected, well filled. Nothing to fix.');
    return bits.join(' · ');
  }

  // ---------- 战斗 ----------
  const fight = {
    on: false, over: false, t: 0, hitStop: 0, shake: 0,
    a: null, b: null, foe: null, sparks: [], numbers: [],
    dealt: 0, hits: 0, taken: 0,
  };

  function makeFighter(stats, isFoe, foe, img, faceRight) {
    return {
      hp: stats.hp, maxHp: stats.hp, atk: stats.atk, armor: stats.armor || 0,
      pierce: stats.pierce || 0, spd: stats.spd, reach: stats.reach,
      evade: stats.evade || 0, block: stats.block || 0,
      heal: stats.heal || 0, x: 0, y: 0, cd: 0.35, faceRight,
      img, hurt: 0, lunge: 0, squash: 0, isFoe, foe, healPulse: 0,
    };
  }

  function startFight(foe) {
    fight.foe = foe;
    const W = arena.width, H = arena.height;
    fight.a = makeFighter(
      { ...info.stats, hp: info.stats.hp },
      false, null, sprite, true
    );
    fight.a.x = W * 0.26;
    fight.a.y = H * 0.74;

    const foeImg = foeSprite(foe);
    fight.b = makeFighter(foe, true, foe, foeImg, false);
    fight.b.x = W * 0.74;
    fight.b.y = H * 0.74;

    fight.on = true; fight.over = false; fight.t = 0;
    fight.dealt = 0; fight.hits = 0; fight.taken = 0;
    fight.sparks = []; fight.numbers = []; fight.shake = 0; fight.hitStop = 0;
    $('result')?.classList.add('hidden');
    const vs = $('vs');
    if (vs) vs.textContent = 'you vs ' + foe.name;
    beep(520, 0.06, 'triangle', 0.02);
  }

  function hurtFx(x, y, color, big) {
    fight.sparks.push({ x, y, t: 0, life: 0.3, color, big: !!big });
  }

  function strike(att, def) {
    if (Math.random() < def.evade) {
      fight.numbers.push({ x: def.x, y: def.y - 180, t: 0, life: 0.75, text: 'miss', color: '#8b8378' });
      beep(300, 0.04, 'sine', 0.008);
      return;
    }
    let dmg = att.atk * rnd(0.9, 1.12);
    if (def.block) dmg = Math.max(dmg * 0.2, dmg - Math.max(0, def.block - att.pierce * att.atk));
    dmg *= 1 - def.armor * (1 - att.pierce);
    dmg = Math.max(0.6, dmg);

    def.hp -= dmg;
    def.hurt = 0.2;
    def.squash = 0.35;
    att.lunge = 0.16;

    if (att === fight.a) { fight.dealt += dmg; fight.hits++; } else { fight.taken += dmg; }

    fight.numbers.push({
      x: def.x + rnd(-34, 34), y: def.y - 180 + rnd(-18, 18), t: 0, life: 0.62,
      text: Math.round(dmg), color: att === fight.a ? '#2f6fe0' : '#e5382f',
    });
    hurtFx(def.x, def.y - 60, att === fight.a ? '#2f6fe0' : '#e5382f', dmg > 15);
    fight.hitStop = 0.045;
    fight.shake = Math.min(9, fight.shake + (dmg > 15 ? 5 : 2.5));
    beep(dmg > 15 ? 180 : 300, 0.05, 'square', 0.012);

    if (fight.numbers.length > 14) fight.numbers.shift();

    if (def.hp <= 0) {
      def.hp = 0;
      endFight(att === fight.a);
    }
  }

  function updateFight(dt) {
    if (!fight.on) return;
    if (fight.hitStop > 0) { fight.hitStop -= dt; return; }
    fight.t += dt;
    fight.shake *= 0.86;

    const a = fight.a, b = fight.b;
    if (!a || !b) return;

    for (const f of [a, b]) {
      f.hurt = Math.max(0, f.hurt - dt);
      f.lunge = Math.max(0, f.lunge - dt * 2);
      f.squash = Math.max(0, f.squash - dt * 2);
      f.cd -= dt;
      f.healPulse = Math.max(0, f.healPulse - dt);
    }

    // Warden：血少了自己回
    if (b.heal && b.hp < b.maxHp * 0.5 && b.hp > 0) {
      b.hp = Math.min(b.maxHp, b.hp + b.heal * dt);
      b.healPulse = 0.5;
    }

    const dx = b.x - a.x;
    const dist = Math.abs(dx);
    const gap = 128 + Math.max(a.reach, b.reach);

    if (dist > gap) {
      a.x += Math.sign(dx) * a.spd * dt;
      b.x -= Math.sign(dx) * b.spd * dt;
      // 别穿过去
      if (Math.abs(b.x - a.x) < gap) {
        const mid = (a.x + b.x) / 2;
        a.x = mid - gap / 2;
        b.x = mid + gap / 2;
      }
    } else {
      if (a.cd <= 0) { a.cd = clamp(0.85 - a.spd / 260, 0.28, 0.9); strike(a, b); }
      if (!fight.over && b.cd <= 0) { b.cd = clamp(0.9 - b.spd / 300, 0.24, 0.95); strike(b, a); }
    }

    a.x = clamp(a.x, 40, arena.width - 180);
    b.x = clamp(b.x, 180, arena.width - 40);
  }

  function endFight(win) {
    fight.over = true;
    fight.on = false;
    if (win) markBeaten(fight.foe.id);
    beep(win ? 660 : 180, 0.16, win ? 'triangle' : 'sawtooth', 0.02);
    setTimeout(() => showResult(win), 520);
  }

  // ---------- 战场绘制 ----------
  function renderFight() {
    const W = arena.width, H = arena.height;
    actx.setTransform(1, 0, 0, 1, 0, 0);
    actx.clearRect(0, 0, W, H);

    actx.fillStyle = '#fdfbf6';
    actx.fillRect(0, 0, W, H);
    const sx = (Math.random() - 0.5) * fight.shake;
    const sy = (Math.random() - 0.5) * fight.shake;
    actx.save();
    actx.translate(sx, sy);

    // 地面
    const groundY = H * 0.75;
    actx.strokeStyle = '#e6e0d4';
    actx.lineWidth = 2;
    actx.beginPath();
    actx.moveTo(20, groundY);
    actx.lineTo(W - 20, groundY);
    actx.stroke();

    const a = fight.a, b = fight.b;

    function drawFighter(f, flip) {
      if (!f) return;
      const img = f.img;
      const base = f.isFoe ? 1 : 0.72 + 0.4 * (info.stats.hp / 320);
      const h = clamp(188 * base, 132, 244);
      f._h = h;
      const w = (img.width / img.height) * h;
      const bob = Math.sin(fight.t * 6 + (flip ? 1.4 : 0)) * 2.5;
      const lunge = f.lunge * 14;
      const sq = 1 - f.squash * 0.35;

      // 影子
      actx.save();
      actx.globalAlpha = 0.14;
      actx.fillStyle = '#3b342c';
      actx.beginPath();
      actx.ellipse(f.x, groundY + 2, w * 0.34, 8, 0, 0, 6.283);
      actx.fill();
      actx.restore();

      actx.save();
      actx.translate(f.x + (flip ? lunge : -lunge), groundY + bob);
      actx.scale(flip ? -1 : 1, 1);
      actx.scale(1 + f.squash * 0.18, sq);
      if (f.hurt > 0) actx.filter = 'brightness(' + (1 + f.hurt * 2.6).toFixed(2) + ')';
      actx.drawImage(img, -w / 2, -h, w, h);
      actx.filter = 'none';
      actx.restore();

      if (f.healPulse > 0) {
        actx.save();
        actx.globalAlpha = f.healPulse;
        actx.strokeStyle = '#4aa06a';
        actx.lineWidth = 2;
        actx.beginPath();
        actx.arc(f.x, groundY - h * 0.45, h * 0.42, 0, 6.283);
        actx.stroke();
        actx.restore();
      }
    }

    drawFighter(a, false);
    drawFighter(b, true);

    function topBar(f, label, color, side) {
      if (!f) return;
      const pad = 22;
      const w = Math.min(300, W * 0.36);
      const x = side === 'left' ? pad : W - pad - w;
      const y = 26;
      actx.save();
      actx.fillStyle = 'rgba(51,48,44,0.09)';
      actx.beginPath();
      actx.roundRect(x, y, w, 12, 6);
      actx.fill();
      const p = clamp(f.hp / f.maxHp, 0, 1);
      actx.fillStyle = color;
      actx.beginPath();
      actx.roundRect(x, y, Math.max(4, w * p), 12, 6);
      actx.fill();
      actx.fillStyle = '#6f685e';
      actx.font = '600 12px -apple-system, system-ui, sans-serif';
      actx.textAlign = side === 'left' ? 'left' : 'right';
      actx.fillText(label + '  ' + Math.max(0, Math.ceil(f.hp)), side === 'left' ? x : x + w, y - 8);
      actx.restore();
    }
    topBar(a, 'You', '#3f7bd6', 'left');
    topBar(b, fight.foe ? fight.foe.name : 'Foe', '#e5533d', 'right');

    // 火花
    for (const s of fight.sparks) {
      const p = s.t / s.life;
      actx.save();
      actx.globalAlpha = 1 - p;
      actx.strokeStyle = s.color;
      actx.lineWidth = s.big ? 3 : 2;
      actx.beginPath();
      actx.arc(s.x, s.y, 6 + p * (s.big ? 34 : 18), 0, 6.283);
      actx.stroke();
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * 6.283 + p * 1.5;
        actx.beginPath();
        actx.moveTo(s.x + Math.cos(ang) * 6, s.y + Math.sin(ang) * 6);
        actx.lineTo(s.x + Math.cos(ang) * (14 + p * 22), s.y + Math.sin(ang) * (14 + p * 22));
        actx.stroke();
      }
      actx.restore();
    }

    // 伤害数字
    actx.textAlign = 'center';
    for (const n of fight.numbers) {
      const p = n.t / n.life;
      actx.save();
      actx.globalAlpha = 1 - p;
      actx.fillStyle = n.color;
      actx.font = '700 ' + (n.text === 'miss' ? 20 : 26) + 'px -apple-system, system-ui, sans-serif';
      actx.fillText(n.text, n.x, n.y - p * 42);
      actx.restore();
    }

    actx.restore();
  }

  // ---------- 主循环 ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try {
      if (!state.paused) updateFight(dt);
      for (const s of fight.sparks) s.t += dt;
      for (const n of fight.numbers) n.t += dt;
      fight.sparks = fight.sparks.filter((s) => s.t < s.life);
      fight.numbers = fight.numbers.filter((n) => n.t < n.life);
      if (current === 'battle') renderFight();
    } catch (e) {
      state.err = (state.err || 0) + 1;
    }
    requestAnimationFrame(loop);
  }

  const state = { err: 0, paused: false };

  // ---------- 面板切换 ----------
  let current = 'draw';
  function show(name) {
    current = name;
    $('panel-draw').classList.toggle('hidden', name !== 'draw');
    $('panel-foes').classList.toggle('hidden', name !== 'foes');
    $('panel-battle').classList.toggle('hidden', name !== 'battle');
  }

  $('next')?.addEventListener('click', () => {
    if (info.empty) return;
    buildLadder();
    show('foes');
  });

  function buildLadder() {
    const box = $('ladder');
    if (!box) return;
    const won = beaten();
    box.innerHTML = FOES.map((f, i) => {
      const locked = i > 0 && !won.includes(FOES[i - 1].id);
      const isWon = won.includes(f.id);
      const stats = `${f.hp} hp · ${f.atk} dmg · ${Math.round(f.armor * 100)}% armour`;
      return `<button class="foe${locked ? ' locked' : ''}${isWon ? ' won' : ''}" data-foe="${f.id}" ${locked ? 'disabled' : ''}>
        <span class="foe-name">${f.name}<em>${'★'.repeat(f.stars)}</em></span>
        <span class="foe-blurb">${locked ? 'beat ' + FOES[i - 1].name + ' first' : f.blurb}</span>
        <span class="foe-stats">${locked ? '' : stats}</span>
        ${isWon ? '<span class="tick">beaten</span>' : ''}
      </button>`;
    }).join('');
    box.querySelectorAll('[data-foe]').forEach((el) => {
      el.addEventListener('click', () => {
        const foe = foeById[el.dataset.foe];
        if (!foe) return;
        show('battle');
        fitArena();
        startFight(foe);
      });
    });
  }

  function fitArena() {
    const r = arena.getBoundingClientRect();
    arena.width = Math.max(420, Math.round(r.width));
    arena.height = Math.max(260, Math.round(r.height));
  }

  function showResult(win) {
    const box = $('result');
    if (!box) return;
    const foe = fight.foe;
    const avg = fight.hits ? fight.dealt / fight.hits : 0;
    let why = '';
    if (win) {
      why = `You landed ${fight.hits} hits, averaging ${avg.toFixed(1)} each.`;
      if (foe.id === 'chonk') why += ' You pushed damage past its 7-point block — that is the only way through a wall like that.';
      if (foe.id === 'vex') why += ' Either you were fast enough to touch it, or tough enough to survive the misses.';
      if (foe.id === 'warden') why += ' Your damage per second beat its healing — barely, probably.';
    } else {
      if (foe.id === 'chonk' && avg < 10) {
        why = `Chonk blocks 7 off every hit and you averaged ${avg.toFixed(1)}. Draw spikes (zig-zag edges) — pierce is the only thing that cuts through a block.`;
      } else if (foe.id === 'vex' && (info.stats.spd < 70 || info.stats.evade < 0.05)) {
        why = `Vex attacks every 0.3s and you swing slower. Draw smaller and thinner to gain speed, or thicker for armour — a fat slow body loses this one.`;
      } else if (foe.id === 'warden' && avg < 16) {
        why = `Warden heals faster than you hit for. You need spikier edges or a fuller body for raw damage.`;
      } else if (foe.id === 'thistle' && info.stats.armor < 0.14) {
        why = `Thistle's pierce eats armour, and you had ${Math.round(info.stats.armor * 100)}%. Colour in a fatter body for more health instead of relying on armour.`;
      } else {
        why = `You averaged ${avg.toFixed(1)} damage per hit and it had ${foe.hp} health — you needed about ${Math.ceil(foe.hp / Math.max(1, avg))} clean hits. More spikes, or a fuller body.`;
      }
    }
    const nextFoe = FOES[FOES.findIndex((f) => f.id === foe.id) + 1];
    box.innerHTML = `
      <div class="result-card">
        <h2>${win ? 'You win' : foe.name + ' wins'}</h2>
        <p class="result-why">${why}</p>
        <p class="result-grade">Build grade <b>${info.grade}</b> · ${Math.round(info.stats.hp)} hp · ${info.stats.atk.toFixed(1)} dmg</p>
        <div class="result-actions">
          <button id="rematch" class="primary">Fight again</button>
          <button id="redraw" class="ghost">Change beast</button>
          ${win && nextFoe ? `<button id="nextfoe" class="ghost">Next: ${nextFoe.name}</button>` : ''}
        </div>
      </div>`;
    box.classList.remove('hidden');
    $('rematch')?.addEventListener('click', () => {
      box.classList.add('hidden');
      startFight(foe);
    });
    $('redraw')?.addEventListener('click', () => {
      box.classList.add('hidden');
      show('draw');
    });
    $('nextfoe')?.addEventListener('click', () => {
      box.classList.add('hidden');
      buildLadder();
      show('foes');
    });
  }

  document.querySelectorAll('[data-back="draw"]').forEach((el) => el.addEventListener('click', () => show('draw')));
  document.querySelectorAll('[data-back="foes"]').forEach((el) => el.addEventListener('click', () => { buildLadder(); show('foes'); }));

  $('mute')?.addEventListener('click', () => {
    muted = !muted;
    $('mute').textContent = muted ? 'Sound off' : 'Sound on';
  });

  window.addEventListener('resize', () => { if (current === 'battle') fitArena(); });

  // ---------- 测试钩子 ----------
  window.__beast = {
    analyze,
    beastSprite,
    foeSprite,
    state,
    info: () => info,
    fight: () => fight,
    start: (foeId) => { show('battle'); fitArena(); startFight(foeById[foeId] || FOES[0]); },
    step: (dt, n) => { for (let i = 0; i < (n || 1); i++) { fight.hitStop = 0; updateFight(dt || 1 / 60); } },
    render: () => renderFight(),
    FOES,
    drawDemo,
    refresh,
    beaten,
    win: () => fight.over && fight.a.hp > 0,
  };

  // 演示/截图用：?demo=blob|spiky|thin|scribble&foe=pip
  function drawDemo(kind) {
    clearPad(true);
    const c = PAD / 2;
    pctx.strokeStyle = color;
    pctx.fillStyle = color;
    pctx.lineJoin = 'round';
    pctx.lineCap = 'round';
    pctx.lineWidth = 14;
    if (kind === 'blob') {
      pctx.beginPath();
      pctx.ellipse(c, c + 6, 104, 88, 0, 0, 6.283);
      pctx.fill();
    } else if (kind === 'spiky') {
      pctx.beginPath();
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? 62 : 112;
        const x = c + Math.cos(a) * r, y = c + 6 + Math.sin(a) * r;
        i ? pctx.lineTo(x, y) : pctx.moveTo(x, y);
      }
      pctx.closePath();
      pctx.fill();
    } else if (kind === 'thin') {
      pctx.beginPath();
      pctx.arc(c, c + 6, 96, 0, 6.283);
      pctx.lineWidth = 8;
      pctx.stroke();
    } else if (kind === 'scribble') {
      for (let i = 0; i < 14; i++) {
        pctx.beginPath();
        pctx.moveTo(rnd(60, 280), rnd(60, 280));
        pctx.lineTo(rnd(60, 280), rnd(60, 280));
        pctx.lineWidth = 6;
        pctx.stroke();
      }
    }
  }
  const q = new URLSearchParams(location.search);
  if (q.get('demo')) {
    color = COLORS[0];
    drawDemo(q.get('demo'));
    refresh();
    if (q.get('panel') === 'foes') { buildLadder(); show('foes'); }
    if (q.get('foe')) {
      show('battle');
      fitArena();
      startFight(foeById[q.get('foe')] || FOES[0]);
      const sn = Number(q.get('steps') || 0);
      for (let i = 0; i < sn; i++) {
        fight.hitStop = 0;
        updateFight(1 / 60);
        for (const n of fight.numbers) n.t += 1 / 60;
        for (const sp of fight.sparks) sp.t += 1 / 60;
        fight.numbers = fight.numbers.filter((n) => n.t < n.life);
        fight.sparks = fight.sparks.filter((sp) => sp.t < sp.life);
        if (fight.over) break;
      }
      renderFight();
    }
  }

  refresh();
  requestAnimationFrame(loop);
})();
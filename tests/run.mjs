// SquishPit 游戏逻辑测试：起静态服务 + 无头 Chrome 跑真实页面，断言核心规则。
// 用法：pnpm build && node tests/run.mjs   （或 pnpm test）
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileP = promisify(execFile);
const ROOT = path.resolve('dist');
const CASES = path.resolve('tests/cases');
const PORT = Number(process.env.PORT || 4789);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function decode(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const caseName = url.searchParams.get('case') || '';

  if (url.pathname === '/__case.js') {
    try {
      const js = await fs.readFile(path.join(CASES, url.searchParams.get('name') + '.js'), 'utf8');
      res.writeHead(200, { 'content-type': MIME['.js'] });
      res.end(js);
    } catch {
      res.writeHead(404);
      res.end('no such case');
    }
    return;
  }

  if (url.pathname === '/__harness.js') {
    res.writeHead(200, { 'content-type': MIME['.js'] });
    res.end(`(function () {
  var errs = [];
  window.addEventListener('error', function (e) { errs.push(String(e.message)); });
  var s = document.createElement('script');
  s.src = '/__case.js?name=' + encodeURIComponent(${JSON.stringify(caseName)});
  s.onload = function () {
    setTimeout(function () {
      Promise.resolve(window.__runTest ? window.__runTest() : null)
        .then(function (r) { document.title = 'TESTOUT:' + JSON.stringify({ ok: true, result: r, errors: errs }); })
        .catch(function (e) { document.title = 'TESTOUT:' + JSON.stringify({ ok: false, error: String(e), errors: errs }); });
    }, 800);
  };
  s.onerror = function () { document.title = 'TESTOUT:' + JSON.stringify({ ok: false, error: 'case script failed to load', errors: errs }); };
  document.head.appendChild(s);
})();`);
    return;
  }

  let file = path.join(ROOT, decodeURIComponent(url.pathname));
  try {
    const st = await fs.stat(file).catch(() => null);
    if (!st || st.isDirectory()) file = path.join(file, 'index.html');
    const buf = await fs.readFile(file);
    const ext = path.extname(file);
    if (ext === '.html') {
      const html = buf
        .toString('utf8')
        .replace('</body>', `<script src="/__harness.js?case=${encodeURIComponent(caseName)}"></script></body>`);
      res.writeHead(200, { 'content-type': MIME['.html'] });
      res.end(html);
    } else {
      res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
      res.end(buf);
    }
  } catch {
    res.writeHead(404);
    res.end('404');
  }
});

async function runCase(page, caseName) {
  const url = `http://127.0.0.1:${PORT}${page}?case=${encodeURIComponent(caseName)}`;
  const { stdout } = await execFileP(
    CHROME,
    ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--virtual-time-budget=25000', '--dump-dom', url],
    { maxBuffer: 64 * 1024 * 1024, timeout: 90000 }
  );
  const m = stdout.match(/<title>([\s\S]*?)<\/title>/);
  if (!m) throw new Error('页面没有输出 title');
  const title = decode(m[1]);
  if (!title.startsWith('TESTOUT:')) throw new Error('页面没跑测试脚本，title=' + title.slice(0, 120));
  return JSON.parse(title.slice('TESTOUT:'.length));
}

// ---------- 断言 ----------
function check(list, cond, msg, extra) {
  if (!cond) list.push(msg + (extra !== undefined ? ` （实际 ${JSON.stringify(extra)}）` : ''));
}

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : NaN);

const SUITE = [
  {
    name: 'draw-battle：两边画兵真的会互相打',
    page: '/game/draw-battle/',
    case: 'draw-sim',
    verify(r) {
      const f = [];
      check(f, r.start.cnt[0] === 10 && r.start.cnt[1] === 10, '两边各 10 个兵都要生成', r.start.cnt);
      check(f, num(r.end.hp[0]) < num(r.start.hp[0]), '蓝队要掉血', [r.start.hp, r.end.hp]);
      check(f, num(r.end.hp[1]) < num(r.start.hp[1]), '红队要掉血', [r.start.hp, r.end.hp]);
      check(f, r.kills[0] + r.kills[1] > 0, '打到 12 秒必须有人死', r.kills);
      check(f, r.shotsSeen > 0, '弓箭手/法师要有弹道', r.shotsSeen);
      check(f, r.nan === 0, '不能出现 NaN 的单位', r.nan);
      check(f, r.err === 0, '主循环不能吞错误', r.err);
      check(f, !r.renderErr, '渲染不能报错', r.renderErr);
      return f;
    },
  },
  {
    name: 'draw-battle：一局能打完 + 墙能挡 + 地雷会炸',
    page: '/game/draw-battle/',
    case: 'draw-fight',
    verify(r) {
      const f = [];
      check(f, r.battle.winner !== 'none', '45 秒内必须有一边被打光', r.battle);
      check(f, r.battle.secs < 45, '分出胜负不能拖太久', r.battle.secs);
      check(f, r.battle.kills[0] + r.battle.kills[1] >= 8, '至少要死掉一整边', r.battle.kills);
      check(f, r.wall.countStart === 5, '5 段墙都要立起来', r.wall);
      check(f, num(r.wall.hpEnd) < num(r.wall.hpStart) - 30, '墙要被啃掉血（不然挡不住人）', r.wall);
      check(f, r.mine.placed === 1, '地雷要能放下', r.mine);
      check(f, num(r.mine.hpAfter) < num(r.mine.hpBefore) - 40, '地雷要炸伤旁边的人', r.mine);
      check(f, r.mine.left === 0, '炸完要消失', r.mine.left);
      check(f, r.nan === 0, '不能出现 NaN 的单位', r.nan);
      return f;
    },
  },
  {
    name: 'draw-battle：红蓝两队一眼分得清',
    page: '/game/draw-battle/',
    case: 'draw-stats',
    verify(r) {
      const f = [];
      ['sword', 'archer', 'mage', 'axe', 'knight'].forEach((k) => {
        const s = r.sprites[k];
        check(f, s && s.w > 40 && s.h > 40, k + ' 立绘要画出来', s && [s.w, s.h]);
        check(f, s && !s.identical, k + ' 红蓝两队不能是同一张图', s && s.identical);
        check(f, s && s.red.r > s.blue.r + 25, k + ' 红队要更红', s && [s.blue, s.red]);
        check(f, s && s.blue.b > s.blue.r + 15, k + ' 蓝队要更蓝', s && s.blue);
      });
      check(f, r.palette === 7, '调色板 7 个工具（5 兵 + 墙 + 雷）', r.palette);
      check(f, r.icons === 5, '5 个兵种图标要注入', r.icons);
      check(f, r.spawned === 5 && r.bad.length === 0, '5 个兵种数值都要有限且为正', r.bad);
      return f;
    },
  },
  {
    name: 'paint-war：合体大块头有攻击力',
    page: '/game/paint-war/',
    case: 'paint-fuse',
    verify(r) {
      const f = [];
      check(f, r.champions >= 1, '8 个弓箭手 8 秒要合体', r.champions);
      check(f, r.champAtk.every((a) => isFinite(a) && a > 0), '合体体必须有攻击力（空值会被算成 NaN 伤害）', r.champAtk);
      check(f, r.champSide.every((s) => s === 0), '合体体要留在自己这边', r.champSide);
      check(f, r.nanUnits === 0, '不能出现血量是 NaN 的单位', r.nanUnits);
      return f;
    },
  },
  {
    name: 'paint-war：渲染不炸 + 敌我配色分得开',
    page: '/game/paint-war/',
    case: 'paint-render',
    verify(r) {
      const f = [];
      check(f, !r.renderError, '有栅栏有地雷时渲染不能报错', r.renderError);
      check(f, r.errCount === 0, '主循环不能吞到错误', r.errCount);
      check(f, r.foeMean.r > r.allyMean.r + 40, '敌方立绘要明显更红', [r.allyMean, r.foeMean]);
      check(f, r.foeMean.r > r.foeMean.g, '敌方的红要压过绿', r.foeMean);
      check(f, r.allyMean.g > r.allyMean.r, '我方还是原来的绿', r.allyMean);
      return f;
    },
  },
  {
    name: 'paint-war：低帧率（20fps）箭也要打中人',
    page: '/game/paint-war/',
    case: 'paint-shot',
    verify(r) {
      const f = [];
      check(f, r.arrowHits > 0, '弓箭手要能命中', r.arrowHits);
      check(f, num(r.enemyHpEnd) < num(r.enemyHpStart) - 20, '20fps 下箭要真的掉血', [r.enemyHpStart, r.enemyHpEnd]);
      check(f, r.nanUnits === 0, '不能出现血量是 NaN 的单位', r.nanUnits);
      return f;
    },
  },
];

async function main() {
  const only = process.argv[2];
  if (only === '--raw') {
    await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
    const out = await runCase(process.argv[3], process.argv[4]);
    console.log(JSON.stringify(out, null, 2));
    server.close();
    return;
  }
  const list = only ? SUITE.filter((s) => s.name.includes(only) || s.case.includes(only)) : SUITE;

  await fs.access(path.join(ROOT, 'game', 'draw-battle', 'index.html'));

  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  let failed = 0;

  for (const t of list) {
    process.stdout.write(`\n▶ ${t.name}\n`);
    let out;
    try {
      out = await runCase(t.page, t.case);
    } catch (e) {
      failed++;
      console.log(`  ✗ 跑不起来：${e.message}`);
      continue;
    }
    if (!out.ok) {
      failed++;
      console.log(`  ✗ 脚本报错：${out.error}`);
      if (out.errors && out.errors.length) console.log(`    page errors: ${out.errors.join(' | ')}`);
      continue;
    }
    const problems = t.verify(out.result);
    if (problems.length) {
      failed++;
      problems.forEach((p) => console.log(`  ✗ ${p}`));
    } else {
      console.log('  ✓ 通过');
    }
    if (process.env.VERBOSE && out.errors && out.errors.length) {
      console.log('  (页面控制台错误: ' + out.errors.join(' | ') + ')');
    }
  }

  server.close();
  console.log(`\n${failed ? '❌ ' + failed + ' 项失败' : '✅ 全部通过'}（共 ${list.length} 组）`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
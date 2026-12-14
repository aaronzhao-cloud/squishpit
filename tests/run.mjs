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
    name: 'draw-battle：形状 → 属性',
    page: '/game/draw-battle/',
    case: 'draw-stats',
    verify(r) {
      const f = [];
      check(f, r.blob && r.blob.hp > 130, '实心大圆要够肉', r.blob && r.blob.hp);
      check(f, r.blob && r.blob.armor >= 0.2, '实心大圆要有护甲', r.blob && r.blob.armor);
      check(f, r.star && r.blob && r.star.atk > r.blob.atk * 1.25, '带刺的伤害要明显高于圆', r.star && [r.star.atk, r.blob.atk]);
      check(f, r.star && r.star.pierce > 0.15, '带刺的要破甲', r.star && r.star.pierce);
      check(f, r.line && r.line.armor < 0.12, '细线不该有护甲', r.line && r.line.armor);
      check(f, r.line && r.line.hp < 90, '细线不该肉', r.line && r.line.hp);
      check(f, r.scribble && r.scribble.quality < 80, '乱涂评分不该高', r.scribble && r.scribble.quality);
      ['blob', 'star', 'line', 'scribble'].forEach((k) => {
        const b = r[k];
        check(f, b && b.sprite && b.w > 0 && b.h > 0, k + ' 必须能生成 sprite', b && [b.w, b.h, b.sprite]);
      });
      return f;
    },
  },
  {
    name: 'draw-battle：真的会开打并打完',
    page: '/game/draw-battle/',
    case: 'draw-fight',
    verify(r) {
      const f = [];
      check(f, r.foes >= 3, '三个对手都要建出来', r.foes);
      check(f, num(r.start.p) < num(r.start.pmax), '开场对冲要掉血', [r.start.p, r.start.pmax]);
      check(f, num(r.start.px) > 0 && num(r.start.px) < 720, '我方要在画布里', r.start.px);
      check(f, num(r.start.ex) > 0 && num(r.start.ex) < 720, '敌方要在画布里（不能跑到画布外）', r.start.ex);
      check(f, num(r.start.ew) > 4, '敌方的宽度要正常', r.start.ew);
      check(f, r.end.finite, '全场血量必须是有限数字（NaN 会导致打不死）', r.end);
      check(f, r.end.over === true, '90 秒内必须分出胜负', r.end);
      check(f, num(r.end.p) <= 0 || num(r.end.e) <= 0, '结束时要有一方血量归零', [r.end.p, r.end.e]);
      check(f, r.rendered === true, '战斗画面渲染不报错', r.rendered);
      return f;
    },
  },
  {
    name: 'draw-battle：乱涂打不过胖对手',
    page: '/game/draw-battle/',
    case: 'draw-sim',
    verify(r) {
      const f = [];
      check(f, num(r.scribbleVsChonk) < 0.12, '乱涂对 Chonk 胜率要很低', r.scribbleVsChonk);
      check(f, num(r.designVs[0]) > 0.6, '认真设计的怪要能赢 Pip', r.designVs[0]);
      check(f, num(r.designVs[1]) > 0.6, '认真设计的怪要能赢 Chonk', r.designVs[1]);
      check(f, num(r.designVs[2]) > 0.6, '认真设计的怪要能赢 Vex', r.designVs[2]);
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
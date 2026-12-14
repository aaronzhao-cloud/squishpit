// 部署后把 sitemap 里的 URL 推给 Bing / Yandex（IndexNow 协议，免费、当天见效）
// 用法：npm run indexnow
// 用 curl 而不是 Node 的 fetch：本机 Node 直连常被拦，curl 走系统代理是通的
import { readdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const SITE = process.env.SITE || new URL('https://squishpit.pages.dev').origin;
const keyFile = (await readdir('public')).find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('public/ 下找不到 IndexNow key 文件');
const key = (await readFile(`public/${keyFile}`, 'utf8')).trim();
const host = new URL(SITE).host;

const sm = execFileSync('curl', ['-sL', `${SITE}/sitemap-0.xml`], { encoding: 'utf8' });
const urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urls.length) throw new Error('线上 sitemap 里没有 URL，先等部署完成');

const body = { host, key, keyLocation: `${SITE}/${keyFile}`, urlList: urls };
await writeFile('/tmp/indexnow.json', JSON.stringify(body));
const out = execFileSync('curl', ['-s', '-o', '/dev/null', '-w', '%{http_code}', '-X', 'POST',
  'https://api.indexnow.org/indexnow', '-H', 'Content-Type: application/json; charset=utf-8',
  '--data-binary', '@/tmp/indexnow.json'], { encoding: 'utf8' });
await unlink('/tmp/indexnow.json').catch(() => {});
console.log(`IndexNow: HTTP ${out} — 提交 ${urls.length} 个 URL（200/202 都算成功）`);

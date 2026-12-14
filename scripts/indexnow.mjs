// 部署后把 sitemap 里的 URL 推给 Bing / Yandex（IndexNow 协议，免费即时）
// 用法：node scripts/indexnow.mjs
import { readFile } from 'node:fs/promises';

const SITE = process.env.SITE || 'https://squishpit.pages.dev';
const keyFile = (await (await import('node:fs/promises')).readdir('public')).find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('public/ 下找不到 IndexNow key 文件');
const key = (await readFile(`public/${keyFile}`, 'utf8')).trim();
const host = new URL(SITE).host;

const sm = await (await fetch(`${SITE}/sitemap-0.xml`)).text();
const urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urls.length) throw new Error('sitemap 里没有 URL');

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation: `${SITE}/${keyFile}`, urlList: urls }),
});
console.log(`IndexNow: ${res.status} ${res.statusText} — 提交 ${urls.length} 个 URL`);

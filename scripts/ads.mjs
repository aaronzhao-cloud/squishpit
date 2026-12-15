// 生成 public/ads.txt —— 唯一数据源是 src/config/site.ts 里的 adsenseClientId
// 为什么要有这个脚本：ads.txt 少写一个字符，AdSense 就会显示"授权失败、所有广告请求被拒"，
// 而且肉眼很难发现。把生成逻辑固定下来，改 ID 只改一个地方。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const siteFile = resolve(root, 'src/config/site.ts');
const src = readFileSync(siteFile, 'utf8');

const m = src.match(/adsenseClientId:\s*'([^']*)'/);
const clientId = m ? m[1].trim() : '';
const pub = clientId.replace(/^ca-/, '');

// 第三方广告平台给的条目原样写在这里（一行一条）。目前没有，保持空数组。
const EXTRA = [];

const lines = ['# 自动生成：scripts/ads.mjs。不要手改这个文件。'];

if (/^pub-\d+$/.test(pub)) {
  lines.push('google.com, ' + pub + ', DIRECT, f08c47fec0942fa0');
} else {
  lines.push('# adsenseClientId 还没填，审核前把 ca-pub-xxxxxxxxxxxxxxxx 写进 src/config/site.ts 再 build');
}

for (const line of EXTRA) lines.push(line);

writeFileSync(resolve(root, 'public/ads.txt'), lines.join('\n') + '\n', 'utf8');
console.log(pub ? `ads.txt: google.com, ${pub}` : 'ads.txt: 没有 publisher ID，只写了注释');
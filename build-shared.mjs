// 把 data/items.json 裡勾了分享（share 為 true）的書，只取公開欄位，寫進 data/shared.json。
// 書窗（書友書單）只讀 shared.json；備註、推薦原因、提起的情境、我的評分和短評都不會帶出去。
// 用法：node tools/build-shared.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const PUBLIC = ['id', 'title', 'creator', 'edition', 'link', 'blurb'];
const root = new URL('../', import.meta.url);
const items = JSON.parse(readFileSync(new URL('data/items.json', root), 'utf8'));
const shared = items.filter(b => b.kind === '書' && b.share === true)
  .map(b => Object.fromEntries(PUBLIC.map(k => [k, b[k] ?? ''])));
writeFileSync(new URL('data/shared.json', root), JSON.stringify(shared, null, 2) + '\n');
console.log(`shared.json：${shared.length} 本`);

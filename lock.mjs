// 把完整資料分成公開和上鎖兩份：
//   data/items.json  公開欄位（任何人都看得到）
//   data/locked.json 上鎖欄位，用你的密碼加密（AES-GCM，金鑰由 PBKDF2-SHA256 從密碼算出）
// 密碼不會寫進任何檔案。用法：
//   node tools/lock.mjs                 會問你密碼（輸入時不顯示）
//   SW_PASSWORD=… node tools/lock.mjs   給 WorkBuddy 之類的工具用環境變數
//   node tools/lock.mjs --no-lock       只產生公開版，不產生 locked.json（網頁就沒有解鎖按鈕）
// 完整資料預設讀 ../stored-wonders-private/items.json，可用 SW_PRIVATE=路徑 改。
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const { fields: LOCKED } = JSON.parse(readFileSync(new URL('tools/lock.json', root), 'utf8'));
const src = process.env.SW_PRIVATE || new URL('../stored-wonders-private/items.json', root).pathname;
const full = JSON.parse(readFileSync(src, 'utf8'));
const noLock = process.argv.includes('--no-lock');

const pub = full.map(b => Object.fromEntries(Object.entries(b).filter(([k]) => !LOCKED.includes(k))));
const secret = Object.fromEntries(full.map(b => [b.id, Object.fromEntries(LOCKED.filter(k => k in b).map(k => [k, b[k]]))]));

async function ask(q) {
  if (!process.stdin.isTTY) throw new Error('沒有終端機可以輸入密碼，請用 SW_PASSWORD 環境變數。');
  process.stdout.write(q);
  process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
  return new Promise(res => { let s = ''; process.stdin.on('data', function on(ch) {
    if (ch === '\r' || ch === '\n') { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off('data', on); process.stdout.write('\n'); res(s); }
    else if (ch === '\u0003') process.exit(1);
    else if (ch === '\u007f') s = s.slice(0, -1); else s += ch; }); });
}
const b64 = u => Buffer.from(u).toString('base64');

writeFileSync(new URL('data/items.json', root), '[\n' + pub.map(b => JSON.stringify(b)).join(',\n') + '\n]\n');
if (noLock) { console.log(`公開版 ${pub.length} 件，沒有產生 locked.json`); process.exit(0); }

let pw = process.env.SW_PASSWORD;
if (!pw) { pw = await ask('密碼：'); if (pw !== await ask('再輸入一次：')) { console.error('兩次不一樣，沒有產生 locked.json'); process.exit(1); } }
if (pw.length < 10) { console.error('密碼至少 10 個字元，沒有產生 locked.json'); process.exit(1); }
const iter = 310000, salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(secret)));
writeFileSync(new URL('data/locked.json', root), JSON.stringify({ v: 1, kdf: 'PBKDF2-SHA256', iter, alg: 'AES-GCM', fields: LOCKED, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) }) + '\n');
console.log(`公開版 ${pub.length} 件；上鎖欄位：${LOCKED.join('、')}`);

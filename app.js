{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KINDS = ['書', '電影', '動漫'];
const STATUS = ['待讀', '待看', '在讀', '在看', '已讀', '已看'];
// 詳情頁的欄位；名字跟「珍藏清單」Sheet 各分頁的表頭一致
const LABEL = {
  creator: { 書: '作者', 電影: '導演', 動漫: '監督／原作' },
  edition: { 書: '出版社／版本', 電影: '譯名／版本', 動漫: '譯名／版本／平台' },
  scope: { 書: '閱讀範圍', 電影: '片長', 動漫: '集數／片長' },
  parts: { 書: '推薦章節', 電影: '推薦片段', 動漫: '推薦集數' }
};
const FIELDS = [
  ['creator'], ['edition'], ['genre', '類型'], ['rating', '推薦度'], ['scope'], ['parts'],
  ['topic', '主題'], ['status', '狀態'], ['link', '鏈接'], ['notes', '備註'], ['context', '提起的情境'],
  ['added', '加入日期'], ['myRating', '我的評分'], ['myReview', '我的短評']
];
const label = (k, kind, fixed) => fixed || LABEL[k]?.[kind] || k;
// 和 tools/build-shared.mjs 一致：分享到書窗時只帶出這些
const SHARED = ['書名', '作者', '年份', '出版社／版本', '鏈接', '推薦語'];

let items = [], dirs = [], byId = {}, dirOf = {};
let locked = null, unlocked = false;  // data/locked.json：加密的私人欄位
let state = { q: '', st: '', dir: '', kind: '' };

// 名稱拆成中文名、原文名、年份（資料本身不改）
const split = t => {
  t = String(t);
  const y = t.match(/（(\d{4})[^）]*）\s*$/);
  const base = t.replace(/（[^）]*）\s*$/, '').trim();
  const m = base.match(/^([^\x00-\x7F].*?)\s+([A-Za-z0-9][\x00-\x7F].*)$/);
  const lat = /^[\x00-\x7F]/.test(base);
  return { zh: m ? m[1] : (lat ? '' : base), en: m ? m[2] : (lat ? base : ''), year: y ? +y[1] : null };
};
const short = a => { const s = String(a).split(/[｜（(]/)[0].trim(); const m = s.match(/^([^\x00-\x7F][^A-Za-z]*?)\s+[A-Za-z]/); return m ? m[1] : s; };
const stClass = s => s.startsWith('在') ? 's1' : s.startsWith('已') ? 's2' : 's0';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

function match(b) {
  if (state.kind && b.kind !== state.kind) return false;
  if (state.st && b.status !== state.st) return false;
  if (state.dir && dirOf[b.id]?.id !== state.dir) return false;
  const q = state.q.trim().toLowerCase();
  if (!q) return true;
  return [b.title, b.creator, b.topic, b.why, b.notes, b.parts, b.edition, b.context, b.myReview].join(' ').toLowerCase().includes(q);
}

function chipsHTML(list, cur, key) {
  return list.map(([v, lab, n]) =>
    `<button class="chip" data-k="${key}" data-v="${esc(v)}" aria-pressed="${cur === v}">${esc(lab)}${n != null ? `<i>${n}</i>` : ''}</button>`
  ).join('');
}

// 封面：有 cover（本地圖片路徑）就用圖片，沒有就畫一個按方向配色的設計封面
const MOTIF = {
  thesis: '<path d="M30 52V30M30 38l-10-10M30 34l10-12M20 28l-5-8M40 22l4-8M40 22l-8-6"/>',
  identity: '<circle cx="24" cy="32" r="13"/><circle cx="36" cy="32" r="13"/>',
  narrative: '<path d="M12 22h36M12 32h30M12 42h22"/><path d="M38 44c6-2 10-8 10-14"/>',
  rewrite: '<path d="M10 22h40M10 32h40M10 42h18"/><path d="M34 46l14-14"/>',
  body: '<path d="M8 36c8-12 14-12 22 0s14 12 22 0"/><circle cx="30" cy="18" r="5"/>',
  lost: '<path d="M30 14a18 18 0 1 1-17 12"/><circle cx="30" cy="32" r="3"/>',
  remain: '<path d="M30 48C14 38 12 26 20 21c5-3 9 0 10 4 1-4 5-7 10-4 8 5 6 17-10 27z"/>',
  other: '<circle cx="30" cy="32" r="8"/>'
};
function cover(b, size) {
  const d = dirOf[b.id] || {}, t = split(b.title);
  if (b.cover) return `<span class="cover ${size}"><img src="${esc(b.cover)}" alt="${esc(t.zh || t.en)} 封面" loading="lazy"></span>`;
  const name = (t.zh || t.en).split('／')[0];
  const c = esc(d.color || 'blue');
  return `<span class="cover ${size} made" style="--c:var(--${c});--ci:var(--${c}-ink)" aria-hidden="true">
    ${b.kind !== '書' ? `<em>${esc(b.kind)}</em>` : ''}<svg viewBox="0 0 60 64">${MOTIF[d.id] || MOTIF.other}</svg>
    <b class="${t.zh ? '' : 'lat'}">${esc(name)}</b>${t.zh && t.en ? `<i>${esc(t.en)}</i>` : ''}
    <small>${esc(short(b.creator))}${t.year ? ' · ' + t.year : ''}</small></span>`;
}

function drawShelf() {
  $('shelf').innerHTML = dirs.map(d => `<div class="grp"><div class="row">${
    d.items.map(b => `<button class="face" data-id="${esc(b.id)}" title="${esc(b.title)}">${cover(b, 'md')}</button>`).join('')
  }</div><span>${esc(d.name)}</span></div>`).join('');
}

function drawSummary() {
  const n = k => items.filter(b => b.kind === k).length;
  const todo = items.filter(b => b.status.startsWith('待')).length;
  $('sum').innerHTML = `共 <b>${items.length}</b> 件：` + KINDS.map(k => `${k} ${n(k)}`).join(' · ')
    + ` · 分 ${dirs.length} 個方向 · 還沒開始 ${todo} · 分享到書窗 ${items.filter(b => b.share === true).length}`;
}

function drawChips() {
  const count = f => items.filter(f).length;
  $('kindChips').innerHTML = chipsHTML([['', '全部類別', null], ...KINDS.map(k => [k, k, count(b => b.kind === k)])], state.kind, 'kind');
  const sts = [...new Set([...STATUS, ...items.map(b => b.status)])].filter(s => s && count(b => b.status === s));
  $('stChips').innerHTML = chipsHTML([['', '全部狀態', null], ...sts.map(s => [s, s, count(b => b.status === s)])], state.st, 'st');
  $('dirChips').innerHTML = chipsHTML([['', '全部方向', null], ...dirs.map(d => [d.id, d.name, d.items.length])], state.dir, 'dir');
}

function drawList() {
  let shown = 0;
  const html = dirs.map(d => {
    const list = d.items.filter(match);
    shown += list.length;
    if (!list.length) return '';
    return `<section class="dir" style="--c:var(--${esc(d.color)})"><h2>${esc(d.name)}</h2>${d.blurb ? `<p>${esc(d.blurb)}</p>` : ''}${
      list.map(b => {
        const t = split(b.title);
        return `<button class="book" data-id="${esc(b.id)}">${cover(b, 'sm')}<span class="yr">${esc(t.year ?? '')}</span><span>
          <span class="bt">${esc(t.zh || t.en)}${t.zh && t.en ? `<em>${esc(t.en)}</em>` : ''}</span>
          <span class="meta"><b class="kind">${esc(b.kind)}</b> ${esc(b.creator)}${b.rating ? ` · <b>${esc(b.rating)}</b>` : ''}</span>
          ${b.topic ? `<span class="meta">${esc(b.topic)}</span>` : ''}
        </span><span class="st ${stClass(b.status)}">${esc(b.status || '未填狀態')}</span></button>`;
      }).join('')
    }</section>`;
  }).join('');
  $('list').innerHTML = html || '<p class="none">沒有符合的作品。</p>';
  $('count').textContent = shown === items.length ? '' : `顯示 ${shown} / ${items.length} 件`;
}

function draw() { drawChips(); drawList(); window.claude?.hot?.snapshot?.(() => state); }

function openItem(id) {
  const b = byId[id];
  if (!b) return;
  const d = dirOf[id], t = split(b.title);
  $('dlg').style.setProperty('--c', `var(--${d?.color || 'blue'})`);
  $('dDir').textContent = [b.kind, d?.name].filter(Boolean).join(' · ');
  $('dTitle').textContent = t.zh || t.en;
  $('dSub').textContent = [t.zh ? t.en : '', t.year].filter(Boolean).join(' · ');
  $('dCover').innerHTML = cover(b, 'lg');
  $('dWhy').textContent = b.why || '';
  $('dWhy').hidden = !b.why;
  $('dBody').innerHTML = FIELDS.map(([k, fixed]) => {
    if (!(k in b)) return '';  // 公開版沒有的欄位（例如私人備註）就不顯示
    const lab = label(k, b.kind, fixed), v = b[k];
    if (v === '' || v == null) return `<dt>${esc(lab)}</dt><dd class="empty">—</dd>`;
    if (k === 'link') return `<dt>${esc(lab)}</dt><dd><a href="${esc(v)}" target="_blank" rel="noopener">${esc(host(v))}</a></dd>`;
    return `<dt>${esc(lab)}</dt><dd>${esc(v)}</dd>`;
  }).join('') + (b.kind === '書' ? `<div class="share">
    <dt>分享到書窗</dt><dd>${b.share === true ? '是' : '否'}</dd>
    <dt>推薦語</dt>${b.blurb ? `<dd>${esc(b.blurb)}</dd>` : '<dd class="empty">—</dd>'}
    <p>分享時只帶出：${SHARED.join('、')}。其他欄位都不會帶出。</p></div>` : '');
  if (!$('dlg').open) $('dlg').showModal();
}

function route() {
  const id = location.hash.slice(1);
  if (byId[id]) openItem(id);
  else if ($('dlg').open) $('dlg').close();
}

document.addEventListener('click', e => {
  const c = e.target.closest('.chip');
  if (c) { state[c.dataset.k] = c.dataset.v; draw(); return; }
  const b = e.target.closest('[data-id]');
  if (b) location.hash = b.dataset.id;
});
$('q').addEventListener('input', e => { state.q = e.target.value; draw(); });

// 密碼鎖：私人欄位用 AES-GCM 加密放在 data/locked.json，密碼只在你的瀏覽器裡用來算出金鑰
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64e = u => btoa(String.fromCharCode(...new Uint8Array(u)));
async function keyFromPassword(pw) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64d(locked.salt), iterations: locked.iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
}
async function openWith(key) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(locked.iv) }, key, b64d(locked.data));
  const secret = JSON.parse(new TextDecoder().decode(pt));
  for (const [id, f] of Object.entries(secret)) if (byId[id]) Object.assign(byId[id], f);
  unlocked = true;
  try { sessionStorage.setItem('sw-key', b64e(await crypto.subtle.exportKey('raw', key))); } catch {}
  afterLockChange();
}
function relock() {
  for (const b of items) for (const k of locked.fields) delete b[k];
  unlocked = false;
  try { sessionStorage.removeItem('sw-key'); } catch {}
  afterLockChange();
}
function afterLockChange() {
  $('lockBtn').textContent = unlocked ? '已解鎖・鎖上' : '解鎖私人欄位';
  $('lockBtn').setAttribute('aria-pressed', unlocked);
  draw();
  if ($('dlg').open) openItem(location.hash.slice(1));
}
$('lockBtn').addEventListener('click', () => {
  if (unlocked) return relock();
  $('pwMsg').textContent = ''; $('pw').value = ''; $('lockDlg').showModal(); $('pw').focus();
});
$('lockCancel').addEventListener('click', () => $('lockDlg').close());
$('lockForm').addEventListener('submit', async e => {
  e.preventDefault();
  const pw = $('pw').value;
  if (!pw) return;
  $('pwMsg').textContent = '解鎖中…';
  try { await openWith(await keyFromPassword(pw)); $('pw').value = ''; $('lockDlg').close(); }
  catch { $('pwMsg').textContent = '密碼不對，再試一次。'; }
});
$('dClose').addEventListener('click', () => $('dlg').close());
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) $('dlg').close(); });
$('dlg').addEventListener('close', () => { if (location.hash) location.hash = ''; });
addEventListener('hashchange', route);

addEventListener('claude:export', e => e.detail.setRows('#list', items.map(b => {
  const row = { 名稱: b.title, 類別: b.kind, 方向: dirOf[b.id]?.name || '', 推薦原因: b.why || '' };
  for (const [k, fixed] of FIELDS) if (k in b) row[label(k, b.kind, fixed)] = b[k] ?? '';
  return row;
})));

async function start(saved) {
  if (saved && typeof saved === 'object') state = { ...state, ...saved };
  try {
    const [it, dr] = await Promise.all(['data/items.json', 'data/directions.json'].map(u => fetch(u).then(r => r.json())));
    items = it;
    items.forEach(b => { b.status = b.status || ''; byId[b.id] = b; });
    const used = new Set();
    dirs = dr.map(d => {
      const list = d.items.map(id => byId[id]).filter(Boolean)
        .sort((a, b) => (split(a.title).year || 9999) - (split(b.title).year || 9999));
      list.forEach(b => { used.add(b.id); dirOf[b.id] = d; });
      return { ...d, items: list };
    });
    // 新加的作品還沒分到方向，就放進「其他」
    const rest = items.filter(b => !used.has(b.id));
    if (rest.length) {
      const other = { id: 'other', name: '其他', blurb: '', color: 'blue', items: rest };
      rest.forEach(b => dirOf[b.id] = other);
      dirs.push(other);
    }
  } catch (err) {
    $('sum').textContent = '資料載入失敗，請重新整理。';
    return;
  }
  try {
    const r = await fetch('data/locked.json');
    if (r.ok) { locked = await r.json(); $('lockBtn').hidden = false; }
  } catch {}
  $('q').value = state.q;
  drawSummary(); drawShelf(); draw(); route();
  if (locked) {
    let raw = null; try { raw = sessionStorage.getItem('sw-key'); } catch {}
    if (raw) try { await openWith(await crypto.subtle.importKey('raw', b64d(raw), 'AES-GCM', true, ['decrypt'])); } catch {}
  }
}

window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}

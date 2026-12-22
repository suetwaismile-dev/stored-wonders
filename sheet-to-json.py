"""把「珍藏清單」Sheet 下載的 .xlsx 轉成 data/items.json。
用法：python3 tools/sheet-to-json.py 珍藏清單.xlsx ../stored-wonders-private/items.json
（輸出的是含私人欄位的完整資料，放在 repo 外面；再用 node tools/lock.mjs 產生公開版和加密檔）
欄位按表頭名稱對應，不按位置；書、電影、動漫三頁都會讀。
編號看每頁的「編號」欄（b=書、m=電影、a=動漫），跟著作品走，怎麼排序都不會亂；新作品沒填編號時會自動接著編，並提醒你填回 Sheet。"""
import sys, os, json, datetime, openpyxl

SHEETS = {'書': ('書', 'b'), '電影': ('電影', 'm'), '動漫': ('動漫', 'a')}
# 表頭 → 資料欄位（同一欄位在不同分頁可能叫不同名字）
HEAD = {
  '書名': 'title', '片名': 'title', '作品名': 'title',
  '作者': 'creator', '導演': 'creator', '監督／原作': 'creator',
  '出版社／版本': 'edition', '譯名／版本': 'edition', '譯名／版本／平台': 'edition',
  '類型': 'genre', '推薦度': 'rating', '閱讀範圍／片長': 'scope', '集數／片長': 'scope',
  '推薦原因': 'why', '推薦章節': 'parts', '推薦片段': 'parts', '推薦集數': 'parts',
  '主題': 'topic', '狀態': 'status', '鏈接': 'link', '備註': 'notes', '提起的情境': 'context',
  '加入日期': 'added', '我的評分': 'myRating', '我的短評': 'myReview', '分享': 'share', '推薦語': 'blurb',
  '完成日期': 'done', '編號': 'sid',
}
# 動漫頁「推薦原因」那欄沒有表頭，照位置補上（第 7 欄）
NOHEAD = {7: 'why'}

def val(v):
    if v is None: return ''
    if isinstance(v, (datetime.date, datetime.datetime)): return v.strftime('%Y-%m-%d')
    if isinstance(v, bool): return v
    if isinstance(v, float) and v.is_integer(): return int(v)
    return v if isinstance(v, (int, float)) else str(v).strip()

HERE = os.path.dirname(os.path.abspath(__file__))
COVER_DIRS = [os.path.join(HERE, 'covers'), os.path.join(HERE, '..', 'covers')]
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
items = []
for name, (kind, pre) in SHEETS.items():
    ws = wb[name]
    rows = list(ws.iter_rows(values_only=True))
    heads = [HEAD.get((h or '').strip(), NOHEAD.get(i + 1)) for i, h in enumerate(rows[0])]
    sheet_items = []
    for r in rows[1:]:
        if not r or not r[0]: continue
        it = {'kind': kind}
        for k, v in zip(heads, r):
            if k: it[k] = val(v)
        sheet_items.append(it)
    # 編號固定跟著作品走（Sheet 的「編號」欄）；沒填的自動接著編，並提醒你填回 Sheet
    used = {str(it.get('sid', '')).strip() for it in sheet_items if str(it.get('sid', '')).strip()}
    nxt = max([int(u[1:]) for u in used if u[1:].isdigit()] + [0]) + 1
    for it in sheet_items:
        sid = str(it.pop('sid', '') or '').strip()
        if not sid:
            while f'{pre}{nxt:02d}' in used: nxt += 1
            sid = f'{pre}{nxt:02d}'; used.add(sid)
            print(f'提醒：「{name}」頁的《{str(it["title"])[:20]}》沒有編號，暫時給了 {sid}，請把 {sid} 填回 Sheet 的「編號」欄。')
        it = {'id': sid, **it}
        share = it.get('share', False)
        it['share'] = share is True or str(share).upper() == 'TRUE'
        it.setdefault('blurb', '')
        # 有封面圖（covers/編號.jpg）就填上路徑，沒有就留空，網站會用設計封面
        it['cover'] = next((f'covers/{it["id"]}.jpg' for d in COVER_DIRS if os.path.exists(os.path.join(d, f'{it["id"]}.jpg'))), '')
        items.append(it)
with open(sys.argv[2], 'w', encoding='utf-8') as f:
    f.write('[\n' + ',\n'.join(json.dumps(i, ensure_ascii=False) for i in items) + '\n]\n')
print(len(items), '件：', {k: sum(1 for i in items if i['kind'] == k) for k in ('書', '電影', '動漫')})

# 珍奇櫃資料

- `items.json`：公開欄位。書、電影、動漫一件一條（id：b=書、m=電影、a=動漫）。
  欄位：kind 類別、title 名稱（含年份）、creator 作者／導演／監督、edition 版本、genre 類型、rating 推薦度、
  scope 閱讀範圍或片長、why 推薦原因、parts 推薦章節／片段／集數、topic 主題、status 狀態、link 鏈接、
  added 加入日期、myRating 我的評分、myReview 我的短評、share 分享到書窗（只有書）、blurb 推薦語、cover 封面圖片路徑。
- `locked.json`：上鎖的欄位（預設是 notes 備註、context 提起的情境），用密碼加密。在網頁按「解鎖私人欄位」輸入密碼才看得到。
- `directions.json`：閱讀方向分組，用 id 指向作品。沒被分組的新作品會自動放進「其他」。
- `shared.json`：勾了分享的書，只有 id、title、creator、edition、link、blurb，給書窗用。

`items.json` 和 `locked.json` 由 `tools/lock.html`（或 `tools/lock.mjs`）產生，不要手改 `locked.json`。

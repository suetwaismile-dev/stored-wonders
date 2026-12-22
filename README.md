# 珍奇櫃資料

- `items.json`：公開欄位。書、電影、動漫一件一條。id 來自 Sheet 的「編號」欄（b=書、m=電影、a=動漫），封面、分組、相關作品都靠它對應，新作品放在哪一行都可以。
  欄位：kind 類別、title 名稱（含年份）、creator 作者／導演／監督、edition 版本、genre 類型、rating 推薦度、
  scope 閱讀範圍或片長、why 推薦原因、parts 推薦章節／片段／集數、topic 主題、status 狀態、link 鏈接、
  added 加入日期、done 完成日期、myRating 我的評分、myReview 我的短評、share 分享到書窗（只有書）、blurb 推薦語、cover 封面圖片路徑。
- `locked.json`：上鎖的欄位（一定鎖 notes 備註、context 提起的情境；在 lock.html 勾選的話，myReview 我的短評也一起鎖），用密碼加密。在網頁按「解鎖私人欄位」輸入密碼才看得到。
- `directions.json`：閱讀方向分組，用 id 指向作品。沒被分組的新作品會自動放進「其他」。
- `related.json`：相關作品，一對一條（a、b 是兩件作品的 id，why 是為什麼相關），兩邊的作品頁都會顯示。
- `shared.json`：勾了分享的書，只有 id、title、creator、edition、link、blurb，給書窗用。

`items.json` 和 `locked.json` 由 `lock.html`（或 `lock.mjs`）產生，不要手改 `locked.json`。

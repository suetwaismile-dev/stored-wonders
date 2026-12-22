# 珍奇櫃 Stored Wonders

我的個人收藏網站：想讀的書、想看的電影和動漫，按閱讀方向分組放在書架上。可以搜尋，按類別、狀態和方向篩選，點開每件作品看推薦原因、推薦章節或集數、版本和鏈接。黑黃配色，淺色／深色模式跟著裝置。

## 密碼鎖

網站是公開的，但**備註**和**提起的情境**這兩欄先用密碼加密才上傳（`data/locked.json`）。在網頁上按「解鎖私人欄位」、輸入密碼，就會顯示出來；同一個分頁重新整理不用再輸入，關掉分頁就會鎖回去。

- 密碼只在你的瀏覽器裡用來解密，不會送到任何地方，也不會存進 repo。
- 加密方式：AES-GCM，金鑰由密碼經 PBKDF2-SHA256（31 萬次）算出。密碼至少 10 個字元，越長越好。
- 加密的資料還是放在公開網站上：密碼夠長就很難破解，但不要放真正機密的東西。
- 密碼忘了就打不開舊的 `locked.json`，只能用新密碼重新產生（完整資料在 Sheet 和 `stored-wonders-private/` 裡，不會丟）。
- 想多鎖或少鎖哪些欄位，改 `tools/lock.json` 的 `fields`，再重跑一次加密。

## 檔案

- `index.html`、`style.css`、`app.js`：網頁本身，不用編譯。
- `data/`：公開資料、加密檔、分組、分享給書窗的書（見 `data/README.md`）。
- `tools/sheet-to-json.py`：把 Sheet 下載的 .xlsx 轉成完整資料。
- `tools/lock.mjs`：把完整資料分成公開版和加密檔。
- `tools/build-shared.mjs`：重新產生 `data/shared.json`。

完整資料（含私人欄位）放在 repo **外面**的 `stored-wonders-private/items.json`，跟這個資料夾並排。上傳 repo 時不要把它放進去。

## 加密私人欄位（不用裝任何東西）

1. 用 Chrome、Edge 或 Safari 打開 `tools/lock.html`（直接雙擊就行）。
2. 選 `stored-wonders-private` 資料夾裡的 `items.json`。
3. 設密碼，輸入兩次，按「產生檔案」。
4. 下載 `locked.json` 和 `items.json`，放進這個資料夾的 `data/`，取代舊的。

頁面只在你的電腦上運作，檔案和密碼都不會送出去。想改上鎖的欄位，`tools/lock.json` 和 `tools/lock.html` 裡的 LOCKED 要一起改。
會用終端機的話，也可以改跑 `node tools/lock.mjs`，結果一樣；WorkBuddy 可以用 `SW_PASSWORD=你的密碼 node tools/lock.mjs`，密碼由你自己設在 WorkBuddy 裡，不要寫進任何檔案。

## 更新資料

1. 在「珍藏清單」Sheet 頁面下載 .xlsx。
2. `python3 tools/sheet-to-json.py 珍藏清單.xlsx ../stored-wonders-private/items.json`
3. 照上面「加密私人欄位」重做一次。
4. `node tools/build-shared.mjs`（有勾分享的書才需要）
5. 把改過的 `data/` 上傳到 GitHub。

## 開啟 GitHub Pages

1. 先照上面「加密私人欄位」做一次，`data/` 裡要有 `locked.json`。
2. 把這個資料夾的檔案（不含 `stored-wonders-private/`）放進一個新的公開 repo，例如 `stored-wonders`。
3. repo 的 Settings → Pages → Source 選 Deploy from a branch，Branch 選 `main`，資料夾選 `/ (root)`，存檔。
4. 幾分鐘後網址是 `https://suetwaismile-dev.github.io/stored-wonders/`（在國內打開要開 VPN）。

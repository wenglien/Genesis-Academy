# 有點易思

互動式易經學習與三張卦牌占習 App，使用 Next.js App Router，可直接部署至 Vercel。

## 課程內容

- `app/beginner-lessons.ts`：十八課的白話版，每課一句話、三個重點、一個例子、一題小測。
- `app/deeper-lessons.ts`：每課的「深入」，用白話講背後的道理、逐詞讀一句原文、完整解一次、兩個常見誤會、兩題進階題。
- `app/content.ts`、`app/deep-content.ts`：原典、推導與完整案例，放在每課的「原典資料」。

## 六十四卦

- `app/hexagram-lines.ts`：每一卦的注音、卦辭與大象白話，以及 384 條爻辭（加上乾坤的用九、用六）的原文與白話。原文依通行本。`npm test` 會核對爻名與卦畫、白話與原文的「凶」是否一致，並確認情境題引用的爻辭相同。
- `app/hexagram-details.ts`：卦辭、大象、處境說明與容易誤會的地方。
- `app/hexagram-relations.ts`：由卦畫算出綜卦、錯卦、互卦。

## Apple 裝置的介面

`app/apple-script.ts` 在畫面出現前判斷是不是 iPhone、iPad 或 Mac，是的話在 `<html>` 加上 `data-apple`，並套用 `app/apple.css`：系統字級、深色模式（淺色沿用米紙色）、玻璃材質、分段控制、分組清單。其他裝置不受影響。

- 其他樣式檔的顏色寫成 `var(--a-名稱, 原本的顏色)`，色票只在 `apple.css` 定義。新增顏色時照這個寫法，深色模式才會跟著變。
- `app/apple.ts` 是推入與返回的換頁動畫，`app/use-sheet.ts` 是可以往下拉收起的卡片頁。
- 書頁（`.book-page`）裡不能改尺寸與間距，否則手寫筆跡會對不準；`npm test` 會檢查。

## 問小點（書本與課程裡的 AI 助理）

`app/ask-panel.tsx`、`app/ask.css`、`app/api/ask/route.ts`。先用 `app/book-search.ts` 在書裡找相關段落，再請 AI（`app/groq.ts`，和抽牌解讀共用 `GROQ_API_KEY`）根據段落回答，並標出在哪一頁。

- 查書在畫面和伺服器都能跑，沒有網路、沒有金鑰或額度用完時，仍會列出書裡的段落。改動 `book-search.ts` 後，`npm test` 會用一組真實問題檢查找得準不準。
- 回答規則寫在 `route.ts` 的 `rules`：只能照抄段落裡的原文、書裡沒有的要另外標示、不替人算命。
- 提到不想活或傷害自己時（`needsCare`），不查書也不問 AI，直接顯示專線。
- 每個人每分鐘最多問 10 次。對話只留在瀏覽器的記憶體，重新整理就消失。

## 隱私權政策與服務條款

`/privacy` 與 `/terms` 是公開頁面，網址填在 Google Auth Platform 的「品牌」。更動資料表、第三方服務或保存方式時，要一起修改內容與更新日期。使用者在「學習紀錄」刪除帳號時，會刪掉 `user` 那一列，其他資料表靠外鍵連帶刪除，所以新增存放個人資料的表時也要設定 `on delete cascade`。

## 易傳與易學知識

- `app/hexagram-wings.ts`：64 卦的彖傳與 386 條小象傳，原文與四份公版文本逐字互校，白話是本站的詮釋。約 70 KB，**只能用動態載入**，不要從 `page.tsx` 直接匯入。
- `app/yi-topics.ts`：12 篇易學知識，網站（`#/knowledge/編號`）和書本附錄共用。文章裡的統計由 `npm test` 從經文重新計算核對；歷史與考古說法不一時，要寫明是哪一種說法。
- `app/hexagram-yao.ts`：386 條爻的細讀，每條有「怎麼理解」和「放進生活」。寫法的規則在檔案開頭，長度有上限（書頁放得下），同樣只能動態載入。
- `app/hexagram-order.ts`：序卦傳與雜卦傳，64 卦各一段。網站放在卦象頁，書本集中在最後的附錄（12 頁）。
- `app/traditional.ts`：AI 回答的簡轉繁，只在伺服器使用。書裡用到的字不能放進去，`npm test` 會檢查。
- 書本每一卦有六頁：卦辭、爻辭、六爻細讀兩頁、彖傳、小象。新增書頁只能用新的 id，已有的 id 不能改，筆記才不會跑掉。

## 占問日記與錯題複習

- **占問日記**（`#/journal`）：抽完牌按「存進日記」才會保存。邏輯在 `app/journal.ts`，裝置端的存放與同步在 `app/journal-store.ts`，伺服器是 `app/api/journal/route.ts`，資料表是 `journal_entries` 與 `journal_state`。同一則在兩台裝置都改過，以較晚的為準；刪除時清空內容、留下編號，其他裝置才會一起刪掉。
- **錯題複習**（`#/review`）：規則在 `app/review.ts`，紀錄放在學習進度的 `review`，跟著進度一起同步。題目的編號（`q1`、`c1`、`d1-1`）會存進帳號，所以**題目只能接在最後面增加，不能調換順序**。
- 問題內容很私人：首頁的提醒不顯示問了什麼，伺服器紀錄也不能印出來。更動保存的內容時，要一起改隱私權政策。

## 導覽列與固定元件

`app/glass.css`：手機、平板、電腦共用一條浮在最上方的玻璃，整合導覽、搜尋與帳號，內容從螢幕頂端延伸到底。860px 以下，搜尋收成圖示。「問小點」在課程頁放進玻璃列（`#ask-slot`），在書本固定於右上角。

- **固定的東西一律從上緣算起、用固定距離。** 不用 `bottom`，也不用 `vh`、`dvh`：iOS 的網址列收合時這些值會一直變，畫面就會上下跳。
- 一直重複的動畫只能改 `transform` 與 `opacity`；捲動時不執行程式。`npm test` 會檢查。
- 深色的區塊加上 `data-night`，經過螢幕上緣時，玻璃與瀏覽器邊緣會跟著變深。

## 標誌

標誌是「小點」：把太極轉成一張臉，兩個魚眼就是眼睛，頭上兩條線是一陰一陽。圖形只有一份，在 `app/mascot.mjs`。

- **小圖示**：`scripts/build-logo.mjs` 產生到 `public/brand`。`mark.svg` 是標誌（朱紅底、眨眼），`ask.svg` 是「問小點」（亮黃底、睜眼），`favicon.svg` 去掉嘴、畫大眼睛，`lockup.svg`、`lockup-dark.svg` 是加上文字的橫式標誌。改了圖形要重跑一次，並重新輸出 `icon-*.png` 與分享圖 `og.jpg`，再把網址後面的 `?v=` 加一。
- **全身**：`app/mascot.tsx` 的 `Mascot`，有 `hi`、`wink`、`joy`、`wow`、`calm` 五種表情。動作只做幾次就停，寫在 `app/mascot.css`。放在首頁、課程小測、錯題複習、空白的日記、書的封面與關於頁。**談到生病、分手、不想活的地方不要放**，情境練習和抽牌的解讀都沒有放。

網站上的文字標誌是書法字，資料在 `app/brush.ts`，由 `scripts/build-brush.py` 從 Yuji Boku（SIL OFL 1.1）產生：外框之外，還有照筆順拆開的 40 筆，首頁進站時用 CSS 一筆一筆寫出來（`app/brand.tsx` 的 `WritingMark`）。每次載入網頁只寫一次，切頁回來不重播。分享圖與橫式標誌也用同一套字。

## 字型

內文用系統黑體（Apple 裝置是蘋方），標題、古文與書本用隨網站附上的思源宋體，書頁在每台裝置上的換行才會一致，手寫筆跡同步後也才對得準。字型只收錄網站用到的字；新增課文若出現新字，`npm test` 會提醒，照 `scripts/build-font.py` 開頭的說明重新產生即可。

## 首頁

`app/home-view.tsx`、`app/home.css`。上半是「學習卦」（`app/learning-gua.ts`）：六個階段是卦的六條線，學完整個階段，陰線就接成陽線，照順序學會經過坤、復、臨、泰、大壯、夬、乾。課程分段改變時，線會自動跟著改。

下半的日曆每天換一卦，用「大象」的行動建議；情境題的引言排除了情緒危機那一題。

## 實占情境

`app/scenarios.ts` 收錄替人占卜時會遇到的狀況，每題依「定問 → 讀卦 → 回應」練習。新增一題時，把物件加在陣列最後、`id` 接續編號即可；`npm test` 會依卦畫驗算之卦、檢查爻位名稱與選項是否完整。

學習進度（`app/progress.ts`）先存在瀏覽器的 localStorage，登入後會和帳號互相合併：完成的課與學習日取聯集，成績取較高的。

## 手寫書本

給平板與觸控筆用的書本模式（`#/book`）：十八課、六十四卦與術語排成一本可以翻頁、直接在頁面上書寫的書。

- `app/book-outline.ts`：書頁順序。筆記跟著每頁的 `id` 保存，**已有的 `id` 不能改名**，否則使用者的筆記會對不上。
- `app/book-pages.tsx`、`app/book.css`：書頁內容固定以 720×900 排版再整頁縮放，筆跡才不會隨螢幕大小或轉向錯位；書頁內不要寫 `@media`。修改課文若讓換行改變，舊筆記的位置也會跟著對不準。
- `app/ink.ts`、`app/ink-store.ts`、`app/use-ink.ts`：筆跡以向量保存在 IndexedDB。筆離開紙約 0.35 秒後存檔，筆還在紙上時不存也不同步，書寫才不會頓；關掉網頁的瞬間會先在 localStorage 留一份，下次打開自動補回。
- `app/book-reader.tsx`：正在寫的那一筆畫在跟著筆尖的小塊透明畫布上，寫完才畫到書頁。
- `app/page-turn.ts`、`app/use-page-turn.ts`：手指拖著翻頁與放手後的動作，並依抓的高度、方向、速度決定紙怎麼彎。
- `app/page-bend.ts`：紙面的形狀。每一列是一條不會伸縮的曲線，兩端一定躺平，才能和真正的書頁接起來。`app/leaf.ts` 用 WebGL2 畫出彎曲的紙與影子；封面是硬殼，不會彎。
- `app/page-picture.ts`：瀏覽器不能直接拍下網頁，所以照著排好的版面把書頁重畫成圖，貼到彎曲的紙上。**書頁用了新的樣式（底圖、陰影、旋轉等），這裡也要補**，`npm test` 會提醒。
- 裝置不支援 WebGL2、畫不出來、跟不上或資源被系統收回時，會自動改用整片轉過去的翻法。
- 筆記先存在裝置，登入後再同步到帳號（`app/api/notes`、`app/ink-store.ts`）。同步以「一筆」為單位合併，兩台裝置離線時寫同一頁也不會互相覆蓋。`encodeStroke` 與 `strokeId` 的算法不能改，否則已同步的筆跡會重複。
- 「目錄 → 帳號與備份」可以登入、登出，也能匯出與還原 JSON 檔。

## 啟用帳號同步（Vercel）

四個環境變數都有才會出現登入；沒設定時網站照常使用，筆記與進度只留在裝置上。打開 `/api/account` 可以檢查：`enabled` 是 `true` 就代表設定齊全，否則 `missing` 會列出還缺的變數名稱。

1. **資料庫**：Vercel 專案 → Storage → 建立 Neon（Postgres）並連到這個專案，`DATABASE_URL` 會自動加入。
2. **Google 登入**：到 Google Cloud Console 建立「OAuth 用戶端 ID」（網頁應用程式），已授權的重新導向 URI 填 `https://你的正式網域/api/auth/callback/google`，並把 OAuth 同意畫面發布為正式版。用戶端 ID 與密鑰填到 Vercel 的 `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`。
3. **登入金鑰**：用 `openssl rand -base64 32` 產生一串字，填到 `BETTER_AUTH_SECRET`。
4. 重新部署。建置時 `vercel-build` 會自動建立資料表；如果專案另外設定過 Build Command，請改成 `npm run vercel-build`。

登入固定使用 Vercel 的正式網域；要用別的網域時設定 `BETTER_AUTH_URL`（含 `https://`）。預覽部署的網址沒有登記在 Google，所以不能登入。在本機測試時設為 `http://localhost:3000`，並在 Google 登記 `http://localhost:3000/api/auth/callback/google`。

## 本機開發

```bash
npm install
npm run dev
```

## 環境變數

AI 解卦需要在伺服器端設定：

```text
GROQ_API_KEY
```

請在 Vercel Project Settings → Environment Variables 設定，不要提交 `.env` 檔案。

## 驗證

```bash
npm test
npm run lint
```

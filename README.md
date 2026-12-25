# 太易學堂

互動式易經學習與三張卦牌占習 App，使用 Next.js App Router，可直接部署至 Vercel。

## 課程內容

- `app/beginner-lessons.ts`：十八課的白話版，每課一句話、三個重點、一個例子、一題小測。
- `app/deeper-lessons.ts`：每課的「深入」，用白話講背後的道理、逐詞讀一句原文、完整解一次、兩個常見誤會、兩題進階題。
- `app/content.ts`、`app/deep-content.ts`：原典、推導與完整案例，放在每課的「原典資料」。

## 實占情境

`app/scenarios.ts` 收錄替人占卜時會遇到的狀況，每題依「定問 → 讀卦 → 回應」練習。新增一題時，把物件加在陣列最後、`id` 接續編號即可；`npm test` 會依卦畫驗算之卦、檢查爻位名稱與選項是否完整。

學習進度保存在瀏覽器的 localStorage，不會跨裝置同步。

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

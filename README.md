# 太易學堂

互動式易經學習與三張卦牌占習 App，使用 Next.js App Router，可直接部署至 Vercel。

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
